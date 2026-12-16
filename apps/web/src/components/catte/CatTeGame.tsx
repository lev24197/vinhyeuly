import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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
  CATTE_RANK_LABELS,
  CATTE_SUIT_SYMBOLS,
  canCatTeCardBeat,
  formatCatTeCard,
  getCatTePlayer,
  getCurrentCatTePlayer,
  getNextCatTeBotAction,
  isCatTeRedSuit,
  type CatTeAction,
  type CatTeCard,
  type CatTeState,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Crown,
  Eye,
  HelpCircle,
  History,
  Lightbulb,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface CatTeGameProps {
  snapshot: RoomSnapshot;
  state: CatTeState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: CatTeAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function CatTeCardFace({
  card,
  faceDown = false,
  size = 'hand',
  selected = false,
  hinted = false,
  canBeat = false,
  isWinning = false,
  dimmed = false,
  onClick,
}: {
  card: CatTeCard;
  faceDown?: boolean;
  size?: 'table' | 'hand';
  selected?: boolean;
  hinted?: boolean;
  canBeat?: boolean;
  isWinning?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
}) {
  const rankStr = CATTE_RANK_LABELS[card.rank] ?? '?';
  const suitStr = CATTE_SUIT_SYMBOLS[card.suit] ?? '';
  const isRed = isCatTeRedSuit(card.suit);

  const dims =
    size === 'table'
      ? 'w-[46px] h-[64px] [@media(min-height:520px)]:w-[72px] [@media(min-height:520px)]:h-[104px] rounded-lg [@media(min-height:520px)]:rounded-xl'
      : 'w-[54px] h-[76px] [@media(min-height:520px)]:w-[78px] [@media(min-height:520px)]:h-[112px] rounded-xl [@media(min-height:520px)]:rounded-2xl';

  if (faceDown) {
    return (
      <div
        className={`relative shrink-0 select-none ${dims} border-2 border-amber-300/70 bg-gradient-to-br from-[#4C1D95] via-[#3B0764] to-[#1E1B4B] shadow-md flex items-center justify-center`}
      >
        <div className="absolute inset-1 rounded-md border border-amber-300/35 pointer-events-none" />
        <span className="text-base [@media(min-height:520px)]:text-2xl opacity-85">🙈</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={`relative shrink-0 select-none ${dims} bg-white border-2 shadow-lg flex flex-col items-center justify-center transition-all duration-150 ${
        isRed ? 'text-rose-600' : 'text-slate-900'
      } ${
        hinted
          ? '-translate-y-3 [@media(min-height:520px)]:-translate-y-4 border-amber-300 ring-4 ring-amber-300/90 shadow-amber-400/50 z-30 animate-pulse'
          : selected
          ? '-translate-y-2.5 [@media(min-height:520px)]:-translate-y-3.5 border-amber-400 ring-2 ring-amber-400 shadow-amber-400/40 z-20'
          : isWinning
          ? 'border-amber-400 ring-2 ring-amber-300 shadow-amber-400/35'
          : canBeat
          ? 'border-emerald-400 ring-2 ring-emerald-400/80 shadow-emerald-400/25'
          : 'border-slate-200'
      } ${onClick ? 'cursor-pointer hover:-translate-y-1.5' : 'cursor-default'} ${
        dimmed ? 'opacity-55' : ''
      }`}
    >
      <span
        className={`absolute top-0.5 left-1 font-black leading-none ${
          size === 'table'
            ? 'text-[10px] [@media(min-height:520px)]:text-xs'
            : 'text-[11px] [@media(min-height:520px)]:text-sm'
        }`}
      >
        {rankStr}
      </span>
      <span
        className={`font-black leading-none ${
          size === 'table'
            ? 'text-xl [@media(min-height:520px)]:text-3xl'
            : 'text-2xl [@media(min-height:520px)]:text-4xl'
        }`}
      >
        {suitStr}
      </span>
      {size === 'hand' && (
        <span className="absolute bottom-0.5 right-1 font-black text-[11px] [@media(min-height:520px)]:text-sm leading-none rotate-180">
          {rankStr}
        </span>
      )}
      {hinted && size === 'hand' && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-[9px] font-black px-1.5 py-0.2 rounded-full bg-amber-300 text-slate-950 shadow-sm whitespace-nowrap">
          💡 Gợi ý
        </span>
      )}
      {canBeat && size === 'hand' && !selected && !hinted && (
        <span className="absolute -top-2 right-0.5 text-[8px] font-black px-1 py-0.2 rounded-full bg-emerald-500 text-white shadow-xs">
          Ăn
        </span>
      )}
    </button>
  );
}

export function CatTeGame({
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
}: CatTeGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [hintCardId, setHintCardId] = useState<string | null>(null);
  const [hintAction, setHintAction] = useState<'PLAY_CARD' | 'FOLD_CARD' | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    id: number;
    text: string;
    tone: 'gold' | 'emerald' | 'purple';
  } | null>(null);
  const [revealedLocalPlayerId, setRevealedLocalPlayerId] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevChatCount = useRef<number>(snapshot.chat.length);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevRoundOverKey = useRef<string>('');
  const hintTimerRef = useRef<number | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);
  const lastRibbonKeyRef = useRef<string>('');

  const humanPlayers = useMemo(() => state.players.filter((p) => !p.isBot), [state.players]);
  const isMultiHumanLocal = mode === 'local' && humanPlayers.length >= 2;
  const currentPlayer = getCurrentCatTePlayer(state);

  const actingPlayer = useMemo(() => {
    if (mode === 'local' && currentPlayer && !currentPlayer.isBot && !currentPlayer.eliminated) {
      return currentPlayer;
    }
    return getCatTePlayer(state, myPlayerId) ?? state.players[0];
  }, [mode, state, currentPlayer, myPlayerId]);

  const isMyTurn =
    state.phase !== 'round_over' &&
    currentPlayer.id === actingPlayer.id &&
    !actingPlayer.eliminated;
  const isLeading = isMyTurn && state.trickWinningCard === null;

  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== actingPlayer.id),
    [state.players, actingPlayer.id]
  );

  const needsPrivacyShield =
    isMultiHumanLocal &&
    isMyTurn &&
    revealedLocalPlayerId !== `${state.round}_${state.trickNumber}_${actingPlayer.id}`;

  // Clear selection & smart hint whenever turn or hand changes
  useEffect(() => {
    setSelectedCardId(null);
    setHintToast(null);
    setHintCardId(null);
    setHintAction(null);
  }, [state.round, state.trickNumber, state.currentPlayerIndex, actingPlayer.id]);

  // Dramatic 1.4s Callout Ribbon for THẮNG TÙNG!, GIỮ TÙNG!, CHƯNG BÀI!
  useEffect(() => {
    const tonTotal = state.players.reduce((s, p) => s + (p.hasTon ? 1 : 0), 0);
    const key = `${state.round}_${state.phase}_${state.trickNumber}_${tonTotal}_${state.lastBanner ?? ''}_${state.winReason ?? ''}`;
    if (key === lastRibbonKeyRef.current) return;
    lastRibbonKeyRef.current = key;

    const upperBanner = `${state.lastBanner ?? ''} ${state.winReason ?? ''}`.toUpperCase();
    let next: { text: string; tone: 'gold' | 'emerald' | 'purple' } | null = null;
    if (upperBanner.includes('THẮNG TÙNG') || upperBanner.includes('THẮNG TRẮNG')) {
      next = {
        text: upperBanner.includes('THẮNG TRẮNG') ? '👑 THẮNG TRẮNG!' : '👑 THẮNG TÙNG!',
        tone: 'gold',
      };
    } else if (state.phase === 'chung_round' && state.trickPlays.length === 0) {
      next = { text: '⚡ CHƯNG BÀI!', tone: 'purple' };
    } else if (upperBanner.includes('GIỮ TÙNG') || upperBanner.includes('CÓ TỒN') || upperBanner.includes('CHẾT TÙNG')) {
      next = { text: '🔥 GIỮ TÙNG!', tone: 'emerald' };
    }

    if (!next) return;
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    setCalloutRibbon({ id: Date.now(), ...next });
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);
  }, [state.lastBanner, state.phase, state.players, state.round, state.trickNumber, state.trickPlays.length, state.winReason]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  // On-Demand Smart Advice — runs getNextCatTeBotAction STRICTLY on tap (0 render-time AI!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurn || needsPrivacyShield || state.phase === 'round_over') return;
    const simulatedState: CatTeState = {
      ...state,
      players: state.players.map((p) => (p.id === actingPlayer.id ? { ...p, isBot: true } : p)),
    };
    const suggested = getNextCatTeBotAction(simulatedState);
    if (!suggested || (suggested.type !== 'PLAY_CARD' && suggested.type !== 'FOLD_CARD')) return;

    const card = actingPlayer.hand.find((c) => c.id === suggested.cardId);
    const label = card ? formatCatTeCard(card) : '';
    setSelectedCardId(suggested.cardId);
    setHintCardId(suggested.cardId);
    setHintAction(suggested.type);

    const msg =
      suggested.type === 'PLAY_CARD'
        ? state.phase === 'chung_round'
          ? `💡 Gợi ý: Chưng lá ${label} để giữ thế bài!`
          : isLeading
            ? `💡 Gợi ý: Mở vòng với lá ${label}!`
            : `💡 Gợi ý: Đánh ${label} để Ăn vòng giữ Tồn!`
        : `💡 Gợi ý: Nên Úp lá ${label} để giữ bài mạnh cho vòng sau!`;

    setHintToast(msg);
    soundManager.playCard();
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      setHintCardId(null);
      setHintAction(null);
      hintTimerRef.current = null;
    }, 3600);
  }, [actingPlayer.hand, actingPlayer.id, isLeading, isMyTurn, needsPrivacyShield, state]);

  // Fullscreen sync
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Round over confetti & win sound
  useEffect(() => {
    const key = `${state.round}_${state.phase}_${state.winnerId ?? ''}`;
    if (state.phase === 'round_over' && key !== prevRoundOverKey.current) {
      prevRoundOverKey.current = key;
      if (state.winnerId === actingPlayer.id) {
        soundManager.playWin();
        try {
          confetti({
            particleCount: 100,
            spread: 78,
            origin: { y: 0.62 },
            colors: ['#F59E0B', '#A855F7', '#F43F5E', '#34D399', '#FDE047'],
          });
        } catch {
          // ignore headless env
        }
      } else {
        soundManager.playCoin();
      }
    }
  }, [state.round, state.phase, state.winnerId, actingPlayer.id]);

  // Unread chat badge
  useEffect(() => {
    if (snapshot.chat.length > prevChatCount.current) {
      const diff = snapshot.chat.length - prevChatCount.current;
      if (!showChatDrawer) setUnreadChat((n) => n + diff);
    }
    prevChatCount.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChatDrawer]);

  useEffect(() => {
    if (showChatDrawer) {
      setUnreadChat(0);
      if (drawerTab === 'chat') chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [showChatDrawer, drawerTab, snapshot.chat.length]);

  // Floating emoji reactions
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({ ...r, leftPct: 16 + Math.floor(Math.random() * 68) });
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

  const dispatchAction = async (action: CatTeAction) => {
    if (action.type === 'PLAY_CARD') soundManager.playCardDeal();
    else if (action.type === 'FOLD_CARD') soundManager.playStone();

    const res = await onAction(action);
    if (!res.ok && res.error) {
      setToastError(res.error);
      setTimeout(() => setToastError(null), 2600);
    } else {
      setSelectedCardId(null);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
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
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    void onSendChat(chatText);
    setChatText('');
  };

  const selectedCard = actingPlayer.hand.find((c) => c.id === selectedCardId) ?? null;
  const canSelectedBeat =
    isMyTurn && selectedCard !== null && canCatTeCardBeat(selectedCard, state.trickWinningCard);
  const canFoldSelected = isMyTurn && !isLeading && selectedCard !== null;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col">
      <GameTable3DBackdrop
        preset="casino_purple"
        celebrate={state.phase === 'round_over'}
      />

      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-9 [@media(min-height:520px)]:h-11 shrink-0 z-30 bg-[#260840]/95 border-b border-amber-300/25 px-2 sm:px-4 flex items-center justify-between gap-1.5 text-amber-50"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 transition cursor-pointer shrink-0"
            title="Rời phòng"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="font-black text-xs sm:text-sm truncate flex items-center gap-1.5">
            <span className="truncate">
              <span className="min-[740px]:hidden">🃏 Cát Tê</span>
              <span className="hidden min-[740px]:inline">🃏 Cát Tê 6 Lá</span>
            </span>
            <span className="text-[10px] font-black px-1.5 py-0.5 rounded-lg bg-amber-400/20 text-amber-200 border border-amber-300/30 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-purple-400/25 text-purple-100 border border-purple-300/30 shrink-0">
              Vòng {state.trickNumber}/6
            </span>
            {state.phase === 'chung_round' && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 text-[#2E0840] shrink-0 animate-pulse">
                👑 Chưng Bài
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-400/25 text-amber-200 animate-pulse">
              Nối lại...
            </span>
          )}

          <GraphicsQualityToggle compact />

          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="p-1.5 sm:px-2 sm:py-1 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 font-extrabold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
              title="Chép link mời"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">{copiedInvite ? 'Đã chép' : 'Link mời'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowChatDrawer(true)}
            title="Chat & Nhật ký"
            className="relative p-1.5 sm:px-2 sm:py-1 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 font-extrabold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden lg:inline">Chat</span>
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-amber-400 text-[#2E0840] text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 transition cursor-pointer"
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
            title="Luật Cát Tê 6 Lá"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 transition cursor-pointer"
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
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-2xl bg-red-600 text-white font-extrabold text-xs shadow-xl animate-pop-in">
          ⚠️ {toastError}
        </div>
      )}

      {/* Rich Deep-Plum & Antique-Gold Southern Felt Table */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-between p-1.5 [@media(min-height:520px)]:p-3 overflow-hidden bg-gradient-to-b from-black/15 via-transparent to-black/30">
        {/* Antique Gold Inner Felt Rim */}
        <div className="absolute inset-1.5 [@media(min-height:520px)]:inset-3 rounded-2xl sm:rounded-3xl border border-amber-300/20 pointer-events-none" />

        {/* Floating Emoji Reactions */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%`, bottom: '12%' }}
              className="absolute animate-float-reaction flex flex-col items-center"
            >
              <span className="text-2xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
              <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full bg-white/95 text-purple-800 shadow-xs whitespace-nowrap">
                {r.senderName}
              </span>
            </div>
          ))}
        </div>

        {/* ZONE 1: Top Opponent Seats */}
        <div
          data-ui-slot="opponent"
          data-ui-label="Khu Đối Thủ"
          className="shrink-0 z-10 flex items-center justify-center gap-1.5 sm:gap-3 flex-wrap"
        >
          {opponents.map((opp) => {
            const av = getAvatarById(opp.avatarId);
            const isOppTurn = state.phase !== 'round_over' && currentPlayer.id === opp.id;
            const isTrickWinner = state.trickWinnerId === opp.id && state.phase !== 'round_over';

            return (
              <div
                key={opp.id}
                className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 [@media(min-height:520px)]:py-1.5 rounded-2xl border transition-all ${
                  opp.eliminated
                    ? 'bg-black/35 border-rose-500/35 opacity-70'
                    : isOppTurn
                    ? 'bg-amber-400/20 border-amber-300 shadow-lg shadow-amber-400/20 scale-[1.02]'
                    : 'bg-black/25 border-amber-200/20'
                }`}
              >
                <span className="text-base [@media(min-height:520px)]:text-xl leading-none">
                  {av.emoji}
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] [@media(min-height:520px)]:text-xs font-black text-amber-50 flex items-center gap-1 truncate max-w-[120px] sm:max-w-[150px]">
                    <span className="truncate">{opp.name}</span>
                    {isTrickWinner && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                    {opp.eliminated ? (
                      <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-rose-500/30 text-rose-200 border border-rose-400/40">
                        💀 Chết Tùng
                      </span>
                    ) : opp.hasTon ? (
                      <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-emerald-500/25 text-emerald-200 border border-emerald-400/40">
                        ✓ Có Tồn ({opp.wonTricks})
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-white/10 text-purple-200">
                        Chưa Tồn
                      </span>
                    )}
                    <span className="text-[9px] font-bold text-amber-200/80">
                      🃏 {opp.hand.length} • 🏆 {state.scores[opp.id] ?? 0}đ
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* ZONE 2: Center Trick Felt & Final 6th-Card Showdown */}
        <div
          data-ui-slot="table"
          data-ui-label="Sân Bài Giữa"
          className="relative flex-1 min-h-0 z-10 flex flex-col items-center justify-center gap-1 [@media(min-height:520px)]:gap-2 overflow-hidden px-2"
        >
          {/* Dramatic 1.4s Callout Ribbon (pointer-events-none, zero backdrop-filter!) */}
          {calloutRibbon && (
            <div
              key={calloutRibbon.id}
              className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full font-black text-xs sm:text-sm tracking-wide border shadow-xl whitespace-nowrap ${
                calloutRibbon.tone === 'emerald'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-200'
                  : calloutRibbon.tone === 'purple'
                    ? 'bg-gradient-to-r from-fuchsia-500 via-purple-500 to-amber-400 text-white border-amber-200'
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

          {/* Inline Banner / Status */}
          {state.lastBanner && !calloutRibbon && (
            <div className="shrink-0 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-500/30 via-yellow-400/30 to-amber-500/30 border border-amber-300/50 text-amber-100 font-black text-[10px] [@media(min-height:520px)]:text-xs whitespace-nowrap shadow-sm">
              {state.lastBanner}
            </div>
          )}

          {state.phase === 'round_over' ? (
            <div className="bg-black/75 border border-amber-300/50 shadow-xl shrink-0 max-w-xl w-full rounded-2xl px-3 py-2 text-center space-y-1.5 animate-pop-in">
              <div className="font-black text-xs [@media(min-height:520px)]:text-base text-amber-200">
                🏆 {state.winReason}
              </div>

              {state.finalReveals.length > 0 && (
                <div className="flex items-center justify-center gap-2 sm:gap-4 flex-wrap">
                  {state.finalReveals.map((rev) => {
                    const fromSelf = rev.playerId === actingPlayer.id;
                    return (
                      <div
                        key={`${state.round}_final_${rev.playerId}_${rev.card.id}`}
                        className={`flex flex-col items-center gap-0.5 ${
                          fromSelf ? 'anim-card-from-bottom' : 'anim-card-from-top'
                        }`}
                      >
                        <div className={rev.isWinner ? 'anim-tile-pop rounded-xl' : ''}>
                          <CatTeCardFace
                            card={rev.card}
                            size="table"
                            isWinning={rev.isWinner}
                            dimmed={!rev.matchesLedSuit}
                          />
                        </div>
                        <span
                          className={`text-[9px] [@media(min-height:520px)]:text-[11px] font-black px-1.5 py-0.2 rounded-full ${
                            rev.isWinner
                              ? 'bg-amber-300 text-[#2E0840]'
                              : 'bg-white/12 text-amber-100'
                          }`}
                        >
                          {rev.isWinner ? '👑 ' : rev.isLeader ? '🎯 ' : ''}
                          {rev.playerName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 sm:gap-3.5">
              {state.trickPlays.length === 0 ? (
                <div className="px-4 py-2 rounded-2xl bg-black/25 border border-amber-300/25 text-center text-amber-100/85 text-xs [@media(min-height:520px)]:text-sm font-bold">
                  {state.phase === 'chung_round'
                    ? `👑 Vòng 5 — ${currentPlayer.name} ra bài Chưng!`
                    : `🃏 Vòng ${state.trickNumber}/4 — ${currentPlayer.name} đánh mở vòng`}
                </div>
              ) : (
                state.trickPlays.map((tp, idx) => {
                  const isCurrentLead =
                    tp.action === 'play' &&
                    state.trickWinnerId === tp.playerId &&
                    state.trickWinningCard?.id === tp.card.id;
                  const fromSelf = tp.playerId === actingPlayer.id;
                  return (
                    <div
                      key={`${state.round}_${state.trickNumber}_${tp.playerId}_${tp.card.id}_${idx}`}
                      className={`flex flex-col items-center gap-0.5 ${
                        fromSelf ? 'anim-card-from-bottom' : 'anim-card-from-top'
                      }`}
                    >
                      <CatTeCardFace
                        card={tp.card}
                        faceDown={tp.action === 'fold'}
                        size="table"
                        isWinning={isCurrentLead}
                      />
                      <span
                        className={`text-[9px] [@media(min-height:520px)]:text-[10px] font-black px-1.5 py-0.2 rounded-full whitespace-nowrap ${
                          isCurrentLead
                            ? 'bg-amber-300 text-[#2E0840]'
                            : 'bg-black/40 text-amber-100/80'
                        }`}
                      >
                        {isCurrentLead ? '👑 ' : tp.action === 'fold' ? '🙈 ' : ''}
                        {tp.playerName.slice(0, 10)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* ZONE 3: Bottom 6-Card Hand + 2 Crystal-Clear Actions */}
        <div className="shrink-0 z-20 flex flex-col items-center gap-1 [@media(min-height:520px)]:gap-2">
          {/* Identity Bar + Turn Prompt + Docked Quick Reactions */}
          <div
            data-ui-slot="status"
            data-ui-label="Thông Tin & Cảm Xúc"
            className="w-full max-w-3xl flex items-center justify-between gap-2 px-1"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-base [@media(min-height:520px)]:text-lg leading-none">
                {getAvatarById(actingPlayer.avatarId).emoji}
              </span>
              <span className="font-black text-xs [@media(min-height:520px)]:text-sm text-amber-50 truncate">
                {actingPlayer.name}
              </span>
              {actingPlayer.eliminated ? (
                <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-rose-500/35 text-rose-100">
                  💀 Chết Tùng
                </span>
              ) : actingPlayer.hasTon ? (
                <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-emerald-500/30 text-emerald-100">
                  ✓ Có Tồn ({actingPlayer.wonTricks})
                </span>
              ) : (
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-white/12 text-amber-200">
                  Chưa Tồn
                </span>
              )}
              <span className="text-[10px] font-extrabold text-amber-200 shrink-0">
                🏆 {state.scores[actingPlayer.id] ?? 0}đ
              </span>
            </div>

            <div className="hidden md:block text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-black/30 text-amber-100 truncate">
              {state.phase === 'round_over'
                ? '🏆 Ván kết thúc!'
                : isMyTurn
                ? isLeading
                  ? state.phase === 'chung_round'
                    ? '👑 Chọn 1 lá để Chưng Bài!'
                    : '✨ Chọn 1 lá để đánh mở vòng!'
                  : `Chọn lá > ${formatCatTeCard(state.trickWinningCard!)} để Ăn, hoặc chọn bất kỳ để Úp!`
                : `⏳ Chờ ${currentPlayer.name}...`}
            </div>

            {/* Docked Quick Reactions (Never Overlaps Felt!) */}
            <div className="flex items-center gap-0.5 shrink-0">
              {REACTION_EMOJIS.slice(0, 4).map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  title={`Thả ${em}`}
                  className="text-sm [@media(min-height:520px)]:text-base hover:scale-125 active:scale-90 transition cursor-pointer leading-none px-0.5"
                >
                  {em}
                </button>
              ))}
              <div className="hidden xl:flex items-center gap-0.5">
                {REACTION_EMOJIS.slice(4).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => void onSendReaction(em)}
                    title={`Thả ${em}`}
                    className="text-base hover:scale-125 active:scale-90 transition cursor-pointer leading-none px-0.5"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 6-Card Hand OR Local Hot-Seat Privacy Curtain */}
          {needsPrivacyShield ? (
            <div
              data-ui-slot="hand"
              data-ui-label="Bài Trên Tay"
              className="h-[78px] [@media(min-height:520px)]:h-[114px] w-full max-w-md rounded-2xl bg-black/70 border border-amber-300/35 flex items-center justify-center gap-3 px-4"
            >
              <span className="text-2xl">{getAvatarById(actingPlayer.avatarId).emoji}</span>
              <div className="text-left text-amber-50">
                <div className="text-xs sm:text-sm font-black">Lượt của {actingPlayer.name}</div>
                <div className="text-[10px] font-semibold text-amber-200/75">
                  Che bài khi chơi chung 1 máy
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setRevealedLocalPlayerId(
                    `${state.round}_${state.trickNumber}_${actingPlayer.id}`
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#2E0840] font-black text-xs shadow-md flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Xem bài
              </button>
            </div>
          ) : (
            <div
              data-ui-slot="hand"
              data-ui-label="Bài Trên Tay"
              className="flex items-end justify-center gap-1.5 [@media(min-height:520px)]:gap-2.5 pt-2 [@media(min-height:520px)]:pt-3"
            >
              {actingPlayer.hand.map((card) => {
                const beats =
                  isMyTurn &&
                  !isLeading &&
                  canCatTeCardBeat(card, state.trickWinningCard);
                const isSelected = selectedCardId === card.id;
                return (
                  <CatTeCardFace
                    key={card.id}
                    card={card}
                    size="hand"
                    selected={isSelected}
                    hinted={hintCardId === card.id}
                    canBeat={beats}
                    onClick={
                      isMyTurn
                        ? () => setSelectedCardId(isSelected ? null : card.id)
                        : undefined
                    }
                  />
                );
              })}
            </div>
          )}

          {/* Action Buttons Row */}
          <div
            data-ui-slot="controls"
            data-ui-label="Thanh Thao Tác"
            className="shrink-0 flex items-center justify-center gap-2 flex-wrap"
          >
            {state.phase !== 'round_over' ? (
              isMyTurn && !needsPrivacyShield ? (
                <>
                  <button
                    type="button"
                    onClick={handleSmartHint}
                    title="Gợi ý lá nên đánh hoặc úp"
                    className="px-2.5 min-[740px]:px-3 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-amber-300 hover:bg-amber-200 border border-amber-100 text-slate-950 font-black text-[11px] min-[740px]:text-xs sm:text-sm inline-flex items-center gap-1 shadow-md active:scale-95 transition cursor-pointer whitespace-nowrap"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                    <span>Gợi ý</span>
                  </button>

                  <button
                    type="button"
                    disabled={!canSelectedBeat}
                    onClick={() => {
                      if (selectedCard) {
                        void dispatchAction({
                          type: 'PLAY_CARD',
                          playerId: actingPlayer.id,
                          cardId: selectedCard.id,
                        });
                      }
                    }}
                    className={`arcade-btn-3d px-3 min-[740px]:px-4 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-[11px] min-[740px]:text-xs sm:text-sm disabled:opacity-40 cursor-pointer whitespace-nowrap ${
                      hintAction === 'PLAY_CARD' ? 'ring-2 ring-amber-200 animate-pulse' : ''
                    }`}
                  >
                    {isLeading
                      ? state.phase === 'chung_round'
                        ? '👑 Chưng Bài!'
                        : '🃏 Đánh Mở Vòng'
                      : '🔥 Đánh / Ăn Bài'}
                  </button>

                  {!isLeading && (
                    <button
                      type="button"
                      disabled={!canFoldSelected}
                      onClick={() => {
                        if (selectedCard) {
                          void dispatchAction({
                            type: 'FOLD_CARD',
                            playerId: actingPlayer.id,
                            cardId: selectedCard.id,
                          });
                        }
                      }}
                      className={`px-4 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-amber-200/40 text-amber-50 font-black text-xs sm:text-sm disabled:opacity-40 transition cursor-pointer ${
                        hintAction === 'FOLD_CARD' ? 'ring-2 ring-amber-300 animate-pulse' : ''
                      }`}
                    >
                      🙈 Úp Lá Đã Chọn
                    </button>
                  )}
                </>
              ) : (
                <span className="px-3 py-1 rounded-xl bg-black/30 border border-amber-300/25 text-amber-100 text-xs font-bold">
                  {actingPlayer.eliminated
                    ? '💀 Bạn đã Chết Tùng ván này — chờ kết thúc vòng 6...'
                    : `⏳ Đang chờ ${currentPlayer.name} thao tác...`}
                </span>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({ type: 'NEXT_ROUND', playerId: actingPlayer.id })
                  }
                  className="arcade-btn-3d px-4 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-[#2E0840] font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Ván Tiếp Theo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({ type: 'REMATCH', playerId: actingPlayer.id })
                  }
                  className="px-3 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-white/12 hover:bg-white/22 border border-amber-200/30 text-amber-100 font-extrabold text-xs cursor-pointer"
                >
                  Reset Điểm
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void onBackToLobby()}
                    className="px-3 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-white/12 hover:bg-white/22 border border-amber-200/30 text-amber-100 font-extrabold text-xs cursor-pointer"
                  >
                    Phòng Chờ
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {/* Slide-Over Chat & Logs Drawer */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex justify-end"
          onClick={() => setShowChatDrawer(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[290px] sm:w-[340px] max-w-[90vw] h-full bg-white shadow-2xl flex flex-col animate-pop-in text-[#2D1B2E]"
          >
            <div className="px-3.5 py-2.5 border-b border-rose-100 flex items-center justify-between">
              <span className="font-black text-sm">💬 Chat & Nhật Ký Cát Tê</span>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                aria-label="Đóng"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-3 py-1.5 bg-gradient-to-r from-purple-50 to-amber-50 border-b border-rose-100 flex items-center justify-between">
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

            <div className="grid grid-cols-2 border-b border-rose-100 text-xs font-extrabold">
              <button
                type="button"
                onClick={() => setDrawerTab('chat')}
                className={`py-2 flex items-center justify-center gap-1 cursor-pointer ${
                  drawerTab === 'chat'
                    ? 'text-purple-700 border-b-2 border-purple-600 bg-purple-50/40'
                    : 'text-slate-400'
                }`}
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('logs')}
                className={`py-2 flex items-center justify-center gap-1 cursor-pointer ${
                  drawerTab === 'logs'
                    ? 'text-purple-700 border-b-2 border-purple-600 bg-purple-50/40'
                    : 'text-slate-400'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Nhật ký ({state.logs.length})
              </button>
            </div>

            {drawerTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                  {snapshot.chat.map((msg) => (
                    <div
                      key={msg.id}
                      className={
                        msg.system
                          ? 'text-center text-[10px] font-bold text-purple-500 bg-purple-50/60 py-1 px-2 rounded-xl'
                          : `flex flex-col ${msg.senderId === myPlayerId ? 'items-end' : 'items-start'}`
                      }
                    >
                      {msg.system ? (
                        msg.text
                      ) : (
                        <div
                          className={`max-w-[88%] rounded-2xl px-3 py-1.5 text-xs font-semibold ${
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
                  className="p-2.5 border-t border-rose-100 flex gap-1.5"
                >
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn trêu đối thủ..."
                    maxLength={240}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-purple-400"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white transition cursor-pointer"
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
                    className="text-[11px] font-semibold text-slate-600 bg-[#FFFDFB] border border-rose-50 px-2.5 py-1.5 rounded-xl leading-snug"
                  >
                    <span className="mr-1.5">{entry.emoji}</span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#160526]/80 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border-2 border-purple-200 space-y-3 animate-pop-in max-h-[90dvh] overflow-y-auto text-[#2D1B2E]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg">🃏 Luật Cát Tê / Sắc Tê 6 Lá</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng"
                className="p-1.5 rounded-xl hover:bg-purple-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Thắng Trắng</strong>: Vừa chia có <strong>Tứ quý</strong>,{' '}
                <strong>6 lá đồng chất</strong>, hoặc <strong>5+ lá nhỏ hơn 6</strong> thắng ngay!
              </li>
              <li>
                <strong>Vòng 1–4 (Săn Tồn)</strong>: Người sau phải đánh lá{' '}
                <strong>cùng chất &amp; lớn hơn</strong> để ăn vòng (giữ <strong>Tồn</strong>), hoặc{' '}
                <strong>Úp (🙈)</strong> 1 lá bất kỳ xuống bàn.
              </li>
              <li>
                <strong>💀 Chết Tùng &amp; Thắng Tùng</strong>: Sau Vòng 4, ai không ăn được vòng nào sẽ bị <strong>Chết Tùng</strong> (loại ngay). Nếu chỉ còn 1 người sống sót → <strong>Thắng Tùng</strong>!
              </li>
              <li>
                <strong>👑 Vòng 5 (Chưng Bài) &amp; Vòng 6 (Lật Lá Cuối)</strong>: Người thắng Vòng 4 ra bài Chưng; người thắng Vòng 5 được dẫn chất ở lá bài thứ 6 cuối cùng — ai giữ lá cao nhất cùng chất thắng cả ván!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
