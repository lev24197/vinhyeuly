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
  CheckCircle2,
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
  Play,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BAITAN_SUIT_SYMBOLS,
  canAttackBaiTanWithCard,
  canDefendBaiTanCard,
  getBaiTanActiveActor,
  getBaiTanCardInfo,
  getBaiTanPlayer,
  getNextBaiTanBotAction,
  type BaiTanAction,
  type BaiTanState,
} from '@couple-games/shared';
import type { ConnectionStatus } from '../../transport/types';
import { GameTable3DBackdrop } from '../../three';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GraphicsQualityToggle } from '../shared';

export interface BaiTanGameProps {
  snapshot: RoomSnapshot;
  state: BaiTanState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BaiTanAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function playBaiTanSfx(kind: 'card' | 'hit' | 'take' | 'win' | 'reaction'): void {
  const sm = soundManager as typeof soundManager & {
    playCardDeal?: () => void;
    playBigHit?: () => void;
  };
  if (kind === 'hit') {
    if (typeof sm.playBigHit === 'function') sm.playBigHit();
    else sm.playCoin();
  } else if (kind === 'card') {
    if (typeof sm.playCardDeal === 'function') sm.playCardDeal();
    else sm.playCard();
  } else if (kind === 'take') {
    sm.playAlert();
  } else if (kind === 'win') {
    sm.playWin();
  } else {
    sm.playReaction();
  }
}

interface BaiTanCardProps {
  cardId: number;
  trumpSuit: number;
  selected?: boolean;
  hinted?: boolean;
  legal?: boolean;
  size: 'table' | 'hand' | 'trump';
  disabled?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  style?: React.CSSProperties;
  className?: string;
}

function BaiTanCard({
  cardId,
  trumpSuit,
  selected = false,
  hinted = false,
  legal = false,
  size,
  disabled = false,
  onClick,
  onDoubleClick,
  style,
  className = '',
}: BaiTanCardProps) {
  const info = getBaiTanCardInfo(cardId);
  const isTrump = info.suit === trumpSuit;
  const colorClass = info.isRed ? 'text-rose-600' : 'text-slate-900';

  if (size === 'trump') {
    return (
      <div
        className={`relative bg-white rounded-md border border-amber-400 shadow-md select-none flex flex-col justify-between p-0.5 w-[34px] h-[48px] [@media(min-height:520px)]:w-[46px] [@media(min-height:520px)]:h-[64px] shrink-0 ${className}`}
      >
        <div className={`flex flex-col items-center leading-none w-fit ${colorClass}`}>
          <span className="font-black text-[10px] [@media(min-height:520px)]:text-xs tracking-tight">
            {info.rankLabel}
          </span>
          <span className="text-[9px] [@media(min-height:520px)]:text-[11px] -mt-0.5">
            {info.suitSymbol}
          </span>
        </div>
        <span
          className={`self-end text-xs [@media(min-height:520px)]:text-lg leading-none ${colorClass}`}
        >
          {info.suitSymbol}
        </span>
      </div>
    );
  }

  if (size === 'table') {
    return (
      <div
        style={style}
        className={`relative bg-white rounded-lg [@media(min-height:520px)]:rounded-xl border shadow-lg select-none flex flex-col justify-between p-1 [@media(min-height:520px)]:p-1.5 ${
          isTrump
            ? 'border-amber-400 bg-gradient-to-b from-white to-amber-50/70'
            : 'border-slate-200'
        } w-[42px] h-[58px] [@media(min-height:520px)]:w-[60px] [@media(min-height:520px)]:h-[84px] [@media(min-height:640px)_and_(min-width:768px)]:w-[70px] [@media(min-height:640px)_and_(min-width:768px)]:h-[98px] shrink-0 ${className}`}
      >
        <div className={`flex flex-col items-center leading-none w-fit ${colorClass}`}>
          <span className="font-black text-xs [@media(min-height:520px)]:text-base tracking-tight">
            {info.rankLabel}
          </span>
          <span className="text-[10px] [@media(min-height:520px)]:text-sm -mt-0.5">
            {info.suitSymbol}
          </span>
        </div>
        <div
          className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass} opacity-85`}
        >
          <span className="text-lg [@media(min-height:520px)]:text-3xl translate-y-1">
            {info.suitSymbol}
          </span>
        </div>
        {hinted && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-amber-300 text-slate-950 font-black text-[9px] shadow-sm whitespace-nowrap">
          💡 Gợi ý
        </span>
      )}
      {isTrump && (
          <span className="absolute top-0.5 right-0.5 text-[8px] [@media(min-height:520px)]:text-[10px] text-amber-500 font-black leading-none">
            ★
          </span>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      style={style}
      aria-pressed={selected}
      aria-label={`Lá ${info.label}${isTrump ? ' (Chưởng)' : ''}`}
      className={`relative bg-white rounded-lg [@media(min-height:520px)]:rounded-xl border text-left select-none touch-manipulation transition-all duration-150 flex flex-col justify-between p-1 [@media(min-height:520px)]:p-1.5 focus:outline-none shrink-0 ${
        hinted
          ? '-translate-y-3 [@media(min-height:520px)]:-translate-y-4 ring-4 ring-amber-300 border-amber-300 shadow-[0_8px_22px_rgba(251,191,36,0.65)] z-30 animate-pulse'
          : selected
          ? '-translate-y-2.5 [@media(min-height:520px)]:-translate-y-4 ring-2 ring-amber-400 border-amber-400 shadow-[0_8px_18px_rgba(251,191,36,0.5)] z-20'
          : legal
          ? 'ring-2 ring-emerald-400/85 border-emerald-300 shadow-[0_4px_12px_rgba(52,211,153,0.35)] hover:-translate-y-1.5 active:scale-95'
          : 'border-slate-300 shadow-md opacity-75'
      } ${
        isTrump && !selected
          ? 'bg-gradient-to-b from-white to-amber-50/75'
          : ''
      } ${
        disabled ? 'cursor-default' : 'cursor-pointer'
      } w-[50px] h-[68px] [@media(min-width:760px)_and_(max-height:519px)]:w-[56px] [@media(min-width:760px)_and_(max-height:519px)]:h-[70px] [@media(min-height:520px)]:w-[66px] [@media(min-height:520px)]:h-[94px] [@media(min-height:640px)_and_(min-width:768px)]:w-[78px] [@media(min-height:640px)_and_(min-width:768px)]:h-[112px] ${className}`}
    >
      <div className={`flex flex-col items-center leading-none w-fit ${colorClass}`}>
        <span className="font-black text-[13px] [@media(min-height:520px)]:text-base [@media(min-height:640px)_and_(min-width:768px)]:text-lg tracking-tight">
          {info.rankLabel}
        </span>
        <span className="text-xs [@media(min-height:520px)]:text-sm -mt-0.5">
          {info.suitSymbol}
        </span>
      </div>

      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass} opacity-80`}
      >
        <span className="text-xl [@media(min-height:520px)]:text-3xl [@media(min-height:640px)_and_(min-width:768px)]:text-4xl translate-y-1.5">
          {info.suitSymbol}
        </span>
      </div>

      {hinted && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-amber-300 text-slate-950 font-black text-[9px] shadow-sm whitespace-nowrap">
          💡 Gợi ý
        </span>
      )}
      {isTrump && (
        <span
          className="absolute top-0.5 right-0.5 px-1 rounded bg-amber-400/90 text-[#2D1B2E] font-black text-[8px] [@media(min-height:520px)]:text-[9px] leading-tight"
          title="Chất Chưởng"
        >
          ★
        </span>
      )}
    </button>
  );
}

export function BaiTanGame({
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
}: BaiTanGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const activeActor = getBaiTanActiveActor(state);
  const attacker = state.players[state.attackerIndex] ?? state.players[0];
  const defender = state.players[state.defenderIndex] ?? state.players[0];

  const humanPlayers = useMemo(
    () => state.players.filter((p) => !p.isBot),
    [state.players]
  );
  const isMultiHumanLocal = mode === 'local' && humanPlayers.length >= 2;

  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (!activeActor.isBot) return activeActor.id;
    return humanPlayers[0]?.id ?? myPlayerId;
  }, [mode, myPlayerId, activeActor, humanPlayers]);

  const actingPlayer = getBaiTanPlayer(state, actingPlayerId) ?? state.players[0];
  const amIAttacker = attacker.id === actingPlayer.id;
  const amIDefender = defender.id === actingPlayer.id;
  const isMyAttackTurn = state.phase === 'attacking' && amIAttacker;
  const isMyDefendTurn = state.phase === 'defending' && amIDefender;

  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatTab, setChatTab] = useState<'chat' | 'logs'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [hintCardId, setHintCardId] = useState<number | null>(null);
  const [hintAction, setHintAction] = useState<BaiTanAction['type'] | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hotSeatConcealedFor, setHotSeatConcealedFor] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const lastChatCountRef = useRef<number>(snapshot.chat.length);
  const lastTurnKeyRef = useRef<string>(`${state.round}_${state.turnCount}`);
  const lastPhaseRef = useRef<string>(state.phase);
  const prevLocalHumanRef = useRef<string>(actingPlayerId);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const hintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (isMultiHumanLocal && actingPlayerId !== prevLocalHumanRef.current) {
      prevLocalHumanRef.current = actingPlayerId;
      if (state.phase !== 'round_over') {
        setHotSeatConcealedFor(actingPlayerId);
      }
      setSelectedCardId(null);
    }
  }, [isMultiHumanLocal, actingPlayerId, state.phase]);

  // Clear selection whenever hand or phase changes
  useEffect(() => {
    if (selectedCardId !== null && !actingPlayer.hand.includes(selectedCardId)) {
      setSelectedCardId(null);
    }
  }, [actingPlayer.hand, selectedCardId]);

  useEffect(() => {
    setSelectedCardId(null);
    setHintToast(null);
    setHintCardId(null);
    setHintAction(null);
  }, [state.phase, state.round, state.tablePairs.length, state.turnCount]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  // Sound effects on plays / takes
  useEffect(() => {
    const key = `${state.round}_${state.turnCount}`;
    if (key === lastTurnKeyRef.current) return;
    lastTurnKeyRef.current = key;

    if (state.lastBanner?.includes('ÔM BÀI')) {
      playBaiTanSfx('take');
    } else if (state.lastBanner?.includes('CHƯỞNG') || state.lastBanner?.includes('THỦ')) {
      playBaiTanSfx('hit');
    } else {
      playBaiTanSfx('card');
    }
  }, [state.round, state.turnCount, state.lastBanner]);

  // Confetti on round_over
  useEffect(() => {
    if (state.phase === 'round_over' && lastPhaseRef.current !== 'round_over') {
      playBaiTanSfx('win');
      try {
        confetti({
          particleCount: 110,
          spread: 80,
          origin: { y: 0.55 },
          colors: ['#F59E0B', '#10B981', '#FF6B8B', '#FBBF24', '#38BDF8'],
        });
      } catch {
        // ignore headless
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase]);

  // Unread chat tracker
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
    playBaiTanSfx('reaction');
    setFloatingReactions((prev) => [...prev, ...fresh]);
    const timer = setTimeout(() => {
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    return () => clearTimeout(timer);
  }, [snapshot.recentReactions]);

  // Compute legal cards in actingPlayer's hand for glowing emerald highlights!
  const legalCardIds = useMemo(() => {
    const set = new Set<number>();
    if (isMyAttackTurn) {
      for (const cid of actingPlayer.hand) {
        if (
          canAttackBaiTanWithCard(
            cid,
            state.tablePairs,
            defender.hand.length,
            state.settings.maxAttacksPerBout
          )
        ) {
          set.add(cid);
        }
      }
    } else if (isMyDefendTurn) {
      const openPair = state.tablePairs[state.tablePairs.length - 1];
      if (openPair && openPair.defenseCard === null) {
        for (const cid of actingPlayer.hand) {
          if (canDefendBaiTanCard(cid, openPair.attackCard, state.trumpSuit)) {
            set.add(cid);
          }
        }
      }
    }
    return set;
  }, [
    isMyAttackTurn,
    isMyDefendTurn,
    actingPlayer.hand,
    state.tablePairs,
    defender.hand.length,
    state.settings.maxAttacksPerBout,
    state.trumpSuit,
  ]);

  const opponents = useMemo(() => {
    const myIdx = state.players.findIndex((p) => p.id === actingPlayerId);
    if (myIdx < 0) return state.players.slice(1);
    const ordered = [];
    for (let step = 1; step < state.players.length; step++) {
      ordered.push(state.players[(myIdx + step) % state.players.length]);
    }
    return ordered;
  }, [state.players, actingPlayerId]);

  const showToast = useCallback((msg: string) => {
    setToastError(msg);
    setTimeout(() => setToastError(null), 3000);
  }, []);

  const dispatchAction = useCallback(
    async (action: BaiTanAction) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      try {
        const res = await onAction(action);
        if (!res.ok && res.error) {
          showToast(res.error);
        } else {
          setSelectedCardId(null);
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [isSubmitting, onAction, showToast]
  );

  const handlePlayCard = useCallback(
    (cardId: number) => {
      if (!legalCardIds.has(cardId)) return;
      if (isMyAttackTurn) {
        void dispatchAction({
          type: 'ATTACK_CARD',
          playerId: actingPlayer.id,
          cardId,
        });
      } else if (isMyDefendTurn) {
        void dispatchAction({
          type: 'DEFEND_CARD',
          playerId: actingPlayer.id,
          cardId,
        });
      }
    },
    [legalCardIds, isMyAttackTurn, isMyDefendTurn, dispatchAction, actingPlayer.id]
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
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    void onSendChat(chatInput);
    setChatInput('');
  };

  const trumpSymbol = BAITAN_SUIT_SYMBOLS[state.trumpSuit] ?? '♥';
  const trumpIsRed = state.trumpSuit === 2 || state.trumpSuit === 3;
  const canEndBout =
    isMyAttackTurn &&
    state.tablePairs.length > 0 &&
    state.tablePairs.every((p) => p.defenseCard !== null);

  const isConcealed =
    isMultiHumanLocal &&
    hotSeatConcealedFor === actingPlayerId &&
    state.phase !== 'round_over';

  const isMyTurnNow = (isMyAttackTurn || isMyDefendTurn) && state.phase !== 'round_over' && !isConcealed;

  // On-Demand Smart Advice — runs getNextBaiTanBotAction STRICTLY on tap (0 render-time AI!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurnNow) return;
    const simulatedState: BaiTanState = {
      ...state,
      players: state.players.map((p) => (p.id === actingPlayer.id ? { ...p, isBot: true } : p)),
    };
    const suggested = getNextBaiTanBotAction(simulatedState);
    if (!suggested) return;

    let msg = '💡 Gợi ý: Quan sát chất Chưởng và số lá trên bàn!';
    let cardPick: number | null = null;
    if (suggested.type === 'ATTACK_CARD') {
      cardPick = suggested.cardId;
      const info = getBaiTanCardInfo(suggested.cardId);
      setSelectedCardId(suggested.cardId);
      msg = `💡 Gợi ý: Tấn bằng ${info.label}${info.suit === state.trumpSuit ? ' (Chưởng ★)' : ''}!`;
      playBaiTanSfx('card');
    } else if (suggested.type === 'DEFEND_CARD') {
      cardPick = suggested.cardId;
      const info = getBaiTanCardInfo(suggested.cardId);
      setSelectedCardId(suggested.cardId);
      msg = `💡 Gợi ý: Đỡ bằng ${info.label}${info.suit === state.trumpSuit ? ' (Chưởng ★)' : ''}!`;
      playBaiTanSfx('card');
    } else if (suggested.type === 'END_BOUT') {
      setSelectedCardId(null);
      msg = '💡 Gợi ý: Nên Thôi Tấn (bỏ tấn) để giữ bài mạnh!';
    } else if (suggested.type === 'TAKE_CARDS') {
      setSelectedCardId(null);
      msg = '💡 Gợi ý: Nên Ôm Bài (bốc bài lên) thay vì đốt lá Chưởng lớn!';
    }

    setHintCardId(cardPick);
    setHintAction(suggested.type);
    setHintToast(msg);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      setHintCardId(null);
      setHintAction(null);
      hintTimerRef.current = null;
    }, 3600);
  }, [actingPlayer.id, isMyTurnNow, state]);

  // Adaptive negative margin so even large hands (after Ôm Bài!) never create a horizontal scrollbar!
  const handOverlapClass =
    actingPlayer.hand.length >= 13
      ? '-ml-5 [@media(min-height:520px)]:-ml-6'
      : actingPlayer.hand.length >= 10
      ? '-ml-3.5 [@media(min-height:520px)]:-ml-5'
      : '-ml-2 [@media(min-height:520px)]:-ml-3';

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
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-xs sm:text-sm md:text-base text-[#2D1B2E] truncate">
              ⚔️ Bài Tấn
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-600 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 shrink-0">
              Vòng {state.round}
            </span>
            <span
              className={`text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-white border border-amber-300 shrink-0 ${
                trumpIsRed ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              Chưởng {trumpSymbol}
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
            title="Luật Bài Tấn"
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowChatDrawer((v) => !v)}
            title="Chat & Nhật ký"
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

      {/* Bronze-Amber & Emerald 3D Battle Felt Table */}
      <main className="flex-1 min-h-0 p-1 [@media(min-height:520px)]:p-2.5 bg-gradient-to-b from-[#FFF3EC] to-[#FFE7E2] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-0.5 [@media(min-height:520px)]:gap-2 p-1.5 [@media(min-height:520px)]:p-3 relative overflow-hidden rounded-2xl [@media(min-height:520px)]:rounded-3xl border-2 [@media(min-height:520px)]:border-4 border-[#F7C5B8] shadow-[inset_0_2px_28px_rgba(0,0,0,0.5),0_8px_24px_rgba(59,35,20,0.2)]">
          <GameTable3DBackdrop
            preset="casino_emerald"
            celebrate={state.phase === 'round_over'}
            className="z-0"
          />
          {/* Decorative Bronze-Gold Inner Trim */}
          <div className="pointer-events-none absolute inset-1 [@media(min-height:520px)]:inset-2.5 z-[1] rounded-xl [@media(min-height:520px)]:rounded-2xl border border-amber-300/25" />

          {/* Floating Emoji Reactions Overlay */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%`, bottom: '28%' }}
                className="absolute animate-float-reaction flex flex-col items-center"
              >
                <span className="text-3xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
                <span className="text-[10px] font-black text-white bg-black/50 px-1.5 py-0.5 rounded-full">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* TOP OPPONENT BAR */}
          <div
            data-ui-slot="opponent"
            data-ui-label="Khu Đối Thủ"
            className="relative z-10 shrink-0 flex items-center justify-center gap-1.5 [@media(min-height:520px)]:gap-3 flex-wrap"
          >
            {opponents.map((opp) => {
              const isAtt = attacker.id === opp.id;
              const isDef = defender.id === opp.id;
              const isTurn =
                state.phase !== 'round_over' && activeActor.id === opp.id;
              const avatar = getAvatarById(opp.avatarId);
              const score = state.scores[opp.id] ?? 0;

              return (
                <div
                  key={opp.id}
                  className={`flex items-center gap-1.5 [@media(min-height:520px)]:gap-2.5 px-2 [@media(min-height:520px)]:px-3 py-0.5 [@media(min-height:520px)]:py-1.5 rounded-xl [@media(min-height:520px)]:rounded-2xl border transition-all ${
                    isTurn
                      ? 'bg-amber-950/75 border-amber-400 ring-2 ring-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                      : 'bg-black/30 border-white/15'
                  }`}
                >
                  <div
                    className="w-6 h-6 [@media(min-height:520px)]:w-9 [@media(min-height:520px)]:h-9 rounded-full flex items-center justify-center text-sm [@media(min-height:520px)]:text-xl shrink-0"
                    style={{ backgroundColor: avatar.bgColor }}
                  >
                    {avatar.emoji}
                  </div>
                  <div className="min-w-0 leading-tight">
                    <div className="flex items-center gap-1">
                      <span className="font-black text-[11px] [@media(min-height:520px)]:text-xs text-white truncate max-w-[85px] sm:max-w-[125px]">
                        {opp.name}
                      </span>
                      <span className="text-[10px] font-extrabold text-amber-300">
                        ⭐{score}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] [@media(min-height:520px)]:text-[11px] font-extrabold text-emerald-100">
                        🃏 {opp.hand.length} lá
                      </span>
                      {isAtt && (
                        <span className="text-[9px] font-black px-1.5 rounded bg-amber-400 text-[#2D1B2E]">
                          ⚔️ Tấn
                        </span>
                      )}
                      {isDef && (
                        <span className="text-[9px] font-black px-1.5 rounded bg-sky-400 text-[#0F172A]">
                          🛡️ Thủ
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* CENTER BATTLE ARENA: Left Trump Deck + Center Paired Attack->Defend Stacks */}
          <div
            data-ui-slot="table"
            data-ui-label="Sân Bài Giữa"
            className="relative z-10 flex-1 min-h-0 flex flex-row items-center justify-between gap-2 px-1 sm:px-3 overflow-hidden"
          >
            {/* LEFT: Prominent Chất Chưởng Deck Badge */}
            <div className="shrink-0 flex flex-col items-center gap-1 bg-black/55 border border-amber-300/35 rounded-2xl px-2 py-1.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-2.5">
              <div className="text-[9px] [@media(min-height:520px)]:text-[11px] font-black text-amber-200 uppercase tracking-wide">
                Chưởng{' '}
                <span className={trumpIsRed ? 'text-rose-400 text-xs sm:text-sm' : 'text-white text-xs sm:text-sm'}>
                  {trumpSymbol}
                </span>
              </div>

              {state.deck.length > 0 ? (
                <BaiTanCard cardId={state.trumpCardId} trumpSuit={state.trumpSuit} size="trump" />
              ) : (
                <div className="w-[34px] h-[48px] [@media(min-height:520px)]:w-[46px] [@media(min-height:520px)]:h-[64px] rounded-md border border-dashed border-amber-300/40 flex items-center justify-center bg-black/25">
                  <span
                    className={`text-xl [@media(min-height:520px)]:text-2xl ${
                      trumpIsRed ? 'text-rose-400' : 'text-amber-100'
                    }`}
                  >
                    {trumpSymbol}
                  </span>
                </div>
              )}

              <div className="text-[10px] [@media(min-height:520px)]:text-xs font-black text-emerald-100">
                Nọc: {state.deck.length}
              </div>
            </div>

            {/* CENTER: Paired Attack -> Defend Card Stacks */}
            <div className="relative flex-1 min-w-0 h-full flex flex-col items-center justify-center gap-1 [@media(min-height:520px)]:gap-2 overflow-hidden">
              {/* On-Demand Smart Hint Toast (pointer-events-none, zero backdrop-filter!) */}
              {hintToast && (
                <div className="pointer-events-none absolute bottom-1 right-1 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 z-30 px-3 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 font-black text-[11px] sm:text-xs shadow-xl anim-tile-pop max-w-[92%] truncate">
                  {hintToast}
                </div>
              )}
              {state.lastBanner && (
                <div
                  key={`${state.turnCount}_${state.lastBanner}`}
                  className="animate-pop-in shrink-0 px-3 [@media(min-height:520px)]:px-5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-[10px] [@media(min-height:520px)]:text-sm border border-amber-200 shadow-md"
                >
                  {state.lastBanner}
                </div>
              )}

              {state.tablePairs.length > 0 ? (
                <div className="flex items-center justify-center gap-2 [@media(min-height:520px)]:gap-4 flex-wrap">
                  {state.tablePairs.map((pair, idx) => (
                    <div
                      key={`${state.round}_${pair.attackCard}_${idx}`}
                      className="relative flex items-center justify-center pr-2 pb-1.5 [@media(min-height:520px)]:pr-3 [@media(min-height:520px)]:pb-2.5"
                    >
                      <div
                        key={`att_${state.round}_${pair.attackCard}`}
                        className={
                          attacker.id === actingPlayer.id
                            ? 'anim-card-from-bottom'
                            : 'anim-card-from-top'
                        }
                      >
                        <BaiTanCard
                          cardId={pair.attackCard}
                          trumpSuit={state.trumpSuit}
                          size="table"
                        />
                      </div>
                      {pair.defenseCard !== null ? (
                        <div
                          key={`def_${state.round}_${pair.defenseCard}`}
                          className={`absolute left-2.5 top-2 [@media(min-height:520px)]:left-3.5 [@media(min-height:520px)]:top-3 z-10 ${
                            defender.id === actingPlayer.id
                              ? 'anim-card-from-bottom'
                              : 'anim-card-from-top'
                          }`}
                        >
                          <BaiTanCard
                            cardId={pair.defenseCard}
                            trumpSuit={state.trumpSuit}
                            size="table"
                            style={{ transform: 'rotate(8deg)' }}
                            className="ring-1 ring-emerald-300"
                          />
                        </div>
                      ) : (
                        <span className="absolute -bottom-1 right-0 z-10 px-1.5 py-0.2 rounded-full bg-amber-400 text-[#2D1B2E] font-black text-[8px] [@media(min-height:520px)]:text-[10px] shadow-xs animate-pulse">
                          ⚔️ Đỡ!
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-4 py-1.5 [@media(min-height:520px)]:px-6 [@media(min-height:520px)]:py-3 rounded-2xl border border-dashed border-amber-200/35 bg-black/20 text-center">
                  <div className="text-xs [@media(min-height:520px)]:text-sm font-black text-amber-100 flex items-center justify-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      ⚔️ {attacker.name} tấn {defender.name}!
                    </span>
                  </div>
                  <div className="text-[10px] [@media(min-height:520px)]:text-xs font-bold text-emerald-100/80 mt-0.5">
                    {state.deck.length === 0
                      ? '🔥 Nọc đã hết — ai đánh hết bài trước thắng ngay!'
                      : `Chọn lá bài để tấn • Đỡ bằng cùng chất lớn hơn hoặc Chưởng ${trumpSymbol}`}
                  </div>
                </div>
              )}
            </div>

            {/* Subtle Discard Counter on md+ */}
            <div className="hidden md:flex shrink-0 flex-col items-center gap-0.5 bg-black/25 border border-white/10 rounded-xl px-2.5 py-1.5 text-emerald-100/80">
              <span className="text-[10px] font-bold uppercase">Đã bỏ</span>
              <span className="text-sm font-black text-amber-200">
                {state.discardPile.length}
              </span>
            </div>
          </div>

          {/* BOTTOM PLAYER AREA: Identity + Glowing Legal Hand + Action Bar */}
          <div className="relative z-10 shrink-0 flex flex-col items-center gap-1 [@media(min-height:520px)]:gap-2">
            <div className="w-full max-w-4xl flex items-center justify-between gap-1.5 px-1">
              <div
                className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] [@media(min-height:520px)]:text-xs font-black transition min-w-0 ${
                  isMyAttackTurn || isMyDefendTurn
                    ? 'bg-amber-400 text-[#2D1B2E] border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.55)]'
                    : 'bg-black/40 text-emerald-100 border-white/15'
                }`}
              >
                <span>{getAvatarById(actingPlayer.avatarId).emoji}</span>
                <span className="truncate max-w-[80px] sm:max-w-[130px]">
                  {actingPlayer.name}
                </span>
                <span className={isMyAttackTurn || isMyDefendTurn ? 'text-[#2D1B2E]/80' : 'text-amber-300'}>
                  ⭐{state.scores[actingPlayer.id] ?? 0}
                </span>
                {amIAttacker && (
                  <span className="px-1.5 rounded-full bg-[#2D1B2E] text-amber-300 text-[9px] shrink-0">
                    ⚔️ Tấn
                  </span>
                )}
                {amIDefender && (
                  <span className="px-1.5 rounded-full bg-sky-600 text-white text-[9px] shrink-0">
                    🛡️ Thủ
                  </span>
                )}
              </div>

              {/* Action Hint Pill */}
              <div className="px-2.5 py-0.5 rounded-full bg-black/35 border border-white/15 text-[10px] [@media(min-height:520px)]:text-xs font-black text-emerald-100 truncate max-w-[48vw]">
                {isMyAttackTurn
                  ? state.tablePairs.length === 0
                    ? '⚔️ Chọn 1 lá để mở đợt tấn!'
                    : legalCardIds.size > 0
                    ? '⚔️ Tấn thêm lá cùng số hoặc bấm Thôi Tấn!'
                    : '✅ Hết lá cùng số — bấm Thôi Tấn!'
                  : isMyDefendTurn
                  ? legalCardIds.size > 0
                    ? '🛡️ Chọn lá viền xanh để đỡ hoặc Ôm Bài!'
                    : '😅 Không đỡ được — bấm Ôm Bài!'
                  : `⏳ Đang chờ ${activeActor.name}...`}
              </div>

              {/* Non-Overlapping Quick Reactions */}
              <div className="flex items-center gap-0.5 bg-black/30 px-1.5 py-0.5 rounded-full border border-white/15 shrink-0">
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

            {/* Player Hand (Zero Scroll, Legal Cards Glow Emerald!) */}
            {isConcealed ? (
              <div className="h-[74px] [@media(min-height:520px)]:h-[108px] flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setHotSeatConcealedFor(null)}
                  className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#2D1B2E] font-black text-xs sm:text-sm shadow-xl flex items-center gap-2 cursor-pointer animate-pop-in"
                >
                  <Eye className="w-4 h-4" />
                  Chuyển máy cho {actingPlayer.name} — Bấm để xem bài
                </button>
              </div>
            ) : (
              <div
                data-ui-slot="hand"
                data-ui-label="Bài Trên Tay"
                className="w-full flex items-end justify-center pt-3 [@media(min-height:520px)]:pt-4 pb-0.5 overflow-visible"
              >
                <div className="flex items-end justify-center max-w-full px-1">
                  {actingPlayer.hand.map((cid, idx) => {
                    const legal = legalCardIds.has(cid);
                    return (
                      <BaiTanCard
                        key={cid}
                        cardId={cid}
                        trumpSuit={state.trumpSuit}
                        size="hand"
                        legal={legal}
                        selected={selectedCardId === cid}
                        hinted={hintCardId === cid}
                        disabled={!legal || isSubmitting}
                        onClick={() =>
                          setSelectedCardId((prev) => (prev === cid ? null : cid))
                        }
                        onDoubleClick={() => handlePlayCard(cid)}
                        className={idx === 0 ? '' : handOverlapClass}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Thumb-Friendly Action Bar */}
            <div
              data-ui-slot="controls"
              data-ui-label="Thanh Thao Tác"
              className="flex items-center justify-center gap-1.5 min-[740px]:gap-2.5 w-full max-w-2xl"
            >
              {isMyTurnNow && (
                <button
                  type="button"
                  onClick={handleSmartHint}
                  title="Gợi ý lá tấn/đỡ thông minh"
                  className="inline-flex items-center gap-1 px-2 min-[740px]:px-3 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-amber-300 hover:bg-amber-200 border border-amber-100 text-slate-950 font-black text-[11px] min-[740px]:text-xs [@media(min-height:520px)]:text-sm shadow-md active:scale-95 transition cursor-pointer whitespace-nowrap"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                  <span>Gợi ý</span>
                </button>
              )}

              <button
                type="button"
                disabled={
                  selectedCardId === null ||
                  !legalCardIds.has(selectedCardId) ||
                  isSubmitting
                }
                onClick={() => {
                  if (selectedCardId !== null) handlePlayCard(selectedCardId);
                }}
                className={`inline-flex items-center gap-1.5 px-3 min-[740px]:px-6 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-[#FF6B8B] via-[#FF856D] to-[#F59E0B] hover:brightness-105 disabled:opacity-40 disabled:grayscale disabled:cursor-not-allowed text-white font-black text-[11px] min-[740px]:text-xs [@media(min-height:520px)]:text-sm shadow-lg active:scale-95 transition cursor-pointer arcade-btn-3d whitespace-nowrap ${
                  hintAction === 'ATTACK_CARD' || hintAction === 'DEFEND_CARD'
                    ? 'ring-2 ring-amber-200 animate-pulse'
                    : ''
                }`}
              >
                {isMyDefendTurn ? (
                  <>
                    <Shield className="w-4 h-4" />
                    <span>🛡️ Đỡ Bài</span>
                  </>
                ) : (
                  <>
                    <Swords className="w-4 h-4" />
                    <span>⚔️ Tấn Bài</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!canEndBout || isSubmitting}
                onClick={() =>
                  void dispatchAction({
                    type: 'END_BOUT',
                    playerId: actingPlayer.id,
                  })
                }
                className={`inline-flex items-center gap-1 px-2.5 min-[740px]:px-5 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-[11px] min-[740px]:text-xs [@media(min-height:520px)]:text-sm shadow-md active:scale-95 transition cursor-pointer arcade-btn-3d whitespace-nowrap ${
                  hintAction === 'END_BOUT' ? 'ring-2 ring-amber-200 animate-pulse' : ''
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Thôi Tấn</span>
              </button>

              <button
                type="button"
                disabled={!isMyDefendTurn || isSubmitting}
                onClick={() =>
                  void dispatchAction({
                    type: 'TAKE_CARDS',
                    playerId: actingPlayer.id,
                  })
                }
                className={`inline-flex items-center gap-1 px-2.5 min-[740px]:px-5 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-rose-100 hover:bg-rose-200 disabled:opacity-40 disabled:cursor-not-allowed text-rose-700 font-black text-[11px] min-[740px]:text-xs [@media(min-height:520px)]:text-sm shadow-sm active:scale-95 transition cursor-pointer whitespace-nowrap ${
                  hintAction === 'TAKE_CARDS' ? 'ring-2 ring-amber-300 animate-pulse' : ''
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                <span>😅 Ôm Bài</span>
              </button>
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
                aria-label="Đóng"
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
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Nhắn tin..."
                    maxLength={240}
                    className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400"
                  />
                  <button
                    type="submit"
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

      {/* ROUND OVER CELEBRATION MODAL */}
      {state.phase === 'round_over' && (
        <div className="fixed inset-0 z-50 bg-[#2D1B2E]/70 flex items-center justify-center p-2.5 sm:p-4">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 text-center shadow-2xl border-4 border-amber-200 animate-pop-in space-y-3 sm:space-y-4">
            <div className="flex items-center justify-center gap-3">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-emerald-500 flex items-center justify-center text-white shadow-lg shrink-0">
                <Trophy className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
              <div className="text-left">
                <div className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-amber-600">
                  Kết Thúc Vòng {state.round}
                </div>
                <h2 className="text-base sm:text-xl font-black text-[#2D1B2E]">
                  {state.winReason ?? 'Hoàn thành ván Bài Tấn!'}
                </h2>
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              {[...state.players]
                .sort((a, b) => a.hand.length - b.hand.length)
                .map((p, idx) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between px-3 py-2 rounded-2xl border ${
                      p.id === state.winnerId
                        ? 'bg-amber-50 border-amber-300 font-black'
                        : 'bg-[#FFFDFB] border-rose-100 font-bold'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                      <span>{p.id === state.winnerId ? '👑' : `#${idx + 1}`}</span>
                      <span>{getAvatarById(p.avatarId).emoji}</span>
                      <span className="truncate">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-xs sm:text-sm">
                      <span className="text-[11px] text-slate-400">
                        {p.hand.length === 0 ? 'Hết bài!' : `còn ${p.hand.length} lá`}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 font-black">
                        ⭐ {state.scores[p.id] ?? 0}
                      </span>
                    </div>
                  </div>
                ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  void dispatchAction({
                    type: 'NEXT_ROUND',
                    playerId: actingPlayer.id,
                  })
                }
                className="flex-1 min-w-[140px] py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Ván Tiếp Theo (Vòng {state.round + 1})
              </button>

              {isHost && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  className="px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Sảnh chờ
                </button>
              )}

              <button
                type="button"
                onClick={onLeave}
                className="px-3.5 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                Thoát
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK RULES MODAL */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/65 flex items-center justify-center p-3"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[88dvh] overflow-y-auto p-5 shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg text-[#2D1B2E]">
                📖 Luật Bài Tấn (Tấn &amp; Đỡ)
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Chia 8 lá &amp; Chất Chưởng (★)</strong>: Lá dưới cùng của Nọc được lật ngửa để chọn <strong>Chất Chưởng</strong> (và là lá cuối cùng được bốc). Thứ tự lá bài: <strong>2 nhỏ nhất → A lớn nhất</strong>.
              </li>
              <li>
                <strong>⚔️ Tấn &amp; Tấn thêm</strong>: Người Tấn đánh bất kỳ lá nào. Sau khi đối thủ đỡ, bạn có thể <strong>Tấn thêm</strong> bất kỳ lá nào <strong>cùng số</strong> với các lá đã có trên bàn (tối đa 6 lá), hoặc bấm <em>Thôi Tấn</em>!
              </li>
              <li>
                <strong>🛡️ Đỡ bài &amp; 😅 Ôm bài</strong>: Người Thủ đỡ bằng lá <strong>cùng chất lớn hơn</strong>, hoặc dùng <strong>Chất Chưởng (★)</strong> chặn lá khác chất! Nếu đỡ hết → bốc bù đủ 8 lá và đổi lượt tấn. Không đỡ nổi → <em>Ôm Bài</em> (ôm hết bài trên bàn vào tay, người Tấn tiếp tục giữ lượt!).
              </li>
              <li>
                <strong>🏆 Chiến thắng</strong>: Khi Nọc đã hết bài (0 lá), ai đánh hết bài trên tay đầu tiên sẽ thắng ngay!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
