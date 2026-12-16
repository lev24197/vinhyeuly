import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  ArrowLeft,
  Check,
  Coins,
  Eye,
  EyeOff,
  Flame,
  HelpCircle,
  History,
  Home,
  Lightbulb,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  evaluateHoldemBestFive,
  evaluatePreFlopHoleCards,
  getNextPokerBotAction,
  getPokerCallAmount,
  getPokerCurrentPlayer,
  getPokerPlayer,
  parsePokerCard,
  type PokerAction,
  type PokerPhase,
  type PokerState,
} from '@couple-games/shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface PokerGameProps {
  snapshot: RoomSnapshot;
  state: PokerState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: PokerAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const STREET_LABELS: Record<PokerPhase, string> = {
  preflop: 'Pre-Flop',
  flop: 'Flop',
  turn: 'Turn',
  river: 'River',
  showdown: 'Showdown',
};

const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '😂', '😱', '🔥', '💸', '🎉'];

interface PokerCardProps {
  cardId?: string;
  faceDown?: boolean;
  variant?: 'opponent' | 'board' | 'hole';
  highlight?: boolean;
  tiltClass?: string;
  animClass?: string;
  animDelayMs?: number;
}

function PokerCard({
  cardId,
  faceDown = false,
  variant = 'hole',
  highlight = false,
  tiltClass = '',
  animClass = 'animate-pop-in',
  animDelayMs = 0,
}: PokerCardProps) {
  const dims =
    variant === 'opponent'
      ? 'w-7 h-10 [@media(min-height:520px)]:w-9 [@media(min-height:520px)]:h-13 rounded-md'
      : variant === 'board'
        ? 'w-10 h-14 [@media(min-height:520px)]:w-14 [@media(min-height:520px)]:h-20 lg:w-16 lg:h-24 rounded-lg [@media(min-height:520px)]:rounded-xl'
        : 'w-11 h-16 [@media(min-height:520px)]:w-[68px] [@media(min-height:520px)]:h-24 lg:w-20 lg:h-28 rounded-xl';
  const delayStyle = animDelayMs > 0 ? { animationDelay: `${animDelayMs}ms` } : undefined;

  if (faceDown || !cardId) {
    return (
      <div
        style={delayStyle}
        className={`${dims} ${tiltClass} ${animClass} shrink-0 bg-gradient-to-br from-[#0F5132] via-[#157347] to-[#0A3622] border border-amber-300/70 shadow-md flex items-center justify-center relative overflow-hidden`}
      >
        <div className="inset-[3px] absolute rounded-[inherit] border border-amber-200/35 flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.22),transparent_70%)]">
          <span className={variant === 'opponent' ? 'text-[10px]' : 'text-base [@media(min-height:520px)]:text-xl'}>
            ♠️
          </span>
        </div>
      </div>
    );
  }

  const card = parsePokerCard(cardId);
  const textColor = card.isRed ? 'text-rose-600' : 'text-slate-900';

  if (variant === 'opponent') {
    return (
      <div
        style={delayStyle}
        className={`${dims} ${tiltClass} ${animClass} shrink-0 bg-gradient-to-b from-white to-[#F8FAFC] border ${
          highlight ? 'border-amber-400 ring-2 ring-amber-300/80' : 'border-slate-200'
        } shadow-md flex flex-col items-center justify-between py-0.5 px-0.5 font-black ${textColor}`}
      >
        <span className="text-[9px] [@media(min-height:520px)]:text-[11px] leading-none self-start">
          {card.rank}
        </span>
        <span className="text-xs [@media(min-height:520px)]:text-sm leading-none">
          {card.suitSymbol}
        </span>
      </div>
    );
  }

  return (
    <div
      style={delayStyle}
      className={`${dims} ${tiltClass} ${animClass} shrink-0 bg-gradient-to-b from-white via-[#FFFEFC] to-[#F5F7FA] border-2 ${
        highlight
          ? 'border-amber-400 ring-2 ring-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.6)]'
          : 'border-emerald-100/90 shadow-[0_6px_16px_rgba(0,0,0,0.42)]'
      } flex flex-col justify-between p-1 [@media(min-height:520px)]:p-1.5 font-black ${textColor}`}
    >
      <div className="flex flex-col items-start leading-none">
        <span className="text-[11px] [@media(min-height:520px)]:text-base tracking-tighter">
          {card.rank}
        </span>
        <span className="text-[9px] [@media(min-height:520px)]:text-xs">{card.suitSymbol}</span>
      </div>
      <div className="self-center text-lg [@media(min-height:520px)]:text-3xl leading-none -mt-1">
        {card.suitSymbol}
      </div>
      <div className="flex flex-col items-end leading-none rotate-180">
        <span className="text-[9px] [@media(min-height:520px)]:text-xs">{card.rank}</span>
      </div>
    </div>
  );
}

export function PokerGame({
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
}: PokerGameProps) {
  const isHost = snapshot.hostId === myPlayerId;

  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatTab, setChatTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [hintAction, setHintAction] = useState<PokerAction['type'] | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmRematch, setConfirmRematch] = useState(false);
  const [localCardsRevealed, setLocalCardsRevealed] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevChatLenRef = useRef<number>(snapshot.chat.length);
  const prevTurnCountRef = useRef<number>(state.turnCount);
  const prevBoardLenRef = useRef<number>(state.communityCards.length);
  const prevHandNumberRef = useRef<number>(state.handNumber);
  const celebratedShowdownRef = useRef<string>('');
  const hintTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const rematchTimerRef = useRef<number | null>(null);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );

  const humanPlayersCount = useMemo(
    () => state.players.filter((p) => !p.isBot).length,
    [state.players]
  );

  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (state.phase !== 'showdown') {
      const curr = getPokerCurrentPlayer(state);
      if (curr && !curr.isBot) return curr.id;
    }
    const firstHuman = state.players.find((p) => !p.isBot);
    return firstHuman?.id ?? myPlayerId;
  }, [mode, myPlayerId, state]);

  const currentPlayer = getPokerCurrentPlayer(state);
  const myPlayer = getPokerPlayer(state, actingPlayerId) ?? state.players[0];
  const mySeatIdx = state.players.findIndex((p) => p.id === myPlayer.id);

  const opponents = useMemo(
    () =>
      state.players
        .map((p, idx) => ({ player: p, seatIdx: idx }))
        .filter((entry) => entry.player.id !== myPlayer.id),
    [state.players, myPlayer.id]
  );

  const isMyTurn =
    state.phase !== 'showdown' &&
    currentPlayer.id === myPlayer.id &&
    !myPlayer.folded &&
    !myPlayer.allIn;

  const toCall = getPokerCallAmount(state, myPlayer.id);
  const canRaiseMore = state.raisesThisStreet < state.settings.maxRaisesPerStreet;

  const needsLocalPrivacy =
    mode === 'local' && humanPlayersCount >= 2 && state.phase !== 'showdown';
  const showMyCardsFaceUp = !needsLocalPrivacy || localCardsRevealed;

  useEffect(() => {
    if (needsLocalPrivacy) {
      setLocalCardsRevealed(false);
    }
  }, [actingPlayerId, state.handNumber, needsLocalPrivacy]);

  // Live best-hand strength pill (Pre-Flop pair/high hint, Flop/Turn/River exact Hold'em 5-card rank!)
  const liveHandHint = useMemo(() => {
    if (myPlayer.cards.length < 2) return null;
    try {
      if (state.communityCards.length >= 3) {
        const best = evaluateHoldemBestFive([...myPlayer.cards, ...state.communityCards]);
        return {
          badge: best.shortBadge,
          label: best.label,
          categoryRank: best.categoryRank,
          isFullFive: true,
          bestIds: new Set(best.bestFiveCardIds),
        };
      }
      const pre = evaluatePreFlopHoleCards(myPlayer.cards);
      return {
        badge: pre.shortBadge,
        label: pre.shortBadge,
        categoryRank: pre.strength >= 0.78 ? 3 : pre.strength >= 0.55 ? 1 : 0,
        isFullFive: false,
        bestIds: new Set<string>(),
      };
    } catch {
      return null;
    }
  }, [myPlayer.cards, state.communityCards]);

  // Auto-clear Smart Hint on turn/hand/phase change & unmount
  useEffect(() => {
    setHintToast(null);
    setHintAction(null);
  }, [state.turnCount, state.handNumber, state.phase]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (rematchTimerRef.current !== null) window.clearTimeout(rematchTimerRef.current);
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

  // On-demand Smart Advice — runs getNextPokerBotAction STRICTLY on button click (0 render-time AI!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurn || state.phase === 'showdown') return;
    const simulatedState: PokerState = {
      ...state,
      players: state.players.map((p) => (p.id === myPlayer.id ? { ...p, isBot: true } : p)),
    };
    const suggested = getNextPokerBotAction(simulatedState);
    let msg = '💡 Gợi ý: Xem xét kỹ bài chung và Pot trước khi cược!';
    if (suggested?.type === 'CHECK') {
      msg = '💡 Gợi ý: Xem bài (Check) — Miễn phí qua vòng!';
    } else if (suggested?.type === 'CALL') {
      msg = `💡 Gợi ý: Theo (Call ${Math.min(myPlayer.chips, toCall)} xu)!`;
    } else if (suggested?.type === 'RAISE') {
      msg = `💡 Gợi ý: Tố thêm (Raise +${suggested.amount} xu)!`;
    } else if (suggested?.type === 'ALL_IN') {
      msg = '💡 Gợi ý: Tất tay (All-In) — Tay bài cực mạnh!';
    } else if (suggested?.type === 'FOLD') {
      msg = '💡 Gợi ý: Bỏ bài (Fold) — Bảo toàn xu cho ván sau!';
    }
    setHintToast(msg);
    setHintAction(suggested?.type ?? null);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      setHintAction(null);
      hintTimerRef.current = null;
    }, 3600);
  }, [isMyTurn, myPlayer.chips, myPlayer.id, state, toCall]);

  // Fullscreen sync
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Sound feedback
  useEffect(() => {
    if (state.handNumber !== prevHandNumberRef.current) {
      prevHandNumberRef.current = state.handNumber;
      soundManager.playCardDeal();
    } else if (state.communityCards.length > prevBoardLenRef.current) {
      soundManager.playCardDeal();
    } else if (state.turnCount > prevTurnCountRef.current) {
      soundManager.playStone();
    }
    prevBoardLenRef.current = state.communityCards.length;
    prevTurnCountRef.current = state.turnCount;
  }, [state.handNumber, state.communityCards.length, state.turnCount]);

  // Showdown celebration & confetti
  useEffect(() => {
    if (state.phase !== 'showdown') return;
    const key = `${state.handNumber}_${state.winnerIds.join(',')}_${state.pot}`;
    if (celebratedShowdownRef.current === key) return;
    celebratedShowdownRef.current = key;

    if (state.winnerIds.includes(myPlayer.id)) {
      soundManager.playWin();
      try {
        confetti({
          particleCount: 85,
          spread: 75,
          origin: { y: 0.6 },
          colors: ['#FBBF24', '#34D399', '#10B981', '#FDE047', '#FF6B8B'],
        });
      } catch {
        // ignore in canvas-less environments
      }
    } else {
      soundManager.playCard();
    }
  }, [state.phase, state.handNumber, state.winnerIds, state.pot, myPlayer.id]);

  // Unread chat count
  useEffect(() => {
    if (snapshot.chat.length > prevChatLenRef.current && !showChatDrawer) {
      setUnreadChat((n) => n + (snapshot.chat.length - prevChatLenRef.current));
    }
    prevChatLenRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChatDrawer]);

  useEffect(() => {
    if (showChatDrawer) {
      setUnreadChat(0);
      if (chatTab === 'chat') {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [showChatDrawer, chatTab, snapshot.chat.length]);

  // Floating emoji reactions
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({ ...r, leftPct: 14 + Math.floor(Math.random() * 72) });
      }
    }
    if (fresh.length === 0) return;
    soundManager.playReaction();
    setFloatingReactions((prev) => [...prev, ...fresh]);

    const timer = setTimeout(() => {
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    return () => clearTimeout(timer);
  }, [snapshot.recentReactions]);

  const dispatchAction = async (action: PokerAction) => {
    if (action.type === 'FOLD') {
      soundManager.playAlert();
    } else if (action.type === 'ALL_IN') {
      soundManager.playBigHit();
    } else if (action.type === 'NEXT_HAND' || action.type === 'REMATCH') {
      soundManager.playCardDeal();
    }

    const res = await onAction(action);
    if (!res.ok && res.error) {
      setToastError(res.error);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setToastError(null);
        toastTimerRef.current = null;
      }, 2800);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore unsupported browsers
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
    }, 2000);
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    void onSendChat(chatText);
    setChatText('');
  };

  const handleRematchClick = () => {
    if (confirmRematch) {
      setConfirmRematch(false);
      if (rematchTimerRef.current !== null) {
        window.clearTimeout(rematchTimerRef.current);
        rematchTimerRef.current = null;
      }
      void dispatchAction({ type: 'REMATCH', playerId: myPlayer.id });
    } else {
      setConfirmRematch(true);
      if (rematchTimerRef.current !== null) window.clearTimeout(rematchTimerRef.current);
      rematchTimerRef.current = window.setTimeout(() => {
        setConfirmRematch(false);
        rematchTimerRef.current = null;
      }, 3500);
    }
  };

  const isMySeatWinner = state.phase === 'showdown' && state.winnerIds.includes(myPlayer.id);
  const myPayout = state.payouts[myPlayer.id] ?? 0;

  // Highlight winning 5 cards on board at showdown
  const winningBestSet = useMemo(() => {
    if (state.phase !== 'showdown' || state.showdownByFold || !state.winnerId) {
      return new Set<string>();
    }
    const evalWin = state.handEvaluations[state.winnerId];
    return new Set(evalWin?.bestFiveCardIds ?? []);
  }, [state.phase, state.showdownByFold, state.winnerId, state.handEvaluations]);

  const renderRoleChips = (seatIdx: number) => (
    <span className="inline-flex items-center gap-0.5 shrink-0">
      {state.dealerIndex === seatIdx && (
        <span
          title="Dealer (Nút D)"
          className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-amber-950 font-black text-[9px] shadow-xs"
        >
          D
        </span>
      )}
      {state.smallBlindIndex === seatIdx && (
        <span className="px-1 py-0.2 rounded bg-sky-500/30 border border-sky-300/40 text-sky-200 font-black text-[8px] leading-tight">
          SB
        </span>
      )}
      {state.bigBlindIndex === seatIdx && (
        <span className="px-1 py-0.2 rounded bg-amber-500/30 border border-amber-300/40 text-amber-200 font-black text-[8px] leading-tight">
          BB
        </span>
      )}
    </span>
  );

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col text-white select-none relative">
      <GameTable3DBackdrop
        preset="casino_emerald"
        celebrate={state.phase === 'showdown'}
      />

      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-9 [@media(min-height:520px)]:h-11 shrink-0 bg-[#082219]/95 border-b border-amber-400/25 px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2 z-30"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer shrink-0"
            title="Rời bàn"
            aria-label="Rời phòng Poker Texas Hold'em"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>

          <span className="font-black text-xs sm:text-sm text-amber-100 whitespace-nowrap shrink-0">
            <span className="min-[740px]:hidden">♠️ Poker</span>
            <span className="hidden min-[740px]:inline">♠️ Texas Hold&apos;em</span>
          </span>
          <span className="text-[10px] font-black px-1.5 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-300/30 text-emerald-200 whitespace-nowrap shrink-0">
            #{snapshot.roomCode}
          </span>
          <span className="text-[10px] font-black px-1.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/35 text-amber-200 whitespace-nowrap shrink-0">
            {STREET_LABELS[state.phase]}
          </span>
          <span className="hidden lg:inline-flex items-center text-[11px] font-bold px-2 py-0.5 rounded-lg bg-white/10 text-emerald-100/85 whitespace-nowrap shrink-0">
            Ván {state.handNumber} · Blinds {state.settings.smallBlind}/{state.settings.bigBlind}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-500/30 text-amber-200 animate-pulse">
              Đang nối lại...
            </span>
          )}

          <GraphicsQualityToggle compact />

          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 p-1.5 lg:px-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-amber-100 font-extrabold text-[11px] transition cursor-pointer"
              title="Copy link mời"
              aria-label="Sao chép link mời phòng Poker"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">{copiedInvite ? 'Đã copy!' : 'Mời'}</span>
            </button>
          )}

          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
              title="Về phòng chờ"
              aria-label="Quay về phòng chờ"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowChatDrawer((v) => !v)}
            className="relative inline-flex items-center gap-1 p-1.5 lg:px-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/35 text-amber-100 font-extrabold text-[11px] transition cursor-pointer"
            title="Mở Chat & Nhật ký"
            aria-label="Mở khung chat và nhật ký Poker"
            aria-expanded={showChatDrawer}
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Chat</span>
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                {unreadChat > 9 ? '9+' : unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
            aria-pressed={isFullscreen}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
            title="Luật chơi Texas Hold'em"
            aria-label="Mở luật chơi Poker Texas Hold'em"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh trò chơi' : 'Bật âm thanh trò chơi'}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Dark-Emerald & Gold Hold'em Felt Table */}
      <main className="relative z-10 flex-1 min-h-0 p-1.5 [@media(min-height:520px)]:p-3 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 rounded-2xl [@media(min-height:520px)]:rounded-[36px] border-[3px] [@media(min-height:520px)]:border-[5px] border-amber-400/50 bg-[radial-gradient(ellipse_at_center,rgba(20,90,65,0.38)_0%,rgba(11,60,43,0.48)_58%,rgba(6,34,24,0.68)_100%)] shadow-[inset_0_0_50px_rgba(0,0,0,0.45),0_12px_36px_rgba(0,0,0,0.45)] px-2 py-1.5 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-3 flex flex-col justify-between gap-1 [@media(min-height:520px)]:gap-2.5 relative overflow-hidden">
          <div className="pointer-events-none absolute inset-2 [@media(min-height:520px)]:inset-3 rounded-xl [@media(min-height:520px)]:rounded-[28px] border border-amber-300/15" />

          {/* TOP ROW: Opponent Seats */}
          <section
            data-ui-slot="opponent"
            data-ui-label="Khu Đối Thủ"
            className="shrink-0 flex items-stretch justify-center gap-1.5 sm:gap-2.5 z-10"
          >
            {opponents.map(({ player: opp, seatIdx }) => {
              const isOppTurn = state.phase !== 'showdown' && currentPlayer.id === opp.id;
              const isOppWinner = state.phase === 'showdown' && state.winnerIds.includes(opp.id);
              const showOppCards =
                state.phase === 'showdown' && !state.showdownByFold && !opp.folded;
              const oppEval = showOppCards ? state.handEvaluations[opp.id] : undefined;
              const oppPayout = state.payouts[opp.id] ?? 0;

              return (
                <div
                  key={opp.id}
                  className={`flex-1 max-w-[260px] rounded-xl [@media(min-height:520px)]:rounded-2xl px-2 py-1 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-2 border transition-all flex items-center justify-between gap-1.5 ${
                    isOppWinner
                      ? 'bg-amber-400/20 border-amber-300 ring-2 ring-amber-300/80 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                      : isOppTurn
                        ? 'bg-emerald-400/20 border-amber-300/80 ring-2 ring-amber-400/70'
                        : opp.folded
                          ? 'bg-black/35 border-white/10 opacity-55'
                          : 'bg-black/30 border-white/15'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="text-xs sm:text-sm leading-none shrink-0">
                        {getAvatarById(opp.avatarId).emoji}
                      </span>
                      <span className="text-[11px] sm:text-xs font-black text-amber-50 truncate">
                        {opp.name}
                      </span>
                      {renderRoleChips(seatIdx)}
                      {isOppWinner && <span className="text-xs shrink-0">👑</span>}
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-xs font-extrabold text-amber-300">
                        <Coins className="w-3 h-3 shrink-0" />
                        {opp.chips.toLocaleString('vi-VN')}
                      </span>
                      {opp.streetBet > 0 && state.phase !== 'showdown' && (
                        <span className="text-[9px] font-black px-1 py-0.2 rounded bg-amber-400/20 text-amber-200">
                          Cược {opp.streetBet}
                        </span>
                      )}
                      {opp.lastActionLabel && (
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.2 rounded-md ${
                            opp.folded
                              ? 'bg-slate-700/80 text-slate-300'
                              : opp.allIn
                                ? 'bg-orange-500 text-white'
                                : 'bg-white/15 text-emerald-100'
                          }`}
                        >
                          {opp.lastActionLabel}
                        </span>
                      )}
                    </div>

                    {oppEval && (
                      <div className="mt-0.5">
                        <span className="inline-block text-[9px] [@media(min-height:520px)]:text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-400/25 border border-amber-300/40 text-amber-100">
                          {oppEval.shortBadge}
                          {oppPayout > 0 ? ` (+${oppPayout})` : ''}
                        </span>
                      </div>
                    )}
                    {!oppEval && isOppWinner && oppPayout > 0 && (
                      <div className="text-[10px] font-black text-amber-300">
                        +{oppPayout.toLocaleString('vi-VN')} xu
                      </div>
                    )}
                  </div>

                  {/* Opponent 2 Hole Cards */}
                  <div className="flex items-center -space-x-1.5 shrink-0">
                    {(opp.cards.length === 2 ? opp.cards : ['', '']).map((cid, idx) => (
                      <PokerCard
                        key={`${state.handNumber}_${opp.id}_${idx}_${showOppCards ? 'show' : 'hide'}`}
                        cardId={showOppCards ? cid : undefined}
                        faceDown={!showOppCards}
                        variant="opponent"
                        highlight={isOppWinner && showOppCards && winningBestSet.has(cid)}
                        tiltClass={idx === 0 ? '-rotate-6' : 'rotate-6'}
                        animClass="anim-card-from-top"
                        animDelayMs={idx * 70}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </section>

          {/* CENTER FELT: Pot Pill + 5 Community Cards + Showdown Ribbon */}
          <section
            data-ui-slot="board"
            data-ui-label="Sân Bài Giữa"
            className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 [@media(min-height:520px)]:gap-3 z-10"
          >
            {/* Glowing Pot & Street Pill */}
            <div className="bg-black/65 border border-amber-400/70 inline-flex items-center gap-2 sm:gap-3 px-3 py-0.5 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-1.5 rounded-full shadow-[0_0_24px_rgba(251,191,36,0.3)]">
              <div className="flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 [@media(min-height:520px)]:w-4 [@media(min-height:520px)]:h-4 text-amber-300 shrink-0" />
                <span className="text-[10px] [@media(min-height:520px)]:text-xs font-extrabold uppercase tracking-wider text-amber-200/90">
                  Pot
                </span>
                <span
                  key={`pot-${state.pot}`}
                  className="inline-block text-sm [@media(min-height:520px)]:text-xl font-black text-amber-300 leading-none anim-tile-pop"
                >
                  {state.pot.toLocaleString('vi-VN')}
                </span>
                <span className="text-[10px] font-bold text-amber-200/80">xu</span>
              </div>
              <span className="h-3.5 w-px bg-amber-300/30" />
              <div className="text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-emerald-100/90">
                Cược vòng: <span className="text-white">{state.currentBet}</span>
              </div>
            </div>

            {/* 5 Community Card Slots */}
            <div className="flex items-center justify-center gap-1.5 [@media(min-height:520px)]:gap-2.5">
              {Array.from({ length: 5 }, (_, idx) => {
                const cid = state.communityCards[idx];
                if (!cid) {
                  return (
                    <div
                      key={`empty_${idx}`}
                      className="w-10 h-14 [@media(min-height:520px)]:w-14 [@media(min-height:520px)]:h-20 lg:w-16 lg:h-24 rounded-lg [@media(min-height:520px)]:rounded-xl border border-dashed border-amber-300/30 bg-black/20 flex items-center justify-center text-[9px] font-extrabold text-amber-200/30"
                    >
                      {idx < 3 ? 'FLOP' : idx === 3 ? 'TURN' : 'RIVER'}
                    </div>
                  );
                }
                return (
                  <PokerCard
                    key={`${state.handNumber}_board_${cid}`}
                    cardId={cid}
                    variant="board"
                    highlight={
                      winningBestSet.has(cid) ||
                      (state.phase !== 'showdown' &&
                        showMyCardsFaceUp &&
                        Boolean(liveHandHint?.isFullFive && liveHandHint.bestIds.has(cid)))
                    }
                    animClass="anim-card-from-top"
                    animDelayMs={idx < 3 ? idx * 80 : 0}
                  />
                );
              })}
            </div>

            {/* Showdown Result Strip */}
            {state.phase === 'showdown' && (
              <div className="bg-black/80 border border-amber-300/65 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl px-2.5 py-1 [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-2 shadow-xl animate-pop-in max-w-[96%]">
                <div className="flex items-center gap-1 text-[11px] [@media(min-height:520px)]:text-sm font-black text-amber-200">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate max-w-[340px] sm:max-w-[460px]">{state.winReason}</span>
                </div>
                <button
                  type="button"
                  aria-label="Chia ván Poker tiếp theo"
                  onClick={() =>
                    void dispatchAction({ type: 'NEXT_HAND', playerId: myPlayer.id })
                  }
                  className="arcade-btn-3d px-2.5 [@media(min-height:520px)]:px-4 py-1 [@media(min-height:520px)]:py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-[11px] [@media(min-height:520px)]:text-xs cursor-pointer whitespace-nowrap"
                >
                  🃏 Chia Ván Tiếp Theo
                </button>
                <button
                  type="button"
                  aria-label="Chơi lại Poker và đặt lại xu ban đầu"
                  onClick={handleRematchClick}
                  className="px-2 py-1 [@media(min-height:520px)]:py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-emerald-100 font-extrabold text-[10px] [@media(min-height:520px)]:text-xs flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                  title="Đặt lại xu và tỉ số"
                >
                  <RotateCcw className="w-3 h-3" />
                  {confirmRematch ? 'Chắc?' : 'Reset'}
                </button>
              </div>
            )}

            {/* Local Hot-Seat Multi-Human Privacy Toggle */}
            {needsLocalPrivacy && (
              <button
                type="button"
                onClick={() => setLocalCardsRevealed((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 border border-amber-200/40 text-amber-100 text-[10px] sm:text-xs font-extrabold cursor-pointer transition"
              >
                {localCardsRevealed ? (
                  <>
                    <EyeOff className="w-3 h-3" /> Ẩn bài của {myPlayer.name}
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3" /> Chạm xem bài của {myPlayer.name}
                  </>
                )}
              </button>
            )}
          </section>

          {/* BOTTOM ROW: Your 2 Hole Cards + Live Best-Hand Hint + Single-Row Betting Controls */}
          <section className="shrink-0 flex flex-row items-end justify-between gap-2 sm:gap-3 z-10">
            {/* Left: Your 2 Hole Cards + Live Hand Badge + Seat Info */}
            <div
              data-ui-slot="hand"
              data-ui-label="Bài Trên Tay"
              className="flex items-end gap-2 sm:gap-3 min-w-0"
            >
              <div className="flex items-center -space-x-2 shrink-0 pb-0.5">
                {myPlayer.cards.map((cid, idx) => (
                  <PokerCard
                    key={`${state.handNumber}_${myPlayer.id}_${cid}_${idx}`}
                    cardId={showMyCardsFaceUp ? cid : undefined}
                    faceDown={!showMyCardsFaceUp}
                    variant="hole"
                    tiltClass={idx === 0 ? '-rotate-4' : 'rotate-4'}
                    highlight={
                      isMySeatWinner ||
                      (showMyCardsFaceUp &&
                        (winningBestSet.has(cid) ||
                          Boolean(liveHandHint?.isFullFive && liveHandHint.bestIds.has(cid))))
                    }
                    animClass="anim-card-from-bottom"
                    animDelayMs={idx * 75}
                  />
                ))}
              </div>

              <div className="flex flex-col gap-1 min-w-0 pb-0.5">
                {showMyCardsFaceUp && liveHandHint && (
                  <div
                    title={liveHandHint.label}
                    className={`inline-flex items-center gap-1 self-start px-2 [@media(min-height:520px)]:px-2.5 py-0.5 rounded-full border text-[10px] [@media(min-height:520px)]:text-xs font-black whitespace-nowrap shadow-sm ${
                      liveHandHint.categoryRank >= 5
                        ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white border-amber-200'
                        : liveHandHint.categoryRank >= 2
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-200'
                          : 'bg-slate-950/75 text-amber-100 border-amber-300/45'
                    }`}
                  >
                    <span className="hidden sm:inline text-[9px] uppercase tracking-wider opacity-85">
                      {liveHandHint.isFullFive ? '5 lá:' : 'Tay:'}
                    </span>
                    <span>{liveHandHint.badge}</span>
                  </div>
                )}

                <div
                  className={`rounded-xl px-2 py-1 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1.5 border ${
                    isMySeatWinner
                      ? 'bg-amber-400/25 border-amber-300'
                      : isMyTurn
                        ? 'bg-emerald-500/30 border-amber-300/80 ring-2 ring-amber-400/60'
                        : 'bg-black/35 border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span className="text-xs sm:text-sm leading-none">
                      {getAvatarById(myPlayer.avatarId).emoji}
                    </span>
                    <span className="text-[11px] sm:text-xs font-black text-white truncate max-w-[95px] sm:max-w-[140px]">
                      {myPlayer.name}
                    </span>
                    {renderRoleChips(mySeatIdx)}
                    {isMySeatWinner && myPayout > 0 && (
                      <span className="text-[10px] font-black text-amber-300">
                        +{myPayout.toLocaleString('vi-VN')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold text-amber-200 mt-0.5">
                    <span className="inline-flex items-center gap-0.5">
                      <Coins className="w-3 h-3 text-amber-300 shrink-0" />
                      {myPlayer.chips.toLocaleString('vi-VN')} xu
                    </span>
                    <span className="text-emerald-200/75">· Thắng: {myPlayer.handsWon}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Thumb-Friendly Betting Controls & Compact Quick Reactions */}
            <div
              data-ui-slot="controls"
              data-ui-label="Thanh Thao Tác"
              className="flex flex-col items-end gap-1 shrink-0 max-w-[66%] min-[740px]:max-w-[60%]"
            >
              {isMyTurn ? (
                <>
                  {/* Primary Actions + Quick Raises + On-Demand Smart Hint */}
                  <div className="flex items-center gap-1 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={handleSmartHint}
                      title="Gợi ý quyết định Poker thông minh"
                      aria-label="Gợi ý quyết định Poker thông minh"
                      className="px-1.5 min-[740px]:px-2.5 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-amber-300 hover:bg-amber-200 border border-amber-100 text-slate-950 font-black text-[10.5px] min-[740px]:text-[11px] [@media(min-height:520px)]:text-xs shadow-sm inline-flex items-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                      <span>Gợi ý</span>
                    </button>

                    <button
                      type="button"
                      aria-label="Bỏ bài (Úp bài)"
                      onClick={() =>
                        void dispatchAction({ type: 'FOLD', playerId: myPlayer.id })
                      }
                      className={`px-1.5 min-[740px]:px-3 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-500/60 text-slate-100 font-black text-[10.5px] min-[740px]:text-[11px] [@media(min-height:520px)]:text-xs shadow-sm cursor-pointer transition active:scale-95 whitespace-nowrap ${
                        hintAction === 'FOLD' ? 'ring-2 ring-amber-300 animate-pulse' : ''
                      }`}
                    >
                      🙈 Úp bài
                    </button>

                    <button
                      type="button"
                      aria-label={
                        toCall === 0
                          ? 'Xem bài (Check)'
                          : `Theo cược ${Math.min(myPlayer.chips, toCall)} xu`
                      }
                      onClick={() =>
                        void dispatchAction(
                          toCall === 0
                            ? { type: 'CHECK', playerId: myPlayer.id }
                            : { type: 'CALL', playerId: myPlayer.id }
                        )
                      }
                      className={`px-2 min-[740px]:px-4 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-white font-black text-[10.5px] min-[740px]:text-[11px] [@media(min-height:520px)]:text-xs shadow-md inline-flex items-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap ${
                        hintAction === 'CHECK' || hintAction === 'CALL'
                          ? 'ring-2 ring-amber-300 animate-pulse'
                          : ''
                      }`}
                    >
                      {toCall === 0 ? (
                        <span>👀 Xem</span>
                      ) : (
                        <>
                          <Coins className="w-3.5 h-3.5 shrink-0" />
                          <span>Theo {Math.min(myPlayer.chips, toCall)}</span>
                        </>
                      )}
                    </button>

                    {[20, 50, 100].map((amt) => {
                      const canAfford = canRaiseMore && myPlayer.chips >= toCall + amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          disabled={!canAfford}
                          aria-label={`Tố thêm ${amt} xu`}
                          onClick={() =>
                            void dispatchAction({
                              type: 'RAISE',
                              playerId: myPlayer.id,
                              amount: amt,
                            })
                          }
                          className={`px-2 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl border font-black text-[10px] [@media(min-height:520px)]:text-xs transition whitespace-nowrap ${
                            canAfford
                              ? `bg-amber-400/20 hover:bg-amber-400/35 border-amber-300/70 text-amber-100 cursor-pointer active:scale-95 ${
                                  hintAction === 'RAISE' ? 'ring-2 ring-amber-300' : ''
                                }`
                              : 'bg-black/25 border-white/10 text-white/30 cursor-not-allowed'
                          }`}
                        >
                          Tố +{amt}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={myPlayer.chips <= 0}
                      aria-label="Tất tay toàn bộ số xu (All-In)"
                      onClick={() =>
                        void dispatchAction({ type: 'ALL_IN', playerId: myPlayer.id })
                      }
                      className={`px-2.5 sm:px-3.5 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 hover:brightness-110 disabled:opacity-40 text-white font-black text-[11px] [@media(min-height:520px)]:text-xs shadow-md inline-flex items-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap ${
                        hintAction === 'ALL_IN' ? 'ring-2 ring-amber-200 animate-pulse' : ''
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      Tất tay
                    </button>
                  </div>
                </>
              ) : state.phase !== 'showdown' ? (
                <div className="px-2.5 py-1 rounded-xl bg-black/35 border border-white/15 text-[10px] sm:text-xs font-extrabold text-amber-100/90">
                  {myPlayer.folded
                    ? '🙈 Bạn đã Úp bài — chờ kết thúc ván...'
                    : myPlayer.allIn
                      ? '🔥 Bạn đã Tất tay — hồi hộp chờ lật bài!'
                      : `⏳ Đang chờ ${currentPlayer.name} quyết định...`}
                </div>
              ) : null}

              {/* Quick Emoji Reaction Bar */}
              <div className="flex items-center gap-0.5 bg-black/30 border border-white/10 rounded-full px-2 py-0.5">
                {QUICK_REACTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => void onSendReaction(em)}
                    title={`Thả ${em}`}
                    className="text-xs sm:text-sm hover:scale-125 active:scale-90 transition p-0.5 cursor-pointer leading-none"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Floating Emoji Reactions Overlay */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%`, bottom: '18%' }}
                className="absolute animate-float-reaction flex flex-col items-center"
              >
                <span className="text-3xl sm:text-4xl drop-shadow-lg">{r.emoji}</span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-black/65 text-amber-200 border border-amber-300/40 mt-0.5">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* Smart Hint Toast (pointer-events-none, zero backdrop-filter!) */}
          {hintToast && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 text-[11px] sm:text-xs font-black shadow-xl anim-tile-pop max-w-[92vw] truncate">
              {hintToast}
            </div>
          )}

          {/* Toast Error */}
          {toastError && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 bg-rose-600 text-white text-xs font-extrabold px-3.5 py-1.5 rounded-xl shadow-xl border border-rose-300/60 animate-pop-in">
              {toastError}
            </div>
          )}
        </div>
      </main>

      {/* Slide-Over Chat & Log Drawer */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-40 bg-black/60 flex justify-end"
          onClick={() => setShowChatDrawer(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Khung chat và nhật ký Poker"
            className="w-[280px] sm:w-[330px] h-full bg-[#082219] border-l border-amber-300/25 shadow-2xl flex flex-col text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-11 px-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <span className="font-black text-sm text-amber-100">💬 Chat & Nhật Ký Poker</span>
              <button
                type="button"
                aria-label="Đóng khung chat Poker"
                onClick={() => setShowChatDrawer(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-2.5 py-1.5 bg-white/5 border-b border-white/10 flex items-center justify-between shrink-0">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  className="text-base hover:scale-125 active:scale-90 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 border-b border-white/10 text-xs font-extrabold shrink-0">
              <button
                type="button"
                onClick={() => setChatTab('chat')}
                className={`py-2 flex items-center justify-center gap-1.5 cursor-pointer ${
                  chatTab === 'chat'
                    ? 'text-amber-300 border-b-2 border-amber-400 bg-white/5'
                    : 'text-emerald-200/60 hover:text-emerald-100'
                }`}
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                Chat Cặp Đôi
              </button>
              <button
                type="button"
                onClick={() => setChatTab('logs')}
                className={`py-2 flex items-center justify-center gap-1.5 cursor-pointer ${
                  chatTab === 'logs'
                    ? 'text-amber-300 border-b-2 border-amber-400 bg-white/5'
                    : 'text-emerald-200/60 hover:text-emerald-100'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Nhật ký ({state.logs.length})
              </button>
            </div>

            {chatTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                  {snapshot.chat.length === 0 ? (
                    <div className="text-center text-xs text-emerald-200/50 py-8">
                      Bluff nhẹ hay gáy lớn cứ nhắn ở đây nhé ♠️✨
                    </div>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className={
                          msg.system
                            ? 'text-center text-[10px] font-bold text-amber-200/80 bg-white/5 py-1 px-2 rounded-lg'
                            : `flex flex-col ${
                                msg.senderId === myPlayerId ? 'items-end' : 'items-start'
                              }`
                        }
                      >
                        {msg.system ? (
                          msg.text
                        ) : (
                          <div
                            className={`max-w-[88%] rounded-2xl px-3 py-1.5 text-xs font-semibold ${
                              msg.senderId === myPlayerId
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-br-sm'
                                : 'bg-white/10 text-amber-50 border border-white/10 rounded-bl-sm'
                            }`}
                          >
                            <div className="text-[10px] font-extrabold opacity-80">
                              {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                            </div>
                            {msg.text}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleSendChatSubmit}
                  className="p-2.5 border-t border-white/10 flex gap-1.5 shrink-0"
                >
                  <input
                    type="text"
                    aria-label="Nhập tin nhắn trò chuyện"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn tin..."
                    maxLength={200}
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white placeholder:text-emerald-200/45 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-[11px] font-semibold text-emerald-100/85 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-xl leading-snug"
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

      {/* Rules Modal — 10 Hand Rankings Cheat Sheet */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật chơi Poker Texas Hold'em"
            className="bg-[#08251B] text-white rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-5 shadow-2xl border-2 border-amber-400/45 animate-pop-in space-y-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-black text-amber-200">
                ♠️ Luật Poker Texas Hold&apos;em
              </h2>
              <button
                type="button"
                aria-label="Đóng luật chơi Poker"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-emerald-100 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs font-semibold text-emerald-100/85">
              Ghép 2 lá bài tẩy trên tay với 5 lá bài chung (Flop → Turn → River) tạo ra bộ 5 lá mạnh
              nhất. Thứ tự từ mạnh tới yếu:
            </p>

            <div className="grid grid-cols-2 gap-1 text-[11px] font-bold">
              <div className="px-2 py-1 rounded-lg bg-white/5">1. 👑 Sảnh Chúa (10-A đồng chất)</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">2. 🔥 Thùng Phá Sảnh</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">3. ⚡ Tứ Quý</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">4. 💎 Cù Lũ (3 + 2)</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">5. 🌊 Thùng (5 đồng chất)</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">6. ✨ Sảnh (5 liên tiếp)</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">7. 🔥 Sám Cô (3 lá giống)</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">8. ✨ Hai Đôi</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">9. ✨ Một Đôi</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">10. 🃏 Mậu Thầu (Lá cao)</div>
            </div>

            <p className="text-[11px] text-amber-200/80">
              💖 Nếu hết xu khi chia ván mới, hệ thống tự động tiếp sức 1,000 xu để cả hai chơi vui
              liên tục!
            </p>

            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="w-full py-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-xs sm:text-sm cursor-pointer"
            >
              Vào bàn tố ngay!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
