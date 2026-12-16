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
  Lock,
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
  evaluateVisibleStudHand,
  getNextXiToBotAction,
  getXiToCallAmount,
  getXiToCurrentPlayer,
  getXiToPlayer,
  parseXiToCard,
  type XiToAction,
  type XiToHandCategory,
  type XiToPhase,
  type XiToState,
} from '@couple-games/shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface XiToGameProps {
  snapshot: RoomSnapshot;
  state: XiToState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: XiToAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const STREET_STEPS: ReadonlyArray<{ phase: XiToPhase; label: string }> = [
  { phase: 'street_2', label: '2 Lá' },
  { phase: 'street_3', label: '3 Lá' },
  { phase: 'street_4', label: '4 Lá' },
  { phase: 'street_5', label: '5 Lá' },
  { phase: 'showdown', label: 'Lật Bài' },
];

const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '😂', '😱', '🔥', '💸', '🎉'];

const XITO_CATEGORY_LABELS: Record<XiToHandCategory, string> = {
  straight_flush: '👑 Thùng Phá Sảnh',
  four_of_a_kind: '⚡ Tứ Quý',
  full_house: '💎 Cù Lũ',
  flush: '🌊 Thùng',
  straight: '✨ Sảnh',
  three_of_a_kind: '🔥 Sám',
  two_pair: '✨ Thú',
  one_pair: '✨ Đôi',
  high_card: '🃏 Mậu Thầu',
};

interface StudCardProps {
  cardId?: string;
  faceDown?: boolean;
  isHoleTag?: boolean;
  size?: 'sm' | 'lg';
  highlight?: boolean;
  animClass?: string;
  animDelayMs?: number;
}

function StudCard({
  cardId,
  faceDown = false,
  isHoleTag = false,
  size = 'lg',
  highlight = false,
  animClass = 'animate-pop-in',
  animDelayMs = 0,
}: StudCardProps) {
  const dims =
    size === 'sm'
      ? 'w-7 h-10 [@media(min-height:520px)]:w-9 [@media(min-height:520px)]:h-13 rounded-md'
      : 'w-10 h-14 [@media(min-height:520px)]:w-14 [@media(min-height:520px)]:h-20 lg:w-16 lg:h-24 rounded-lg [@media(min-height:520px)]:rounded-xl';
  const delayStyle = animDelayMs > 0 ? { animationDelay: `${animDelayMs}ms` } : undefined;

  if (faceDown || !cardId) {
    return (
      <div
        style={delayStyle}
        className={`${dims} ${animClass} shrink-0 bg-gradient-to-br from-[#1E3A8A] via-[#1D4ED8] to-[#0F172A] border border-amber-300/75 shadow-md flex flex-col items-center justify-center relative overflow-hidden`}
      >
        <div className="inset-[2.5px] absolute rounded-[inherit] border border-amber-200/35 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.22),transparent_70%)]">
          <span className={size === 'sm' ? 'text-[9px] font-black text-amber-200' : 'text-[11px] font-black text-amber-200'}>
            Tẩy
          </span>
        </div>
      </div>
    );
  }

  const card = parseXiToCard(cardId);
  const textColor = card.isRed ? 'text-rose-600' : 'text-slate-900';

  if (size === 'sm') {
    return (
      <div
        style={delayStyle}
        className={`${dims} ${animClass} shrink-0 bg-gradient-to-b from-white to-[#F8FAFC] border ${
          highlight
            ? 'border-amber-400 ring-2 ring-amber-300/80'
            : isHoleTag
              ? 'border-amber-300'
              : 'border-slate-200'
        } shadow-md flex flex-col items-center justify-between py-0.5 px-0.5 font-black ${textColor} relative`}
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
      className={`${dims} ${animClass} shrink-0 bg-gradient-to-b from-white via-[#FFFEFC] to-[#F1F5F9] border-2 ${
        highlight
          ? 'border-amber-400 ring-2 ring-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.55)]'
          : isHoleTag
            ? 'border-amber-300 shadow-[0_6px_16px_rgba(251,191,36,0.28)]'
            : 'border-sky-100 shadow-[0_6px_16px_rgba(0,0,0,0.42)]'
      } flex flex-col justify-between p-1 [@media(min-height:520px)]:p-1.5 font-black ${textColor} relative`}
    >
      {isHoleTag && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1 py-0.2 rounded bg-amber-400 text-amber-950 text-[8px] font-black inline-flex items-center gap-0.5 shadow-xs whitespace-nowrap">
          <Lock className="w-2 h-2" />
          Tẩy
        </span>
      )}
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

export function XiToGame({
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
}: XiToGameProps) {
  const isHost = snapshot.hostId === myPlayerId;

  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatTab, setChatTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [hintAction, setHintAction] = useState<XiToAction['type'] | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmRematch, setConfirmRematch] = useState(false);
  const [localHoleRevealed, setLocalHoleRevealed] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevChatLenRef = useRef<number>(snapshot.chat.length);
  const prevTurnCountRef = useRef<number>(state.turnCount);
  const prevPhaseRef = useRef<XiToPhase>(state.phase);
  const prevHandNumberRef = useRef<number>(state.handNumber);
  const celebratedShowdownRef = useRef<string>('');
  const hintTimerRef = useRef<number | null>(null);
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
      const curr = getXiToCurrentPlayer(state);
      if (curr && !curr.isBot) return curr.id;
    }
    const firstHuman = state.players.find((p) => !p.isBot);
    return firstHuman?.id ?? myPlayerId;
  }, [mode, myPlayerId, state]);

  const currentPlayer = getXiToCurrentPlayer(state);
  const myPlayer = getXiToPlayer(state, actingPlayerId) ?? state.players[0];
  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== myPlayer.id),
    [state.players, myPlayer.id]
  );

  const isMyTurn =
    state.phase !== 'showdown' &&
    currentPlayer.id === myPlayer.id &&
    !myPlayer.folded &&
    !myPlayer.allIn;

  const toCall = getXiToCallAmount(state, myPlayer.id);
  const canRaiseMore = state.raisesThisStreet < state.settings.maxRaisesPerStreet;

  // In local multi-human mode, protect the face-down hole card (cards[0]) behind a 1-tap peek button
  const needsLocalPrivacy =
    mode === 'local' && humanPlayersCount >= 2 && state.phase !== 'showdown';
  const showMyHoleFaceUp = !needsLocalPrivacy || localHoleRevealed;

  useEffect(() => {
    if (needsLocalPrivacy) {
      setLocalHoleRevealed(false);
    }
  }, [actingPlayerId, state.handNumber, needsLocalPrivacy]);

  const myHandEval = useMemo(() => {
    if (myPlayer.cards.length === 0) return null;
    try {
      return evaluateVisibleStudHand(showMyHoleFaceUp ? myPlayer.cards : myPlayer.cards.slice(1));
    } catch {
      return null;
    }
  }, [myPlayer.cards, showMyHoleFaceUp]);

  // Clear hint toast on turn/hand/phase change & cleanup on unmount
  useEffect(() => {
    setHintToast(null);
    setHintAction(null);
  }, [state.turnCount, state.handNumber, state.phase]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  // On-Demand Smart Advice — runs getNextXiToBotAction STRICTLY on tap (0 render-time AI!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurn || state.phase === 'showdown') return;
    const simulatedState: XiToState = {
      ...state,
      players: state.players.map((p) => (p.id === myPlayer.id ? { ...p, isBot: true } : p)),
    };
    const suggested = getNextXiToBotAction(simulatedState);
    let msg = '💡 Gợi ý: Quan sát lá bài ngửa đối thủ trước khi quyết định!';
    if (suggested?.type === 'CHECK') {
      msg = '💡 Gợi ý: Xem bài (Check) — Miễn phí sang vòng tiếp!';
    } else if (suggested?.type === 'CALL') {
      msg = `💡 Gợi ý: Theo (Call ${Math.min(myPlayer.chips, toCall)} xu)!`;
    } else if (suggested?.type === 'RAISE') {
      msg = `💡 Gợi ý: Tố thêm (Raise +${suggested.amount} xu)!`;
    } else if (suggested?.type === 'ALL_IN') {
      msg = '💡 Gợi ý: Tất tay (All-In) — Tay bài cực mạnh!';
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

  // Sound feedback
  useEffect(() => {
    if (state.handNumber !== prevHandNumberRef.current || state.phase !== prevPhaseRef.current) {
      if (state.phase !== 'showdown') {
        soundManager.playCardDeal();
      }
      prevHandNumberRef.current = state.handNumber;
      prevPhaseRef.current = state.phase;
    } else if (state.turnCount > prevTurnCountRef.current) {
      soundManager.playStone();
    }
    prevTurnCountRef.current = state.turnCount;
  }, [state.handNumber, state.phase, state.turnCount]);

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
          colors: ['#FBBF24', '#38BDF8', '#60A5FA', '#FDE047', '#F43F5E'],
        });
      } catch {
        // ignore in headless canvas-less environments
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

  const dispatchAction = async (action: XiToAction) => {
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
      setTimeout(() => setToastError(null), 2800);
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
  const activeStepIdx = STREET_STEPS.findIndex((s) => s.phase === state.phase);

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col text-white select-none relative">
      <GameTable3DBackdrop
        preset="casino_sapphire"
        celebrate={state.phase === 'showdown'}
      />

      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-9 [@media(min-height:520px)]:h-11 shrink-0 bg-[#0A1838]/95 border-b border-amber-400/25 px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2 z-30"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer shrink-0"
            title="Rời bàn"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>

          <span className="font-black text-xs sm:text-sm text-amber-100 whitespace-nowrap shrink-0">
            ♥️ Xì Tố 5 Lá
          </span>
          <span className="text-[10px] font-black px-1.5 py-0.5 rounded-lg bg-sky-500/25 border border-sky-300/30 text-sky-200 whitespace-nowrap shrink-0">
            #{snapshot.roomCode}
          </span>
          <span className="hidden md:inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/30 text-amber-200 whitespace-nowrap shrink-0">
            Ván {state.handNumber} · 32 Lá (7–A)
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
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer"
              title="Về phòng chờ"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowChatDrawer((v) => !v)}
            className="relative inline-flex items-center gap-1 p-1.5 lg:px-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/35 text-amber-100 font-extrabold text-[11px] transition cursor-pointer"
            title="Mở Chat & Nhật ký"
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
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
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
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer"
            title="Luật chơi Xì Tố 5 Lá"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Midnight-Sapphire & Gold Stud Table */}
      <main className="relative z-10 flex-1 min-h-0 p-1.5 [@media(min-height:520px)]:p-3 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 rounded-2xl [@media(min-height:520px)]:rounded-[36px] border-[3px] [@media(min-height:520px)]:border-[5px] border-amber-400/50 bg-[radial-gradient(ellipse_at_center,rgba(25,60,122,0.38)_0%,rgba(14,37,82,0.48)_58%,rgba(8,20,46,0.68)_100%)] shadow-[inset_0_0_50px_rgba(0,0,0,0.45),0_12px_36px_rgba(0,0,0,0.45)] px-2 py-1.5 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-3 flex flex-col justify-between gap-1 [@media(min-height:520px)]:gap-2.5 relative overflow-hidden">
          <div className="pointer-events-none absolute inset-2 [@media(min-height:520px)]:inset-3 rounded-xl [@media(min-height:520px)]:rounded-[28px] border border-amber-300/15" />

          {/* TOP ROW: Opponent Seats (1 Hole Card face-down + up to 4 FACE-UP Stud Cards!) */}
          <section
            data-ui-slot="opponent"
            data-ui-label="Khu Đối Thủ"
            className="shrink-0 flex items-stretch justify-center gap-1.5 sm:gap-2.5 z-10"
          >
            {opponents.map((opp) => {
              const isOppTurn = state.phase !== 'showdown' && currentPlayer.id === opp.id;
              const isOppWinner = state.phase === 'showdown' && state.winnerIds.includes(opp.id);
              const revealOppHole =
                state.phase === 'showdown' && !state.showdownByFold && !opp.folded;
              const oppEval = revealOppHole ? state.handEvaluations[opp.id] : undefined;
              const oppPayout = state.payouts[opp.id] ?? 0;

              return (
                <div
                  key={opp.id}
                  className={`flex-1 max-w-[330px] rounded-xl [@media(min-height:520px)]:rounded-2xl px-2 py-1 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-2 border transition-all flex items-center justify-between gap-1.5 ${
                    isOppWinner
                      ? 'bg-amber-400/20 border-amber-300 ring-2 ring-amber-300/80 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                      : isOppTurn
                        ? 'bg-sky-400/20 border-amber-300/80 ring-2 ring-amber-400/70'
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
                      {isOppWinner && <span className="text-xs shrink-0">👑</span>}
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-xs font-extrabold text-amber-300">
                        <Coins className="w-3 h-3 shrink-0" />
                        {opp.chips.toLocaleString('vi-VN')}
                      </span>
                      {opp.lastActionLabel && (
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.2 rounded-md ${
                            opp.folded
                              ? 'bg-slate-700/80 text-slate-300'
                              : opp.allIn
                                ? 'bg-orange-500 text-white'
                                : 'bg-white/15 text-sky-100'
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

                  {/* Opponent Stud Hand: cards[0] face-down (Tẩy), cards[1..] FACE-UP! */}
                  <div className="flex items-center -space-x-1 sm:-space-x-0.5 shrink-0">
                    {opp.cards.map((cid, idx) => {
                      const isHole = idx === 0;
                      const faceDown = isHole && !revealOppHole;
                      return (
                        <StudCard
                          key={`${state.handNumber}_${opp.id}_${idx}_${cid}_${faceDown ? 'd' : 'u'}`}
                          cardId={faceDown ? undefined : cid}
                          faceDown={faceDown}
                          isHoleTag={isHole && revealOppHole}
                          size="sm"
                          highlight={isOppWinner}
                          animClass="anim-card-from-top"
                          animDelayMs={idx < 2 ? idx * 65 : 0}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>

          {/* CENTER FELT: Pot Pill + Street Stepper (2 Lá -> 3 Lá -> 4 Lá -> 5 Lá -> Lật Bài) + Showdown Ribbon */}
          <section
            data-ui-slot="board"
            data-ui-label="Sân Bài Giữa"
            className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 [@media(min-height:520px)]:gap-2.5 z-10"
          >
            {/* Glowing Pot Badge */}
            <div className="bg-black/70 border-2 border-amber-400/75 inline-flex items-center gap-2 sm:gap-3 px-4 py-1 [@media(min-height:520px)]:px-6 [@media(min-height:520px)]:py-2 rounded-full shadow-[0_0_26px_rgba(251,191,36,0.3)]">
              <div className="flex items-center gap-1.5">
                <Coins className="w-4 h-4 [@media(min-height:520px)]:w-5 [@media(min-height:520px)]:h-5 text-amber-300 shrink-0" />
                <span className="text-[10px] [@media(min-height:520px)]:text-xs font-extrabold uppercase tracking-wider text-amber-200/90">
                  Gà (Pot)
                </span>
                <span
                  key={`pot-${state.pot}`}
                  className="inline-block text-base [@media(min-height:520px)]:text-2xl font-black text-amber-300 leading-none anim-tile-pop"
                >
                  {state.pot.toLocaleString('vi-VN')}
                </span>
                <span className="text-[10px] font-bold text-amber-200/80">xu</span>
              </div>
              <span className="h-4 w-px bg-amber-300/30" />
              <div className="text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-sky-100/90">
                Cược vòng: <span className="text-white">{state.currentBet}</span>
              </div>
            </div>

            {/* 5-Stage Street Progress Stepper */}
            <div className="bg-black/60 border border-sky-300/25 flex items-center gap-1 rounded-full px-2 py-0.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1">
              {STREET_STEPS.map((step, idx) => {
                const isActive = idx === activeStepIdx;
                const isPast = idx < activeStepIdx;
                return (
                  <div key={step.phase} className="flex items-center gap-1">
                    <span
                      className={`px-1.5 [@media(min-height:520px)]:px-2 py-0.5 rounded-full text-[9px] [@media(min-height:520px)]:text-[11px] font-black whitespace-nowrap transition ${
                        isActive
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-amber-950 shadow-xs'
                          : isPast
                            ? 'text-sky-200/85'
                            : 'text-sky-200/35'
                      }`}
                    >
                      {step.label}
                    </span>
                    {idx < STREET_STEPS.length - 1 && (
                      <span className="text-[9px] text-white/25">→</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Showdown Result Ribbon */}
            {state.phase === 'showdown' && (
              <div className="bg-black/80 border border-amber-300/65 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl px-2.5 py-1 [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-2 shadow-xl animate-pop-in max-w-[96%]">
                <div className="flex items-center gap-1 text-[11px] [@media(min-height:520px)]:text-sm font-black text-amber-200">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate max-w-[340px] sm:max-w-[460px]">{state.winReason}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({ type: 'NEXT_HAND', playerId: myPlayer.id })
                  }
                  className="arcade-btn-3d px-2.5 [@media(min-height:520px)]:px-4 py-1 [@media(min-height:520px)]:py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-[11px] [@media(min-height:520px)]:text-xs cursor-pointer whitespace-nowrap"
                >
                  ♥️ Chia Ván Tiếp Theo
                </button>
                <button
                  type="button"
                  onClick={handleRematchClick}
                  className="px-2 py-1 [@media(min-height:520px)]:py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-sky-100 font-extrabold text-[10px] [@media(min-height:520px)]:text-xs flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                  title="Đặt lại xu và tỉ số"
                >
                  <RotateCcw className="w-3 h-3" />
                  {confirmRematch ? 'Chắc?' : 'Reset'}
                </button>
              </div>
            )}

            {/* Local Hot-Seat Multi-Human Hole Card Privacy Toggle */}
            {needsLocalPrivacy && (
              <button
                type="button"
                onClick={() => setLocalHoleRevealed((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 border border-amber-200/40 text-amber-100 text-[10px] sm:text-xs font-extrabold cursor-pointer transition"
              >
                {localHoleRevealed ? (
                  <>
                    <EyeOff className="w-3 h-3" /> Ẩn lá Tẩy của {myPlayer.name}
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3" /> Chạm xem lá Tẩy của {myPlayer.name}
                  </>
                )}
              </button>
            )}
          </section>

          {/* BOTTOM ROW: Your 1 Hole Card + Up to 4 Face-Up Cards + Controls */}
          <section className="shrink-0 flex flex-row items-end justify-between gap-2 sm:gap-3 z-10">
            {/* Left: Your Stud Hand + Live Hand Badge + Seat Info */}
            <div
              data-ui-slot="hand"
              data-ui-label="Bài Trên Tay"
              className="flex items-end gap-2 sm:gap-3 min-w-0"
            >
              <div className="flex items-end gap-1 [@media(min-height:520px)]:gap-1.5 shrink-0 pt-2 pb-0.5">
                {myPlayer.cards.map((cid, idx) => {
                  const isHole = idx === 0;
                  const faceDown = isHole && !showMyHoleFaceUp;
                  return (
                    <StudCard
                      key={`${state.handNumber}_${myPlayer.id}_${idx}_${cid}_${faceDown ? 'd' : 'u'}`}
                      cardId={faceDown ? undefined : cid}
                      faceDown={faceDown}
                      isHoleTag={isHole && !faceDown}
                      size="lg"
                      highlight={isMySeatWinner}
                      animClass="anim-card-from-bottom"
                      animDelayMs={idx < 2 ? idx * 65 : 0}
                    />
                  );
                })}
              </div>

              <div className="flex flex-col gap-1 min-w-0 pb-0.5">
                {myHandEval && (
                  <div
                    title={myHandEval.label}
                    className={`inline-flex items-center gap-1 self-start px-2 [@media(min-height:520px)]:px-2.5 py-0.5 rounded-full border text-[10px] [@media(min-height:520px)]:text-xs font-black whitespace-nowrap shadow-sm ${
                      myHandEval.categoryRank >= 5
                        ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white border-amber-200'
                        : myHandEval.categoryRank >= 2
                          ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white border-sky-200'
                          : 'bg-slate-950/75 text-amber-100 border-amber-300/45'
                    }`}
                  >
                    <span>{XITO_CATEGORY_LABELS[myHandEval.category]}</span>
                    {myHandEval.shortBadge && (
                      <span className="hidden sm:inline opacity-85 text-[9px] [@media(min-height:520px)]:text-[11px]">
                        · {myHandEval.label}
                      </span>
                    )}
                  </div>
                )}

                <div
                  className={`rounded-xl px-2 py-1 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1.5 border ${
                    isMySeatWinner
                      ? 'bg-amber-400/25 border-amber-300'
                      : isMyTurn
                        ? 'bg-sky-500/30 border-amber-300/80 ring-2 ring-amber-400/60'
                        : 'bg-black/35 border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span className="text-xs sm:text-sm leading-none">
                      {getAvatarById(myPlayer.avatarId).emoji}
                    </span>
                    <span className="text-[11px] sm:text-xs font-black text-white truncate max-w-[90px] sm:max-w-[130px]">
                      {myPlayer.name}
                    </span>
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
                    <span className="text-sky-200/75">· Thắng: {myPlayer.handsWon}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Thumb-Friendly Single-Row Controls + Docked Reactions */}
            <div
              data-ui-slot="controls"
              data-ui-label="Thanh Thao Tác"
              className="flex flex-col items-end gap-1 shrink-0 max-w-[62%] min-[740px]:max-w-[54%]"
            >
              {isMyTurn ? (
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  <button
                    type="button"
                    onClick={handleSmartHint}
                    title="Gợi ý quyết định Xì Tố thông minh"
                    className="px-1.5 min-[740px]:px-2.5 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-amber-300 hover:bg-amber-200 border border-amber-100 text-slate-950 font-black text-[10.5px] min-[740px]:text-[11px] [@media(min-height:520px)]:text-xs shadow-sm inline-flex items-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                    <span>Gợi ý</span>
                  </button>

                  <button
                    type="button"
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
                    onClick={() =>
                      void dispatchAction(
                        toCall === 0
                          ? { type: 'CHECK', playerId: myPlayer.id }
                          : { type: 'CALL', playerId: myPlayer.id }
                      )
                    }
                    className={`arcade-btn-3d px-2 min-[740px]:px-4 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-[10.5px] min-[740px]:text-[11px] [@media(min-height:520px)]:text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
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
              ) : state.phase !== 'showdown' ? (
                <div className="px-2.5 py-1 rounded-xl bg-black/35 border border-white/15 text-[10px] sm:text-xs font-extrabold text-amber-100/90">
                  {myPlayer.folded
                    ? '🙈 Bạn đã Úp bài — chờ kết thúc ván...'
                    : myPlayer.allIn
                      ? '🔥 Bạn đã Tất tay — chờ chia đủ 5 lá!'
                      : `⏳ Đang chờ ${currentPlayer.name} quyết định...`}
                </div>
              ) : null}

              {/* Docked Non-Overlapping Quick Reactions */}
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

          {/* On-Demand Smart Hint Toast (pointer-events-none, zero backdrop-filter!) */}
          {hintToast && (
            <div className="pointer-events-none absolute bottom-20 right-3 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 z-30 px-3.5 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 text-[11px] sm:text-xs font-black shadow-xl anim-tile-pop max-w-[90%] truncate">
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
            className="w-[280px] sm:w-[330px] h-full bg-[#091838] border-l border-amber-300/25 shadow-2xl flex flex-col text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-11 px-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <span className="font-black text-sm text-amber-100">💬 Chat & Nhật Ký Xì Tố</span>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sky-100 cursor-pointer"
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
                    : 'text-sky-200/60 hover:text-sky-100'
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
                    : 'text-sky-200/60 hover:text-sky-100'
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
                    <div className="text-center text-xs text-sky-200/50 py-8">
                      Đoán lá tẩy của đối thủ xem sao ♥️✨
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
                                ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-br-sm'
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
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white placeholder:text-sky-200/45 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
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
                    className="text-[11px] font-semibold text-sky-100/85 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-xl leading-snug"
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

      {/* Rules Modal — 32-Card Vietnamese Xì Tố Cheat Sheet */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            className="bg-[#091A3E] text-white rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-5 shadow-2xl border-2 border-amber-400/45 animate-pop-in space-y-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-black text-amber-200">
                ♥️ Luật Xì Tố 5 Lá Chuẩn Việt (32 Lá)
              </h2>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-sky-100 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs font-semibold text-sky-100/85">
              Dùng bộ bài <strong>32 lá (7 → A)</strong>. Mỗi người có <strong>1 lá Tẩy úp</strong>{' '}
              và lần lượt nhận <strong>4 lá ngửa</strong> qua 4 vòng tố. Người có bài ngửa mạnh nhất
              đi trước mỗi vòng. Cùng bộ xét chất <strong>♠ &lt; ♣ &lt; ♦ &lt; ♥</strong>!
            </p>

            <div className="grid grid-cols-2 gap-1 text-[11px] font-bold">
              <div className="px-2 py-1 rounded-lg bg-white/5">1. 👑 Thùng Phá Sảnh</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">2. ⚡ Tứ Quý</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">3. 💎 Cù Lũ (3 + 2)</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">4. 🌊 Thùng (5 đồng chất)</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">5. ✨ Sảnh (7..A)</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">6. 🔥 Sám Cô</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">7. ✨ Thú (Hai Đôi)</div>
              <div className="px-2 py-1 rounded-lg bg-white/5">8. ✨ Đôi</div>
              <div className="px-2 py-1 rounded-lg bg-white/5 col-span-2">9. 🃏 Mậu Thầu (Lá cao)</div>
            </div>

            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="w-full py-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-xs sm:text-sm cursor-pointer"
            >
              Sẵn sàng đấu trí!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
