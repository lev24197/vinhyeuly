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
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Crown,
  Eye,
  Flame,
  HelpCircle,
  History,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  Play,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  autoArrangeMauBinh,
  compareMauBinhHands,
  evaluateMauBinhArrangement,
  getMauBinhCardInfo,
  getMauBinhPlayer,
  getNextMauBinhBotAction,
  type MauBinhAction,
  type MauBinhHandCategory,
  type MauBinhState,
} from '@couple-games/shared';
import type { ConnectionStatus } from '../../transport/types';
import { GameTable3DBackdrop } from '../../three';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GraphicsQualityToggle } from '../shared';

export interface MauBinhGameProps {
  snapshot: RoomSnapshot;
  state: MauBinhState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MauBinhAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const CHI_CATEGORY_BADGES: Record<MauBinhHandCategory, string> = {
  straight_flush: 'Thùng Phá Sảnh',
  four_of_kind: 'Tứ Quý',
  full_house: 'Cù Lũ',
  flush: 'Thùng',
  straight: 'Sảnh',
  three_of_kind: 'Sám Cô',
  two_pair: 'Thú',
  one_pair: 'Đôi',
  high_card: 'Mậu Thầu',
};

function playMauBinhSfx(kind: 'swap' | 'auto' | 'confirm' | 'win' | 'reaction'): void {
  const sm = soundManager as typeof soundManager & {
    playCardDeal?: () => void;
    playBigHit?: () => void;
    playStone?: () => void;
  };
  if (kind === 'swap') {
    if (typeof sm.playStone === 'function') sm.playStone();
    else sm.playCard();
  } else if (kind === 'auto') {
    if (typeof sm.playCardDeal === 'function') sm.playCardDeal();
    else sm.playCard();
  } else if (kind === 'confirm') {
    sm.playCoin();
  } else if (kind === 'win') {
    if (typeof sm.playBigHit === 'function') sm.playBigHit();
    else sm.playWin();
  } else {
    sm.playReaction();
  }
}

interface MauBinhCardViewProps {
  cardId: number;
  selected?: boolean;
  disabled?: boolean;
  size: 'arrange' | 'mini';
  onClick?: () => void;
}

function MauBinhCardView({
  cardId,
  selected = false,
  disabled = false,
  size,
  onClick,
}: MauBinhCardViewProps) {
  const info = getMauBinhCardInfo(cardId);
  const colorClass = info.isRed ? 'text-rose-600' : 'text-slate-900';

  if (size === 'mini') {
    return (
      <div className="relative bg-white rounded-md border border-slate-200 shadow-xs select-none flex flex-col justify-between p-0.5 w-[28px] h-[38px] [@media(min-height:520px)]:w-[38px] [@media(min-height:520px)]:h-[52px] shrink-0">
        <div className={`flex flex-col items-center leading-none w-fit ${colorClass}`}>
          <span className="font-black text-[9px] [@media(min-height:520px)]:text-xs tracking-tight">
            {info.rankLabel}
          </span>
          <span className="text-[8px] [@media(min-height:520px)]:text-[10px] -mt-0.5">
            {info.suitSymbol}
          </span>
        </div>
        <span
          className={`self-end text-[11px] [@media(min-height:520px)]:text-base leading-none opacity-80 ${colorClass}`}
        >
          {info.suitSymbol}
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={selected}
      aria-label={`Lá ${info.label}`}
      className={`relative bg-white rounded-lg [@media(min-height:520px)]:rounded-xl border text-left select-none touch-manipulation transition-all duration-150 flex flex-col justify-between p-1 [@media(min-height:520px)]:p-1.5 focus:outline-none shrink-0 ${
        selected
          ? '-translate-y-1.5 ring-2 ring-amber-400 border-amber-400 shadow-[0_8px_18px_rgba(251,191,36,0.55)] z-10'
          : 'border-slate-300 shadow-md hover:-translate-y-0.5 active:scale-95'
      } ${
        disabled ? 'cursor-default opacity-90' : 'cursor-pointer'
      } w-[46px] h-[64px] [@media(min-width:760px)_and_(max-height:519px)]:w-[54px] [@media(min-width:760px)_and_(max-height:519px)]:h-[72px] [@media(min-height:520px)]:w-[66px] [@media(min-height:520px)]:h-[92px] [@media(min-height:640px)_and_(min-width:768px)]:w-[76px] [@media(min-height:640px)_and_(min-width:768px)]:h-[108px]`}
    >
      <div className={`flex flex-col items-center leading-none w-fit ${colorClass}`}>
        <span className="font-black text-xs [@media(min-height:520px)]:text-base [@media(min-height:640px)_and_(min-width:768px)]:text-lg tracking-tight">
          {info.rankLabel}
        </span>
        <span className="text-[11px] [@media(min-height:520px)]:text-sm -mt-0.5">
          {info.suitSymbol}
        </span>
      </div>

      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass} opacity-80`}
      >
        <span className="text-lg [@media(min-height:520px)]:text-3xl [@media(min-height:640px)_and_(min-width:768px)]:text-4xl translate-y-1">
          {info.suitSymbol}
        </span>
      </div>
    </button>
  );
}

export function MauBinhGame({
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
}: MauBinhGameProps) {
  const isHost = snapshot.hostId === myPlayerId;

  const humanPlayers = useMemo(
    () => state.players.filter((p) => !p.isBot),
    [state.players]
  );
  const isMultiHumanLocal = mode === 'local' && humanPlayers.length >= 2;

  // In local hot-seat mode, automatically follow the first unconfirmed human player!
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (state.phase === 'arranging') {
      const pendingHuman = humanPlayers.find((p) => !p.confirmed);
      if (pendingHuman) return pendingHuman.id;
    }
    return humanPlayers[0]?.id ?? myPlayerId;
  }, [mode, myPlayerId, state.phase, humanPlayers]);

  const actingPlayer = getMauBinhPlayer(state, actingPlayerId) ?? state.players[0];

  const [selectedCardIdx, setSelectedCardIdx] = useState<number | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatTab, setChatTab] = useState<'chat' | 'logs'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [arrangeToast, setArrangeToast] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hotSeatConcealedFor, setHotSeatConcealedFor] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const lastChatCountRef = useRef<number>(snapshot.chat.length);
  const lastPhaseRef = useRef<string>(state.phase);
  const prevLocalHumanRef = useRef<string>(actingPlayerId);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const arrangeToastTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);
  const reactionTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Local hot-seat privacy shield when switching between 2+ human arrangers
  useEffect(() => {
    if (isMultiHumanLocal && actingPlayerId !== prevLocalHumanRef.current) {
      prevLocalHumanRef.current = actingPlayerId;
      if (state.phase === 'arranging') {
        setHotSeatConcealedFor(actingPlayerId);
      }
      setSelectedCardIdx(null);
    }
  }, [isMultiHumanLocal, actingPlayerId, state.phase]);

  // Reset card selection & arrange toast on new round or showdown
  useEffect(() => {
    setSelectedCardIdx(null);
    setArrangeToast(null);
  }, [state.round, state.phase]);

  useEffect(() => {
    return () => {
      if (arrangeToastTimerRef.current !== null) {
        window.clearTimeout(arrangeToastTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (copiedInviteTimerRef.current !== null) {
        window.clearTimeout(copiedInviteTimerRef.current);
      }
      for (const timer of reactionTimersRef.current) {
        window.clearTimeout(timer);
      }
      reactionTimersRef.current.clear();
    };
  }, []);

  // Escape dismissal for Rules modal, Chat drawer, or selected arrange card
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showRulesModal) {
        setShowRulesModal(false);
      } else if (showChatDrawer) {
        setShowChatDrawer(false);
      } else if (selectedCardIdx !== null) {
        setSelectedCardIdx(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRulesModal, showChatDrawer, selectedCardIdx]);

  // Showdown celebration confetti
  useEffect(() => {
    if (state.phase === 'showdown' && lastPhaseRef.current !== 'showdown') {
      playMauBinhSfx('win');
      const myRes = state.roundResults.find((r) => r.playerId === actingPlayerId);
      if (!myRes || myRes.deltaChi >= 0) {
        try {
          confetti({
            particleCount: 100,
            spread: 80,
            origin: { y: 0.55 },
            colors: ['#10B981', '#FBBF24', '#FF6B8B', '#38BDF8', '#F59E0B'],
          });
        } catch {
          // ignore headless
        }
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase, state.roundResults, actingPlayerId]);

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
    playMauBinhSfx('reaction');
    setFloatingReactions((prev) => [...prev, ...fresh]);
    const timer = window.setTimeout(() => {
      reactionTimersRef.current.delete(timer);
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    reactionTimersRef.current.add(timer);
  }, [snapshot.recentReactions]);

  const myEval = useMemo(
    () => evaluateMauBinhArrangement(actingPlayer.cards, state.settings.naturalEnabled),
    [actingPlayer.cards, state.settings.naturalEnabled]
  );

  // O(1) instant Binh Lủng pinpointing (Chi 1 > Chi 2 or Chi 2 > Chi 3)
  const binhLungInfo = useMemo(() => {
    if (!myEval.isBinhLung || myEval.natural) {
      return { frontGtMiddle: false, middleGtBack: false, reason: null as string | null };
    }
    const frontGtMiddle = compareMauBinhHands(myEval.front, myEval.middle) > 0;
    const middleGtBack = compareMauBinhHands(myEval.middle, myEval.back) > 0;
    const reason =
      frontGtMiddle && middleGtBack
        ? 'Chi 1 > Chi 2 > Chi 3 (ngược thứ tự!)'
        : frontGtMiddle
          ? 'Chi 1 đang mạnh hơn Chi 2!'
          : middleGtBack
            ? 'Chi 2 đang mạnh hơn Chi 3!'
            : 'Thứ tự 3 Chi chưa tăng dần!';
    return { frontGtMiddle, middleGtBack, reason };
  }, [myEval]);

  const showToast = useCallback((msg: string) => {
    setToastError(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastError(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const dispatchAction = useCallback(
    async (action: MauBinhAction) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      try {
        if (action.type === 'SWAP_CARDS') playMauBinhSfx('swap');
        else if (action.type === 'AUTO_ARRANGE' || action.type === 'SET_ARRANGEMENT') {
          playMauBinhSfx('auto');
        } else if (action.type === 'CONFIRM_BINH') playMauBinhSfx('confirm');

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

  // On-demand 1-tap optimal 3-chi arrangement — computed STRICTLY on click (0 render-time AI!)
  const handleAutoArrangeBest = useCallback(() => {
    if (
      state.phase !== 'arranging' ||
      actingPlayer.confirmed ||
      isSubmitting ||
      actingPlayer.cards.length !== 13
    ) {
      return;
    }
    setSelectedCardIdx(null);
    const simulatedState: MauBinhState = {
      ...state,
      players: state.players.map((p) =>
        p.id === actingPlayer.id
          ? { ...p, isBot: true, autoArranged: false, confirmed: false }
          : { ...p, isBot: false }
      ),
    };
    const botStep = getNextMauBinhBotAction(simulatedState);
    const optimal = autoArrangeMauBinh(actingPlayer.cards);
    const arrangedCards = [...optimal.front, ...optimal.middle, ...optimal.back];
    const evalBest = evaluateMauBinhArrangement(arrangedCards, state.settings.naturalEnabled);

    if (botStep?.type === 'AUTO_ARRANGE') {
      void dispatchAction({
        type: 'SET_ARRANGEMENT',
        playerId: actingPlayer.id,
        front: optimal.front,
        middle: optimal.middle,
        back: optimal.back,
      });
    } else {
      void dispatchAction({ type: 'AUTO_ARRANGE', playerId: actingPlayer.id });
    }

    const summary = evalBest.natural
      ? `👑 Mậu Binh Tới Trắng: ${evalBest.natural.label}!`
      : `⚡ Đã xếp tối ưu: Chi 1 ${CHI_CATEGORY_BADGES[evalBest.front.category]} · Chi 2 ${CHI_CATEGORY_BADGES[evalBest.middle.category]} · Chi 3 ${CHI_CATEGORY_BADGES[evalBest.back.category]}`;
    setArrangeToast(summary);
    if (arrangeToastTimerRef.current !== null) {
      window.clearTimeout(arrangeToastTimerRef.current);
    }
    arrangeToastTimerRef.current = window.setTimeout(() => {
      setArrangeToast(null);
      arrangeToastTimerRef.current = null;
    }, 3600);
  }, [actingPlayer.cards, actingPlayer.confirmed, actingPlayer.id, dispatchAction, isSubmitting, state]);

  const handleTapArrangeCard = (index: number) => {
    if (state.phase !== 'arranging' || actingPlayer.confirmed || isSubmitting) return;
    if (selectedCardIdx === null) {
      setSelectedCardIdx(index);
      return;
    }
    if (selectedCardIdx === index) {
      setSelectedCardIdx(null);
      return;
    }
    const fromIndex = selectedCardIdx;
    setSelectedCardIdx(null);
    void dispatchAction({
      type: 'SWAP_CARDS',
      playerId: actingPlayer.id,
      fromIndex,
      toIndex: index,
    });
  };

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
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
    }
    copiedInviteTimerRef.current = window.setTimeout(() => {
      setCopiedInvite(false);
      copiedInviteTimerRef.current = null;
    }, 1800);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    void onSendChat(chatInput);
    setChatInput('');
  };

  const isConcealed =
    isMultiHumanLocal &&
    hotSeatConcealedFor === actingPlayerId &&
    state.phase === 'arranging';

  const chiRows = [
    {
      key: 'front',
      title: 'Chi 1 · Đầu',
      sub: '3 lá',
      startIdx: 0,
      cards: actingPlayer.cards.slice(0, 3),
      evalHand: myEval.front,
      hasViolation: binhLungInfo.frontGtMiddle,
    },
    {
      key: 'middle',
      title: 'Chi 2 · Giữa',
      sub: '5 lá',
      startIdx: 3,
      cards: actingPlayer.cards.slice(3, 8),
      evalHand: myEval.middle,
      hasViolation: binhLungInfo.frontGtMiddle || binhLungInfo.middleGtBack,
    },
    {
      key: 'back',
      title: 'Chi 3 · Cuối',
      sub: '5 lá',
      startIdx: 8,
      cards: actingPlayer.cards.slice(8, 13),
      evalHand: myEval.back,
      hasViolation: binhLungInfo.middleGtBack,
    },
  ] as const;

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col select-none bg-[#FFF8F3]">
      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="h-9 [@media(min-height:520px)]:h-11 shrink-0 bg-[#FFF8F3] border-b border-rose-200/80 px-2 sm:px-4 flex items-center justify-between gap-1.5 z-30"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            title="Rời phòng"
            aria-label="Rời phòng chơi Mậu Binh"
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-xs sm:text-sm md:text-base text-[#2D1B2E] truncate">
              🎴 Mậu Binh
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-600 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-teal-100 text-teal-800 shrink-0">
              Vòng {state.round}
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
              aria-label={copiedInvite ? 'Đã sao chép link mời phòng' : 'Sao chép link mời phòng'}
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
            title="Luật Mậu Binh"
            aria-label="Mở luật chơi Mậu Binh"
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowChatDrawer((v) => !v)}
            title="Chat & Nhật ký"
            aria-label={showChatDrawer ? 'Đóng khung Chat và Nhật ký' : 'Mở khung Chat và Nhật ký'}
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
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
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
        <div
          role="status"
          aria-live="polite"
          className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-2xl bg-red-600 text-white font-extrabold text-xs shadow-xl animate-pop-in"
        >
          ⚠️ {toastError}
        </div>
      )}

      {/* Optimal Auto-Arrange Toast (pointer-events-none, zero backdrop-filter!) */}
      {arrangeToast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-12 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 font-black text-[11px] sm:text-xs shadow-xl anim-tile-pop max-w-[92vw] truncate"
        >
          {arrangeToast}
        </div>
      )}

      {/* Jade-Gold 3D Royal Felt Card Table */}
      <main className="flex-1 min-h-0 p-1 [@media(min-height:520px)]:p-2.5 bg-gradient-to-b from-[#FFF3EC] to-[#FFE7E2] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 relative overflow-hidden rounded-2xl [@media(min-height:520px)]:rounded-3xl border-2 [@media(min-height:520px)]:border-4 border-[#F7C5B8] shadow-[inset_0_2px_28px_rgba(0,0,0,0.48),0_8px_24px_rgba(15,118,110,0.18)] flex flex-col">
          <GameTable3DBackdrop
            preset="casino_emerald"
            celebrate={state.phase === 'showdown'}
            className="z-0"
          />
          {/* Decorative Gold Trim */}
          <div className="pointer-events-none absolute inset-1 [@media(min-height:520px)]:inset-2.5 z-[1] rounded-xl [@media(min-height:520px)]:rounded-2xl border border-amber-300/25" />

          {/* Floating Emoji Reactions Overlay */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%`, bottom: '24%' }}
                className="absolute animate-float-reaction flex flex-col items-center"
              >
                <span className="text-3xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
                <span className="text-[10px] font-black text-white bg-black/50 px-1.5 py-0.5 rounded-full">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {state.phase === 'arranging' ? (
            /* ARRANGING PHASE: Left 3 Chi Rows + Right Status & Action Rail */
            <div className="relative z-10 flex-1 min-h-0 flex flex-row gap-2 sm:gap-3 p-1.5 [@media(min-height:520px)]:p-3 overflow-hidden">
              {/* LEFT: 3 Crisp Horizontal Chi Rows */}
              <div
                data-ui-slot="hand"
                data-ui-label="Bài Trên Tay"
                className="flex-1 min-w-0 h-full flex flex-col justify-center gap-1 [@media(min-height:520px)]:gap-2.5"
              >
                {isConcealed ? (
                  <div className="flex-1 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => setHotSeatConcealedFor(null)}
                      aria-label={`Bấm để xếp 13 lá bài của ${actingPlayer.name}`}
                      className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#2D1B2E] font-black text-xs sm:text-sm shadow-xl flex items-center gap-2 cursor-pointer animate-pop-in"
                    >
                      <Eye className="w-4 h-4" />
                      Chuyển máy cho {actingPlayer.name} — Bấm để xếp 13 lá
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Compact Status / Warning Strip */}
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex items-center justify-between gap-2 px-1 shrink-0"
                    >
                      <span className="text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-teal-100/90 truncate">
                        {actingPlayer.confirmed
                          ? '✅ Bạn đã chốt bài — đang chờ người chơi khác...'
                          : selectedCardIdx !== null
                          ? '✨ Chọn lá bài thứ 2 để hoán đổi vị trí!'
                          : '👆 Chạm 2 lá bài bất kỳ để đổi chỗ (Đầu ≤ Giữa ≤ Cuối)'}
                      </span>

                      {myEval.natural ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-[#2D1B2E] font-black text-[10px] [@media(min-height:520px)]:text-xs shadow-md shrink-0 animate-pulse">
                          <Crown className="w-3 h-3" />
                          MẬU BINH: {myEval.natural.label}!
                        </span>
                      ) : myEval.isBinhLung ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-black text-[10px] [@media(min-height:520px)]:text-xs border border-rose-200 shadow-md shrink-0 animate-pulse">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>⚠️ Binh Lủng{binhLungInfo.reason ? ` · ${binhLungInfo.reason}` : '!'}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/85 text-white font-black text-[10px] [@media(min-height:520px)]:text-xs shrink-0">
                          <Check className="w-3 h-3" />
                          Hợp lệ
                        </span>
                      )}
                    </div>

                    {/* 3 Chi Rows */}
                    {chiRows.map((row) => {
                      const rankName = CHI_CATEGORY_BADGES[row.evalHand.category];
                      return (
                        <div
                          key={row.key}
                          className={`flex items-center justify-between gap-1.5 min-[740px]:gap-2 px-2 [@media(min-height:520px)]:px-3.5 py-1 [@media(min-height:520px)]:py-2 rounded-xl [@media(min-height:520px)]:rounded-2xl border transition ${
                            row.hasViolation
                              ? 'bg-rose-950/60 border-rose-400 ring-1 ring-rose-400/75'
                              : myEval.isBinhLung && !myEval.natural
                              ? 'bg-rose-950/40 border-rose-400/50'
                              : 'bg-black/35 border-amber-300/20'
                          }`}
                        >
                          <div className="w-[82px] min-[740px]:w-[128px] shrink-0 flex flex-col gap-0.5">
                            <div className="flex items-center gap-1">
                              <span className="font-black text-[10px] [@media(min-height:520px)]:text-xs text-amber-200 whitespace-nowrap">
                                {row.title}
                              </span>
                              <span className="text-[9px] [@media(min-height:520px)]:text-[10px] font-bold text-teal-200/75">
                                ({row.sub})
                              </span>
                            </div>
                            <span
                              title={row.evalHand.label}
                              className={`w-fit max-w-full truncate px-2 py-0.5 rounded-full text-[10px] [@media(min-height:520px)]:text-xs font-black border ${
                                row.hasViolation
                                  ? 'bg-rose-600 text-white border-rose-200/80'
                                  : row.evalHand.tier >= 5
                                  ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-[#2D1B2E] border-amber-200'
                                  : row.evalHand.tier >= 3
                                  ? 'bg-emerald-500/95 text-white border-emerald-200/60'
                                  : row.evalHand.tier >= 1
                                  ? 'bg-teal-600/95 text-white border-teal-300/50'
                                  : 'bg-slate-900/80 text-teal-100 border-white/15'
                              }`}
                            >
                              {row.hasViolation ? `⚠️ ${rankName}` : rankName}
                            </span>
                          </div>

                        <div className="flex items-center justify-center gap-1 [@media(min-height:520px)]:gap-2 flex-1">
                          {row.cards.map((cid, offset) => {
                            const absIdx = row.startIdx + offset;
                            return (
                              <MauBinhCardView
                                key={`${absIdx}_${cid}`}
                                cardId={cid}
                                size="arrange"
                                selected={selectedCardIdx === absIdx}
                                disabled={actingPlayer.confirmed || isSubmitting}
                                onClick={() => handleTapArrangeCard(absIdx)}
                              />
                            );
                          })}
                        </div>
                      </div>
                      );
                    })}
                  </>
                )}
              </div>

              {/* RIGHT RAIL: Players Status + Auto-Arrange + Confirm + Reactions */}
              <aside
                data-ui-slot="sidebar"
                data-ui-label="Bảng Điểm & Chat"
                className="w-[172px] min-[740px]:w-[224px] lg:w-[270px] shrink-0 h-full flex flex-col justify-between gap-1.5 [@media(min-height:520px)]:gap-2.5 min-h-0"
              >
                {/* Players Lock-In List */}
                <div className="flex-1 min-h-0 bg-black/45 rounded-2xl border border-white/15 p-2 flex flex-col gap-1 overflow-y-auto">
                  <div className="text-[10px] [@media(min-height:520px)]:text-xs font-black uppercase tracking-wide text-amber-200 flex items-center justify-between px-0.5">
                    <span>Người chơi ({state.players.length})</span>
                    <span className="text-teal-200">
                      {state.players.filter((p) => p.confirmed).length}/{state.players.length} xong
                    </span>
                  </div>

                  {state.players.map((p) => {
                    const avatar = getAvatarById(p.avatarId);
                    const total = state.scores[p.id] ?? 0;
                    const isMe = p.id === actingPlayer.id;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-1 px-2 py-1 rounded-xl border ${
                          isMe
                            ? 'bg-amber-400/20 border-amber-300/60'
                            : 'bg-black/25 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm shrink-0">{avatar.emoji}</span>
                          <div className="min-w-0 leading-tight">
                            <div className="font-black text-[11px] text-white truncate">
                              {p.name}
                            </div>
                            <div className="text-[9px] font-extrabold text-amber-300">
                              ⭐ {total >= 0 ? `+${total}` : total} chi
                            </div>
                          </div>
                        </div>

                        <span
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0 ${
                            p.confirmed
                              ? 'bg-emerald-500 text-white'
                              : 'bg-amber-500/75 text-white animate-pulse'
                          }`}
                        >
                          {p.confirmed ? '✓ Xong' : '⏳ Xếp'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Tactile Arrange & Confirm Buttons */}
                <div className="shrink-0 flex flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={actingPlayer.confirmed || isSubmitting || isConcealed}
                    onClick={handleAutoArrangeBest}
                    aria-label="Tự động xếp 3 chi Mậu Binh mạnh nhất"
                    className={`w-full py-1.5 [@media(min-height:520px)]:py-2.5 px-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed text-[#2D1B2E] font-black text-[11px] sm:text-xs [@media(min-height:520px)]:text-sm shadow-md flex items-center justify-center gap-1 active:scale-95 transition cursor-pointer arcade-btn-3d whitespace-nowrap ${
                      myEval.isBinhLung && !myEval.natural ? 'ring-2 ring-white animate-pulse' : ''
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" />
                    <span>Tự Xếp Mạnh Nhất</span>
                  </button>

                  <button
                    type="button"
                    disabled={actingPlayer.confirmed || isSubmitting || isConcealed}
                    aria-label={
                      actingPlayer.confirmed
                        ? 'Bạn đã chốt bài'
                        : myEval.isBinhLung && !myEval.natural
                        ? 'Chốt bài dù đang bị Binh Lủng'
                        : 'Chốt bài và so 3 chi'
                    }
                    onClick={() =>
                      void dispatchAction({
                        type: 'CONFIRM_BINH',
                        playerId: actingPlayer.id,
                      })
                    }
                    className={`w-full py-1.5 [@media(min-height:520px)]:py-2.5 px-3 rounded-xl hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed text-white font-black text-xs [@media(min-height:520px)]:text-sm shadow-lg flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer arcade-btn-3d ${
                      myEval.isBinhLung && !myEval.natural
                        ? 'bg-gradient-to-r from-rose-600 to-orange-600'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {actingPlayer.confirmed
                        ? 'Đã chốt bài ✓'
                        : myEval.isBinhLung && !myEval.natural
                        ? 'Xong (Đang Lủng!)'
                        : 'Xong — So Bài!'}
                    </span>
                  </button>

                  {/* Non-Overlapping Quick Reactions */}
                  <div className="flex items-center justify-between bg-black/30 px-2 py-1 rounded-xl border border-white/15">
                    {REACTION_EMOJIS.map((em, idx) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => void onSendReaction(em)}
                        title={`Thả ${em}`}
                        aria-label={`Thả cảm xúc ${em}`}
                        className={`${
                          idx >= 6 ? 'hidden lg:inline-flex' : 'inline-flex'
                        } text-xs sm:text-sm hover:scale-125 active:scale-90 transition cursor-pointer`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </aside>
            </div>
          ) : (
            /* SHOWDOWN PHASE: Side-by-Side 3-Chi Comparison + Controls */
            <div className="relative z-10 flex-1 min-h-0 flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2.5 p-1.5 [@media(min-height:520px)]:p-3 overflow-hidden">
              {/* Showdown Banner & Round Controls */}
              <div
                data-ui-slot="controls"
                data-ui-label="Thanh Thao Tác"
                className="shrink-0 flex items-center justify-between gap-2 flex-wrap bg-black/50 border border-amber-300/35 rounded-2xl px-3 py-1.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {state.lastBanner && (
                    <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-[10px] [@media(min-height:520px)]:text-xs shadow-sm shrink-0">
                      {state.lastBanner}
                    </span>
                  )}
                  <span className="font-black text-xs [@media(min-height:520px)]:text-sm text-amber-100 truncate">
                    {state.winReason ?? `Kết quả so bài Vòng ${state.round}`}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    aria-label="Chia ván Mậu Binh mới"
                    onClick={() =>
                      void dispatchAction({
                        type: 'NEXT_ROUND',
                        playerId: actingPlayer.id,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 sm:px-4 py-1 [@media(min-height:520px)]:py-1.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#F59E0B] hover:brightness-105 text-white font-black text-xs shadow-md active:scale-95 transition cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Chia Ván Mới</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    aria-label="Đặt lại điểm số Mậu Binh"
                    onClick={() =>
                      void dispatchAction({
                        type: 'REMATCH',
                        playerId: actingPlayer.id,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 [@media(min-height:520px)]:py-1.5 rounded-xl bg-white/90 hover:bg-white text-[#2D1B2E] font-extrabold text-[11px] shadow-xs cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span className="hidden sm:inline">Đặt lại</span>
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      aria-label="Quay lại sảnh chờ phòng"
                      onClick={() => void onBackToLobby()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 [@media(min-height:520px)]:py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold text-[11px] shadow-xs cursor-pointer"
                    >
                      <Home className="w-3 h-3" />
                      <span className="hidden sm:inline">Sảnh chờ</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Side-by-Side 3-Chi Comparison Cards */}
              <div
                data-ui-slot="table"
                data-ui-label="Sân Bài Giữa"
                className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 gap-1.5 [@media(min-height:520px)]:gap-2.5 content-start pr-0.5"
              >
                {state.roundResults.map((rr) => {
                  const pl = getMauBinhPlayer(state, rr.playerId);
                  if (!pl) return null;
                  const avatar = getAvatarById(pl.avatarId);
                  const isWin = rr.deltaChi > 0;
                  const isWinner = rr.playerId === state.winnerId;

                  const showdownChis = [
                    { name: 'Đầu', cards: pl.cards.slice(0, 3), label: rr.frontLabel },
                    { name: 'Giữa', cards: pl.cards.slice(3, 8), label: rr.middleLabel },
                    { name: 'Cuối', cards: pl.cards.slice(8, 13), label: rr.backLabel },
                  ];

                  return (
                    <div
                      key={pl.id}
                      className={`rounded-2xl border p-2 [@media(min-height:520px)]:p-3 flex flex-col gap-1.5 ${
                        isWinner
                          ? 'bg-amber-950/55 border-amber-400 ring-1 ring-amber-300/70'
                          : rr.isBinhLung
                          ? 'bg-rose-950/45 border-rose-400/50'
                          : 'bg-black/30 border-white/15'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 flex-wrap">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-base">{avatar.emoji}</span>
                          <span className="font-black text-xs [@media(min-height:520px)]:text-sm text-white truncate">
                            {pl.name}
                          </span>
                          {rr.natural && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-amber-400 text-[#2D1B2E]">
                              👑 {rr.natural.label}
                            </span>
                          )}
                          {rr.scoopedCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-orange-500 text-white">
                              <Flame className="w-2.5 h-2.5" />
                              Sập 3 Chi
                            </span>
                          )}
                          {rr.isBinhLung && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-rose-600 text-white">
                              ⚠️ Binh Lủng
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`text-[10px] [@media(min-height:520px)]:text-xs font-black px-2 py-0.5 rounded-full ${
                              isWin
                                ? 'bg-emerald-500 text-white'
                                : rr.deltaChi < 0
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-500 text-white'
                            }`}
                          >
                            {rr.deltaChi > 0
                              ? `+${rr.deltaChi} chi`
                              : rr.deltaChi < 0
                              ? `${rr.deltaChi} chi`
                              : '±0 chi'}
                          </span>
                          <span className="text-[10px] font-extrabold text-amber-300">
                            (⭐{rr.totalScore})
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        {showdownChis.map((sc, chiIdx) => (
                          <div
                            key={sc.name}
                            className="flex items-center justify-between gap-1.5 bg-black/25 rounded-xl px-1.5 py-0.5"
                          >
                            <div className="flex items-center gap-0.5">
                              {sc.cards.map((cid, cardIdx) => (
                                <div
                                  key={`${state.round}_${pl.id}_${chiIdx}_${cid}`}
                                  style={{ animationDelay: `${chiIdx * 130 + cardIdx * 35}ms` }}
                                  className={
                                    pl.id === actingPlayer.id
                                      ? 'anim-card-from-bottom'
                                      : 'anim-card-from-top'
                                  }
                                >
                                  <MauBinhCardView cardId={cid} size="mini" />
                                </div>
                              ))}
                            </div>
                            <div className="text-right min-w-0">
                              <div className="text-[9px] font-bold text-teal-200/75">
                                {sc.name}
                              </div>
                              <div className="text-[10px] [@media(min-height:520px)]:text-xs font-black text-amber-200 truncate max-w-[95px] sm:max-w-[130px]">
                                {sc.label}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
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
            aria-label="Chat và Nhật ký Mậu Binh"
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
                onClick={() => setShowChatDrawer(false)}
                aria-label="Đóng Chat và Nhật ký"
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
                  aria-label={`Thả cảm xúc ${em}`}
                  className="text-base sm:text-lg hover:scale-125 active:scale-90 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <div
              role="tablist"
              aria-label="Chuyển mục Chat và Nhật ký"
              className="grid grid-cols-2 border-b border-rose-100 text-xs font-extrabold shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={chatTab === 'chat'}
                aria-label={`Mục Chat (${snapshot.chat.length} tin nhắn)`}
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
                role="tab"
                aria-selected={chatTab === 'logs'}
                aria-label={`Mục Nhật ký (${state.logs.length} sự kiện)`}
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
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Nhắn tin..."
                    aria-label="Nhập tin nhắn trò chuyện"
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
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Mậu Binh (Binh Xập Xám)"
          className="fixed inset-0 z-50 bg-[#2D1B2E]/65 flex items-center justify-center p-3"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-5 shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg text-[#2D1B2E]">
                📖 Luật Mậu Binh (Binh Xập Xám)
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng luật chơi Mậu Binh"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Xếp 13 lá thành 3 Chi</strong>: <strong>Chi Đầu (3 lá)</strong> · <strong>Chi Giữa (5 lá)</strong> · <strong>Chi Cuối (5 lá)</strong> sao cho <strong>Chi Cuối ≥ Chi Giữa ≥ Chi Đầu</strong>. Chạm 2 lá bất kỳ để đổi chỗ hoặc bấm <em>✨ Xếp Gợi Ý</em>!
              </li>
              <li>
                <strong>Thứ hạng tay bài (mạnh → yếu)</strong>: Thùng phá sảnh → Tứ quý → Cù lũ → Thùng → Sảnh → Sám cô → Thú (2 đôi) → Đôi → Mậu thầu (Át lớn nhất, 2 nhỏ nhất).
              </li>
              <li>
                <strong>⚠️ Binh Lủng</strong>: Nếu xếp sai thứ tự mạnh dần → bị tính Lủng và thua trắng 3 chi (nhân đôi Sập 3 Chi)!
              </li>
              <li>
                <strong>🔥 Thưởng đặc biệt &amp; Sập 3 Chi</strong>: Sám Chi Đầu (+3), Cù Lũ Chi Giữa (+2), Tứ Quý (+4/+8), Thùng Phá Sảnh (+5/+10). Thắng cả 3 chi trước 1 đối thủ → <strong>Sập 3 Chi (×2 điểm!)</strong>.
              </li>
              <li>
                <strong>👑 Mậu Binh Tới Trắng</strong>: Sảnh Rồng 2–A (+12 chi), 6 Đôi (+6 chi), 3 Thùng (+6 chi), hoặc 3 Sảnh (+6 chi)!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
