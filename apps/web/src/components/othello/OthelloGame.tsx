import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  getNextOthelloBotAction,
  getOthelloFlipsAt,
  type OthelloAction,
  type OthelloState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Box,
  Grid3X3,
  HelpCircle,
  Home,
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
import { Board3DStage, type Board3DPiece } from '../../three';
import { soundManager } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface OthelloGameProps {
  snapshot: RoomSnapshot;
  state: OthelloState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: OthelloAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

export function OthelloGame({
  snapshot,
  state,
  myPlayerId,
  soundEnabled,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: OthelloGameProps) {
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [hoveredCell, setHoveredCell] = useState<{ r: number; c: number } | null>(null);
  const [hintMove, setHintMove] = useState<{
    r: number;
    c: number;
    flipCount: number;
    flipKeys: Set<string>;
    isCorner: boolean;
    label: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  const lastTurnRef = useRef(state.turnCount);
  const lastPhaseRef = useRef(state.phase);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const seenChatCountRef = useRef(snapshot.chat.length);
  const reactionTimersRef = useRef<Set<number>>(new Set());

  const activePlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = state.phase === 'playing' && activePlayer?.id === myPlayerId;
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayerId;
  const isHost = snapshot.hostId === myPlayerId;

  const validMoveSet = useMemo(() => {
    const set = new Set<string>();
    for (const m of state.validMoves) set.add(`${m.r}:${m.c}`);
    return set;
  }, [state.validMoves]);

  const flippedSet = useMemo(() => {
    const set = new Set<string>();
    for (const f of state.lastFlipped) set.add(`${f.r}:${f.c}`);
    return set;
  }, [state.lastFlipped]);

  const hoverFlipCount = useMemo(() => {
    if (!hoveredCell || !isMyTurn || !activePlayer) return 0;
    if (!validMoveSet.has(`${hoveredCell.r}:${hoveredCell.c}`)) return 0;
    return getOthelloFlipsAt(state.board, hoveredCell.r, hoveredCell.c, activePlayer.disc, state.size)
      .length;
  }, [hoveredCell, isMyTurn, activePlayer, validMoveSet, state.board, state.size]);

  const pieces3D = useMemo<Board3DPiece[]>(() => {
    const list: Board3DPiece[] = [];
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        const cell = state.board[r * state.size + c];
        if (cell === 1 || cell === 2) {
          list.push({
            id: `oth_${r}_${c}`,
            row: r,
            col: c,
            kind: 'disc',
            side: cell === 2 ? 'a' : 'b', // 'a' ivory white, 'b' obsidian black
          });
        }
      }
    }
    return list;
  }, [state.board, state.size]);

  const validTargets3D = useMemo(
    () => (isMyTurn ? state.validMoves.map((m) => ({ row: m.r, col: m.c })) : []),
    [isMyTurn, state.validMoves]
  );

  useEffect(() => {
    if (state.turnCount !== lastTurnRef.current) {
      lastTurnRef.current = state.turnCount;
      soundManager.playCard();
    }
  }, [state.turnCount]);

  useEffect(() => {
    if (state.phase === 'game_over' && lastPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      if (state.winnerId === myPlayerId) {
        void confetti({ particleCount: 70, spread: 80, origin: { y: 0.55 } });
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayerId]);

  useEffect(() => {
    return () => {
      reactionTimersRef.current.forEach((id) => window.clearTimeout(id));
      reactionTimersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const incoming: ReactionEvent[] = snapshot.recentReactions.filter(
      (r) => !seenReactionIdsRef.current.has(r.id)
    );
    if (incoming.length === 0) return;
    soundManager.playReaction();
    incoming.forEach((r) => {
      seenReactionIdsRef.current.add(r.id);
      setFloatingReactions((prev) => [
        ...prev.slice(-5),
        { id: r.id, emoji: r.emoji, playerName: r.senderName, leftPct: 20 + Math.random() * 60 },
      ]);
      const tid = window.setTimeout(() => {
        reactionTimersRef.current.delete(tid);
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2200);
      reactionTimersRef.current.add(tid);
    });
  }, [snapshot.recentReactions]);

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
    setHintMove(null);
  }, [state.turnCount, state.phase, isMyTurn]);

  useEffect(() => {
    if (!hintMove) return;
    const t = window.setTimeout(() => setHintMove(null), 3500);
    return () => window.clearTimeout(t);
  }, [hintMove]);

  useEffect(() => {
    if (!toastError) return;
    const t = window.setTimeout(() => setToastError(null), 2400);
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

  const handleRequestHint = () => {
    if (!isMyTurn || isGameOver || busy || !activePlayer) return;
    const botState: OthelloState = {
      ...state,
      players: state.players.map((p, idx) =>
        idx === state.currentPlayerIndex ? { ...p, isBot: true } : p
      ),
    };
    const rec = getNextOthelloBotAction(botState);
    if (!rec || rec.type !== 'place_disc') {
      setToastError('Không có nước đi hợp lệ để gợi ý.');
      soundManager.playAlert();
      return;
    }
    const flips = getOthelloFlipsAt(state.board, rec.r, rec.c, activePlayer.disc, state.size);
    const flipKeys = new Set(flips.map((f) => `${f.r}:${f.c}`));
    const isCorner =
      (rec.r === 0 || rec.r === state.size - 1) && (rec.c === 0 || rec.c === state.size - 1);
    setHintMove({
      r: rec.r,
      c: rec.c,
      flipCount: flips.length,
      flipKeys,
      isCorner,
      label: isCorner
        ? `💡 Gợi ý: Góc (${rec.r + 1},${rec.c + 1}) — lật +${flips.length} quân!`
        : `💡 Gợi ý: Ô (${rec.r + 1},${rec.c + 1}) — lật +${flips.length} quân!`,
    });
    soundManager.playCard();
  };

  const handlePlace = async (r: number, c: number) => {
    if (!isMyTurn || busy) return;
    if (!validMoveSet.has(`${r}:${c}`)) {
      setToastError('Chọn ô có chấm sáng để lật quân đối thủ!');
      soundManager.playAlert();
      return;
    }
    setHintMove(null);
    setBusy(true);
    try {
      const res = await onAction({ type: 'place_disc', playerId: myPlayerId, r, c });
      if (!res.ok) {
        setToastError(res.error ?? 'Nước đi không hợp lệ.');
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
      await onAction({ type: 'next_round', playerId: myPlayerId });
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

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const totalDiscs = Math.max(1, state.discCounts[0] + state.discCounts[1]);
  const blackPct = Math.round((state.discCounts[0] / totalDiscs) * 100);

  // Keyboard accessibility: Esc closes modals/hint; H triggers on-demand tactical hint
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRules) {
          setShowRules(false);
          return;
        }
        if (showChat) {
          setShowChat(false);
          return;
        }
        if (hintMove) {
          setHintMove(null);
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.key === 'h' || e.key === 'H') && isMyTurn && !isGameOver && !busy) {
        e.preventDefault();
        handleRequestHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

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
            aria-label="Về trang chính"
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              title="Về sảnh chờ"
              aria-label="Về sảnh chờ"
              className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sảnh</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-200 truncate">
            <span>⚫</span>
            <span className="hidden min-[480px]:inline md:hidden">Othello</span>
            <span className="hidden md:inline">Cờ Lật Othello</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold truncate">
          <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15">
            Ván {state.roundNumber}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border truncate ${
              isMyTurn
                ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                : 'bg-white/10 border-white/15 text-white/85'
            }`}
          >
            {isGameOver
              ? '🏁 Kết thúc'
              : isMyTurn
                ? `⚡ Lượt bạn (${state.validMoves.length} ô)`
                : `⏳ Lượt ${activePlayer?.name ?? '...'}`}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === '2d' ? '3d' : '2d'))}
            title="Chuyển góc nhìn 3D / 2D"
            aria-label={viewMode === '3d' ? 'Chuyển sang bàn cờ 2D' : 'Chuyển sang bàn cờ 3D'}
            className="h-7 px-2 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/45 inline-flex items-center gap-1 text-[11px] font-black cursor-pointer"
          >
            {viewMode === '3d' ? <Grid3X3 className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
            <span>{viewMode === '3d' ? '2D' : '3D'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật Cờ Lật Othello"
            aria-label="Luật Cờ Lật Othello"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            title="Chat & Cảm xúc"
            aria-label="Chat & Cảm xúc"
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
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toàn màn hình"
            aria-label="Toàn màn hình"
            className="hidden md:flex h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 items-center justify-center cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      <style>{`
        @keyframes othelloFlipAnim {
          0% { transform: perspective(360px) rotateY(180deg) scale(1.12); }
          52% { transform: perspective(360px) rotateY(90deg) scale(1.22); }
          100% { transform: perspective(360px) rotateY(0deg) scale(1); }
        }
        .othello-disc-flip {
          animation: othelloFlipAnim 0.52s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <div className="relative flex-1 min-h-0 flex items-center justify-center gap-2 sm:gap-3 p-1.5 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* Main Square Board Stage */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full min-h-0 flex items-center justify-center"
        >
          {viewMode === '3d' ? (
            <div className="w-full h-full max-w-[min(100%,calc(100dvh-54px))] max-h-full">
              <Board3DStage
                rows={state.size}
                cols={state.size}
                lightColor="#15803D"
                darkColor="#14532D"
                pieces={pieces3D}
                selectedCell={hintMove ? { row: hintMove.r, col: hintMove.c } : null}
                validTargets={validTargets3D}
                lastMove={
                  hintMove
                    ? {
                        from: { row: hintMove.r, col: hintMove.c },
                        to: { row: hintMove.r, col: hintMove.c },
                      }
                    : state.lastMove
                      ? {
                          from: { row: state.lastMove.r, col: state.lastMove.c },
                          to: { row: state.lastMove.r, col: state.lastMove.c },
                        }
                      : null
                }
                onCellClick={(r, c) => void handlePlace(r, c)}
              />
            </div>
          ) : (
            <div
              className="relative aspect-square rounded-2xl p-1.5 [@media(min-height:520px)]:p-2.5 bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#022C22] border-2 border-amber-400/50 shadow-[0_14px_38px_rgba(0,0,0,0.55)]"
              style={{
                width: 'min(100%, calc(100dvh - 54px))',
                maxHeight: '100%',
              }}
            >
              <div className="grid grid-cols-8 grid-rows-8 w-full h-full gap-[2px] rounded-xl overflow-hidden bg-emerald-950/80 p-[2px]">
                {state.board.map((cell, idx) => {
                  const r = Math.floor(idx / state.size);
                  const c = idx % state.size;
                  const key = `${r}:${c}`;
                  const isValid = isMyTurn && validMoveSet.has(key);
                  const isFlipped = flippedSet.has(key);
                  const isLastPlaced = state.lastMove?.r === r && state.lastMove?.c === c;
                  const isHintCell = hintMove?.r === r && hintMove?.c === c;
                  const isHintFlipPreview = Boolean(hintMove?.flipKeys.has(key));

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => void handlePlace(r, c)}
                      onMouseEnter={() => setHoveredCell({ r, c })}
                      onMouseLeave={() => setHoveredCell(null)}
                      aria-label={`Ô ${r + 1}-${c + 1}${cell === 1 ? ' (Đen)' : cell === 2 ? ' (Trắng)' : isValid ? ' (Hợp lệ)' : ''}`}
                      className={`relative flex items-center justify-center rounded-[4px] transition focus-visible:outline-2 focus-visible:outline-amber-300 focus-visible:z-20 ${
                        isHintCell
                          ? 'bg-emerald-500/60 ring-2 ring-inset ring-emerald-200 cursor-pointer'
                          : isValid
                            ? 'bg-[#15803D] hover:bg-[#16A34A] cursor-pointer'
                            : (r + c) % 2 === 0
                              ? 'bg-[#0F766E]/80 cursor-default'
                              : 'bg-[#0D9488]/55 cursor-default'
                      } ${isLastPlaced && !isHintCell ? 'ring-2 ring-inset ring-amber-300/95 anim-cell-ripple' : ''}`}
                    >
                      {/* Valid move glowing ring / Hint optimal badge */}
                      {isHintCell && cell === 0 ? (
                        <span className="w-[74%] h-[74%] rounded-full border-2 border-emerald-200 bg-emerald-400/45 shadow-[0_0_14px_rgba(52,211,153,0.95)] flex items-center justify-center text-[10px] font-black text-white animate-pulse">
                          +{hintMove.flipCount}
                        </span>
                      ) : isValid && cell === 0 ? (
                        <span className="w-[42%] h-[42%] rounded-full border-2 border-amber-300/90 bg-amber-300/20 shadow-[0_0_10px_rgba(251,191,36,0.6)] animate-pulse" />
                      ) : null}

                      {/* Othello Disc */}
                      {cell !== 0 && (
                        <span
                          key={
                            isLastPlaced
                              ? `placed-${state.turnCount}-${key}`
                              : isFlipped
                                ? `flip-${state.turnCount}-${key}`
                                : `disc-${key}`
                          }
                          className={`w-[82%] h-[82%] rounded-full transition-transform ${
                            isLastPlaced
                              ? 'anim-piece-drop'
                              : isFlipped
                                ? 'othello-disc-flip'
                                : ''
                          } ${
                            isHintFlipPreview
                              ? 'ring-2 ring-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.9)]'
                              : ''
                          } ${
                            cell === 1
                              ? 'bg-[radial-gradient(circle_at_30%_28%,#475569_0%,#0F172A_55%,#020617_100%)] border border-slate-500/60 shadow-[0_3px_8px_rgba(0,0,0,0.65)]'
                              : 'bg-[radial-gradient(circle_at_30%_28%,#FFFFFF_0%,#F8FAFC_55%,#CBD5E1_100%)] border border-amber-200/80 shadow-[0_3px_8px_rgba(0,0,0,0.45)]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {toastError && (
            <div className="absolute bottom-2 z-30 px-3 py-1 rounded-full bg-rose-600/95 text-white text-xs font-extrabold shadow-lg">
              ⚠️ {toastError}
            </div>
          )}

          {hintMove && !toastError && (
            <div className="pointer-events-none absolute bottom-2 z-30 px-3 py-1 rounded-full bg-emerald-950/95 border border-emerald-400/75 text-emerald-100 text-[11px] font-extrabold shadow-lg">
              {hintMove.label}
            </div>
          )}

          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%` }}
              className="pointer-events-none absolute bottom-6 z-30 flex flex-col items-center animate-bounce"
            >
              <span className="text-2xl">{r.emoji}</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950/75 text-[9px] font-bold">
                {r.playerName}
              </span>
            </div>
          ))}
        </div>

        {/* Right Tactical Sidebar */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Chat"
          className="w-[176px] min-[740px]:w-[224px] [@media(min-height:520px)]:w-72 h-full min-h-0 shrink-0 flex flex-col justify-between gap-1.5 [@media(min-height:520px)]:gap-2.5 rounded-2xl bg-slate-900/95 border border-white/15 shadow-lg p-2 [@media(min-height:520px)]:p-3 overflow-hidden"
        >
          {/* Disc Tug-of-War Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-black">
              <span className="inline-flex items-center gap-1 text-slate-200">
                <span className="w-3 h-3 rounded-full bg-slate-900 border border-slate-400 inline-block" />
                {state.discCounts[0]}
              </span>
              <span className="text-[10px] text-emerald-200/80 uppercase tracking-wider">
                Tỷ số quân
              </span>
              <span className="inline-flex items-center gap-1 text-white">
                {state.discCounts[1]}
                <span className="w-3 h-3 rounded-full bg-white border border-amber-200 inline-block" />
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden bg-white/90 border border-white/25 flex">
              <div
                style={{ width: `${blackPct}%` }}
                className="h-full bg-slate-900 transition-all duration-300"
              />
            </div>
          </div>

          {/* Player Cards */}
          <div className="space-y-1.5">
            {state.players.map((pl, idx) => {
              const avatar = getAvatarById(pl.avatarId);
              const active = state.phase === 'playing' && state.currentPlayerIndex === idx;
              return (
                <div
                  key={pl.id}
                  className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl border transition ${
                    active
                      ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base leading-none">{avatar.emoji}</span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold truncate">
                        {pl.name} {pl.id === myPlayerId ? '(Bạn)' : ''}
                      </div>
                      <div className="text-[10px] text-emerald-200/80 font-bold">
                        {pl.disc === 1 ? '⚫ Quân Đen' : '⚪ Quân Trắng'} · ★ {state.scores[pl.id] ?? 0}
                      </div>
                    </div>
                  </div>
                  <span className="text-sm font-black text-amber-200 shrink-0">
                    {state.discCounts[idx]}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Status & Flip Preview */}
          <div className="rounded-xl bg-black/30 border border-white/10 p-2 text-[11px] leading-snug">
            {state.passedLastTurn && state.phase === 'playing' && (
              <div className="text-amber-300 font-black mb-1">
                ⏭️ Đối thủ hết nước — tự động bỏ lượt!
              </div>
            )}
            {hoverFlipCount > 0 ? (
              <div className="text-emerald-300 font-extrabold">
                ✨ Đặt ô này sẽ lật {hoverFlipCount} quân!
              </div>
            ) : (
              <div className="text-white/80 line-clamp-2">{state.lastEvent}</div>
            )}
          </div>

          {/* On-Demand Hint + Quick Reactions + Reset */}
          <div className="space-y-1.5">
            {isMyTurn && !isGameOver && (
              <button
                type="button"
                onClick={handleRequestHint}
                disabled={busy}
                aria-label="Gợi ý nước cờ Othello tốt nhất"
                className="w-full h-7 px-2.5 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/60 text-emerald-100 inline-flex items-center justify-center gap-1 text-[11px] font-black transition active:scale-95 disabled:opacity-45 cursor-pointer"
              >
                <span>💡 Gợi ý</span>
              </button>
            )}
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1">
                {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => void onSendReaction(emoji)}
                    aria-label={`Thả biểu cảm ${emoji}`}
                    className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-xs cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleResetGame()}
                disabled={busy}
                title="Chơi lại ván mới"
                aria-label="Chơi lại ván Othello mới"
                className="h-7 px-1.5 min-[740px]:px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span className="min-[740px]:hidden">Mới</span>
                <span className="hidden min-[740px]:inline">Chơi lại</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Centered Game Over Modal */}
      {isGameOver && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/78 p-3 pb-16">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kết quả trận Cờ Lật Othello"
            className="w-full max-w-sm rounded-2xl bg-slate-950/95 border border-amber-300/45 p-4 text-center shadow-2xl"
          >
            <Trophy className="w-8 h-8 text-amber-300 mx-auto mb-1.5" />
            <h2 className="text-base font-black text-amber-200 mb-1">
              {state.isDraw
                ? '🤝 Trận Cờ Lật Hòa!'
                : `🏆 ${state.players.find((p) => p.id === state.winnerId)?.name ?? 'Chiến thắng'} thắng!`}
            </h2>
            <p className="text-xs text-emerald-200 font-bold mb-3">
              ⚫ {state.discCounts[0]} — ⚪ {state.discCounts[1]}
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {isHost && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  aria-label="Về sảnh chờ"
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sảnh</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleResetGame()}
                aria-label="Đặt lại tỷ số trận Othello"
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold cursor-pointer"
              >
                Đặt lại tỷ số
              </button>
              <button
                type="button"
                onClick={() => void handleNextRound()}
                aria-label="Chơi ván Othello tiếp theo"
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-black shadow-lg cursor-pointer arcade-btn-3d"
              >
                Ván tiếp theo!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3"
          onClick={() => setShowRules(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật Cờ Lật Othello"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-emerald-400/30 p-4 text-white"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black text-emerald-200">⚫ Luật Cờ Lật Othello</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật Cờ Lật Othello"
                className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-200 list-disc pl-4 leading-relaxed">
              <li>Đặt quân vào ô có chấm sáng sao cho kẹp chặt ít nhất 1 quân đối thủ theo 8 hướng (ngang, dọc, chéo).</li>
              <li>Tất cả quân đối thủ bị kẹp sẽ tự động lật sang màu của bạn!</li>
              <li>Chiếm <strong>4 góc bàn cờ</strong> cực kỳ lợi thế vì quân ở góc không bao giờ bị lật.</li>
              <li>Nếu không có nước đi hợp lệ, lượt sẽ tự động nhường lại đối thủ. Hết nước cho cả 2 bên, ai nhiều quân hơn sẽ thắng!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Slide-over Chat Drawer */}
      {showChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Khung trò chuyện Cờ Lật Othello"
          className="fixed inset-y-0 right-0 z-40 w-72 max-w-[84vw] bg-slate-950/96 border-l border-white/15 flex flex-col p-3 shadow-2xl"
        >
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-black text-emerald-200">💬 Trò chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng khung trò chuyện"
              className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 py-2">
            {snapshot.chat.map((msg) => (
              <div
                key={msg.id}
                className={`px-2.5 py-1.5 rounded-xl text-xs ${
                  msg.senderId === myPlayerId ? 'bg-emerald-500/25 ml-4' : 'bg-white/10 mr-4'
                }`}
              >
                <div className="text-[10px] font-bold text-emerald-200">{msg.senderName}</div>
                <div className="break-words">{msg.text}</div>
              </div>
            ))}
          </div>
          <form onSubmit={(e) => void handleSendChatSubmit(e)} className="flex gap-1.5 pt-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin..."
              aria-label="Nhập tin nhắn trò chuyện"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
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
