import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  getCaroCurrentPlayer,
  getCaroPlayer,
  getNextCaroBotAction,
  type CaroAction,
  type CaroState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Flag,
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
  Timer,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface CaroGameProps {
  snapshot: RoomSnapshot;
  state: CaroState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: CaroAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const HOSHI_15 = new Set(['3,3', '3,11', '7,7', '11,3', '11,11']);

export function CaroGame({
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
}: CaroGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const boardSize = state.settings.boardSize;

  const [showRulesModal, setShowRulesModal] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [confirmRematch, setConfirmRematch] = useState(false);
  const [chatTab, setChatTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [boardPx, setBoardPx] = useState(0);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);
  const [tacticalHint, setTacticalHint] = useState<{ row: number; col: number } | null>(null);

  const boardWrapRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const hintTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);
  const confirmRematchTimerRef = useRef<number | null>(null);
  const confirmSurrenderTimerRef = useRef<number | null>(null);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevMoveCountRef = useRef<number>(state.moveHistory.length);
  const prevPendingUndoRef = useRef<string | null>(state.pendingUndo?.requesterId ?? null);
  const celebratedRoundRef = useRef<string>('');

  // Local hot-seat mode automatically tracks whichever human needs to act
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (state.pendingUndo) {
      const target = getCaroPlayer(state, state.pendingUndo.targetId);
      if (target && !target.isBot) return target.id;
    }
    const curr = getCaroCurrentPlayer(state);
    if (curr && !curr.isBot) return curr.id;
    const firstHuman = state.players.find((p) => !p.isBot);
    return firstHuman?.id ?? myPlayerId;
  }, [mode, myPlayerId, state]);

  const currentPlayer = getCaroCurrentPlayer(state);
  const actingPlayer = getCaroPlayer(state, actingPlayerId);
  const isMyTurn =
    state.phase === 'playing' && !state.pendingUndo && currentPlayer.id === actingPlayerId;

  const hasTwoHumans = state.players.every((p) => !p.isBot);
  const undoRequesterId =
    mode === 'local' && hasTwoHumans && state.lastMove
      ? state.lastMove.playerId
      : actingPlayerId;
  const canRequestUndo =
    state.phase === 'playing' &&
    !state.pendingUndo &&
    state.moveHistory.some((m) => m.playerId === undoRequesterId);

  const winningSet = useMemo(() => {
    const set = new Set<string>();
    if (state.winningLine) {
      for (const [r, c] of state.winningLine) {
        set.add(`${r},${c}`);
      }
    }
    return set;
  }, [state.winningLine]);

  // Measure board container so 15x15 stays perfectly square on any landscape/desktop viewport
  useEffect(() => {
    const el = boardWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const side = Math.floor(Math.min(rect.width, rect.height));
      if (side > 0) setBoardPx(side);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sync fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Turn countdown tick
  useEffect(() => {
    if (state.phase !== 'playing' || state.settings.turnSeconds <= 0) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [state.phase, state.settings.turnSeconds, state.turnStartedAt]);

  // Sound on stone placement
  useEffect(() => {
    if (state.moveHistory.length > prevMoveCountRef.current) {
      soundManager.playCoin();
    }
    prevMoveCountRef.current = state.moveHistory.length;
  }, [state.moveHistory.length]);

  // Sound on incoming undo request
  useEffect(() => {
    const currReq = state.pendingUndo?.requesterId ?? null;
    if (currReq && currReq !== prevPendingUndoRef.current) {
      soundManager.playCard();
    }
    prevPendingUndoRef.current = currReq;
  }, [state.pendingUndo]);

  // Victory confetti & sound (once per finished round)
  useEffect(() => {
    if (state.phase !== 'game_over') return;
    const key = `${state.round}_${state.winnerId ?? 'draw'}_${state.turnCount}`;
    if (celebratedRoundRef.current === key) return;
    celebratedRoundRef.current = key;

    if (state.winnerId) {
      soundManager.playWin();
      try {
        confetti({
          particleCount: 95,
          spread: 75,
          origin: { y: 0.58 },
          colors: ['#FF6B8B', '#F43F5E', '#38BDF8', '#FBBF24', '#F472B6'],
        });
      } catch {
        // ignore in environments without canvas
      }
    } else {
      soundManager.playCard();
    }
  }, [state.phase, state.round, state.winnerId, state.turnCount]);

  // Auto-reset confirmation prompts when state changes
  useEffect(() => {
    setConfirmSurrender(false);
    setConfirmRematch(false);
  }, [state.round, state.phase, state.turnCount]);

  // Spawn floating emoji reactions over the board
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({
          ...r,
          leftPct: 14 + Math.floor(Math.random() * 72),
        });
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

  // Auto-scroll chat
  useEffect(() => {
    if (chatTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [snapshot.chat.length, chatTab]);

  const dispatchAction = async (action: CaroAction) => {
    if (action.type === 'SURRENDER' || action.type === 'REJECT_UNDO') {
      soundManager.playAlert();
    } else if (action.type === 'ACCEPT_UNDO' || action.type === 'REMATCH') {
      soundManager.playBuild();
    }

    const res = await onAction(action);
    if (!res.ok && res.error) {
      setToastError(res.error);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        toastTimerRef.current = null;
        setToastError(null);
      }, 3000);
    }
  };

  const clearHint = () => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setTacticalHint(null);
  };

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (copiedInviteTimerRef.current !== null) window.clearTimeout(copiedInviteTimerRef.current);
      if (confirmRematchTimerRef.current !== null) window.clearTimeout(confirmRematchTimerRef.current);
      if (confirmSurrenderTimerRef.current !== null) window.clearTimeout(confirmSurrenderTimerRef.current);
    };
  }, []);

  useEffect(() => {
    clearHint();
  }, [state.currentPlayerIndex, state.round, state.phase, state.moveHistory.length]);

  const handleCellClick = (row: number, col: number) => {
    if (!isMyTurn) return;
    if (state.board[row * boardSize + col] !== 0) return;
    clearHint();
    void dispatchAction({
      type: 'PLACE_MARK',
      playerId: actingPlayerId,
      row,
      col,
    });
  };

  // On-demand tactical hint — NEVER runs during render, computed strictly on tap!
  const handleRequestHint = () => {
    if (!isMyTurn || state.phase !== 'playing') return;
    const simulatedState: CaroState = {
      ...state,
      pendingUndo: null,
      players: state.players.map((p, idx) =>
        idx === state.currentPlayerIndex ? { ...p, isBot: true } : p,
      ),
    };
    const suggestion = getNextCaroBotAction(simulatedState);
    if (!suggestion || suggestion.type !== 'PLACE_MARK') return;

    clearHint();
    setTacticalHint({ row: suggestion.row, col: suggestion.col });
    soundManager.playCorrect();
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      setTacticalHint(null);
    }, 3500);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be unsupported on some mobile browsers (e.g. iOS Safari)
    }
  };

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard errors
    }
    setCopiedInvite(true);
    if (copiedInviteTimerRef.current !== null) window.clearTimeout(copiedInviteTimerRef.current);
    copiedInviteTimerRef.current = window.setTimeout(() => {
      copiedInviteTimerRef.current = null;
      setCopiedInvite(false);
    }, 2000);
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    void onSendChat(chatText);
    setChatText('');
  };

  const handleRematchClick = () => {
    if (state.phase === 'game_over' || state.moveHistory.length === 0 || confirmRematch) {
      if (confirmRematchTimerRef.current !== null) {
        window.clearTimeout(confirmRematchTimerRef.current);
        confirmRematchTimerRef.current = null;
      }
      setConfirmRematch(false);
      void dispatchAction({ type: 'REMATCH', playerId: actingPlayerId });
    } else {
      setConfirmRematch(true);
      if (confirmRematchTimerRef.current !== null) {
        window.clearTimeout(confirmRematchTimerRef.current);
      }
      confirmRematchTimerRef.current = window.setTimeout(() => {
        confirmRematchTimerRef.current = null;
        setConfirmRematch(false);
      }, 3500);
    }
  };

  const handleSurrenderClick = () => {
    if (state.phase !== 'playing') return;
    if (confirmSurrender) {
      if (confirmSurrenderTimerRef.current !== null) {
        window.clearTimeout(confirmSurrenderTimerRef.current);
        confirmSurrenderTimerRef.current = null;
      }
      setConfirmSurrender(false);
      void dispatchAction({ type: 'SURRENDER', playerId: actingPlayerId });
    } else {
      setConfirmSurrender(true);
      if (confirmSurrenderTimerRef.current !== null) {
        window.clearTimeout(confirmSurrenderTimerRef.current);
      }
      confirmSurrenderTimerRef.current = window.setTimeout(() => {
        confirmSurrenderTimerRef.current = null;
        setConfirmSurrender(false);
      }, 3500);
    }
  };

  const remainingSeconds =
    state.phase === 'playing' && state.settings.turnSeconds > 0
      ? Math.max(
          0,
          state.settings.turnSeconds - Math.floor(Math.max(0, nowMs - state.turnStartedAt) / 1000)
        )
      : null;

  const winnerPlayer = state.winnerId ? getCaroPlayer(state, state.winnerId) : undefined;
  const undoRequester = state.pendingUndo
    ? getCaroPlayer(state, state.pendingUndo.requesterId)
    : undefined;
  const undoTarget = state.pendingUndo
    ? getCaroPlayer(state, state.pendingUndo.targetId)
    : undefined;
  const isIncomingUndoForMe =
    Boolean(state.pendingUndo) && state.pendingUndo!.targetId === actingPlayerId;

  const pieceFontPx = boardPx > 0 ? Math.max(10, Math.floor((boardPx / boardSize) * 0.62)) : 14;

  // Keyboard accessibility: Esc closes rules/hint; H triggers on-demand tactical hint
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRulesModal) {
          setShowRulesModal(false);
          return;
        }
        if (tacticalHint) {
          clearHint();
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.key === 'h' || e.key === 'H') && isMyTurn && state.phase === 'playing') {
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
        preset="wood_royal"
        celebrate={state.phase === 'game_over'}
      />

      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-10 sm:h-12 [@media(max-height:460px)]:h-9 shrink-0 bg-[#FFF8F3] border-b border-rose-200/90 px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2 z-30"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 sm:p-2 [@media(max-height:460px)]:p-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
            title="Rời phòng"
            aria-label="Rời phòng"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-xs sm:text-base [@media(max-height:460px)]:text-xs text-[#2D1B2E] truncate">
              <span className="min-[740px]:hidden">💝 Cờ Caro</span>
              <span className="hidden min-[740px]:inline">💝 Cờ Caro Tim Đôi</span>
            </span>
            <span className="text-[10px] sm:text-xs font-black px-1.5 sm:px-2 py-0.5 rounded-lg bg-rose-100 text-rose-600 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="hidden md:inline-flex items-center text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-amber-100/80 text-amber-800 shrink-0">
              Ván {state.round}
            </span>
            {state.settings.blockTwoEnds && (
              <span className="hidden lg:inline-flex items-center text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-purple-100 text-purple-700 shrink-0">
                Chặn 2 đầu
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {mode === 'local' && actingPlayer && state.phase === 'playing' && (
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-1 rounded-xl bg-amber-100 text-amber-800">
              {actingPlayer.mark === 1 ? '❤️' : '💙'} Lượt: {actingPlayer.name}
            </span>
          )}

          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 animate-pulse">
              Đang nối lại...
            </span>
          )}

          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 font-extrabold text-[11px] transition cursor-pointer"
              title="Sao chép link mời"
              aria-label="Sao chép link mời phòng chơi"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{copiedInvite ? 'Đã copy!' : 'Mời'}</span>
            </button>
          )}

          <GraphicsQualityToggle compact />

          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
              title="Về phòng chờ"
              aria-label="Về phòng chờ"
            >
              <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            className="hidden md:inline-flex p-1.5 sm:p-2 [@media(max-height:460px)]:p-1.5 rounded-xl bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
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
            className="p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
            title="Luật chơi Cờ Caro"
            aria-label="Luật chơi Cờ Caro"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-500" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Game Row — Landscape Mobile-First & Desktop */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-row gap-2 sm:gap-4 p-1.5 sm:p-3 overflow-hidden">
        {/* Left/Center: Warm Wooden 15x15 Board */}
        <section
          ref={boardWrapRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 h-full flex items-center justify-center relative"
        >
          <div
            style={
              boardPx > 0
                ? { width: `${boardPx}px`, height: `${boardPx}px` }
                : undefined
            }
            className="h-full max-h-full max-w-full aspect-square rounded-2xl sm:rounded-3xl p-1 sm:p-2 bg-gradient-to-br from-[#F4CFA1] via-[#E8B882] to-[#DCA265] shadow-[0_10px_30px_rgba(146,84,38,0.22)] border-2 border-[#C88D50] relative flex items-center justify-center"
          >
            {/* Inner Board Grid */}
            <div
              className="w-full h-full rounded-xl sm:rounded-2xl overflow-hidden bg-gradient-to-br from-[#FFF7EA] via-[#FCEFD9] to-[#F7E2C2] border border-[#C5915B]/70 grid relative"
              style={{
                gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))`,
              }}
            >
              {state.board.map((cell, idx) => {
                const row = Math.floor(idx / boardSize);
                const col = idx % boardSize;
                const cellKey = `${row},${col}`;
                const isLast =
                  state.lastMove?.row === row && state.lastMove?.col === col;
                const isHintCell =
                  cell === 0 && tacticalHint?.row === row && tacticalHint?.col === col;
                const isWinningCell = winningSet.has(cellKey);
                const isHoshi = boardSize === 15 && HOSHI_15.has(cellKey);
                const clickable = isMyTurn && cell === 0;

                return (
                  <button
                    key={cellKey}
                    type="button"
                    disabled={!clickable}
                    onClick={() => handleCellClick(row, col)}
                    aria-label={`Ô hàng ${row + 1} cột ${col + 1}${cell === 1 ? ' (Đỏ)' : cell === 2 ? ' (Xanh)' : ''}`}
                    className={`relative flex items-center justify-center border-[0.5px] border-[#C99B6B]/45 transition-colors p-0 leading-none focus-visible:outline-2 focus-visible:outline-rose-500 focus-visible:z-20 ${
                      clickable
                        ? 'cursor-pointer hover:bg-rose-200/45 active:bg-rose-300/50 group'
                        : 'cursor-default'
                    } ${
                      isWinningCell
                        ? 'bg-amber-200/85 ring-2 ring-inset ring-amber-400 z-10'
                        : isHintCell
                          ? 'bg-emerald-400/25 ring-2 ring-inset ring-emerald-500 z-10'
                          : isLast
                            ? 'bg-rose-100/75'
                            : ''
                    }`}
                  >
                    {/* Glowing emerald crosshair ring for on-demand tactical hint */}
                    {isHintCell && (
                      <>
                        <span className="pointer-events-none absolute inset-0 rounded-sm ring-2 ring-emerald-400 anim-cell-ripple" />
                        <span
                          style={{ fontSize: `${Math.max(10, pieceFontPx - 1)}px` }}
                          className="pointer-events-none relative z-10 font-black text-emerald-600 animate-pulse drop-shadow-xs"
                        >
                          ⊕
                        </span>
                      </>
                    )}

                    {/* Subtle star point (hoshi) on empty intersections */}
                    {isHoshi && cell === 0 && !isHintCell && (
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#B98552]/55 pointer-events-none" />
                    )}

                    {/* Ghost hover preview when it's your turn */}
                    {clickable && !isHintCell && (
                      <span
                        style={{ fontSize: `${pieceFontPx}px` }}
                        className="opacity-0 group-hover:opacity-35 transition-opacity pointer-events-none"
                      >
                        {currentPlayer.mark === 1 ? '❤️' : '💙'}
                      </span>
                    )}

                    {/* Placed Heart Piece */}
                    {cell !== 0 && (
                      <span
                        key={isLast ? `caro-stone-${state.moveHistory.length}` : cellKey}
                        style={{ fontSize: `${pieceFontPx}px` }}
                        className={`relative flex items-center justify-center leading-none transition-transform ${
                          isLast ? 'anim-piece-drop' : 'animate-pop-in'
                        } ${
                          cell === 1
                            ? 'drop-shadow-[0_0_6px_rgba(244,63,94,0.55)]'
                            : 'drop-shadow-[0_0_6px_rgba(37,99,235,0.55)]'
                        } ${isWinningCell ? 'scale-110' : ''}`}
                      >
                        {cell === 1 ? '❤️' : '💙'}
                      </span>
                    )}

                    {/* Pulsing golden ripple + highlight ring on last move */}
                    {isLast && !isWinningCell && (
                      <>
                        <span
                          key={`caro-ripple-${state.moveHistory.length}`}
                          className="pointer-events-none absolute inset-0 rounded-md ring-2 ring-amber-400 anim-cell-ripple"
                        />
                        <span className="pointer-events-none absolute inset-0.5 rounded-md ring-2 ring-amber-400/90 animate-pulse" />
                      </>
                    )}

                    {/* Golden sparkle badge on winning 5-in-a-row */}
                    {isWinningCell && (
                      <span className="pointer-events-none absolute -top-0.5 -right-0.5 text-[8px] sm:text-[10px] animate-bounce">
                        ✨
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Game Over Floating Victory/Draw Strip (keeps winning 5 visible!) */}
            {state.phase === 'game_over' && (
              <div
                role="status"
                aria-live="polite"
                className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 max-w-[94%] bg-white/95 border-2 border-amber-300 rounded-2xl px-3 py-1.5 sm:px-4 sm:py-2 shadow-xl flex items-center gap-2 sm:gap-3 animate-pop-in"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-black text-[#2D1B2E] truncate">
                      {winnerPlayer
                        ? `${getAvatarById(winnerPlayer.avatarId).emoji} ${winnerPlayer.name} chiến thắng!`
                        : '🤝 Ván cờ hòa nhau!'}
                    </div>
                    {state.winReason && (
                      <div className="hidden sm:block text-[11px] font-semibold text-slate-500 truncate">
                        {state.winReason}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRematchClick}
                  aria-label="Chơi ván Caro mới"
                  className="arcade-btn-3d px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-[11px] sm:text-xs flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Ván mới
                </button>
              </div>
            )}
          </div>

          {/* Floating Emoji Reactions Overlay */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%`, bottom: '12%' }}
                className="absolute animate-float-reaction flex flex-col items-center"
              >
                <span className="text-3xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-white/90 text-rose-600 shadow-xs mt-0.5">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* Tactical Hint Toast Pill */}
          {tacticalHint && state.phase === 'playing' && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-emerald-600/95 border border-emerald-200 text-white text-[11px] font-black shadow-lg whitespace-nowrap animate-pop-in"
            >
              💡 Gợi ý: Ô hàng {tacticalHint.row + 1}, cột {tacticalHint.col + 1}
            </div>
          )}

          {/* Toast Error */}
          {toastError && (
            <div
              role="status"
              aria-live="polite"
              className="absolute top-2 left-1/2 -translate-x-1/2 z-30 bg-rose-600 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl shadow-lg animate-pop-in"
            >
              {toastError}
            </div>
          )}
        </section>

        {/* Right Panel: Scoreboard, Undo Banner, Quick Actions, Chat & Reactions */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Thao Tác"
          className="w-[196px] min-[740px]:w-[260px] lg:w-[330px] shrink-0 h-full flex flex-col gap-1.5 sm:gap-2 min-h-0 overflow-hidden"
        >
          {/* Compact Scoreboard Cards */}
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            {state.players.map((player, idx) => {
              const isActive = state.phase === 'playing' && state.currentPlayerIndex === idx;
              const isWinner = state.phase === 'game_over' && state.winnerId === player.id;
              const avatar = getAvatarById(player.avatarId);
              const score = state.scores[player.id] ?? 0;
              const isHeartRed = player.mark === 1;

              return (
                <div
                  key={player.id}
                  className={`rounded-2xl p-1.5 sm:p-2.5 border shadow-sm transition-all relative overflow-hidden ${
                    isWinner
                      ? 'bg-gradient-to-br from-amber-50/95 to-rose-50/95 border-amber-400 ring-2 ring-amber-300'
                      : isActive
                        ? isHeartRed
                          ? 'bg-rose-50/95 border-rose-400 ring-2 ring-rose-300/80'
                          : 'bg-sky-50/95 border-sky-400 ring-2 ring-sky-300/80'
                        : 'bg-white/95 border-rose-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-sm sm:text-base leading-none shrink-0">
                        {avatar.emoji}
                      </span>
                      <span className="text-[11px] sm:text-xs font-black text-[#2D1B2E] truncate">
                        {player.name}
                      </span>
                    </div>
                    <span className="text-sm sm:text-base leading-none shrink-0">
                      {isHeartRed ? '❤️' : '💙'}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <span className="text-base sm:text-lg font-black leading-none text-[#2D1B2E]">
                        {score}
                      </span>
                      <span className="text-[9px] sm:text-[10px] font-bold text-slate-400">
                        thắng
                      </span>
                    </div>

                    {isActive && remainingSeconds !== null ? (
                      <span
                        className={`inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-lg ${
                          remainingSeconds <= 5
                            ? 'bg-rose-500 text-white animate-pulse'
                            : 'bg-white/90 text-rose-600 border border-rose-200'
                        }`}
                      >
                        <Timer className="w-2.5 h-2.5" />
                        {remainingSeconds}s
                      </span>
                    ) : isActive ? (
                      <span className="text-[9px] sm:text-[10px] font-extrabold px-1.5 py-0.5 rounded-lg bg-rose-500 text-white">
                        Đang đi
                      </span>
                    ) : isWinner ? (
                      <span className="text-[9px] sm:text-[10px] font-extrabold px-1.5 py-0.5 rounded-lg bg-amber-400 text-amber-950">
                        👑 Win
                      </span>
                    ) : player.isBot ? (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-lg bg-slate-100 text-slate-500">
                        AI
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold text-slate-400">Chờ...</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Incoming / Waiting Couple Undo Banner */}
          {state.pendingUndo && (
            <div className="shrink-0 rounded-2xl bg-gradient-to-r from-amber-50 to-rose-50 border-2 border-amber-300 p-2 shadow-sm animate-pop-in">
              {isIncomingUndoForMe ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] sm:text-xs font-black text-amber-900 leading-tight">
                    🥺 {undoRequester?.name ?? 'Người ấy'} xin đi lại nước vừa rồi!
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void dispatchAction({ type: 'ACCEPT_UNDO', playerId: actingPlayerId })
                      }
                      aria-label="Đồng ý cho đối phương đi lại"
                      className="py-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-black cursor-pointer transition"
                    >
                      💕 Đồng ý
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void dispatchAction({ type: 'REJECT_UNDO', playerId: actingPlayerId })
                      }
                      aria-label="Từ chối yêu cầu đi lại"
                      className="py-1 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 text-[11px] font-black cursor-pointer transition"
                    >
                      😜 Không cho
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-[11px] sm:text-xs font-extrabold text-amber-800 flex items-center gap-1.5">
                  <Undo2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                  Đang chờ {undoTarget?.name ?? 'đối phương'} duyệt xin đi lại...
                </div>
              )}
            </div>
          )}

          {/* Quick Action Buttons */}
          <div className={`grid ${isMyTurn ? 'grid-cols-4' : 'grid-cols-3'} gap-1 sm:gap-1.5 shrink-0`}>
            {isMyTurn && (
              <button
                type="button"
                onClick={handleRequestHint}
                className="py-1.5 sm:py-2 px-1 rounded-xl border border-emerald-400 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] min-[740px]:text-xs font-black flex items-center justify-center gap-0.5 transition cursor-pointer whitespace-nowrap"
                title="Gợi ý nước cờ mạnh nhất (Phím H)"
                aria-label="Gợi ý nước cờ Caro tốt nhất"
              >
                <Lightbulb className="w-3 h-3 shrink-0 text-amber-200" />
                <span className="truncate">Gợi ý</span>
              </button>
            )}
            <button
              type="button"
              disabled={!canRequestUndo}
              onClick={() =>
                void dispatchAction({ type: 'REQUEST_UNDO', playerId: undoRequesterId })
              }
              className={`py-1.5 sm:py-2 px-1 rounded-xl border text-[10px] min-[740px]:text-xs font-black flex items-center justify-center gap-0.5 min-[740px]:gap-1 transition whitespace-nowrap ${
                canRequestUndo
                  ? 'bg-white border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer'
                  : 'bg-slate-50 border-slate-200 text-slate-300 cursor-not-allowed'
              }`}
              title="Xin đối phương cho đi lại nước vừa đánh"
              aria-label="Xin đối phương cho đi lại nước vừa đánh"
            >
              <Undo2 className="w-3 h-3 shrink-0" />
              <span className="min-[740px]:hidden truncate">Đi lại</span>
              <span className="hidden min-[740px]:inline truncate">Xin đi lại</span>
            </button>

            <button
              type="button"
              onClick={handleRematchClick}
              className={`arcade-btn-3d py-1.5 sm:py-2 px-1 rounded-xl text-[10px] min-[740px]:text-xs font-black flex items-center justify-center gap-0.5 min-[740px]:gap-1 transition cursor-pointer whitespace-nowrap ${
                state.phase === 'game_over'
                  ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white'
                  : confirmRematch
                    ? 'bg-amber-500 text-white'
                    : 'bg-white border border-rose-200 text-[#2D1B2E] hover:bg-rose-50'
              }`}
              title="Bắt đầu ván mới (đổi người đi trước, giữ tỉ số)"
              aria-label={confirmRematch ? 'Xác nhận bắt đầu ván mới' : 'Bắt đầu ván mới'}
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span className="min-[740px]:hidden truncate">{confirmRematch ? 'Chắc?' : 'Mới'}</span>
              <span className="hidden min-[740px]:inline truncate">{confirmRematch ? 'Chắc?' : 'Ván mới'}</span>
            </button>

            <button
              type="button"
              disabled={state.phase !== 'playing'}
              onClick={handleSurrenderClick}
              className={`py-1.5 sm:py-2 px-1 rounded-xl border text-[10px] min-[740px]:text-xs font-black flex items-center justify-center gap-0.5 min-[740px]:gap-1 transition whitespace-nowrap ${
                state.phase !== 'playing'
                  ? 'bg-slate-50 border-slate-200 text-slate-300 cursor-not-allowed'
                  : confirmSurrender
                    ? 'bg-rose-600 border-rose-600 text-white cursor-pointer'
                    : 'bg-white border-rose-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 cursor-pointer'
              }`}
              title="Nhận thua ván hiện tại"
              aria-label={confirmSurrender ? 'Xác nhận nhận thua ván này' : 'Nhận thua ván hiện tại'}
            >
              <Flag className="w-3 h-3 shrink-0" />
              <span className="min-[740px]:hidden truncate">{confirmSurrender ? 'Chắc?' : 'Thua'}</span>
              <span className="hidden min-[740px]:inline truncate">{confirmSurrender ? 'Chắc?' : 'Xin thua'}</span>
            </button>
          </div>

          {/* Compact Chat + Emoji Reaction Panel */}
          <div className="flex-1 min-h-0 bg-white/95 border border-rose-200/80 shadow-md rounded-2xl flex flex-col overflow-hidden">
            {/* Emoji Reaction Strip */}
            <div className="px-1.5 sm:px-2.5 py-1 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between gap-0.5 shrink-0 overflow-hidden">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  title={`Thả ${em}`}
                  aria-label={`Thả biểu cảm ${em}`}
                  className="text-xs min-[740px]:text-base hover:scale-125 active:scale-90 transition p-0.5 cursor-pointer leading-none"
                >
                  {em}
                </button>
              ))}
            </div>

            {/* Chat / Logs Tabs */}
            <div role="tablist" aria-label="Chuyển đổi trò chuyện và nhật ký" className="grid grid-cols-2 border-b border-rose-100 text-[10px] sm:text-xs font-extrabold shrink-0">
              <button
                type="button"
                role="tab"
                aria-selected={chatTab === 'chat'}
                aria-label="Mở khung trò chuyện"
                onClick={() => setChatTab('chat')}
                className={`py-1 sm:py-1.5 flex items-center justify-center gap-1 transition cursor-pointer ${
                  chatTab === 'chat'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <MessageCircleHeart className="w-3 h-3" />
                Chat
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chatTab === 'logs'}
                aria-label="Xem nhật ký ván đấu"
                onClick={() => setChatTab('logs')}
                className={`py-1 sm:py-1.5 flex items-center justify-center gap-1 transition cursor-pointer ${
                  chatTab === 'logs'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <History className="w-3 h-3" />
                Nhật ký ({state.logs.length})
              </button>
            </div>

            {chatTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto px-2 py-1.5 space-y-1.5">
                  {snapshot.chat.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-center text-[11px] font-semibold text-slate-400 px-2">
                      Nhắn tin hoặc thả tim trêu nửa kia nào 💝
                    </div>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className={
                          msg.system
                            ? 'text-center text-[10px] font-bold text-rose-400 bg-rose-50/60 py-0.5 px-2 rounded-lg'
                            : `flex flex-col ${
                                msg.senderId === myPlayerId ? 'items-end' : 'items-start'
                              }`
                        }
                      >
                        {msg.system ? (
                          msg.text
                        ) : (
                          <div
                            className={`max-w-[90%] rounded-xl px-2.5 py-1 text-[11px] font-semibold leading-snug ${
                              msg.senderId === myPlayerId
                                ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white rounded-br-xs'
                                : 'bg-[#FFF5EE] text-[#2D1B2E] border border-rose-100 rounded-bl-xs'
                            }`}
                          >
                            <div className="text-[9px] font-extrabold opacity-80">
                              {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                            </div>
                            {msg.text}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleSendChatSubmit}
                  className="p-1.5 border-t border-rose-100 flex gap-1 shrink-0"
                >
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn trêu..."
                    aria-label="Nhập tin nhắn trò chuyện"
                    maxLength={200}
                    className="flex-1 min-w-0 px-2.5 py-1 rounded-xl bg-[#FFF8F3] border border-rose-200 text-[11px] sm:text-xs font-bold focus:outline-none focus:border-rose-400"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition cursor-pointer shrink-0"
                    title="Gửi tin nhắn"
                    aria-label="Gửi tin nhắn"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto px-2 py-1.5 space-y-1">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-[10px] sm:text-[11px] font-semibold text-slate-600 bg-[#FFFDFB] border border-rose-50 px-2 py-1 rounded-xl leading-snug"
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

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/75 flex items-center justify-center p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật chơi Cờ Caro Tim Đôi"
            className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-5 shadow-2xl border-2 border-rose-200 animate-pop-in space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-black text-[#2D1B2E]">
                💝 Luật Chơi Cờ Caro Tim Đôi
              </h2>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng luật chơi Cờ Caro"
                className="p-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ul className="space-y-2 text-xs sm:text-sm font-semibold text-slate-600">
              <li>
                • Bàn cờ <strong>{boardSize}×{boardSize}</strong>: Người 1 cầm <strong>❤️</strong>,
                Người 2 cầm <strong>💙</strong> thay phiên nhau đánh vào các ô trống.
              </li>
              <li>
                • Ai xếp được <strong>5 quân liên tiếp</strong> theo hàng ngang, hàng dọc hoặc đường
                chéo sẽ giành chiến thắng ván đó!
              </li>
              <li>
                • <strong>Chế độ Chặn 2 đầu</strong> ({state.settings.blockTwoEnds ? 'Đang bật' : 'Đang tắt'}
                ): Khi bật, chuỗi đúng 5 quân bị quân đối phương chặn cả 2 đầu sẽ chưa tính thắng.
              </li>
              <li>
                • <strong>🥺 Xin đi lại</strong>: Bấm nhầm có thể năn nỉ nửa kia cho đi lại! Nếu
                chơi với Bot AI, Bot siêu chiều lòng sẽ đồng ý tối đa 3 lần mỗi ván.
              </li>
              <li>
                • <strong>🔄 Ván mới</strong>: Giữ nguyên tỉ số hai đứa và tự động đổi người đi
                trước cho công bằng!
              </li>
            </ul>

            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              aria-label="Đóng hướng dẫn và tiếp tục chơi"
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-sm cursor-pointer"
            >
              Đã hiểu, chiến thôi!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
