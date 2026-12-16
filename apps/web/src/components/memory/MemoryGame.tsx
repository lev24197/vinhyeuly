import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  getMemoryCurrentPlayer,
  getMemoryPairsRemaining,
  getMemoryPlayer,
  type MemoryAction,
  type MemoryCard,
  type MemoryState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Flame,
  HelpCircle,
  History,
  Home,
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
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { getPaceMultiplier } from '../../utils/gamePace';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface MemoryGameProps {
  snapshot: RoomSnapshot;
  state: MemoryState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MemoryAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function playMemorySfx(kind: 'flip' | 'match' | 'combo' | 'mismatch' | 'win' | 'reaction'): void {
  const sm = soundManager as typeof soundManager & {
    playCardDeal?: () => void;
    playCorrect?: () => void;
    playBigHit?: () => void;
  };
  if (kind === 'flip') {
    if (typeof sm.playCardDeal === 'function') sm.playCardDeal();
    else sm.playCard();
  } else if (kind === 'combo') {
    if (typeof sm.playBigHit === 'function') sm.playBigHit();
    else sm.playCoin();
  } else if (kind === 'match') {
    if (typeof sm.playCorrect === 'function') sm.playCorrect();
    else sm.playCoin();
  } else if (kind === 'mismatch') {
    sm.playAlert();
  } else if (kind === 'win') {
    sm.playWin();
  } else {
    sm.playReaction();
  }
}

export function MemoryGame({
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
}: MemoryGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const currentPlayer = getMemoryCurrentPlayer(state);
  const totalPairs = Math.floor(state.cards.length / 2);
  const pairsRemaining = getMemoryPairsRemaining(state);

  // In local hot-seat mode, automatically follow the currently active human player
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (!currentPlayer.isBot) return currentPlayer.id;
    const firstHuman = state.players.find((p) => !p.isBot);
    return firstHuman ? firstHuman.id : myPlayerId;
  }, [mode, myPlayerId, currentPlayer, state.players]);

  const isMyTurn =
    (state.phase === 'picking_first' || state.phase === 'picking_second') &&
    currentPlayer.id === actingPlayerId;

  const [rightTab, setRightTab] = useState<'chat' | 'logs'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    key: number;
    text: string;
    isCombo: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const lastTurnRef = useRef<string>(`${state.round}_${state.turnCount}_${state.phase}`);
  const lastPhaseRef = useRef<string>(state.phase);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showRulesModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowRulesModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRulesModal]);

  // Auto-resolve mismatch after 950ms when a human player caused the mismatch!
  useEffect(() => {
    if (state.phase !== 'resolving_mismatch') return;
    if (currentPlayer.isBot) return; // Bot resolves its own mismatch cleanly via engine bot timer

    const isActiveClient =
      mode === 'local' || currentPlayer.id === myPlayerId;
    if (!isActiveClient && !isHost) return;

    const paceMult = getPaceMultiplier();
    const delayMs = Math.round((isActiveClient ? 1450 : 1650) * paceMult);
    const timer = setTimeout(() => {
      void onAction({
        type: 'RESOLVE_MISMATCH',
        playerId: isActiveClient ? actingPlayerId : myPlayerId,
      });
    }, delayMs);

    return () => clearTimeout(timer);
  }, [
    state.phase,
    state.turnCount,
    currentPlayer.id,
    currentPlayer.isBot,
    mode,
    myPlayerId,
    actingPlayerId,
    isHost,
    onAction,
  ]);

  useEffect(() => {
    if (!calloutRibbon) return;
    const t = window.setTimeout(() => setCalloutRibbon(null), 1400);
    return () => window.clearTimeout(t);
  }, [calloutRibbon]);

  // Sound effects & 1.4s match/streak callout ribbon on flip / match / combo / mismatch
  useEffect(() => {
    const key = `${state.round}_${state.turnCount}_${state.phase}`;
    if (key === lastTurnRef.current) return;
    lastTurnRef.current = key;

    if (state.phase === 'resolving_mismatch') {
      playMemorySfx('mismatch');
    } else if (state.lastMatchedIndices.length > 0) {
      const streak = Math.max(1, currentPlayer.combo);
      if (streak >= 2 || state.lastBanner?.includes('COMBO')) {
        playMemorySfx('combo');
        setCalloutRibbon({
          key: state.turnCount,
          text: `🔥 COMBO ×${Math.max(2, streak)} ĐỈNH CAO!`,
          isCombo: true,
        });
      } else {
        playMemorySfx('match');
        setCalloutRibbon({
          key: state.turnCount,
          text: '💖 KHỚP ĐÔI!',
          isCombo: false,
        });
      }
    } else if (state.phase === 'picking_second') {
      playMemorySfx('flip');
    }
  }, [
    state.round,
    state.turnCount,
    state.phase,
    state.lastMatchedIndices.length,
    state.lastBanner,
    currentPlayer.combo,
  ]);

  // Victory confetti on game_over
  useEffect(() => {
    if (state.phase === 'game_over' && lastPhaseRef.current !== 'game_over') {
      playMemorySfx('win');
      try {
        confetti({
          particleCount: 110,
          spread: 80,
          origin: { y: 0.55 },
          colors: ['#FF6B8B', '#FF9A76', '#FBBF24', '#34D399', '#A855F7'],
        });
      } catch {
        // ignore headless
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase]);

  // Scroll chat to bottom on new messages
  useEffect(() => {
    if (rightTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [snapshot.chat.length, rightTab]);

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
    playMemorySfx('reaction');
    setFloatingReactions((prev) => [...prev, ...fresh]);
    const timer = setTimeout(() => {
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    return () => clearTimeout(timer);
  }, [snapshot.recentReactions]);

  const showToast = useCallback((msg: string) => {
    setToastError(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToastError(null);
    }, 2600);
  }, []);

  const dispatchAction = useCallback(
    async (action: MemoryAction) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      try {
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

  const handleCardClick = (card: MemoryCard) => {
    if (!isMyTurn || isSubmitting) return;
    if (card.matchedBy !== null) return;
    if (state.flippedIndices.includes(card.index)) return;
    void dispatchAction({
      type: 'FLIP_CARD',
      playerId: actingPlayerId,
      cardIndex: card.index,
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
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    void onSendChat(chatInput);
    setChatInput('');
  };

  const rankedPlayers = useMemo(
    () =>
      [...state.players].sort(
        (a, b) =>
          b.score - a.score ||
          b.pairsMatched - a.pairsMatched ||
          b.maxCombo - a.maxCombo
      ),
    [state.players]
  );

  const isHard = state.rows === 5;
  const matchedPairs = Math.max(0, totalPairs - pairsRemaining);
  const matchedPct = Math.round((matchedPairs / Math.max(1, totalPairs)) * 100);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col select-none">
      <GameTable3DBackdrop
        preset="pastel_sakura"
        celebrate={state.phase === 'game_over'}
      />
      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-10 sm:h-11 shrink-0 bg-[#FFF8F3]/96 border-b border-rose-200/80 px-2 sm:px-4 flex items-center justify-between gap-1.5 z-30"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            title="Rời phòng"
            aria-label="Rời phòng Lật Thẻ Ký Ức"
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-xs sm:text-sm md:text-base text-[#2D1B2E] truncate">
              💡 Lật Thẻ Ký Ức
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-600 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="hidden sm:inline-flex text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 shrink-0">
              Ván {state.round} • Còn {pairsRemaining}/{totalPairs} đôi
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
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
              aria-label={`Sao chép link mời phòng ${snapshot.roomCode}`}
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
            title="Hướng dẫn chơi"
            aria-label="Xem luật chơi Lật Thẻ Ký Ức"
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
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
          className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-2xl bg-red-600 text-white font-extrabold text-xs shadow-xl animate-pop-in"
        >
          ⚠️ {toastError}
        </div>
      )}

      {/* Main Landscape Row: Left 6x4/6x5 3D Flip-Card Board + Right Score/Chat Panel */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-row gap-2 sm:gap-3 p-1.5 sm:p-3 overflow-hidden">
        {/* LEFT/CENTER: 3D Flip-Card Grid */}
        <section
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 h-full relative flex flex-col items-center justify-center bg-white/25 rounded-2xl sm:rounded-3xl border border-white/30 shadow-xl p-1.5 sm:p-3 overflow-hidden"
        >
          {/* Floating Emoji Reactions Overlay */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%`, bottom: '20%' }}
                className="absolute animate-float-reaction flex flex-col items-center"
              >
                <span className="text-3xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
                <span className="text-[10px] font-black text-white bg-[#2D1B2E]/65 px-1.5 py-0.5 rounded-full">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* Dramatic 1.4s Streak Callout Ribbon or Banner */}
          {calloutRibbon ? (
            <div
              key={`mem-callout-${calloutRibbon.key}`}
              className={`pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 sm:px-5 py-1 rounded-full text-white font-black text-xs sm:text-sm shadow-xl border whitespace-nowrap ${
                calloutRibbon.isCombo
                  ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 border-amber-200'
                  : 'bg-gradient-to-r from-[#FF6B8B] via-[#FB7185] to-[#F59E0B] border-amber-200'
              }`}
            >
              {calloutRibbon.text}
            </div>
          ) : (
            state.lastBanner && (
              <div
                key={`${state.turnCount}_${state.lastBanner}`}
                className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 animate-pop-in px-3.5 sm:px-5 py-1 rounded-full bg-gradient-to-r from-[#FF6B8B] via-[#FF856D] to-[#F59E0B] text-white font-black text-xs sm:text-sm shadow-lg border border-amber-200 whitespace-nowrap"
              >
                {state.lastBanner}
              </div>
            )
          )}

          {/* 6x4 or 6x5 Tactile 3D Flip-Card Grid */}
          <div
            className={`w-full h-full max-w-[820px] grid grid-cols-6 ${
              isHard ? 'grid-rows-5 gap-1 sm:gap-2' : 'grid-rows-4 gap-1.5 sm:gap-2.5'
            }`}
          >
            {state.cards.map((card) => {
              const isFlipped = state.flippedIndices.includes(card.index);
              const isMatched = card.matchedBy !== null;
              const isFaceUp = isFlipped || isMatched;
              const isJustMatched = state.lastMatchedIndices.includes(card.index);
              const isMismatch =
                state.phase === 'resolving_mismatch' && isFlipped;
              const owner = card.matchedBy
                ? getMemoryPlayer(state, card.matchedBy)
                : undefined;
              const canClick = isMyTurn && !isFaceUp && !isSubmitting;

              return (
                <button
                  key={card.index}
                  type="button"
                  disabled={!canClick}
                  aria-pressed={isFaceUp}
                  onClick={() => handleCardClick(card)}
                  aria-label={isFaceUp ? `Thẻ ${card.label}` : `Lật thẻ úp số ${card.index + 1}`}
                  style={{ perspective: '800px' }}
                  className={`relative w-full h-full min-h-0 min-w-0 focus:outline-none touch-manipulation ${
                    canClick ? 'cursor-pointer group' : 'cursor-default'
                  }`}
                >
                  <div
                    style={{
                      transformStyle: 'preserve-3d',
                      transform: isFaceUp ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    }}
                    className={`relative w-full h-full transition-transform duration-500 ease-out rounded-xl sm:rounded-2xl ${
                      canClick ? 'group-hover:-translate-y-0.5' : ''
                    } ${isFlipped ? 'anim-cell-ripple ring-2 ring-amber-300' : ''} ${
                      isJustMatched ? 'scale-[1.03] anim-tile-pop' : ''
                    }`}
                  >
                    {/* CARD BACK (Face-Down Romantic Heart Pattern + 3D Gloss) */}
                    <div
                      style={{ backfaceVisibility: 'hidden' }}
                      className="absolute inset-0 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#FF6B8B] via-[#E11D48] to-[#9F1239] border-2 border-amber-200/90 shadow-[0_6px_14px_rgba(15,23,42,0.32),inset_0_1px_0_rgba(255,255,255,0.5)] flex items-center justify-center p-1 overflow-hidden"
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-transparent" />
                      <div className="w-full h-full rounded-lg sm:rounded-xl border border-amber-200/60 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.22),transparent_70%)] flex items-center justify-center">
                        <span className="text-base sm:text-2xl md:text-3xl drop-shadow-xs opacity-95">
                          💕
                        </span>
                      </div>
                    </div>

                    {/* CARD FRONT (Face-Up Emoji + Label + 3D Gloss & Owner Glow) */}
                    <div
                      style={{
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)',
                        backgroundColor: card.bgColor,
                        borderColor: isMismatch
                          ? '#F43F5E'
                          : owner
                          ? owner.color
                          : '#FBBF24',
                        boxShadow: owner
                          ? `0 6px 16px ${owner.color}55, inset 0 1px 0 rgba(255,255,255,0.75)`
                          : '0 6px 14px rgba(15,23,42,0.28), inset 0 1px 0 rgba(255,255,255,0.75)',
                      }}
                      className={`absolute inset-0 rounded-xl sm:rounded-2xl border-2 sm:border-[3px] flex flex-col items-center justify-center p-0.5 sm:p-1 overflow-hidden ${
                        isJustMatched ? 'ring-2 ring-amber-400 shimmer-foil' : ''
                      } ${isMismatch ? 'ring-2 ring-rose-400/80' : ''}`}
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-2/5 bg-gradient-to-b from-white/45 to-transparent" />
                      <span
                        className={`leading-none drop-shadow-xs ${
                          isHard
                            ? 'text-lg sm:text-2xl md:text-3xl'
                            : 'text-xl sm:text-3xl md:text-4xl'
                        }`}
                      >
                        {card.emoji}
                      </span>
                      <span className="hidden md:block text-[10px] font-black text-[#2D1B2E]/80 mt-0.5 truncate max-w-full px-1">
                        {card.label}
                      </span>

                      {owner && (
                        <span
                          title={`Ghép bởi ${owner.name}`}
                          style={{ backgroundColor: owner.color }}
                          className="absolute top-0.5 right-0.5 w-4 h-4 sm:w-5 sm:h-5 rounded-full text-[9px] sm:text-[11px] flex items-center justify-center shadow-xs border border-white"
                        >
                          {getAvatarById(owner.avatarId).emoji}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* RIGHT PANEL: Score Cards, Pairs Counter, Quick Actions & Compact Chat */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Chat"
          className="w-[225px] sm:w-[275px] shrink-0 h-full flex flex-col gap-1.5 sm:gap-2 min-h-0"
        >
          {/* Turn & Matched-Pairs Progress Banner */}
          <div className="shrink-0 bg-white/95 border border-rose-200/70 shadow-md rounded-2xl px-2.5 py-1.5 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-1.5">
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-wide text-rose-500 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {state.phase === 'game_over'
                    ? 'Kết thúc!'
                    : isMyTurn
                    ? 'Lượt của bạn!'
                    : `Lượt ${currentPlayer.name}`}
                </div>
                <div className="text-[11px] sm:text-xs font-extrabold text-[#2D1B2E] truncate">
                  🃏 Đã ghép {matchedPairs}/{totalPairs} đôi
                </div>
              </div>

              {currentPlayer.combo >= 2 ? (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 text-white font-black text-[10px] sm:text-xs shadow-xs shrink-0 animate-pulse">
                  <Flame className="w-3 h-3" />
                  x{currentPlayer.combo}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    void dispatchAction({
                      type: 'REMATCH',
                      playerId: actingPlayerId,
                    })
                  }
                  title="Xáo lại ván mới"
                  aria-label="Xáo bài bắt đầu ván Lật Thẻ mới"
                  className="arcade-btn-3d inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-[10px] sm:text-[11px] transition cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Ván mới
                </button>
              )}
            </div>

            {/* Compact Matched-Pairs Progress Bar */}
            <div className="flex items-center gap-1.5">
              <div className="flex-1 h-1.5 rounded-full bg-rose-100 overflow-hidden">
                <div
                  style={{ width: `${matchedPct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#FF6B8B] via-[#FF8E72] to-amber-400 transition-all duration-300"
                />
              </div>
              <span className="text-[9px] font-black text-rose-600 tabular-nums shrink-0">
                {matchedPct}%
              </span>
            </div>
          </div>

          {/* Compact Player Score Cards */}
          <div className="shrink-0 space-y-1">
            {state.players.map((p, idx) => {
              const isTurn =
                state.phase !== 'game_over' && idx === state.currentPlayerIndex;
              const avatar = getAvatarById(p.avatarId);
              const wins = state.roundWins[p.id] ?? 0;

              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl border transition ${
                    isTurn
                      ? 'bg-gradient-to-r from-amber-50 to-rose-50 border-amber-400 ring-1 ring-amber-300 shadow-xs'
                      : 'bg-white border-rose-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-sm shrink-0 border"
                      style={{
                        backgroundColor: avatar.bgColor,
                        borderColor: p.color,
                      }}
                    >
                      {avatar.emoji}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="flex items-center gap-1">
                        <span className="font-black text-[11px] sm:text-xs text-[#2D1B2E] truncate">
                          {p.name}
                        </span>
                        {wins > 0 && (
                          <span className="text-[9px] font-black text-amber-600 shrink-0">
                            🏆{wins}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500">
                        <span>{p.pairsMatched} đôi</span>
                        {p.combo >= 1 && (
                          <span className="text-orange-600 font-black">
                            🔥x{p.combo}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className="font-black text-xs sm:text-sm shrink-0"
                    style={{ color: p.color }}
                  >
                    {p.score}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Compact Chat + Emoji Reaction Strip */}
          <div className="flex-1 min-h-0 bg-white/95 border border-rose-200/70 shadow-md rounded-2xl flex flex-col overflow-hidden">
            {/* Quick Emoji Reaction Bar */}
            <div className="px-2 py-1 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between shrink-0">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  title={`Thả ${em}`}
                  aria-label={`Thả cảm xúc ${em}`}
                  className="text-sm sm:text-base hover:scale-125 active:scale-90 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            {/* Chat / Logs Tabs */}
            <div
              role="tablist"
              aria-label="Chọn mục Chat hoặc Nhật ký"
              className="grid grid-cols-2 border-b border-rose-100 text-[10px] sm:text-[11px] font-extrabold shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'chat'}
                aria-label="Xem tin nhắn trò chuyện"
                onClick={() => setRightTab('chat')}
                className={`py-1 flex items-center justify-center gap-1 cursor-pointer ${
                  rightTab === 'chat'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400'
                }`}
              >
                <MessageCircleHeart className="w-3 h-3" />
                Chat
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'logs'}
                aria-label="Xem nhật ký lật thẻ"
                onClick={() => setRightTab('logs')}
                className={`py-1 flex items-center justify-center gap-1 cursor-pointer ${
                  rightTab === 'logs'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400'
                }`}
              >
                <History className="w-3 h-3" />
                Nhật ký
              </button>
            </div>

            {rightTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
                  {snapshot.chat.map((msg) => (
                    <div
                      key={msg.id}
                      className={
                        msg.system
                          ? 'text-center text-[9px] sm:text-[10px] font-bold text-rose-400 bg-rose-50/60 py-0.5 px-2 rounded-lg'
                          : `flex flex-col ${
                              msg.senderId === myPlayerId ? 'items-end' : 'items-start'
                            }`
                      }
                    >
                      {msg.system ? (
                        msg.text
                      ) : (
                        <div
                          className={`max-w-[90%] rounded-xl px-2 py-1 text-[11px] font-semibold leading-snug ${
                            msg.senderId === myPlayerId
                              ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white'
                              : 'bg-[#FFF5EE] text-[#2D1B2E] border border-rose-100'
                          }`}
                        >
                          <div className="text-[9px] font-extrabold opacity-80">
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
                  className="p-1.5 border-t border-rose-100 flex gap-1 shrink-0"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Nhắn tin..."
                    maxLength={200}
                    aria-label="Nhập tin nhắn trò chuyện"
                    className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[#FFF8F3] border border-rose-200 text-[11px] font-bold focus:outline-none focus:border-rose-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-2 py-1 rounded-lg bg-rose-500 hover:bg-rose-600 text-white transition cursor-pointer shrink-0"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-[10px] sm:text-[11px] font-semibold text-slate-600 bg-[#FFFDFB] border border-rose-50 px-2 py-1 rounded-lg leading-snug"
                  >
                    <span className="mr-1">{entry.emoji}</span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* GAME OVER CELEBRATION MODAL */}
      {state.phase === 'game_over' && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/75 flex items-center justify-center p-2.5 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Kết quả ván Lật Thẻ Ký Ức"
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 text-center shadow-2xl border-4 border-amber-200 animate-pop-in space-y-3 sm:space-y-4">
            <div className="flex items-center justify-center gap-3">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-lg shrink-0">
                <Trophy className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
              <div className="text-left">
                <div className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-amber-600">
                  Siêu Trí Nhớ Cặp Đôi — Ván {state.round}
                </div>
                <h2 className="text-base sm:text-xl font-black text-[#2D1B2E]">
                  {state.winReason ?? 'Hoàn tất bàn thẻ!'}
                </h2>
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              {rankedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-2xl border ${
                    idx === 0 && !state.isDraw
                      ? 'bg-amber-50 border-amber-300 font-black'
                      : 'bg-[#FFFDFB] border-rose-100 font-bold'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                    <span>{idx === 0 && !state.isDraw ? '👑' : `#${idx + 1}`}</span>
                    <span>{getAvatarById(p.avatarId).emoji}</span>
                    <span className="truncate">{p.name}</span>
                    <span className="text-[10px] text-slate-400">
                      ({p.pairsMatched} đôi{p.maxCombo >= 2 ? `, 🔥x${p.maxCombo}` : ''})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs sm:text-sm text-rose-600 font-black">
                      {p.score}đ
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-black">
                      🏆 {state.roundWins[p.id] ?? 0}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                aria-label="Chơi ván Lật Thẻ Ký Ức mới"
                onClick={() =>
                  void dispatchAction({
                    type: 'REMATCH',
                    playerId: actingPlayerId,
                  })
                }
                className="flex-1 min-w-[140px] py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Chơi Ván Mới
              </button>

              {isHost && (
                <button
                  type="button"
                  aria-label="Quay lại sảnh chờ"
                  onClick={() => void onBackToLobby()}
                  className="px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  Sảnh chờ
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* QUICK RULES MODAL */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/70 flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Luật Lật Thẻ Ký Ức Đối Kháng"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-5 shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg text-[#2D1B2E]">
                📖 Luật Lật Thẻ Ký Ức Đối Kháng
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng luật chơi Lật Thẻ Ký Ức"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Lật 2 thẻ mỗi lượt</strong>: Chọn 2 thẻ úp bất kỳ để tìm cặp biểu tượng giống nhau!
              </li>
              <li>
                <strong>🔥 Chuỗi Combo &amp; Giữ Lượt</strong>: Ghép đúng nhận ngay <strong>+100 điểm</strong> (+25 điểm thưởng mỗi bậc Combo liên tiếp!) và <strong>được đi tiếp</strong>!
              </li>
              <li>
                <strong>Lật lệch</strong>: Hai thẻ sẽ mở trong tích tắc để cả hai cùng ghi nhớ, rồi tự động úp lại và chuyển lượt cho đối phương.
              </li>
              <li>
                <strong>Chiến thắng</strong>: Khi toàn bộ cặp thẻ được ghép hết, người có điểm cao nhất sẽ giành cúp Ván!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
