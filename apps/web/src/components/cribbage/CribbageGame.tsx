import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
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
  CRIBBAGE_RANK_LABELS,
  CRIBBAGE_SUIT_SYMBOLS,
  findBestCribbageHint,
  formatCribbageCard,
  getCribbageCardValue,
  getCribbageCurrentPlayer,
  getCribbagePlayer,
  getLegalCribbagePegCards,
  isCribbageRedSuit,
  type CribbageAction,
  type CribbageCard,
  type CribbagePlayer,
  type CribbageShowSection,
  type CribbageState,
} from '../../../../../packages/shared/src/games/cribbage/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Lightbulb,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameChromeV3 } from '../shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface CribbageGameProps {
  snapshot: RoomSnapshot;
  state: CribbageState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: CribbageAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  playerName: string;
  leftPct: number;
}

/**
 * Computes crisp X-coordinate along the 61-hole mahogany pegging rail (grouped in 5-hole blocks).
 */
function holeToSvgX(hole: number): number {
  const clamped = Math.max(0, Math.min(61, hole));
  if (clamped === 0) return 16;
  if (clamped === 61) return 644;
  const idx = clamped - 1; // 0..59
  const group = Math.floor(idx / 5); // 0..11
  const within = idx % 5; // 0..4
  return 34 + group * 50.5 + within * 8.6;
}

function CribbagePlayingCard({
  card,
  compact = false,
  selected = false,
  highlighted = false,
  disabled = false,
  onClick,
}: {
  card: CribbageCard;
  compact?: boolean;
  selected?: boolean;
  highlighted?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const isRed = isCribbageRedSuit(card.suit);
  const rankLbl = CRIBBAGE_RANK_LABELS[card.rank];
  const suitSym = CRIBBAGE_SUIT_SYMBOLS[card.suit];

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      data-cribbage-card={card.id}
      className={`relative rounded-lg bg-gradient-to-b from-white to-stone-100 border-2 flex flex-col justify-between select-none transition-all shadow-md ${
        compact
          ? 'w-9 h-[52px] sm:w-10 sm:h-[58px] p-1'
          : 'w-11 h-[62px] sm:w-12 sm:h-[68px] md:w-14 md:h-[78px] p-1 sm:p-1.5'
      } ${
        selected
          ? '-translate-y-2 border-amber-400 ring-2 ring-amber-300 shadow-[0_8px_18px_rgba(251,191,36,0.45)]'
          : highlighted
            ? '-translate-y-1.5 border-emerald-400 ring-2 ring-emerald-300 shadow-[0_8px_18px_rgba(16,185,129,0.45)]'
            : 'border-stone-300'
      } ${
        disabled
          ? 'opacity-40 cursor-not-allowed'
          : onClick
            ? 'cursor-pointer hover:-translate-y-1 active:scale-95'
            : 'cursor-default'
      }`}
    >
      <div
        className={`flex items-center justify-between leading-none font-black ${
          compact ? 'text-[10px]' : 'text-[11px] sm:text-xs'
        } ${isRed ? 'text-rose-600' : 'text-slate-900'}`}
      >
        <span>{rankLbl}</span>
        <span>{suitSym}</span>
      </div>
      <div
        className={`text-center leading-none ${
          compact ? 'text-base sm:text-lg' : 'text-lg sm:text-xl md:text-2xl'
        } ${isRed ? 'text-rose-600' : 'text-slate-900'}`}
      >
        {suitSym}
      </div>
      {!compact && (
        <div
          className={`text-right leading-none text-[9px] font-extrabold ${
            isRed ? 'text-rose-500/80' : 'text-slate-500'
          }`}
        >
          {getCribbageCardValue(card.rank)}đ
        </div>
      )}
    </button>
  );
}

export function CribbageGame({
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
}: CribbageGameProps) {
  const [busy, setBusy] = useState(false);
  const [selectedDiscardIds, setSelectedDiscardIds] = useState<string[]>([]);
  const [hintCardIds, setHintCardIds] = useState<readonly string[]>([]);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [readChatCount, setReadChatCount] = useState(snapshot.chat.length);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);

  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const lastBannerKeyRef = useRef<string | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);
  const celebratedMatchRef = useRef<string | null>(null);

  const isHost = snapshot.hostId === myPlayerId;
  const isLocalHotSeat = mode === 'local' && state.players.every((p) => !p.isBot);

  const currentPlayer = getCribbageCurrentPlayer(state);
  const rosePlayer = state.players.find((p) => p.side === 0) ?? state.players[0];
  const cyanPlayer = state.players.find((p) => p.side === 1) ?? state.players[1];

  // In local hot-seat mode, act as whichever human player is currently expected to act
  const actingPlayer: CribbagePlayer = useMemo(() => {
    if (isLocalHotSeat) {
      if (state.stage === 'discard') {
        const pending = state.players.find((p) => !state.discardedPlayerIds.includes(p.id));
        return pending ?? currentPlayer;
      }
      return currentPlayer;
    }
    return getCribbagePlayer(state, myPlayerId) ?? state.players[0];
  }, [currentPlayer, isLocalHotSeat, myPlayerId, state]);

  const myPlayer = getCribbagePlayer(state, myPlayerId);
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer?.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);

  const canDiscardNow =
    state.phase === 'playing' &&
    state.stage === 'discard' &&
    !actingPlayer.isBot &&
    !state.discardedPlayerIds.includes(actingPlayer.id);

  const isMyPegTurn =
    state.phase === 'playing' &&
    state.stage === 'pegging' &&
    !currentPlayer.isBot &&
    (isLocalHotSeat || currentPlayer.id === myPlayerId);

  const legalPegCards = useMemo(() => {
    if (!isMyPegTurn) return [];
    return getLegalCribbagePegCards(actingPlayer.pegHand, state.pegCount);
  }, [actingPlayer.pegHand, isMyPegTurn, state.pegCount]);

  const legalPegSet = useMemo(() => new Set(legalPegCards.map((c) => c.id)), [legalPegCards]);
  const hintCardSet = useMemo(() => new Set(hintCardIds), [hintCardIds]);

  const canUseHint =
    state.phase === 'playing' && (canDiscardNow || isMyPegTurn);

  // Reset selections & hint whenever round, stage, or turn changes
  useEffect(() => {
    setSelectedDiscardIds([]);
    setHintCardIds([]);
    setHintToast(null);
  }, [state.round, state.stage, state.turnCount, actingPlayer.id]);

  // 1.4s zero-blur Callout Ribbon & SFX
  useEffect(() => {
    if (!state.lastBanner) return;
    const key = `${state.round}_${state.turnCount}_${state.stage}_${state.phase}_${state.lastBanner}`;
    if (lastBannerKeyRef.current === key) return;
    lastBannerKeyRef.current = key;

    setCalloutRibbon(state.lastBanner);
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);

    if (
      state.lastBanner.includes('15 ĐIỂM') ||
      state.lastBanner.includes('ĐÚNG 31') ||
      state.lastBanner.includes('BỒI') ||
      state.lastBanner.includes('TỨ QUÝ')
    ) {
      soundManager.playBigHit();
      triggerHaptic('success');
    } else if (state.lastBanner.includes('CHẤM ĐIỂM') || state.lastBanner.includes('GO')) {
      soundManager.playCorrect();
      triggerHaptic('light');
    }
  }, [state.lastBanner, state.phase, state.round, state.stage, state.turnCount]);

  useEffect(() => {
    if (state.phase !== 'game_over' || !state.winnerId) {
      celebratedMatchRef.current = null;
      return;
    }
    const key = `${state.winnerId}_${state.round}_${state.turnCount}`;
    if (celebratedMatchRef.current === key) return;
    celebratedMatchRef.current = key;

    if (state.winnerId === myPlayer?.id || isLocalHotSeat) {
      soundManager.playWin();
      triggerHaptic('success');
      void confetti({
        particleCount: 85,
        spread: 85,
        origin: { y: 0.6 },
        colors: ['#fbbf24', '#fb7185', '#38bdf8', '#34d399'],
      });
    } else {
      soundManager.playAlert();
    }
  }, [isLocalHotSeat, myPlayer?.id, state.phase, state.round, state.turnCount, state.winnerId]);

  useEffect(() => {
    return () => {
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (showChat) setReadChatCount(snapshot.chat.length);
  }, [showChat, snapshot.chat.length]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const fresh: ReactionEvent[] = snapshot.recentReactions.filter(
      (r) => !seenReactionIdsRef.current.has(r.id),
    );
    if (fresh.length === 0) return;

    for (const r of fresh) {
      seenReactionIdsRef.current.add(r.id);
      setFloatingReactions((prev) => [
        ...prev.slice(-5),
        {
          id: r.id,
          emoji: r.emoji,
          playerName: r.senderName,
          leftPct: 16 + Math.floor(Math.random() * 66),
        },
      ]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2200);
    }
  }, [snapshot.recentReactions]);

  const dispatchAction = useCallback(
    async (action: CribbageAction) => {
      if (busy) return;
      setBusy(true);
      try {
        await onAction(action);
      } finally {
        setBusy(false);
      }
    },
    [busy, onAction],
  );

  const handleCardClick = useCallback(
    (card: CribbageCard) => {
      if (busy || state.phase !== 'playing') return;

      if (canDiscardNow) {
        soundManager.playCardDeal();
        triggerHaptic('light');
        setSelectedDiscardIds((prev) => {
          if (prev.includes(card.id)) return prev.filter((id) => id !== card.id);
          if (prev.length >= 2) return [prev[1], card.id];
          return [...prev, card.id];
        });
        return;
      }

      if (isMyPegTurn && legalPegSet.has(card.id)) {
        soundManager.playStone();
        triggerHaptic('light');
        setHintCardIds([]);
        setHintToast(null);
        void dispatchAction({
          type: 'PLAY_PEG_CARD',
          playerId: actingPlayer.id,
          cardId: card.id,
        });
      }
    },
    [actingPlayer.id, busy, canDiscardNow, dispatchAction, isMyPegTurn, legalPegSet, state.phase],
  );

  const handleSubmitDiscard = useCallback(() => {
    if (!canDiscardNow || busy || selectedDiscardIds.length !== 2) return;
    soundManager.playCardDeal();
    triggerHaptic('medium');
    setHintCardIds([]);
    setHintToast(null);
    void dispatchAction({
      type: 'DISCARD_TO_CRIB',
      playerId: actingPlayer.id,
      cardIds: selectedDiscardIds,
    });
  }, [actingPlayer.id, busy, canDiscardNow, dispatchAction, selectedDiscardIds]);

  const handleCallGo = useCallback(() => {
    if (!isMyPegTurn || busy || legalPegCards.length > 0) return;
    soundManager.playAlert();
    triggerHaptic('light');
    void dispatchAction({
      type: 'CALL_GO',
      playerId: actingPlayer.id,
    });
  }, [actingPlayer.id, busy, dispatchAction, isMyPegTurn, legalPegCards.length]);

  const handleNextRound = useCallback(() => {
    if (busy || state.phase !== 'playing' || state.stage !== 'show') return;
    soundManager.playCardDeal();
    triggerHaptic('light');
    void dispatchAction({
      type: 'NEXT_ROUND',
      playerId: actingPlayer.id,
    });
  }, [actingPlayer.id, busy, dispatchAction, state.phase, state.stage]);

  const handleRequestHint = useCallback(() => {
    if (!canUseHint || busy) return;
    const hint = findBestCribbageHint(state, actingPlayer.id);
    if (!hint) return;
    soundManager.playCardDeal();
    triggerHaptic('light');
    setHintCardIds(hint.cardIds);
    setHintToast(hint.reason);
    if (canDiscardNow && hint.cardIds.length === 2) {
      setSelectedDiscardIds([...hint.cardIds]);
    }
  }, [actingPlayer.id, busy, canDiscardNow, canUseHint, state]);

  const handleRematch = useCallback(() => {
    if (busy) return;
    soundManager.playCardDeal();
    void dispatchAction({ type: 'REMATCH', playerId: myPlayerId });
  }, [busy, dispatchAction, myPlayerId]);

  const handleCopyInvite = useCallback(async () => {
    try {
      const inviteUrl = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      soundManager.playCorrect();
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }, [customServerUrl, mode, snapshot.roomCode]);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }, []);

  const handleSendChatSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const trimmed = chatText.trim();
      if (!trimmed) return;
      setChatText('');
      await onSendChat(trimmed);
    },
    [chatText, onSendChat],
  );

  const stageMeta = useMemo(() => {
    if (isGameOver) {
      return {
        label: '👑 61 Điểm!',
        badgeClass: 'bg-amber-500/25 border-amber-300/60 text-amber-100',
      };
    }
    if (state.stage === 'discard') {
      return {
        label: '📥 Chọn Crib',
        badgeClass: 'bg-amber-500/25 border-amber-300/55 text-amber-100',
      };
    }
    if (state.stage === 'pegging') {
      return {
        label: `⚡ Đếm ${state.pegCount}/31`,
        badgeClass: 'bg-emerald-500/30 border-emerald-300 text-emerald-100',
      };
    }
    return {
      label: '🏆 Chấm Điểm',
      badgeClass: 'bg-sky-500/25 border-sky-300/55 text-sky-100',
    };
  }, [isGameOver, state.pegCount, state.stage]);

  const dealer = state.players[state.dealerIndex] ?? state.players[0];
  const winnerPlayer = state.winnerId ? getCribbagePlayer(state, state.winnerId) : null;

  // Cards rendered in the player's bottom tray
  const handTrayCards: readonly CribbageCard[] =
    state.stage === 'pegging' ? actingPlayer.pegHand : actingPlayer.hand;

  const renderPlayerCard = (player: CribbagePlayer | undefined) => {
    if (!player) return null;
    const av = getAvatarById(player.avatarId);
    const isRose = player.side === 0;
    const isDealer = state.players[state.dealerIndex]?.id === player.id;
    const isActive =
      state.phase === 'playing' &&
      ((state.stage === 'pegging' && currentPlayer.id === player.id) ||
        (state.stage === 'discard' && !state.discardedPlayerIds.includes(player.id)));
    const pct = Math.min(100, Math.round((player.score / state.targetScore) * 100));

    return (
      <div
        className={`rounded-xl border px-2 py-1 [@media(min-height:480px)]:py-1.5 transition-all ${
          isActive
            ? isRose
              ? 'bg-rose-950/75 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
              : 'bg-sky-950/75 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
            : 'bg-stone-950/75 border-white/12 opacity-85'
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] shrink-0 ${
                isRose ? 'bg-rose-600 border-amber-200' : 'bg-sky-600 border-cyan-100'
              }`}
            >
              {av.emoji}
            </span>
            <span className="text-[11px] font-black text-white truncate">{player.name}</span>
          </div>
          <span className="text-[11px] font-black text-amber-200 shrink-0 tabular-nums">
            {player.score}/{state.targetScore}
          </span>
        </div>
        <div className="mt-1 flex items-center gap-1.5">
          <div className="flex-1 h-1.5 rounded-full bg-black/50 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isRose
                  ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                  : 'bg-gradient-to-r from-sky-500 to-cyan-300'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-[9px] font-bold text-amber-200/85 shrink-0">
            {isDealer ? '🏅 Crib' : `${state.stage === 'pegging' ? player.pegHand.length : player.hand.length} lá`}
          </span>
        </div>
      </div>
    );
  };

  const renderShowSectionCard = (section: CribbageShowSection) => (
    <div
      key={`${section.title}-${section.ownerId}`}
      className={`rounded-xl border p-1.5 flex flex-col justify-between gap-1 min-w-0 ${
        section.applied
          ? 'bg-black/40 border-amber-300/35'
          : 'bg-black/25 border-white/10 opacity-55'
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-[9.5px] font-black text-amber-200 truncate">{section.title}</span>
        <span className="px-1.5 py-0.5 rounded-full bg-amber-500/25 border border-amber-300/50 text-[10px] font-black text-amber-100 shrink-0 tabular-nums">
          {section.applied ? `+${section.breakdown.total}đ` : '—'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-0.5">
        {section.cards.map((c) => (
          <span
            key={c.id}
            className={`px-1 py-0.5 rounded bg-white text-[9.5px] font-black leading-none ${
              isCribbageRedSuit(c.suit) ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {formatCribbageCard(c)}
          </span>
        ))}
      </div>
      <div className="text-[9px] font-bold text-emerald-200/90 truncate">
        {section.breakdown.items.length > 0
          ? section.breakdown.items.map((it) => `${it.label} +${it.points}`).join(' · ')
          : '0 điểm (chưa có tổ hợp)'}
      </div>
    </div>
  );

  return (
    <GameChromeV3
      preset="wood_royal"
      celebrate={isWinner}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            title="Về trang chính"
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center cursor-pointer"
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
            <span className="hidden md:inline">Cribbage 61</span>
            <span className="hidden min-[440px]:inline md:hidden">Cribbage</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className={`px-2 py-0.5 rounded-full border shrink-0 ${stageMeta.badgeClass}`}>
            {stageMeta.label}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white truncate">
            Ván {state.round} · {rosePlayer.score}–{cyanPlayer.score}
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
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật Cribbage 61 Điểm"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            title="Trò chuyện"
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-[9px] font-black text-white flex items-center justify-center">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-rose-300" />
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </>
      }
    >
      <div className="h-full min-h-0 flex flex-col sm:flex-row items-stretch justify-center gap-1.5 sm:gap-2 p-1.5 sm:p-2 overflow-hidden relative">
        {/* Floating Reactions Layer */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              className="absolute bottom-16 animate-bounce text-center"
              style={{ left: `${r.leftPct}%` }}
            >
              <div className="text-2xl sm:text-3xl drop-shadow">{r.emoji}</div>
              <div className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-950/90 border border-white/15 text-white/90">
                {r.playerName}
              </div>
            </div>
          ))}
        </div>

        {/* SLOT 1: MAHOGANY 61-HOLE PEGGING RAIL + EMERALD FELT TABLE */}
        <section
          data-ui-slot="board"
          className="relative flex-1 min-w-0 min-h-0 flex flex-col gap-1.5 overflow-hidden"
        >
          {/* Top Dual-Track Mahogany 61-Hole Cribbage Pegging Rail */}
          <div className="h-[46px] sm:h-[52px] shrink-0 rounded-xl border-2 border-amber-400/55 bg-gradient-to-b from-[#3d1c10] to-[#230e08] px-1.5 py-0.5 shadow-lg overflow-hidden">
            <svg
              viewBox="0 0 660 52"
              preserveAspectRatio="none"
              className="w-full h-full block select-none"
              role="img"
              aria-label="Bảng cắm chốt Cribbage 61 lỗ"
            >
              {/* Brass divider rails */}
              <line x1="10" y1="26" x2="650" y2="26" stroke="#d97706" strokeOpacity="0.45" strokeWidth="1" />
              {[15, 30, 45].map((m) => {
                const mx = holeToSvgX(m) + 4.3;
                return (
                  <g key={`mark-${m}`}>
                    <line
                      x1={mx}
                      y1="4"
                      x2={mx}
                      y2="48"
                      stroke="#fbbf24"
                      strokeOpacity="0.35"
                      strokeDasharray="2 2"
                      strokeWidth="1"
                    />
                    <text
                      x={mx}
                      y="29"
                      textAnchor="middle"
                      fill="#fde68a"
                      fillOpacity="0.85"
                      fontSize="8.5"
                      fontWeight="800"
                    >
                      {m}
                    </text>
                  </g>
                );
              })}

              {/* 60 Dual-Track Holes (1..60) */}
              {Array.from({ length: 60 }, (_, idx) => idx + 1).map((h) => {
                const hx = holeToSvgX(h);
                return (
                  <g key={`hole-${h}`}>
                    <circle cx={hx} cy="14" r="2.2" fill="#140704" stroke="#b45309" strokeWidth="0.7" />
                    <circle cx={hx} cy="38" r="2.2" fill="#140704" stroke="#b45309" strokeWidth="0.7" />
                  </g>
                );
              })}

              {/* Start Hole (0) & Royal Victory Hole (61) */}
              <circle cx={holeToSvgX(0)} cy="14" r="2.5" fill="#140704" stroke="#fb7185" strokeWidth="0.9" />
              <circle cx={holeToSvgX(0)} cy="38" r="2.5" fill="#140704" stroke="#38bdf8" strokeWidth="0.9" />
              <circle
                cx={holeToSvgX(61)}
                cy="26"
                r="7.5"
                fill="#451a03"
                stroke="#fbbf24"
                strokeWidth="1.6"
              />
              <text
                x={holeToSvgX(61)}
                y="29"
                textAnchor="middle"
                fill="#fde047"
                fontSize="8.5"
                fontWeight="900"
              >
                61
              </text>

              {/* Rose Rear & Front Pegs (Track 0, y=14) */}
              <circle
                cx={holeToSvgX(rosePlayer.prevScore)}
                cy="14"
                r="3.8"
                fill="#be123c"
                stroke="#fecdd3"
                strokeWidth="1"
                opacity="0.7"
              />
              <circle
                cx={holeToSvgX(rosePlayer.score)}
                cy={rosePlayer.score >= 61 ? 26 : 14}
                r="5.4"
                fill="#fb7185"
                stroke="#fef08a"
                strokeWidth="1.8"
              />

              {/* Cyan Rear & Front Pegs (Track 1, y=38) */}
              <circle
                cx={holeToSvgX(cyanPlayer.prevScore)}
                cy="38"
                r="3.8"
                fill="#0369a1"
                stroke="#bae6fd"
                strokeWidth="1"
                opacity="0.7"
              />
              <circle
                cx={holeToSvgX(cyanPlayer.score)}
                cy={cyanPlayer.score >= 61 ? 26 : 38}
                r="5.4"
                fill="#38bdf8"
                stroke="#e0f2fe"
                strokeWidth="1.8"
              />
            </svg>
          </div>

          {/* Center Emerald Felt Card Arena */}
          <div className="flex-1 min-h-0 rounded-2xl border-2 border-amber-400/45 bg-gradient-to-b from-[#0b4a33] via-[#083928] to-[#06271c] p-1.5 sm:p-2.5 flex flex-col justify-between gap-1.5 relative overflow-hidden shadow-2xl">
            {/* Middle Play Table (Cut Starter + Active Pegging / Discard / Show Breakdown) */}
            <div className="flex-1 min-h-0 flex items-center justify-center gap-2 sm:gap-3 overflow-hidden">
              {/* Left: Cut Starter Card & Crib Pill */}
              <div className="shrink-0 flex flex-col items-center gap-1">
                <span className="text-[9px] font-black uppercase tracking-wider text-amber-200/90">
                  ✂️ Lá Cắt
                </span>
                {state.starter ? (
                  <CribbagePlayingCard card={state.starter} compact />
                ) : (
                  <div className="w-9 h-[52px] sm:w-10 sm:h-[58px] rounded-lg border-2 border-amber-300/50 bg-gradient-to-br from-[#522314] to-[#260f08] flex items-center justify-center text-sm text-amber-200 shadow-inner">
                    🎴
                  </div>
                )}
                <span className="px-1.5 py-0.5 rounded bg-black/40 border border-amber-300/25 text-[9px] font-bold text-amber-100 whitespace-nowrap">
                  Crib {state.crib.length}/4
                </span>
              </div>

              {/* Center Stage Content */}
              <div className="flex-1 min-w-0 h-full flex flex-col items-center justify-center overflow-hidden">
                {state.stage === 'discard' && (
                  <div className="text-center space-y-1 max-w-sm px-2">
                    <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/25 border border-amber-300/50 text-[10.5px] font-black text-amber-100">
                      <span>🏅 Crib ván này của {dealer.name}</span>
                    </div>
                    <p className="text-[11px] sm:text-xs font-bold text-emerald-50/95">
                      {canDiscardNow
                        ? `Chọn 2 lá bên dưới để gửi vào Crib (đã chọn ${selectedDiscardIds.length}/2)`
                        : 'Đang chờ đối thủ chọn 2 lá gửi Crib...'}
                    </p>
                  </div>
                )}

                {state.stage === 'pegging' && (
                  <div className="w-full flex flex-col items-center justify-center gap-1.5 overflow-hidden">
                    <div className="flex items-center gap-2">
                      <span
                        data-cribbage-count={state.pegCount}
                        className={`px-3 py-0.5 rounded-full border text-xs sm:text-sm font-black tabular-nums ${
                          state.pegCount === 15 || state.pegCount === 31
                            ? 'bg-amber-500/35 border-amber-300 text-amber-100'
                            : 'bg-black/45 border-emerald-300/45 text-emerald-100'
                        }`}
                      >
                        Tổng: {state.pegCount} / 31
                      </span>
                      {state.pegSequence.length > 0 &&
                        state.pegSequence[state.pegSequence.length - 1].reason && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/30 border border-rose-300 text-[10px] font-black text-rose-100">
                            🔥 {state.pegSequence[state.pegSequence.length - 1].reason}
                          </span>
                        )}
                    </div>

                    <div className="flex items-center justify-center gap-1 overflow-hidden min-h-[58px]">
                      {state.pegSequence.length === 0 ? (
                        <span className="text-[11px] font-bold text-emerald-200/75">
                          Chưa có lá nào trong chuỗi — {currentPlayer.name} mở lá đầu tiên!
                        </span>
                      ) : (
                        state.pegSequence.map((play, idx) => (
                          <div key={`${play.card.id}-${idx}`} className="flex flex-col items-center gap-0.5">
                            <CribbagePlayingCard card={play.card} compact />
                            <span
                              className={`w-2 h-2 rounded-full ${
                                play.side === 0 ? 'bg-rose-400' : 'bg-sky-400'
                              }`}
                            />
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {state.stage === 'show' && state.showSummary && (
                  <div className="w-full grid grid-cols-3 gap-1 sm:gap-1.5">
                    {renderShowSectionCard(state.showSummary.nonDealer)}
                    {renderShowSectionCard(state.showSummary.dealer)}
                    {renderShowSectionCard(state.showSummary.crib)}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Interactive Hand Tray */}
            <div className="shrink-0 flex flex-col items-center gap-1">
              <div className="flex items-end justify-center gap-1 sm:gap-1.5 min-h-[64px] sm:min-h-[70px]">
                {handTrayCards.length === 0 ? (
                  <span className="text-[11px] font-bold text-emerald-200/75 pb-3">
                    Đã đánh hết 4 lá vòng Đếm 31!
                  </span>
                ) : (
                  handTrayCards.map((card) => {
                    const isSelected = selectedDiscardIds.includes(card.id);
                    const isHinted = hintCardSet.has(card.id);
                    const canTapCard =
                      canDiscardNow || (isMyPegTurn && legalPegSet.has(card.id));

                    return (
                      <CribbagePlayingCard
                        key={card.id}
                        card={card}
                        selected={isSelected}
                        highlighted={isHinted}
                        disabled={state.stage === 'pegging' && isMyPegTurn && !legalPegSet.has(card.id)}
                        onClick={canTapCard ? () => handleCardClick(card) : undefined}
                      />
                    );
                  })
                )}
              </div>
            </div>

            {/* 1.4s Zero-Blur Callout Ribbon */}
            {calloutRibbon && (
              <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-orange-500 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
                {calloutRibbon}
              </div>
            )}
          </div>
        </section>

        {/* SLOT 2: SCOREBOARD, STATUS/HINT & STAGE CONTROLS */}
        <aside
          data-ui-slot="controls"
          className="w-full sm:w-[186px] min-[740px]:w-[218px] lg:w-[258px] shrink-0 sm:h-full rounded-2xl border border-amber-400/30 bg-[#1c0e0a]/95 p-2 [@media(min-height:520px)]:p-2.5 pb-2 [@media(min-height:520px)]:pb-11 flex flex-col justify-between gap-1.5 overflow-hidden"
        >
          {/* Top: Both Players Scorecards */}
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5 shrink-0">
            {renderPlayerCard(rosePlayer)}
            {renderPlayerCard(cyanPlayer)}
          </div>

          {/* Middle: Stage Badge + Live Guidance / On-Demand Hint Toast */}
          <div className="rounded-xl border border-amber-300/20 bg-black/35 px-2 py-1.5 space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-1">
              <span
                className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${stageMeta.badgeClass}`}
              >
                {stageMeta.label}
              </span>
              <span className="text-[10px] font-bold text-amber-200/80 tabular-nums">
                Ván {state.round}
              </span>
            </div>
            <div className="text-[10px] leading-snug font-bold text-amber-50/90 line-clamp-2">
              {hintToast ? (
                <span className="text-emerald-300">💡 {hintToast}</span>
              ) : (
                state.statusText
              )}
            </div>
          </div>

          {/* Bottom: Primary Stage Action + Reactions + Chat + Rematch */}
          <div className="space-y-1.5 shrink-0">
            {state.stage === 'discard' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canDiscardNow || busy || selectedDiscardIds.length !== 2}
                  onClick={handleSubmitDiscard}
                  data-cribbage-discard="true"
                  className="flex-1 h-9 sm:h-10 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-[11px] sm:text-xs inline-flex items-center justify-center gap-1 active:scale-[0.97] transition cursor-pointer shadow"
                >
                  <span>📥 Gửi Crib ({selectedDiscardIds.length}/2)</span>
                </button>
                <button
                  type="button"
                  disabled={!canDiscardNow || busy}
                  onClick={handleRequestHint}
                  data-cribbage-hint="true"
                  title="Gợi ý bỏ 2 lá tối ưu"
                  className="h-9 sm:h-10 px-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span className="hidden min-[740px]:inline">Gợi ý</span>
                </button>
              </div>
            )}

            {state.stage === 'pegging' && (
              isMyPegTurn && legalPegCards.length === 0 ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCallGo}
                  data-cribbage-go="true"
                  className="w-full h-9 sm:h-10 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer shadow"
                >
                  <span>➡️ Tiếp (Go)</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!isMyPegTurn || busy}
                  onClick={handleRequestHint}
                  data-cribbage-hint="true"
                  className="w-full h-9 sm:h-10 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer shadow"
                >
                  <Lightbulb className="w-4 h-4 shrink-0" />
                  <span>Gợi ý nước đi</span>
                </button>
              )
            )}

            {state.stage === 'show' && !isGameOver && (
              <button
                type="button"
                disabled={busy}
                onClick={handleNextRound}
                data-cribbage-next="true"
                className="w-full h-9 sm:h-10 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer shadow"
              >
                <span>🔄 Ván Sau</span>
              </button>
            )}

            <div className="flex items-center gap-1">
              {REACTION_EMOJIS.slice(0, 3).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/20 border border-white/10 text-xs flex items-center justify-center cursor-pointer shrink-0"
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="flex-1 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer min-w-0"
              >
                <MessageCircleHeart className="w-3 h-3 shrink-0" />
                <span className="truncate">Chat</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRematch}
                className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>Mới</span>
              </button>
            </div>
          </div>
        </aside>

        {/* GAME OVER MODAL (pb-16 clearance so floating badges never overlap) */}
        {isGameOver && (
          <div className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-3 pb-16">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/60 bg-gradient-to-b from-[#331a11] to-[#160b07] p-4 sm:p-5 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {winnerPlayer ? `${winnerPlayer.name} Vô Địch Cribbage!` : 'Kết Thúc Trận Đấu!'}
              </h2>
              <p className="text-xs sm:text-sm text-amber-200 mt-0.5">{state.statusText}</p>

              <div className="grid grid-cols-2 gap-2 my-3">
                {state.players.map((p) => {
                  const av = getAvatarById(p.avatarId);
                  const won = p.id === state.winnerId;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl p-2.5 border ${
                        won
                          ? 'bg-amber-500/20 border-amber-300/60'
                          : 'bg-white/5 border-white/15'
                      }`}
                    >
                      <div className="text-xl">{av.emoji}</div>
                      <div className="text-xs font-black text-white truncate">{p.name}</div>
                      <div className="text-base font-black text-amber-200">
                        {p.score} / {state.targetScore}đ
                      </div>
                      <div className="text-[10px] text-amber-100/80">
                        Hoàn tất Ván {state.round}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRematch}
                  className="px-4 h-10 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Chơi ván mới</span>
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void onBackToLobby()}
                    className="px-3.5 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    Về sảnh
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* RULES MODAL */}
        {showRules && (
          <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3">
            <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl border border-amber-300/40 bg-[#23120c] p-4 sm:p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-base sm:text-lg font-black text-amber-200">
                  🎴 Luật Cribbage 61 Điểm
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-amber-50/90 list-disc pl-4">
                <li>
                  <strong className="text-amber-300">Giá trị lá bài:</strong> Át = 1, 2–10 giữ nguyên, J/Q/K = 10 khi cộng 15 &amp; Đếm 31. Ai cán mốc <strong>61 điểm</strong> trên bảng chốt gỗ trước thắng ngay lập tức!
                </li>
                <li>
                  <strong className="text-orange-300">📥 1. Chọn Crib:</strong> Mỗi người nhận 6 lá, chọn <strong>2 lá gửi vào Crib</strong> của người Chia bài, sau đó lật <strong>✂️ Lá Cắt</strong> (nếu là J, người Chia bài nhận ngay +2đ!).
                </li>
                <li>
                  <strong className="text-emerald-300">⚡ 2. Đếm 31 (Pegging):</strong> Lần lượt đánh bài không để tổng vượt 31: chạm đúng <strong>15 (+2đ)</strong>, <strong>31 (+2đ)</strong>, Đôi/Bộ ba/Tứ quý (<strong>+2/+6/+12đ</strong>), Sảnh 3+ lá (<strong>+3..5đ</strong>), hoặc đánh lá cuối/Go (<strong>+1đ</strong>).
                </li>
                <li>
                  <strong className="text-sky-300">🏆 3. Chấm Điểm (Show):</strong> Người đi trước chấm tay trước → Người chia bài chấm tay → Chấm Crib (kết hợp cùng Lá Cắt): mỗi tổ hợp tổng 15 (+2đ), Đôi (+2đ), Sảnh (+3..5đ), Đồng chất (+4/+5đ), và Nobs J cùng chất lá cắt (+1đ)!
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#1c0e0a] border-l border-amber-300/20 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">💬 Trò chuyện Cribbage</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-xs text-amber-200/60 mt-8">
                  Chưa có tin nhắn. Săn bàn tay 29 điểm huyền thoại nào!
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-2.5 py-1.5 text-xs ${
                      msg.senderId === myPlayerId
                        ? 'bg-amber-600/35 border border-amber-300/35 ml-5'
                        : 'bg-white/10 border border-white/10 mr-5'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-amber-200">{msg.senderName}</div>
                    <div className="text-white break-words">{msg.text}</div>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => void handleSendChatSubmit(e)}
              className="p-2 border-t border-white/15 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhắn tin..."
                maxLength={140}
                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="h-8 w-8 rounded-lg bg-amber-600 hover:bg-amber-500 text-white flex items-center justify-center cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </GameChromeV3>
  );
}
