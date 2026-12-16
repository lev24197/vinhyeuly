import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  getCheckersOwner,
  getNextCheckersBotAction,
  isCheckersDarkSquare,
  isCheckersKing,
  type CheckersAction,
  type CheckersCoord,
  type CheckersState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Box,
  Crown,
  Grid3X3,
  HelpCircle,
  Home,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { Board3DStage, type Board3DPiece } from '../../three';
import { soundManager } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface CheckersGameProps {
  snapshot: RoomSnapshot;
  state: CheckersState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: CheckersAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

export function CheckersGame({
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
}: CheckersGameProps) {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [selected, setSelected] = useState<CheckersCoord | null>(null);
  const [hintMove, setHintMove] = useState<{
    fromR: number;
    fromC: number;
    toR: number;
    toC: number;
    isCapture: boolean;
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

  // Auto-select locked piece during chained multi-jump
  useEffect(() => {
    if (isMyTurn && state.mustContinueFrom) {
      setSelected(state.mustContinueFrom);
    } else if (!isMyTurn) {
      setSelected(null);
    }
  }, [isMyTurn, state.mustContinueFrom, state.turnCount]);

  // All source coordinates that have valid moves (or mandatory captures)
  const movableSources = useMemo(() => {
    const set = new Set<string>();
    if (!isMyTurn) return set;
    for (const m of state.validMoves) {
      set.add(`${m.fromR}:${m.fromC}`);
    }
    return set;
  }, [isMyTurn, state.validMoves]);

  // Valid destinations for currently selected piece
  const activeTargets = useMemo(() => {
    if (!isMyTurn || !selected) return [];
    return state.validMoves.filter(
      (m) => m.fromR === selected.r && m.fromC === selected.c
    );
  }, [isMyTurn, selected, state.validMoves]);

  const activeTargetSet = useMemo(() => {
    const set = new Set<string>();
    for (const m of activeTargets) set.add(`${m.toR}:${m.toC}`);
    return set;
  }, [activeTargets]);

  const pieces3D = useMemo<Board3DPiece[]>(() => {
    const list: Board3DPiece[] = [];
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        const cell = state.board[r * state.size + c];
        const owner = getCheckersOwner(cell);
        if (owner === null) continue;
        const king = isCheckersKing(cell);
        list.push({
          id: `chk_${owner}_${king ? 'k' : 'm'}_${r}_${c}`,
          row: r,
          col: c,
          kind: king ? 'king_disc' : 'disc',
          side: owner === 0 ? 'a' : 'b',
          label: king ? '👑' : undefined,
        });
      }
    }
    return list;
  }, [state.board, state.size]);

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
    if (!isMyTurn || isGameOver || busy) return;
    const botState: CheckersState = {
      ...state,
      players: state.players.map((p, idx) =>
        idx === state.currentPlayerIndex ? { ...p, isBot: true } : p
      ),
    };
    const rec = getNextCheckersBotAction(botState);
    if (!rec || rec.type !== 'move_piece') {
      setToastError('Không tìm thấy nước đi gợi ý.');
      soundManager.playAlert();
      return;
    }
    const matchingMove = state.validMoves.find(
      (m) =>
        m.fromR === rec.fromR &&
        m.fromC === rec.fromC &&
        m.toR === rec.toR &&
        m.toC === rec.toC
    );
    const isCapture =
      Boolean(matchingMove?.captured) || Math.abs(rec.toR - rec.fromR) >= 2;
    setSelected({ r: rec.fromR, c: rec.fromC });
    setHintMove({
      fromR: rec.fromR,
      fromC: rec.fromC,
      toR: rec.toR,
      toC: rec.toC,
      isCapture,
      label: isCapture
        ? `💡 Gợi ý: Ăn quân (${rec.fromR + 1},${rec.fromC + 1}) → (${rec.toR + 1},${rec.toC + 1})`
        : `💡 Gợi ý: Đi (${rec.fromR + 1},${rec.fromC + 1}) → (${rec.toR + 1},${rec.toC + 1})`,
    });
    soundManager.playCard();
  };

  const handleCellClick = async (r: number, c: number) => {
    if (!isMyTurn || busy) return;

    // If clicking a valid destination for the selected piece -> execute move!
    if (selected && activeTargetSet.has(`${r}:${c}`)) {
      setHintMove(null);
      setBusy(true);
      try {
        const res = await onAction({
          type: 'move_piece',
          playerId: myPlayerId,
          fromR: selected.r,
          fromC: selected.c,
          toR: r,
          toC: c,
        });
        if (!res.ok) {
          setToastError(res.error ?? 'Nước đi không hợp lệ.');
          soundManager.playAlert();
        } else {
          setSelected(null);
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    // If clicking a movable own piece -> select it
    if (movableSources.has(`${r}:${c}`)) {
      if (
        state.mustContinueFrom &&
        (state.mustContinueFrom.r !== r || state.mustContinueFrom.c !== c)
      ) {
        setToastError('Phải tiếp tục ăn liên hoàn bằng quân đang nhảy!');
        soundManager.playAlert();
        return;
      }
      setSelected({ r, c });
      return;
    }

    // Clicking an own piece that cannot move because capture is mandatory
    const cell = state.board[r * state.size + c];
    if (activePlayer && getCheckersOwner(cell) === activePlayer.side) {
      setToastError(
        state.mustCapture
          ? 'Bắt buộc phải ăn quân đối thủ bằng quân đang phát sáng!'
          : 'Quân này không có nước đi hợp lệ.'
      );
      soundManager.playAlert();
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

  // Keyboard accessibility: Esc clears selection/modals/hint; H triggers on-demand tactical hint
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
        if (selected) {
          setSelected(null);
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
      preset="wood_royal"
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
          <span className="inline-flex items-center gap-1 text-xs font-black text-amber-200 truncate">
            <span>👑</span>
            <span className="hidden min-[480px]:inline md:hidden">Cờ Đam</span>
            <span className="hidden md:inline">Cờ Đam Quốc Tế</span>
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
                ? state.mustCapture
                  ? 'bg-rose-500/35 border-rose-300 text-rose-100 animate-pulse'
                  : 'bg-amber-400/25 border-amber-300 text-amber-100'
                : 'bg-white/10 border-white/15 text-white/85'
            }`}
          >
            {isGameOver
              ? '🏁 Kết thúc'
              : isMyTurn
                ? state.mustContinueFrom
                  ? '⚡ Nhảy ăn liên hoàn!'
                  : state.mustCapture
                    ? '⚔️ Bắt buộc ăn quân!'
                    : '⚡ Lượt của bạn'
                : `⏳ Lượt ${activePlayer?.name ?? '...'}`}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === '3d' ? '2d' : '3d'))}
            title="Chuyển góc nhìn 3D / 2D"
            aria-label={viewMode === '3d' ? 'Chuyển sang bàn cờ 2D' : 'Chuyển sang bàn cờ 3D'}
            className="h-7 px-2 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 border border-amber-300/50 inline-flex items-center gap-1 text-[11px] font-black cursor-pointer"
          >
            {viewMode === '3d' ? <Grid3X3 className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
            <span>{viewMode === '3d' ? '2D' : '3D'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật Cờ Đam Quốc Tế"
            aria-label="Luật Cờ Đam Quốc Tế"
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
      <div className="relative flex-1 min-h-0 flex items-center justify-center gap-2 sm:gap-3 p-1.5 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* Main 8x8 Walnut & Cream Stage */}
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
                lightColor="#F3E5AB"
                darkColor="#6B3A1E"
                sideAColor="#DC2626"
                sideBColor="#FFF5D6"
                pieces={pieces3D}
                selectedCell={selected ? { row: selected.r, col: selected.c } : null}
                validTargets={activeTargets.map((m) => ({ row: m.toR, col: m.toC }))}
                lastMove={
                  hintMove
                    ? {
                        from: { row: hintMove.fromR, col: hintMove.fromC },
                        to: { row: hintMove.toR, col: hintMove.toC },
                      }
                    : state.lastMove
                      ? {
                          from: { row: state.lastMove.fromR, col: state.lastMove.fromC },
                          to: { row: state.lastMove.toR, col: state.lastMove.toC },
                        }
                      : null
                }
                onCellClick={(r, c) => void handleCellClick(r, c)}
              />
            </div>
          ) : (
            <div
              className="relative aspect-square rounded-2xl p-1.5 [@media(min-height:520px)]:p-2.5 bg-gradient-to-br from-[#5C3118] via-[#43200D] to-[#2B1206] border-2 border-amber-400/55 shadow-[0_14px_38px_rgba(0,0,0,0.6)]"
              style={{
                width: 'min(100%, calc(100dvh - 54px))',
                maxHeight: '100%',
              }}
            >
              <div className="grid grid-cols-8 grid-rows-8 w-full h-full rounded-lg overflow-hidden border border-amber-900/80">
                {state.board.map((cell, idx) => {
                  const r = Math.floor(idx / state.size);
                  const c = idx % state.size;
                  const key = `${r}:${c}`;
                  const dark = isCheckersDarkSquare(r, c);
                  const owner = getCheckersOwner(cell);
                  const king = isCheckersKing(cell);
                  const isSelected = selected?.r === r && selected?.c === c;
                  const isTarget = activeTargetSet.has(key);
                  const isMovable = movableSources.has(key);
                  const isLastFrom =
                    state.lastMove?.fromR === r && state.lastMove?.fromC === c;
                  const isLastTo =
                    state.lastMove?.toR === r && state.lastMove?.toC === c;
                  const isHintFrom =
                    hintMove?.fromR === r && hintMove?.fromC === c;
                  const isHintTo =
                    hintMove?.toR === r && hintMove?.toC === c;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => void handleCellClick(r, c)}
                      aria-label={`Ô ${r + 1}-${c + 1}${owner === 0 ? (king ? ' (Vua Đỏ)' : ' (Quân Đỏ)') : owner === 1 ? (king ? ' (Vua Kem)' : ' (Quân Kem)') : isTarget ? ' (Điểm đến)' : ''}`}
                      className={`relative flex items-center justify-center transition focus-visible:outline-2 focus-visible:outline-amber-300 focus-visible:z-20 ${
                        dark ? 'bg-[#6B3A1E]' : 'bg-[#F3E5AB]'
                      } ${isTarget || isMovable ? 'cursor-pointer' : 'cursor-default'} ${
                        isHintTo
                          ? 'ring-2 ring-inset ring-emerald-300 bg-emerald-600/45'
                          : isHintFrom
                            ? 'ring-2 ring-inset ring-emerald-300 bg-emerald-700/45'
                            : isSelected
                              ? 'ring-2 ring-inset ring-amber-300 bg-[#8C4A22]'
                              : isLastTo
                                ? 'ring-2 ring-inset ring-amber-300/90 anim-cell-ripple'
                                : isLastFrom
                                  ? 'anim-origin-marker'
                                  : ''
                      }`}
                    >
                      {/* Target destination ring */}
                      {isTarget && (
                        <span
                          className={`rounded-full border-2 flex items-center justify-center animate-pulse ${
                            isHintTo
                              ? 'w-[66%] h-[66%] border-emerald-200 bg-emerald-400/50 shadow-[0_0_14px_rgba(52,211,153,0.95)] text-[10px]'
                              : 'w-[46%] h-[46%] border-emerald-300 bg-emerald-400/35 shadow-[0_0_12px_rgba(52,211,153,0.75)]'
                          }`}
                        >
                          {isHintTo ? '💡' : null}
                        </span>
                      )}

                      {/* Checker Piece */}
                      {owner !== null && (
                        <span
                          key={isLastTo ? `land-${state.turnCount}-${key}` : `piece-${key}`}
                          className={`relative w-[80%] h-[80%] rounded-full flex items-center justify-center transition-transform ${
                            isLastTo ? 'anim-piece-drop' : ''
                          } ${
                            isSelected ? 'scale-110 -translate-y-0.5' : ''
                          } ${
                            isMovable && state.mustCapture
                              ? 'ring-2 ring-rose-400 shadow-[0_0_12px_rgba(251,113,133,0.85)]'
                              : isMovable
                                ? 'ring-1 ring-amber-300/80'
                                : ''
                          } ${
                            owner === 0
                              ? 'bg-[radial-gradient(circle_at_30%_28%,#FCA5A5_0%,#DC2626_48%,#7F1D1D_100%)] border-2 border-amber-200/85 shadow-[0_4px_8px_rgba(0,0,0,0.55)]'
                              : 'bg-[radial-gradient(circle_at_30%_28%,#FFFFFF_0%,#E2E8F0_55%,#94A3B8_100%)] border-2 border-slate-700/75 shadow-[0_4px_8px_rgba(0,0,0,0.5)]'
                          }`}
                        >
                          <span className="w-[68%] h-[68%] rounded-full border border-white/30 flex items-center justify-center">
                            {king && (
                              <Crown
                                className={`w-[72%] h-[72%] drop-shadow ${
                                  owner === 0 ? 'text-amber-300 fill-amber-300' : 'text-amber-500 fill-amber-400'
                                }`}
                              />
                            )}
                          </span>
                        </span>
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

        {/* Right HUD Sidebar */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Chat"
          className="w-[176px] min-[740px]:w-[224px] [@media(min-height:520px)]:w-72 h-full min-h-0 shrink-0 flex flex-col justify-between gap-1.5 [@media(min-height:520px)]:gap-2.5 rounded-2xl bg-slate-900/95 border border-white/15 shadow-lg p-2 [@media(min-height:520px)]:p-3 overflow-hidden"
        >
          {/* Mandatory Capture / Multi-Jump Alert */}
          {state.phase === 'playing' && (state.mustContinueFrom || state.mustCapture) && (
            <div className="px-2.5 py-1.5 rounded-xl bg-rose-500/25 border border-rose-300/60 text-rose-100 text-[11px] font-black flex items-center gap-1.5">
              <Swords className="w-4 h-4 shrink-0 text-amber-300" />
              <span>
                {state.mustContinueFrom
                  ? 'NHẢY LIÊN HOÀN! Chọn ô ăn tiếp!'
                  : 'BẮT BUỘC ĂN QUÂN đối thủ!'}
              </span>
            </div>
          )}

          {/* Players & Piece/King/Capture Balance Counters */}
          <div className="space-y-1.5">
            {state.players.map((pl, idx) => {
              const avatar = getAvatarById(pl.avatarId);
              const active = state.phase === 'playing' && state.currentPlayerIndex === idx;
              const oppIdx = idx === 0 ? 1 : 0;
              const remaining = state.pieceCounts[idx] ?? 0;
              const oppRemaining = state.pieceCounts[oppIdx] ?? 0;
              const captured = Math.max(0, 12 - oppRemaining);
              const materialDiff = remaining - oppRemaining;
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
                      <div className="text-[10px] text-amber-200/85 font-bold flex items-center gap-1">
                        <span>{pl.side === 0 ? '🔴 Đỏ' : '⚪ Kem'}</span>
                        <span>·</span>
                        <span>★ {state.scores[pl.id] ?? 0}</span>
                        {materialDiff > 0 && (
                          <span className="px-1 rounded bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[9px] font-black">
                            +{materialDiff}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 leading-tight">
                    <div className="text-xs font-black text-white tabular-nums">
                      {remaining}/12
                    </div>
                    <div className="text-[10px] font-bold text-amber-300 tabular-nums">
                      ⚔️{captured} · 👑{state.kingCounts[idx]}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Event & Quiet Move Progress */}
          <div className="rounded-xl bg-black/30 border border-white/10 p-2 space-y-1 text-[11px]">
            <div className="flex items-center justify-between text-[10px] font-bold text-amber-200/80">
              <span>Nước không ăn quân</span>
              <span>
                {state.quietMoves}/{state.settings.maxQuietMoves}
              </span>
            </div>
            <div className="text-white/85 leading-snug line-clamp-2">{state.lastEvent}</div>
          </div>

          {/* On-Demand Tactical Hint + Bottom Controls */}
          <div className="space-y-1.5">
            {isMyTurn && !isGameOver && (
              <button
                type="button"
                onClick={handleRequestHint}
                disabled={busy}
                aria-label="Gợi ý nước cờ Đam tốt nhất"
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
                aria-label="Chơi lại ván Cờ Đam mới"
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
            aria-label="Kết quả trận Cờ Đam Quốc Tế"
            className="w-full max-w-sm rounded-2xl bg-slate-950/95 border border-amber-300/45 p-4 text-center shadow-2xl"
          >
            <Trophy className="w-8 h-8 text-amber-300 mx-auto mb-1.5" />
            <h2 className="text-base font-black text-amber-200 mb-1">
              {state.isDraw
                ? '🤝 Ván Cờ Đam Hòa!'
                : `👑 ${state.players.find((p) => p.id === state.winnerId)?.name ?? 'Người thắng'} chiến thắng!`}
            </h2>
            <p className="text-xs text-slate-200 mb-3">{state.lastEvent}</p>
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
                aria-label="Đặt lại tỷ số Cờ Đam"
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold cursor-pointer"
              >
                Đặt lại tỷ số
              </button>
              <button
                type="button"
                onClick={() => void handleNextRound()}
                aria-label="Chơi ván Cờ Đam tiếp theo"
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black shadow-lg cursor-pointer arcade-btn-3d"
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
            aria-label="Luật Cờ Đam Quốc Tế"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-amber-400/35 p-4 text-white"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black text-amber-200">👑 Luật Cờ Đam Quốc Tế</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật Cờ Đam Quốc Tế"
                className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-200 list-disc pl-4 leading-relaxed">
              <li>Quân thường đi chéo 1 ô về phía trước trên các ô tối màu.</li>
              <li><strong>Bắt buộc ăn quân:</strong> Nếu có thể nhảy qua quân đối thủ vào ô trống phía sau, bạn phải thực hiện cú ăn quân!</li>
              <li><strong>Nhảy liên hoàn (Multi-jump):</strong> Sau khi ăn quân, nếu quân đó có thể ăn tiếp, bạn bắt buộc nhảy liên hoàn trong cùng 1 lượt.</li>
              <li><strong>Phong Vua (👑):</strong> Chạm hàng cuối bên đối thủ sẽ phong Vua — được đi và ăn quân theo cả 4 hướng chéo (tiến & lùi)!</li>
              <li>Ăn sạch quân hoặc khóa hết nước đi của đối thủ để giành chiến thắng.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {showChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Khung trò chuyện Cờ Đam"
          className="fixed inset-y-0 right-0 z-40 w-72 max-w-[84vw] bg-slate-950/96 border-l border-white/15 flex flex-col p-3 shadow-2xl"
        >
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-black text-amber-200">💬 Trò chuyện</span>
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
                  msg.senderId === myPlayerId ? 'bg-amber-500/25 ml-4' : 'bg-white/10 mr-4'
                }`}
              >
                <div className="text-[10px] font-bold text-amber-200">{msg.senderName}</div>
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
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="w-8 h-8 rounded-xl bg-amber-500 hover:bg-amber-400 flex items-center justify-center cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
