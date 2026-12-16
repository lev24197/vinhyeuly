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
  HEARTS_RANK_LABELS,
  HEARTS_SUIT_SYMBOLS,
  findBestHeartsCard,
  formatHeartsCard,
  getHeartsCurrentPlayer,
  getHeartsPlayer,
  getLegalHeartsCardIds,
  isHeartsQueenOfSpades,
  type HeartsAction,
  type HeartsCard,
  type HeartsPlayer,
  type HeartsState,
} from '../../../../../packages/shared/src/games/hearts/index';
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
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameChromeV3 } from '../shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface HeartsGameProps {
  snapshot: RoomSnapshot;
  state: HeartsState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: HeartsAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function PlayingCardTile({
  card,
  size = 'hand',
  legal = true,
  isHint = false,
  disabled = false,
  onClick,
}: {
  card: HeartsCard;
  size?: 'hand' | 'table';
  legal?: boolean;
  isHint?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const isRed = card.suit === 1 || card.suit === 3;
  const isQueenSpades = isHeartsQueenOfSpades(card);
  const rankLabel = HEARTS_RANK_LABELS[card.rank];
  const suitSym = HEARTS_SUIT_SYMBOLS[card.suit];

  if (size === 'table') {
    return (
      <div
        className={`relative w-12 h-[66px] sm:w-16 sm:h-[88px] rounded-xl border-2 bg-gradient-to-b from-white to-slate-100 shadow-lg flex flex-col justify-between p-1.5 select-none ${
          isQueenSpades
            ? 'border-fuchsia-400 ring-2 ring-rose-400/80'
            : card.suit === 3
              ? 'border-rose-300'
              : 'border-slate-300'
        }`}
      >
        <div
          className={`text-xs sm:text-sm font-black leading-none ${
            isRed ? 'text-rose-600' : 'text-slate-900'
          }`}
        >
          {rankLabel}
          <span className="ml-0.5">{suitSym}</span>
        </div>
        <div
          className={`text-xl sm:text-2xl leading-none text-center ${
            isRed ? 'text-rose-600' : isQueenSpades ? 'text-fuchsia-900' : 'text-slate-900'
          }`}
        >
          {suitSym}
        </div>
        <div
          className={`text-[10px] font-black leading-none self-end rotate-180 ${
            isRed ? 'text-rose-600' : 'text-slate-900'
          }`}
        >
          {rankLabel}
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled || !legal}
      onClick={onClick}
      data-hearts-card={card.id}
      data-hearts-legal={legal ? 'true' : 'false'}
      className={`relative w-[44px] h-[62px] md:w-[56px] md:h-[82px] lg:w-[62px] lg:h-[90px] rounded-xl border-2 bg-gradient-to-b from-white to-slate-100 flex flex-col justify-between p-1 md:p-1.5 transition-all duration-150 select-none shrink-0 ${
        isHint
          ? 'border-emerald-400 ring-2 ring-emerald-300 -translate-y-2.5 shadow-[0_8px_18px_rgba(52,211,153,0.55)] z-20 cursor-pointer'
          : isQueenSpades
            ? legal && !disabled
              ? 'border-rose-500 ring-2 ring-fuchsia-400/80 hover:-translate-y-2 shadow-[0_0_12px_rgba(244,63,94,0.45)] cursor-pointer'
              : 'border-rose-400/60 opacity-50 cursor-not-allowed'
            : legal && !disabled
              ? 'border-slate-300 hover:border-amber-400 hover:-translate-y-2 shadow-md cursor-pointer'
              : 'border-slate-400/50 opacity-45 cursor-not-allowed'
      }`}
    >
      <div
        className={`text-[11px] sm:text-xs font-black leading-none text-left ${
          isRed ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <div>{rankLabel}</div>
        <div className="text-[10px] sm:text-[11px]">{suitSym}</div>
      </div>
      <div
        className={`text-base sm:text-xl leading-none text-center ${
          isRed ? 'text-rose-600' : isQueenSpades ? 'text-fuchsia-900' : 'text-slate-900'
        }`}
      >
        {suitSym}
      </div>
      {isQueenSpades && (
        <span className="absolute -top-1.5 -right-1 px-1 rounded bg-rose-600 text-[8px] font-black text-white">
          !
        </span>
      )}
      {isHint && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1 rounded bg-emerald-500 text-[8px] font-black text-white">
          ★
        </span>
      )}
    </button>
  );
}

export function HeartsGame({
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
}: HeartsGameProps) {
  const [busy, setBusy] = useState(false);
  const [hintCardId, setHintCardId] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [readChatCount, setReadChatCount] = useState(snapshot.chat.length);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  const lastBannerKeyRef = useRef<string>('');
  const celebratedMatchRef = useRef<string | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const ribbonTimerRef = useRef<number | null>(null);
  const hintToastTimerRef = useRef<number | null>(null);

  const isHost = snapshot.hostId === myPlayerId;
  const isLocalHotSeat =
    mode === 'local' &&
    state.players.length >= 2 &&
    state.players.every((p) => !p.isBot);

  const currentPlayer = getHeartsCurrentPlayer(state);
  const viewerPlayer: HeartsPlayer = useMemo(() => {
    if (isLocalHotSeat && state.phase === 'playing') {
      return currentPlayer;
    }
    return getHeartsPlayer(state, myPlayerId) ?? state.players[0];
  }, [currentPlayer, isLocalHotSeat, myPlayerId, state]);

  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== viewerPlayer.id),
    [state.players, viewerPlayer.id],
  );

  const isMyTurn =
    state.phase === 'playing' &&
    (isLocalHotSeat ? !currentPlayer.isBot : currentPlayer.id === myPlayerId);

  const isHandOver = state.phase === 'hand_over';
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === viewerPlayer.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);

  const legalCardSet = useMemo(() => {
    if (!isMyTurn) return new Set<string>();
    return new Set(getLegalHeartsCardIds(state, viewerPlayer.id));
  }, [isMyTurn, state, viewerPlayer.id]);

  // Clear hint on turn change
  useEffect(() => {
    setHintCardId(null);
  }, [state.tricksPlayed, state.currentTrick.length, state.currentPlayerIndex, state.phase]);

  // 1.4s zero-blur Callout Ribbon & SFX
  useEffect(() => {
    if (!state.lastBanner) return;
    const key = `${state.handNumber}_${state.tricksPlayed}_${state.currentTrick.length}_${state.phase}_${state.lastBanner}`;
    if (lastBannerKeyRef.current === key) return;
    lastBannerKeyRef.current = key;

    setCalloutRibbon(state.lastBanner);
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);

    if (state.lastBanner.includes('BẮN TRĂNG') || state.lastBanner.includes('Q♠')) {
      soundManager.playBigHit();
      triggerHaptic('success');
      if (state.lastBanner.includes('BẮN TRĂNG')) {
        void confetti({
          particleCount: 65,
          spread: 75,
          origin: { y: 0.55 },
          disableForReducedMotion: true,
        });
      }
    } else if (state.lastBanner.includes('CƠ ĐÃ MỞ')) {
      soundManager.playAlert();
      triggerHaptic('light');
    }
  }, [state.currentTrick.length, state.handNumber, state.lastBanner, state.phase, state.tricksPlayed]);

  useEffect(() => {
    if (state.phase !== 'game_over' || !state.winnerId) {
      celebratedMatchRef.current = null;
      return;
    }
    const key = `${state.winnerId}_${state.handNumber}_${state.updatedAt}`;
    if (celebratedMatchRef.current === key) return;
    celebratedMatchRef.current = key;

    if (state.winnerId === viewerPlayer.id || isLocalHotSeat) {
      soundManager.playWin();
      triggerHaptic('success');
      void confetti({
        particleCount: 85,
        spread: 85,
        origin: { y: 0.56 },
        disableForReducedMotion: true,
      });
    } else {
      soundManager.playAlert();
    }
  }, [isLocalHotSeat, state.handNumber, state.phase, state.updatedAt, state.winnerId, viewerPlayer.id]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
      if (hintToastTimerRef.current !== null) window.clearTimeout(hintToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (showChat) setReadChatCount(snapshot.chat.length);
  }, [showChat, snapshot.chat.length]);

  useEffect(() => {
    const incoming: ReactionEvent[] = (snapshot.recentReactions ?? []).filter(
      (r) => !seenReactionIdsRef.current.has(r.id),
    );
    if (incoming.length === 0) return;
    soundManager.playReaction();
    for (const r of incoming) {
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
    async (action: HeartsAction) => {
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

  const handlePlayCard = useCallback(
    (cardId: string) => {
      if (!isMyTurn || busy || !legalCardSet.has(cardId)) return;
      soundManager.playCardDeal();
      triggerHaptic('light');
      setHintCardId(null);
      setHintToast(null);
      void dispatchAction({
        type: 'PLAY_CARD',
        playerId: viewerPlayer.id,
        cardId,
      });
    },
    [busy, dispatchAction, isMyTurn, legalCardSet, viewerPlayer.id],
  );

  const handleRequestHint = useCallback(() => {
    if (!isMyTurn || busy) return;
    const best = findBestHeartsCard(state, viewerPlayer.id);
    if (!best) return;
    soundManager.playCorrect();
    triggerHaptic('light');
    setHintCardId(best.id);
    setHintToast(`Gợi ý đánh: ${formatHeartsCard(best)}`);
    if (hintToastTimerRef.current !== null) window.clearTimeout(hintToastTimerRef.current);
    hintToastTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      hintToastTimerRef.current = null;
    }, 2400);
  }, [busy, isMyTurn, state, viewerPlayer.id]);

  const handleNextHand = useCallback(() => {
    if (!isHandOver || busy) return;
    soundManager.playCardDeal();
    void dispatchAction({ type: 'NEXT_HAND', playerId: viewerPlayer.id });
  }, [busy, dispatchAction, isHandOver, viewerPlayer.id]);

  const handleRematch = useCallback(() => {
    soundManager.playCorrect();
    void dispatchAction({ type: 'REMATCH', playerId: myPlayerId });
  }, [dispatchAction, myPlayerId]);

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const winnerPlayer = state.winnerId ? getHeartsPlayer(state, state.winnerId) : null;
  const displayedPlays =
    state.currentTrick.length > 0
      ? state.currentTrick
      : state.lastCompletedTrick?.plays ?? [];
  const showingLastTrick = state.currentTrick.length === 0 && Boolean(state.lastCompletedTrick);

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
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-rose-200 truncate">
            <span>♥️</span>
            <span className="hidden md:inline">Bắt Tim Tránh Q♠</span>
            <span className="hidden min-[440px]:inline md:hidden">Bắt Tim</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/45 text-emerald-100 shrink-0">
            Ván {state.handNumber} · Lượt {Math.min(state.tricksPlayed + 1, state.tricksPerHand)}/{state.tricksPerHand}
          </span>
          <span
            className={`hidden sm:inline-flex px-2 py-0.5 rounded-full border shrink-0 ${
              state.heartsBroken
                ? 'bg-rose-500/30 border-rose-300/60 text-rose-100'
                : 'bg-white/10 border-white/20 text-slate-200'
            }`}
          >
            {state.heartsBroken ? '💔 Cơ đã mở' : '🔒 Cơ chưa mở'}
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
            title="Luật Bắt Tim Tránh Q♠"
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
      <div className="h-full min-h-0 flex flex-col gap-1.5 p-1.5 sm:p-2 overflow-hidden relative">
        {/* Floating Reactions Layer */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              className="absolute bottom-24 animate-bounce text-center"
              style={{ left: `${r.leftPct}%` }}
            >
              <div className="text-2xl sm:text-3xl drop-shadow">{r.emoji}</div>
              <div className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-950/90 border border-white/15 text-white/90">
                {r.playerName}
              </div>
            </div>
          ))}
        </div>

        {/* SLOT 1: ROYAL EMERALD FELT TRICK TABLE */}
        <section
          data-ui-slot="board"
          className="relative flex-1 min-h-0 rounded-2xl border-2 border-amber-300/40 bg-gradient-to-b from-[#0d3b29]/95 via-[#0a2c1f]/95 to-[#072017]/95 px-2.5 py-1.5 sm:px-4 sm:py-2.5 flex flex-col justify-between overflow-hidden"
        >
          {/* Top Bar: Opponent Cards + Hearts/Q♠ Status Indicators */}
          <div className="flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              {opponents.map((opp) => {
                const active = state.phase === 'playing' && currentPlayer.id === opp.id;
                const av = getAvatarById(opp.avatarId);
                return (
                  <div
                    key={opp.id}
                    className={`rounded-xl border px-2 py-1 flex items-center gap-1.5 transition-all ${
                      active
                        ? 'bg-amber-500/25 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                        : 'bg-black/35 border-white/15'
                    }`}
                  >
                    <span className="text-sm leading-none">{av.emoji}</span>
                    <div className="leading-tight">
                      <div className="text-[10.5px] font-black text-white flex items-center gap-1">
                        <span className="truncate max-w-[85px]">{opp.name}</span>
                        <span className="text-[9px] font-bold text-emerald-200">
                          {opp.hand.length} lá
                        </span>
                      </div>
                      <div className="text-[9.5px] font-bold text-rose-200">
                        Phạt: +{opp.handPenalty} (Tổng {opp.totalPenalty}/{state.targetPenalty})
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                  state.heartsBroken
                    ? 'bg-rose-500/30 border-rose-300/60 text-rose-100'
                    : 'bg-white/10 border-white/15 text-emerald-100'
                }`}
              >
                {state.heartsBroken ? '💔 Cơ mở' : '🔒 Cơ khóa'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                  state.queenOfSpadesPlayed
                    ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                    : 'bg-fuchsia-600/30 border-fuchsia-300/60 text-fuchsia-100'
                }`}
              >
                {state.queenOfSpadesPlayed ? '✅ Q♠ đã ra' : '⚠️ Q♠ ẩn nấp'}
              </span>
            </div>
          </div>

          {/* Center Trick Felt Stage */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1 py-1">
            {displayedPlays.length === 0 ? (
              <div className="text-center px-3 py-2 rounded-2xl bg-black/25 border border-emerald-300/20">
                <div className="text-xs sm:text-sm font-black text-amber-200">
                  {state.statusText}
                </div>
                <div className="text-[10px] font-semibold text-emerald-200/85 mt-0.5">
                  Điểm phạt thấp nhất sẽ thắng — Tránh Cơ ♥ và Đầm Bích Q♠!
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-center gap-3 sm:gap-5">
                  {displayedPlays.map((play) => {
                    const p = getHeartsPlayer(state, play.playerId);
                    const wonThis =
                      showingLastTrick && state.lastCompletedTrick?.winnerId === play.playerId;
                    return (
                      <div
                        key={`${play.playerId}-${play.card.id}`}
                        className={`flex flex-col items-center gap-0.5 transition-all ${
                          showingLastTrick ? 'opacity-85 scale-95' : ''
                        }`}
                      >
                        <PlayingCardTile card={play.card} size="table" />
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold ${
                            wonThis
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-black/45 text-emerald-100'
                          }`}
                        >
                          {p?.name ?? '?'}
                          {wonThis ? ' ★' : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="text-[10.5px] font-bold text-emerald-100/90 text-center truncate max-w-full">
                  {state.statusText}
                </div>
              </>
            )}
          </div>

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-rose-600 via-fuchsia-600 to-amber-500 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: SORTED PLAYER HAND & ACTION BAR */}
        <section
          data-ui-slot="controls"
          className="shrink-0 rounded-2xl border border-emerald-400/25 bg-[#092117]/95 px-2 py-1.5 sm:px-3 sm:py-2 flex flex-col gap-1.5"
        >
          {/* Compact Utility & Score Header */}
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm">{getAvatarById(viewerPlayer.avatarId).emoji}</span>
              <span className="text-xs font-black text-white truncate">{viewerPlayer.name}</span>
              <span className="px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/45 text-[10px] font-black text-rose-100 shrink-0">
                Ván này: +{viewerPlayer.handPenalty} · Tổng: {viewerPlayer.totalPenalty}/{state.targetPenalty}
              </span>
              {hintToast && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/50 text-[10px] font-black text-emerald-100 truncate">
                  ✨ {hintToast}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={!isMyTurn || busy}
                onClick={handleRequestHint}
                data-hearts-hint="true"
                className="h-7 px-2.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-45 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition active:scale-95"
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>Gợi ý</span>
              </button>
              <div className="hidden md:flex items-center gap-0.5">
                {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => void onSendReaction(emoji)}
                    className="w-6 h-6 rounded-md bg-white/8 hover:bg-white/20 text-xs flex items-center justify-center cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleRematch}
                className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Mới</span>
              </button>
            </div>
          </div>

          {/* Fanned Hand Strip OR Next Hand Button */}
          {isHandOver ? (
            <div className="h-[66px] sm:h-[82px] flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleNextHand}
                data-hearts-next-hand="true"
                className="px-5 h-11 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 hover:brightness-110 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-lg cursor-pointer transition active:scale-95"
              >
                <Sparkles className="w-4 h-4" />
                <span>Chia Ván Tiếp Theo (Ván {state.handNumber + 1})</span>
              </button>
            </div>
          ) : (
            <div className="flex items-end justify-center gap-1 sm:gap-1.5 overflow-x-auto pt-2 pb-0.5 px-1 min-h-[70px] sm:min-h-[88px]">
              {viewerPlayer.hand.map((c) => {
                const legal = !isMyTurn ? true : legalCardSet.has(c.id);
                return (
                  <PlayingCardTile
                    key={c.id}
                    card={c}
                    size="hand"
                    legal={legal}
                    isHint={hintCardId === c.id}
                    disabled={!isMyTurn || busy}
                    onClick={() => handlePlayCard(c.id)}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* GAME OVER MODAL (pb-16 so Dare Wheel never overlaps on 844x390) */}
        {isGameOver && (
          <div className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-3 pb-16">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/60 bg-gradient-to-b from-[#133b2a] to-[#081d14] p-4 sm:p-5 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {winnerPlayer ? `${winnerPlayer.name} Vô Địch Bắt Tim!` : 'Kết Thúc Trận Đấu!'}
              </h2>
              <p className="text-xs sm:text-sm text-emerald-200 mt-0.5">{state.statusText}</p>

              <div className="grid grid-cols-2 gap-2 my-3">
                {[...state.players]
                  .sort((a, b) => a.totalPenalty - b.totalPenalty)
                  .map((p) => {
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
                          {p.totalPenalty}đ phạt
                        </div>
                        {p.shotMoonCount > 0 && (
                          <div className="text-[10px] text-fuchsia-200">
                            🌙 Bắn Trăng ×{p.shotMoonCount}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRematch}
                  className="px-4 h-10 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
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
            <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl border border-emerald-300/40 bg-[#0c291d] p-4 sm:p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-base sm:text-lg font-black text-rose-200">
                  ♥️ Luật Bắt Tim Tránh Q♠ (Hearts)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-emerald-100 list-disc pl-4">
                <li>
                  Mục tiêu: giành <strong className="text-amber-200">ÍT ĐIỂM PHẠT NHẤT</strong>! Mỗi lá{' '}
                  <strong className="text-rose-300">Cơ (♥) = +1đ phạt</strong>, riêng{' '}
                  <strong className="text-fuchsia-300">Đầm Bích (Q♠) = +{state.players.length === 2 ? 10 : 13}đ phạt</strong>!
                </li>
                <li>
                  Phải đánh <strong>cùng chất</strong> với lá mở vòng nếu có. Nếu hết chất đó, bạn được tự do xả bài (cơ hội vàng để <strong>nhét Q♠</strong> cho đối thủ!).
                </li>
                <li>
                  Không được mở đầu vòng bằng lá <strong>♥</strong> khi <strong>Cơ chưa mở</strong> (trừ khi trên tay chỉ còn Cơ).
                </li>
                <li>
                  <strong className="text-amber-300">🌙 Bắn Trăng (Shoot the Moon):</strong> Nếu một người ăn TRỌN tất cả lá phạt trong ván, người đó được <strong>0đ</strong> còn đối thủ chịu toàn bộ điểm phạt!
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#092117] border-l border-emerald-300/20 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-rose-200">💬 Trò chuyện Bắt Tim</span>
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
                <div className="text-center text-xs text-emerald-200/70 mt-8">
                  Chưa có tin nhắn. Cẩn thận đừng để dính Q♠ nhé!
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-2.5 py-1.5 text-xs ${
                      msg.senderId === myPlayerId
                        ? 'bg-emerald-600/40 border border-emerald-300/35 ml-5'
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
                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                className="h-8 w-8 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer"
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
