import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  TAIXIU_BET_CHIPS,
  getAvatarById,
  getTaiXiuPlayer,
  getTaiXiuTotalBet,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TaiXiuAction,
  type TaiXiuBetOption,
  type TaiXiuPlayer,
  type TaiXiuState,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Coins,
  Crown,
  Dices,
  HelpCircle,
  History,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiceRoller3D } from '../../three';
import { GameChromeV3 } from '../shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface TaiXiuGameProps {
  snapshot: RoomSnapshot;
  state: TaiXiuState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: TaiXiuAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

export function TaiXiuGame({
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
}: TaiXiuGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const humanPlayers = useMemo(() => state.players.filter((p) => !p.isBot), [state.players]);
  const isLocalHotSeat = mode === 'local' && humanPlayers.length > 1;

  const [selectedLocalPlayerId, setSelectedLocalPlayerId] = useState<string>(myPlayerId);

  useEffect(() => {
    if (!isLocalHotSeat) {
      setSelectedLocalPlayerId(myPlayerId);
      return;
    }
    const current = state.players.find((p) => p.id === selectedLocalPlayerId && !p.isBot);
    if (!current || (state.phase === 'betting' && current.ready)) {
      const nextUnready = humanPlayers.find((p) => !p.ready);
      if (nextUnready) setSelectedLocalPlayerId(nextUnready.id);
      else if (humanPlayers[0]) setSelectedLocalPlayerId(humanPlayers[0].id);
    }
  }, [isLocalHotSeat, humanPlayers, myPlayerId, selectedLocalPlayerId, state.phase, state.players]);

  const activePlayerId = isLocalHotSeat ? selectedLocalPlayerId : myPlayerId;
  const activePlayer: TaiXiuPlayer | undefined =
    getTaiXiuPlayer(state, activePlayerId) ?? state.players[0];

  const [selectedChip, setSelectedChip] = useState<number>(50);
  const [isRolling, setIsRolling] = useState(false);
  const [isRebetting, setIsRebetting] = useState(false);
  const [savedBetsTick, setSavedBetsTick] = useState(0);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    text: string;
    subtext: string;
    tone: 'triple' | 'tai' | 'xiu';
    key: number;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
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

  const latestHistoryRound = state.history[0]?.roundNumber ?? 0;
  const prevHistoryRoundRef = useRef<number>(latestHistoryRound);
  const rollTimerRef = useRef<number | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);
  const lastBetsByPlayerRef = useRef<Map<string, Partial<Record<TaiXiuBetOption, number>>>>(new Map());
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

  const clearRibbonTimer = () => {
    if (ribbonTimerRef.current !== null) {
      window.clearTimeout(ribbonTimerRef.current);
      ribbonTimerRef.current = null;
    }
  };

  useEffect(() => () => {
    clearRollTimer();
    clearRibbonTimer();
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
      copiedInviteTimerRef.current = null;
    }
  }, []);

  // Keyboard accessibility: Esc closes Rules modal or Chat drawer
  useEffect(() => {
    if (!showRulesModal && !showChatDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRulesModal) setShowRulesModal(false);
        else if (showChatDrawer) setShowChatDrawer(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRulesModal, showChatDrawer]);

  // Ensure spinning & callout ribbons stop cleanly whenever a fresh betting round begins
  useEffect(() => {
    if (state.phase === 'betting') {
      clearRollTimer();
      clearRibbonTimer();
      setIsRolling(false);
      setCalloutRibbon(null);
    }
  }, [state.phase, state.roundNumber]);

  // Trigger 3D pip dice tumble + dramatic 1.4s reveal ribbon on new outcome
  useEffect(() => {
    if (latestHistoryRound > 0 && latestHistoryRound !== prevHistoryRoundRef.current) {
      prevHistoryRoundRef.current = latestHistoryRound;
      // Save non-empty bets per player for 1-tap Rebet next round!
      let savedAny = false;
      for (const p of state.players) {
        if (getTaiXiuTotalBet(p.bets) > 0) {
          lastBetsByPlayerRef.current.set(p.id, { ...p.bets });
          savedAny = true;
        }
      }
      if (savedAny) setSavedBetsTick((t) => t + 1);

      setIsRolling(true);
      soundManager.playDice();
      clearRollTimer();

      const mySettlement = state.settlements.find((s) => s.playerId === activePlayer?.id);
      const resultKind = state.lastResult;
      const latestSum = state.history[0]?.sum ?? state.lastSum ?? 0;

      rollTimerRef.current = window.setTimeout(() => {
        rollTimerRef.current = null;
        setIsRolling(false);

        if (resultKind === 'triple' || resultKind === 'tai' || resultKind === 'xiu') {
          if (resultKind === 'triple') soundManager.playBigHit();
          clearRibbonTimer();
          setCalloutRibbon({
            text:
              resultKind === 'triple'
                ? '👑 BÃO TAM HOA!'
                : resultKind === 'tai'
                  ? '🔥 TÀI NỔ RỰC RỠ!'
                  : '❄️ XỈU NỔ CHUẨN XÁC!',
            subtext: `Tổng ${latestSum} điểm`,
            tone: resultKind,
            key: Date.now(),
          });
          ribbonTimerRef.current = window.setTimeout(() => {
            ribbonTimerRef.current = null;
            setCalloutRibbon(null);
          }, 1400);
        }

        if (mySettlement && mySettlement.netDelta > 0) {
          soundManager.playWin();
          confetti({
            particleCount: resultKind === 'triple' ? 95 : 52,
            spread: 72,
            origin: { y: 0.6 },
            colors: ['#F59E0B', '#A855F7', '#F43F5E', '#38BDF8'],
          });
        } else if (mySettlement && mySettlement.totalStaked > 0) {
          soundManager.playAlert();
        }
      }, 920);
    } else if (latestHistoryRound === 0) {
      prevHistoryRoundRef.current = 0;
    }
  }, [latestHistoryRound, state.settlements, state.lastResult, state.lastSum, state.history, state.players, activePlayer?.id]);

  useEffect(() => {
    if (!actionError) return;
    const t = window.setTimeout(() => setActionError(null), 2600);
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
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
    }
    copiedInviteTimerRef.current = window.setTimeout(() => {
      copiedInviteTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const dispatchAction = async (action: TaiXiuAction) => {
    const res = await onAction(action);
    if (!res.ok && res.error) {
      setActionError(res.error);
      soundManager.playAlert();
    }
  };

  const handlePlaceBet = async (option: TaiXiuBetOption) => {
    if (!activePlayer || state.phase !== 'betting') return;
    const betAmt = Math.min(selectedChip, activePlayer.chips);
    if (betAmt <= 0) {
      setActionError('Đã đặt hết Xu! Nhấn Tung Xúc Xắc nhé.');
      soundManager.playAlert();
      return;
    }
    soundManager.playCoin();
    await dispatchAction({
      type: 'place_bet',
      playerId: activePlayer.id,
      option,
      amount: betAmt,
    });
  };

  const handleClearBets = async () => {
    if (!activePlayer || state.phase !== 'betting') return;
    soundManager.playCard();
    await dispatchAction({ type: 'clear_bets', playerId: activePlayer.id });
  };

  const savedLastBets = useMemo(() => {
    void savedBetsTick;
    if (!activePlayer) return null;
    const saved = lastBetsByPlayerRef.current.get(activePlayer.id);
    if (!saved) return null;
    const entries = (['tai', 'xiu', 'chan', 'le', 'triple'] as TaiXiuBetOption[])
      .map((opt) => [opt, saved[opt] ?? 0] as const)
      .filter(([, amt]) => amt > 0);
    return entries.length > 0 ? entries : null;
  }, [activePlayer?.id, savedBetsTick]);

  const handleRebet = async () => {
    if (!activePlayer || state.phase !== 'betting' || activePlayer.ready || !savedLastBets || isRebetting) {
      return;
    }
    let remainingChips = activePlayer.chips;
    if (remainingChips <= 0) {
      setActionError('Không đủ Xu để cược lại!');
      soundManager.playAlert();
      return;
    }
    setIsRebetting(true);
    try {
      let placedAny = false;
      for (const [option, rawAmt] of savedLastBets) {
        if (remainingChips <= 0) break;
        const amt = Math.min(rawAmt, remainingChips);
        if (amt <= 0) continue;
        const res = await onAction({
          type: 'place_bet',
          playerId: activePlayer.id,
          option,
          amount: amt,
        });
        if (!res.ok) break;
        remainingChips -= amt;
        placedAny = true;
      }
      if (placedAny) soundManager.playCoin();
    } finally {
      setIsRebetting(false);
    }
  };

  const handleReadyRoll = async () => {
    if (!activePlayer || state.phase !== 'betting') return;
    if (getTaiXiuTotalBet(activePlayer.bets) > 0) {
      lastBetsByPlayerRef.current.set(activePlayer.id, { ...activePlayer.bets });
      setSavedBetsTick((t) => t + 1);
    }
    setIsRolling(true);
    soundManager.playDice();
    clearRollTimer();
    rollTimerRef.current = window.setTimeout(() => {
      rollTimerRef.current = null;
      setIsRolling(false);
    }, 920);
    const res = await onAction({ type: 'ready_roll', playerId: activePlayer.id });
    if (!res.ok) {
      clearRollTimer();
      setIsRolling(false);
      if (res.error) setActionError(res.error);
      soundManager.playAlert();
    }
  };

  const handleNextRound = async () => {
    if (!activePlayer) return;
    soundManager.playCardDeal();
    await dispatchAction({ type: 'next_round', playerId: activePlayer.id });
  };

  const handleResetGame = async () => {
    if (!activePlayer) return;
    soundManager.playCardDeal();
    await dispatchAction({ type: 'reset_game', playerId: activePlayer.id });
  };

  const handleSubmitChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const myTotalBet = activePlayer ? getTaiXiuTotalBet(activePlayer.bets) : 0;
  const mySettlement = state.settlements.find((s) => s.playerId === activePlayer?.id);
  const winningSet = useMemo(() => new Set(state.winningOptions), [state.winningOptions]);

  const optionTotals = useMemo(() => {
    const totals: Record<TaiXiuBetOption, number> = { tai: 0, xiu: 0, chan: 0, le: 0, triple: 0 };
    for (const p of state.players) {
      for (const opt of ['tai', 'xiu', 'chan', 'le', 'triple'] as TaiXiuBetOption[]) {
        totals[opt] += p.bets[opt] ?? 0;
      }
    }
    return totals;
  }, [state.players]);

  const canBet =
    state.phase === 'betting' &&
    Boolean(activePlayer && !activePlayer.ready && activePlayer.chips > 0);
  const displayDice: number[] = state.lastDice ? [...state.lastDice] : [3, 4, 5];
  const isWinningRound =
    state.phase === 'round_over' && Boolean(mySettlement && mySettlement.netDelta > 0);
  const readyCount = state.players.filter((p) => p.ready).length;

  return (
    <GameChromeV3
      preset="casino_purple"
      celebrate={isWinningRound}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            aria-label="Rời phòng"
            className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Thoát</span>
          </button>
          <div className="flex items-center gap-1.5 text-xs font-extrabold truncate">
            <span>🎲</span>
            <span className="truncate">Tài Xỉu 3D</span>
            <span className="hidden md:inline rounded-md bg-purple-400/25 border border-purple-300/35 px-1.5 py-0.5 text-[10px] font-black text-purple-100">
              #{snapshot.roomCode}
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              aria-label="Sao chép link mời phòng Tài Xỉu"
              className="hidden sm:flex items-center gap-1 rounded-lg bg-purple-400/20 hover:bg-purple-400/30 border border-purple-300/30 px-2 py-1 text-[11px] font-bold text-purple-100 transition cursor-pointer"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              <span>{copiedInvite ? 'Đã copy' : 'Mời'}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-extrabold truncate">
          <span className="text-fuchsia-200">Ván #{state.roundNumber}</span>
          <span className="text-white/40">•</span>
          {activePlayer && (
            <span className="inline-flex items-center gap-1 text-amber-200">
              <Coins className="w-3 h-3 text-amber-300" />
              {activePlayer.chips.toLocaleString()} Xu
            </span>
          )}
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

      {/* Main Landscape Zero-Scroll Layout */}
      <div className="flex-1 min-h-0 flex flex-row gap-2 p-1.5 [@media(min-height:520px)]:gap-3 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* LEFT / CENTER: History Bead Strip + TÀI / XỈU Pads + Side Bets + Chip Bar */}
        <section className="flex-1 min-w-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2.5 min-h-0">
          {/* Live Rolling History Bead Strip */}
          <div
            data-ui-slot="history"
            data-ui-label="Lịch Sử Cầu"
            className="shrink-0 flex items-center justify-between gap-2 rounded-xl bg-slate-950/60 border border-white/15 px-2.5 py-1"
          >
            <span className="shrink-0 text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-purple-200">
              Cầu gần đây:
            </span>
            <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
              {state.history.length === 0 ? (
                <span className="text-[10px] text-white/50 font-semibold truncate">
                  Chưa có kết quả — Đặt cửa Tài / Xỉu rồi tung xúc xắc!
                </span>
              ) : (
                state.history.slice(0, 12).map((h, idx) => (
                  <span
                    key={h.roundNumber}
                    className={`shrink-0 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-black border ${
                      idx === 0 ? 'anim-tile-pop ring-1 ring-amber-300/70 ' : ''
                    }${
                      h.result === 'tai'
                        ? 'bg-rose-500/25 border-rose-400/50 text-rose-100'
                        : h.result === 'xiu'
                          ? 'bg-sky-500/25 border-sky-400/50 text-sky-100'
                          : 'bg-amber-400/30 border-amber-300/60 text-amber-100'
                    }`}
                  >
                    {h.result === 'tai' ? '🔴' : h.result === 'xiu' ? '🔵' : '⭐'} {h.sum}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Main Glowing TÀI & XỈU Pads */}
          <div
            data-ui-slot="board"
            data-ui-label="Bàn Chơi"
            className="relative flex-1 min-h-0 grid grid-cols-2 gap-2 [@media(min-height:520px)]:gap-3"
          >
            {/* Dramatic 1.4s Reveal Callout Ribbon */}
            {calloutRibbon && (
              <div
                key={calloutRibbon.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white/90 px-4 sm:px-6 py-2 text-center shadow-2xl whitespace-nowrap anim-tile-pop ${
                  calloutRibbon.tone === 'triple'
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-slate-950'
                    : calloutRibbon.tone === 'tai'
                      ? 'bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 text-white'
                      : 'bg-gradient-to-r from-sky-500 via-cyan-500 to-indigo-600 text-white'
                }`}
              >
                <div className="text-sm sm:text-lg font-black leading-tight">{calloutRibbon.text}</div>
                <div
                  className={`text-[10px] sm:text-xs font-extrabold mt-0.5 ${
                    calloutRibbon.tone === 'triple' ? 'text-amber-950/90' : 'text-white/90'
                  }`}
                >
                  {calloutRibbon.subtext}
                </div>
              </div>
            )}
            {/* XỈU Pad */}
            {(() => {
              const myBet = activePlayer?.bets.xiu ?? 0;
              const isWin = state.phase === 'round_over' && winningSet.has('xiu');
              return (
                <button
                  type="button"
                  disabled={!canBet}
                  onClick={() => void handlePlaceBet('xiu')}
                  aria-label="Đặt cược cửa Xỉu (tổng 4 đến 10 điểm)"
                  className={`relative flex flex-col items-center justify-center rounded-2xl border-2 p-2 transition-all overflow-hidden ${
                    isWin
                      ? 'anim-tile-pop anim-cell-ripple border-sky-300 bg-gradient-to-b from-sky-500/45 via-blue-900/75 to-slate-950/90 shadow-[0_0_28px_rgba(56,189,248,0.6)] scale-[1.01]'
                      : myBet > 0
                        ? 'border-sky-400/80 bg-gradient-to-b from-blue-900/65 to-slate-950/85 shadow-lg'
                        : 'border-sky-400/30 bg-gradient-to-b from-sky-950/60 to-slate-950/75 hover:border-sky-300/70'
                  } ${canBet ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default'}`}
                >
                  {isWin && (
                    <span className="absolute top-1.5 right-1.5 rounded-full bg-sky-300 px-2 py-0.5 text-[10px] font-black text-sky-950 shadow">
                      🏆 TRÚNG XỈU!
                    </span>
                  )}
                  {optionTotals.xiu > myBet && (
                    <span className="absolute top-1.5 left-1.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-sky-100">
                      Bàn: {optionTotals.xiu}
                    </span>
                  )}
                  <span className="text-2xl [@media(min-height:520px)]:text-4xl font-black tracking-wider text-sky-300 drop-shadow-[0_2px_10px_rgba(56,189,248,0.65)]">
                    🔵 XỈU
                  </span>
                  <span className="text-[11px] [@media(min-height:520px)]:text-sm font-bold text-sky-100/85">
                    Tổng 4 – 10 điểm • ×1
                  </span>
                  <div className="mt-1.5 h-6 flex items-center justify-center">
                    {myBet > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-amber-950 shadow">
                        <Coins className="w-3.5 h-3.5" />
                        {myBet} Xu
                      </span>
                    ) : (
                      <span className="text-[10px] text-sky-200/65 font-semibold">
                        Chạm để đặt +{Math.min(selectedChip, activePlayer?.chips ?? 0)} Xu
                      </span>
                    )}
                  </div>
                </button>
              );
            })()}

            {/* TÀI Pad */}
            {(() => {
              const myBet = activePlayer?.bets.tai ?? 0;
              const isWin = state.phase === 'round_over' && winningSet.has('tai');
              return (
                <button
                  type="button"
                  disabled={!canBet}
                  onClick={() => void handlePlaceBet('tai')}
                  aria-label="Đặt cược cửa Tài (tổng 11 đến 17 điểm)"
                  className={`relative flex flex-col items-center justify-center rounded-2xl border-2 p-2 transition-all overflow-hidden ${
                    isWin
                      ? 'anim-tile-pop anim-cell-ripple border-rose-300 bg-gradient-to-b from-rose-500/45 via-red-900/75 to-slate-950/90 shadow-[0_0_28px_rgba(244,63,94,0.6)] scale-[1.01]'
                      : myBet > 0
                        ? 'border-rose-400/80 bg-gradient-to-b from-rose-900/65 to-slate-950/85 shadow-lg'
                        : 'border-rose-400/30 bg-gradient-to-b from-rose-950/60 to-slate-950/75 hover:border-rose-300/70'
                  } ${canBet ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default'}`}
                >
                  {isWin && (
                    <span className="absolute top-1.5 right-1.5 rounded-full bg-rose-300 px-2 py-0.5 text-[10px] font-black text-rose-950 shadow">
                      🏆 TRÚNG TÀI!
                    </span>
                  )}
                  {optionTotals.tai > myBet && (
                    <span className="absolute top-1.5 left-1.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-100">
                      Bàn: {optionTotals.tai}
                    </span>
                  )}
                  <span className="text-2xl [@media(min-height:520px)]:text-4xl font-black tracking-wider text-rose-300 drop-shadow-[0_2px_10px_rgba(244,63,94,0.65)]">
                    🔴 TÀI
                  </span>
                  <span className="text-[11px] [@media(min-height:520px)]:text-sm font-bold text-rose-100/85">
                    Tổng 11 – 17 điểm • ×1
                  </span>
                  <div className="mt-1.5 h-6 flex items-center justify-center">
                    {myBet > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-amber-950 shadow">
                        <Coins className="w-3.5 h-3.5" />
                        {myBet} Xu
                      </span>
                    ) : (
                      <span className="text-[10px] text-rose-200/65 font-semibold">
                        Chạm để đặt +{Math.min(selectedChip, activePlayer?.chips ?? 0)} Xu
                      </span>
                    )}
                  </div>
                </button>
              );
            })()}
          </div>

          {/* Side-Bet Pills: Chẵn / Lẻ / Bộ Ba ×10 */}
          <div
            data-ui-slot="sidebets"
            data-ui-label="Cửa Phụ"
            className="shrink-0 grid grid-cols-3 gap-1.5 [@media(min-height:520px)]:gap-2.5"
          >
            {(
              [
                {
                  id: 'chan' as const,
                  label: 'CHẴN',
                  sub: 'Tổng chẵn · ×1',
                  ring: 'border-emerald-400/40 hover:border-emerald-300',
                  winBg: 'border-emerald-300 bg-emerald-500/35 shadow-[0_0_18px_rgba(16,185,129,0.55)]',
                  text: 'text-emerald-300',
                },
                {
                  id: 'le' as const,
                  label: 'LẺ',
                  sub: 'Tổng lẻ · ×1',
                  ring: 'border-orange-400/40 hover:border-orange-300',
                  winBg: 'border-orange-300 bg-orange-500/35 shadow-[0_0_18px_rgba(249,115,22,0.55)]',
                  text: 'text-orange-300',
                },
                {
                  id: 'triple' as const,
                  label: '⭐ BỘ BA',
                  sub: '3 mặt giống · ×10',
                  ring: 'border-amber-400/50 hover:border-amber-300',
                  winBg: 'border-amber-300 bg-amber-500/40 shadow-[0_0_20px_rgba(251,191,36,0.65)]',
                  text: 'text-amber-300',
                },
              ] as const
            ).map((opt) => {
              const myBet = activePlayer?.bets[opt.id] ?? 0;
              const isWin = state.phase === 'round_over' && winningSet.has(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!canBet}
                  onClick={() => void handlePlaceBet(opt.id)}
                  aria-label={`Đặt cược cửa ${opt.label} (${opt.sub})`}
                  className={`flex flex-col items-center justify-center rounded-xl border-2 px-1.5 py-1.5 [@media(min-height:520px)]:py-2.5 transition ${
                    isWin
                      ? `anim-tile-pop anim-cell-ripple ${opt.winBg}`
                      : myBet > 0
                        ? 'border-amber-400/80 bg-slate-900/80'
                        : `${opt.ring} bg-slate-950/60`
                  } ${canBet ? 'cursor-pointer active:scale-95' : 'cursor-default'}`}
                >
                  <span className={`text-xs [@media(min-height:520px)]:text-sm font-black ${opt.text}`}>
                    {opt.label}
                  </span>
                  <span className="text-[9px] [@media(min-height:520px)]:text-[11px] text-white/70 font-semibold">
                    {opt.sub}
                  </span>
                  {myBet > 0 && (
                    <span className="mt-0.5 inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] font-black text-amber-950">
                      <Coins className="w-2.5 h-2.5" />
                      {myBet}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Bottom Chip Selector & Roll Bar */}
          <div
            data-ui-slot="controls"
            data-ui-label="Thanh Thao Tác"
            className="shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 rounded-xl bg-slate-950/65 border border-white/15 px-2 py-1.5"
          >
            <div className="flex items-center gap-1">
              {TAIXIU_BET_CHIPS.map((chip) => {
                const isSelected = selectedChip === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    disabled={state.phase !== 'betting'}
                    aria-pressed={isSelected}
                    aria-label={`Chọn mức cược ${chip} Xu`}
                    onClick={() => {
                      soundManager.playStone();
                      setSelectedChip(chip);
                    }}
                    className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-black transition cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 shadow ring-2 ring-amber-200/70'
                        : 'bg-white/10 text-amber-100 hover:bg-white/20'
                    } disabled:opacity-50`}
                  >
                    <Coins className="w-3 h-3" />
                    {chip}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {state.phase === 'betting' ? (
                <>
                  {savedLastBets && myTotalBet === 0 && !activePlayer?.ready && (
                    <button
                      type="button"
                      disabled={isRebetting || (activePlayer?.chips ?? 0) <= 0}
                      onClick={() => void handleRebet()}
                      title="Đặt lại đúng các cửa ván trước"
                      aria-label="Đặt lại đúng các cửa ván trước"
                      className="inline-flex items-center gap-1 rounded-xl bg-violet-500/35 hover:bg-violet-500/50 border border-violet-300/60 disabled:opacity-40 px-2.5 py-1.5 text-[11px] font-black text-violet-100 transition cursor-pointer active:scale-95 whitespace-nowrap"
                    >
                      <span>⚡</span>
                      <span>Cược Lại</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={myTotalBet <= 0 || Boolean(activePlayer?.ready)}
                    onClick={() => void handleClearBets()}
                    aria-label="Xóa toàn bộ cược hiện tại"
                    className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 px-2.5 py-1.5 text-[11px] font-extrabold text-white transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Xóa cược</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(activePlayer?.ready)}
                    onClick={() => void handleReadyRoll()}
                    aria-label="Tung xúc xắc Tài Xỉu"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-400 via-purple-400 to-amber-300 hover:brightness-110 disabled:opacity-55 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg transition cursor-pointer active:scale-95"
                  >
                    <Dices className="w-4 h-4" />
                    {activePlayer?.ready
                      ? `Chờ (${readyCount}/${state.players.length})`
                      : 'Tung Xúc Xắc!'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleResetGame()}
                    aria-label="Đặt lại trận Tài Xỉu"
                    className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleNextRound()}
                    aria-label="Chơi ván Tài Xỉu tiếp theo"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:brightness-110 px-3.5 py-1.5 text-xs font-black text-emerald-950 shadow-lg transition cursor-pointer active:scale-95"
                  >
                    <Sparkles className="w-4 h-4" />
                    Ván Tiếp Theo
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT SIDEBAR: 3D Royal Dice Tray + Player Chips + Reactions */}
        <aside className="w-[215px] sm:w-[245px] [@media(min-height:520px)]:w-[300px] shrink-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0">
          <div
            data-ui-slot="dice"
            data-ui-label="Khay Xúc Xắc 3D"
            className="shrink-0 rounded-2xl bg-gradient-to-b from-purple-950/85 to-slate-950/90 border border-amber-400/35 p-1.5 [@media(min-height:520px)]:p-2.5 flex flex-col items-center shadow-lg"
          >
            <div className="w-full flex items-center justify-between text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-amber-200 mb-0.5">
              <span className="inline-flex items-center gap-1">
                <Crown className="w-3.5 h-3.5 text-amber-300" />
                Xúc Xắc Hoàng Gia
              </span>
              {state.phase === 'round_over' && state.lastSum !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    state.lastResult === 'tai'
                      ? 'bg-rose-500 text-white'
                      : state.lastResult === 'xiu'
                        ? 'bg-sky-500 text-white'
                        : 'bg-amber-400 text-amber-950'
                  }`}
                >
                  {state.lastSum} ·{' '}
                  {state.lastResult === 'tai'
                    ? 'TÀI'
                    : state.lastResult === 'xiu'
                      ? 'XỈU'
                      : 'BỘ BA!'}
                </span>
              )}
            </div>

            <DiceRoller3D
              values={displayDice}
              faceMode="pips"
              rolling={isRolling}
              size="sm"
              className="w-full h-16 [@media(min-height:520px)]:h-24"
            />

            {state.phase === 'round_over' && mySettlement ? (
              <div
                className={`w-full mt-1 text-center rounded-lg px-2 py-0.5 text-[11px] font-black ${
                  mySettlement.netDelta > 0
                    ? 'bg-emerald-500/30 border border-emerald-300/40 text-emerald-200'
                    : mySettlement.netDelta < 0
                      ? 'bg-rose-500/25 border border-rose-300/30 text-rose-200'
                      : 'bg-white/10 text-white/80'
                }`}
              >
                {mySettlement.netDelta > 0
                  ? `🎉 Trúng lớn +${mySettlement.netDelta} Xu!`
                  : mySettlement.netDelta < 0
                    ? `😅 Thua ${Math.abs(mySettlement.netDelta)} Xu — gỡ lại ngay!`
                    : '🤝 Hòa vốn ván này!'}
              </div>
            ) : (
              <div className="mt-0.5 text-[10px] text-white/65 font-semibold text-center">
                {isLocalHotSeat && activePlayer
                  ? `Đang đặt: ${activePlayer.name} (${myTotalBet} Xu)`
                  : `Đã đặt ${myTotalBet} Xu · Chọn cửa để cược`}
              </div>
            )}
          </div>

          {/* Players & Chips */}
          <div
            data-ui-slot="sidebar"
            data-ui-label="Bảng Điểm & Thao Tác"
            className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-slate-950/60 border border-white/15 p-1.5 flex flex-col gap-1"
          >
            {state.players.map((p) => {
              const avatar = getAvatarById(p.avatarId);
              const totalBet = getTaiXiuTotalBet(p.bets);
              const isSelectedSeat = activePlayer?.id === p.id;
              const settlement = state.settlements.find((s) => s.playerId === p.id);
              const canSwitchSeat = isLocalHotSeat && !p.isBot && state.phase === 'betting';

              return (
                <div
                  key={p.id}
                  onClick={canSwitchSeat ? () => setSelectedLocalPlayerId(p.id) : undefined}
                  className={`flex items-center justify-between gap-1.5 rounded-xl px-2 py-1 border transition ${
                    isSelectedSeat
                      ? 'bg-purple-400/20 border-amber-300/60'
                      : 'bg-white/5 border-white/10'
                  } ${canSwitchSeat ? 'cursor-pointer hover:bg-white/10' : ''}`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base shrink-0">{avatar.emoji}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] font-extrabold truncate">{p.name}</span>
                        {p.isBot && (
                          <span className="rounded bg-white/15 px-1 text-[8px] font-bold">BOT</span>
                        )}
                        {p.ready && state.phase === 'betting' && (
                          <span className="rounded bg-emerald-500/30 px-1 text-[8px] font-black text-emerald-200">
                            OK
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-amber-200 font-bold">
                        <span className="inline-flex items-center gap-0.5">
                          <Coins className="w-2.5 h-2.5 text-amber-300" />
                          {p.chips}
                        </span>
                        {totalBet > 0 && state.phase === 'betting' && (
                          <span className="text-white/60">• Cược {totalBet}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {state.phase === 'round_over' && settlement ? (
                      <span
                        className={`text-[11px] font-black ${
                          settlement.netDelta > 0
                            ? 'text-emerald-300'
                            : settlement.netDelta < 0
                              ? 'text-rose-300'
                              : 'text-white/60'
                        }`}
                      >
                        {settlement.netDelta > 0
                          ? `+${settlement.netDelta}`
                          : settlement.netDelta}
                      </span>
                    ) : (
                      <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                        🏆 {state.scores[p.id] ?? 0}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {state.phase === 'betting' && (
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
          )}
        </aside>
      </div>

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật chơi Tài Xỉu 3D Hoàng Gia"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-purple-300/35 p-4 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-black text-amber-300">🎲 Luật Chơi Tài Xỉu 3D Hoàng Gia</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1 cursor-pointer"
                aria-label="Đóng luật chơi Tài Xỉu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-white/85 leading-relaxed">
              <li>• <strong className="text-sky-300">XỈU (×1)</strong>: Tổng 3 xúc xắc từ <strong>4 đến 10</strong> (không phải Bộ Ba).</li>
              <li>• <strong className="text-rose-300">TÀI (×1)</strong>: Tổng 3 xúc xắc từ <strong>11 đến 17</strong> (không phải Bộ Ba).</li>
              <li>• <strong className="text-emerald-300">CHẴN / LẺ (×1)</strong>: Tổng điểm là số chẵn hoặc lẻ (không phải Bộ Ba).</li>
              <li>• <strong className="text-amber-300">⭐ BỘ BA ĐỒNG NHẤT (×10)</strong>: Cả 3 viên ra cùng 1 số (VD: 6-6-6)! Nổ hũ trả thưởng gấp 10 lần!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat & Logs Drawer */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/72"
          onClick={() => setShowChatDrawer(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Khung trò chuyện và nhật ký Tài Xỉu"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs h-full bg-slate-900 border-l border-white/15 flex flex-col p-3 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div role="tablist" aria-label="Chuyển đổi trò chuyện và nhật ký" className="flex items-center gap-1">
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'chat'}
                  aria-label="Mở khung trò chuyện"
                  onClick={() => setDrawerTab('chat')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'chat' ? 'bg-amber-400 text-amber-950' : 'bg-white/10 text-white/75'
                  }`}
                >
                  <MessageCircleHeart className="w-3.5 h-3.5" />
                  Chat
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'logs'}
                  aria-label="Xem nhật ký ván đấu"
                  onClick={() => setDrawerTab('logs')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'logs' ? 'bg-amber-400 text-amber-950' : 'bg-white/10 text-white/75'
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
                aria-label="Đóng khung trò chuyện"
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
                        <span className="font-black text-amber-300">{msg.senderName}: </span>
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
                    aria-label="Nhập tin nhắn trò chuyện"
                    maxLength={140}
                    className="flex-1 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 px-2.5 py-1.5 cursor-pointer"
                    aria-label="Gửi tin nhắn"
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
