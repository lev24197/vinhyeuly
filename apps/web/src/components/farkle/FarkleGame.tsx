import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  findBestFarkleSelection,
  getFarkleCurrentPlayer,
  getFarklePlayer,
  getScoringDieIndices,
  type FarkleAction,
  type FarkleDie,
  type FarklePlayer,
  type FarkleState,
} from '../../../../../packages/shared/src/games/farkle/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Lightbulb,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameChromeV3 } from '../shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface FarkleGameProps {
  snapshot: RoomSnapshot;
  state: FarkleState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: FarkleAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

/** 3×3 pip positions (0..8) for standard die faces 1..6. */
const DIE_PIP_POSITIONS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function PipDieFace({
  die,
  isScoringHint,
  canClick,
  rollingAnim,
  onClick,
}: {
  die: FarkleDie;
  isScoringHint: boolean;
  canClick: boolean;
  rollingAnim: boolean;
  onClick: () => void;
}) {
  const pips = DIE_PIP_POSITIONS[die.value] ?? DIE_PIP_POSITIONS[1];
  const isLocked = die.status === 'locked';
  const isSelected = die.status === 'selected';
  const isRedPip = die.value === 1 || die.value === 4;

  return (
    <button
      type="button"
      disabled={!canClick || isLocked}
      onClick={onClick}
      data-farkle-die={die.id}
      data-farkle-die-status={die.status}
      className={`relative w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-2xl border-2 border-b-4 p-1.5 sm:p-2 grid grid-cols-3 grid-rows-3 place-items-center transition-all duration-150 select-none ${
        rollingAnim && die.status === 'active' ? 'farkle-die-pop' : ''
      } ${
        isLocked
          ? 'bg-gradient-to-b from-amber-200 to-amber-300 border-amber-500 opacity-70 scale-95 cursor-default'
          : isSelected
            ? 'bg-gradient-to-b from-amber-50 to-amber-200 border-amber-400 ring-2 ring-amber-300 -translate-y-1.5 shadow-[0_8px_18px_rgba(251,191,36,0.45)] cursor-pointer'
            : isScoringHint
              ? 'bg-gradient-to-b from-[#fffdf8] to-[#f5e8cf] border-amber-300 hover:-translate-y-1 cursor-pointer shadow-md'
              : 'bg-gradient-to-b from-slate-100 to-slate-300 border-slate-400 opacity-80 cursor-pointer'
      }`}
    >
      {Array.from({ length: 9 }).map((_, cellIdx) => {
        const hasPip = pips.includes(cellIdx);
        return (
          <span
            key={cellIdx}
            className={`rounded-full transition-transform ${
              hasPip
                ? die.value === 1
                  ? 'w-3 h-3 sm:w-4 sm:h-4 bg-rose-600'
                  : isRedPip
                    ? 'w-2 h-2 sm:w-2.5 sm:h-2.5 bg-rose-600'
                    : 'w-2 h-2 sm:w-2.5 sm:h-2.5 bg-slate-900'
                : 'w-1 h-1 opacity-0'
            }`}
          />
        );
      })}

      {/* Corner State Pill */}
      {isLocked && (
        <span className="absolute -top-1.5 -right-1.5 px-1 py-0.2 rounded-full bg-amber-600 text-[8px] font-black text-white border border-amber-200">
          Khóa
        </span>
      )}
      {isSelected && (
        <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-emerald-500 text-[9px] font-black text-white border border-white flex items-center justify-center">
          ✓
        </span>
      )}
      {!isLocked && !isSelected && isScoringHint && (
        <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1 rounded bg-amber-500 text-[8px] font-black text-slate-950 leading-tight whitespace-nowrap">
          +{die.value === 1 ? '100' : die.value === 5 ? '50' : 'Bộ'}
        </span>
      )}
    </button>
  );
}

export function FarkleGame({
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
}: FarkleGameProps) {
  const [busy, setBusy] = useState(false);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [calloutRibbon, setCalloutRibbon] = useState<string | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [readChatCount, setReadChatCount] = useState(snapshot.chat.length);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  const lastBannerKeyRef = useRef<string>('');
  const lastRollNumRef = useRef<number>(state.rollNumber);
  const celebratedMatchRef = useRef<string | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const ribbonTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const rollAnimTimerRef = useRef<number | null>(null);

  const isHost = snapshot.hostId === myPlayerId;
  const isLocalHotSeat =
    mode === 'local' &&
    state.players.length >= 2 &&
    state.players.every((p) => !p.isBot);

  const currentPlayer = getFarkleCurrentPlayer(state);
  const myPlayer = getFarklePlayer(state, myPlayerId) ?? state.players[0];

  const isMyTurn =
    state.phase === 'playing' &&
    (isLocalHotSeat ? !currentPlayer.isBot : currentPlayer.id === myPlayerId);

  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer?.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);

  const scoringHintSet = useMemo(() => {
    if (state.turnStage !== 'selecting') return new Set<number>();
    return new Set(getScoringDieIndices(state.dice));
  }, [state.dice, state.turnStage]);

  const bestSelection = useMemo(
    () => (state.turnStage === 'selecting' ? findBestFarkleSelection(state.dice) : null),
    [state.dice, state.turnStage],
  );

  const selectedCount = useMemo(
    () => state.dice.filter((d) => d.status === 'selected').length,
    [state.dice],
  );
  const activeCount = useMemo(
    () => state.dice.filter((d) => d.status === 'active').length,
    [state.dice],
  );
  const willTriggerHotDice =
    state.turnStage === 'selecting' && state.selectedValid && activeCount === 0;

  const prospectiveBankPoints =
    state.turnStage === 'selecting'
      ? state.turnScore +
        (selectedCount > 0 ? (state.selectedValid ? state.selectedScore : 0) : bestSelection?.points ?? 0)
      : 0;

  const showError = useCallback((msg: string) => {
    setToastError(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastError(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  // Animate dice pop when rollNumber advances
  useEffect(() => {
    if (state.rollNumber !== lastRollNumRef.current) {
      lastRollNumRef.current = state.rollNumber;
      setRollingAnim(true);
      if (rollAnimTimerRef.current !== null) window.clearTimeout(rollAnimTimerRef.current);
      rollAnimTimerRef.current = window.setTimeout(() => {
        setRollingAnim(false);
        rollAnimTimerRef.current = null;
      }, 320);
    }
  }, [state.rollNumber]);

  // 1.4s zero-blur Callout Ribbon & SFX
  useEffect(() => {
    if (!state.lastBanner) return;
    const key = `${state.rollNumber}_${state.turnCount}_${state.phase}_${state.lastBanner}`;
    if (lastBannerKeyRef.current === key) return;
    lastBannerKeyRef.current = key;

    setCalloutRibbon(state.lastBanner);
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);

    if (state.lastBanner.includes('HOT DICE')) {
      soundManager.playBigHit();
      triggerHaptic('success');
    } else if (state.lastBanner.includes('FARKLE')) {
      soundManager.playAlert();
      triggerHaptic('medium');
    } else if (state.lastBanner.includes('LƯU')) {
      soundManager.playCorrect();
      triggerHaptic('light');
    }
  }, [state.lastBanner, state.phase, state.rollNumber, state.turnCount]);

  // Match celebration confetti on game_over
  useEffect(() => {
    if (state.phase !== 'game_over' || !state.winnerId) {
      celebratedMatchRef.current = null;
      return;
    }
    const key = `${state.winnerId}_${state.turnCount}_${state.updatedAt}`;
    if (celebratedMatchRef.current === key) return;
    celebratedMatchRef.current = key;

    if (state.winnerId === myPlayer?.id || isLocalHotSeat) {
      soundManager.playWin();
      triggerHaptic('success');
      void confetti({
        particleCount: 85,
        spread: 85,
        origin: { y: 0.56 },
        disableForReducedMotion: true,
      });
    } else {
      soundManager.playAlert();
    }
  }, [isLocalHotSeat, myPlayer?.id, state.phase, state.turnCount, state.updatedAt, state.winnerId]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (rollAnimTimerRef.current !== null) window.clearTimeout(rollAnimTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (showChat) setReadChatCount(snapshot.chat.length);
  }, [showChat, snapshot.chat.length]);

  useEffect(() => {
    const incoming: ReactionEvent[] = (snapshot.recentReactions ?? []).filter(
      (r) => !seenReactionIdsRef.current.has(r.id),
    );
    if (incoming.length === 0) return;
    soundManager.playReaction();
    for (const r of incoming) {
      seenReactionIdsRef.current.add(r.id);
      setFloatingReactions((prev) => [
        ...prev.slice(-5),
        {
          id: r.id,
          emoji: r.emoji,
          playerName: r.senderName,
          leftPct: 16 + Math.floor(Math.random() * 66),
        },
      ]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2200);
    }
  }, [snapshot.recentReactions]);

  const dispatchAction = useCallback(
    async (action: FarkleAction) => {
      if (busy) return;
      setBusy(true);
      try {
        const res = await onAction(action);
        if (!res.ok && res.error) {
          showError(res.error);
          soundManager.playAlert();
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, onAction, showError],
  );

  const handleRoll = useCallback(() => {
    if (!isMyTurn || busy) return;
    soundManager.playDice();
    triggerHaptic('light');
    if (state.turnStage === 'ready_to_roll') {
      void dispatchAction({ type: 'ROLL_DICE', playerId: currentPlayer.id });
    } else if (state.selectedValid) {
      void dispatchAction({ type: 'ROLL_AGAIN', playerId: currentPlayer.id });
    }
  }, [busy, currentPlayer.id, dispatchAction, isMyTurn, state.selectedValid, state.turnStage]);

  const handleSelectBest = useCallback(() => {
    if (!isMyTurn || busy || state.turnStage !== 'selecting') return;
    soundManager.playCardDeal();
    triggerHaptic('light');
    void dispatchAction({ type: 'SELECT_BEST_SCORING', playerId: currentPlayer.id });
  }, [busy, currentPlayer.id, dispatchAction, isMyTurn, state.turnStage]);

  const handleBank = useCallback(() => {
    if (!isMyTurn || busy || state.turnStage !== 'selecting') return;
    void dispatchAction({ type: 'BANK_TURN', playerId: currentPlayer.id });
  }, [busy, currentPlayer.id, dispatchAction, isMyTurn, state.turnStage]);

  const handleToggleDie = useCallback(
    (dieIndex: number) => {
      if (!isMyTurn || busy || state.turnStage !== 'selecting') return;
      soundManager.playStone();
      triggerHaptic('light');
      void dispatchAction({ type: 'TOGGLE_DIE', playerId: currentPlayer.id, dieIndex });
    },
    [busy, currentPlayer.id, dispatchAction, isMyTurn, state.turnStage],
  );

  const handleRematch = useCallback(() => {
    soundManager.playCorrect();
    void dispatchAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId });
  }, [dispatchAction, myPlayer?.id, myPlayerId]);

  // Keyboard shortcuts: Space=Roll/RollAgain, Enter/B=Bank, H=Best Select, 1..6=Toggle Die
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || showRules || showChat || !isMyTurn) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleRoll();
      } else if (e.key === 'Enter' || e.key === 'b' || e.key === 'B') {
        if (state.turnStage === 'selecting') {
          e.preventDefault();
          handleBank();
        }
      } else if (e.key === 'h' || e.key === 'H') {
        if (state.turnStage === 'selecting') {
          e.preventDefault();
          handleSelectBest();
        }
      } else if (e.key >= '1' && e.key <= '6' && state.turnStage === 'selecting') {
        e.preventDefault();
        handleToggleDie(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBank, handleRoll, handleSelectBest, handleToggleDie, isMyTurn, showChat, showRules, state.turnStage]);

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const winnerPlayer = state.winnerId ? getFarklePlayer(state, state.winnerId) : null;

  const renderPlayerCard = (player: FarklePlayer) => {
    const avatar = getAvatarById(player.avatarId);
    const active = state.phase === 'playing' && currentPlayer.id === player.id;
    const pct = Math.min(100, Math.round((player.score / state.targetScore) * 100));

    return (
      <div
        key={player.id}
        className={`rounded-xl border px-2 py-1 [@media(min-height:480px)]:py-1.5 transition-all ${
          active
            ? 'bg-amber-950/75 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
            : 'bg-stone-950/70 border-white/12 opacity-85'
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm shrink-0">{avatar.emoji}</span>
            <span className="text-[11px] font-black text-white truncate">{player.name}</span>
          </div>
          <span className="text-xs font-black text-amber-200 shrink-0 tabular-nums">
            {player.score}đ
          </span>
        </div>
        <div className="mt-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              active
                ? 'bg-gradient-to-r from-amber-400 to-rose-400'
                : 'bg-gradient-to-r from-amber-500/70 to-yellow-300/70'
            }`}
            style={{ width: `${Math.max(4, pct)}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <GameChromeV3
      preset="wood_royal"
      celebrate={isWinner}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            title="Về trang chính"
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              title="Về sảnh chờ"
              className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sảnh</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-amber-200 truncate">
            <span>🎲</span>
            <span className="hidden md:inline">Đổ Xí Ngầu Tham Lam 3000</span>
            <span className="hidden min-[440px]:inline md:hidden">Xí Ngầu 3000</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-300/50 text-amber-100 shrink-0">
            Mốc {state.targetScore}đ
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white truncate">
            {isGameOver ? '👑 Kết thúc' : `Lượt ${currentPlayer.name}`}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            title="Chép link mời"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật Farkle 3000"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            title="Trò chuyện"
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-[9px] font-black text-white flex items-center justify-center">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-rose-300" />
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </>
      }
    >
      <style>{`
        @keyframes farkleDiePop {
          0% { transform: scale(0.65) rotate(-14deg); }
          65% { transform: scale(1.08) rotate(6deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        .farkle-die-pop { animation: farkleDiePop 280ms cubic-bezier(0.22, 1, 0.36, 1); }
      `}</style>

      <div className="h-full min-h-0 flex flex-col sm:flex-row items-stretch justify-center gap-2 p-1.5 sm:p-2 overflow-hidden relative">
        {/* Floating Reactions Layer */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              className="absolute bottom-16 animate-bounce text-center"
              style={{ left: `${r.leftPct}%` }}
            >
              <div className="text-2xl sm:text-3xl drop-shadow">{r.emoji}</div>
              <div className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-950/90 border border-white/15 text-white/90">
                {r.playerName}
              </div>
            </div>
          ))}
        </div>

        {/* SLOT 1: VELVET-GOLD 6-DICE TRAY */}
        <section
          data-ui-slot="board"
          className="relative flex-1 min-w-0 min-h-0 rounded-2xl border-2 border-amber-400/45 bg-gradient-to-b from-[#2b141c]/95 via-[#1f0f17]/95 to-[#160a10]/95 p-2.5 sm:p-4 flex flex-col justify-between overflow-hidden"
        >
          {/* Top Status Row: Turn Points + Selection Points */}
          <div className="flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="inline-flex items-center gap-1.5">
              <span className="px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-300/50 text-xs sm:text-sm font-black text-amber-200 tabular-nums">
                Điểm lượt: +{state.turnScore}đ
              </span>
              {state.turnStage === 'selecting' && (
                <span
                  className={`px-2.5 py-1 rounded-xl border text-xs sm:text-sm font-black tabular-nums ${
                    state.selectedValid
                      ? 'bg-emerald-500/25 border-emerald-300/60 text-emerald-100'
                      : selectedCount > 0
                        ? 'bg-rose-500/25 border-rose-300/60 text-rose-100'
                        : 'bg-white/10 border-white/15 text-slate-300'
                  }`}
                >
                  Chọn: +{state.selectedScore}đ
                </span>
              )}
            </div>

            {state.hotDiceCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-orange-500/30 border border-orange-300 text-[10px] font-black text-orange-100">
                🔥 HOT DICE ×{state.hotDiceCount}
              </span>
            )}
          </div>

          {/* Center 6 Chunky 3D-Shaded Interactive Dice */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2 py-1">
            {state.turnStage === 'ready_to_roll' ? (
              <div className="text-center space-y-1.5">
                <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap opacity-85">
                  {state.dice.map((die) => (
                    <PipDieFace
                      key={die.id}
                      die={die}
                      isScoringHint={false}
                      canClick={false}
                      rollingAnim={false}
                      onClick={() => {}}
                    />
                  ))}
                </div>
                <div className="text-xs sm:text-sm font-extrabold text-amber-100">
                  {state.lastFarkleDice
                    ? `💥 Vừa bị FARKLE (${state.lastFarkleDice.join('-')})! ${currentPlayer.name} đổ lại 6 viên mới!`
                    : `🎲 Lượt ${currentPlayer.name} — Nhấn Đổ Xí Ngầu để mở lượt!`}
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
                  {state.dice.map((die) => (
                    <PipDieFace
                      key={die.id}
                      die={die}
                      isScoringHint={scoringHintSet.has(die.id)}
                      canClick={isMyTurn && !busy}
                      rollingAnim={rollingAnim}
                      onClick={() => handleToggleDie(die.id)}
                    />
                  ))}
                </div>
                <div className="text-[11px] sm:text-xs font-bold text-amber-100/90 text-center">
                  {toastError ? (
                    <span className="text-rose-300">{toastError}</span>
                  ) : state.selectedLabel ? (
                    <span className="text-emerald-200">
                      ✨ Đang chọn: {state.selectedLabel} (+{state.selectedScore}đ)
                    </span>
                  ) : selectedCount > 0 && !state.selectedValid ? (
                    <span className="text-rose-300">
                      ⚠️ Có viên không tính điểm — bỏ chọn viên đó hoặc bấm Chọn đẹp!
                    </span>
                  ) : (
                    <span>Chạm viên xí ngầu có chấm điểm (hoặc bấm Chọn đẹp / Lưu ngay)</span>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Bottom Compact Scoring Cheat-Sheet Strip */}
          <div className="shrink-0 rounded-xl bg-black/35 border border-amber-300/20 px-2.5 py-1 flex items-center justify-center gap-2 sm:gap-3 flex-wrap text-[10px] sm:text-[11px] font-extrabold text-amber-200/90">
            <span>1 = 100</span>
            <span>·</span>
            <span>5 = 50</span>
            <span>·</span>
            <span>Bộ 3 = ×100 (111=1000)</span>
            <span>·</span>
            <span>Sảnh 1–6 = 1500</span>
            <span>·</span>
            <span>3 Đôi = 1500</span>
          </div>

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-9 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-orange-500 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: SCOREBOARD & PUSH-YOUR-LUCK CONTROLS */}
        <aside
          data-ui-slot="controls"
          className="w-full sm:w-[250px] md:w-[285px] shrink-0 sm:h-full rounded-2xl border border-amber-400/30 bg-[#1a0d14]/95 p-2 sm:p-2.5 pb-2 [@media(min-height:520px)]:pb-11 flex flex-col justify-between gap-1.5 overflow-hidden"
        >
          {/* Scoreboard Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5 shrink-0">
            {state.players.map((p) => renderPlayerCard(p))}
          </div>

          {/* Primary Push-Your-Luck Action Buttons */}
          <div className="space-y-1.5 shrink-0">
            {state.turnStage === 'ready_to_roll' ? (
              <button
                type="button"
                disabled={!isMyTurn || busy}
                onClick={handleRoll}
                data-farkle-roll="true"
                className="w-full h-11 sm:h-12 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs sm:text-sm shadow-[0_6px_20px_rgba(245,158,11,0.4)] inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer"
              >
                <span>🎲 ĐỔ 6 XÍ NGẦU!</span>
                <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-black/25 font-mono">
                  Space
                </span>
              </button>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={!isMyTurn || busy}
                    onClick={handleSelectBest}
                    data-farkle-best="true"
                    className="h-9 rounded-xl bg-violet-600/85 hover:bg-violet-500 disabled:opacity-45 text-white font-black text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer transition active:scale-95"
                  >
                    <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                    <span>Chọn đẹp</span>
                  </button>
                  <button
                    type="button"
                    disabled={!isMyTurn || busy || (selectedCount > 0 && !state.selectedValid)}
                    onClick={handleBank}
                    data-farkle-bank="true"
                    className="h-9 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer transition active:scale-95"
                  >
                    <span>💰 Lưu +{prospectiveBankPoints}đ</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!isMyTurn || busy || !state.selectedValid}
                  onClick={handleRoll}
                  data-farkle-roll-again="true"
                  className={`w-full h-10 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer disabled:opacity-40 ${
                    willTriggerHotDice
                      ? 'bg-gradient-to-r from-orange-500 via-rose-500 to-amber-400 text-white shadow-[0_6px_18px_rgba(249,115,22,0.5)]'
                      : 'bg-gradient-to-r from-amber-500 to-orange-600 text-white'
                  }`}
                >
                  <span>
                    {willTriggerHotDice
                      ? '🔥 HOT DICE! ĐỔ 6 VIÊN!'
                      : `🎲 Đổ Tiếp (${activeCount} viên)`}
                  </span>
                </button>
              </>
            )}

            <div className="flex items-center gap-1">
              {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/20 border border-white/10 text-xs flex items-center justify-center cursor-pointer shrink-0"
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="flex-1 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <MessageCircleHeart className="w-3 h-3" />
                <span>Chat</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRematch}
                className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Mới</span>
              </button>
            </div>
          </div>
        </aside>

        {/* GAME OVER MODAL (pb-16 so Dare Wheel never overlaps on 844x390) */}
        {isGameOver && (
          <div className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-3 pb-16">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/60 bg-gradient-to-b from-[#2f141e] to-[#14090f] p-4 sm:p-5 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {winnerPlayer ? `${winnerPlayer.name} Vô Địch Farkle!` : 'Kết Thúc Ván Farkle!'}
              </h2>
              <p className="text-xs sm:text-sm text-amber-200 mt-0.5">{state.statusText}</p>

              <div className="grid grid-cols-2 gap-2 my-3">
                {state.players.map((p) => {
                  const av = getAvatarById(p.avatarId);
                  const won = p.id === state.winnerId;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl p-2.5 border ${
                        won
                          ? 'bg-amber-500/20 border-amber-300/60'
                          : 'bg-white/5 border-white/15'
                      }`}
                    >
                      <div className="text-xl">{av.emoji}</div>
                      <div className="text-xs font-black text-white truncate">{p.name}</div>
                      <div className="text-base font-black text-amber-200">{p.score}đ</div>
                      <div className="text-[10px] text-amber-100/80">
                        Max lượt +{p.bestTurn}đ · Farkle {p.farkles}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRematch}
                  className="px-4 h-10 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Đổ ván mới</span>
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void onBackToLobby()}
                    className="px-3.5 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    Về sảnh
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* RULES MODAL */}
        {showRules && (
          <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3">
            <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl border border-amber-300/40 bg-[#210f17] p-4 sm:p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-base sm:text-lg font-black text-amber-200">
                  🎲 Luật Đổ Xí Ngầu Tham Lam (Farkle 3000)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-amber-50/90 list-disc pl-4">
                <li>
                  Đổ 6 xí ngầu, chọn ít nhất 1 tổ hợp ăn điểm rồi quyết định{' '}
                  <strong className="text-emerald-300">💰 Lưu Điểm</strong> an toàn hoặc mạo hiểm{' '}
                  <strong className="text-amber-300">🎲 Đổ Tiếp</strong> các viên còn lại!
                </li>
                <li>
                  <strong className="text-rose-300">💥 FARKLE:</strong> Nếu lần đổ không có viên nào ăn điểm, bạn mất toàn bộ điểm tích lũy trong lượt đó và đổi lượt!
                </li>
                <li>
                  <strong className="text-orange-300">🔥 HOT DICE:</strong> Nếu cả 6 viên đều ăn điểm, bạn được đổ lại cả 6 viên mới mà vẫn giữ nguyên điểm lượt!
                </li>
                <li>
                  Bảng điểm: <strong>1 = 100</strong> · <strong>5 = 50</strong> · <strong>Bộ 3 (111=1000, NNN=N×100)</strong> · <strong>Tứ quý = 1000</strong> · <strong>Ngũ quý = 2000</strong> · <strong>Lục quý = 3000</strong> · <strong>Sảnh 1–6 / 3 Đôi = 1500</strong> · <strong>2 Bộ Ba = 2500</strong>. Ai chạm <strong>{state.targetScore}đ</strong> trước thắng!
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#1a0d14] border-l border-amber-300/20 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">💬 Trò chuyện Farkle</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-xs text-amber-200/60 mt-8">
                  Chưa có tin nhắn. Cổ vũ nhau đổ ra Hot Dice nào!
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-2.5 py-1.5 text-xs ${
                      msg.senderId === myPlayerId
                        ? 'bg-amber-600/35 border border-amber-300/35 ml-5'
                        : 'bg-white/10 border border-white/10 mr-5'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-amber-200">{msg.senderName}</div>
                    <div className="text-white break-words">{msg.text}</div>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => void handleSendChatSubmit(e)}
              className="p-2 border-t border-white/15 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhắn tin..."
                maxLength={140}
                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="h-8 w-8 rounded-lg bg-amber-600 hover:bg-amber-500 text-white flex items-center justify-center cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </GameChromeV3>
  );
}
