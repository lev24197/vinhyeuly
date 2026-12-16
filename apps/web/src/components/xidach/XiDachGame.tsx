import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  XIDACH_BET_PRESETS,
  XIDACH_DEALER_MIN_STAND,
  XIDACH_MAX_CARDS,
  XIDACH_PLAYER_MIN_STAND,
  canXiDachPlayerStand,
  evaluateXiDachHand,
  getAvatarById,
  getNextXiDachBotAction,
  getXiDachCardInfo,
  getXiDachCurrentPlayer,
  getXiDachDealer,
  getXiDachPlayer,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
  type XiDachAction,
  type XiDachHandEval,
  type XiDachPlayer,
  type XiDachState,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Coins,
  Crown,
  Eye,
  Hand,
  HelpCircle,
  History,
  Home,
  Lightbulb,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameTable3DBackdrop } from '../../three';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GraphicsQualityToggle } from '../shared';

export interface XiDachGameProps {
  snapshot: RoomSnapshot;
  state: XiDachState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: XiDachAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function playXiDachSfx(kind: 'card' | 'coin' | 'hit' | 'alert' | 'win' | 'reaction'): void {
  const sm = soundManager as typeof soundManager & {
    playCardDeal?: () => void;
    playBigHit?: () => void;
  };
  if (kind === 'hit') {
    if (typeof sm.playBigHit === 'function') sm.playBigHit();
    else sm.playWin();
  } else if (kind === 'card') {
    if (typeof sm.playCardDeal === 'function') sm.playCardDeal();
    else sm.playCard();
  } else if (kind === 'coin') {
    sm.playCoin();
  } else if (kind === 'alert') {
    sm.playAlert();
  } else if (kind === 'win') {
    sm.playWin();
  } else {
    sm.playReaction();
  }
}

function getBadgeStyle(ev: XiDachHandEval): string {
  switch (ev.rank) {
    case 'xi_bang':
      return 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white border-amber-200 shadow-md';
    case 'xi_dach':
      return 'bg-gradient-to-r from-amber-400 to-amber-500 text-[#2D1B2E] border-amber-200 shadow-md';
    case 'ngu_linh':
      return 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white border-emerald-200 shadow-md';
    case 'bust':
      return 'bg-rose-600 text-white border-rose-300';
    default:
      return ev.score === 21
        ? 'bg-emerald-500 text-white border-emerald-300'
        : 'bg-black/45 text-amber-100 border-amber-300/30';
  }
}

interface XiDachCardViewProps {
  cardId?: number;
  faceDown?: boolean;
  size: 'mini' | 'large';
  highlight?: boolean;
  className?: string;
}

function XiDachCardView({
  cardId = 0,
  faceDown = false,
  size,
  highlight = false,
  className = '',
}: XiDachCardViewProps) {
  const dims =
    size === 'large'
      ? 'w-[54px] h-[76px] sm:w-[74px] sm:h-[104px] md:w-[86px] md:h-[122px] [@media(max-height:500px)]:w-[54px] [@media(max-height:500px)]:h-[76px]'
      : 'w-[34px] h-[48px] sm:w-[46px] sm:h-[64px] md:w-[54px] md:h-[76px] [@media(max-height:500px)]:w-[34px] [@media(max-height:500px)]:h-[48px]';

  if (faceDown) {
    return (
      <div
        className={`relative rounded-lg sm:rounded-xl [@media(max-height:500px)]:rounded-lg border border-amber-300/60 bg-gradient-to-br from-[#7C1D42] via-[#53112B] to-[#310819] shadow-md flex items-center justify-center shrink-0 select-none ${dims} ${className}`}
      >
        <div className="w-[76%] h-[80%] rounded border border-amber-300/40 bg-[repeating-linear-gradient(45deg,rgba(251,191,36,0.12),rgba(251,191,36,0.12)_3px,transparent_3px,transparent_6px)] flex items-center justify-center">
          <span
            className={
              size === 'large'
                ? 'text-lg sm:text-2xl [@media(max-height:500px)]:text-base'
                : 'text-xs sm:text-sm [@media(max-height:500px)]:text-[10px]'
            }
          >
            ♠️
          </span>
        </div>
      </div>
    );
  }

  const info = getXiDachCardInfo(cardId);
  const colorClass = info.isRed ? 'text-rose-600' : 'text-slate-900';

  return (
    <div
      className={`relative bg-white rounded-lg sm:rounded-xl [@media(max-height:500px)]:rounded-lg border shadow-lg select-none shrink-0 flex flex-col justify-between p-1 sm:p-1.5 [@media(max-height:500px)]:p-1 transition-transform duration-200 ${
        highlight
          ? 'border-amber-400 ring-2 ring-amber-300/70 bg-gradient-to-b from-white to-amber-50/70'
          : 'border-slate-200'
      } ${dims} ${className}`}
    >
      <div className={`flex flex-col items-center leading-none w-fit ${colorClass}`}>
        <span
          className={`font-black tracking-tight ${
            size === 'large'
              ? 'text-sm sm:text-lg md:text-xl [@media(max-height:500px)]:text-sm'
              : 'text-[10px] sm:text-xs md:text-sm [@media(max-height:500px)]:text-[10px]'
          }`}
        >
          {info.rankLabel}
        </span>
        <span
          className={
            size === 'large'
              ? 'text-xs sm:text-sm -mt-0.5 [@media(max-height:500px)]:text-[11px]'
              : 'text-[9px] sm:text-[11px] -mt-0.5 [@media(max-height:500px)]:text-[9px]'
          }
        >
          {info.suitSymbol}
        </span>
      </div>

      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass} opacity-80`}
      >
        <span
          className={
            size === 'large'
              ? 'text-2xl sm:text-4xl md:text-5xl translate-y-1 [@media(max-height:500px)]:text-2xl'
              : 'text-sm sm:text-xl translate-y-1 [@media(max-height:500px)]:text-sm'
          }
        >
          {info.suitSymbol}
        </span>
      </div>

      {info.isAce && (
        <span
          className={`absolute top-0.5 right-0.5 leading-none ${
            size === 'large' ? 'text-[10px] sm:text-xs' : 'text-[8px]'
          }`}
        >
          ✨
        </span>
      )}
    </div>
  );
}

export function XiDachGame({
  snapshot,
  state,
  myPlayerId,
  mode,
  connectionStatus,
  customServerUrl,
  soundEnabled,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: XiDachGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const dealer = getXiDachDealer(state);
  const currentPlayer = getXiDachCurrentPlayer(state);

  const humanPlayers = useMemo(
    () => state.players.filter((p) => !p.isBot),
    [state.players]
  );
  const isMultiHumanLocal = mode === 'local' && humanPlayers.length >= 2;

  // Determine active viewing player (in local hot-seat mode, automatically follow active human!)
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (state.phase === 'betting') {
      const unconfirmedHuman = state.players.find(
        (p, idx) => idx !== state.dealerIndex && !p.isBot && !p.betConfirmed
      );
      if (unconfirmedHuman) return unconfirmedHuman.id;
    }
    if (state.phase === 'player_turns' || state.phase === 'dealer_turn') {
      if (!currentPlayer.isBot) return currentPlayer.id;
    }
    return humanPlayers[0]?.id ?? myPlayerId;
  }, [mode, myPlayerId, state.phase, state.players, state.dealerIndex, currentPlayer, humanPlayers]);

  const actingPlayer = getXiDachPlayer(state, actingPlayerId) ?? state.players[0];
  const actingIdx = state.players.findIndex((p) => p.id === actingPlayer.id);
  const amIDealer = actingIdx === state.dealerIndex;

  const [selectedBet, setSelectedBet] = useState<number>(state.settings.defaultBet);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatTab, setChatTab] = useState<'chat' | 'logs'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [hintAction, setHintAction] = useState<'HIT' | 'STAND' | 'REVEAL_ALL' | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    id: number;
    text: string;
    tone: 'gold' | 'rose' | 'emerald';
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hotSeatConcealedFor, setHotSeatConcealedFor] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const lastChatCountRef = useRef<number>(snapshot.chat.length);
  const lastTurnKeyRef = useRef<string>(`${state.round}_${state.turnCount}_${state.phase}`);
  const lastPhaseRef = useRef<string>(state.phase);
  const prevLocalHumanRef = useRef<string>(actingPlayerId);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const hintTimerRef = useRef<number | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const lastRibbonKeyRef = useRef<string>('');

  // Clamp selectedBet whenever chips or round change
  useEffect(() => {
    const maxAllowed = Math.min(state.settings.maxBet, actingPlayer.chips);
    const minAllowed = Math.min(state.settings.minBet, actingPlayer.chips);
    setSelectedBet((prev) => {
      if (prev > maxAllowed) return maxAllowed;
      if (prev < minAllowed) return minAllowed;
      return prev;
    });
  }, [actingPlayer.chips, state.round, state.settings.maxBet, state.settings.minBet]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Local hot-seat privacy shield when switching between 2+ human players during card play
  useEffect(() => {
    if (isMultiHumanLocal && actingPlayerId !== prevLocalHumanRef.current) {
      prevLocalHumanRef.current = actingPlayerId;
      if (state.phase === 'player_turns' || state.phase === 'dealer_turn') {
        setHotSeatConcealedFor(actingPlayerId);
      }
    }
  }, [isMultiHumanLocal, actingPlayerId, state.phase]);

  // Sound effects on draws & special banners
  useEffect(() => {
    const key = `${state.round}_${state.turnCount}_${state.phase}`;
    if (key === lastTurnKeyRef.current) return;
    lastTurnKeyRef.current = key;

    if (state.lastBanner) {
      if (state.lastBanner.includes('QUẮC')) playXiDachSfx('alert');
      else playXiDachSfx('hit');
    } else if (state.phase === 'player_turns' || state.phase === 'dealer_turn') {
      playXiDachSfx('card');
    }
  }, [state.round, state.turnCount, state.phase, state.lastBanner]);

  // Confetti celebration on round_over when acting player wins (or dealer net positive)
  useEffect(() => {
    if (state.phase === 'round_over' && lastPhaseRef.current !== 'round_over') {
      const mySettlement = state.settlements.find((s) => s.playerId === actingPlayerId);
      const didWin = amIDealer
        ? state.dealerNetChipDelta > 0
        : (mySettlement?.chipDelta ?? 0) > 0;

      if (didWin) {
        playXiDachSfx('win');
        try {
          confetti({
            particleCount: 95,
            spread: 75,
            origin: { y: 0.58 },
            colors: ['#FBBF24', '#FF6B8B', '#34D399', '#F472B6', '#FDE68A'],
          });
        } catch {
          // ignore headless
        }
      } else {
        playXiDachSfx('card');
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase, state.settlements, state.dealerNetChipDelta, actingPlayerId, amIDealer]);

  // Track unread chat messages when drawer is closed
  useEffect(() => {
    if (showChatDrawer) {
      setUnreadChatCount(0);
      lastChatCountRef.current = snapshot.chat.length;
      return;
    }
    if (snapshot.chat.length > lastChatCountRef.current) {
      setUnreadChatCount((c) => c + (snapshot.chat.length - lastChatCountRef.current));
    }
    lastChatCountRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChatDrawer]);

  useEffect(() => {
    if (showChatDrawer && chatTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [snapshot.chat.length, showChatDrawer, chatTab]);

  // Floating emoji reactions
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({
          ...r,
          leftPct: 16 + Math.floor(Math.random() * 68),
        });
      }
    }
    if (fresh.length === 0) return;
    playXiDachSfx('reaction');
    setFloatingReactions((prev) => [...prev, ...fresh]);
    const timer = setTimeout(() => {
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    return () => clearTimeout(timer);
  }, [snapshot.recentReactions]);

  // Opponents positioned at top (Dealer first if Dealer is an opponent!)
  const opponents = useMemo(() => {
    const others = state.players.filter((p) => p.id !== actingPlayer.id);
    return others.sort((a, b) => {
      if (a.id === dealer.id) return -1;
      if (b.id === dealer.id) return 1;
      return 0;
    });
  }, [state.players, actingPlayer.id, dealer.id]);

  const myHandEval = useMemo(
    () => evaluateXiDachHand(actingPlayer.hand),
    [actingPlayer.hand]
  );

  // Celebratory 1.4s Callout Ribbon for Xì Bàn, Xì Dách, Ngũ Linh, Quắc!
  useEffect(() => {
    const key = `${state.round}_${state.turnCount}_${state.phase}_${state.lastBanner ?? ''}_${myHandEval.rank}`;
    if (key === lastRibbonKeyRef.current) return;
    lastRibbonKeyRef.current = key;

    let next: { text: string; tone: 'gold' | 'rose' | 'emerald' } | null = null;
    const upperBanner = (state.lastBanner ?? '').toUpperCase();
    if (upperBanner.includes('XÌ BÀN') || myHandEval.rank === 'xi_bang') {
      next = { text: '👑 XÌ BÀN!', tone: 'gold' };
    } else if (upperBanner.includes('XÌ DÁCH') || myHandEval.rank === 'xi_dach') {
      next = { text: '🔥 XÌ DÁCH!', tone: 'gold' };
    } else if (upperBanner.includes('NGŨ LINH') || myHandEval.rank === 'ngu_linh') {
      next = { text: '⚡ NGŨ LINH!', tone: 'emerald' };
    } else if (upperBanner.includes('QUẮC') || myHandEval.rank === 'bust') {
      next = { text: '💥 QUẮC!', tone: 'rose' };
    }

    if (!next) return;
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    setCalloutRibbon({ id: Date.now(), ...next });
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);
  }, [state.round, state.turnCount, state.phase, state.lastBanner, myHandEval.rank]);

  // Auto-clear hint toast on turn/round/phase change & unmount cleanup
  useEffect(() => {
    setHintToast(null);
    setHintAction(null);
  }, [state.round, state.turnCount, state.phase, actingPlayer.id]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Escape closes Rules modal or Chat drawer cleanly
  useEffect(() => {
    if (!showRulesModal && !showChatDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showRulesModal) setShowRulesModal(false);
      else if (showChatDrawer) setShowChatDrawer(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRulesModal, showChatDrawer]);

  const canStandNow = useMemo(
    () => canXiDachPlayerStand(actingPlayer.hand, amIDealer),
    [actingPlayer.hand, amIDealer]
  );

  const totalTableBet = useMemo(
    () =>
      state.players.reduce(
        (sum, p, idx) => (idx === state.dealerIndex ? sum : sum + p.bet),
        0
      ),
    [state.players, state.dealerIndex]
  );

  const showToast = useCallback((msg: string) => {
    setToastError(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastError(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const dispatchAction = useCallback(
    async (action: XiDachAction) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      try {
        if (action.type === 'PLACE_BET') {
          playXiDachSfx('coin');
        }
        const res = await onAction(action);
        if (!res.ok && res.error) {
          showToast(res.error);
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [isSubmitting, onAction, showToast]
  );

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore
    }
    setCopiedInvite(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedInvite(false);
      copyTimerRef.current = null;
    }, 1800);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    void onSendChat(chatInput);
    setChatInput('');
  };

  const isMyBetTurn =
    state.phase === 'betting' && !amIDealer && !actingPlayer.betConfirmed;
  const isMyDrawTurn =
    (state.phase === 'player_turns' &&
      !amIDealer &&
      currentPlayer.id === actingPlayer.id &&
      !actingPlayer.stood &&
      !actingPlayer.busted) ||
    (state.phase === 'dealer_turn' &&
      amIDealer &&
      !actingPlayer.stood &&
      !actingPlayer.busted);

  // On-Demand Smart Advice — runs getNextXiDachBotAction STRICTLY on button tap (0 render-time AI!)
  const handleSmartHint = useCallback(() => {
    if (!isMyDrawTurn) return;
    const simulatedState: XiDachState = {
      ...state,
      players: state.players.map((p) => (p.id === actingPlayer.id ? { ...p, isBot: true } : p)),
    };
    const suggested = getNextXiDachBotAction(simulatedState);
    let msg = `💡 Gợi ý: Đang có ${myHandEval.score} điểm — cân nhắc kỹ trước khi rút!`;
    let nextAct: 'HIT' | 'STAND' | 'REVEAL_ALL' | null = null;
    if (suggested?.type === 'HIT') {
      nextAct = 'HIT';
      msg =
        actingPlayer.hand.length === 4
          ? `💡 Gợi ý: Nên Rút thêm bài để săn Ngũ Linh (đang ${myHandEval.score} điểm)!`
          : `💡 Gợi ý: Nên Rút thêm bài (đang ${myHandEval.score} điểm)!`;
    } else if (suggested?.type === 'STAND') {
      nextAct = 'STAND';
      msg = `💡 Gợi ý: Dằn bài an toàn ở ${myHandEval.score} điểm!`;
    } else if (suggested?.type === 'REVEAL_ALL') {
      nextAct = 'REVEAL_ALL';
      msg = `💡 Gợi ý: Nên Xét bài ngay ở ${myHandEval.score} điểm!`;
    }
    setHintToast(msg);
    setHintAction(nextAct);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      setHintAction(null);
      hintTimerRef.current = null;
    }, 3600);
  }, [actingPlayer.hand.length, actingPlayer.id, isMyDrawTurn, myHandEval.score, state]);

  const isConcealed =
    isMultiHumanLocal &&
    hotSeatConcealedFor === actingPlayerId &&
    (state.phase === 'player_turns' || state.phase === 'dealer_turn');

  const mySettlement = state.settlements.find((s) => s.playerId === actingPlayer.id);

  const renderOpponentSeat = (opp: XiDachPlayer) => {
    const isOppDealer = opp.id === dealer.id;
    const isTurn =
      (state.phase === 'player_turns' && currentPlayer.id === opp.id) ||
      (state.phase === 'dealer_turn' && isOppDealer);
    const avatar = getAvatarById(opp.avatarId);
    const settlement = state.settlements.find((s) => s.playerId === opp.id);

    // Reveal cards when round_over, or when opponent is dealer during dealer_turn, or instant hand!
    const revealCards =
      state.phase === 'round_over' ||
      (isOppDealer && state.dealerRevealed) ||
      opp.hasInstantHand ||
      opp.busted;
    const oppEval = opp.hand.length > 0 ? evaluateXiDachHand(opp.hand) : null;

    return (
      <div
        key={opp.id}
        className={`flex items-center gap-2 px-2 sm:px-3 py-1 sm:py-1.5 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-0.5 rounded-xl sm:rounded-2xl border transition-all ${
          isTurn
            ? 'bg-[#3D0D20]/90 border-amber-400 ring-2 ring-amber-400/75 shadow-[0_0_18px_rgba(251,191,36,0.45)]'
            : isOppDealer
            ? 'bg-amber-950/45 border-amber-400/45'
            : 'bg-black/35 border-white/15'
        }`}
      >
        <div className="flex flex-col items-start min-w-0">
          <div className="flex items-center gap-1">
            <span
              className="w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-xs sm:text-sm shrink-0"
              style={{ backgroundColor: avatar.bgColor }}
            >
              {avatar.emoji}
            </span>
            <span className="font-black text-[11px] sm:text-xs text-white truncate max-w-[74px] sm:max-w-[105px]">
              {opp.name}
            </span>
            {isOppDealer && (
              <span className="inline-flex items-center gap-0.5 text-[9px] sm:text-[10px] font-black px-1.5 py-0.2 rounded-full bg-amber-400 text-[#2D1B2E] shrink-0">
                <Crown className="w-2.5 h-2.5" />
                Nhà Cái
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className="text-[10px] sm:text-[11px] font-extrabold text-amber-300">
              💰 {opp.chips.toLocaleString('vi-VN')}
            </span>
            {!isOppDealer && opp.bet > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[9px] sm:text-[10px] font-black px-1.5 rounded bg-white/15 text-amber-100">
                <Coins className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                {opp.bet}
              </span>
            )}
            {state.phase === 'betting' && !isOppDealer && (
              <span
                className={`text-[9px] font-black px-1.5 rounded ${
                  opp.betConfirmed
                    ? 'bg-emerald-500/80 text-white'
                    : 'bg-amber-500/70 text-white animate-pulse'
                }`}
              >
                {opp.betConfirmed ? 'Đã cược' : 'Đang cược...'}
              </span>
            )}
            {revealCards && oppEval && (
              <span
                className={`text-[9px] sm:text-[10px] font-black px-1.5 rounded border ${getBadgeStyle(
                  oppEval
                )}`}
              >
                {oppEval.label}
              </span>
            )}
            {!revealCards && opp.hand.length > 0 && (
              <span className="text-[9px] sm:text-[10px] font-bold text-rose-200">
                {opp.stood ? '✋ Đã dằn' : isTurn ? '● Đang rút...' : `🃏 ${opp.hand.length} lá`}
              </span>
            )}
            {settlement && (
              <span
                className={`text-[9px] sm:text-[10px] font-black px-1.5 rounded ${
                  settlement.outcome === 'win'
                    ? 'bg-emerald-500 text-white'
                    : settlement.outcome === 'lose'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-500 text-white'
                }`}
              >
                {settlement.label}
              </span>
            )}
            {isOppDealer && state.phase === 'round_over' && (
              <span
                className={`text-[9px] sm:text-[10px] font-black px-1.5 rounded ${
                  state.dealerNetChipDelta > 0
                    ? 'bg-emerald-500 text-white'
                    : state.dealerNetChipDelta < 0
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-500 text-white'
                }`}
              >
                {state.dealerNetChipDelta > 0
                  ? `+${state.dealerNetChipDelta} Xu`
                  : state.dealerNetChipDelta < 0
                  ? `${state.dealerNetChipDelta} Xu`
                  : 'Hòa bàn'}
              </span>
            )}
          </div>
        </div>

        {/* Mini Fanned Cards */}
        {opp.hand.length > 0 && (
          <div className="flex items-center shrink-0">
            {opp.hand.map((cid, idx) => (
              <div
                key={`${state.round}_${opp.id}_${idx}_${cid}_${revealCards ? 'rev' : 'hid'}`}
                style={{ animationDelay: `${idx * 55}ms` }}
                className={`anim-card-from-top ${
                  idx === 0
                    ? ''
                    : '-ml-3 sm:-ml-4 [@media(max-height:500px)]:-ml-3'
                }`}
              >
                <XiDachCardView
                  cardId={cid}
                  faceDown={!revealCards}
                  size="mini"
                  highlight={
                    revealCards &&
                    (oppEval?.rank === 'xi_bang' ||
                      oppEval?.rank === 'xi_dach' ||
                      oppEval?.rank === 'ngu_linh')
                  }
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col select-none bg-[#FFF8F3]">
      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="h-10 sm:h-11 [@media(max-height:500px)]:h-9 shrink-0 bg-[#FFF8F3] border-b border-rose-200/80 px-2 sm:px-4 flex items-center justify-between gap-1.5 z-30"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            title="Rời phòng"
            aria-label="Rời phòng Xì Dách"
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-xs sm:text-sm md:text-base text-[#2D1B2E] truncate">
              ♠️ Xì Dách
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-600 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 shrink-0">
              Ván {state.round}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {mode === 'local' && (
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800">
              {getAvatarById(actingPlayer.avatarId).emoji} {actingPlayer.name}
            </span>
          )}

          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 animate-pulse">
              Đang nối lại...
            </span>
          )}

          {mode !== 'local' && (
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              title="Sao chép link mời"
              aria-label="Sao chép link mời phòng chơi"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 font-extrabold text-[11px] transition cursor-pointer"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">{copiedInvite ? 'Đã chép' : 'Link mời'}</span>
            </button>
          )}

          <GraphicsQualityToggle compact />

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
            aria-pressed={isFullscreen}
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 transition cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            title="Luật Xì Dách"
            aria-label="Mở luật chơi Xì Dách Việt Nam"
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowChatDrawer((v) => !v)}
            title="Chat & Nhật ký"
            aria-label="Mở khung chat và nhật ký ván bài"
            aria-expanded={showChatDrawer}
            className="relative p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center shadow-sm">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh trò chơi' : 'Bật âm thanh trò chơi'}
            aria-pressed={soundEnabled}
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Error Toast */}
      {toastError && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-2xl bg-red-600 text-white font-extrabold text-xs shadow-xl animate-pop-in">
          ⚠️ {toastError}
        </div>
      )}

      {/* Dark-Rose / Crimson 3D Velvet Blackjack Table */}
      <main className="flex-1 min-h-0 p-1 sm:p-2.5 [@media(max-height:500px)]:p-1 bg-gradient-to-b from-[#FFF3EC] to-[#FFE7E2] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-1 sm:gap-2 [@media(max-height:500px)]:gap-0.5 p-1.5 sm:p-3 [@media(max-height:500px)]:p-1.5 relative overflow-hidden rounded-2xl sm:rounded-3xl [@media(max-height:500px)]:rounded-2xl border-[3px] sm:border-4 [@media(max-height:500px)]:border-2 border-[#F7C5B8] shadow-[inset_0_2px_28px_rgba(0,0,0,0.55),0_8px_24px_rgba(45,27,46,0.16)]">
          <GameTable3DBackdrop
            preset="casino_crimson"
            celebrate={state.phase === 'round_over'}
            className="z-0"
          />
          {/* Decorative Gold Velvet Inner Trim */}
          <div className="pointer-events-none absolute inset-1.5 sm:inset-2.5 [@media(max-height:500px)]:inset-1 z-[1] rounded-xl sm:rounded-2xl border border-amber-300/25" />

          {/* Floating Emoji Reactions Overlay */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%`, bottom: '28%' }}
                className="absolute animate-float-reaction flex flex-col items-center"
              >
                <span className="text-3xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
                <span className="text-[10px] font-black text-white bg-black/65 px-1.5 py-0.5 rounded-full">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* TOP ZONE: Dealer & Opponent Seats */}
          <div
            data-ui-slot="opponent"
            data-ui-label="Khu Đối Thủ"
            className="relative z-10 shrink-0 flex items-center justify-center gap-1.5 sm:gap-3 flex-wrap"
          >
            {opponents.map(renderOpponentSeat)}
          </div>

          {/* CENTER TABLE FELT: Deck, Pot, Juicy Banner & Showdown Summary (Zero Overflow on 390px!) */}
          <div
            data-ui-slot="table"
            data-ui-label="Sân Bài Giữa"
            className="relative z-10 flex-1 min-h-0 flex flex-col [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:flex-wrap items-center justify-center gap-1 sm:gap-2 [@media(max-height:500px)]:gap-1.5 px-2 overflow-hidden"
          >
            {/* Dramatic 1.4s Celebratory Callout Ribbon (pointer-events-none, zero backdrop-filter!) */}
            {calloutRibbon && (
              <div
                key={calloutRibbon.id}
                className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full font-black text-xs sm:text-sm tracking-wide border shadow-xl whitespace-nowrap ${
                  calloutRibbon.tone === 'rose'
                    ? 'bg-gradient-to-r from-rose-600 to-orange-600 text-white border-rose-200'
                    : calloutRibbon.tone === 'emerald'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-200'
                      : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white border-amber-200'
                }`}
              >
                {calloutRibbon.text}
              </div>
            )}

            {/* On-Demand Smart Hint Toast (pointer-events-none, zero backdrop-filter!) */}
            {hintToast && (
              <div className="pointer-events-none absolute bottom-1 right-2 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 z-30 px-3.5 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 font-black text-[11px] sm:text-xs shadow-xl anim-tile-pop max-w-[90%] truncate">
                {hintToast}
              </div>
            )}

            {state.lastBanner && state.phase !== 'round_over' && !calloutRibbon && (
              <div
                key={`${state.turnCount}_${state.lastBanner}`}
                className="animate-pop-in shrink-0 px-3 sm:px-5 [@media(max-height:500px)]:px-2.5 py-0.5 sm:py-1 [@media(max-height:500px)]:py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-xs sm:text-base [@media(max-height:500px)]:text-[11px] tracking-wide shadow-[0_0_20px_rgba(251,191,36,0.55)] border border-amber-200"
              >
                {state.lastBanner}
              </div>
            )}

            {state.phase === 'round_over' ? (
              <div className="animate-pop-in bg-black/70 border border-amber-300/40 rounded-2xl px-3 sm:px-5 [@media(max-height:500px)]:px-3 py-1.5 sm:py-2.5 [@media(max-height:500px)]:py-1 max-w-2xl w-fit text-center flex flex-col items-center gap-1 [@media(max-height:500px)]:gap-0.5">
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  {state.lastBanner && (
                    <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-[10px] sm:text-xs border border-amber-200 shrink-0">
                      {state.lastBanner}
                    </span>
                  )}
                  <span className="font-black text-xs sm:text-base [@media(max-height:500px)]:text-xs text-amber-200">
                    {state.winReason ?? `Kết thúc Ván ${state.round}!`}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  {state.settlements.map((s) => {
                    const pl = getXiDachPlayer(state, s.playerId);
                    if (!pl) return null;
                    return (
                      <span
                        key={s.playerId}
                        className={`text-[10px] sm:text-xs [@media(max-height:500px)]:text-[10px] font-black px-2 py-0.5 rounded-full ${
                          s.outcome === 'win'
                            ? 'bg-emerald-500/90 text-white'
                            : s.outcome === 'lose'
                            ? 'bg-rose-600/90 text-white'
                            : 'bg-slate-600/90 text-white'
                        }`}
                      >
                        {getAvatarById(pl.avatarId).emoji} {pl.name}: {s.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1.5 sm:gap-3 [@media(max-height:500px)]:gap-1.5 flex-wrap">
                {state.deck.length > 0 && (
                  <div className="px-2.5 sm:px-3 py-0.5 sm:py-1 [@media(max-height:500px)]:py-0.5 rounded-full bg-black/35 border border-amber-300/25 text-amber-100 text-[10px] sm:text-xs [@media(max-height:500px)]:text-[11px] font-extrabold flex items-center gap-1">
                    <span>🃏 Nọc: {state.deck.length} lá</span>
                  </div>
                )}

                <div className="px-2.5 sm:px-3.5 py-0.5 sm:py-1 [@media(max-height:500px)]:py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] sm:text-xs [@media(max-height:500px)]:text-[11px] font-black flex items-center gap-1">
                  <Coins className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 shrink-0" />
                  <span>Tổng cược: {totalTableBet.toLocaleString('vi-VN')} Xu</span>
                </div>

                <div className="px-2.5 sm:px-3 py-0.5 sm:py-1 [@media(max-height:500px)]:py-0.5 rounded-full bg-black/30 border border-white/15 text-rose-100 text-[10px] sm:text-xs [@media(max-height:500px)]:text-[11px] font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                  {state.phase === 'betting'
                    ? 'Mời Nhà Con đặt cược!'
                    : state.phase === 'dealer_turn'
                    ? `Lượt Nhà Cái ${dealer.name} xét bài`
                    : `Lượt ${currentPlayer.name} rút bài`}
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM ZONE: My Seat, Cards & Action Controls */}
          <div className="relative z-10 shrink-0 flex flex-col items-center gap-1 sm:gap-2 [@media(max-height:500px)]:gap-1">
            {/* My Identity + Chips + Live Point Badge + Non-Overlapping Quick Reactions */}
            <div className="w-full max-w-4xl flex items-center justify-between gap-1.5 px-1">
              <div
                className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] sm:text-xs [@media(max-height:500px)]:text-[11px] font-black transition min-w-0 ${
                  isMyDrawTurn || isMyBetTurn
                    ? 'bg-amber-400 text-[#2D1B2E] border-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.55)]'
                    : 'bg-black/40 text-amber-100 border-white/15'
                }`}
              >
                <span>{getAvatarById(actingPlayer.avatarId).emoji}</span>
                <span className="truncate max-w-[85px] sm:max-w-[130px]">
                  {actingPlayer.name}
                </span>
                <span
                  className={`text-[9px] sm:text-[10px] px-1.5 rounded-full font-black shrink-0 ${
                    amIDealer
                      ? 'bg-[#2D1B2E] text-amber-300'
                      : 'bg-white/25 text-current'
                  }`}
                >
                  {amIDealer ? '👑 Nhà Cái' : '🎴 Nhà Con'}
                </span>
                <span className="shrink-0">💰 {actingPlayer.chips.toLocaleString('vi-VN')}</span>
                {!amIDealer && actingPlayer.bet > 0 && (
                  <span className="hidden sm:inline opacity-85 shrink-0">
                    • Cược {actingPlayer.bet}
                  </span>
                )}
              </div>

              {/* Live Hand Point Badge */}
              {actingPlayer.hand.length > 0 && !isConcealed && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2.5 sm:px-3 py-0.5 rounded-full text-[11px] sm:text-xs [@media(max-height:500px)]:text-[11px] font-black border ${getBadgeStyle(
                      myHandEval
                    )}`}
                  >
                    {myHandEval.label}
                  </span>
                  {isMyDrawTurn && !canStandNow && (
                    <span className="hidden sm:inline text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/85 text-white">
                      Cần ≥ {amIDealer ? XIDACH_DEALER_MIN_STAND : XIDACH_PLAYER_MIN_STAND} điểm
                    </span>
                  )}
                  {mySettlement && state.phase === 'round_over' && (
                    <span
                      className={`text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full ${
                        mySettlement.outcome === 'win'
                          ? 'bg-emerald-500 text-white'
                          : mySettlement.outcome === 'lose'
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-500 text-white'
                      }`}
                    >
                      {mySettlement.label}
                    </span>
                  )}
                </div>
              )}

              {/* Non-Overlapping Inline Quick Reactions (4 on compact screens, all 8 on xl) */}
              <div className="flex items-center gap-0.5 bg-black/35 px-1.5 py-0.5 rounded-full border border-white/15 shrink-0">
                {REACTION_EMOJIS.map((em, idx) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => void onSendReaction(em)}
                    title={`Thả ${em}`}
                    className={`${
                      idx >= 4 ? 'hidden xl:inline-flex' : 'inline-flex'
                    } text-xs sm:text-sm hover:scale-125 active:scale-90 transition px-0.5 cursor-pointer`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            {/* My Fanned Cards (or Local Hot-Seat Shield / Betting Prompt) */}
            {isConcealed ? (
              <div className="h-[76px] sm:h-[104px] [@media(max-height:500px)]:h-[74px] flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setHotSeatConcealedFor(null)}
                  className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#2D1B2E] font-black text-xs sm:text-sm shadow-xl flex items-center gap-2 cursor-pointer animate-pop-in"
                >
                  <Eye className="w-4 h-4" />
                  Chuyển máy cho {actingPlayer.name} — Bấm để xem bài
                </button>
              </div>
            ) : actingPlayer.hand.length > 0 ? (
              <div
                data-ui-slot="hand"
                data-ui-label="Bài Trên Tay"
                className="flex items-center justify-center py-0.5 [@media(max-height:500px)]:py-0"
              >
                {actingPlayer.hand.map((cid, idx) => (
                  <div
                    key={`${state.round}_me_${idx}_${cid}`}
                    style={{ animationDelay: `${idx * 55}ms` }}
                    className={`anim-card-from-bottom ${idx === 0 ? '' : '-ml-3 sm:-ml-3.5'}`}
                  >
                    <XiDachCardView
                      cardId={cid}
                      size="large"
                      highlight={
                        myHandEval.rank === 'xi_bang' ||
                        myHandEval.rank === 'xi_dach' ||
                        myHandEval.rank === 'ngu_linh'
                      }
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-[58px] sm:h-[82px] [@media(max-height:500px)]:h-[52px] flex items-center justify-center">
                <div className="px-4 py-1.5 sm:py-2 rounded-2xl bg-black/25 border border-dashed border-amber-300/30 text-amber-100/90 font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5">
                  {amIDealer ? (
                    '👑 Bạn đang làm Nhà Cái — chờ Nhà Con đặt cược để chia bài!'
                  ) : actingPlayer.betConfirmed ? (
                    `✅ Bạn đã cược ${actingPlayer.bet} Xu — chờ người chơi khác...`
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Chọn mức cược bên dưới rồi bấm Đặt Cược!</span>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Thumb-Friendly Contextual Controls */}
            <div
              data-ui-slot="controls"
              data-ui-label="Thanh Thao Tác"
              className="flex items-center justify-center gap-1.5 sm:gap-2.5 flex-wrap w-full max-w-2xl pb-0.5 [@media(max-height:500px)]:pb-0"
            >
              {state.phase === 'betting' && isMyBetTurn && (
                <>
                  <div className="flex items-center gap-1 bg-black/35 p-1 rounded-xl border border-amber-300/25">
                    {XIDACH_BET_PRESETS.map((preset) => {
                      const disabled =
                        preset > actingPlayer.chips ||
                        preset > state.settings.maxBet;
                      const active = selectedBet === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={disabled}
                          aria-pressed={active}
                          aria-label={`Chọn mức cược ${preset} Xu`}
                          onClick={() => setSelectedBet(preset)}
                          className={`px-2.5 sm:px-3 py-1 rounded-lg font-black text-[11px] sm:text-xs transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                            active
                              ? 'bg-amber-400 text-[#2D1B2E] shadow-sm'
                              : 'text-amber-100 hover:bg-white/10'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    aria-label={`Xác nhận đặt cược ${selectedBet} Xu`}
                    onClick={() =>
                      void dispatchAction({
                        type: 'PLACE_BET',
                        playerId: actingPlayer.id,
                        amount: selectedBet,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 sm:px-6 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 rounded-xl bg-gradient-to-r from-[#FF6B8B] via-[#FF856D] to-[#F59E0B] hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-lg active:scale-95 transition cursor-pointer"
                  >
                    <Coins className="w-4 h-4" />
                    <span>Đặt Cược ({selectedBet} Xu)</span>
                  </button>
                </>
              )}

              {(state.phase === 'player_turns' || state.phase === 'dealer_turn') &&
                isMyDrawTurn &&
                !isConcealed && (
                  <>
                    <button
                      type="button"
                      onClick={handleSmartHint}
                      title="Gợi ý Rút hoặc Dằn bài thông minh"
                      aria-label="Gợi ý Rút hoặc Dằn bài thông minh"
                      className="inline-flex items-center gap-1 px-2.5 min-[740px]:px-3 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 rounded-xl bg-amber-300 hover:bg-amber-200 border border-amber-100 text-slate-950 font-black text-[11px] min-[740px]:text-xs sm:text-sm shadow-md active:scale-95 transition cursor-pointer whitespace-nowrap"
                    >
                      <Lightbulb className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-800 shrink-0" />
                      <span>Gợi ý</span>
                    </button>

                    <button
                      type="button"
                      aria-label="Rút thêm 1 lá bài"
                      disabled={
                        isSubmitting ||
                        actingPlayer.hand.length >= XIDACH_MAX_CARDS ||
                        state.deck.length === 0
                      }
                      onClick={() =>
                        void dispatchAction({
                          type: 'HIT',
                          playerId: actingPlayer.id,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 min-[740px]:px-6 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 disabled:opacity-40 text-[#2D1B2E] font-black text-[11px] min-[740px]:text-xs sm:text-sm shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap ${
                        hintAction === 'HIT' ? 'ring-2 ring-white animate-pulse' : ''
                      }`}
                    >
                      <Plus className="w-4 h-4 stroke-[3]" />
                      <span>Rút Bài 🃏</span>
                    </button>

                    <button
                      type="button"
                      aria-label={amIDealer ? 'Nhà Cái xét bài tất cả' : 'Dằn bài giữ nguyên điểm'}
                      disabled={isSubmitting || !canStandNow}
                      onClick={() =>
                        void dispatchAction({
                          type: amIDealer ? 'REVEAL_ALL' : 'STAND',
                          playerId: actingPlayer.id,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 min-[740px]:px-6 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 disabled:opacity-40 disabled:grayscale disabled:cursor-not-allowed text-white font-black text-[11px] min-[740px]:text-xs sm:text-sm shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap ${
                        hintAction === 'STAND' || hintAction === 'REVEAL_ALL'
                          ? 'ring-2 ring-amber-200 animate-pulse'
                          : ''
                      }`}
                    >
                      {amIDealer ? (
                        <>
                          <Zap className="w-4 h-4" />
                          <span>
                            Xét Bài ✋
                            {!canStandNow ? ` (≥${XIDACH_DEALER_MIN_STAND})` : ''}
                          </span>
                        </>
                      ) : (
                        <>
                          <Hand className="w-4 h-4" />
                          <span>
                            Dằn Bài ✋
                            {!canStandNow ? ` (≥${XIDACH_PLAYER_MIN_STAND})` : ''}
                          </span>
                        </>
                      )}
                    </button>
                  </>
                )}

              {state.phase === 'round_over' && (
                <>
                  <button
                    type="button"
                    aria-label="Chơi ván Xì Dách tiếp theo và đổi Nhà Cái"
                    disabled={isSubmitting}
                    onClick={() =>
                      void dispatchAction({
                        type: 'NEXT_HAND',
                        playerId: actingPlayer.id,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 sm:px-6 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#F59E0B] hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-lg active:scale-95 transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Ván Tiếp Theo (Đổi Nhà Cái)</span>
                  </button>

                  <button
                    type="button"
                    aria-label="Chơi lại với 1000 Xu mới"
                    disabled={isSubmitting}
                    onClick={() =>
                      void dispatchAction({
                        type: 'REMATCH',
                        playerId: actingPlayer.id,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 rounded-xl bg-white/90 hover:bg-white text-[#2D1B2E] font-extrabold text-xs shadow-sm active:scale-95 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Đặt lại 1000 Xu</span>
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      aria-label="Quay về sảnh chờ phòng chơi"
                      onClick={() => void onBackToLobby()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold text-xs shadow-sm cursor-pointer"
                    >
                      <Home className="w-3.5 h-3.5" />
                      <span>Sảnh chờ</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* SLIDE-OVER CHAT & LOG DRAWER */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-40 bg-[#2D1B2E]/55 flex justify-end"
          onClick={() => setShowChatDrawer(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Khung chat và nhật ký Xì Dách"
            onClick={(e) => e.stopPropagation()}
            className="w-[295px] sm:w-[340px] max-w-[88vw] h-full bg-white shadow-2xl border-l border-rose-200 flex flex-col animate-pop-in"
          >
            <div className="px-3 py-2.5 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between">
              <span className="font-black text-xs sm:text-sm text-[#2D1B2E] flex items-center gap-1.5">
                <MessageCircleHeart className="w-4 h-4 text-rose-500" />
                Chat & Nhật Ký
              </span>
              <button
                type="button"
                aria-label="Đóng khung chat và nhật ký"
                onClick={() => setShowChatDrawer(false)}
                className="p-1 rounded-lg hover:bg-rose-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-2.5 py-1.5 bg-[#FFFDFB] border-b border-rose-100 flex items-center justify-between">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  className="text-base sm:text-lg hover:scale-125 active:scale-90 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 border-b border-rose-100 text-xs font-extrabold shrink-0">
              <button
                type="button"
                onClick={() => setChatTab('chat')}
                className={`py-2 flex items-center justify-center gap-1 cursor-pointer ${
                  chatTab === 'chat'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400'
                }`}
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() => setChatTab('logs')}
                className={`py-2 flex items-center justify-center gap-1 cursor-pointer ${
                  chatTab === 'logs'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Nhật Ký ({state.logs.length})
              </button>
            </div>

            {chatTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
                  {snapshot.chat.map((msg) => (
                    <div
                      key={msg.id}
                      className={
                        msg.system
                          ? 'text-center text-[10px] font-bold text-rose-400 bg-rose-50/60 py-1 px-2 rounded-xl'
                          : `flex flex-col ${
                              msg.senderId === myPlayerId ? 'items-end' : 'items-start'
                            }`
                      }
                    >
                      {msg.system ? (
                        msg.text
                      ) : (
                        <div
                          className={`max-w-[88%] rounded-2xl px-2.5 py-1.5 text-xs font-semibold ${
                            msg.senderId === myPlayerId
                              ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white rounded-br-sm'
                              : 'bg-[#FFF5EE] text-[#2D1B2E] border border-rose-100 rounded-bl-sm'
                          }`}
                        >
                          <div className="text-[10px] font-extrabold opacity-80">
                            {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                          </div>
                          {msg.text}
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleChatSubmit}
                  className="p-2 border-t border-rose-100 flex gap-1.5 shrink-0"
                >
                  <input
                    type="text"
                    aria-label="Nhập tin nhắn trò chuyện"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Nhắn trêu Nhà Cái..."
                    maxLength={240}
                    className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-[11px] font-semibold text-slate-600 bg-[#FFFDFB] border border-rose-50 px-2.5 py-1.5 rounded-xl leading-snug"
                  >
                    <span className="mr-1.5">{entry.emoji}</span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* QUICK RULES MODAL */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/65 flex items-center justify-center p-3"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật Xì Dách Việt Nam Chuẩn"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[88dvh] overflow-y-auto p-5 shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg text-[#2D1B2E]">
                📖 Luật Xì Dách Việt Nam Chuẩn
              </h3>
              <button
                type="button"
                aria-label="Đóng luật chơi Xì Dách"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Thứ hạng bài (mạnh → yếu)</strong>: <strong>🔥 Xì Bàng</strong> (2 lá Át, ăn x2) → <strong>⚡ Xì Dách</strong> (Át + 10/J/Q/K, ăn x2) → <strong>🌟 Ngũ Linh</strong> (5 lá ≤ 21 điểm, ăn x2; tổng nhỏ hơn thắng!) → <strong>21..16 điểm</strong> → <strong>💥 Quắc</strong> (&gt; 21 điểm).
              </li>
              <li>
                <strong>Tính điểm Át (A)</strong>: Với 2–3 lá bài, Át linh hoạt tính <strong>11, 10 hoặc 1</strong> để đạt tổng cao nhất ≤ 21. Từ 4–5 lá bài, Át tính <strong>1</strong> điểm (giúp dễ săn Ngũ Linh!).
              </li>
              <li>
                <strong>Đủ tuổi dằn bài</strong>: <strong>Nhà Con</strong> cần ít nhất <strong>16 điểm</strong> mới được Dằn bài; <strong>Nhà Cái</strong> cần ít nhất <strong>15 điểm</strong> mới được Xét bài.
              </li>
              <li>
                <strong>Hòa & Đổi Nhà Cái</strong>: Cả Nhà Cái và Nhà Con đều Quắc → <strong>Hòa</strong>! Sau mỗi ván bấm <em>Ván Tiếp Theo</em> sẽ luân phiên đổi vai <strong>👑 Nhà Cái</strong> cho mọi người cùng trải nghiệm. Hết xu tự động cấp lại 1.000 Xu!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
