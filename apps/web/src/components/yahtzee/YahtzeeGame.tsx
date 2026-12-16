import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  YAHTZEE_CATEGORY_META,
  YAHTZEE_LOWER_CATEGORIES,
  YAHTZEE_UPPER_BONUS_POINTS,
  YAHTZEE_UPPER_BONUS_THRESHOLD,
  YAHTZEE_UPPER_CATEGORIES,
  calculateYahtzeeCategoryScore,
  getAvatarById,
  getCurrentYahtzeePlayer,
  getNextYahtzeeBotAction,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
  type YahtzeeAction,
  type YahtzeeCategory,
  type YahtzeeCategoryMeta,
  type YahtzeeState,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Dices,
  HelpCircle,
  History,
  Home,
  Link2,
  Lock,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiceRoller3D } from '../../three';
import { GameChromeV3 } from '../shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface YahtzeeGameProps {
  snapshot: RoomSnapshot;
  state: YahtzeeState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: YahtzeeAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const META_BY_ID: Record<YahtzeeCategory, YahtzeeCategoryMeta> = Object.fromEntries(
  YAHTZEE_CATEGORY_META.map((m) => [m.id, m])
) as Record<YahtzeeCategory, YahtzeeCategoryMeta>;

export function YahtzeeGame({
  snapshot,
  state,
  myPlayerId,
  mode,
  customServerUrl,
  soundEnabled,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: YahtzeeGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const currentPlayer = getCurrentYahtzeePlayer(state);
  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : undefined;

  const actingPlayerId =
    mode === 'local' && !currentPlayer.isBot ? currentPlayer.id : myPlayerId;
  const isMyTurn =
    state.phase === 'playing' &&
    !currentPlayer.isBot &&
    currentPlayer.id === actingPlayerId;

  const [viewingPlayerId, setViewingPlayerId] = useState<string>(currentPlayer.id);
  const [isRolling, setIsRolling] = useState(false);
  const [justScored, setJustScored] = useState<{
    playerId: string;
    category: YahtzeeCategory;
    key: number;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [hintAdvice, setHintAdvice] = useState<{
    text: string;
    category?: YahtzeeCategory;
    key: number;
  } | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const rollSig = `${state.roundNumber}_${state.turnNumber}_${state.rollsLeft}_${state.hasRolledThisTurn}_${state.logs[0]?.id ?? ''}`;
  const prevRollSigRef = useRef<string>(rollSig);
  const rollTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const prevScorecardsRef = useRef<Map<string, Record<YahtzeeCategory, number | null>>>(
    new Map(state.players.map((p) => [p.id, { ...p.scorecard }]))
  );
  const prevWinnerIdRef = useRef<string | null>(state.winnerId);
  const prevChatCountRef = useRef<number>(snapshot.chat.length);
  const seenReactionIdsRef = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const chatEndRef = useRef<HTMLDivElement>(null);

  const clearRollTimer = () => {
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current);
      rollTimerRef.current = null;
    }
  };

  useEffect(() => () => {
    clearRollTimer();
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
  }, []);

  // Clear on-demand hint whenever dice/turn/phase updates
  useEffect(() => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setHintAdvice(null);
  }, [state.phase, state.turnNumber, state.rollsLeft, state.hasRolledThisTurn]);

  // Follow active turn's player scorecard automatically when turn changes
  useEffect(() => {
    setViewingPlayerId(currentPlayer.id);
  }, [currentPlayer.id, state.turnNumber]);

  // Clear spinning immediately on rematch/reset/turn-end
  useEffect(() => {
    if (state.phase !== 'playing' || !state.hasRolledThisTurn) {
      clearRollTimer();
      setIsRolling(false);
    }
  }, [state.phase, state.roundNumber, state.hasRolledThisTurn]);

  // Detect newly locked category (Human OR Bot) for golden `.anim-tile-pop` feedback
  useEffect(() => {
    let found: { playerId: string; category: YahtzeeCategory } | null = null;
    for (const p of state.players) {
      const prev = prevScorecardsRef.current.get(p.id);
      if (prev) {
        for (const meta of YAHTZEE_CATEGORY_META) {
          if (prev[meta.id] === null && p.scorecard[meta.id] !== null) {
            found = { playerId: p.id, category: meta.id };
          }
        }
      }
      prevScorecardsRef.current.set(p.id, { ...p.scorecard });
    }
    if (!found) return;
    setJustScored({ ...found, key: Date.now() });
    const timer = window.setTimeout(() => setJustScored(null), 1350);
    return () => window.clearTimeout(timer);
  }, [state.players]);

  // Trigger 3D 5-dice tumble animation when a roll occurs
  useEffect(() => {
    if (rollSig === prevRollSigRef.current) return;
    prevRollSigRef.current = rollSig;
    if (state.hasRolledThisTurn) {
      setIsRolling(true);
      soundManager.playDice();
      clearRollTimer();
      rollTimerRef.current = window.setTimeout(() => {
        rollTimerRef.current = null;
        setIsRolling(false);
      }, 920);
    }
  }, [rollSig, state.hasRolledThisTurn]);

  // Confetti on match finish
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId && state.winnerId !== prevWinnerIdRef.current) {
      prevWinnerIdRef.current = state.winnerId;
      soundManager.playWin();
      confetti({
        particleCount: 85,
        spread: 75,
        origin: { y: 0.55 },
        colors: ['#38BDF8', '#FBBF24', '#34D399', '#A78BFA'],
      });
    } else if (state.phase !== 'game_over') {
      prevWinnerIdRef.current = null;
    }
  }, [state.phase, state.winnerId]);

  useEffect(() => {
    if (!actionError) return;
    const t = window.setTimeout(() => setActionError(null), 2400);
    return () => window.clearTimeout(t);
  }, [actionError]);

  useEffect(() => {
    if (snapshot.chat.length > prevChatCountRef.current) {
      const diff = snapshot.chat.length - prevChatCountRef.current;
      if (!showChatDrawer || drawerTab !== 'chat') setUnreadChat((c) => c + diff);
      prevChatCountRef.current = snapshot.chat.length;
    }
  }, [snapshot.chat.length, showChatDrawer, drawerTab]);

  useEffect(() => {
    if (showChatDrawer && drawerTab === 'chat') {
      setUnreadChat(0);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [showChatDrawer, drawerTab, snapshot.chat.length]);

  useEffect(() => {
    const incoming = snapshot.recentReactions.filter((r) => !seenReactionIdsRef.current.has(r.id));
    if (incoming.length === 0) return;
    for (const r of incoming) seenReactionIdsRef.current.add(r.id);
    soundManager.playReaction();
    const withPos = incoming.map((r) => ({ ...r, leftPct: 16 + Math.random() * 64 }));
    setFloatingReactions((prev) => [...prev, ...withPos]);
    const timer = window.setTimeout(() => {
      const ids = new Set(incoming.map((r) => r.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };

  const handleCopyInvite = () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  };

  const dispatchAction = async (action: YahtzeeAction) => {
    const res = await onAction(action);
    if (!res.ok && res.error) {
      setActionError(res.error);
      soundManager.playAlert();
    }
    return res;
  };

  const handleRoll = async () => {
    if (!isMyTurn || state.rollsLeft <= 0 || isRolling) return;
    setIsRolling(true);
    soundManager.playDice();
    clearRollTimer();
    rollTimerRef.current = window.setTimeout(() => {
      rollTimerRef.current = null;
      setIsRolling(false);
    }, 920);
    const res = await dispatchAction({ type: 'roll_dice', playerId: actingPlayerId });
    if (!res.ok) {
      clearRollTimer();
      setIsRolling(false);
    }
  };

  const handleToggleHold = async (dieIndex: number) => {
    if (!isMyTurn || !state.hasRolledThisTurn || state.rollsLeft <= 0) return;
    soundManager.playStone();
    await dispatchAction({ type: 'toggle_hold', playerId: actingPlayerId, dieIndex });
  };

  const handleScoreCategory = async (category: YahtzeeCategory) => {
    if (!isMyTurn || !state.hasRolledThisTurn) return;
    if (currentPlayer.scorecard[category] !== null) return;
    const preview = calculateYahtzeeCategoryScore(state.dice, category);
    if (preview >= 25) {
      soundManager.playCorrect();
      if (category === 'yahtzee' && preview >= 50) {
        confetti({
          particleCount: 95,
          spread: 80,
          origin: { y: 0.5 },
          colors: ['#FBBF24', '#38BDF8', '#F43F5E', '#34D399'],
        });
      }
    } else {
      soundManager.playCoin();
    }
    await dispatchAction({ type: 'score_category', playerId: actingPlayerId, category });
  };

  const handleRequestHint = () => {
    if (!isMyTurn || state.phase !== 'playing') return;
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    soundManager.playReaction();

    if (!state.hasRolledThisTurn) {
      setHintAdvice({
        text: '💡 Gợi ý: Nhấn "Tung 5 Xúc Xắc!" để bắt đầu lượt nhé!',
        key: Date.now(),
      });
      hintTimerRef.current = window.setTimeout(() => setHintAdvice(null), 3200);
      return;
    }

    // Run Yahtzee Bot EV solver strictly on-demand using a shallow proxy state
    const simHeld = [...state.held] as [boolean, boolean, boolean, boolean, boolean];
    const simState: YahtzeeState = {
      ...state,
      held: simHeld,
      players: state.players.map((p) =>
        p.id === currentPlayer.id ? { ...p, isBot: true } : p
      ),
    };

    let finalAction = getNextYahtzeeBotAction(simState);
    let steps = 0;
    while (finalAction?.type === 'toggle_hold' && steps < 6) {
      simHeld[finalAction.dieIndex] = !simHeld[finalAction.dieIndex];
      finalAction = getNextYahtzeeBotAction(simState);
      steps += 1;
    }

    if (finalAction?.type === 'score_category') {
      const meta = META_BY_ID[finalAction.category];
      const pts = calculateYahtzeeCategoryScore(state.dice, finalAction.category);
      setViewingPlayerId(currentPlayer.id);
      setHintAdvice({
        text: `💡 Gợi ý: Ghi vào ${meta.name} (+${pts}đ)!`,
        category: finalAction.category,
        key: Date.now(),
      });
    } else {
      const keepFaces = state.dice.filter((_, idx) => simHeld[idx]);
      const text =
        keepFaces.length > 0
          ? `💡 Gợi ý: Giữ xúc xắc [${keepFaces.join(', ')}] rồi tung lại!`
          : '💡 Gợi ý: Không giữ viên nào — tung lại cả 5 xúc xắc!';
      setHintAdvice({ text, key: Date.now() });
    }

    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      setHintAdvice(null);
    }, 3800);
  };

  const handleNextRound = async () => {
    soundManager.playCardDeal();
    await dispatchAction({ type: 'next_round', playerId: actingPlayerId });
  };

  const handleResetGame = async () => {
    soundManager.playCardDeal();
    await dispatchAction({ type: 'reset_game', playerId: actingPlayerId });
  };

  const handleSubmitChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const heldIndices = useMemo(
    () => state.held.map((h, i) => (h ? i : -1)).filter((i) => i >= 0),
    [state.held]
  );

  const viewingPlayer =
    state.players.find((p) => p.id === viewingPlayerId) ?? currentPlayer;
  const isViewingScorable =
    isMyTurn && state.hasRolledThisTurn && viewingPlayer.id === currentPlayer.id;

  // Compute live preview scores & highlight best open category
  const { previewMap, bestOpenScore } = useMemo(() => {
    const map = {} as Record<YahtzeeCategory, number>;
    let best = 0;
    for (const meta of YAHTZEE_CATEGORY_META) {
      const score = calculateYahtzeeCategoryScore(state.dice, meta.id);
      map[meta.id] = score;
      if (isViewingScorable && viewingPlayer.scorecard[meta.id] === null && score > best) {
        best = score;
      }
    }
    return { previewMap: map, bestOpenScore: best };
  }, [state.dice, isViewingScorable, viewingPlayer.scorecard]);

  const canHoldDice = isMyTurn && state.hasRolledThisTurn && state.rollsLeft > 0;
  const currentAvatar = getAvatarById(currentPlayer.avatarId);

  const renderCategoryRow = (cat: YahtzeeCategory) => {
    const meta = META_BY_ID[cat];
    const recorded = viewingPlayer.scorecard[cat];
    const isFilled = recorded !== null;
    const preview = previewMap[cat];
    const canPick = isViewingScorable && !isFilled;
    const isBestHint = canPick && bestOpenScore > 0 && preview === bestOpenScore;
    const isAiHinted = canPick && hintAdvice?.category === cat;
    const isJustScored =
      justScored !== null &&
      justScored.playerId === viewingPlayer.id &&
      justScored.category === cat;

    return (
      <button
        key={isJustScored ? `${cat}-${justScored.key}` : cat}
        type="button"
        disabled={!canPick}
        onClick={() => void handleScoreCategory(cat)}
        title={meta.hint}
        className={`flex-1 min-h-0 w-full flex items-center justify-between gap-1.5 rounded-lg border px-2 py-0.5 text-left transition ${
          isJustScored
            ? 'anim-tile-pop anim-cell-ripple bg-amber-400/25 border-amber-300 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
            : isAiHinted
              ? 'bg-emerald-500/30 border-emerald-300 ring-2 ring-emerald-300/90 text-white cursor-pointer shadow-[0_0_14px_rgba(52,211,153,0.45)] animate-pulse'
              : isFilled
                ? 'bg-white/5 border-white/10 text-white/75'
                : canPick
                  ? isBestHint
                    ? 'bg-amber-400/20 border-amber-300/80 hover:bg-amber-400/30 text-white cursor-pointer shadow-[0_0_12px_rgba(251,191,36,0.28)]'
                    : 'bg-sky-500/15 border-sky-300/35 hover:bg-sky-400/25 hover:border-sky-200 text-white cursor-pointer'
                  : 'bg-white/[0.03] border-white/10 text-white/50'
        }`}
      >
        <div className="min-w-0 flex flex-col justify-center">
          <div className="flex items-center gap-1">
            <span className="text-[11px] [@media(min-height:520px)]:text-xs font-extrabold truncate leading-tight">
              {meta.name}
            </span>
            {isAiHinted ? (
              <span className="rounded bg-emerald-400 px-1 py-0.2 text-[9px] font-black text-emerald-950 shrink-0">
                💡 Chọn!
              </span>
            ) : (
              isBestHint && <span className="text-[10px]">✨</span>
            )}
          </div>
          <span className="hidden [@media(min-height:560px)]:block text-[9px] text-white/55 truncate leading-tight">
            {meta.hint}
          </span>
        </div>

        <div className="shrink-0">
          {isFilled ? (
            <span className="inline-flex items-center justify-center min-w-[28px] rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] font-black text-sky-200">
              {recorded}
            </span>
          ) : canPick ? (
            <span
              className={`inline-flex items-center justify-center min-w-[32px] rounded-md px-1.5 py-0.5 text-[11px] font-black ${
                preview > 0
                  ? isBestHint
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-emerald-400/90 text-emerald-950'
                  : 'bg-white/10 text-white/60'
              }`}
            >
              +{preview}
            </span>
          ) : (
            <span className="text-[10px] font-bold text-white/30">—</span>
          )}
        </div>
      </button>
    );
  };

  return (
    <GameChromeV3
      preset="casino_sapphire"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayerId}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Thoát</span>
          </button>
          <div className="flex items-center gap-1.5 text-xs font-extrabold truncate">
            <span>🎯</span>
            <span className="truncate">Yahtzee 3D</span>
            <span className="hidden md:inline rounded-md bg-sky-400/25 border border-sky-300/35 px-1.5 py-0.5 text-[10px] font-black text-sky-100">
              #{snapshot.roomCode}
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="hidden sm:flex items-center gap-1 rounded-lg bg-sky-400/20 hover:bg-sky-400/30 border border-sky-300/30 px-2 py-1 text-[11px] font-bold text-sky-100 transition cursor-pointer"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              <span>{copiedInvite ? 'Đã copy' : 'Mời'}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-extrabold truncate">
          <span className="text-sky-200">Ván #{state.roundNumber}</span>
          <span className="text-white/40">•</span>
          <span className="truncate">
            {state.phase === 'game_over' && winnerPlayer
              ? `🏆 ${winnerPlayer.name} (${winnerPlayer.totalScore}đ)`
              : `Lượt: ${currentAvatar.emoji} ${currentPlayer.name} (${currentPlayer.filledCount}/13)`}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowChatDrawer(true)}
            className="relative flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label="Chat và nhật ký"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label="Luật chơi"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="hidden sm:flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label="Toàn màn hình"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-[11px] font-bold transition cursor-pointer"
              title="Quay lại sảnh phòng"
              aria-label="Quay lại sảnh phòng"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sảnh</span>
            </button>
          )}
        </>
      }
    >
      {/* Floating reactions */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.leftPct}%`, bottom: '18%' }}
            className="absolute animate-bounce text-2xl sm:text-3xl drop-shadow-lg"
          >
            {r.emoji}
          </div>
        ))}
      </div>

      {actionError && (
        <div className="fixed top-11 left-1/2 -translate-x-1/2 z-50 rounded-full bg-rose-600/95 border border-rose-300/40 px-3.5 py-1 text-xs font-extrabold text-white shadow-lg">
          ⚠️ {actionError}
        </div>
      )}

      {hintAdvice && (
        <div
          key={hintAdvice.key}
          className="pointer-events-none fixed bottom-2.5 right-2.5 z-50 max-w-[calc(100vw-24px)] sm:max-w-[440px] rounded-full bg-emerald-600 border border-emerald-200/80 px-3.5 py-1.5 text-xs font-black text-white shadow-xl anim-tile-pop truncate"
        >
          {hintAdvice.text}
        </div>
      )}

      {/* Main Landscape Zero-Scroll Layout */}
      <div className="flex-1 min-h-0 flex flex-row gap-2 p-1.5 [@media(min-height:520px)]:gap-3 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* LEFT COLUMN: 5-Dice 3D Stage + Roll CTA + Player Standings + Reactions */}
        <aside className="w-[245px] sm:w-[290px] [@media(min-height:520px)]:w-[375px] shrink-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0">
          {/* 5-Dice 3D Arena */}
          <div
            data-ui-slot="dice"
            data-ui-label="Khay Xúc Xắc 3D"
            className="shrink-0 rounded-2xl bg-gradient-to-b from-blue-950/90 to-slate-950/90 border border-sky-300/35 p-2 flex flex-col items-center gap-1.5 shadow-xl"
          >
            <div className="w-full flex items-center justify-between gap-1 text-[10px] [@media(min-height:520px)]:text-xs font-extrabold">
              <span className="text-sky-200 truncate">
                {currentAvatar.emoji} {currentPlayer.name}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {isMyTurn && state.phase === 'playing' && (
                  <button
                    type="button"
                    onClick={handleRequestHint}
                    title="Gợi ý nước đi tối ưu"
                    className="rounded-full bg-emerald-400/25 hover:bg-emerald-400/40 border border-emerald-300/60 px-2 py-0.5 text-[10px] font-black text-emerald-100 transition cursor-pointer active:scale-95"
                  >
                    💡 Gợi ý
                  </button>
                )}
                <span className="rounded-full bg-sky-400/20 border border-sky-300/35 px-2 py-0.5 text-[10px] font-black text-sky-100">
                  {state.phase === 'game_over'
                    ? 'Kết thúc'
                    : `Còn ${state.rollsLeft}/${state.settings.maxRollsPerTurn} lần`}
                </span>
              </div>
            </div>

            <DiceRoller3D
              values={[...state.dice]}
              faceMode="pips"
              rolling={isRolling}
              heldIndices={heldIndices}
              onToggleHold={canHoldDice ? (idx) => void handleToggleHold(idx) : undefined}
              size="sm"
              className="w-full h-16 [@media(min-height:520px)]:h-24"
            />

            <div className="text-[10px] text-sky-100/75 font-semibold text-center flex items-center gap-1">
              {canHoldDice ? (
                <>
                  <Lock className="w-2.5 h-2.5 text-amber-300" />
                  <span>Chạm xúc xắc để giữ • Hoặc chọn ô điểm bên phải</span>
                </>
              ) : state.phase === 'playing' && isMyTurn && !state.hasRolledThisTurn ? (
                <span>Nhấn nút bên dưới để tung 5 viên xúc xắc 3D!</span>
              ) : state.phase === 'playing' && isMyTurn && state.rollsLeft === 0 ? (
                <span className="text-amber-300 font-extrabold">
                  👉 Hết lượt tung — hãy chạm 1 ô điểm bên phải!
                </span>
              ) : (
                <span className="truncate">{state.lastEvent}</span>
              )}
            </div>

            {state.phase === 'playing' ? (
              <button
                type="button"
                disabled={!isMyTurn || state.rollsLeft <= 0 || isRolling}
                onClick={() => void handleRoll()}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 hover:brightness-110 disabled:opacity-45 px-3 py-1.5 [@media(min-height:520px)]:py-2 text-xs [@media(min-height:520px)]:text-sm font-black text-slate-950 shadow-lg transition cursor-pointer active:scale-95"
              >
                <Dices className="w-4 h-4" />
                {currentPlayer.isBot
                  ? `🤖 ${currentPlayer.name} đang tính...`
                  : !isMyTurn
                    ? `Chờ ${currentPlayer.name}...`
                    : !state.hasRolledThisTurn
                      ? 'Tung 5 Xúc Xắc!'
                      : state.rollsLeft > 0
                        ? `Tung Lại (còn ${state.rollsLeft} lần)`
                        : 'Chọn ô điểm bên phải →'}
              </button>
            ) : (
              <div className="w-full flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleNextRound()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-110 px-3 py-2 text-xs font-black text-emerald-950 shadow-lg transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Ván Tiếp Theo
                </button>
                <button
                  type="button"
                  onClick={() => void handleResetGame()}
                  className="inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 p-2 text-white transition cursor-pointer"
                  title="Reset điểm"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Players Scoreboard Cards (Click any player to inspect their scorecard) */}
          <div
            data-ui-slot="players"
            data-ui-label="Người Chơi"
            className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-slate-950/60 border border-white/15 p-1.5 flex flex-col gap-1"
          >
            {state.players.map((p) => {
              const avatar = getAvatarById(p.avatarId);
              const isTurn = currentPlayer.id === p.id && state.phase === 'playing';
              const isSelected = viewingPlayer.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setViewingPlayerId(p.id)}
                  className={`w-full flex items-center justify-between gap-1.5 rounded-xl px-2 py-1.5 border text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500/20 border-sky-300/70'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base shrink-0">{avatar.emoji}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] font-extrabold truncate">{p.name}</span>
                        {isTurn && (
                          <span className="rounded bg-amber-400 px-1 text-[8px] font-black text-amber-950">
                            Lượt
                          </span>
                        )}
                      </div>
                      <div className="text-[9px] text-white/65 font-semibold">
                        {p.filledCount}/13 ô • Trên {p.upperSubtotal}/{YAHTZEE_UPPER_BONUS_THRESHOLD}
                        {p.upperBonus > 0 ? ' (+35⭐)' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-black text-amber-300">{p.totalScore}đ</div>
                    <div className="inline-flex items-center gap-0.5 text-[9px] text-white/65">
                      <Trophy className="w-2.5 h-2.5 text-amber-300" />
                      {state.scores[p.id] ?? 0}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Emoji Bar safely on bottom-left (never collides with bottom-right Dare Wheel) */}
          <div
            data-ui-slot="reactions"
            data-ui-label="Thanh Cảm Xúc"
            className="shrink-0 flex items-center justify-between gap-0.5 rounded-xl bg-slate-950/60 border border-white/15 px-1.5 py-1"
          >
            {REACTION_EMOJIS.slice(0, 6).map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="rounded-lg hover:bg-white/15 active:scale-90 p-1 text-sm leading-none transition cursor-pointer"
                aria-label={`Thả cảm xúc ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </aside>

        {/* RIGHT SECTION: Compact 2-Column 13-Category Scorecard */}
        <section
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Thao Tác"
          className="flex-1 min-w-0 h-full flex flex-col rounded-2xl bg-slate-950/65 border border-sky-300/25 p-1.5 [@media(min-height:520px)]:p-2.5 overflow-hidden"
        >
          {/* Scorecard Header */}
          <div className="shrink-0 flex items-center justify-between gap-2 pb-1 mb-1 border-b border-white/10">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs [@media(min-height:520px)]:text-sm font-black text-sky-200 truncate">
                📋 Bảng Điểm: {viewingPlayer.name}
              </span>
              {viewingPlayer.id !== currentPlayer.id && state.phase === 'playing' && (
                <button
                  type="button"
                  onClick={() => setViewingPlayerId(currentPlayer.id)}
                  className="shrink-0 rounded-full bg-amber-400/25 border border-amber-300/40 px-2 py-0.5 text-[9px] font-black text-amber-200 cursor-pointer"
                >
                  Về bảng {currentPlayer.name}
                </button>
              )}
            </div>
            <div className="shrink-0 inline-flex items-center gap-1.5 text-[11px] font-black">
              <span className="text-white/60">Tổng:</span>
              <span className="rounded-full bg-amber-400/20 border border-amber-300/40 px-2 py-0.5 text-amber-200">
                {viewingPlayer.totalScore} điểm
              </span>
            </div>
          </div>

          {/* 2-Column 13-Category Grid (7 rows left [6 upper + bonus], 7 rows right [7 lower]) */}
          <div className="flex-1 min-h-0 grid grid-cols-2 gap-1.5 [@media(min-height:520px)]:gap-2.5 overflow-hidden">
            {/* Upper Section (6 categories + Bonus bar = 7 equal flex rows) */}
            <div className="flex flex-col gap-1 min-h-0">
              {YAHTZEE_UPPER_CATEGORIES.map((cat) => renderCategoryRow(cat))}
              <div
                className={`flex-1 min-h-0 flex items-center justify-between gap-1 rounded-lg border px-2 py-0.5 ${
                  viewingPlayer.upperBonus > 0
                    ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-200'
                    : 'bg-white/5 border-dashed border-white/20 text-white/70'
                }`}
              >
                <span className="text-[10px] [@media(min-height:520px)]:text-xs font-extrabold truncate">
                  ⭐ Thưởng ≥{YAHTZEE_UPPER_BONUS_THRESHOLD}
                </span>
                <span className="text-[10px] [@media(min-height:520px)]:text-xs font-black shrink-0">
                  {viewingPlayer.upperBonus > 0
                    ? `+${YAHTZEE_UPPER_BONUS_POINTS}`
                    : `${viewingPlayer.upperSubtotal}/${YAHTZEE_UPPER_BONUS_THRESHOLD}`}
                </span>
              </div>
            </div>

            {/* Lower Section (7 categories = 7 equal flex rows) */}
            <div className="flex flex-col gap-1 min-h-0">
              {YAHTZEE_LOWER_CATEGORIES.map((cat) => renderCategoryRow(cat))}
            </div>
          </div>
        </section>
      </div>

      {/* Rules Modal */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-sky-300/35 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-black text-sky-300">🎯 Luật Chơi Yahtzee 5 Viên 3D</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-white/85 leading-relaxed">
              <li>• Mỗi lượt bạn có tối đa <strong>3 lần tung</strong> 5 viên xúc xắc 3D.</li>
              <li>• Sau lần tung đầu, chạm vào bất kỳ viên xúc xắc nào để <strong>🔒 GIỮ</strong> lại, rồi tung tiếp các viên còn lại!</li>
              <li>• Sau đó chọn <strong>1 trong 13 ô điểm</strong> chưa ghi ở bảng bên phải (hệ thống tự tính sẵn điểm xem trước + gợi ý ✨).</li>
              <li>• <strong>Thưởng Phần Trên</strong>: Tổng 6 mặt (1–6) đạt từ <strong>63 điểm</strong> trở lên được thưởng ngay <strong>+35 điểm</strong>!</li>
              <li>• <strong>Yahtzee (5 mặt giống nhau)</strong> ghi thẳng <strong>50 điểm</strong>! Sau 13 lượt, ai cao điểm nhất thắng!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat & Logs Drawer */}
      {showChatDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-xs h-full bg-slate-900 border-l border-white/15 flex flex-col p-3 text-white shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDrawerTab('chat')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'chat' ? 'bg-sky-400 text-slate-950' : 'bg-white/10 text-white/75'
                  }`}
                >
                  <MessageCircleHeart className="w-3.5 h-3.5" />
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('logs')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'logs' ? 'bg-sky-400 text-slate-950' : 'bg-white/10 text-white/75'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  Nhật ký
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawerTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5">
                  {snapshot.chat.length === 0 ? (
                    <p className="text-center text-xs text-white/50 py-6">Chưa có tin nhắn nào 💬</p>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div key={msg.id} className="rounded-xl bg-white/10 px-2.5 py-1.5 text-xs">
                        <span className="font-black text-sky-300">{msg.senderName}: </span>
                        <span className="text-white/90">{msg.text}</span>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>
                <form onSubmit={(e) => void handleSubmitChat(e)} className="pt-2 flex gap-1.5">
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn gì đó..."
                    maxLength={140}
                    className="flex-1 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-sky-300"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 px-2.5 py-1.5 cursor-pointer"
                    aria-label="Gửi"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5">
                {state.logs.map((entry) => (
                  <div key={entry.id} className="rounded-xl bg-white/5 px-2.5 py-1.5 text-xs text-white/85">
                    <span className="mr-1.5">{entry.emoji}</span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
