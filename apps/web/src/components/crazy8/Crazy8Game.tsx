import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  canPlayCrazy8Card,
  getAvatarById,
  getCrazy8TopDiscard,
  getNextCrazy8BotAction,
  type Crazy8Action,
  type Crazy8Card,
  type Crazy8State,
  type Crazy8Suit,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  AlertTriangle,
  ArrowLeft,
  HelpCircle,
  Home,
  Layers,
  Lightbulb,
  Maximize2,
  MessageCircle,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { GameChromeV3, PlayingCardV3 } from '../shared';

export interface Crazy8GameProps {
  snapshot?: RoomSnapshot;
  state: Crazy8State;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: Crazy8Action) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

const SUIT_META: Record<
  Crazy8Suit,
  { symbol: string; name: string; pillClass: string; btnClass: string }
> = {
  spades: {
    symbol: '♠',
    name: 'Bích',
    pillClass: 'bg-slate-800/90 border-slate-300/60 text-white',
    btnClass: 'from-slate-700 to-slate-900 border-slate-300/60 text-white',
  },
  clubs: {
    symbol: '♣',
    name: 'Chuồn',
    pillClass: 'bg-emerald-950/90 border-emerald-300/60 text-emerald-100',
    btnClass: 'from-emerald-700 to-emerald-950 border-emerald-300/60 text-emerald-100',
  },
  diamonds: {
    symbol: '♦',
    name: 'Rô',
    pillClass: 'bg-rose-900/90 border-rose-300/70 text-rose-100',
    btnClass: 'from-orange-500 to-rose-700 border-rose-200/80 text-white',
  },
  hearts: {
    symbol: '♥',
    name: 'Cơ',
    pillClass: 'bg-rose-700/90 border-pink-200/80 text-white',
    btnClass: 'from-rose-500 to-pink-700 border-pink-200/80 text-white',
  },
};

const ALL_SUITS: readonly Crazy8Suit[] = ['spades', 'clubs', 'diamonds', 'hearts'];

export function Crazy8Game({
  snapshot,
  state,
  myPlayerId,
  mode = 'p2p',
  soundEnabled = true,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: Crazy8GameProps) {
  const [pendingWildCard, setPendingWildCard] = useState<Crazy8Card | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [hintCardId, setHintCardId] = useState<string | null>(null);
  const [hintWildSuit, setHintWildSuit] = useState<Crazy8Suit | null>(null);
  const [hintDraw, setHintDraw] = useState(false);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    id: number;
    text: string;
    tone: 'gold' | 'rose' | 'purple';
  } | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const prevTurnRef = useRef(state.turnCount);
  const prevPhaseRef = useRef(state.phase);
  const prevDiscardLenRef = useRef(state.discardPile.length);
  const prevActiveIdRef = useRef<string | null>(
    state.players[state.currentPlayerIndex]?.id ?? null
  );
  const [lastDiscarderId, setLastDiscarderId] = useState<string | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);
  const lastRibbonKeyRef = useRef<string>('');

  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const viewerId =
    isLocalHotseat && activePlayer && !activePlayer.isBot ? activePlayer.id : myPlayerId;

  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === viewerId) ?? state.players[0],
    [state.players, viewerId]
  );
  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== myPlayer?.id),
    [state.players, myPlayer]
  );

  const isMyTurn = state.phase === 'playing' && activePlayer?.id === viewerId;
  const isHost = !snapshot || snapshot.hostId === myPlayerId;
  const topCard = getCrazy8TopDiscard(state);
  const suitInfo = SUIT_META[state.activeSuit];

  const playableIds = useMemo(() => {
    if (!isMyTurn || !myPlayer) return new Set<string>();
    return new Set(
      myPlayer.hand.filter((c) => canPlayCrazy8Card(state, c)).map((c) => c.id)
    );
  }, [isMyTurn, myPlayer, state]);

  useEffect(() => {
    setPendingWildCard(null);
    setHintToast(null);
    setHintCardId(null);
    setHintWildSuit(null);
    setHintDraw(false);
  }, [state.turnCount, state.phase, viewerId]);

  // 1.4s zero-blur Celebratory Callout Ribbon for Crazy 8 / +2 / Reverse / Skip!
  useEffect(() => {
    if (state.discardPile.length <= 1 || !topCard) return;
    const key = `${state.roundNumber}_${state.turnCount}_${state.discardPile.length}_${topCard.id}_${state.activeSuit}`;
    if (key === lastRibbonKeyRef.current) return;
    lastRibbonKeyRef.current = key;

    let next: { text: string; tone: 'gold' | 'rose' | 'purple' } | null = null;
    if (topCard.rank === '8') {
      const sm = SUIT_META[state.activeSuit];
      next = { text: `🌟 CRAZY 8 ĐỔI CHẤT ${sm.symbol}!`, tone: 'gold' };
    } else if (topCard.rank === '2') {
      next = { text: `⚡ +${Math.max(2, state.pendingDraw)} RÚT BÀI!`, tone: 'rose' };
    } else if (topCard.rank === 'Q') {
      next = { text: '🔄 ĐỔI CHIỀU!', tone: 'purple' };
    } else if (topCard.rank === 'J') {
      next = { text: '⏭️ MẤT LƯỢT!', tone: 'purple' };
    }

    if (!next) return;
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    setCalloutRibbon({ id: Date.now(), ...next });
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);
  }, [state.activeSuit, state.discardPile.length, state.pendingDraw, state.roundNumber, state.turnCount, topCard]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  // On-Demand Smart Advice — runs getNextCrazy8BotAction STRICTLY on tap (0 render-time AI!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurn || !myPlayer || state.phase !== 'playing') return;
    const simulatedState: Crazy8State = {
      ...state,
      players: state.players.map((p) => (p.id === myPlayer.id ? { ...p, isBot: true } : p)),
    };
    const suggested = getNextCrazy8BotAction(simulatedState);
    if (!suggested) return;

    let msg = '💡 Gợi ý: Chưa có nước đi phù hợp.';
    let cardId: string | null = null;
    let wildSuit: Crazy8Suit | null = null;
    let drawFlag = false;

    if (suggested.type === 'play_card') {
      const card = myPlayer.hand.find((c) => c.id === suggested.cardId);
      cardId = suggested.cardId;
      if (card) {
        const sm = SUIT_META[card.suit];
        if (card.rank === '8' && suggested.chosenSuit) {
          wildSuit = suggested.chosenSuit;
          const targetSuit = SUIT_META[suggested.chosenSuit];
          msg = `💡 Gợi ý: Đánh lá 8${sm.symbol} và đổi sang ${targetSuit.symbol} ${targetSuit.name}!`;
        } else {
          msg = `💡 Gợi ý: Đánh lá ${card.rank}${sm.symbol}!`;
        }
      }
      soundManager.playCard();
    } else if (suggested.type === 'draw_card') {
      drawFlag = true;
      msg =
        state.pendingDraw > 0
          ? `💡 Gợi ý: Không có lá 2 chồng phạt — bấm Nọc rút +${state.pendingDraw} lá!`
          : '💡 Gợi ý: Chưa có lá khớp — bấm Nọc rút 1 lá!';
    }

    setHintCardId(cardId);
    setHintWildSuit(wildSuit);
    setHintDraw(drawFlag);
    setHintToast(msg);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      setHintCardId(null);
      setHintWildSuit(null);
      setHintDraw(false);
      hintTimerRef.current = null;
    }, 3600);
  }, [isMyTurn, myPlayer, state]);

  useEffect(() => {
    if (state.discardPile.length > prevDiscardLenRef.current) {
      setLastDiscarderId(prevActiveIdRef.current);
    } else if (state.discardPile.length <= 1) {
      setLastDiscarderId(null);
    }
    prevDiscardLenRef.current = state.discardPile.length;
    prevActiveIdRef.current = activePlayer?.id ?? null;
  }, [state.discardPile.length, state.turnCount, activePlayer?.id]);

  useEffect(() => {
    if (state.turnCount !== prevTurnRef.current) {
      prevTurnRef.current = state.turnCount;
      if (state.pendingDraw >= 2) {
        soundManager.playBigHit();
      } else {
        soundManager.playCardDeal();
      }
    }
  }, [state.turnCount, state.pendingDraw]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.55 } });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    if (!errorToast) return;
    const t = window.setTimeout(() => setErrorToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [errorToast]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Escape dismissal for Rules modal, Wild-8 suit picker, and Chat drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showRules) {
        setShowRules(false);
      } else if (pendingWildCard) {
        setPendingWildCard(null);
      } else if (showChat) {
        setShowChat(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRules, pendingWildCard, showChat]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  };

  const dispatchAction = async (action: Crazy8Action) => {
    const res = await onAction(action);
    if (res && !res.ok && res.error) {
      soundManager.playAlert();
      setErrorToast(res.error);
    }
  };

  const handleCardClick = (card: Crazy8Card) => {
    if (!isMyTurn || !playableIds.has(card.id)) return;
    if (card.rank === '8') {
      soundManager.playCard();
      setPendingWildCard(card);
      return;
    }
    void dispatchAction({
      type: 'play_card',
      playerId: viewerId,
      cardId: card.id,
    });
  };

  const handlePickWildSuit = (suit: Crazy8Suit) => {
    if (!pendingWildCard || !isMyTurn) return;
    soundManager.playCard();
    void dispatchAction({
      type: 'play_card',
      playerId: viewerId,
      cardId: pendingWildCard.id,
      chosenSuit: suit,
    });
    setPendingWildCard(null);
  };

  const handleDraw = () => {
    if (!isMyTurn) return;
    void dispatchAction({ type: 'draw_card', playerId: viewerId });
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    void onSendChat(trimmed);
    setChatInput('');
  };

  const winner = state.players.find((p) => p.id === state.winnerId) ?? null;
  const chatMessages = snapshot?.chat ?? [];

  // Dynamic card overlap so large hands stay compact without clipping on 667x375
  const handCount = myPlayer?.hand.length ?? 0;
  const overlapClass =
    handCount > 11
      ? '-ml-5 [@media(min-height:520px)]:-ml-4'
      : handCount > 8
        ? '-ml-3.5 [@media(min-height:520px)]:-ml-2.5'
        : '-ml-2 [@media(min-height:520px)]:-ml-1';

  return (
    <GameChromeV3
      preset="casino_purple"
      celebrate={state.phase === 'game_over'}
      leftSlot={
        <>
          {isHost && onBackToLobby && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="h-7 px-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 inline-flex items-center gap-1 text-[11px] font-bold text-white transition cursor-pointer shrink-0"
              title="Quay lại sảnh phòng (đổi game)"
              aria-label="Về sảnh phòng"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sảnh</span>
            </button>
          )}
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              title="Rời phòng"
              aria-label="Rời phòng"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="font-black text-xs sm:text-sm tracking-tight text-fuchsia-100 flex items-center gap-1 shrink-0">
            <span>🎱</span>
            <span className="hidden md:inline">Bài Tám Điên</span>
          </span>
          <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] font-bold text-fuchsia-200 shrink-0">
            Ván {state.roundNumber}
          </span>
        </>
      }
      centerSlot={
        <div className="text-[11px] sm:text-xs font-bold text-purple-100/95 truncate max-w-full">
          {state.lastEvent}
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Luật chơi"
            aria-label="Mở luật chơi Bài Tám Điên"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onSendChat && (
            <button
              type="button"
              onClick={() => setShowChat((v) => !v)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Trò chuyện"
              aria-label={showChat ? 'Đóng khung trò chuyện' : 'Mở khung trò chuyện'}
              aria-expanded={showChat}
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2 py-1 [@media(min-height:520px)]:py-3 flex flex-col justify-between gap-1 [@media(min-height:520px)]:gap-3 overflow-hidden">
        {/* Top Row: Opponents Strip */}
        <div
          data-ui-slot="opponent"
          data-ui-label="Khu Đối Thủ"
          className="shrink-0 flex items-center justify-center gap-2 flex-wrap"
        >
          {opponents.map((opp) => {
            const isOppTurn = state.phase === 'playing' && activePlayer?.id === opp.id;
            const avatar = getAvatarById(opp.avatarId);
            return (
              <div
                key={opp.id}
                className={`flex items-center gap-2 px-2.5 py-1 [@media(min-height:520px)]:px-3.5 [@media(min-height:520px)]:py-1.5 rounded-xl border transition-all ${
                  isOppTurn
                    ? 'bg-slate-950/92 border-amber-300/80 shadow-[0_0_16px_rgba(251,191,36,0.35)] scale-[1.02]'
                    : 'bg-slate-950/45 border-white/15'
                }`}
              >
                <span
                  className="w-6 h-6 [@media(min-height:520px)]:w-7 [@media(min-height:520px)]:h-7 rounded-full flex items-center justify-center text-xs [@media(min-height:520px)]:text-sm border border-white/30"
                  style={{ backgroundColor: opp.color }}
                >
                  {avatar.emoji}
                </span>
                <div className="leading-tight">
                  <div className="text-[11px] [@media(min-height:520px)]:text-xs font-extrabold text-white max-w-[90px] truncate">
                    {opp.name}
                  </div>
                  <div className="text-[10px] text-fuchsia-200/80 font-bold tabular-nums">
                    {opp.score} đ
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums ${
                    opp.hand.length <= 2
                      ? 'bg-rose-500/80 text-white animate-pulse'
                      : 'bg-white/15 text-fuchsia-100'
                  }`}
                >
                  <Layers className="w-3 h-3" /> {opp.hand.length}
                </span>
              </div>
            );
          })}
        </div>

        {/* Center Felt Arena: Draw Deck · Discard Pile · Active Suit & +2 Stack Badge */}
        <div
          data-ui-slot="table"
          data-ui-label="Sân Bài Giữa"
          className="relative flex-1 min-h-0 flex items-center justify-center"
        >
          {/* 1.4s zero-blur Callout Ribbon */}
          {calloutRibbon && (
            <div
              key={calloutRibbon.id}
              role="status"
              aria-live="polite"
              className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full font-black text-xs sm:text-sm tracking-wide border shadow-xl whitespace-nowrap ${
                calloutRibbon.tone === 'rose'
                  ? 'bg-gradient-to-r from-rose-600 to-orange-600 text-white border-rose-200'
                  : calloutRibbon.tone === 'purple'
                    ? 'bg-gradient-to-r from-fuchsia-500 via-purple-500 to-indigo-500 text-white border-fuchsia-200'
                    : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white border-amber-200'
              }`}
            >
              {calloutRibbon.text}
            </div>
          )}
          <div className="flex items-center justify-center gap-3 sm:gap-6 [@media(min-height:520px)]:gap-10 px-4 py-2 [@media(min-height:520px)]:px-8 [@media(min-height:520px)]:py-5 rounded-3xl bg-slate-950/88 border border-fuchsia-300/25 shadow-2xl">
            {/* Draw Deck */}
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                disabled={!isMyTurn}
                onClick={handleDraw}
                className={`relative group transition-transform ${
                  isMyTurn
                    ? playableIds.size === 0 || state.pendingDraw > 0
                      ? 'scale-105 cursor-pointer'
                      : 'hover:scale-105 active:scale-95 cursor-pointer'
                    : 'opacity-85 cursor-default'
                }`}
                aria-label={
                  state.pendingDraw > 0
                    ? `Rút phạt ${state.pendingDraw} lá từ nọc (${state.drawPile.length} lá còn lại)`
                    : `Rút 1 lá từ nọc (${state.drawPile.length} lá còn lại)`
                }
              >
                <PlayingCardV3
                  rank="8"
                  suit="spades"
                  faceDown
                  size="md"
                  highlighted={hintDraw || (isMyTurn && (playableIds.size === 0 || state.pendingDraw > 0))}
                  badge={hintDraw ? '💡 RÚT' : `${state.drawPile.length}`}
                />
              </button>
              <span className="text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-fuchsia-100/90">
                {state.pendingDraw > 0 ? `Rút +${state.pendingDraw}` : 'Nọc rút'}
              </span>
            </div>

            {/* Active Discard Card */}
            <div className="flex flex-col items-center gap-1">
              {topCard ? (
                <div
                  key={`discard_${state.discardPile.length}_${topCard.id}`}
                  className={
                    state.discardPile.length > 1
                      ? lastDiscarderId === viewerId
                        ? 'anim-card-from-bottom'
                        : 'anim-card-from-top'
                      : ''
                  }
                >
                  <PlayingCardV3
                    rank={topCard.rank}
                    suit={topCard.suit}
                    size="md"
                    badge={topCard.rank === '8' ? 'WILD' : undefined}
                  />
                </div>
              ) : (
                <div className="w-[54px] h-[78px] rounded-xl border-2 border-dashed border-white/25" />
              )}
              <span className="text-[10px] [@media(min-height:520px)]:text-xs font-bold text-white/75">
                Bài bàn
              </span>
            </div>

            {/* Suit & Direction & Pending Draw Info Column */}
            <div className="flex flex-col items-start gap-1.5 min-w-[125px] sm:min-w-[165px]">
              <div className="text-[10px] uppercase tracking-wider font-extrabold text-fuchsia-200/80">
                Chất hiện tại
              </div>
              <div
                key={`suit_${state.activeSuit}_${state.discardPile.length}`}
                className={`${state.discardPile.length > 1 ? 'anim-tile-pop ' : ''}inline-flex items-center gap-1.5 px-3 py-1 [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-1.5 rounded-xl border-2 font-black text-xs [@media(min-height:520px)]:text-base shadow-lg ${suitInfo.pillClass}`}
              >
                <span className="text-base [@media(min-height:520px)]:text-xl leading-none">
                  {suitInfo.symbol}
                </span>
                <span>{suitInfo.name}</span>
              </div>

              <div className="flex items-center gap-1.5 text-[10px] [@media(min-height:520px)]:text-xs font-bold text-white/80">
                <RefreshCw
                  className={`w-3.5 h-3.5 text-fuchsia-300 ${
                    state.direction === -1 ? '-scale-x-100' : ''
                  }`}
                />
                <span>{state.direction === 1 ? 'Thuận chiều' : 'Ngược chiều'}</span>
              </div>

              {state.pendingDraw > 0 && (
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-600/90 border border-rose-200/80 text-white text-[11px] font-black shadow-lg animate-pulse">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Phạt +{state.pendingDraw} lá!</span>
                </div>
              )}

              {isMyTurn && (
                <button
                  type="button"
                  onClick={handleDraw}
                  aria-label={
                    state.pendingDraw > 0
                      ? `Nhận phạt rút ${state.pendingDraw} lá`
                      : 'Rút 1 lá từ nọc'
                  }
                  className={`arcade-btn-3d mt-0.5 px-3 py-1 [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-1.5 rounded-xl font-black text-[11px] [@media(min-height:520px)]:text-xs cursor-pointer ${
                    state.pendingDraw > 0
                      ? 'bg-gradient-to-b from-rose-400 to-rose-600 text-white'
                      : playableIds.size === 0
                        ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950'
                        : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  {state.pendingDraw > 0
                    ? `Nhận phạt +${state.pendingDraw} lá`
                    : playableIds.size === 0
                      ? 'Rút 1 lá (hết bài đánh)'
                      : 'Rút 1 lá'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Player Hand Fan + Status */}
        <div
          data-ui-slot="hand"
          data-ui-label="Bài Trên Tay"
          className="relative shrink-0 flex flex-col gap-1"
        >
          {/* On-Demand Smart Hint Toast — docked cleanly just above hand strip */}
          {hintToast && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 font-black text-[11px] sm:text-xs shadow-xl anim-tile-pop max-w-[92vw] truncate"
            >
              {hintToast}
            </div>
          )}

          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2">
              {myPlayer && (
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-xs border border-white/30"
                  style={{ backgroundColor: myPlayer.color }}
                >
                  {getAvatarById(myPlayer.avatarId).emoji}
                </span>
              )}
              <span className="text-xs [@media(min-height:520px)]:text-sm font-black text-white">
                {myPlayer?.name ?? 'Bạn'} ({handCount} lá · {myPlayer?.score ?? 0}đ)
              </span>
              {isMyTurn ? (
                <>
                  <button
                    type="button"
                    onClick={handleSmartHint}
                    title="Gợi ý lá bài tối ưu"
                    aria-label="Gợi ý nước đi Bài Tám Điên tối ưu"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300 hover:bg-amber-200 text-slate-950 text-[10px] sm:text-xs font-black shadow-xs active:scale-95 transition cursor-pointer shrink-0"
                  >
                    <Lightbulb className="w-3 h-3 text-amber-800 shrink-0" />
                    <span>Gợi ý</span>
                  </button>
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/70 text-[10px] font-black text-amber-200">
                    ✨ Lượt của bạn
                  </span>
                </>
              ) : (
                <span className="text-[10px] font-bold text-white/65">
                  Đang chờ {activePlayer?.name}...
                </span>
              )}
            </div>
            <div className="hidden sm:flex items-center gap-2 text-[10px] font-bold text-fuchsia-200/80">
              <span>8: Đổi chất</span>
              <span>·</span>
              <span>2: +2 lá</span>
              <span>·</span>
              <span>J: Mất lượt</span>
              <span>·</span>
              <span>Q: Đảo chiều</span>
            </div>
          </div>

          <div className="w-full overflow-x-auto no-scrollbar pb-0.5 pt-2 [@media(min-height:520px)]:pt-3">
            <div className="flex items-end justify-center min-w-max px-4">
              {myPlayer?.hand.map((card, idx) => {
                const canPlay = isMyTurn && playableIds.has(card.id);
                const isHinted = hintCardId === card.id;
                return (
                  <div
                    key={card.id}
                    className={`${idx === 0 ? '' : overlapClass} transition-transform duration-150 ${
                      isHinted
                        ? '-translate-y-3 z-30 rounded-xl ring-4 ring-amber-300 animate-pulse'
                        : canPlay
                          ? 'hover:-translate-y-2.5 hover:z-20'
                          : ''
                    }`}
                  >
                    <PlayingCardV3
                      rank={card.rank}
                      suit={card.suit}
                      size="sm"
                      selected={isHinted}
                      highlighted={canPlay || isHinted}
                      disabled={isMyTurn && !canPlay}
                      badge={isHinted ? '💡' : card.rank === '8' ? 'WILD' : card.rank === '2' ? '+2' : undefined}
                      onClick={canPlay ? () => handleCardClick(card) : undefined}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Fixed z-50 Wild 8 Suit Picker Modal (never clips on 390px height!) */}
      {pendingWildCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chọn chất mới cho lá 8 Điên"
          onClick={() => setPendingWildCard(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/96 border border-amber-300/60 p-4 text-center shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-black text-sm text-amber-200">
                <Sparkles className="w-4 h-4" /> Lá 8 Điên — Chọn Chất Mới!
              </span>
              <button
                type="button"
                onClick={() => setPendingWildCard(null)}
                aria-label="Đóng chọn chất lá 8 Điên"
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {ALL_SUITS.map((suit) => {
                const meta = SUIT_META[suit];
                return (
                  <button
                    key={suit}
                    type="button"
                    onClick={() => handlePickWildSuit(suit)}
                    aria-label={`Đổi sang chất ${meta.name}`}
                    className={`arcade-btn-3d py-3 rounded-2xl bg-gradient-to-b border-2 font-black text-base flex items-center justify-center gap-2 cursor-pointer ${meta.btnClass} ${
                      hintWildSuit === suit ? 'ring-4 ring-amber-300 animate-pulse' : ''
                    }`}
                  >
                    <span className="text-2xl leading-none">{meta.symbol}</span>
                    <span>
                      {meta.name}
                      {hintWildSuit === suit ? ' 💡' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Error Toast */}
      {errorToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-rose-600 text-white text-xs font-extrabold shadow-lg"
        >
          {errorToast}
        </div>
      )}

      {/* Centered Game Over Modal */}
      {state.phase === 'game_over' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Kết quả ván Bài Tám Điên"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-3"
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/96 border border-fuchsia-300/50 p-4 [@media(min-height:520px)]:p-6 text-center shadow-2xl space-y-3">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-fuchsia-400/25 border border-fuchsia-300/60 text-amber-200 mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <h2 className="text-lg [@media(min-height:520px)]:text-2xl font-black text-white">
              {winner ? `${winner.name} Hết Bài & Thắng! 🎱` : 'Kết Thúc Ván Bài!'}
            </h2>
            <p className="text-xs [@media(min-height:520px)]:text-sm text-fuchsia-100/85 font-semibold">
              {state.winReason ?? state.lastEvent}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {state.players.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl p-2 border ${
                    p.id === state.winnerId
                      ? 'bg-amber-400/20 border-amber-300/70'
                      : 'bg-white/10 border-white/15'
                  }`}
                >
                  <div className="text-xs font-extrabold text-white truncate">{p.name}</div>
                  <div className="text-base font-black text-amber-200 tabular-nums">{p.score} đ</div>
                  <div className="text-[10px] text-white/70">Còn {p.hand.length} lá</div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                aria-label="Chơi ván Bài Tám Điên tiếp theo"
                onClick={() => void dispatchAction({ type: 'next_round', playerId: myPlayerId })}
                className="arcade-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950 font-black text-xs sm:text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Ván Tiếp Theo
              </button>
              {isHost && onBackToLobby && (
                <button
                  type="button"
                  aria-label="Quay lại sảnh đổi trò chơi"
                  onClick={() => void onBackToLobby()}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm cursor-pointer"
                >
                  Đổi Game
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Bài Tám Điên (Crazy Eights)"
          onClick={() => setShowRules(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/96 border border-white/20 p-4 space-y-2.5 text-left"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-fuchsia-200">🎱 Luật Bài Tám Điên (Crazy Eights)</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi Bài Tám Điên"
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs text-white/90 space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>Mỗi người được chia 7 lá. Đánh lá trùng <strong>Chất</strong> hoặc trùng <strong>Số</strong> với lá trên bàn.</li>
              <li><strong>Lá 8 (Wild):</strong> Đánh bất kỳ lúc nào (khi không bị phạt +2) và chọn chất mới!</li>
              <li><strong>Lá 2:</strong> Cộng phạt <strong>+2 lá</strong> cho người kế tiếp (có thể chồng thêm lá 2 để cộng dồn +4, +6!).</li>
              <li><strong>Lá J:</strong> Bỏ lượt người kế tiếp. <strong>Lá Q:</strong> Đảo chiều vòng chơi (trong 2 người được đi tiếp).</li>
              <li>Ai hết bài trên tay đầu tiên sẽ giành chiến thắng và cộng điểm từ bài còn lại của đối thủ!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {showChat && onSendChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trò chuyện Bài Tám Điên"
          className="fixed right-2 top-11 bottom-2 w-64 sm:w-72 z-40 rounded-2xl bg-slate-950/96 border border-white/20 flex flex-col overflow-hidden shadow-2xl"
        >
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/15">
            <span className="text-xs font-black text-fuchsia-100">💬 Trò chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng trò chuyện"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {onSendReaction && (
            <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/10">
              {REACTION_EMOJIS.slice(0, 6).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`Thả cảm xúc ${emoji}`}
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="text-base hover:scale-125 transition-transform cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5 text-xs">
            {chatMessages.length === 0 ? (
              <p className="text-white/55 text-center py-4">Chưa có tin nhắn nào</p>
            ) : (
              chatMessages.slice(-24).map((m) => (
                <div key={m.id} className="rounded-xl bg-white/10 px-2.5 py-1.5">
                  <span className="font-extrabold text-fuchsia-200">{m.senderName}: </span>
                  <span className="text-white/95 break-words">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleChatSubmit} className="p-2 border-t border-white/15 flex gap-1.5">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Nhắn gì đó..."
              aria-label="Nhập tin nhắn trò chuyện"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-white/15 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-fuchsia-300"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="p-1.5 rounded-xl bg-fuchsia-400 text-slate-950 font-black cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
