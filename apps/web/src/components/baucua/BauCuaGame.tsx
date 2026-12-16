import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  BAUCUA_SYMBOLS,
  REACTION_EMOJIS,
  getAvatarById,
  getBauCuaPlayer,
  getBauCuaTotalBet,
  type BauCuaAction,
  type BauCuaPlayer,
  type BauCuaState,
  type BauCuaSymbol,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Coins,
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

export interface BauCuaGameProps {
  snapshot: RoomSnapshot;
  state: BauCuaState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BauCuaAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const CHIP_DENOMINATIONS = [10, 50, 100, 250] as const;

export function BauCuaGame({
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
}: BauCuaGameProps) {
  const isHost = snapshot.hostId === myPlayerId;

  const humanPlayers = useMemo(() => state.players.filter((p) => !p.isBot), [state.players]);
  const isLocalHotSeat = mode === 'local' && humanPlayers.length > 1;

  const [selectedLocalPlayerId, setSelectedLocalPlayerId] = useState<string>(myPlayerId);

  // Auto-select next unready human during local hot-seat betting
  useEffect(() => {
    if (!isLocalHotSeat) {
      setSelectedLocalPlayerId(myPlayerId);
      return;
    }
    const current = state.players.find((p) => p.id === selectedLocalPlayerId && !p.isBot);
    if (!current || (state.phase === 'betting' && current.ready)) {
      const nextUnready = humanPlayers.find((p) => !p.ready);
      if (nextUnready) {
        setSelectedLocalPlayerId(nextUnready.id);
      } else if (humanPlayers[0]) {
        setSelectedLocalPlayerId(humanPlayers[0].id);
      }
    }
  }, [isLocalHotSeat, humanPlayers, myPlayerId, selectedLocalPlayerId, state.phase, state.players]);

  const activePlayerId = isLocalHotSeat ? selectedLocalPlayerId : myPlayerId;
  const activePlayer: BauCuaPlayer | undefined =
    getBauCuaPlayer(state, activePlayerId) ?? state.players[0];

  const [selectedChip, setSelectedChip] = useState<number>(50);
  const [isRolling, setIsRolling] = useState(false);
  const [isRebetting, setIsRebetting] = useState(false);
  const [savedBetsTick, setSavedBetsTick] = useState(0);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    text: string;
    tone: 'double' | 'triple';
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
  const copyTimerRef = useRef<number | null>(null);
  const lastBetsByPlayerRef = useRef<Map<string, Partial<Record<BauCuaSymbol, number>>>>(new Map());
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

  const clearCopyTimer = () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  };

  useEffect(() => () => {
    clearRollTimer();
    clearRibbonTimer();
    clearCopyTimer();
  }, []);

  // Dismiss rules modal or chat drawer cleanly on Escape
  useEffect(() => {
    if (!showRulesModal && !showChatDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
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

  // Trigger 3D dice spin + celebration confetti + big-win callout ribbon when a new shake completes
  useEffect(() => {
    if (latestHistoryRound > 0 && latestHistoryRound !== prevHistoryRoundRef.current) {
      prevHistoryRoundRef.current = latestHistoryRound;
      // Remember each player's staked bets from this completed round for 1-tap Rebet next round!
      let savedAny = false;
      for (const p of state.players) {
        if (getBauCuaTotalBet(p.bets) > 0) {
          lastBetsByPlayerRef.current.set(p.id, { ...p.bets });
          savedAny = true;
        }
      }
      if (savedAny) setSavedBetsTick((t) => t + 1);

      setIsRolling(true);
      soundManager.playDice();
      clearRollTimer();

      const mySettlement = state.settlements.find((s) => s.playerId === activePlayer?.id);
      const rolledDice = state.lastDice;
      const myRoundBets = activePlayer?.bets;

      rollTimerRef.current = window.setTimeout(() => {
        rollTimerRef.current = null;
        setIsRolling(false);

        // Check for ×2 / ×3 big-hit celebratory ribbon
        let maxMyHit = 0;
        let isAnyTriple = false;
        if (rolledDice) {
          const counts: Record<BauCuaSymbol, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
          for (const sym of rolledDice) counts[sym] += 1;
          for (const sym of [0, 1, 2, 3, 4, 5] as BauCuaSymbol[]) {
            if (counts[sym] === 3) isAnyTriple = true;
            if ((myRoundBets?.[sym] ?? 0) > 0 && counts[sym] > maxMyHit) {
              maxMyHit = counts[sym];
            }
          }
        }

        if (maxMyHit >= 3 || (isAnyTriple && mySettlement && mySettlement.netDelta > 0)) {
          soundManager.playBigHit();
          clearRibbonTimer();
          setCalloutRibbon({
            text: '👑 TRÚNG BỘ BA ×3 BÙM!',
            tone: 'triple',
            key: Date.now(),
          });
          ribbonTimerRef.current = window.setTimeout(() => {
            ribbonTimerRef.current = null;
            setCalloutRibbon(null);
          }, 1400);
        } else if (maxMyHit === 2) {
          soundManager.playBigHit();
          clearRibbonTimer();
          setCalloutRibbon({
            text: '🎉 TRÚNG ×2!',
            tone: 'double',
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
            particleCount: mySettlement.netDelta >= 200 || maxMyHit >= 2 ? 78 : 42,
            spread: 68,
            origin: { y: 0.6 },
            colors: ['#F59E0B', '#F43F5E', '#10B981', '#FDE047'],
          });
        } else if (mySettlement && mySettlement.totalStaked > 0) {
          soundManager.playAlert();
        }
      }, 920);
    } else if (latestHistoryRound === 0) {
      prevHistoryRoundRef.current = 0;
    }
  }, [latestHistoryRound, state.settlements, state.players, state.lastDice, activePlayer?.id, activePlayer?.bets]);

  // Clear transient error toast
  useEffect(() => {
    if (!actionError) return;
    const t = window.setTimeout(() => setActionError(null), 2600);
    return () => window.clearTimeout(t);
  }, [actionError]);

  // Chat unread tracking
  useEffect(() => {
    if (snapshot.chat.length > prevChatCountRef.current) {
      const diff = snapshot.chat.length - prevChatCountRef.current;
      if (!showChatDrawer || drawerTab !== 'chat') {
        setUnreadChat((c) => c + diff);
      }
      prevChatCountRef.current = snapshot.chat.length;
    }
  }, [snapshot.chat.length, showChatDrawer, drawerTab]);

  useEffect(() => {
    if (showChatDrawer && drawerTab === 'chat') {
      setUnreadChat(0);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [showChatDrawer, drawerTab, snapshot.chat.length]);

  // Floating reactions
  useEffect(() => {
    const incoming = snapshot.recentReactions.filter((r) => !seenReactionIdsRef.current.has(r.id));
    if (incoming.length === 0) return;
    for (const r of incoming) {
      seenReactionIdsRef.current.add(r.id);
    }
    soundManager.playReaction();
    const withPos = incoming.map((r) => ({
      ...r,
      leftPct: 16 + Math.random() * 64,
    }));
    setFloatingReactions((prev) => [...prev, ...withPos]);
    const timer = window.setTimeout(() => {
      const ids = new Set(incoming.map((r) => r.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleCopyInvite = () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    clearCopyTimer();
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const dispatchAction = async (action: BauCuaAction) => {
    const res = await onAction(action);
    if (!res.ok && res.error) {
      setActionError(res.error);
      soundManager.playAlert();
    }
  };

  const handlePlaceBet = async (symbol: BauCuaSymbol) => {
    if (!activePlayer || state.phase !== 'betting') return;
    const betAmt = Math.min(selectedChip, activePlayer.chips);
    if (betAmt <= 0) {
      setActionError('Bạn đã đặt hết Xu rồi! Nhấn Lắc Bát nhé.');
      soundManager.playAlert();
      return;
    }
    soundManager.playCoin();
    await dispatchAction({
      type: 'place_bet',
      playerId: activePlayer.id,
      symbol,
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
    const entries = ([0, 1, 2, 3, 4, 5] as BauCuaSymbol[])
      .map((sym) => [sym, saved[sym] ?? 0] as const)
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
      for (const [symbol, rawAmt] of savedLastBets) {
        if (remainingChips <= 0) break;
        const amt = Math.min(rawAmt, remainingChips);
        if (amt <= 0) continue;
        const res = await onAction({
          type: 'place_bet',
          playerId: activePlayer.id,
          symbol,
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
    if (getBauCuaTotalBet(activePlayer.bets) > 0) {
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

  const myTotalBet = activePlayer ? getBauCuaTotalBet(activePlayer.bets) : 0;
  const mySettlement = state.settlements.find((s) => s.playerId === activePlayer?.id);

  // Count symbol hits in lastDice for highlighting winning doors
  const diceCounts = useMemo(() => {
    const counts: Record<BauCuaSymbol, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (state.phase === 'round_over' && state.lastDice) {
      for (const sym of state.lastDice) {
        counts[sym] += 1;
      }
    }
    return counts;
  }, [state.phase, state.lastDice]);

  // Aggregate total bets per door from other players
  const doorTotals = useMemo(() => {
    const totals: Record<BauCuaSymbol, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const p of state.players) {
      for (const sym of [0, 1, 2, 3, 4, 5] as BauCuaSymbol[]) {
        totals[sym] += p.bets[sym] ?? 0;
      }
    }
    return totals;
  }, [state.players]);

  const displayDice: number[] = state.lastDice ? [...state.lastDice] : [0, 1, 2];
  const isWinningRound =
    state.phase === 'round_over' && Boolean(mySettlement && mySettlement.netDelta > 0);
  const readyCount = state.players.filter((p) => p.ready).length;

  return (
    <GameChromeV3
      preset="casino_crimson"
      celebrate={isWinningRound}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-xs font-bold transition cursor-pointer"
            title="Rời phòng"
            aria-label="Rời phòng Bầu Cua 3D"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Thoát</span>
          </button>
          <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-tight truncate">
            <span>🦀</span>
            <span className="truncate">Bầu Cua 3D</span>
            <span className="hidden md:inline rounded-md bg-amber-400/20 border border-amber-300/30 px-1.5 py-0.5 text-[10px] font-black text-amber-200">
              #{snapshot.roomCode}
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              aria-label={`Sao chép link mời phòng ${snapshot.roomCode}`}
              className="hidden sm:flex items-center gap-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/30 px-2 py-1 text-[11px] font-bold text-amber-100 transition cursor-pointer"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              <span>{copiedInvite ? 'Đã copy' : 'Mời'}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-extrabold truncate">
          <span className="text-amber-300">Ván #{state.roundNumber}</span>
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
            title="Chat & Nhật ký"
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
            title="Luật chơi"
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
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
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
      {/* Floating reactions overlay */}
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

      {/* Transient error toast */}
      {actionError && (
        <div
          role="status"
          className="fixed top-11 left-1/2 -translate-x-1/2 z-50 rounded-full bg-rose-600/95 border border-rose-300/40 px-3.5 py-1 text-xs font-extrabold text-white shadow-lg"
        >
          ⚠️ {actionError}
        </div>
      )}

      {/* Main Landscape Zero-Scroll Content */}
      <div className="flex-1 min-h-0 flex flex-row gap-2 p-1.5 [@media(min-height:520px)]:gap-3 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* LEFT / CENTER: 6 Festive Doors + Chips + Controls */}
        <section className="flex-1 min-w-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2.5 min-h-0">
          {/* Status & Recent History Bar */}
          <div
            data-ui-slot="status"
            data-ui-label="Thông Báo & Lịch Sử"
            className="shrink-0 flex items-center justify-between gap-2 rounded-xl bg-slate-950/55 border border-white/15 px-2.5 py-1"
          >
            <div className="min-w-0 flex items-center gap-1.5 truncate text-[11px] [@media(min-height:520px)]:text-xs font-bold text-amber-100">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="truncate">
                {state.phase === 'round_over' && state.lastBanner
                  ? state.lastBanner
                  : state.lastEvent}
              </span>
            </div>
            {state.history.length > 0 && (
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                {state.history.slice(0, 4).map((h, idx) => (
                  <span
                    key={h.roundNumber}
                    className={`inline-flex items-center gap-0.5 rounded-full bg-white/10 border border-white/10 px-1.5 py-0.5 text-[10px] ${
                      idx === 0 ? 'anim-tile-pop border-amber-300/60 bg-amber-400/20' : ''
                    }`}
                    title={`Ván #${h.roundNumber}`}
                  >
                    {h.dice.map((sym, i) => (
                      <span key={i}>{BAUCUA_SYMBOLS[sym].emoji}</span>
                    ))}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 3x2 Vietnamese Bầu Cua Doors Grid */}
          <div
            data-ui-slot="board"
            data-ui-label="Bàn Chơi"
            className="relative flex-1 min-h-0 grid grid-cols-3 grid-rows-2 gap-1.5 [@media(min-height:520px)]:gap-2.5"
          >
            {/* Dramatic 1.4s Big-Win Callout Ribbon */}
            {calloutRibbon && (
              <div
                key={calloutRibbon.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white/90 px-4 sm:px-6 py-2 text-center font-black text-sm sm:text-lg shadow-2xl whitespace-nowrap anim-tile-pop ${
                  calloutRibbon.tone === 'triple'
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-500 text-slate-950'
                    : 'bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-300 text-slate-950'
                }`}
              >
                {calloutRibbon.text}
              </div>
            )}
            {BAUCUA_SYMBOLS.map((sym) => {
              const myDoorBet = activePlayer?.bets[sym.id] ?? 0;
              const totalDoorBet = doorTotals[sym.id] ?? 0;
              const hitCount = diceCounts[sym.id] ?? 0;
              const isHit = state.phase === 'round_over' && hitCount > 0;
              const canBet =
                state.phase === 'betting' &&
                Boolean(activePlayer && !activePlayer.ready && activePlayer.chips > 0);

              return (
                <button
                  key={sym.id}
                  type="button"
                  disabled={!canBet}
                  onClick={() => void handlePlaceBet(sym.id)}
                  aria-label={`Đặt ${Math.min(selectedChip, activePlayer?.chips ?? 0)} Xu vào cửa ${sym.name}${myDoorBet > 0 ? `, hiện đã đặt ${myDoorBet} Xu` : ''}`}
                  className={`group relative flex flex-col items-center justify-center rounded-2xl border-2 px-1.5 py-1 transition-all duration-150 overflow-hidden ${
                    isHit
                      ? 'anim-tile-pop anim-cell-ripple border-amber-300 bg-gradient-to-b from-amber-500/40 via-rose-900/65 to-slate-950/85 shadow-[0_0_22px_rgba(251,191,36,0.55)] scale-[1.01]'
                      : myDoorBet > 0
                        ? 'border-amber-400/80 bg-gradient-to-b from-rose-900/65 to-slate-950/80 shadow-md'
                        : 'border-white/15 bg-slate-950/55 hover:bg-slate-900/70 hover:border-amber-300/50'
                  } ${canBet ? 'cursor-pointer active:scale-95' : 'cursor-default'}`}
                >
                  {/* Hit multiplier badge */}
                  {isHit && (
                    <span className="absolute top-1 right-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-amber-950 shadow">
                      ×{hitCount} TRÚNG!
                    </span>
                  )}

                  {/* Total table bet badge if other players bet here */}
                  {totalDoorBet > myDoorBet && (
                    <span className="absolute top-1 left-1 rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-white/80">
                      Bàn: {totalDoorBet}
                    </span>
                  )}

                  {/* Door artwork */}
                  <div
                    className="flex items-center justify-center rounded-full w-10 h-10 [@media(min-height:520px)]:w-16 [@media(min-height:520px)]:h-16 shadow-inner border border-white/25 text-2xl [@media(min-height:520px)]:text-4xl transition-transform group-hover:scale-105"
                    style={{ backgroundColor: `${sym.accentHex}33` }}
                  >
                    {sym.emoji}
                  </div>

                  <span className="mt-0.5 text-xs [@media(min-height:520px)]:text-base font-black tracking-wide text-white drop-shadow">
                    {sym.name.toUpperCase()}
                  </span>

                  {/* My Staked Chip Badge */}
                  <div className="mt-0.5 h-5 flex items-center justify-center">
                    {myDoorBet > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/95 px-2 py-0.5 text-[10px] [@media(min-height:520px)]:text-xs font-black text-amber-950 shadow">
                        <Coins className="w-3 h-3" />
                        {myDoorBet}
                      </span>
                    ) : (
                      <span className="text-[10px] text-white/45 font-semibold">
                        {canBet ? `+${Math.min(selectedChip, activePlayer?.chips ?? 0)} Xu` : '—'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bottom Chip Selector & Action Bar */}
          <div
            data-ui-slot="controls"
            data-ui-label="Thanh Thao Tác"
            className="shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 rounded-xl bg-slate-950/65 border border-white/15 px-2 py-1.5"
          >
            {/* Chip Denomination Pills */}
            <div role="group" aria-label="Chọn mức xu đặt cược" className="flex items-center gap-1">
              <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold text-amber-200/80 mr-0.5">
                <Coins className="w-3.5 h-3.5 text-amber-300" />
                Mức:
              </span>
              {CHIP_DENOMINATIONS.map((chip) => {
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

            {/* Action Buttons (Kept on left-center bar so bottom-right Dare Wheel never overlaps) */}
            <div className="flex items-center gap-1.5">
              {state.phase === 'betting' ? (
                <>
                  {savedLastBets && myTotalBet === 0 && !activePlayer?.ready && (
                    <button
                      type="button"
                      disabled={isRebetting || (activePlayer?.chips ?? 0) <= 0}
                      onClick={() => void handleRebet()}
                      title="Đặt lại đúng các cửa ván trước"
                      aria-label="Cược lại đúng các cửa ván trước"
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
                    aria-label="Xóa toàn bộ xu đã đặt cược"
                    className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 px-2.5 py-1.5 text-[11px] font-extrabold text-white transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Xóa cược</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(activePlayer?.ready)}
                    onClick={() => void handleReadyRoll()}
                    aria-label={
                      activePlayer?.ready
                        ? `Đang chờ người chơi khác sẵn sàng (${readyCount}/${state.players.length})`
                        : 'Lắc bát Bầu Cua 3D'
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 hover:brightness-110 disabled:opacity-55 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg transition cursor-pointer active:scale-95"
                  >
                    <Dices className="w-4 h-4" />
                    {activePlayer?.ready
                      ? `Đang chờ (${readyCount}/${state.players.length})`
                      : 'Lắc Bát!'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleResetGame()}
                    className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white transition cursor-pointer"
                    title="Chơi lại từ đầu"
                    aria-label="Chơi lại Bầu Cua từ đầu"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleNextRound()}
                    aria-label="Chuyển sang ván Bầu Cua tiếp theo"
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

        {/* RIGHT SIDEBAR: 3D Dice Bowl + Player Chips + Reactions */}
        <aside className="w-[215px] sm:w-[245px] [@media(min-height:520px)]:w-[300px] shrink-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0">
          {/* 3D Bầu Cua Bowl Stage */}
          <div
            data-ui-slot="dice"
            data-ui-label="Khay Xúc Xắc 3D"
            className="shrink-0 rounded-2xl bg-gradient-to-b from-rose-950/80 to-slate-950/85 border border-amber-400/35 p-1.5 [@media(min-height:520px)]:p-2.5 flex flex-col items-center shadow-lg"
          >
            <div className="w-full flex items-center justify-between text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-amber-200 mb-0.5">
              <span>🥣 Bát Bầu Cua 3D</span>
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] text-amber-100">
                {state.phase === 'round_over' ? 'Đã mở bát' : 'Đang đặt cửa'}
              </span>
            </div>

            <DiceRoller3D
              values={displayDice}
              faceMode="baucua"
              rolling={isRolling}
              size="sm"
              className="w-full h-16 [@media(min-height:520px)]:h-24"
            />

            {/* Rolled face chips OR Payout celebration ribbon */}
            {state.phase === 'round_over' && state.lastDice ? (
              <div className="w-full mt-1 flex flex-col items-center gap-1">
                <div className="flex items-center justify-center gap-1">
                  {state.lastDice.map((sym, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-1.5 py-0.5 text-[10px] font-black text-amber-100"
                    >
                      {BAUCUA_SYMBOLS[sym].emoji} {BAUCUA_SYMBOLS[sym].name}
                    </span>
                  ))}
                </div>
                {mySettlement && (
                  <div
                    className={`w-full text-center rounded-lg px-2 py-0.5 text-[11px] font-black ${
                      mySettlement.netDelta > 0
                        ? 'bg-emerald-500/30 border border-emerald-300/40 text-emerald-200'
                        : mySettlement.netDelta < 0
                          ? 'bg-rose-500/25 border border-rose-300/30 text-rose-200'
                          : 'bg-white/10 text-white/80'
                    }`}
                  >
                    {mySettlement.netDelta > 0
                      ? `🎉 Thắng +${mySettlement.netDelta} Xu (${mySettlement.matchedHits} trúng)!`
                      : mySettlement.netDelta < 0
                        ? `😅 Mất ${Math.abs(mySettlement.netDelta)} Xu — làm lại!`
                        : '🤝 Hòa vốn ván này!'}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-0.5 text-[10px] text-white/65 font-semibold text-center">
                {isLocalHotSeat && activePlayer
                  ? `Đang đặt: ${activePlayer.name} (cược ${myTotalBet} Xu)`
                  : `Đã đặt ${myTotalBet} Xu · Chạm cửa để thêm`}
              </div>
            )}
          </div>

          {/* Players & Chips List */}
          <div
            data-ui-slot="sidebar"
            data-ui-label="Bảng Điểm & Thao Tác"
            className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-slate-950/60 border border-white/15 p-1.5 flex flex-col gap-1"
          >
            {state.players.map((p) => {
              const avatar = getAvatarById(p.avatarId);
              const totalBet = getBauCuaTotalBet(p.bets);
              const isSelectedSeat = activePlayer?.id === p.id;
              const settlement = state.settlements.find((s) => s.playerId === p.id);
              const canSwitchSeat = isLocalHotSeat && !p.isBot && state.phase === 'betting';

              return (
                <div
                  key={p.id}
                  onClick={canSwitchSeat ? () => setSelectedLocalPlayerId(p.id) : undefined}
                  className={`flex items-center justify-between gap-1.5 rounded-xl px-2 py-1 border transition ${
                    isSelectedSeat
                      ? 'bg-amber-400/15 border-amber-300/60'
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
                            Sẵn sàng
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

          {/* Quick Emoji Reactions (hidden on round_over to leave bottom-right clear for Dare Wheel) */}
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

      {/* Rules Modal (fixed z-50 so never clipped at 390px height) */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Luật Chơi Bầu Cua Tôm Cá 3D"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRulesModal(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-amber-300/30 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-black text-amber-300">🦀 Luật Chơi Bầu Cua Tôm Cá 3D</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1 cursor-pointer"
                aria-label="Đóng luật chơi Bầu Cua"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-white/85 leading-relaxed">
              <li>• Chọn mức cược (<strong className="text-amber-300">10 / 50 / 100 / 250 Xu</strong>) rồi chạm vào 6 cửa: 🍈 Bầu, 🦀 Cua, 🦐 Tôm, 🐟 Cá, 🐓 Gà, 🦌 Nai.</li>
              <li>• Nhấn <strong className="text-amber-300">Lắc Bát!</strong> để tung 3 viên xúc xắc Bầu Cua 3D.</li>
              <li>• Cửa bạn đặt xuất hiện <strong>1 mặt → ×1</strong>, <strong>2 mặt → ×2</strong>, <strong>3 mặt (Tam Cùng) → ×3</strong> tiền cược + hoàn vốn!</li>
              <li>• Hết Xu ở cuối ván sẽ được hệ thống tự động tiếp sức 1.000 Xu vui chơi thoải mái!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat & Log Slide-Over Drawer */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/72"
          role="dialog"
          aria-modal="true"
          aria-label="Bảng Chat và Nhật Ký Bầu Cua"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowChatDrawer(false);
          }}
        >
          <div className="w-full max-w-xs h-full bg-slate-900 border-l border-white/15 flex flex-col p-3 text-white shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-1" role="tablist" aria-label="Chọn mục Chat hoặc Nhật ký">
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'chat'}
                  aria-label="Xem tin nhắn trò chuyện"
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
                aria-label="Đóng bảng chat và nhật ký"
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
                    maxLength={140}
                    aria-label="Nhập tin nhắn trò chuyện"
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
