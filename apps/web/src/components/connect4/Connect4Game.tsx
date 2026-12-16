import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  findConnect4DropRow,
  getAvatarById,
  getConnect4Cell,
  getConnect4CurrentPlayer,
  getNextConnect4BotAction,
  type Connect4Action,
  type Connect4State,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Eye,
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
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface Connect4GameProps {
  snapshot: RoomSnapshot;
  state: Connect4State;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: Connect4Action) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function playConnect4Sfx(kind: 'drop' | 'win' | 'reaction'): void {
  const sm = soundManager as typeof soundManager & {
    playStone?: () => void;
  };
  if (kind === 'drop') {
    if (typeof sm.playStone === 'function') sm.playStone();
    else sm.playCoin();
  } else if (kind === 'win') {
    sm.playWin();
  } else {
    sm.playReaction();
  }
}

export function Connect4Game({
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
}: Connect4GameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const currentPlayer = getConnect4CurrentPlayer(state);

  // In local hot-seat mode, automatically follow the currently active human player
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (!currentPlayer.isBot) return currentPlayer.id;
    const firstHuman = state.players.find((p) => !p.isBot);
    return firstHuman ? firstHuman.id : myPlayerId;
  }, [mode, myPlayerId, currentPlayer, state.players]);

  const isMyTurn =
    state.phase === 'playing' && currentPlayer.id === actingPlayerId;

  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [hintCol, setHintCol] = useState<number | null>(null);
  const [rightTab, setRightTab] = useState<'chat' | 'logs'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [dismissedWinModalRound, setDismissedWinModalRound] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [boardSize, setBoardSize] = useState<{ width: number; height: number }>({
    width: 350,
    height: 300,
  });
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const boardContainerRef = useRef<HTMLDivElement>(null);
  const hintTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const lastMoveKeyRef = useRef<string>(`${state.round}_${state.moveCount}`);
  const lastPhaseRef = useRef<string>(state.phase);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Observe available space so the 7:6 board ALWAYS fits cleanly inside h-full with 0 scroll
  useEffect(() => {
    const el = boardContainerRef.current;
    if (!el) return;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      const arrowReserve = rect.height < 360 ? 22 : 30;
      const footReserve = 12;
      const availW = Math.max(180, rect.width - 12);
      const availH = Math.max(150, rect.height - arrowReserve - footReserve);
      const ratio = state.cols / state.rows; // 7 / 6

      let w = availW;
      let h = w / ratio;
      if (h > availH) {
        h = availH;
        w = h * ratio;
      }
      setBoardSize({
        width: Math.floor(w),
        height: Math.floor(h),
      });
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [state.cols, state.rows]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Sound on disc drop
  useEffect(() => {
    const key = `${state.round}_${state.moveCount}`;
    if (key === lastMoveKeyRef.current) return;
    lastMoveKeyRef.current = key;
    if (state.moveCount > 0) {
      playConnect4Sfx('drop');
    }
  }, [state.round, state.moveCount]);

  // Victory confetti on game_over
  useEffect(() => {
    if (state.phase === 'game_over' && lastPhaseRef.current !== 'game_over') {
      setDismissedWinModalRound(null);
      if (!state.isDraw) {
        playConnect4Sfx('win');
        try {
          confetti({
            particleCount: 110,
            spread: 80,
            origin: { y: 0.55 },
            colors: ['#F43F5E', '#FBBF24', '#6366F1', '#34D399', '#FF9A76'],
          });
        } catch {
          // ignore headless
        }
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase, state.isDraw]);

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
    playConnect4Sfx('reaction');
    setFloatingReactions((prev) => [...prev, ...fresh]);
    const timer = setTimeout(() => {
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    return () => clearTimeout(timer);
  }, [snapshot.recentReactions]);

  const winningCellSet = useMemo(() => {
    const set = new Set<string>();
    if (state.winningCells) {
      for (const [r, c] of state.winningCells) {
        set.add(`${r}_${c}`);
      }
    }
    return set;
  }, [state.winningCells]);

  const showToast = useCallback((msg: string) => {
    setToastError(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastError(null);
    }, 2600);
  }, []);

  const clearHint = useCallback(() => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setHintCol(null);
  }, []);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (copiedInviteTimerRef.current !== null) window.clearTimeout(copiedInviteTimerRef.current);
    };
  }, []);

  useEffect(() => {
    clearHint();
  }, [state.currentPlayerIndex, state.round, state.phase, state.moveCount, clearHint]);

  const dispatchAction = useCallback(
    async (action: Connect4Action) => {
      if (isSubmitting) return;
      clearHint();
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
    [isSubmitting, onAction, showToast, clearHint]
  );

  // On-demand tactical hint — NEVER runs during render, computed strictly on tap!
  const handleRequestHint = () => {
    if (!isMyTurn || state.phase !== 'playing' || isSubmitting) return;
    const simulatedState: Connect4State = {
      ...state,
      players: state.players.map((p, idx) =>
        idx === state.currentPlayerIndex ? { ...p, isBot: true } : p
      ),
    };
    const suggestion = getNextConnect4BotAction(simulatedState);
    if (!suggestion || suggestion.type !== 'DROP_DISC') return;

    clearHint();
    setHintCol(suggestion.col);
    soundManager.playCorrect();
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      setHintCol(null);
    }, 3500);
  };

  const handleDropInCol = (col: number) => {
    if (!isMyTurn || isSubmitting) return;
    const dropRow = findConnect4DropRow(state.board, col, state.cols, state.rows);
    if (dropRow < 0) return;
    void dispatchAction({
      type: 'DROP_DISC',
      playerId: actingPlayerId,
      col,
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
      copiedInviteTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    void onSendChat(chatInput);
    setChatInput('');
  };

  const hoveredDropRow =
    isMyTurn && hoverCol !== null
      ? findConnect4DropRow(state.board, hoverCol, state.cols, state.rows)
      : -1;

  const winner = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : undefined;

  const showWinModal =
    state.phase === 'game_over' && dismissedWinModalRound !== state.round;

  // Keyboard accessibility: Esc closes Rules/Win modals or hint; H triggers hint
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRulesModal) {
          setShowRulesModal(false);
          return;
        }
        if (showWinModal) {
          setDismissedWinModalRound(state.round);
          return;
        }
        if (hintCol !== null) {
          clearHint();
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.key === 'h' || e.key === 'H') && isMyTurn && state.phase === 'playing' && !isSubmitting) {
        e.preventDefault();
        handleRequestHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col select-none">
      <GameTable3DBackdrop
        preset="neon_arena"
        celebrate={state.phase === 'game_over'}
      />
      {/* Gravity Drop Keyframes */}
      <style>{`
        @keyframes c4GravityDrop {
          0% { transform: translateY(var(--c4-drop-y, -350%)); opacity: 0.92; }
          72% { transform: translateY(0%); opacity: 1; }
          84% { transform: translateY(-9%); }
          93% { transform: translateY(0%); }
          97% { transform: translateY(-3%); }
          100% { transform: translateY(0%); opacity: 1; }
        }
        .c4-disc-drop {
          animation: c4GravityDrop 0.42s cubic-bezier(0.32, 0.72, 0.35, 1) forwards;
        }
      `}</style>

      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-9 [@media(min-height:520px)]:h-11 shrink-0 bg-[#FFF8F3] border-b border-rose-200/80 px-2 sm:px-4 flex items-center justify-between gap-1.5 z-30"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            title="Rời phòng"
            aria-label="Rời phòng"
            className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-xs sm:text-sm md:text-base text-[#2D1B2E] truncate">
              🔴 Thả Xu 4 Hàng
            </span>
            <span className="hidden md:inline text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-600 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-700 shrink-0">
              Ván {state.round}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 animate-pulse">
              Đang nối lại...
            </span>
          )}

          <GraphicsQualityToggle compact />

          {mode !== 'local' && (
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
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

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            className="hidden md:inline-flex p-1.5 rounded-lg bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 transition cursor-pointer"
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
            title="Luật chơi"
            aria-label="Luật chơi Thả Xu 4 Hàng"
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
          aria-live="polite"
          className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-2xl bg-red-600 text-white font-extrabold text-xs shadow-xl animate-pop-in"
        >
          ⚠️ {toastError}
        </div>
      )}

      {/* Main Landscape Row: Left Connect 4 Cabinet + Right Score/Chat Panel */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-row gap-2 sm:gap-3 p-1.5 sm:p-3 overflow-hidden">
        {/* LEFT/CENTER: Tactile Neon-Arena Slotted Connect 4 Cabinet */}
        <section
          ref={boardContainerRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 h-full relative flex flex-col items-center justify-center bg-slate-950/75 rounded-2xl sm:rounded-3xl border border-cyan-300/30 shadow-xl overflow-hidden"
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

          {/* Tactical Hint Floating Badge */}
          {hintCol !== null && state.phase === 'playing' && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-emerald-600/95 border border-emerald-200 text-white text-[11px] font-black shadow-lg whitespace-nowrap animate-pop-in">
              💡 Thả cột #{hintCol + 1}
            </div>
          )}

          {/* Column Hover/Tap Drop Indicator Strip */}
          <div
            style={{ width: boardSize.width }}
            className="grid grid-cols-7 px-1.5 sm:px-2.5 h-[20px] [@media(min-height:520px)]:h-[28px] shrink-0 items-center"
          >
            {Array.from({ length: state.cols }, (_, col) => {
              const dropRow = findConnect4DropRow(
                state.board,
                col,
                state.cols,
                state.rows
              );
              const playable = isMyTurn && dropRow >= 0;
              const isHovered = hoverCol === col && playable;
              const isHintedCol = hintCol === col && playable;

              return (
                <button
                  key={`ind_${col}`}
                  type="button"
                  disabled={!playable}
                  onMouseEnter={() => setHoverCol(col)}
                  onMouseLeave={() => setHoverCol(null)}
                  onClick={() => handleDropInCol(col)}
                  aria-label={`Thả xu cột ${col + 1}`}
                  className={`flex items-center justify-center h-full transition ${
                    playable ? 'cursor-pointer' : 'cursor-default opacity-25'
                  }`}
                >
                  {isHintedCol ? (
                    <span className="w-4 h-4 [@media(min-height:520px)]:w-6 [@media(min-height:520px)]:h-6 rounded-full shadow-md border-2 border-emerald-100 bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center animate-bounce">
                      <ChevronDown className="w-3 h-3 text-white stroke-[3]" />
                    </span>
                  ) : isHovered ? (
                    <span
                      className={`w-4 h-4 [@media(min-height:520px)]:w-6 [@media(min-height:520px)]:h-6 rounded-full shadow-md border-2 border-white flex items-center justify-center animate-bounce ${
                        currentPlayer.mark === 1
                          ? 'bg-gradient-to-br from-[#FF7597] to-[#E11D48]'
                          : 'bg-gradient-to-br from-[#FDE047] to-[#D97706]'
                      }`}
                    >
                      <ChevronDown className="w-3 h-3 text-white stroke-[3]" />
                    </span>
                  ) : playable ? (
                    <ChevronDown className="w-3.5 h-3.5 text-indigo-400/70" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* 7x6 Slotted Cabinet Frame */}
          <div className="relative flex flex-col items-center">
            <div
              style={{ width: boardSize.width, height: boardSize.height }}
              className="grid grid-cols-7 p-1.5 sm:p-2.5 gap-1 sm:gap-1.5 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-[#6366F1] via-[#4F46E5] to-[#3730A3] border-[3px] border-rose-200/90 shadow-[0_12px_28px_rgba(67,56,202,0.3),inset_0_2px_8px_rgba(255,255,255,0.3)] relative overflow-hidden"
            >
              {Array.from({ length: state.cols }, (_, col) => {
                const colDropRow = findConnect4DropRow(
                  state.board,
                  col,
                  state.cols,
                  state.rows
                );
                const playable = isMyTurn && colDropRow >= 0 && !isSubmitting;
                const isColHovered = hoverCol === col && playable;
                const isHintedCol = hintCol === col && playable;

                return (
                  <button
                    key={`col_${col}`}
                    type="button"
                    disabled={!playable}
                    onMouseEnter={() => setHoverCol(col)}
                    onMouseLeave={() => setHoverCol(null)}
                    onClick={() => handleDropInCol(col)}
                    aria-label={`Cột ${col + 1}`}
                    className={`grid grid-rows-6 gap-1 sm:gap-1.5 h-full w-full rounded-xl p-0.5 transition focus:outline-none touch-manipulation ${
                      playable ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      isHintedCol
                        ? 'bg-emerald-400/25 ring-2 ring-emerald-300'
                        : isColHovered
                          ? 'bg-white/15'
                          : ''
                    }`}
                  >
                    {Array.from({ length: state.rows }, (_, row) => {
                      const cell = getConnect4Cell(state.board, row, col, state.cols);
                      const isWinning = winningCellSet.has(`${row}_${col}`);
                      const isLastMove =
                        state.lastMove?.row === row && state.lastMove?.col === col;
                      const isPreviewTarget =
                        isColHovered && hoveredDropRow === row && cell === 0;
                      const isHintLanding =
                        isHintedCol && colDropRow === row && cell === 0;

                      return (
                        <div
                          key={`${row}_${col}`}
                          className="w-full h-full flex items-center justify-center relative"
                        >
                          {/* Recessed Circular Slot */}
                          <div
                            className={`w-full h-full aspect-square max-w-full max-h-full rounded-full relative flex items-center justify-center transition ${
                              cell === 0
                                ? isHintLanding
                                  ? 'bg-emerald-300/90 ring-2 ring-emerald-400 anim-cell-ripple shadow-inner'
                                  : isPreviewTarget
                                    ? currentPlayer.mark === 1
                                      ? 'bg-rose-200/90 ring-2 ring-rose-300 shadow-inner'
                                      : 'bg-amber-200/90 ring-2 ring-amber-300 shadow-inner'
                                    : 'bg-[#FFF8F3] shadow-[inset_0_3px_6px_rgba(45,27,46,0.28)]'
                                : 'bg-[#FFF8F3] shadow-[inset_0_2px_4px_rgba(45,27,46,0.2)]'
                            }`}
                          >
                            {cell !== 0 && (
                              <div
                                key={
                                  isLastMove
                                    ? `drop_${state.round}_${state.moveCount}`
                                    : `disc_${row}_${col}_${cell}`
                                }
                                style={
                                  isLastMove
                                    ? ({
                                        '--c4-drop-y': `${-(row + 1.25) * 115}%`,
                                      } as React.CSSProperties)
                                    : undefined
                                }
                                className={`w-[92%] h-[92%] rounded-full flex items-center justify-center relative ${
                                  isLastMove ? 'anim-connect4-drop anim-cell-ripple' : ''
                                } ${
                                  cell === 1
                                    ? 'bg-gradient-to-br from-[#FF85A1] via-[#F43F5E] to-[#BE123C] shadow-[inset_0_2px_5px_rgba(255,255,255,0.55),inset_0_-3px_6px_rgba(136,19,55,0.55)]'
                                    : 'bg-gradient-to-br from-[#FEF08A] via-[#F59E0B] to-[#B45309] shadow-[inset_0_2px_5px_rgba(255,255,255,0.65),inset_0_-3px_6px_rgba(146,64,14,0.5)]'
                                } ${
                                  isWinning
                                    ? 'ring-[3px] ring-white shadow-[0_0_16px_rgba(255,255,255,0.95)] scale-105 animate-pulse'
                                    : isLastMove
                                    ? 'ring-2 ring-white/80'
                                    : ''
                                }`}
                              >
                                <div className="w-[62%] h-[62%] rounded-full border border-white/35 flex items-center justify-center">
                                  {isWinning && (
                                    <span className="text-[10px] sm:text-sm drop-shadow-xs">
                                      ✨
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </button>
                );
              })}
            </div>

            {/* Subtle Cabinet Base Stand */}
            <div
              style={{ width: Math.min(boardSize.width + 16, boardSize.width * 1.04) }}
              className="h-2.5 rounded-b-xl bg-gradient-to-r from-[#312E81] via-[#4F46E5] to-[#312E81] shadow-md"
            />
          </div>
        </section>

        {/* RIGHT PANEL: Compact Scorecards, Quick Actions, Emoji Strip & Chat */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Chat"
          className="w-[208px] min-[740px]:w-[266px] lg:w-[310px] shrink-0 h-full flex flex-col gap-1.5 sm:gap-2 min-h-0"
        >
          {/* Turn Status + Quick Rematch */}
          <div className="shrink-0 bg-white/95 border border-rose-200/75 shadow-sm rounded-2xl px-2 min-[740px]:px-2.5 py-1.5 flex items-center justify-between gap-1 min-[740px]:gap-1.5">
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-wide text-indigo-600 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                {state.phase === 'game_over'
                  ? state.isDraw
                    ? 'Hòa cờ!'
                    : 'Kết thúc!'
                  : isMyTurn
                  ? 'Lượt của bạn!'
                  : `Lượt ${currentPlayer.name}`}
              </div>
              <div className="text-[11px] sm:text-xs font-extrabold text-[#2D1B2E] truncate">
                {state.phase === 'game_over'
                  ? state.winReason ?? 'Hoàn thành!'
                  : `Nước đi #${state.moveCount + 1} / 42`}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isMyTurn && state.phase === 'playing' && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleRequestHint}
                  title="Gợi ý cột thả xu tốt nhất"
                  aria-label="Gợi ý cột thả xu tốt nhất"
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-[10px] sm:text-[11px] transition cursor-pointer shrink-0"
                >
                  <Lightbulb className="w-3 h-3 text-amber-200" />
                  Gợi ý
                </button>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  void dispatchAction({
                    type: 'REMATCH',
                    playerId: actingPlayerId,
                  })
                }
                title="Chơi ván mới"
                aria-label="Chơi ván Thả Xu 4 Hàng mới"
                className="arcade-btn-3d inline-flex items-center gap-1 px-1.5 min-[740px]:px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-[10px] sm:text-[11px] transition cursor-pointer shrink-0 whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span className="min-[740px]:hidden">Mới</span>
                <span className="hidden min-[740px]:inline">Ván mới</span>
              </button>
            </div>
          </div>

          {/* 2 Player Scorecards */}
          <div className="shrink-0 space-y-1">
            {state.players.map((p, idx) => {
              const isTurn =
                state.phase === 'playing' && idx === state.currentPlayerIndex;
              const avatar = getAvatarById(p.avatarId);
              const wins = state.scores[p.id] ?? 0;

              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl border transition shadow-xs ${
                    isTurn
                      ? 'bg-gradient-to-r from-amber-50 to-rose-50 border-amber-400 ring-1 ring-amber-300'
                      : 'bg-white/95 border-rose-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {/* Glossy Disc Color Badge */}
                    <span
                      className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full shrink-0 border-2 border-white shadow-sm ${
                        p.mark === 1
                          ? 'bg-gradient-to-br from-[#FF85A1] to-[#E11D48]'
                          : 'bg-gradient-to-br from-[#FEF08A] to-[#D97706]'
                      }`}
                    />
                    <span className="text-sm shrink-0">{avatar.emoji}</span>
                    <div className="min-w-0 leading-tight">
                      <div className="font-black text-[11px] sm:text-xs text-[#2D1B2E] truncate">
                        {p.name}
                      </div>
                      <div className="text-[9px] sm:text-[10px] font-bold text-slate-400">
                        {p.mark === 1 ? '❤️ Xu Hồng' : '💛 Xu Vàng'}
                        {p.isBot ? ' • BOT' : ''}
                      </div>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-black text-xs shrink-0">
                    🏆 {wins}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Compact Emoji Bar + Chat / Logs */}
          <div className="flex-1 min-h-0 bg-white/95 border border-rose-200/75 shadow-sm rounded-2xl flex flex-col overflow-hidden">
            <div className="px-2 py-1 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between shrink-0">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  title={`Thả ${em}`}
                  aria-label={`Thả biểu cảm ${em}`}
                  className="text-sm sm:text-base hover:scale-125 active:scale-90 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <div role="tablist" aria-label="Chuyển đổi trò chuyện và nhật ký" className="grid grid-cols-2 border-b border-rose-100 text-[10px] sm:text-[11px] font-extrabold shrink-0">
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'chat'}
                aria-label="Mở khung trò chuyện"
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
                aria-label="Xem nhật ký ván đấu"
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
                    aria-label="Nhập tin nhắn trò chuyện"
                    maxLength={200}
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
      {showWinModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/72 flex items-center justify-center p-2.5 sm:p-4"
          onClick={() => setDismissedWinModalRound(state.round)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kết quả ván Thả Xu 4 Hàng"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 text-center shadow-2xl border-4 border-amber-200 animate-pop-in space-y-3 sm:space-y-4"
          >
            <div className="flex items-center justify-center gap-3">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-lg shrink-0">
                <Trophy className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
              <div className="text-left">
                <div className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-indigo-600">
                  Thả Xu 4 Hàng — Ván {state.round}
                </div>
                <h2 className="text-base sm:text-xl font-black text-[#2D1B2E]">
                  {state.isDraw
                    ? '🤝 Hòa Nhau Cực Căng!'
                    : winner
                    ? `🎉 ${getAvatarById(winner.avatarId).emoji} ${winner.name} Chiến Thắng!`
                    : 'Kết thúc ván!'}
                </h2>
              </div>
            </div>

            {state.winReason && (
              <p className="text-xs sm:text-sm font-bold text-slate-500">{state.winReason}</p>
            )}

            <div className="grid grid-cols-2 gap-2">
              {state.players.map((p) => (
                <div
                  key={p.id}
                  className={`px-3 py-2 rounded-2xl border flex items-center justify-between ${
                    p.id === state.winnerId
                      ? 'bg-amber-50 border-amber-300 font-black'
                      : 'bg-[#FFFDFB] border-rose-100 font-bold'
                  }`}
                >
                  <span className="text-xs sm:text-sm truncate">
                    {getAvatarById(p.avatarId).emoji} {p.name}
                  </span>
                  <span className="text-xs sm:text-sm text-rose-600 font-black">
                    🏆 {state.scores[p.id] ?? 0}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  void dispatchAction({
                    type: 'REMATCH',
                    playerId: actingPlayerId,
                  })
                }
                aria-label="Chơi ván Thả Xu 4 Hàng mới"
                className="flex-1 min-w-[130px] py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Chơi Ván Mới
              </button>

              <button
                type="button"
                onClick={() => setDismissedWinModalRound(state.round)}
                aria-label="Đóng hộp thoại để xem bàn cờ"
                className="px-3 py-2.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Xem bàn
              </button>

              {isHost && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  aria-label="Quay về sảnh chờ"
                  className="px-3 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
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
          onClick={() => setShowRulesModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật Thả Xu 4 Hàng"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[88dvh] overflow-y-auto p-5 shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg text-[#2D1B2E]">
                📖 Luật Thả Xu 4 Hàng (Connect 4)
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng luật chơi Thả Xu 4 Hàng"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Thả xu theo trọng lực</strong>: Hai người lần lượt chọn 1 trong 7 cột để thả xu (❤️ Xu Hồng vs 💛 Xu Vàng) rơi xuống ô trống thấp nhất trong cột.
              </li>
              <li>
                <strong>Nối 4 thẳng hàng để thắng</strong>: Ai tạo được <strong>4 xu cùng màu liên tiếp</strong> theo hàng ngang, cột dọc hoặc đường chéo trước sẽ chiến thắng ngay!
              </li>
              <li>
                <strong>Hòa &amp; Đổi lượt đi trước</strong>: Nếu cả 42 ô đầy mà chưa có 4 hàng thì hai người hòa nhau. Mỗi ván mới sẽ tự động luân phiên người đi trước!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
