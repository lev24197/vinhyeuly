import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  UNO_COLORS,
  UNO_COLOR_META,
  canPlayUnoCard,
  formatUnoCardSymbol,
  getAvatarById,
  getCurrentUnoPlayer,
  getNextUnoBotAction,
  getUnoPlayer,
  getUnoTopDiscard,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
  type UnoAction,
  type UnoCard,
  type UnoColor,
  type UnoState,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Eye,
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

export interface UnoGameProps {
  snapshot: RoomSnapshot;
  state: UnoState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: UnoAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function getCardBackground(card: UnoCard): string {
  if (card.color === 'wild') {
    return 'linear-gradient(135deg, #1E1B4B 0%, #312E81 50%, #1E1B4B 100%)';
  }
  const meta = UNO_COLOR_META[card.color];
  return `linear-gradient(145deg, ${meta.hex} 0%, ${meta.darkHex} 100%)`;
}

function UnoCardFace({
  card,
  size = 'hand',
  playable = false,
  dimmed = false,
  highlightDrawn = false,
  highlightHint = false,
  onClick,
}: {
  card: UnoCard;
  size?: 'hand' | 'pile';
  playable?: boolean;
  dimmed?: boolean;
  highlightDrawn?: boolean;
  highlightHint?: boolean;
  onClick?: () => void;
}) {
  const symbol = formatUnoCardSymbol(card.value);
  const isWild = card.color === 'wild';
  const colorLabel = card.color === 'wild' ? 'Đổi màu' : UNO_COLOR_META[card.color].name;
  const sizeClasses =
    size === 'pile'
      ? 'w-[62px] h-[90px] [@media(min-height:520px)]:w-[86px] [@media(min-height:520px)]:h-[126px] rounded-xl [@media(min-height:520px)]:rounded-2xl'
      : 'w-[50px] h-[72px] [@media(min-height:520px)]:w-[70px] [@media(min-height:520px)]:h-[104px] rounded-xl [@media(min-height:520px)]:rounded-2xl';

  return (
    <button
      type="button"
      disabled={!onClick || !playable}
      onClick={playable ? onClick : undefined}
      aria-label={`Lá UNO ${colorLabel} ${symbol}`}
      style={{ background: getCardBackground(card) }}
      className={`relative shrink-0 select-none border-[2.5px] sm:border-[3px] border-white shadow-lg flex items-center justify-center overflow-hidden transition-all duration-200 ${sizeClasses} ${
        playable && onClick
          ? 'cursor-pointer -translate-y-1.5 sm:-translate-y-2 hover:-translate-y-4 hover:scale-105 hover:z-30 ring-2 ring-amber-300 shadow-amber-400/30'
          : dimmed
          ? 'opacity-55 cursor-default'
          : 'cursor-default'
      } ${highlightDrawn ? 'ring-3 ring-amber-400 animate-pulse' : ''} ${
        highlightHint ? 'ring-4 ring-amber-300 -translate-y-3 scale-105 z-30 anim-cell-ripple' : ''
      }`}
    >
      {/* Inner UNO Diagonal Oval */}
      <div
        className={`absolute w-[84%] h-[68%] rounded-full -rotate-[24deg] border-2 ${
          isWild
            ? 'border-white/40 bg-gradient-to-tr from-red-500/80 via-amber-400/80 via-55% to-blue-500/80'
            : 'border-white/35 bg-white/18'
        }`}
      />

      {/* Top-Left Corner Pip */}
      <span className="absolute top-1 left-1.5 text-[10px] sm:text-xs font-black text-white drop-shadow-xs leading-none">
        {symbol}
      </span>

      {/* Center Bold Emblem */}
      <span
        className={`relative font-black text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)] leading-none ${
          size === 'pile'
            ? symbol.length > 1
              ? 'text-xl sm:text-3xl'
              : 'text-2xl sm:text-4xl'
            : symbol.length > 1
            ? 'text-base sm:text-2xl'
            : 'text-xl sm:text-3xl'
        }`}
      >
        {symbol}
      </span>

      {/* Bottom-Right Corner Pip */}
      <span className="absolute bottom-1 right-1.5 text-[10px] sm:text-xs font-black text-white drop-shadow-xs leading-none rotate-180">
        {symbol}
      </span>

      {/* Highlight Badge for Newly Drawn Playable Card or Smart Hint */}
      {(highlightDrawn || highlightHint) && (
        <span className="absolute top-0.5 right-0.5 text-[8px] font-black px-1 py-0.2 rounded-md bg-amber-300 text-[#2D1B2E] shadow-xs">
          {highlightHint ? '💡' : 'Mới'}
        </span>
      )}
    </button>
  );
}

export function UnoGame({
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
}: UnoGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [activeBanner, setActiveBanner] = useState<string | null>(null);
  const [hintCardId, setHintCardId] = useState<string | null>(null);
  const [hintDraw, setHintDraw] = useState(false);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [revealedLocalPlayerId, setRevealedLocalPlayerId] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevChatCount = useRef<number>(snapshot.chat.length);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevTurnCount = useRef<number>(state.turnCount);
  const prevWinnerId = useRef<string | null>(null);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const humanPlayers = useMemo(
    () => state.players.filter((p) => !p.isBot),
    [state.players]
  );
  const isMultiHumanLocal = mode === 'local' && humanPlayers.length >= 2;

  const currentPlayer = getCurrentUnoPlayer(state);
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (currentPlayer && !currentPlayer.isBot) return currentPlayer.id;
    return humanPlayers[0]?.id ?? myPlayerId;
  }, [mode, myPlayerId, currentPlayer, humanPlayers]);

  const actingPlayer = getUnoPlayer(state, actingPlayerId) ?? state.players[0];
  const isMyTurn = currentPlayer.id === actingPlayer.id && state.phase === 'playing';
  const topDiscard = getUnoTopDiscard(state);
  const prevDiscard =
    state.discardPile.length >= 2
      ? state.discardPile[state.discardPile.length - 2]
      : undefined;
  const activeColorMeta = UNO_COLOR_META[state.activeColor];

  // Local hot-seat hand privacy shield when switching between 2+ humans on one device
  const needsPrivacyShield =
    isMultiHumanLocal &&
    state.phase === 'playing' &&
    !currentPlayer.isBot &&
    revealedLocalPlayerId !== actingPlayer.id;

  // Reset wild picker & smart hint when turn changes
  useEffect(() => {
    setPendingWildCard(null);
    setHintCardId(null);
    setHintDraw(false);
    setHintToast(null);
  }, [state.turnCount, state.currentPlayerIndex, state.round]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Escape closes Wild Picker, Rules modal, or Chat drawer cleanly
  useEffect(() => {
    if (!pendingWildCard && !showRulesModal && !showChatDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pendingWildCard) setPendingWildCard(null);
      else if (showRulesModal) setShowRulesModal(false);
      else if (showChatDrawer) setShowChatDrawer(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingWildCard, showRulesModal, showChatDrawer]);

  // Fullscreen status sync
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Card play sound feedback
  useEffect(() => {
    if (state.turnCount === prevTurnCount.current) return;
    prevTurnCount.current = state.turnCount;
    if (state.lastBanner?.includes('BẮT LỖI') || state.lastBanner?.includes('+4') || state.lastBanner?.includes('CHỒNG')) {
      soundManager.playAlert();
    } else {
      soundManager.playCard();
    }
  }, [state.turnCount, state.lastBanner]);

  // Dramatic 1.45s combo callout ribbon auto-fade (enhanced labels for +4 / Reverse / UNO)
  useEffect(() => {
    if (!state.lastBanner) {
      setActiveBanner(null);
      return;
    }
    let formatted = state.lastBanner;
    if (formatted.includes('+4')) formatted = '⚡ +4 CHÍ MẠNG!';
    else if (formatted.toLowerCase().includes('đổi chiều')) formatted = '🔄 ĐỔI CHIỀU!';
    else if (formatted.includes('UNO!') && !formatted.includes('BẮT')) formatted = '🎯 UNO!';
    setActiveBanner(formatted);
    const t = setTimeout(() => setActiveBanner(null), 1450);
    return () => clearTimeout(t);
  }, [state.lastBanner, state.turnCount]);

  // Victory celebration confetti + sound
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId && state.winnerId !== prevWinnerId.current) {
      prevWinnerId.current = state.winnerId;
      soundManager.playWin();
      try {
        confetti({
          particleCount: 115,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#EC4899'],
        });
      } catch {
        // ignore headless env
      }
    } else if (state.phase !== 'game_over') {
      prevWinnerId.current = null;
    }
  }, [state.phase, state.winnerId]);

  // Unread chat badge
  useEffect(() => {
    if (snapshot.chat.length > prevChatCount.current) {
      const diff = snapshot.chat.length - prevChatCount.current;
      if (!showChatDrawer) {
        setUnreadChat((n) => n + diff);
      }
    }
    prevChatCount.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChatDrawer]);

  useEffect(() => {
    if (showChatDrawer) {
      setUnreadChat(0);
      if (drawerTab === 'chat') {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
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

  const dispatchAction = async (action: UnoAction) => {
    const res = await onAction(action);
    if (!res.ok && res.error) {
      setToastError(res.error);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToastError(null);
        toastTimerRef.current = null;
      }, 2800);
    }
  };

  const handleTapHandCard = (card: UnoCard) => {
    if (!isMyTurn) return;
    if (card.color === 'wild') {
      setPendingWildCard(card);
      return;
    }
    void dispatchAction({
      type: 'PLAY_CARD',
      playerId: actingPlayer.id,
      cardId: card.id,
      callUno: actingPlayer.calledUno,
    });
  };

  const handleChooseWildColor = (chosenColor: UnoColor) => {
    if (!pendingWildCard) return;
    const card = pendingWildCard;
    setPendingWildCard(null);
    void dispatchAction({
      type: 'PLAY_CARD',
      playerId: actingPlayer.id,
      cardId: card.id,
      chosenColor,
      callUno: actingPlayer.calledUno,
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
      // ignore unsupported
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
    }, 2000);
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    void onSendChat(chatText);
    setChatText('');
  };

  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== actingPlayer.id),
    [state.players, actingPlayer.id]
  );

  const playableIds = useMemo(() => {
    const set = new Set<string>();
    if (!isMyTurn) return set;
    for (const card of actingPlayer.hand) {
      if (state.drawnPlayableCardId !== null && card.id !== state.drawnPlayableCardId) {
        continue;
      }
      if (
        canPlayUnoCard(
          card,
          topDiscard,
          state.activeColor,
          state.pendingDrawCount,
          state.settings.stackDrawTwo
        )
      ) {
        set.add(card.id);
      }
    }
    return set;
  }, [
    isMyTurn,
    actingPlayer.hand,
    state.drawnPlayableCardId,
    topDiscard,
    state.activeColor,
    state.pendingDrawCount,
    state.settings.stackDrawTwo,
  ]);

  const canPressUnoButton =
    state.phase === 'playing' &&
    actingPlayer.hand.length <= 2 &&
    !actingPlayer.calledUno;

  const canDrawFromPile = isMyTurn && state.drawnPlayableCardId === null;
  const mustDrawNow = canDrawFromPile && playableIds.size === 0;

  // On-demand 1-tap Smart Hint (computed ONLY on click — zero render overhead!)
  const handleSmartHint = () => {
    if (!isMyTurn || state.phase !== 'playing') return;
    const simulatedState: UnoState = {
      ...state,
      players: state.players.map((p) =>
        p.id === actingPlayer.id ? { ...p, isBot: true } : p
      ),
    };
    const suggested = getNextUnoBotAction(simulatedState);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    setHintCardId(null);
    setHintDraw(false);

    if (suggested?.type === 'PLAY_CARD') {
      const card = actingPlayer.hand.find((c) => c.id === suggested.cardId);
      setHintCardId(suggested.cardId);
      const sym = card ? formatUnoCardSymbol(card.value) : '';
      const colorMeta = card && card.color !== 'wild' ? UNO_COLOR_META[card.color] : null;
      const wildPick = suggested.chosenColor ? UNO_COLOR_META[suggested.chosenColor] : null;
      setHintToast(
        `💡 Gợi ý: Đánh ${sym}${colorMeta ? ` ${colorMeta.emoji}` : ''}${
          wildPick ? ` → chọn màu ${wildPick.name} ${wildPick.emoji}` : ''
        }!`
      );
    } else if (suggested?.type === 'CALL_UNO') {
      setHintToast('💡 Gợi ý: Bấm ngay nút UNO! kẻo bị bắt lỗi!');
    } else if (suggested?.type === 'CATCH_UNO') {
      setHintToast('💡 Gợi ý: Bấm 😈 Bắt Lỗi UNO! đối thủ ngay!');
    } else if (suggested?.type === 'PASS_AFTER_DRAW') {
      setHintToast('💡 Gợi ý: Chọn Giữ & Bỏ Qua →');
    } else {
      setHintDraw(true);
      setHintToast('💡 Gợi ý: Bấm Nọc để rút bài!');
    }

    hintTimerRef.current = setTimeout(() => {
      setHintCardId(null);
      setHintDraw(false);
      setHintToast(null);
    }, 3500);
  };

  // Dynamic negative margin so large hands always stay cleanly inside landscape viewports
  const handOverlapClass =
    actingPlayer.hand.length >= 13
      ? '-space-x-6 sm:-space-x-7'
      : actingPlayer.hand.length >= 9
      ? '-space-x-4 sm:-space-x-5'
      : actingPlayer.hand.length >= 6
      ? '-space-x-2 sm:-space-x-2.5'
      : 'space-x-1 sm:space-x-1.5';

  const winnerPlayer = state.winnerId ? getUnoPlayer(state, state.winnerId) : undefined;
  const rankedPlayers = useMemo(
    () =>
      [...state.players].sort((a, b) => {
        if (a.id === state.winnerId) return -1;
        if (b.id === state.winnerId) return 1;
        return (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0);
      }),
    [state.players, state.winnerId, state.scores]
  );

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#1B1226]">
      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="h-9 [@media(min-height:520px)]:h-11 shrink-0 z-30 bg-[#241734] border-b border-white/10 px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2 text-white"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
            title="Rời phòng"
            aria-label="Rời phòng Uno Tình Yêu"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="font-black text-xs sm:text-sm truncate flex items-center gap-1.5">
            <span>🃏 Uno Tình Yêu</span>
            <span className="text-[10px] sm:text-xs font-black px-1.5 py-0.5 rounded-lg bg-rose-500/25 text-rose-200 border border-rose-400/30 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="hidden sm:inline-flex text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-amber-400/20 text-amber-200 shrink-0">
              Ván {state.round}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-400/20 text-amber-200 animate-pulse">
              Đang nối lại...
            </span>
          )}

          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white font-extrabold text-[11px] transition cursor-pointer"
              title="Chép link mời"
              aria-label="Sao chép link mời phòng UNO"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">{copiedInvite ? 'Đã chép' : 'Link mời'}</span>
            </button>
          )}

          <GraphicsQualityToggle compact />

          <button
            type="button"
            onClick={() => setShowChatDrawer(true)}
            title="Mở Chat & Nhật ký"
            aria-label="Mở khung chat và nhật ký UNO"
            aria-expanded={showChatDrawer}
            className="relative inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white font-extrabold text-[11px] transition cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-rose-300" />
            <span className="hidden md:inline">Chat</span>
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
            aria-pressed={isFullscreen}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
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
            title="Luật Uno Tình Yêu"
            aria-label="Mở luật chơi Uno Tình Yêu"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh trò chơi' : 'Bật âm thanh trò chơi'}
            aria-pressed={soundEnabled}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-rose-200 transition cursor-pointer"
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

      {/* Vibrant 3D Casino-Purple Tabletop with Live Active-Color Aura */}
      <main className="flex-1 min-h-0 flex flex-col justify-between p-1.5 sm:p-3 relative overflow-hidden transition-all duration-500">
        <GameTable3DBackdrop
          preset="casino_purple"
          celebrate={state.phase === 'game_over'}
          className="z-0"
        />
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle at 50% 46%, ${activeColorMeta.hex}38 0%, transparent 62%)`,
          }}
          className="pointer-events-none absolute inset-0 z-[1] transition-all duration-500"
        />
        {/* Top Opponents Bar */}
        <div
          data-ui-slot="opponent"
          data-ui-label="Khu Đối Thủ"
          className="shrink-0 z-10 flex items-center justify-center gap-1.5 sm:gap-3 flex-wrap"
        >
          {opponents.map((opp) => {
            const avatar = getAvatarById(opp.avatarId);
            const isOppTurn = currentPlayer.id === opp.id && state.phase === 'playing';
            const canCatch =
              state.phase === 'playing' && state.unoVulnerablePlayerId === opp.id;

            return (
              <div
                key={opp.id}
                className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-2xl border transition-all ${
                  isOppTurn
                    ? 'bg-white/18 border-amber-400 shadow-lg shadow-amber-400/20 scale-[1.03]'
                    : 'bg-white/8 border-white/15'
                }`}
              >
                <span className="text-base sm:text-xl leading-none">{avatar.emoji}</span>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs font-black text-white truncate max-w-[92px] sm:max-w-[120px] flex items-center gap-1">
                    {opp.name}
                    {opp.hand.length === 1 && opp.calledUno && (
                      <span className="text-[9px] px-1 py-0.2 rounded-md bg-red-500 text-white font-black animate-pulse">
                        UNO!
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-bold text-white/70 flex items-center gap-1.5">
                    <span>🃏 {opp.hand.length} lá</span>
                    <span>• 🏆 {state.scores[opp.id] ?? 0}đ</span>
                  </div>
                </div>

                {canCatch && (
                  <button
                    type="button"
                    aria-label={`Bắt lỗi quên hô UNO của ${opp.name}`}
                    onClick={() =>
                      void dispatchAction({
                        type: 'CATCH_UNO',
                        playerId: actingPlayer.id,
                        targetPlayerId: opp.id,
                      })
                    }
                    className="ml-1 px-2 py-1 rounded-xl bg-gradient-to-r from-red-500 to-rose-500 text-white font-black text-[10px] sm:text-xs shadow-md animate-bounce cursor-pointer whitespace-nowrap"
                  >
                    😈 Bắt Lỗi UNO!
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Center Tabletop: Banner + Direction + Draw Pile + Discard Pile + UNO Button */}
        <div
          data-ui-slot="table"
          data-ui-label="Sân Bài Giữa"
          className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1 [@media(min-height:520px)]:gap-2 relative z-10"
        >
          {/* Dramatic Callout Banner (in normal flow so 0px overlap with piles or opponent bar!) */}
          {activeBanner && (
            <div className="shrink-0 z-30 pointer-events-none px-3 [@media(min-height:520px)]:px-5 py-0.5 [@media(min-height:520px)]:py-1.5 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-pink-500 text-white font-black text-[11px] [@media(min-height:520px)]:text-sm shadow-xl border border-white/50 whitespace-nowrap animate-pop-in">
              {activeBanner}
            </div>
          )}

          {/* Floating Emoji Reactions */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%`, bottom: '8%' }}
                className="absolute animate-float-reaction flex flex-col items-center"
              >
                <span className="text-2xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
                <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full bg-white/95 text-rose-600 shadow-xs whitespace-nowrap">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-center gap-3 sm:gap-7 z-10">
            {/* Direction & Active Color Column */}
            <div className="flex flex-col items-center gap-1.5">
              <div
                style={{
                  borderColor: activeColorMeta.hex,
                  boxShadow: `0 0 20px ${activeColorMeta.hex}55`,
                }}
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-slate-950/65 border-2 flex items-center justify-center text-lg sm:text-2xl text-white font-black"
                title={
                  state.direction === 1 ? 'Chiều thuận kim đồng hồ' : 'Chiều ngược kim đồng hồ'
                }
              >
                {state.direction === 1 ? '↻' : '↺'}
              </div>
              <span
                key={`${state.round}_${state.activeColor}`}
                style={{ backgroundColor: activeColorMeta.hex }}
                className="anim-tile-pop text-[10px] sm:text-xs font-black text-white px-2 sm:px-2.5 py-0.5 rounded-full shadow-md whitespace-nowrap"
              >
                {activeColorMeta.emoji} {activeColorMeta.name}
              </span>
            </div>

            {/* Draw Pile (Nọc Rút) */}
            <button
              type="button"
              disabled={!canDrawFromPile}
              onClick={() =>
                void dispatchAction({ type: 'DRAW_CARD', playerId: actingPlayer.id })
              }
              title={
                state.pendingDrawCount > 0
                  ? `Rút phạt +${state.pendingDrawCount} lá`
                  : 'Bốc 1 lá từ nọc'
              }
              aria-label={
                state.pendingDrawCount > 0
                  ? `Rút phạt cộng ${state.pendingDrawCount} lá từ nọc`
                  : `Rút 1 lá bài từ nọc UNO (còn ${state.drawPile.length} lá)`
              }
              className={`relative w-[62px] h-[90px] [@media(min-height:520px)]:w-[86px] [@media(min-height:520px)]:h-[126px] rounded-xl [@media(min-height:520px)]:rounded-2xl border-[2.5px] [@media(min-height:520px)]:border-[3px] border-white bg-gradient-to-br from-[#2D1B2E] via-[#4C1D3D] to-[#1F1228] shadow-xl flex flex-col items-center justify-center transition-all ${
                canDrawFromPile
                  ? hintDraw || mustDrawNow || state.pendingDrawCount > 0
                    ? 'cursor-pointer ring-4 ring-amber-300 scale-105 hover:scale-110 animate-pulse'
                    : 'cursor-pointer hover:-translate-y-1 hover:ring-2 hover:ring-rose-300'
                  : 'opacity-80 cursor-default'
              }`}
            >
              {/* Decorative diagonal oval */}
              <div className="w-[82%] h-[62%] rounded-full -rotate-[24deg] bg-gradient-to-br from-rose-500 to-amber-500 border-2 border-amber-200/80 flex items-center justify-center shadow-inner">
                <span className="rotate-[24deg] font-black text-xs sm:text-base tracking-wider text-white drop-shadow-xs">
                  UNO
                </span>
              </div>

              <span className="absolute -bottom-2 px-2 py-0.5 rounded-full bg-white text-[#2D1B2E] text-[9px] sm:text-[10px] font-black shadow-md whitespace-nowrap">
                {state.pendingDrawCount > 0
                  ? `💥 Rút +${state.pendingDrawCount}`
                  : `Nọc (${state.drawPile.length})`}
              </span>
            </button>

            {/* Discard Pile */}
            <div className="relative flex items-center justify-center">
              {prevDiscard && (
                <div className="absolute -rotate-12 -translate-x-1.5 opacity-60 pointer-events-none">
                  <UnoCardFace card={prevDiscard} size="pile" />
                </div>
              )}
              {topDiscard && (
                <div
                  key={`${state.round}_${state.discardPile.length}_${topDiscard.id}`}
                  className={`relative rotate-3 transition-transform duration-300 ${
                    state.lastPlayedBy === null
                      ? 'anim-tile-pop'
                      : state.lastPlayedBy === actingPlayer.id
                        ? 'anim-card-from-bottom'
                        : 'anim-card-from-top'
                  }`}
                >
                  <UnoCardFace card={topDiscard} size="pile" />
                </div>
              )}
            </div>

            {/* UNO Shout & Pass-After-Draw Controls */}
            <div className="flex flex-col items-center gap-1.5 min-w-[68px] sm:min-w-[92px]">
              {canPressUnoButton && (
                <button
                  type="button"
                  aria-label="Hô UNO báo sắp hết bài"
                  onClick={() =>
                    void dispatchAction({ type: 'CALL_UNO', playerId: actingPlayer.id })
                  }
                  className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl bg-gradient-to-r from-red-500 via-rose-500 to-amber-500 text-white font-black text-xs sm:text-sm shadow-lg shadow-red-500/40 ring-2 ring-amber-300 animate-pulse hover:scale-105 active:scale-95 transition flex items-center gap-1 cursor-pointer arcade-btn-3d"
                >
                  <Flame className="w-4 h-4 fill-amber-200" />
                  UNO!
                </button>
              )}

              {actingPlayer.calledUno && actingPlayer.hand.length <= 2 && (
                <span className="px-2.5 py-1 rounded-xl bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-black text-[10px] sm:text-xs whitespace-nowrap">
                  🔥 Đã hô UNO!
                </span>
              )}

              {isMyTurn && state.drawnPlayableCardId !== null && (
                <button
                  type="button"
                  aria-label="Giữ lá vừa rút và bỏ qua lượt"
                  onClick={() =>
                    void dispatchAction({
                      type: 'PASS_AFTER_DRAW',
                      playerId: actingPlayer.id,
                    })
                  }
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-black text-[11px] sm:text-xs transition cursor-pointer whitespace-nowrap"
                >
                  Giữ & Bỏ Qua →
                </button>
              )}
            </div>
          </div>

          {/* Compact Quick-Reaction Floating Bar (Bottom-Right of Center Area) */}
          <div className="hidden md:flex absolute right-1 bottom-1 z-20 items-center gap-0.5 px-2 py-1 rounded-full bg-black/55 border border-white/15">
            {REACTION_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => void onSendReaction(em)}
                title={`Thả ${em}`}
                className="text-sm hover:scale-125 active:scale-90 transition p-0.5 cursor-pointer leading-none"
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Player Status & Fanned Hand */}
        <div
          data-ui-slot="hand"
          data-ui-label="Bài Trên Tay"
          className="relative shrink-0 z-20 flex flex-col items-center gap-1 sm:gap-1.5"
        >
          {/* Smart Hint Toast — docked cleanly just above hand strip, clear of top opponent badges */}
          {hintToast && !toastError && (
            <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 font-black text-[11px] sm:text-xs shadow-xl anim-tile-pop max-w-[90vw] truncate">
              {hintToast}
            </div>
          )}
          {/* Status Strip + Mobile Reactions */}
          <div className="w-full max-w-3xl flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-base sm:text-lg leading-none">
                {getAvatarById(actingPlayer.avatarId).emoji}
              </span>
              <span className="font-black text-xs sm:text-sm text-white truncate">
                {actingPlayer.name}
              </span>
              <span className="text-[10px] sm:text-xs font-extrabold px-2 py-0.5 rounded-full bg-white/12 text-amber-200 shrink-0">
                🏆 {state.scores[actingPlayer.id] ?? 0}đ
              </span>
            </div>

            <div className="flex items-center gap-1.5 min-w-0">
              {isMyTurn && state.phase === 'playing' && (
                <button
                  type="button"
                  onClick={handleSmartHint}
                  title="Gợi ý lá bài tối ưu"
                  aria-label="Gợi ý lá bài UNO tối ưu"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300 hover:bg-amber-200 text-[#2D1B2E] font-black text-[10px] sm:text-xs shadow-xs active:scale-95 transition cursor-pointer shrink-0"
                >
                  <Lightbulb className="w-3 h-3 text-amber-800" />
                  <span>Gợi ý</span>
                </button>
              )}
              <div className="text-[10px] sm:text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-white/12 text-white truncate">
                {state.phase === 'game_over'
                  ? '🏆 Ván đấu kết thúc!'
                  : isMyTurn
                  ? state.pendingDrawCount > 0
                    ? `⚡ Chồng +2 hoặc bấm Nọc rút +${state.pendingDrawCount} lá!`
                    : state.drawnPlayableCardId
                    ? '✨ Đánh lá vừa rút hoặc chọn Giữ & Bỏ Qua!'
                    : playableIds.size > 0
                    ? '✨ Lượt của bạn! Chọn lá phát sáng để đánh'
                    : '🃏 Không có lá khớp — bấm Nọc để rút 1 lá!'
                  : `⏳ Đang chờ ${currentPlayer.name}...`}
              </div>
            </div>

            {/* Ultra-compact mobile reactions */}
            <div className="flex sm:hidden items-center gap-0.5 shrink-0">
              {REACTION_EMOJIS.slice(0, 4).map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  className="text-sm active:scale-90 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          {/* Fanned Hand or Local Hot-Seat Privacy Curtain */}
          {needsPrivacyShield ? (
            <div className="h-[82px] sm:h-[112px] w-full max-w-md rounded-2xl bg-slate-950/80 border border-white/25 flex items-center justify-center gap-3 px-4">
              <span className="text-2xl">{getAvatarById(actingPlayer.avatarId).emoji}</span>
              <div className="text-left">
                <div className="text-xs sm:text-sm font-black text-white">
                  Lượt của {actingPlayer.name}
                </div>
                <div className="text-[10px] font-semibold text-white/70">
                  Che bài khi chơi chung 1 máy
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRevealedLocalPlayerId(actingPlayer.id)}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs shadow-md flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Xem bài
              </button>
            </div>
          ) : (
            <div className="w-full overflow-x-auto pb-1 pt-2.5 sm:pt-3.5 flex justify-center">
              <div className={`inline-flex items-end px-3 ${handOverlapClass}`}>
                {actingPlayer.hand.map((card) => {
                  const isPlayable = playableIds.has(card.id);
                  return (
                    <UnoCardFace
                      key={card.id}
                      card={card}
                      size="hand"
                      playable={isPlayable}
                      dimmed={isMyTurn && !isPlayable}
                      highlightDrawn={state.drawnPlayableCardId === card.id}
                      highlightHint={hintCardId === card.id}
                      onClick={() => handleTapHandCard(card)}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Slide-Over Chat & Logs Drawer */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex justify-end"
          onClick={() => setShowChatDrawer(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Khung chat và nhật ký UNO"
            onClick={(e) => e.stopPropagation()}
            className="w-[290px] sm:w-[340px] max-w-[90vw] h-full bg-white shadow-2xl flex flex-col animate-pop-in text-[#2D1B2E]"
          >
            <div className="px-3.5 py-2.5 border-b border-rose-100 flex items-center justify-between">
              <span className="font-black text-sm">💬 Chat & Nhật Ký UNO</span>
              <button
                type="button"
                aria-label="Đóng khung chat UNO"
                onClick={() => setShowChatDrawer(false)}
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Emoji Bar */}
            <div className="px-3 py-1.5 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between">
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
            <div className="grid grid-cols-2 border-b border-rose-100 text-xs font-extrabold">
              <button
                type="button"
                onClick={() => setDrawerTab('chat')}
                className={`py-2 flex items-center justify-center gap-1 cursor-pointer ${
                  drawerTab === 'chat'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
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
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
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
                          ? 'text-center text-[10px] font-bold text-rose-400 bg-rose-50/60 py-1 px-2 rounded-xl'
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
                    aria-label="Nhập tin nhắn trò chuyện"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn trêu đối thủ..."
                    maxLength={240}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400"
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

      {/* Round / Match Over Celebration Modal */}
      {state.phase === 'game_over' && (
        <div className="fixed inset-0 z-50 bg-[#2D1B2E]/75 flex items-center justify-center p-3 sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Tổng kết ván ${state.round} Uno Tình Yêu`}
            className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 text-center shadow-2xl border-4 border-amber-200 animate-pop-in space-y-3 sm:space-y-4 max-h-[92dvh] overflow-y-auto text-[#2D1B2E]"
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-lg">
              <Trophy className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>

            <div>
              <div className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-amber-600">
                Ván {state.round} • Uno Tình Yêu
              </div>
              <h2 className="text-lg sm:text-2xl font-black mt-0.5">
                🎉{' '}
                {winnerPlayer
                  ? `${getAvatarById(winnerPlayer.avatarId).emoji} ${winnerPlayer.name} Thắng Ván!`
                  : 'Kết Thúc Ván!'}
              </h2>
              {state.winReason && (
                <p className="text-xs font-bold text-slate-500 mt-1">{state.winReason}</p>
              )}
            </div>

            <div className="space-y-1.5 text-left">
              {rankedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-2xl border ${
                    idx === 0
                      ? 'bg-amber-50 border-amber-300 font-black'
                      : 'bg-[#FFFDFB] border-rose-100 font-bold'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                    <span className="w-5 text-center shrink-0">
                      {idx === 0 ? '👑' : `#${idx + 1}`}
                    </span>
                    <span>{getAvatarById(p.avatarId).emoji}</span>
                    <span className="truncate">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs shrink-0">
                    <span className="text-slate-400">🃏 {p.hand.length} lá</span>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 font-black">
                      🏆 {state.scores[p.id] ?? 0}đ
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1 flex-wrap">
              <button
                type="button"
                aria-label="Chơi ván Uno Tình Yêu tiếp theo"
                onClick={() =>
                  void dispatchAction({ type: 'NEXT_ROUND', playerId: actingPlayer.id })
                }
                className="flex-1 py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs sm:text-sm shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Ván Tiếp Theo
              </button>
              {isHost && (
                <button
                  type="button"
                  aria-label="Quay về phòng chờ"
                  onClick={() => void onBackToLobby()}
                  className="px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black text-xs sm:text-sm cursor-pointer"
                >
                  Phòng Chờ
                </button>
              )}
              <button
                type="button"
                aria-label="Rời phòng Uno Tình Yêu"
                onClick={onLeave}
                className="px-3.5 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Thoát
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fixed 4-Color Wild Picker Modal (never clipped on 844x390 or 667x375) */}
      {pendingWildCard && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/75 flex items-center justify-center p-2.5 sm:p-4"
          onClick={() => setPendingWildCard(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chọn màu cho lá bài Đổi Màu"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-3.5 sm:p-5 shadow-2xl border-2 border-rose-200 text-center space-y-2.5 sm:space-y-3.5 animate-pop-in max-w-xs sm:max-w-sm w-full max-h-[92dvh] overflow-y-auto text-[#2D1B2E]"
          >
            <div className="font-black text-sm sm:text-base leading-snug">
              🌈 Chọn Màu Cho {pendingWildCard.value === 'wild4' ? 'Đổi Màu +4' : 'Đổi Màu'}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              {UNO_COLORS.map((color) => {
                const meta = UNO_COLOR_META[color];
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Chọn màu ${meta.name}`}
                    onClick={() => handleChooseWildColor(color)}
                    style={{
                      background: `linear-gradient(145deg, ${meta.hex}, ${meta.darkHex})`,
                    }}
                    className="py-3 sm:py-4 px-2.5 rounded-2xl text-white font-black text-xs sm:text-sm flex flex-col items-center justify-center gap-1 hover:brightness-110 active:scale-95 transition shadow-md border-2 border-white/60 cursor-pointer"
                  >
                    <span className="text-xl sm:text-2xl leading-none">{meta.emoji}</span>
                    <span className="leading-tight whitespace-nowrap">{meta.name}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Hủy chọn màu lá Đổi Màu"
              onClick={() => setPendingWildCard(null)}
              className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-extrabold text-xs cursor-pointer"
            >
              Hủy chọn
            </button>
          </div>
        </div>
      )}

      {/* Quick Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/70 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật chơi Uno Tình Yêu"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in max-h-[90dvh] overflow-y-auto text-[#2D1B2E]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg">🃏 Luật Uno Tình Yêu</h3>
              <button
                type="button"
                aria-label="Đóng luật chơi Uno Tình Yêu"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Cách đánh</strong>: Đánh lá bài <strong>cùng màu</strong>,{' '}
                <strong>cùng số/ký hiệu</strong> với lá trên bàn, hoặc dùng lá{' '}
                <strong>Đổi Màu (🌈 / +4)</strong>.
              </li>
              <li>
                <strong>Luật 2 người</strong>: Lá <strong>Đổi Chiều (🔄)</strong> có tác dụng như{' '}
                <strong>Cấm Lượt (🚫)</strong> — bạn được đánh thêm lượt ngay lập tức!
              </li>
              <li>
                <strong>Chồng +2</strong>:{' '}
                {state.settings.stackDrawTwo
                  ? 'Khi đối thủ đánh +2, bạn có thể chồng thêm +2 để dồn phạt (+4, +6...) sang người kế tiếp!'
                  : 'Lá +2 khiến người kế tiếp rút 2 lá và mất lượt.'}
              </li>
              <li>
                <strong>🔥 Hô UNO & Bắt Lỗi</strong>: Khi còn 1–2 lá, bấm nút <strong>UNO!</strong> để báo trước. Quên hô UNO có thể bị đối thủ bấm <strong>Bắt Lỗi UNO! 😈</strong> phạt rút 2 lá!
              </li>
              <li>
                <strong>Tính điểm</strong>: Người hết bài đầu tiên thắng ván và nhận tổng điểm các lá bài còn lại trên tay đối thủ (số = 0–9đ, chức năng = 20đ, Đổi Màu = 50đ).
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
