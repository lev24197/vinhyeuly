import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  TIENLENMB_PIG_RANK,
  TIENLENMB_SUIT_SYMBOLS,
  canBeatTienLenMBCombo,
  classifyTienLenMBCombo,
  formatTienLenMBCardLabel,
  getAvatarById,
  getNextTienLenMBBotAction,
  getTienLenMBCardInfo,
  getTienLenMBCurrentPlayer,
  getTienLenMBPlayer,
  isTienLenMBChatHeo,
  sortTienLenMBCards,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TienLenMBAction,
  type TienLenMBCombo,
  type TienLenMBState,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  Crown,
  HelpCircle,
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
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameChromeV3, PlayingCardV3 } from '../shared';

export interface TienLenMBGameProps {
  snapshot: RoomSnapshot;
  state: TienLenMBState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: TienLenMBAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

type HandSortMode = 'value' | 'suit' | 'groups';

function sortHandForMode(cards: number[], mode: HandSortMode): number[] {
  if (mode === 'value') return sortTienLenMBCards(cards);
  if (mode === 'suit') {
    return [...cards].sort((a, b) => {
      const ia = getTienLenMBCardInfo(a);
      const ib = getTienLenMBCardInfo(b);
      if (ia.suit !== ib.suit) return ia.suit - ib.suit;
      return ia.rank - ib.rank;
    });
  }
  const rankCounts = new Map<number, number>();
  for (const cid of cards) {
    const r = getTienLenMBCardInfo(cid).rank;
    rankCounts.set(r, (rankCounts.get(r) ?? 0) + 1);
  }
  return [...cards].sort((a, b) => {
    const ia = getTienLenMBCardInfo(a);
    const ib = getTienLenMBCardInfo(b);
    const ca = rankCounts.get(ia.rank) ?? 1;
    const cb = rankCounts.get(ib.rank) ?? 1;
    if (ca !== cb) return cb - ca;
    if (ia.rank !== ib.rank) return ia.rank - ib.rank;
    if (ia.color !== ib.color) return ia.color === 'black' ? -1 : 1;
    return ia.suit - ib.suit;
  });
}

function describeRequirement(
  tableCombo: TienLenMBCombo | null,
  requiredFirstCardId: number | null
): { badge: string; tone: 'emerald' | 'rose' | 'slate' | 'amber' } {
  if (!tableCombo) {
    if (requiredFirstCardId !== null) {
      return {
        badge: `Mở ván: bắt buộc kèm ${formatTienLenMBCardLabel(requiredFirstCardId)}`,
        tone: 'amber',
      };
    }
    return {
      badge: 'Đánh tự do · Đồng Chất (lẻ/sảnh) · Đồng Màu (đôi/sám)',
      tone: 'emerald',
    };
  }

  if (tableCombo.type === 'single') {
    if (tableCombo.maxRank === TIENLENMB_PIG_RANK) {
      return {
        badge: `Chặn Heo ${tableCombo.label}: cần 2 lớn hơn, Tứ Quý hoặc 3 Đôi Thông`,
        tone: 'amber',
      };
    }
    const suitSym =
      tableCombo.suit !== null ? TIENLENMB_SUIT_SYMBOLS[tableCombo.suit] ?? '' : '';
    const isRed = tableCombo.suit === 2 || tableCombo.suit === 3;
    return {
      badge: `Đồng Chất ${suitSym}: cần lá ${suitSym} lớn hơn (hoặc 2${suitSym})`,
      tone: isRed ? 'rose' : 'slate',
    };
  }

  if (tableCombo.type === 'pair') {
    if (tableCombo.maxRank === TIENLENMB_PIG_RANK) {
      return {
        badge:
          tableCombo.color === 'black'
            ? 'Chặn Đôi 2 Đen: cần Đôi 2 Đỏ hoặc Tứ Quý'
            : 'Chặn Đôi 2 Đỏ: cần Tứ Quý!',
        tone: 'amber',
      };
    }
    return {
      badge:
        tableCombo.color === 'red'
          ? 'Đồng Màu ĐỎ (♥♦): cần Đôi Đỏ lớn hơn'
          : 'Đồng Màu ĐEN (♠♣): cần Đôi Đen lớn hơn',
      tone: tableCombo.color === 'red' ? 'rose' : 'slate',
    };
  }

  if (tableCombo.type === 'triple') {
    return {
      badge:
        tableCombo.color === 'red'
          ? 'Sám ĐỎ: cần Sám Đỏ lớn hơn'
          : 'Sám ĐEN: cần Sám Đen lớn hơn',
      tone: tableCombo.color === 'red' ? 'rose' : 'slate',
    };
  }

  if (tableCombo.type === 'straight') {
    const suitSym =
      tableCombo.suit !== null ? TIENLENMB_SUIT_SYMBOLS[tableCombo.suit] ?? '' : '';
    const isRed = tableCombo.suit === 2 || tableCombo.suit === 3;
    return {
      badge: `Sảnh ${tableCombo.length} lá Đồng Chất ${suitSym}: cần cùng chất ${suitSym} lớn hơn`,
      tone: isRed ? 'rose' : 'slate',
    };
  }

  return {
    badge: `Chặn ${tableCombo.label}: cần hàng mạnh hơn`,
    tone: 'amber',
  };
}

function getRankMedal(rank: number): string {
  if (rank === 1) return '🥇 Nhất';
  if (rank === 2) return '🥈 Nhì';
  if (rank === 3) return '🥉 Ba';
  return '😅 Bét';
}

export function TienLenMBGame({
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
}: TienLenMBGameProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [sortMode, setSortMode] = useState<HandSortMode>('value');
  const [busy, setBusy] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);
  const [unreadChat, setUnreadChat] = useState(0);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [comboRibbon, setComboRibbon] = useState<{ id: number; text: string } | null>(null);

  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const seenChatCountRef = useRef(snapshot.chat.length);
  const lastBannerRef = useRef<string | null>(null);
  const lastPhaseRef = useRef(state.phase);
  const lastTurnRef = useRef(state.turnCount);
  const hintTimerRef = useRef<number | null>(null);
  const comboRibbonTimerRef = useRef<number | null>(null);
  const lastRibbonKeyRef = useRef<string>('');

  const me = useMemo(() => getTienLenMBPlayer(state, myPlayerId), [state, myPlayerId]);
  const currentPlayer = useMemo(() => getTienLenMBCurrentPlayer(state), [state]);
  const isMyTurn = state.phase === 'playing' && currentPlayer?.id === myPlayerId;
  const isHost = snapshot.hostId === myPlayerId;
  const isRoundOver = state.phase === 'round_over';
  const isWinner = isRoundOver && state.winnerId === myPlayerId;

  const opponents = useMemo(() => {
    const myIdx = state.players.findIndex((p) => p.id === myPlayerId);
    if (myIdx < 0) return state.players.slice(1);
    const ordered = [];
    for (let offset = 1; offset < state.players.length; offset++) {
      ordered.push(state.players[(myIdx + offset) % state.players.length]);
    }
    return ordered;
  }, [state.players, myPlayerId]);

  const sortedHand = useMemo(
    () => (me ? sortHandForMode(me.hand, sortMode) : []),
    [me, sortMode]
  );

  // Prune selection when hand updates
  useEffect(() => {
    if (!me) {
      setSelectedIds([]);
      return;
    }
    const handSet = new Set(me.hand);
    setSelectedIds((prev) => prev.filter((id) => handSet.has(id)));
  }, [me?.hand]);

  // Sound & confetti cues
  useEffect(() => {
    if (state.turnCount !== lastTurnRef.current) {
      lastTurnRef.current = state.turnCount;
      if (state.tableCards.length > 0) {
        soundManager.playCard();
      }
    }
  }, [state.turnCount, state.tableCards.length]);

  useEffect(() => {
    if (state.lastBanner && state.lastBanner !== lastBannerRef.current) {
      lastBannerRef.current = state.lastBanner;
      if (state.lastBanner.includes('CHẶT') || state.lastBanner.includes('TỚI TRẮNG')) {
        soundManager.playWin();
        void confetti({ particleCount: 45, spread: 70, origin: { y: 0.55 } });
      }
    } else if (!state.lastBanner) {
      lastBannerRef.current = null;
    }
  }, [state.lastBanner]);

  // Dramatic 1.4s Combo Callout Ribbon (zero backdrop-filter!)
  useEffect(() => {
    const key = `${state.roundNumber}_${state.turnCount}_${state.lastBanner ?? ''}_${state.tableCombo?.type ?? ''}_${state.tableCombo?.length ?? 0}`;
    if (key === lastRibbonKeyRef.current) return;
    lastRibbonKeyRef.current = key;

    let text: string | null = null;
    if (state.lastBanner?.includes('TỚI TRẮNG')) {
      text = '👑 TỚI TRẮNG!';
    } else if (state.lastBanner?.includes('CHẶT')) {
      text = '🔥 CHẶT HEO!';
    } else if (state.tableCombo?.type === 'four_of_kind') {
      text = '⚡ TỨ QUÝ!';
    } else if (state.tableCombo?.type === 'double_seq') {
      const pairs = Math.max(3, Math.floor(state.tableCombo.length / 2));
      text = `🔥 ${pairs} ĐÔI THÔNG!`;
    } else if (state.tableCombo?.type === 'straight' && state.tableCombo.length >= 3) {
      text =
        state.tableCombo.length >= 5
          ? `🌟 SẢNH ĐỒNG CHẤT ${state.tableCombo.length} LÁ!`
          : '🌟 SẢNH ĐỒNG CHẤT!';
    }

    if (!text) return;
    if (comboRibbonTimerRef.current !== null) {
      window.clearTimeout(comboRibbonTimerRef.current);
    }
    setComboRibbon({ id: Date.now(), text });
    comboRibbonTimerRef.current = window.setTimeout(() => {
      setComboRibbon(null);
      comboRibbonTimerRef.current = null;
    }, 1400);
  }, [state.roundNumber, state.turnCount, state.lastBanner, state.tableCombo]);

  // Clear hint toast on turn/round/phase change & cleanup timers on unmount
  useEffect(() => {
    setHintToast(null);
  }, [state.turnCount, state.roundNumber, state.phase]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (comboRibbonTimerRef.current !== null) window.clearTimeout(comboRibbonTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (state.phase === 'round_over' && lastPhaseRef.current !== 'round_over') {
      soundManager.playWin();
      if (state.winnerId === myPlayerId) {
        void confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayerId]);

  // Reactions overlay
  useEffect(() => {
    const incoming: ReactionEvent[] = snapshot.recentReactions.filter(
      (r) => !seenReactionIdsRef.current.has(r.id)
    );
    if (incoming.length === 0) return;
    soundManager.playReaction();
    incoming.forEach((r) => {
      seenReactionIdsRef.current.add(r.id);
      const item = {
        id: r.id,
        emoji: r.emoji,
        playerName: r.senderName,
        leftPct: 18 + Math.random() * 64,
      };
      setFloatingReactions((prev) => [...prev.slice(-6), item]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2400);
    });
  }, [snapshot.recentReactions]);

  // Unread chat counter
  useEffect(() => {
    if (showChat) {
      seenChatCountRef.current = snapshot.chat.length;
      setUnreadChat(0);
    } else if (snapshot.chat.length > seenChatCountRef.current) {
      setUnreadChat((prev) => prev + (snapshot.chat.length - seenChatCountRef.current));
      seenChatCountRef.current = snapshot.chat.length;
    }
  }, [snapshot.chat.length, showChat]);

  useEffect(() => {
    if (!toastError) return;
    const t = window.setTimeout(() => setToastError(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastError]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const selectedCombo = useMemo(
    () => (selectedIds.length > 0 ? classifyTienLenMBCombo(selectedIds) : null),
    [selectedIds]
  );

  const selectionEvaluation = useMemo(() => {
    if (selectedIds.length === 0) {
      return { valid: false, label: 'Chọn lá bài để đánh', isChatHeo: false };
    }
    if (!selectedCombo) {
      return {
        valid: false,
        label: 'Chưa hợp lệ (đôi phải đồng màu, sảnh phải đồng chất)',
        isChatHeo: false,
      };
    }
    if (
      state.requiredFirstCardId !== null &&
      !selectedCombo.cards.includes(state.requiredFirstCardId)
    ) {
      return {
        valid: false,
        label: `Phải kèm ${formatTienLenMBCardLabel(state.requiredFirstCardId)}`,
        isChatHeo: false,
      };
    }
    if (state.tableCombo && !canBeatTienLenMBCombo(selectedCombo, state.tableCombo)) {
      return {
        valid: false,
        label: `${selectedCombo.label} chưa chặn được ${state.tableCombo.label}`,
        isChatHeo: false,
      };
    }
    const chatHeo = isTienLenMBChatHeo(selectedCombo, state.tableCombo);
    return {
      valid: true,
      label: chatHeo ? `🔥 CHẶT HEO · ${selectedCombo.label}` : `✅ ${selectedCombo.label}`,
      isChatHeo: chatHeo,
    };
  }, [selectedIds, selectedCombo, state.requiredFirstCardId, state.tableCombo]);

  const requirement = useMemo(
    () => describeRequirement(state.tableCombo, state.requiredFirstCardId),
    [state.tableCombo, state.requiredFirstCardId]
  );

  const toggleCard = (cardId: number) => {
    if (isRoundOver) return;
    setSelectedIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const handlePlay = async () => {
    if (!isMyTurn || !selectionEvaluation.valid || busy) return;
    setBusy(true);
    try {
      const res = await onAction({
        type: 'play_cards',
        playerId: myPlayerId,
        cardIds: selectedIds,
      });
      if (!res.ok) {
        setToastError(res.error ?? 'Không thể đánh bộ bài này.');
        soundManager.playAlert();
      } else {
        setSelectedIds([]);
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePass = async () => {
    if (!isMyTurn || !state.tableCombo || busy) return;
    setBusy(true);
    try {
      const res = await onAction({ type: 'pass_turn', playerId: myPlayerId });
      if (!res.ok) {
        setToastError(res.error ?? 'Không thể bỏ lượt.');
      } else {
        setSelectedIds([]);
        soundManager.playAlert();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleNextRound = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await onAction({ type: 'next_round', playerId: myPlayerId });
      if (!res.ok) setToastError(res.error ?? 'Không thể chia ván mới.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetGame = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction({ type: 'reset_game', playerId: myPlayerId });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = async () => {
    try {
      const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setToastError(`Mã phòng: ${snapshot.roomCode}`);
    }
  };

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const cycleSort = () => {
    setSortMode((prev) =>
      prev === 'value' ? 'suit' : prev === 'suit' ? 'groups' : 'value'
    );
  };

  const sortLabel =
    sortMode === 'value' ? '🔢 Số' : sortMode === 'suit' ? '♠️ Chất' : '🃏 Bộ';

  // On-demand 1-tap Smart Move Hint — computed STRICTLY on click (0 render-time AI!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurn || !me || state.phase !== 'playing') return;
    const simulatedState: TienLenMBState = {
      ...state,
      players: state.players.map((p) => (p.id === me.id ? { ...p, isBot: true } : p)),
    };
    const suggested = getNextTienLenMBBotAction(simulatedState);
    let msg = '💡 Chưa có nước đi gợi ý phù hợp.';
    if (suggested?.type === 'play_cards' && suggested.cardIds.length > 0) {
      setSelectedIds(suggested.cardIds);
      const combo = classifyTienLenMBCombo(suggested.cardIds);
      const preview = suggested.cardIds.map(formatTienLenMBCardLabel).join(' ');
      msg = combo
        ? `💡 Gợi ý: Đánh ${combo.label} (${preview})`
        : `💡 Gợi ý: Đánh ${preview}`;
      soundManager.playCard();
    } else if (suggested?.type === 'pass_turn') {
      setSelectedIds([]);
      msg = '💡 Gợi ý: Nên Bỏ Lượt để giữ bài mạnh!';
    }
    setHintToast(msg);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      hintTimerRef.current = null;
    }, 3600);
  }, [isMyTurn, me, state]);

  // Responsive card overlap so 13 cards always fit cleanly on 667x375 & 844x390
  const fanOverlapClass =
    sortedHand.length >= 11
      ? '-ml-4 sm:-ml-3 [@media(min-height:520px)]:-ml-2.5'
      : sortedHand.length >= 8
        ? '-ml-3 sm:-ml-2'
        : '-ml-1.5 sm:ml-0';

  const reqToneClasses =
    requirement.tone === 'rose'
      ? 'bg-rose-500/25 border-rose-300/60 text-rose-100'
      : requirement.tone === 'slate'
        ? 'bg-slate-900/65 border-slate-300/45 text-slate-100'
        : requirement.tone === 'amber'
          ? 'bg-amber-500/25 border-amber-300/65 text-amber-100'
          : 'bg-emerald-500/25 border-emerald-300/55 text-emerald-100';

  return (
    <GameChromeV3
      preset="casino_emerald"
      celebrate={isWinner}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            title="Về trang chính"
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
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
            <span>🎴</span>
            <span className="hidden md:inline">Tiến Lên MB</span>
            <span className="hidden min-[480px]:inline md:hidden">TLMB</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1 sm:gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 shrink-0">
            <span className="sm:hidden">V{state.roundNumber}</span>
            <span className="hidden sm:inline">Vòng {state.roundNumber}</span>
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border truncate ${
              isMyTurn
                ? 'bg-amber-400/25 border-amber-300 text-amber-100 animate-pulse'
                : 'bg-white/10 border-white/15 text-white/85'
            }`}
          >
            {isRoundOver
              ? '🏁 Hết vòng'
              : isMyTurn
                ? '⚡ Lượt bạn!'
                : `⏳ ${currentPlayer?.name ?? '...'}`}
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
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Link2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật Tiến Lên Miền Bắc"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            title="Nhắn tin"
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title="Âm thanh"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toàn màn hình"
            className="hidden sm:flex h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 items-center justify-center cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      {/* Main table container */}
      <div className="relative flex-1 min-h-0 flex flex-col justify-between px-2 py-1 [@media(min-height:520px)]:p-3 gap-1 [@media(min-height:520px)]:gap-2 overflow-hidden">
        {/* Top Opponents Row */}
        <div
          data-ui-slot="opponent"
          data-ui-label="Khu Đối Thủ"
          className="shrink-0 flex items-center justify-center gap-1.5 sm:gap-2.5 flex-wrap"
        >
          {opponents.map((opp) => {
            const avatar = getAvatarById(opp.avatarId);
            const active = state.phase === 'playing' && currentPlayer?.id === opp.id;
            const passed = state.passedPlayerIds.includes(opp.id);
            return (
              <div
                key={opp.id}
                className={`flex items-center gap-1.5 px-2 py-1 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1.5 rounded-xl border transition ${
                  active
                    ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                    : passed
                      ? 'bg-slate-950/40 border-white/10 opacity-60'
                      : 'bg-slate-950/45 border-white/15'
                }`}
              >
                <span className="text-base [@media(min-height:520px)]:text-lg leading-none">
                  {avatar.emoji}
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-extrabold truncate max-w-[84px] sm:max-w-[110px]">
                    {opp.name}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-200">
                    <span>🃏 {opp.hand.length} lá</span>
                    <span className="text-amber-300">★ {state.scores[opp.id] ?? 0}</span>
                  </div>
                </div>
                {opp.finished && opp.finishRank !== null && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-400/25 text-amber-200 text-[10px] font-black">
                    {getRankMedal(opp.finishRank)}
                  </span>
                )}
                {!opp.finished && passed && (
                  <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-white/75 text-[9px] font-bold">
                    Bỏ lượt
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Center Felt Table */}
        <div
          data-ui-slot="table"
          data-ui-label="Sân Bài Giữa"
          className="relative flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 [@media(min-height:520px)]:gap-2.5 px-2"
        >
          {/* Đồng Chất / Đồng Màu Rule Indicator Pill */}
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 [@media(min-height:520px)]:py-1 rounded-full border text-[10px] [@media(min-height:520px)]:text-xs font-extrabold shadow-sm ${reqToneClasses}`}
          >
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="truncate max-w-[86vw]">{requirement.badge}</span>
          </div>

          {/* Dramatic 1.4s Combo Callout Ribbon (zero backdrop-filter!) */}
          {comboRibbon && (
            <div
              key={comboRibbon.id}
              className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-purple-500 text-white text-xs [@media(min-height:520px)]:text-sm font-black tracking-wide shadow-[0_0_24px_rgba(245,158,11,0.75)] border border-amber-200 whitespace-nowrap"
            >
              {comboRibbon.text}
            </div>
          )}

          {/* Smart Hint Toast (zero backdrop-filter!) */}
          {hintToast && (
            <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 text-[11px] sm:text-xs font-black shadow-xl anim-tile-pop max-w-[92vw] truncate">
              {hintToast}
            </div>
          )}

          {/* Dramatic Event Banner (suppressed while comboRibbon displays to avoid clutter) */}
          {state.lastBanner && !comboRibbon && (
            <div className="px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 text-white text-xs [@media(min-height:520px)]:text-sm font-black tracking-wide shadow-lg border border-white/50">
              {state.lastBanner}
            </div>
          )}

          {/* Table Played Cards */}
          <div className="flex items-center justify-center min-h-[72px] [@media(min-height:520px)]:min-h-[112px]">
            {state.tableCards.length > 0 ? (
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-center justify-center">
                  {state.tableCards.map((cid, idx) => {
                    const info = getTienLenMBCardInfo(cid);
                    const fromMe = state.lastPlayedBy === myPlayerId;
                    return (
                      <div
                        key={`${state.roundNumber}_${state.turnCount}_${cid}`}
                        style={{ animationDelay: `${idx * 55}ms` }}
                        className={`${idx > 0 ? '-ml-3 [@media(min-height:520px)]:-ml-3.5' : ''} ${
                          fromMe ? 'anim-card-from-bottom' : 'anim-card-from-top'
                        }`}
                      >
                        <PlayingCardV3
                          rank={info.rankLabel}
                          suit={info.suitSymbol}
                          size="sm"
                          highlighted={state.tableCombo?.type === 'four_of_kind' || state.tableCombo?.type === 'double_seq'}
                        />
                      </div>
                    );
                  })}
                </div>
                {state.tableCombo && (
                  <div
                    key={`combo_${state.roundNumber}_${state.turnCount}`}
                    className="anim-tile-pop text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-emerald-100/90 bg-slate-950/55 px-2.5 py-0.5 rounded-full border border-amber-300/35"
                  >
                    {state.tableCombo.label}
                    {state.lastPlayedBy && (
                      <span className="text-amber-300">
                        {' '}
                        · {getTienLenMBPlayer(state, state.lastPlayedBy)?.name}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="px-4 py-2.5 rounded-2xl border border-dashed border-emerald-200/30 bg-slate-950/25 text-center">
                <div className="text-xs [@media(min-height:520px)]:text-sm font-bold text-emerald-100/85">
                  Bàn đang trống — hãy ra bộ bài mở vòng!
                </div>
                <div className="text-[10px] text-emerald-200/70">
                  Miền Bắc: Lẻ & Sảnh phải Đồng Chất · Đôi phải Đồng Màu
                </div>
              </div>
            )}
          </div>

          {/* Toast Error */}
          {toastError && (
            <div className="absolute bottom-1 z-30 px-3 py-1 rounded-full bg-rose-600/95 text-white text-xs font-extrabold shadow-lg border border-rose-200/50">
              ⚠️ {toastError}
            </div>
          )}

          {/* Quick Reactions Bar (left side, compact) */}
          <div className="hidden md:flex absolute left-2 bottom-1 items-center gap-1 bg-slate-950/70 px-1.5 py-1 rounded-full border border-white/15">
            {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-sm cursor-pointer transition hover:scale-110"
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Floating Reactions */}
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%` }}
              className="pointer-events-none absolute bottom-6 z-30 flex flex-col items-center animate-bounce"
            >
              <span className="text-2xl drop-shadow-md">{r.emoji}</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950/75 text-[9px] font-bold">
                {r.playerName}
              </span>
            </div>
          ))}
        </div>

        {/* Bottom Player Hand & Action Bar */}
        <div className="shrink-0 flex flex-col items-center gap-1 [@media(min-height:520px)]:gap-2 pb-0.5 [@media(min-height:520px)]:pb-1">
          {/* Action & Validation Strip */}
          <div
            data-ui-slot="controls"
            data-ui-label="Thanh Thao Tác"
            className="w-full max-w-3xl flex items-center justify-between gap-1.5 px-2 py-1 rounded-xl bg-slate-950/80 border border-white/15"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {me && (
                <span className="hidden min-[740px]:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 text-[11px] font-extrabold shrink-0">
                  <span>{getAvatarById(me.avatarId).emoji}</span>
                  <span>★ {state.scores[me.id] ?? 0}</span>
                </span>
              )}
              <span
                className={`text-[10px] [@media(min-height:520px)]:text-xs font-extrabold truncate ${
                  selectionEvaluation.valid
                    ? selectionEvaluation.isChatHeo
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                    : selectedIds.length > 0
                      ? 'text-rose-300'
                      : 'text-white/75'
                }`}
              >
                {selectionEvaluation.label}
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {isMyTurn && state.phase === 'playing' && (
                <button
                  type="button"
                  onClick={handleSmartHint}
                  title="Gợi ý nước đi thông minh"
                  className="h-7 [@media(min-height:520px)]:h-8 px-2 sm:px-2.5 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 border border-amber-100 inline-flex items-center gap-1 text-[11px] font-black cursor-pointer shrink-0"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-800" />
                  <span>Gợi ý</span>
                </button>
              )}
              <button
                type="button"
                onClick={cycleSort}
                title="Đổi kiểu xếp bài (Số / Chất / Bộ)"
                className="h-7 [@media(min-height:520px)]:h-8 px-1.5 sm:px-2.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                <ArrowUpDown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>{sortLabel}</span>
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => setSelectedIds([])}
                className="h-7 [@media(min-height:520px)]:h-8 px-1.5 min-[740px]:px-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 border border-white/15 text-[10.5px] min-[740px]:text-[11px] font-bold cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                Bỏ chọn
              </button>
              <button
                type="button"
                disabled={!isMyTurn || !state.tableCombo || busy}
                onClick={() => void handlePass()}
                className="h-7 [@media(min-height:520px)]:h-8 px-2 min-[740px]:px-2.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 disabled:opacity-40 border border-white/15 inline-flex items-center gap-1 text-[10.5px] min-[740px]:text-[11px] font-extrabold cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Bỏ lượt</span>
              </button>
              <button
                type="button"
                disabled={!isMyTurn || !selectionEvaluation.valid || busy}
                onClick={() => void handlePlay()}
                className="h-7 [@media(min-height:520px)]:h-8 px-2.5 min-[740px]:px-4 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-40 text-white shadow-md shadow-emerald-950/50 inline-flex items-center gap-1 text-[10.5px] min-[740px]:text-[11px] [@media(min-height:520px)]:text-xs font-black cursor-pointer disabled:cursor-not-allowed arcade-btn-3d whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Đánh bài</span>
              </button>
            </div>
          </div>

          {/* 13-Card Compact Landscape Fan */}
          <div
            data-ui-slot="hand"
            data-ui-label="Bài Trên Tay"
            className="w-full flex items-end justify-center pt-2.5 [@media(min-height:520px)]:pt-3 px-2 overflow-visible min-h-[76px] [@media(min-height:520px)]:min-h-[104px]"
          >
            {sortedHand.length > 0 ? (
              <div className="flex items-end justify-center max-w-full">
                {sortedHand.map((cid, idx) => {
                  const info = getTienLenMBCardInfo(cid);
                  const isSelected = selectedIds.includes(cid);
                  const isRequired = state.requiredFirstCardId === cid;
                  return (
                    <div
                      key={cid}
                      style={{ zIndex: isSelected ? 40 + idx : idx + 1 }}
                      className={`relative transition-transform ${idx > 0 ? fanOverlapClass : ''}`}
                    >
                      <PlayingCardV3
                        rank={info.rankLabel}
                        suit={info.suitSymbol}
                        size="sm"
                        selected={isSelected}
                        highlighted={isRequired}
                        badge={isRequired ? '3♠' : info.isPig ? 'HEO' : undefined}
                        disabled={isRoundOver}
                        onClick={() => toggleCard(cid)}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-300/40 text-emerald-100 text-xs font-extrabold">
                🎉 Bạn đã đánh hết bài! Đang chờ kết quả vòng...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Round Over Centered Summary Modal (clear of bottom-right Dare Wheel pill) */}
      {isRoundOver && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3 pb-16">
          <div className="w-full max-w-md rounded-2xl bg-slate-950/96 border border-amber-300/40 p-3.5 [@media(min-height:520px)]:p-5 shadow-2xl text-white">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-300" />
                <h2 className="text-base font-black text-amber-200">
                  Kết Quả Vòng {state.roundNumber}
                </h2>
              </div>
              {state.instantWin && (
                <span className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300 text-amber-200 text-[10px] font-black">
                  👑 TỚI TRẮNG
                </span>
              )}
            </div>
            {state.winReason && (
              <p className="text-xs font-bold text-emerald-200 mb-2.5">{state.winReason}</p>
            )}

            <div className="space-y-1.5 mb-3">
              {state.lastRoundResults.map((row) => {
                const pl = getTienLenMBPlayer(state, row.playerId);
                return (
                  <div
                    key={row.playerId}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-xs ${
                      row.rank === 1
                        ? 'bg-amber-400/20 border-amber-300/50'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-black shrink-0">{getRankMedal(row.rank)}</span>
                      <span className="font-bold truncate">{pl?.name ?? row.playerId}</span>
                      {row.hadThoiHeo && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-200 text-[10px] font-extrabold">
                          🐷 Thối 2
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-extrabold">
                      <span className="text-emerald-300">+{row.deltaScore}đ</span>
                      <span className="text-amber-200">
                        (Tổng {state.scores[row.playerId] ?? 0})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 flex-wrap">
              {isHost && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sảnh</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleResetGame()}
                disabled={busy}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>
              <button
                type="button"
                onClick={() => void handleNextRound()}
                disabled={busy}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-lg cursor-pointer arcade-btn-3d"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Chia ván tiếp!</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-3">
          <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-emerald-400/30 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black text-emerald-200">
                🎴 Luật Tiến Lên Miền Bắc Chuẩn
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed list-disc pl-4">
              <li>Mỗi người được chia 13 lá. Vòng 1 ai giữ <strong>3♠</strong> đánh trước kèm 3♠.</li>
              <li><strong>Đánh lẻ & Sảnh:</strong> Phải <strong>Đồng Chất</strong> (ví dụ 5♥ chỉ bị chặn bởi lá ♥ lớn hơn hoặc 2♥; sảnh ♥ chỉ chặn sảnh ♥ cùng độ dài).</li>
              <li><strong>Đôi & Sám:</strong> Phải <strong>Đồng Màu</strong> (Đỏ ♥♦ chặn Đỏ, Đen ♠♣ chặn Đen).</li>
              <li><strong>Chặt Heo:</strong> 3 Đôi Thông chặt 1 Heo; Tứ Quý chặt 1 Heo, Đôi Heo hoặc 3 Đôi Thông!</li>
              <li><strong>Thối 2:</strong> Tránh giữ Heo đánh cuối vòng để không bị phạt điểm Thối 2.</li>
              <li><strong>Tới Trắng:</strong> Tứ quý 2, Sảnh Rồng (3→A) hoặc 6 Đôi đồng màu thắng ngay!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Slide-over Chat Drawer */}
      {showChat && (
        <div className="fixed inset-y-0 right-0 z-40 w-72 max-w-[84vw] bg-slate-950/96 border-l border-white/15 flex flex-col p-3 shadow-2xl">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-black text-emerald-200">💬 Trò chuyện bàn bài</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1 py-2 border-b border-white/10 overflow-x-auto">
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="w-7 h-7 shrink-0 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 py-2">
            {snapshot.chat.length === 0 ? (
              <p className="text-[11px] text-white/50 text-center mt-4">Chưa có tin nhắn nào.</p>
            ) : (
              snapshot.chat.map((msg) => (
                <div
                  key={msg.id}
                  className={`px-2.5 py-1.5 rounded-xl text-xs ${
                    msg.senderId === myPlayerId
                      ? 'bg-emerald-500/25 ml-4'
                      : 'bg-white/10 mr-4'
                  }`}
                >
                  <div className="text-[10px] font-bold text-emerald-200">{msg.senderName}</div>
                  <div className="text-white/95 break-words">{msg.text}</div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={(e) => void handleSendChatSubmit(e)} className="flex gap-1.5 pt-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              className="w-8 h-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 flex items-center justify-center cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
