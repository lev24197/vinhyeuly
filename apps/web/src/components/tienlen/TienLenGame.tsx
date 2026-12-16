import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  canBeatCombo,
  classifyCombo,
  formatCardLabel,
  getAvatarById,
  getCardRank,
  getCardSuit,
  getNextTienLenBotAction,
  getTienLenCardInfo,
  getTienLenCurrentPlayer,
  getTienLenPlayer,
  isTienLenChatHeoMove,
  sortCardsByGroups,
  sortCardsByValue,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TienLenAction,
  type TienLenCombo,
  type TienLenState,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  Crown,
  Eye,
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
  SkipForward,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameTable3DBackdrop } from '../../three';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GraphicsQualityToggle } from '../shared';

export interface TienLenGameProps {
  snapshot: RoomSnapshot;
  state: TienLenState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: TienLenAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function playTienLenSfx(kind: 'card' | 'hit' | 'pass' | 'win' | 'reaction'): void {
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
  } else if (kind === 'pass') {
    sm.playAlert();
  } else if (kind === 'win') {
    sm.playWin();
  } else {
    sm.playReaction();
  }
}

function getRankMedal(rank: number): string {
  switch (rank) {
    case 1:
      return '🥇 Nhất';
    case 2:
      return '🥈 Nhì';
    case 3:
      return '🥉 Ba';
    default:
      return '😅 Bét';
  }
}

interface PlayingCardProps {
  cardId: number;
  selected?: boolean;
  required?: boolean;
  size: 'table' | 'hand';
  disabled?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
  className?: string;
}

function PlayingCard({
  cardId,
  selected = false,
  required = false,
  size,
  disabled = false,
  onClick,
  style,
  className = '',
}: PlayingCardProps) {
  const info = getTienLenCardInfo(cardId);
  const colorClass = info.isRed ? 'text-rose-600' : 'text-slate-900';

  if (size === 'table') {
    return (
      <div
        style={style}
        className={`relative bg-white rounded-lg [@media(min-height:520px)]:rounded-xl border shadow-lg select-none flex flex-col justify-between p-1 [@media(min-height:520px)]:p-1.5 transition-transform duration-200 ${
          info.isPig ? 'border-amber-400 bg-gradient-to-b from-white to-amber-50/60' : 'border-slate-200'
        } w-[44px] h-[60px] [@media(min-height:520px)]:w-[64px] [@media(min-height:520px)]:h-[90px] [@media(min-height:640px)_and_(min-width:768px)]:w-[74px] [@media(min-height:640px)_and_(min-width:768px)]:h-[104px] ${className}`}
      >
        <div className={`flex flex-col items-center leading-none w-fit ${colorClass}`}>
          <span className="font-black text-xs [@media(min-height:520px)]:text-base [@media(min-height:640px)_and_(min-width:768px)]:text-lg tracking-tight">
            {info.rankLabel}
          </span>
          <span className="text-[11px] [@media(min-height:520px)]:text-sm -mt-0.5">{info.suitSymbol}</span>
        </div>
        <div
          className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass} opacity-85`}
        >
          <span className="text-xl [@media(min-height:520px)]:text-3xl [@media(min-height:640px)_and_(min-width:768px)]:text-4xl translate-y-1">
            {info.suitSymbol}
          </span>
        </div>
        {info.isPig && (
          <span className="absolute top-0.5 right-0.5 text-[9px] [@media(min-height:520px)]:text-[11px] leading-none">
            🐷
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
      style={style}
      aria-pressed={selected}
      aria-label={`Lá ${info.label}`}
      className={`relative bg-white rounded-lg [@media(min-height:520px)]:rounded-xl border text-left select-none touch-manipulation transition-all duration-150 flex flex-col justify-between p-1 [@media(min-height:520px)]:p-1.5 focus:outline-none ${
        selected
          ? '-translate-y-2.5 [@media(min-height:520px)]:-translate-y-4 ring-2 ring-amber-400 border-amber-400 shadow-[0_8px_18px_rgba(251,191,36,0.45)] z-20'
          : 'border-slate-300 shadow-md hover:-translate-y-1.5 active:scale-95'
      } ${
        info.isPig && !selected
          ? 'bg-gradient-to-b from-white to-amber-50/70 border-amber-300'
          : ''
      } ${
        disabled ? 'cursor-default' : 'cursor-pointer'
      } w-[50px] h-[68px] [@media(min-width:760px)_and_(max-height:519px)]:w-[56px] [@media(min-width:760px)_and_(max-height:519px)]:h-[70px] [@media(min-height:520px)]:w-[66px] [@media(min-height:520px)]:h-[94px] [@media(min-height:640px)_and_(min-width:768px)]:w-[80px] [@media(min-height:640px)_and_(min-width:768px)]:h-[116px] shrink-0 ${className}`}
    >
      <div className={`flex flex-col items-center leading-none w-fit ${colorClass}`}>
        <span className="font-black text-[13px] [@media(min-height:520px)]:text-base [@media(min-height:640px)_and_(min-width:768px)]:text-lg tracking-tight">
          {info.rankLabel}
        </span>
        <span className="text-xs [@media(min-height:520px)]:text-sm -mt-0.5">{info.suitSymbol}</span>
      </div>

      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass} opacity-80`}
      >
        <span className="text-xl [@media(min-height:520px)]:text-3xl [@media(min-height:640px)_and_(min-width:768px)]:text-4xl translate-y-1.5">
          {info.suitSymbol}
        </span>
      </div>

      {info.isPig && (
        <span
          className="absolute top-0.5 right-0.5 text-[9px] [@media(min-height:520px)]:text-[11px] leading-none"
          title="Heo (2)"
        >
          🐷
        </span>
      )}

      {required && (
        <span
          className="absolute bottom-0.5 right-0.5 px-1 py-0.5 rounded bg-amber-400 text-[#2D1B2E] font-black text-[8px] [@media(min-height:520px)]:text-[9px] leading-none shadow-xs animate-pulse"
          title="Phải đánh kèm lá này ở lượt đầu!"
        >
          ★
        </span>
      )}
    </button>
  );
}

export function TienLenGame({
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
}: TienLenGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const currentPlayer = getTienLenCurrentPlayer(state);

  // Local hot-seat: automatically follow active human player
  const humanPlayers = useMemo(
    () => state.players.filter((p) => !p.isBot),
    [state.players]
  );
  const isMultiHumanLocal = mode === 'local' && humanPlayers.length >= 2;

  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (!currentPlayer.isBot && !currentPlayer.finished) {
      return currentPlayer.id;
    }
    const firstHuman = humanPlayers.find((p) => !p.finished) ?? humanPlayers[0];
    return firstHuman ? firstHuman.id : myPlayerId;
  }, [mode, myPlayerId, currentPlayer, humanPlayers]);

  const actingPlayer = getTienLenPlayer(state, actingPlayerId) ?? state.players[0];
  const isMyTurn =
    state.phase === 'playing' &&
    currentPlayer.id === actingPlayerId &&
    !actingPlayer.finished;

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [sortMode, setSortMode] = useState<'value' | 'suit' | 'groups'>('value');
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [comboRibbon, setComboRibbon] = useState<{ id: string; text: string } | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatTab, setChatTab] = useState<'chat' | 'logs'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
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
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ribbonTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Track fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Local hot-seat privacy shield when switching between 2+ human players
  useEffect(() => {
    if (isMultiHumanLocal && actingPlayerId !== prevLocalHumanRef.current) {
      prevLocalHumanRef.current = actingPlayerId;
      if (state.phase === 'playing') {
        setHotSeatConcealedFor(actingPlayerId);
      }
      setSelectedIds([]);
    }
  }, [isMultiHumanLocal, actingPlayerId, state.phase]);

  // Clear stale selections whenever hand changes or new round starts
  useEffect(() => {
    const handSet = new Set(actingPlayer?.hand ?? []);
    setSelectedIds((prev) => prev.filter((cid) => handSet.has(cid)));
  }, [actingPlayer?.hand, state.round]);

  // Sound effects & celebratory 1.4s combo ribbon on big plays
  useEffect(() => {
    const key = `${state.round}_${state.turnCount}`;
    if (key === lastTurnKeyRef.current) return;
    lastTurnKeyRef.current = key;
    setHintToast(null);

    let ribbonText: string | null = null;
    if (state.lastBanner && state.lastBanner.includes('CHẶT')) {
      ribbonText = '🔥 HÀNG CHẶT HEO!';
    } else if (state.tableCombo?.type === 'four_of_kind') {
      ribbonText = '⚡ TỨ QUÝ!';
    } else if (state.tableCombo?.type === 'double_seq') {
      ribbonText = `🔥 ${Math.floor(state.tableCombo.length / 2)} ĐÔI THÔNG!`;
    } else if (state.tableCombo?.type === 'straight' && state.tableCombo.length >= 5) {
      ribbonText = `🌟 SẢNH DÀI ${state.tableCombo.length} LÁ!`;
    }
    if (ribbonText) {
      setComboRibbon({ id: key, text: ribbonText });
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
      ribbonTimerRef.current = setTimeout(() => setComboRibbon(null), 1450);
    }

    if (state.lastBanner) {
      playTienLenSfx('hit');
    } else if (state.tableCards.length > 0) {
      playTienLenSfx('card');
    }
  }, [state.round, state.turnCount, state.lastBanner, state.tableCards.length]);

  // Victory confetti & win sound on round_over
  useEffect(() => {
    if (state.phase === 'round_over' && lastPhaseRef.current !== 'round_over') {
      playTienLenSfx('win');
      try {
        confetti({
          particleCount: state.instantWin ? 140 : 95,
          spread: 80,
          origin: { y: 0.55 },
          colors: ['#FF6B8B', '#FBBF24', '#34D399', '#60A5FA', '#FF9A76'],
        });
      } catch {
        // ignore in headless browsers
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase, state.instantWin]);

  // Track unread chat count when drawer is closed
  useEffect(() => {
    if (showChatDrawer) {
      setUnreadChatCount(0);
      lastChatCountRef.current = snapshot.chat.length;
      return;
    }
    if (snapshot.chat.length > lastChatCountRef.current) {
      const diff = snapshot.chat.length - lastChatCountRef.current;
      setUnreadChatCount((c) => c + diff);
    }
    lastChatCountRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChatDrawer]);

  // Scroll chat to bottom when open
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
    playTienLenSfx('reaction');
    setFloatingReactions((prev) => [...prev, ...fresh]);

    const timer = setTimeout(() => {
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    return () => clearTimeout(timer);
  }, [snapshot.recentReactions]);

  // Clean up all timers on unmount
  useEffect(() => {
    return () => {
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Ordered hand according to sortMode (Rank / Suit / Groups)
  const displayHand = useMemo(() => {
    const raw = actingPlayer?.hand ?? [];
    if (sortMode === 'groups') return sortCardsByGroups(raw);
    if (sortMode === 'suit') {
      return [...raw].sort((a, b) => {
        const sDiff = getCardSuit(a) - getCardSuit(b);
        return sDiff !== 0 ? sDiff : getCardRank(a) - getCardRank(b);
      });
    }
    return sortCardsByValue(raw);
  }, [actingPlayer?.hand, sortMode]);

  // Opponents positioned clockwise around top bar
  const opponents = useMemo(() => {
    const myIdx = state.players.findIndex((p) => p.id === actingPlayerId);
    if (myIdx < 0) return state.players.slice(1);
    const ordered = [];
    for (let step = 1; step < state.players.length; step++) {
      ordered.push(state.players[(myIdx + step) % state.players.length]);
    }
    return ordered;
  }, [state.players, actingPlayerId]);

  // Live combo validation for selected cards
  const selectionStatus = useMemo<{
    combo: TienLenCombo | null;
    canPlay: boolean;
    tone: 'valid' | 'warn' | 'invalid' | 'idle';
    message: string;
  }>(() => {
    if (selectedIds.length === 0) {
      if (!isMyTurn) {
        return { combo: null, canPlay: false, tone: 'idle', message: '' };
      }
      if (state.requiredFirstCardId !== null) {
        return {
          combo: null,
          canPlay: false,
          tone: 'idle',
          message: `Lượt đầu: chọn bộ kèm ${formatCardLabel(state.requiredFirstCardId)}`,
        };
      }
      return {
        combo: null,
        canPlay: false,
        tone: 'idle',
        message: state.tableCombo
          ? `Cần chặn ${state.tableCombo.label} hoặc Bỏ lượt`
          : 'Bàn trống — chọn bài để đánh tự do!',
      };
    }

    const combo = classifyCombo(selectedIds);
    if (!combo) {
      return {
        combo: null,
        canPlay: false,
        tone: 'invalid',
        message: 'Chưa hợp lệ',
      };
    }

    if (
      state.requiredFirstCardId !== null &&
      !combo.cards.includes(state.requiredFirstCardId)
    ) {
      return {
        combo,
        canPlay: false,
        tone: 'warn',
        message: `${combo.label} — Cần kèm ${formatCardLabel(state.requiredFirstCardId)}`,
      };
    }

    if (state.tableCombo && !canBeatCombo(combo, state.tableCombo)) {
      return {
        combo,
        canPlay: false,
        tone: 'warn',
        message: `${combo.label} — Chưa chặn được ${state.tableCombo.label}`,
      };
    }

    const chatHeo = isTienLenChatHeoMove(combo, state.tableCombo);
    return {
      combo,
      canPlay: isMyTurn,
      tone: 'valid',
      message: chatHeo ? `🔥 Chặt Heo: ${combo.label} ✅` : `${combo.label} ✅`,
    };
  }, [selectedIds, isMyTurn, state.requiredFirstCardId, state.tableCombo]);

  const showToast = useCallback((msg: string) => {
    setToastError(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastError(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const dispatchAction = useCallback(
    async (action: TienLenAction) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      try {
        if (action.type === 'PASS_TURN') {
          playTienLenSfx('pass');
        }
        const res = await onAction(action);
        if (!res.ok && res.error) {
          showToast(res.error);
        } else if (action.type === 'PLAY_CARDS') {
          setSelectedIds([]);
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [isSubmitting, onAction, showToast]
  );

  const handleToggleCard = (cardId: number) => {
    if (state.phase !== 'playing') return;
    setSelectedIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const handlePlaySelected = useCallback(() => {
    if (!selectionStatus.canPlay || selectedIds.length === 0) return;
    void dispatchAction({
      type: 'PLAY_CARDS',
      playerId: actingPlayerId,
      cardIds: selectedIds,
    });
  }, [selectionStatus.canPlay, selectedIds, dispatchAction, actingPlayerId]);

  const handlePass = useCallback(() => {
    if (!isMyTurn || !state.tableCombo) return;
    setSelectedIds([]);
    setHintToast(null);
    void dispatchAction({ type: 'PASS_TURN', playerId: actingPlayerId });
  }, [isMyTurn, state.tableCombo, dispatchAction, actingPlayerId]);

  // On-demand 1-tap Smart Hint (computed ONLY on click — zero render overhead!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurn || state.phase !== 'playing') return;
    const simulatedState: TienLenState = {
      ...state,
      players: state.players.map((p) =>
        p.id === actingPlayerId ? { ...p, isBot: true } : p
      ),
    };
    const suggested = getNextTienLenBotAction(simulatedState);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);

    if (suggested?.type === 'PLAY_CARDS' && suggested.cardIds.length > 0) {
      setSelectedIds(suggested.cardIds);
      const combo = classifyCombo(suggested.cardIds);
      const cardsText = suggested.cardIds.map((id) => formatCardLabel(id)).join(' ');
      setHintToast(
        `💡 Gợi ý: Đánh ${combo ? `${combo.label} (${cardsText})` : cardsText}`
      );
    } else {
      setSelectedIds([]);
      setHintToast('💡 Gợi ý: Nên Bỏ Lượt để giữ bài lớn!');
    }
    hintTimerRef.current = setTimeout(() => setHintToast(null), 3400);
  }, [isMyTurn, state, actingPlayerId]);

  const handleNextRound = () => {
    void dispatchAction({ type: 'NEXT_ROUND', playerId: actingPlayerId });
  };

  // Keyboard shortcuts on desktop (Escape closes modals/drawer or clears selection; Enter plays)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRulesModal) {
          setShowRulesModal(false);
          return;
        }
        if (showChatDrawer) {
          setShowChatDrawer(false);
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape' && selectedIds.length > 0) {
        setSelectedIds([]);
      } else if (e.key === 'Enter' && selectionStatus.canPlay && selectedIds.length > 0) {
        handlePlaySelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRulesModal, showChatDrawer, selectedIds.length, selectionStatus.canPlay, handlePlaySelected]);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if unsupported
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
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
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

  const lastPlayerObj = state.lastPlayedBy
    ? getTienLenPlayer(state, state.lastPlayedBy)
    : undefined;

  const isConcealed =
    isMultiHumanLocal && hotSeatConcealedFor === actingPlayerId && state.phase === 'playing';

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
            aria-label="Rời phòng Tiến Lên Miền Nam"
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-xs sm:text-sm md:text-base text-[#2D1B2E] truncate">
              <span className="min-[740px]:hidden">🎴 Tiến Lên</span>
              <span className="hidden min-[740px]:inline">🎴 Tiến Lên Miền Nam</span>
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-600 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 shrink-0">
              Vòng {state.round}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {mode === 'local' && actingPlayer && (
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
              onClick={handleCopyInvite}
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
            title="Luật Tiến Lên Miền Nam"
            aria-label="Mở luật chơi Tiến Lên Miền Nam"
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

      {/* Smart Hint Toast */}
      {hintToast && !toastError && (
        <div className="pointer-events-none fixed top-12 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-2xl bg-emerald-950/95 border border-amber-300/80 text-amber-100 font-black text-xs shadow-xl anim-tile-pop max-w-[90vw] truncate">
          {hintToast}
        </div>
      )}

      {/* Warm Pastel Outer Frame -> Luxury Deep-Emerald 3D Felt Card Table */}
      <main className="flex-1 min-h-0 p-1 [@media(min-height:520px)]:p-2.5 bg-gradient-to-b from-[#FFF3EC] to-[#FFE7E2] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-0.5 [@media(min-height:520px)]:gap-2 p-1.5 [@media(min-height:520px)]:p-3 relative overflow-hidden rounded-2xl [@media(min-height:520px)]:rounded-3xl border-2 [@media(min-height:520px)]:border-4 border-[#F7C5B8] shadow-[inset_0_2px_24px_rgba(0,0,0,0.45),0_8px_24px_rgba(45,27,46,0.12)]">
          <GameTable3DBackdrop
            preset="casino_emerald"
            celebrate={state.phase === 'round_over'}
            className="z-0"
          />
          {/* Subtle Decorative Inner Gold Felt Trim */}
          <div className="pointer-events-none absolute inset-1 [@media(min-height:520px)]:inset-2.5 z-[1] rounded-xl [@media(min-height:520px)]:rounded-2xl border border-amber-200/20" />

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

          {/* TOP OPPONENT BAR */}
          <div
            data-ui-slot="opponent"
            data-ui-label="Khu Đối Thủ"
            className="relative z-10 shrink-0 flex items-center justify-center gap-1.5 [@media(min-height:520px)]:gap-3 flex-wrap"
          >
            {opponents.map((opp) => {
              const isTurn =
                state.phase === 'playing' && currentPlayer.id === opp.id && !opp.finished;
              const hasPassed = state.passedPlayerIds.includes(opp.id);
              const avatar = getAvatarById(opp.avatarId);
              const score = state.scores[opp.id] ?? 0;

              return (
                <div
                  key={opp.id}
                  className={`flex items-center gap-1.5 [@media(min-height:520px)]:gap-2.5 px-2 [@media(min-height:520px)]:px-3 py-0.5 [@media(min-height:520px)]:py-1.5 rounded-xl [@media(min-height:520px)]:rounded-2xl border transition-all ${
                    isTurn
                      ? 'bg-emerald-950/75 border-amber-400 ring-2 ring-amber-400/70 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                      : hasPassed
                      ? 'bg-black/25 border-white/10 opacity-65'
                      : 'bg-black/30 border-white/15'
                  }`}
                >
                  <div
                    className="w-6 h-6 [@media(min-height:520px)]:w-9 [@media(min-height:520px)]:h-9 rounded-full flex items-center justify-center text-sm [@media(min-height:520px)]:text-xl shadow-xs shrink-0"
                    style={{ backgroundColor: avatar.bgColor }}
                  >
                    {avatar.emoji}
                  </div>
                  <div className="min-w-0 leading-tight">
                    <div className="flex items-center gap-1">
                      <span className="font-black text-[11px] [@media(min-height:520px)]:text-xs text-white truncate max-w-[85px] sm:max-w-[125px]">
                        {opp.name}
                      </span>
                      {opp.isBot && (
                        <span className="text-[9px] font-black px-1 rounded bg-white/15 text-emerald-200">
                          BOT
                        </span>
                      )}
                      <span className="text-[10px] font-extrabold text-amber-300">
                        ⭐{score}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {opp.finished && opp.finishRank !== null ? (
                        <span className="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-amber-400 text-[#2D1B2E]">
                          {getRankMedal(opp.finishRank)}
                        </span>
                      ) : (
                        <span className="text-[10px] [@media(min-height:520px)]:text-[11px] font-extrabold text-emerald-100">
                          🃏 {opp.hand.length} lá
                        </span>
                      )}

                      {hasPassed && !opp.finished && (
                        <span className="text-[9px] sm:text-[10px] font-black px-1.5 rounded bg-rose-500/80 text-white">
                          Bỏ lượt
                        </span>
                      )}

                      {isTurn && (
                        <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-black text-amber-300 animate-pulse">
                          ● Đang đánh
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* CENTER TABLE FELT: Current Played Combo + Callout Banner (Zero Overlap!) */}
          <div
            data-ui-slot="table"
            data-ui-label="Sân Bài Giữa"
            className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center gap-1 [@media(min-height:520px)]:gap-2 px-2 overflow-hidden"
          >
            {/* Dramatic 1.4s Combo Callout Ribbon (zero backdrop-filter!) */}
            {comboRibbon && (
              <div
                key={comboRibbon.id}
                className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 text-white font-black text-xs [@media(min-height:520px)]:text-sm tracking-wide shadow-[0_0_24px_rgba(245,158,11,0.75)] border border-amber-200 whitespace-nowrap"
              >
                {comboRibbon.text}
              </div>
            )}
            {/* Juicy Callout Pill on tall viewports (inlined beside combo pill on short phones!) */}
            {state.lastBanner && (
              <div
                key={`${state.turnCount}_${state.lastBanner}`}
                className="hidden [@media(min-height:520px)]:block animate-pop-in px-5 py-1 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-sm md:text-base tracking-wide shadow-[0_0_24px_rgba(251,146,60,0.7)] border border-amber-200"
              >
                {state.lastBanner}
              </div>
            )}

            {/* Played Cards Fan OR Empty Table Prompt */}
            {state.tableCards.length > 0 && state.tableCombo ? (
              <div className="flex flex-col items-center gap-0.5 [@media(min-height:520px)]:gap-1.5">
                <div className="flex items-center justify-center py-0.5">
                  {state.tableCards.map((cid, idx) => {
                    const mid = (state.tableCards.length - 1) / 2;
                    const angle = (idx - mid) * 3;
                    const fromMe = state.lastPlayedBy === actingPlayerId;
                    return (
                      <div
                        key={`${state.round}_${state.turnCount}_${cid}`}
                        style={{ animationDelay: `${idx * 55}ms` }}
                        className={`${
                          idx === 0 ? '' : '-ml-3 [@media(min-height:520px)]:-ml-4'
                        } ${fromMe ? 'anim-card-from-bottom' : 'anim-card-from-top'}`}
                      >
                        <PlayingCard
                          cardId={cid}
                          size="table"
                          style={{ transform: `rotate(${angle}deg)` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  {state.lastBanner && (
                    <span className="inline-flex [@media(min-height:520px)]:hidden animate-pop-in px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-[10px] border border-amber-200">
                      {state.lastBanner}
                    </span>
                  )}
                  <div
                    key={`tl_combo_${state.round}_${state.turnCount}`}
                    className="anim-tile-pop px-2.5 py-0.5 rounded-full bg-black/40 border border-amber-300/30 text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-emerald-100 flex items-center gap-1.5"
                  >
                    {lastPlayerObj && (
                      <span>
                        {getAvatarById(lastPlayerObj.avatarId).emoji} {lastPlayerObj.name}
                      </span>
                    )}
                    <span className="text-amber-300">• {state.tableCombo.label}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="px-4 py-1.5 [@media(min-height:520px)]:px-6 [@media(min-height:520px)]:py-3.5 rounded-2xl border border-dashed border-emerald-200/30 bg-black/15 text-center">
                <div className="text-xs [@media(min-height:520px)]:text-sm font-black text-emerald-100/90 flex items-center justify-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 [@media(min-height:520px)]:w-4 [@media(min-height:520px)]:h-4 text-amber-300" />
                  {state.requiredFirstCardId !== null
                    ? `Vòng 1 — Phải đánh kèm ${formatCardLabel(state.requiredFirstCardId)}`
                    : 'Bàn trống — Đánh tự do!'}
                </div>
                <div className="text-[10px] [@media(min-height:520px)]:text-xs font-bold text-emerald-200/75 mt-0.5">
                  Lượt của {getAvatarById(currentPlayer.avatarId).emoji} {currentPlayer.name}
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM PLAYER AREA: Status + Live Combo Pill + Fanned Hand + Thumb Action Bar */}
          <div className="relative z-10 shrink-0 flex flex-col items-center gap-1 [@media(min-height:520px)]:gap-2">
            {/* Identity + Live Combo Validity Pill + Non-Overlapping Quick Reactions */}
            <div className="w-full max-w-4xl flex items-center justify-between gap-1.5 px-1">
              <div
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] [@media(min-height:520px)]:text-xs font-black transition min-w-0 ${
                  isMyTurn
                    ? 'bg-amber-400 text-[#2D1B2E] border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.55)]'
                    : 'bg-black/35 text-emerald-100 border-white/15'
                }`}
              >
                <span>{getAvatarById(actingPlayer.avatarId).emoji}</span>
                <span className="truncate max-w-[80px] sm:max-w-[130px]">
                  {actingPlayer.name}
                </span>
                <span className={isMyTurn ? 'text-[#2D1B2E]/80' : 'text-amber-300'}>
                  ⭐{state.scores[actingPlayer.id] ?? 0}
                </span>
                {actingPlayer.finished && actingPlayer.finishRank !== null ? (
                  <span className="px-1 rounded bg-white/80 text-[#2D1B2E]">
                    {getRankMedal(actingPlayer.finishRank)}
                  </span>
                ) : state.passedPlayerIds.includes(actingPlayer.id) ? (
                  <span className="px-1 rounded bg-rose-500 text-white text-[10px]">
                    Bỏ lượt
                  </span>
                ) : isMyTurn ? (
                  <span className="hidden sm:inline">• Lượt bạn!</span>
                ) : null}
              </div>

              {/* Live Combo Validity Pill */}
              {selectionStatus.message && (
                <div
                  className={`px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] [@media(min-height:520px)]:text-xs font-black border transition truncate max-w-[50vw] ${
                    selectionStatus.tone === 'valid'
                      ? 'bg-emerald-500 text-white border-emerald-300 shadow-md'
                      : selectionStatus.tone === 'warn'
                      ? 'bg-amber-500 text-white border-amber-300 shadow-sm'
                      : selectionStatus.tone === 'invalid'
                      ? 'bg-rose-500 text-white border-rose-300 shadow-sm'
                      : 'bg-black/35 text-emerald-100 border-white/15'
                  }`}
                >
                  {selectionStatus.message}
                </div>
              )}

              {/* Non-Overlapping Inline Quick Reactions (4 on compact, all 8 on xl) */}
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

            {/* Fanned Hand (Fits 13 cards inside 667px with ZERO horizontal scrollbar & ZERO top lift clip!) */}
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
                  {displayHand.length > 0 ? (
                    displayHand.map((cardId, idx) => (
                      <PlayingCard
                        key={cardId}
                        cardId={cardId}
                        size="hand"
                        selected={selectedIds.includes(cardId)}
                        required={
                          isMyTurn && state.requiredFirstCardId === cardId
                        }
                        disabled={state.phase !== 'playing'}
                        onClick={() => handleToggleCard(cardId)}
                        className={
                          idx === 0
                            ? ''
                            : displayHand.length > 10
                            ? '-ml-3 [@media(min-height:520px)]:-ml-4 [@media(min-height:640px)_and_(min-width:768px)]:-ml-5'
                            : '-ml-2 [@media(min-height:520px)]:-ml-3 [@media(min-height:640px)_and_(min-width:768px)]:-ml-4'
                        }
                      />
                    ))
                  ) : (
                    <div className="h-[64px] [@media(min-height:520px)]:h-[90px] flex items-center justify-center text-emerald-100/90 font-black text-xs sm:text-sm">
                      🎉 Bạn đã đánh hết bài! Đang chờ hoàn tất vòng...
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Thumb-Friendly Action Bar */}
            <div
              data-ui-slot="controls"
              data-ui-label="Thanh Thao Tác"
              className="flex items-center justify-center gap-1 min-[740px]:gap-2 w-full max-w-2xl"
            >
              <button
                type="button"
                onClick={() =>
                  setSortMode((m) =>
                    m === 'value' ? 'suit' : m === 'suit' ? 'groups' : 'value'
                  )
                }
                title="Đổi kiểu xếp bài (Số / Chất / Bộ)"
                aria-label="Đổi kiểu xếp bài trên tay"
                className="inline-flex items-center gap-1 px-2 min-[740px]:px-3 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-white/95 hover:bg-white text-[#2D1B2E] font-extrabold text-[11px] [@media(min-height:520px)]:text-xs shadow-sm border border-rose-100 active:scale-95 transition cursor-pointer whitespace-nowrap"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {sortMode === 'value'
                    ? '🔢 Số'
                    : sortMode === 'suit'
                    ? '♠️ Chất'
                    : '🃏 Bộ'}
                </span>
              </button>

              {isMyTurn && state.phase === 'playing' && (
                <button
                  type="button"
                  onClick={handleSmartHint}
                  title="Gợi ý nước đi tối ưu"
                  aria-label="Gợi ý nước đi tối ưu"
                  className="inline-flex items-center gap-1 px-2 min-[740px]:px-3 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-[#2D1B2E] font-black text-[11px] [@media(min-height:520px)]:text-xs shadow-sm border border-amber-100 active:scale-95 transition cursor-pointer whitespace-nowrap"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-800" />
                  <span>Gợi ý</span>
                </button>
              )}

              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => setSelectedIds([])}
                aria-label="Bỏ chọn các lá bài đang chọn"
                className="inline-flex items-center gap-1 px-2 min-[740px]:px-3.5 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-white/90 hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed text-slate-700 font-extrabold text-[11px] [@media(min-height:520px)]:text-xs shadow-sm active:scale-95 transition cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Bỏ chọn</span>
              </button>

              <button
                type="button"
                disabled={!isMyTurn || !state.tableCombo || isSubmitting}
                onClick={handlePass}
                aria-label="Bỏ lượt đánh"
                className="inline-flex items-center gap-1 px-2.5 min-[740px]:px-4 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-rose-100 hover:bg-rose-200 disabled:opacity-40 disabled:cursor-not-allowed text-rose-700 font-black text-[11px] [@media(min-height:520px)]:text-xs shadow-sm active:scale-95 transition cursor-pointer whitespace-nowrap"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Bỏ lượt</span>
              </button>

              <button
                type="button"
                disabled={!selectionStatus.canPlay || selectedIds.length === 0 || isSubmitting}
                onClick={handlePlaySelected}
                aria-label="Đánh bộ bài đã chọn"
                className="inline-flex items-center gap-1 px-3 min-[740px]:px-6 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-[#FF6B8B] via-[#FF856D] to-[#F59E0B] hover:brightness-105 disabled:opacity-40 disabled:grayscale disabled:cursor-not-allowed text-white font-black text-[11px] min-[740px]:text-xs [@media(min-height:520px)]:text-sm shadow-lg active:scale-95 transition cursor-pointer arcade-btn-3d whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
                <span>Đánh bài!</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* SLIDE-OVER CHAT & LOG DRAWER (Never crushes card fan on 844x390 / 667x375!) */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-40 bg-[#2D1B2E]/55 flex justify-end"
          onClick={() => setShowChatDrawer(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Khung chat và nhật ký Tiến Lên Miền Nam"
            onClick={(e) => e.stopPropagation()}
            className="w-[295px] sm:w-[340px] max-w-[88vw] h-full bg-white shadow-2xl border-l border-rose-200 flex flex-col animate-pop-in"
          >
            {/* Drawer Header */}
            <div className="px-3 py-2.5 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between">
              <span className="font-black text-xs sm:text-sm text-[#2D1B2E] flex items-center gap-1.5">
                <MessageCircleHeart className="w-4 h-4 text-rose-500" />
                Chat & Nhật Ký
              </span>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                aria-label="Đóng khung chat và nhật ký"
                className="p-1 rounded-lg hover:bg-rose-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Reaction Strip */}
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

            {/* Drawer Tabs */}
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
                    placeholder="Nhắn trêu người yêu..."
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

      {/* ROUND OVER CELEBRATION MODAL */}
      {state.phase === 'round_over' && (
        <div className="fixed inset-0 z-50 bg-[#2D1B2E]/70 flex items-center justify-center p-2.5 sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Tổng kết vòng ${state.round} Tiến Lên Miền Nam`}
            className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 text-center shadow-2xl border-4 border-amber-200 animate-pop-in space-y-3 sm:space-y-4"
          >
            <div className="flex items-center justify-center gap-3">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-lg shrink-0">
                {state.instantWin ? (
                  <Crown className="w-7 h-7 sm:w-8 sm:h-8" />
                ) : (
                  <Trophy className="w-7 h-7 sm:w-8 sm:h-8" />
                )}
              </div>
              <div className="text-left">
                <div className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-amber-600">
                  {state.instantWin
                    ? '👑 TỚI TRẮNG NGOẠN MỤC!'
                    : `Kết Thúc Vòng ${state.round}`}
                </div>
                <h2 className="text-lg sm:text-xl font-black text-[#2D1B2E]">
                  {state.winReason ?? 'Hoàn thành ván bài!'}
                </h2>
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              {state.lastRoundResults.map((res) => {
                const p = getTienLenPlayer(state, res.playerId);
                if (!p) return null;
                const avatar = getAvatarById(p.avatarId);
                const totalScore = state.scores[p.id] ?? 0;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between px-3 py-2 rounded-2xl border ${
                      res.rank === 1
                        ? 'bg-amber-50 border-amber-300 font-black'
                        : 'bg-[#FFFDFB] border-rose-100 font-bold'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                      <span className="shrink-0">{getRankMedal(res.rank)}</span>
                      <span>{avatar.emoji}</span>
                      <span className="truncate">{p.name}</span>
                      {res.hadThoiHeo && (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-100 text-rose-600 shrink-0">
                          🐷 Thối Heo
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-xs sm:text-sm">
                      {res.cardsLeft > 0 && (
                        <span className="text-[11px] text-slate-400">
                          còn {res.cardsLeft} lá
                        </span>
                      )}
                      {res.deltaScore > 0 && (
                        <span className="text-emerald-600 font-black">
                          +{res.deltaScore}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 font-black">
                        ⭐ {totalScore}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleNextRound}
                aria-label={`Chơi ván tiếp theo vòng ${state.round + 1}`}
                className="flex-1 min-w-[140px] py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Ván Tiếp Theo (Vòng {state.round + 1})
              </button>

              {isHost && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  aria-label="Quay về sảnh chờ phòng chơi"
                  className="px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Sảnh chờ
                </button>
              )}

              <button
                type="button"
                onClick={onLeave}
                aria-label="Rời phòng Tiến Lên Miền Nam"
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
            role="dialog"
            aria-modal="true"
            aria-label="Luật Tiến Lên Miền Nam Chuẩn"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[88dvh] overflow-y-auto p-5 shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg text-[#2D1B2E]">
                📖 Luật Tiến Lên Miền Nam Chuẩn
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng luật chơi Tiến Lên Miền Nam"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Thứ tự bài</strong>: 3 nhỏ nhất → 4..K → A → <strong>2 (Heo)</strong> lớn nhất. Chất: <strong>♠ &lt; ♣ &lt; ♦ &lt; ♥</strong> (3♠ nhỏ nhất, 2♥ lớn nhất).
              </li>
              <li>
                <strong>Lượt mở màn</strong>: Vòng 1 người giữ lá nhỏ nhất (3♠) đi trước và phải đánh kèm lá đó. Từ Vòng 2 trở đi, người thắng vòng trước đánh tự do!
              </li>
              <li>
                <strong>Các bộ hợp lệ</strong>: Lẻ (Rác), Đôi, Sám cô, Sảnh (từ 3 lá liên tiếp trở lên, <em>không chứa 2</em>), Tứ quý, và Đôi thông (3+ đôi liên tiếp, <em>không chứa 2</em>).
              </li>
              <li>
                <strong>🔥 Luật Chặt Heo (+1 điểm thưởng)</strong>:
                <br />• <strong>3 đôi thông</strong> chặt được 1 lá 2 (hoặc 3 đôi thông nhỏ hơn).
                <br />• <strong>Tứ quý</strong> chặt được 1 lá 2, đôi 2, 3 đôi thông, hoặc tứ quý nhỏ hơn.
                <br />• <strong>4 đôi thông</strong> chặt được 1 lá 2, đôi 2, 3 đôi thông, tứ quý, hoặc 4 đôi thông nhỏ hơn!
              </li>
              <li>
                <strong>👑 Tới Trắng (+5 điểm)</strong>: Thắng ngay khi chia bài nếu có Sảnh Rồng (3–A), 6 đôi, 5 đôi thông, hoặc Tứ quý 2!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
