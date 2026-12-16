import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  evaluateLiengHand,
  getAvatarById,
  getLiengCallAmount,
  getLiengCurrentPlayer,
  getLiengPlayer,
  getNextLiengBotAction,
  parseLiengCard,
  type LiengAction,
  type LiengHandEvaluation,
  type LiengState,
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
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface LiengGameProps {
  snapshot: RoomSnapshot;
  state: LiengState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: LiengAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface PlayingCardProps {
  cardId?: string;
  faceDown?: boolean;
  size?: 'sm' | 'lg';
  tiltClass?: string;
  highlight?: boolean;
  animClass?: string;
  animDelayMs?: number;
}

function PlayingCard({
  cardId,
  faceDown = false,
  size = 'lg',
  tiltClass = '',
  highlight = false,
  animClass = 'animate-pop-in',
  animDelayMs = 0,
}: PlayingCardProps) {
  const dims =
    size === 'sm'
      ? 'w-7 h-10 sm:w-9 sm:h-13 rounded-md sm:rounded-lg'
      : 'w-12 h-[68px] sm:w-[68px] sm:h-24 lg:w-20 lg:h-28 rounded-xl sm:rounded-2xl';
  const delayStyle = animDelayMs > 0 ? { animationDelay: `${animDelayMs}ms` } : undefined;

  if (faceDown || !cardId) {
    return (
      <div
        style={delayStyle}
        className={`${dims} ${tiltClass} ${animClass} shrink-0 bg-gradient-to-br from-[#9F1239] via-[#BE185D] to-[#881337] border border-amber-300/70 shadow-md flex items-center justify-center relative overflow-hidden`}
      >
        <div className="inset-[3px] absolute rounded-[inherit] border border-amber-200/35 flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.22),transparent_70%)]">
          <span className={size === 'sm' ? 'text-[10px]' : 'text-lg sm:text-2xl'}>💝</span>
        </div>
      </div>
    );
  }

  const card = parseLiengCard(cardId);
  const textColor = card.isRed ? 'text-rose-600' : 'text-slate-900';

  if (size === 'sm') {
    return (
      <div
        style={delayStyle}
        className={`${dims} ${tiltClass} ${animClass} shrink-0 bg-gradient-to-b from-white to-[#FFF8F3] border ${
          highlight ? 'border-amber-400 ring-2 ring-amber-300/80' : 'border-slate-200'
        } shadow-md flex flex-col items-center justify-between py-0.5 px-0.5 font-black ${textColor}`}
      >
        <span className="text-[9px] sm:text-[11px] leading-none self-start">{card.rank}</span>
        <span className="text-xs sm:text-sm leading-none">{card.suitSymbol}</span>
      </div>
    );
  }

  return (
    <div
      style={delayStyle}
      className={`${dims} ${tiltClass} ${animClass} shrink-0 bg-gradient-to-b from-white via-[#FFFCFA] to-[#FFF2EA] border-2 ${
        highlight
          ? 'border-amber-400 ring-2 ring-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.55)]'
          : 'border-rose-100 shadow-[0_8px_20px_rgba(0,0,0,0.42)]'
      } flex flex-col justify-between p-1 sm:p-1.5 font-black ${textColor} transition-transform hover:-translate-y-1`}
    >
      <div className="flex flex-col items-start leading-none">
        <span className="text-xs sm:text-base lg:text-lg tracking-tighter">{card.rank}</span>
        <span className="text-[10px] sm:text-xs">{card.suitSymbol}</span>
      </div>
      <div className="self-center text-xl sm:text-3xl lg:text-4xl leading-none -mt-1">
        {card.suitSymbol}
      </div>
      <div className="flex flex-col items-end leading-none rotate-180">
        <span className="text-[10px] sm:text-xs">{card.rank}</span>
      </div>
    </div>
  );
}

function formatLiengStrengthBadge(evalHand: LiengHandEvaluation): string {
  if (evalHand.category === 'sap') {
    const rank = evalHand.label.replace(/^Sáp\s*/i, '').trim();
    return rank ? `👑 Sáp ${rank}` : '👑 Sáp';
  }
  if (evalHand.category === 'lieng') {
    return `🔥 ${evalHand.label}`;
  }
  if (evalHand.category === 'anh') {
    return '✨ Ảnh';
  }
  return evalHand.points === 0 ? '😅 0 Điểm' : `✨ ${evalHand.points} Điểm`;
}

function getHandBadgeClasses(evalHand: LiengHandEvaluation): string {
  if (evalHand.category === 'sap') {
    return 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white border-amber-200 shadow-[0_0_16px_rgba(251,146,60,0.65)]';
  }
  if (evalHand.category === 'lieng') {
    return 'bg-gradient-to-r from-fuchsia-500 via-pink-500 to-amber-400 text-white border-pink-200 shadow-[0_0_16px_rgba(236,72,153,0.6)]';
  }
  if (evalHand.category === 'anh') {
    return 'bg-gradient-to-r from-amber-300 to-yellow-500 text-amber-950 border-amber-100 shadow-[0_0_14px_rgba(250,204,21,0.55)]';
  }
  if (evalHand.points >= 8) {
    return 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-200';
  }
  if (evalHand.points >= 5) {
    return 'bg-white/15 text-amber-100 border-amber-200/40';
  }
  return 'bg-black/35 text-rose-200/90 border-white/15';
}

const CARD_TILTS = ['-rotate-3', 'rotate-0 -translate-y-1', 'rotate-3'];
const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '😂', '😱', '🔥', '💸', '🎉'];

export function LiengGame({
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
}: LiengGameProps) {
  const isHost = snapshot.hostId === myPlayerId;

  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatTab, setChatTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [hintAction, setHintAction] = useState<LiengAction['type'] | null>(null);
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
  const prevHandNumberRef = useRef<number>(state.handNumber);
  const celebratedShowdownRef = useRef<string>('');
  const hintTimerRef = useRef<number | null>(null);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );

  // In local hot-seat mode, automatically follow the active human player
  const humanPlayersCount = useMemo(
    () => state.players.filter((p) => !p.isBot).length,
    [state.players]
  );

  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (state.phase === 'betting') {
      const curr = getLiengCurrentPlayer(state);
      if (curr && !curr.isBot) return curr.id;
    }
    const firstHuman = state.players.find((p) => !p.isBot);
    return firstHuman?.id ?? myPlayerId;
  }, [mode, myPlayerId, state]);

  const currentPlayer = getLiengCurrentPlayer(state);
  const myPlayer = getLiengPlayer(state, actingPlayerId) ?? state.players[0];
  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== myPlayer.id),
    [state.players, myPlayer.id]
  );

  const isMyTurn =
    state.phase === 'betting' &&
    currentPlayer.id === myPlayer.id &&
    !myPlayer.folded &&
    !myPlayer.allIn;

  const toCall = getLiengCallAmount(state, myPlayer.id);
  const canRaiseMore = state.raisesCount < state.settings.maxRaisesPerHand;

  // Privacy guard ONLY when 2+ humans share one screen in local hot-seat mode during betting
  const needsLocalPrivacy =
    mode === 'local' && humanPlayersCount >= 2 && state.phase === 'betting';
  const showMyCardsFaceUp = !needsLocalPrivacy || localCardsRevealed;

  // Hide cards whenever active seat changes in local multi-human hot-seat
  useEffect(() => {
    if (needsLocalPrivacy) {
      setLocalCardsRevealed(false);
    }
  }, [actingPlayerId, state.handNumber, needsLocalPrivacy]);

  const myHandEval = useMemo(() => {
    if (myPlayer.cards.length !== 3) return null;
    try {
      return evaluateLiengHand(myPlayer.cards);
    } catch {
      return null;
    }
  }, [myPlayer.cards]);

  // Clear Smart Hint on turn/hand/phase change & unmount
  useEffect(() => {
    setHintToast(null);
    setHintAction(null);
  }, [state.turnCount, state.handNumber, state.phase]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  // On-demand Smart Advice — runs getNextLiengBotAction STRICTLY on tap (0 render-time AI!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurn || state.phase !== 'betting') return;
    const simulatedState: LiengState = {
      ...state,
      players: state.players.map((p) => (p.id === myPlayer.id ? { ...p, isBot: true } : p)),
    };
    const suggested = getNextLiengBotAction(simulatedState);
    let msg = '💡 Gợi ý: Cân nhắc số điểm và tiền gà trước khi tố!';
    if (suggested?.type === 'CALL') {
      msg =
        toCall === 0
          ? '💡 Gợi ý: Xem bài (Check) — Chưa cần tốn thêm xu!'
          : `💡 Gợi ý: Theo (Call ${Math.min(myPlayer.chips, toCall)} xu)!`;
    } else if (suggested?.type === 'RAISE') {
      msg = `💡 Gợi ý: Tố thêm (Raise +${suggested.amount} xu)!`;
    } else if (suggested?.type === 'ALL_IN') {
      msg = '💡 Gợi ý: Tất tay (All-In) — Bài cực mạnh!';
    } else if (suggested?.type === 'FOLD') {
      msg = '💡 Gợi ý: Úp bài (Fold) — Bảo toàn xu cho ván sau!';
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

  // Sound feedback on new hand deal / betting actions
  useEffect(() => {
    if (state.handNumber !== prevHandNumberRef.current) {
      prevHandNumberRef.current = state.handNumber;
      soundManager.playCard();
    } else if (state.turnCount > prevTurnCountRef.current) {
      soundManager.playCoin();
    }
    prevTurnCountRef.current = state.turnCount;
  }, [state.handNumber, state.turnCount]);

  // Showdown celebration & confetti
  useEffect(() => {
    if (state.phase !== 'showdown') return;
    const key = `${state.handNumber}_${state.winnerIds.join(',')}_${state.pot}`;
    if (celebratedShowdownRef.current === key) return;
    celebratedShowdownRef.current = key;

    const iWon = state.winnerIds.includes(myPlayer.id);
    if (iWon) {
      soundManager.playWin();
      try {
        confetti({
          particleCount: 85,
          spread: 75,
          origin: { y: 0.62 },
          colors: ['#FBBF24', '#F43F5E', '#FB7185', '#FDE047', '#34D399'],
        });
      } catch {
        // ignore in canvas-less environments
      }
    } else {
      soundManager.playCard();
    }
  }, [state.phase, state.handNumber, state.winnerIds, state.pot, myPlayer.id]);

  // Track unread chat when drawer is closed
  useEffect(() => {
    if (snapshot.chat.length > prevChatLenRef.current) {
      if (!showChatDrawer) {
        setUnreadChat((n) => n + (snapshot.chat.length - prevChatLenRef.current));
      }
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
        fresh.push({
          ...r,
          leftPct: 14 + Math.floor(Math.random() * 72),
        });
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

  const dispatchAction = async (action: LiengAction) => {
    if (action.type === 'FOLD') {
      soundManager.playAlert();
    } else if (action.type === 'ALL_IN') {
      soundManager.playBuild();
    } else if (action.type === 'NEXT_HAND' || action.type === 'REMATCH') {
      soundManager.playCard();
    }

    const res = await onAction(action);
    if (!res.ok && res.error) {
      setToastError(res.error);
      setTimeout(() => setToastError(null), 3000);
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
      // ignore clipboard error
    }
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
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
      void dispatchAction({ type: 'REMATCH', playerId: myPlayer.id });
    } else {
      setConfirmRematch(true);
      setTimeout(() => setConfirmRematch(false), 3500);
    }
  };

  const isMySeatWinner = state.phase === 'showdown' && state.winnerIds.includes(myPlayer.id);
  const myPayout = state.payouts[myPlayer.id] ?? 0;

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col text-white select-none relative">
      <GameTable3DBackdrop
        preset="casino_crimson"
        celebrate={state.phase === 'showdown'}
      />

      {/* Compact Velvet Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-9 [@media(min-height:520px)]:h-11 shrink-0 bg-[#260F1E]/95 border-b border-amber-300/25 px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2 z-30"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-rose-200 transition cursor-pointer shrink-0"
            title="Rời bàn"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-xs sm:text-base text-amber-100 truncate">
              🃏 Liêng 3 Lá
            </span>
            <span className="text-[10px] sm:text-xs font-black px-1.5 sm:px-2 py-0.5 rounded-lg bg-rose-500/25 border border-rose-300/30 text-rose-200 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="hidden md:inline-flex items-center text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/30 text-amber-200 shrink-0">
              Ván {state.handNumber} · Gà {state.settings.ante}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {mode === 'local' && state.phase === 'betting' && (
            <span className="hidden md:inline-flex items-center text-[11px] font-extrabold px-2.5 py-1 rounded-xl bg-amber-400/20 text-amber-200 border border-amber-300/30">
              Lượt: {myPlayer.name}
            </span>
          )}

          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-lg bg-amber-500/30 text-amber-200 animate-pulse">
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
              className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-rose-100 transition cursor-pointer"
              title="Về phòng chờ"
            >
              <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}

          {/* Slide-over Chat Toggle */}
          <button
            type="button"
            onClick={() => setShowChatDrawer((v) => !v)}
            className="relative inline-flex items-center gap-1 p-1.5 lg:px-2 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/35 text-rose-100 font-extrabold text-[11px] transition cursor-pointer"
            title="Mở Chat & Nhật ký"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden lg:inline">Chat</span>
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-amber-950 text-[9px] font-black flex items-center justify-center">
                {unreadChat > 9 ? '9+' : unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-rose-100 transition cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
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
            className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-rose-100 transition cursor-pointer"
            title="Luật chơi Liêng"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-rose-100 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Velvet Casino Table */}
      <main className="relative z-10 flex-1 min-h-0 p-1.5 sm:p-3 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 rounded-2xl sm:rounded-[36px] border-[3px] sm:border-[5px] border-amber-500/50 bg-[radial-gradient(ellipse_at_center,rgba(131,24,67,0.38)_0%,rgba(76,14,43,0.48)_58%,rgba(41,8,24,0.68)_100%)] shadow-[inset_0_0_50px_rgba(0,0,0,0.45),0_12px_36px_rgba(0,0,0,0.45)] px-2 py-1.5 sm:px-5 sm:py-3 flex flex-col justify-between gap-1.5 sm:gap-2.5 relative overflow-hidden">
          {/* Subtle decorative inner gold rim */}
          <div className="pointer-events-none absolute inset-2 sm:inset-3 rounded-xl sm:rounded-[28px] border border-amber-300/15" />

          {/* TOP ROW: Opponent Seats */}
          <section
            data-ui-slot="opponent"
            data-ui-label="Khu Đối Thủ"
            className="shrink-0 flex items-stretch justify-center gap-1.5 sm:gap-3 z-10"
          >
            {opponents.map((opp) => {
              const isOppTurn = state.phase === 'betting' && currentPlayer.id === opp.id;
              const isOppWinner = state.phase === 'showdown' && state.winnerIds.includes(opp.id);
              const showOppCards =
                state.phase === 'showdown' && !state.showdownByFold && !opp.folded;
              const oppEval = showOppCards ? state.handEvaluations[opp.id] : undefined;
              const oppAvatar = getAvatarById(opp.avatarId);
              const oppPayout = state.payouts[opp.id] ?? 0;

              return (
                <div
                  key={opp.id}
                  className={`flex-1 max-w-[260px] rounded-2xl px-2 py-1.5 sm:px-3 sm:py-2 border transition-all flex items-center justify-between gap-1.5 sm:gap-2.5 ${
                    isOppWinner
                      ? 'bg-amber-400/20 border-amber-300 ring-2 ring-amber-300/80 shadow-[0_0_20px_rgba(251,191,36,0.35)]'
                      : isOppTurn
                        ? 'bg-rose-500/25 border-amber-300/80 ring-2 ring-amber-400/70'
                        : opp.folded
                          ? 'bg-black/35 border-white/10 opacity-55'
                          : 'bg-black/30 border-white/15'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="text-sm sm:text-base leading-none shrink-0">
                        {oppAvatar.emoji}
                      </span>
                      <span className="text-[11px] sm:text-xs font-black text-amber-50 truncate">
                        {opp.name}
                      </span>
                      {isOppWinner && <span className="text-xs shrink-0">👑</span>}
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-xs font-extrabold text-amber-300">
                        <Coins className="w-3 h-3" />
                        {opp.chips.toLocaleString('vi-VN')}
                      </span>
                      {opp.lastActionLabel && (
                        <span
                          className={`text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-md ${
                            opp.folded
                              ? 'bg-slate-700/80 text-slate-300'
                              : opp.allIn
                                ? 'bg-orange-500 text-white'
                                : 'bg-white/15 text-amber-100'
                          }`}
                        >
                          {opp.lastActionLabel}
                        </span>
                      )}
                    </div>

                    {oppEval && (
                      <div className="mt-1">
                        <span
                          className={`inline-block text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-lg border ${getHandBadgeClasses(
                            oppEval
                          )}`}
                        >
                          {oppEval.shortBadge}
                          {oppPayout > 0 ? ` (+${oppPayout})` : ''}
                        </span>
                      </div>
                    )}
                    {!oppEval && isOppWinner && oppPayout > 0 && (
                      <div className="mt-1 text-[10px] font-black text-amber-300">
                        +{oppPayout.toLocaleString('vi-VN')} xu
                      </div>
                    )}
                  </div>

                  {/* Opponent 3 Cards */}
                  <div className="flex items-center -space-x-2 sm:-space-x-2.5 shrink-0">
                    {(opp.cards.length === 3 ? opp.cards : ['', '', '']).map((cid, idx) => (
                      <PlayingCard
                        key={`${state.handNumber}_${opp.id}_${idx}_${showOppCards ? 'open' : 'hide'}`}
                        cardId={showOppCards ? cid : undefined}
                        faceDown={!showOppCards}
                        size="sm"
                        highlight={isOppWinner}
                        tiltClass={idx === 0 ? '-rotate-6' : idx === 2 ? 'rotate-6' : ''}
                        animClass="anim-card-from-top"
                        animDelayMs={idx * 65}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </section>

          {/* CENTER ROW: Glowing Pot (Gà) + Showdown Banner / Local Peek Toggle */}
          <section
            data-ui-slot="board"
            data-ui-label="Sân Bài Giữa"
            className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 sm:gap-2 z-10"
          >
            {/* Glowing Pot Pill */}
            <div className="bg-black/70 border-2 border-amber-400/75 inline-flex items-center gap-2 sm:gap-3 px-4 py-1 sm:px-6 sm:py-2 rounded-full shadow-[0_0_28px_rgba(251,191,36,0.35)]">
              <div className="flex items-center gap-1.5">
                <Coins className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
                <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-200/90">
                  Gà (Pot)
                </span>
                <span
                  key={`pot-${state.pot}`}
                  className="inline-block text-base sm:text-2xl font-black text-amber-300 leading-none anim-tile-pop"
                >
                  {state.pot.toLocaleString('vi-VN')}
                </span>
                <span className="text-[10px] sm:text-xs font-bold text-amber-200/80">xu</span>
              </div>
              <span className="h-4 w-px bg-amber-300/30" />
              <div className="text-[10px] sm:text-xs font-extrabold text-rose-100/90">
                Cược bàn: <span className="text-white">{state.currentBet}</span>
              </div>
            </div>

            {/* Showdown Result Strip */}
            {state.phase === 'showdown' && (
              <div className="bg-black/80 border border-amber-300/65 flex flex-wrap items-center justify-center gap-2 rounded-2xl px-3 py-1.5 sm:px-4 sm:py-2 shadow-xl animate-pop-in max-w-[96%]">
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-amber-200">
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="truncate">{state.winReason}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void dispatchAction({ type: 'NEXT_HAND', playerId: myPlayer.id })
                    }
                    className="arcade-btn-3d px-3 sm:px-4 py-1 sm:py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-xs sm:text-sm cursor-pointer"
                  >
                    🃏 Chia Ván Tiếp Theo
                  </button>
                  <button
                    type="button"
                    onClick={handleRematchClick}
                    className="px-2.5 py-1 sm:py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-rose-100 font-extrabold text-[11px] sm:text-xs flex items-center gap-1 cursor-pointer transition"
                    title="Đặt lại xu và tỉ số về ban đầu"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {confirmRematch ? 'Chắc chắn?' : 'Reset'}
                  </button>
                </div>
              </div>
            )}

            {/* Local Multi-Human Privacy Toggle */}
            {needsLocalPrivacy && (
              <button
                type="button"
                onClick={() => setLocalCardsRevealed((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-amber-200/40 text-amber-100 text-[11px] sm:text-xs font-extrabold cursor-pointer transition"
              >
                {localCardsRevealed ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Ẩn bài của {myPlayer.name}
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Chạm xem bài của {myPlayer.name}
                  </>
                )}
              </button>
            )}
          </section>

          {/* BOTTOM ROW: Your 3 Large Cards + Hand Strength Badge + Thumb-Friendly Controls */}
          <section className="shrink-0 flex flex-row items-end justify-between gap-2 sm:gap-4 z-10">
            {/* Left: Your Seat + 3 Crisp Playing Cards + Hand Badge */}
            <div
              data-ui-slot="hand"
              data-ui-label="Bài Trên Tay"
              className="flex items-end gap-2 sm:gap-3.5 min-w-0"
            >
              {/* 3 Large Cards */}
              <div className="flex items-center -space-x-2 sm:-space-x-3 shrink-0 pb-0.5">
                {myPlayer.cards.map((cid, idx) => (
                  <PlayingCard
                    key={`${state.handNumber}_${myPlayer.id}_${cid}_${idx}`}
                    cardId={showMyCardsFaceUp ? cid : undefined}
                    faceDown={!showMyCardsFaceUp}
                    size="lg"
                    tiltClass={CARD_TILTS[idx] ?? ''}
                    highlight={isMySeatWinner}
                    animClass="anim-card-from-bottom"
                    animDelayMs={idx * 70}
                  />
                ))}
              </div>

              {/* Player Info + Auto Hand-Strength Badge */}
              <div className="flex flex-col gap-1 min-w-0 pb-0.5">
                {showMyCardsFaceUp && myHandEval && (
                  <div
                    title={myHandEval.label}
                    className={`inline-flex items-center gap-1 self-start px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full border text-[11px] sm:text-sm font-black whitespace-nowrap ${getHandBadgeClasses(
                      myHandEval
                    )}`}
                  >
                    <span>{formatLiengStrengthBadge(myHandEval)}</span>
                  </div>
                )}

                <div
                  className={`rounded-2xl px-2.5 py-1 sm:px-3 sm:py-1.5 border ${
                    isMySeatWinner
                      ? 'bg-amber-400/25 border-amber-300'
                      : isMyTurn
                        ? 'bg-rose-500/30 border-amber-300/80 ring-2 ring-amber-400/60'
                        : 'bg-black/35 border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm sm:text-base leading-none">
                      {getAvatarById(myPlayer.avatarId).emoji}
                    </span>
                    <span className="text-xs sm:text-sm font-black text-white truncate max-w-[110px] sm:max-w-[160px]">
                      {myPlayer.name}
                    </span>
                    {isMySeatWinner && myPayout > 0 && (
                      <span className="text-[10px] sm:text-xs font-black text-amber-300">
                        +{myPayout.toLocaleString('vi-VN')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] sm:text-xs font-extrabold text-amber-200 mt-0.5">
                    <span className="inline-flex items-center gap-0.5">
                      <Coins className="w-3 h-3 text-amber-300" />
                      {myPlayer.chips.toLocaleString('vi-VN')} xu
                    </span>
                    <span className="text-rose-200/75">· Thắng: {myPlayer.handsWon}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Thumb-Friendly Betting Controls & Quick Reactions */}
            <div
              data-ui-slot="controls"
              data-ui-label="Thanh Thao Tác"
              className="flex flex-col items-end gap-1 sm:gap-1.5 shrink-0 max-w-[60%] min-[740px]:max-w-[430px]"
            >
              {isMyTurn ? (
                <>
                  {/* Primary Actions Row: Gợi ý, Úp bài, Theo/Xem, Tất tay */}
                  <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={handleSmartHint}
                      title="Gợi ý quyết định Liêng thông minh"
                      className="px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl bg-amber-300 hover:bg-amber-200 border border-amber-100 text-slate-950 font-black text-[11px] sm:text-xs shadow-sm inline-flex items-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                      <span>Gợi ý</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void dispatchAction({ type: 'FOLD', playerId: myPlayer.id })
                      }
                      className={`px-2 min-[740px]:px-4 py-1.5 sm:py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-500/60 text-slate-100 font-black text-[11px] min-[740px]:text-sm shadow-sm cursor-pointer transition active:scale-95 whitespace-nowrap ${
                        hintAction === 'FOLD' ? 'ring-2 ring-amber-300 animate-pulse' : ''
                      }`}
                    >
                      🙈 Úp bài
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void dispatchAction({ type: 'CALL', playerId: myPlayer.id })
                      }
                      className={`arcade-btn-3d px-2.5 min-[740px]:px-5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-[11px] min-[740px]:text-sm inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        hintAction === 'CALL' ? 'ring-2 ring-amber-300 animate-pulse' : ''
                      }`}
                    >
                      {toCall === 0 ? (
                        '👀 Xem bài'
                      ) : (
                        <>
                          <Coins className="w-3.5 h-3.5 shrink-0" />
                          <span>Theo {Math.min(myPlayer.chips, toCall)}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={myPlayer.chips <= 0}
                      onClick={() =>
                        void dispatchAction({ type: 'ALL_IN', playerId: myPlayer.id })
                      }
                      className={`arcade-btn-3d px-2 min-[740px]:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 disabled:opacity-40 text-white font-black text-[11px] min-[740px]:text-sm inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        hintAction === 'ALL_IN' ? 'ring-2 ring-amber-200 animate-pulse' : ''
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      Tất tay
                    </button>
                  </div>

                  {/* Quick Raise Chips Row: Tố +20 / +50 / +100 */}
                  <div className="flex items-center gap-1 sm:gap-1.5 justify-end">
                    {[20, 50, 100].map((amt) => {
                      const canAfford = canRaiseMore && myPlayer.chips >= toCall + amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          disabled={!canAfford}
                          onClick={() =>
                            void dispatchAction({
                              type: 'RAISE',
                              playerId: myPlayer.id,
                              amount: amt,
                            })
                          }
                          className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl border font-black text-[10px] sm:text-xs transition whitespace-nowrap ${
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
                  </div>
                </>
              ) : (
                <div className="px-3 py-1.5 rounded-xl bg-black/35 border border-white/15 text-[11px] sm:text-xs font-extrabold text-amber-100/90">
                  {state.phase === 'showdown'
                    ? '✨ Đã ngửa bài — bấm Chia Ván Tiếp Theo!'
                    : myPlayer.folded
                      ? '🙈 Bạn đã úp bài — chờ hết ván nhé...'
                      : myPlayer.allIn
                        ? '🔥 Bạn đã Tất tay — hồi hộp chờ ngửa bài!'
                        : `⏳ Đang chờ ${currentPlayer.name} quyết định...`}
                </div>
              )}

              {/* Quick Emoji Reaction Bar */}
              <div className="flex items-center gap-1 bg-black/30 border border-white/10 rounded-full px-2 py-0.5">
                {QUICK_REACTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => void onSendReaction(em)}
                    title={`Thả ${em}`}
                    className="text-sm sm:text-base hover:scale-125 active:scale-90 transition p-0.5 cursor-pointer leading-none"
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
            className="w-[280px] sm:w-[330px] h-full bg-[#240F1C] border-l border-amber-300/25 shadow-2xl flex flex-col text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-11 px-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <span className="font-black text-sm text-amber-100">💬 Chat & Nhật Ký Bàn Liêng</span>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-rose-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Full Emoji Reaction Row */}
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

            {/* Tabs */}
            <div className="grid grid-cols-2 border-b border-white/10 text-xs font-extrabold shrink-0">
              <button
                type="button"
                onClick={() => setChatTab('chat')}
                className={`py-2 flex items-center justify-center gap-1.5 cursor-pointer ${
                  chatTab === 'chat'
                    ? 'text-amber-300 border-b-2 border-amber-400 bg-white/5'
                    : 'text-rose-200/60 hover:text-rose-100'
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
                    : 'text-rose-200/60 hover:text-rose-100'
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
                    <div className="text-center text-xs text-rose-200/50 py-8">
                      Tố láo hay gáy sớm đều chat ở đây nha 🃏✨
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
                                ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white rounded-br-sm'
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
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn tin..."
                    maxLength={200}
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white placeholder:text-rose-200/45 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-amber-950 font-black cursor-pointer shrink-0"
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
                    className="text-[11px] font-semibold text-rose-100/85 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-xl leading-snug"
                  >
                    <span className="mr-1.5">
                      {entry.emoji === '\u{1FA99}' ? '💰' : entry.emoji}
                    </span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            className="bg-[#290F1E] text-white rounded-3xl max-w-md w-full p-5 shadow-2xl border-2 border-amber-400/45 animate-pop-in space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-black text-amber-200">
                🃏 Luật Chơi Liêng 3 Lá Chuẩn Việt
              </h2>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-rose-100 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs sm:text-sm font-semibold text-rose-100/90">
              <p>
                Mỗi người bỏ gà <strong>{state.settings.ante} xu</strong> và nhận 3 lá bài. Thứ tự
                độ mạnh từ cao xuống thấp:
              </p>
              <ol className="space-y-1.5 pl-4 list-decimal">
                <li>
                  <strong className="text-amber-300">🔥 Sáp</strong>: 3 lá cùng số (Sáp A mạnh nhất
                  → Sáp 2).
                </li>
                <li>
                  <strong className="text-pink-300">⚡ Liêng</strong>: 3 lá liên tiếp (
                  <strong>Q-K-A</strong> cao nhất → 2-3-4 → <strong>A-2-3</strong> thấp nhất).
                </li>
                <li>
                  <strong className="text-yellow-300">👑 Ảnh (Ba Tây)</strong>: Cả 3 lá đều là hình
                  J, Q, K (không phải Sáp/Liêng).
                </li>
                <li>
                  <strong className="text-emerald-300">✨ Điểm</strong>: Tổng 3 lá lấy hàng đơn vị
                  (A=1, 2–9=mặt số, 10/J/Q/K=0). Cùng điểm xét lá lớn nhất & chất{' '}
                  <strong>♠ &lt; ♣ &lt; ♦ &lt; ♥</strong>.
                </li>
              </ol>
              <p className="text-[11px] text-amber-200/80 pt-1">
                💖 Nếu hết xu khi chia ván mới, hệ thống tự động tiếp sức 1,000 xu để hai bạn chơi
                vui không gián đoạn!
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-sm cursor-pointer"
            >
              Sẵn sàng tố gà!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
