import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  findChessKing,
  formatChessSquare,
  getAvatarById,
  getLegalChessMoves,
  getNextChessBotAction,
  type ChessAction,
  type ChessColor,
  type ChessLegalMove,
  type ChessPieceType,
  type ChessPromotionPiece,
  type ChessState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Box,
  Check,
  Crown,
  Flag,
  Grid2X2,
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
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { Board3DStage, type Board3DPiece } from '../../three';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface ChessGameProps {
  snapshot: RoomSnapshot;
  state: ChessState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: ChessAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const PIECE_UNICODE: Record<ChessColor, Record<ChessPieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const PIECE_VALUE: Record<ChessPieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_VIET_NAME: Record<ChessPieceType, string> = {
  k: 'Vua',
  q: 'Hậu',
  r: 'Xe',
  b: 'Tượng',
  n: 'Mã',
  p: 'Tốt',
};

const CHESS_INITIAL_COUNTS: Record<Exclude<ChessPieceType, 'k'>, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

const CHESS_CAPTURE_ORDER: Array<Exclude<ChessPieceType, 'k'>> = ['q', 'r', 'b', 'n', 'p'];

const PROMOTION_META: Array<{ piece: ChessPromotionPiece; label: string }> = [
  { piece: 'q', label: 'Hậu' },
  { piece: 'r', label: 'Xe' },
  { piece: 'b', label: 'Tượng' },
  { piece: 'n', label: 'Mã' },
];

const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '🔥', '😂', '😱', '😘', '🎉'];
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

/**
 * Reconstructs stable piece IDs by replaying state.moveHistory from the standard
 * 32 starting pieces, so Three.js Board3DStage smoothly hop-slides every piece.
 */
function buildStable3DPieces(state: ChessState, flipped: boolean): Board3DPiece[] {
  const idGrid: Array<string | null> = new Array(64).fill(null);
  const backRank: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    idGrid[0 * 8 + c] = `b-${backRank[c]}-${c}`;
    idGrid[1 * 8 + c] = `b-p-${c}`;
    idGrid[6 * 8 + c] = `w-p-${c}`;
    idGrid[7 * 8 + c] = `w-${backRank[c]}-${c}`;
  }

  for (const mv of state.moveHistory) {
    const fromIdx = mv.fromRow * 8 + mv.fromCol;
    const toIdx = mv.toRow * 8 + mv.toCol;
    const movingId = idGrid[fromIdx];
    idGrid[fromIdx] = null;
    if (mv.isEnPassant) {
      idGrid[mv.fromRow * 8 + mv.toCol] = null;
    }
    idGrid[toIdx] = movingId ?? `${mv.color}-${mv.piece}-${toIdx}`;
    if (mv.isCastle === 'K') {
      const rookFrom = mv.fromRow * 8 + 7;
      const rookTo = mv.fromRow * 8 + 5;
      idGrid[rookTo] = idGrid[rookFrom];
      idGrid[rookFrom] = null;
    } else if (mv.isCastle === 'Q') {
      const rookFrom = mv.fromRow * 8 + 0;
      const rookTo = mv.fromRow * 8 + 3;
      idGrid[rookTo] = idGrid[rookFrom];
      idGrid[rookFrom] = null;
    }
  }

  const pieces: Board3DPiece[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = state.board[r * 8 + c];
      if (!sq) continue;
      const id = idGrid[r * 8 + c] ?? `${sq.color}-${sq.type}-${r}-${c}`;
      pieces.push({
        id,
        row: flipped ? 7 - r : r,
        col: flipped ? 7 - c : c,
        kind: sq.type,
        side: sq.color === 'w' ? 'a' : 'b',
      });
    }
  }
  return pieces;
}

export function ChessGame({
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
}: ChessGameProps) {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    fromRow: number;
    fromCol: number;
    toRow: number;
    toCol: number;
    color: ChessColor;
  } | null>(null);
  const [tacticalHint, setTacticalHint] = useState<{
    fromRow: number;
    fromCol: number;
    toRow: number;
    toCol: number;
    promotion?: ChessPromotionPiece;
    label: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);
  const [unreadChat, setUnreadChat] = useState(0);

  const hintTimerRef = useRef<number | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);

  const lastReactionIdRef = useRef<string | null>(null);
  const lastMoveCountRef = useRef(state.moveHistory.length);
  const prevPhaseRef = useRef(state.phase);
  const prevChatCountRef = useRef(snapshot.chat.length);

  const currentPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const whitePlayer = state.players.find((p) => p.side === 'w') ?? state.players[0];
  const blackPlayer = state.players.find((p) => p.side === 'b') ?? state.players[1];

  const actingPlayerId = useMemo(() => {
    if (mode === 'local' && currentPlayer && !currentPlayer.isBot) {
      return currentPlayer.id;
    }
    return myPlayerId;
  }, [mode, currentPlayer, myPlayerId]);

  const myChessPlayer = state.players.find((p) => p.id === actingPlayerId);
  const flipped = mode !== 'local' && myChessPlayer?.side === 'b';
  const isMyTurn =
    state.phase === 'playing' &&
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    currentPlayer.id === actingPlayerId;
  const isHost = snapshot.hostId === myPlayerId;
  const isGameOver = state.phase === 'game_over';

  const allLegalMoves = useMemo(
    () =>
      state.phase === 'playing' && currentPlayer
        ? getLegalChessMoves(state.board, currentPlayer.side, state.castling, state.enPassantTarget)
        : [],
    [state.phase, state.board, state.castling, state.enPassantTarget, currentPlayer],
  );

  const selectedLegalMoves = useMemo(() => {
    if (!selectedCell || !isMyTurn) return [] as ChessLegalMove[];
    return allLegalMoves.filter(
      (m) => m.fromRow === selectedCell.row && m.fromCol === selectedCell.col,
    );
  }, [allLegalMoves, selectedCell, isMyTurn]);

  const validTargetSet = useMemo(() => {
    const s = new Set<string>();
    for (const m of selectedLegalMoves) {
      s.add(`${m.toRow},${m.toCol}`);
    }
    return s;
  }, [selectedLegalMoves]);

  const checkedKingPos = useMemo(() => {
    if (!state.inCheck || !currentPlayer) return null;
    return findChessKing(state.board, currentPlayer.side);
  }, [state.inCheck, state.board, currentPlayer]);

  const pieces3D = useMemo(() => buildStable3DPieces(state, flipped), [state, flipped]);

  // O(64) captured pieces & real-time material balance derived directly from the board
  const materialStats = useMemo(() => {
    const remW: Record<Exclude<ChessPieceType, 'k'>, number> = { q: 0, r: 0, b: 0, n: 0, p: 0 };
    const remB: Record<Exclude<ChessPieceType, 'k'>, number> = { q: 0, r: 0, b: 0, n: 0, p: 0 };
    let wMat = 0;
    let bMat = 0;
    for (let i = 0; i < state.board.length; i++) {
      const sq = state.board[i];
      if (!sq || sq.type === 'k') continue;
      if (sq.color === 'w') {
        remW[sq.type] += 1;
        wMat += PIECE_VALUE[sq.type];
      } else {
        remB[sq.type] += 1;
        bMat += PIECE_VALUE[sq.type];
      }
    }
    const capturedByWhite: ChessPieceType[] = [];
    const capturedByBlack: ChessPieceType[] = [];
    for (const pt of CHESS_CAPTURE_ORDER) {
      const missB = Math.max(0, CHESS_INITIAL_COUNTS[pt] - remB[pt]);
      for (let k = 0; k < missB; k++) capturedByWhite.push(pt);
      const missW = Math.max(0, CHESS_INITIAL_COUNTS[pt] - remW[pt]);
      for (let k = 0; k < missW; k++) capturedByBlack.push(pt);
    }
    return {
      capturedByWhite,
      capturedByBlack,
      balance: wMat - bMat,
    };
  }, [state.board]);

  const clearHint = () => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setTacticalHint(null);
  };

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
      if (copiedInviteTimerRef.current !== null) {
        window.clearTimeout(copiedInviteTimerRef.current);
      }
    };
  }, []);

  // Reset local selection & tactical hint when turn or round changes
  useEffect(() => {
    setSelectedCell(null);
    setPendingPromotion(null);
    clearHint();
  }, [state.currentPlayerIndex, state.roundNumber, state.phase, state.moveHistory.length]);

  // Sound cues on move / capture / check / game over
  useEffect(() => {
    if (state.moveHistory.length > lastMoveCountRef.current) {
      const lm = state.lastMove;
      if (state.inCheck) {
        soundManager.playAlert();
      } else if (lm?.captured) {
        soundManager.playBigHit();
      } else {
        soundManager.playStone();
      }
    }
    lastMoveCountRef.current = state.moveHistory.length;
  }, [state.moveHistory.length, state.inCheck, state.lastMove]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      if (state.winnerId) {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.55 },
          colors: ['#F59E0B', '#FDE68A', '#FB7185', '#34D399'],
        });
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId]);

  // Floating reactions
  useEffect(() => {
    const latest = snapshot.recentReactions[snapshot.recentReactions.length - 1];
    if (!latest || latest.id === lastReactionIdRef.current) return;
    lastReactionIdRef.current = latest.id;
    soundManager.playReaction();
    const item = { ...latest, leftPct: 18 + Math.random() * 64 };
    setFloatingReactions((prev) => [...prev.slice(-6), item]);
    const timer = window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== latest.id));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  // Track unread chat messages when drawer is closed
  useEffect(() => {
    if (snapshot.chat.length > prevChatCountRef.current && !showChat) {
      setUnreadChat((n) => n + (snapshot.chat.length - prevChatCountRef.current));
    }
    prevChatCountRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChat]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  };

  const handleCopyInvite = () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    void navigator.clipboard?.writeText(url);
    setCopiedInvite(true);
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
    }
    copiedInviteTimerRef.current = window.setTimeout(() => {
      copiedInviteTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const dispatchAction = async (action: ChessAction) => {
    if (busy) return;
    clearHint();
    setBusy(true);
    setActionError(null);
    try {
      const res = await onAction(action);
      if (!res.ok && res.error) {
        setActionError(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  // On-demand tactical hint — NEVER runs during render, computed strictly on tap!
  const handleRequestHint = () => {
    if (!isMyTurn || isGameOver || busy) return;
    const simulatedState: ChessState = {
      ...state,
      players: state.players.map((p, idx) =>
        idx === state.currentPlayerIndex ? { ...p, isBot: true } : p,
      ),
    };
    const suggestion = getNextChessBotAction(simulatedState);
    if (!suggestion || suggestion.type !== 'move') return;

    const movingPiece = state.board[suggestion.fromRow * 8 + suggestion.fromCol];
    const targetPiece = state.board[suggestion.toRow * 8 + suggestion.toCol];
    const pieceName = movingPiece ? PIECE_VIET_NAME[movingPiece.type] : 'Quân';
    const fromSq = formatChessSquare(suggestion.fromRow, suggestion.fromCol);
    const toSq = formatChessSquare(suggestion.toRow, suggestion.toCol);
    const captureTag = targetPiece ? ` ăn ${PIECE_VIET_NAME[targetPiece.type]}` : '';

    clearHint();
    setSelectedCell({ row: suggestion.fromRow, col: suggestion.fromCol });
    setTacticalHint({
      fromRow: suggestion.fromRow,
      fromCol: suggestion.fromCol,
      toRow: suggestion.toRow,
      toCol: suggestion.toCol,
      promotion: suggestion.promotion,
      label: `${pieceName} ${fromSq} → ${toSq}${captureTag}`,
    });
    soundManager.playCorrect();
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      setTacticalHint(null);
    }, 3500);
  };

  const handleSquareClick = (dispRow: number, dispCol: number) => {
    if (!isMyTurn || busy) return;
    const row = flipped ? 7 - dispRow : dispRow;
    const col = flipped ? 7 - dispCol : dispCol;
    const clickedPiece = state.board[row * 8 + col];

    // If a cell is selected and target is legal -> execute move (or ask promotion)
    if (selectedCell && validTargetSet.has(`${row},${col}`)) {
      const matching = selectedLegalMoves.filter((m) => m.toRow === row && m.toCol === col);
      if (matching.length > 1 && matching.some((m) => m.promotion)) {
        setPendingPromotion({
          fromRow: selectedCell.row,
          fromCol: selectedCell.col,
          toRow: row,
          toCol: col,
          color: currentPlayer.side,
        });
        return;
      }
      const chosen = matching[0];
      setSelectedCell(null);
      void dispatchAction({
        type: 'move',
        playerId: actingPlayerId,
        fromRow: chosen.fromRow,
        fromCol: chosen.fromCol,
        toRow: chosen.toRow,
        toCol: chosen.toCol,
        promotion: chosen.promotion,
      });
      return;
    }

    // Select own piece
    if (clickedPiece && clickedPiece.color === currentPlayer.side) {
      if (selectedCell && selectedCell.row === row && selectedCell.col === col) {
        setSelectedCell(null);
      } else {
        setSelectedCell({ row, col });
        soundManager.playStone();
      }
      return;
    }

    setSelectedCell(null);
  };

  const handleConfirmPromotion = (promo: ChessPromotionPiece) => {
    if (!pendingPromotion) return;
    const { fromRow, fromCol, toRow, toCol } = pendingPromotion;
    setPendingPromotion(null);
    setSelectedCell(null);
    void dispatchAction({
      type: 'move',
      playerId: actingPlayerId,
      fromRow,
      fromCol,
      toRow,
      toCol,
      promotion: promo,
    });
  };

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const topPlayer = flipped ? whitePlayer : blackPlayer;
  const bottomPlayer = flipped ? blackPlayer : whitePlayer;

  const board3DSelected = selectedCell
    ? { row: flipped ? 7 - selectedCell.row : selectedCell.row, col: flipped ? 7 - selectedCell.col : selectedCell.col }
    : null;

  const board3DTargets = useMemo(() => {
    if (
      tacticalHint &&
      selectedCell?.row === tacticalHint.fromRow &&
      selectedCell?.col === tacticalHint.fromCol
    ) {
      return [
        {
          row: flipped ? 7 - tacticalHint.toRow : tacticalHint.toRow,
          col: flipped ? 7 - tacticalHint.toCol : tacticalHint.toCol,
        },
      ];
    }
    const uniq = new Map<string, { row: number; col: number }>();
    for (const m of selectedLegalMoves) {
      const dr = flipped ? 7 - m.toRow : m.toRow;
      const dc = flipped ? 7 - m.toCol : m.toCol;
      uniq.set(`${dr},${dc}`, { row: dr, col: dc });
    }
    return Array.from(uniq.values());
  }, [selectedLegalMoves, flipped, tacticalHint, selectedCell]);

  const board3DLastMove = state.lastMove
    ? {
        from: {
          row: flipped ? 7 - state.lastMove.fromRow : state.lastMove.fromRow,
          col: flipped ? 7 - state.lastMove.fromCol : state.lastMove.fromCol,
        },
        to: {
          row: flipped ? 7 - state.lastMove.toRow : state.lastMove.toRow,
          col: flipped ? 7 - state.lastMove.toCol : state.lastMove.toCol,
        },
      }
    : null;

  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : null;

  const recentMoves = state.moveHistory.slice(-6);

  // Keyboard accessibility: Esc cancels selection/modals; H triggers on-demand tactical hint
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingPromotion) {
          setPendingPromotion(null);
          return;
        }
        if (showRules) {
          setShowRules(false);
          return;
        }
        if (showChat) {
          setShowChat(false);
          return;
        }
        if (selectedCell) {
          setSelectedCell(null);
          return;
        }
        if (tacticalHint) {
          setTacticalHint(null);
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
  }, [busy, handleRequestHint, isGameOver, isMyTurn, pendingPromotion, selectedCell, showChat, showRules, tacticalHint]);

  return (
    <GameChromeV3
      preset="wood_royal"
      celebrate={isGameOver && Boolean(state.winnerId)}
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => (isHost ? void onBackToLobby() : onLeave())}
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold transition cursor-pointer"
            title={isHost ? 'Về sảnh phòng' : 'Rời phòng'}
            aria-label={isHost ? 'Về sảnh phòng' : 'Rời phòng'}
          >
            {isHost ? <ArrowLeft className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isHost ? 'Sảnh' : 'Thoát'}</span>
          </button>
          <div className="flex items-center gap-1 px-1.5 min-[740px]:px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-300/30">
            <span className="text-sm leading-none">♟️</span>
            <span className="text-[11px] sm:text-xs font-black tracking-tight truncate max-w-[96px] sm:max-w-[150px]">
              <span className="md:hidden">Cờ Vua</span>
              <span className="hidden md:inline">Cờ Vua 3D</span>
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[10px] font-bold transition cursor-pointer"
              title="Sao chép mã mời"
              aria-label="Sao chép mã mời phòng Cờ Vua"
            >
              {copiedInvite ? (
                <Check className="w-3 h-3 text-emerald-300" />
              ) : (
                <Link2 className="w-3 h-3 text-amber-200" />
              )}
              <span className="hidden md:inline font-mono">#{snapshot.roomCode}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border flex items-center gap-1.5 truncate ${
            state.inCheck && !isGameOver
              ? 'bg-rose-500/85 border-rose-200 text-white animate-pulse'
              : isGameOver
                ? 'bg-amber-500/85 border-amber-200 text-slate-950'
                : 'bg-slate-900/65 border-white/20 text-amber-100'
          }`}
        >
          <span>
            {isGameOver
              ? winnerPlayer
                ? `👑 ${winnerPlayer.name} thắng!`
                : '🤝 Hòa cờ!'
              : state.inCheck
                ? `⚠️ CHIẾU! Lượt ${currentPlayer?.name}`
                : isMyTurn
                  ? `✨ Lượt của ${currentPlayer?.name}`
                  : `⏳ Chờ ${currentPlayer?.name}...`}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
            className={`h-7 px-2 rounded-lg border text-[11px] font-extrabold inline-flex items-center gap-1 transition cursor-pointer ${
              viewMode === '3d'
                ? 'bg-amber-400/25 border-amber-300/60 text-amber-100'
                : 'bg-white/10 border-white/20 text-white/90'
            }`}
            title="Chuyển góc nhìn 3D / 2D"
            aria-label={viewMode === '3d' ? 'Chuyển sang bàn Cờ Vua 2D' : 'Chuyển sang bàn Cờ Vua 3D'}
          >
            {viewMode === '3d' ? <Box className="w-3.5 h-3.5" /> : <Grid2X2 className="w-3.5 h-3.5" />}
            <span>{viewMode === '3d' ? '3D' : '2D'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowChat((v) => !v);
              setUnreadChat(0);
            }}
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
            title="Chat & Cảm xúc"
            aria-label="Mở khung trò chuyện và cảm xúc"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-rose-300" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
            title="Luật Cờ Vua"
            aria-label="Luật Cờ Vua 3D"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-200" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 hidden md:flex items-center justify-center transition cursor-pointer"
            title="Toàn màn hình"
            aria-label="Toàn màn hình"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 flex flex-row gap-2 [@media(min-height:520px)]:gap-3 px-2 py-1.5 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* LEFT/CENTER: 3D or 2D Royal Chessboard */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 h-full flex items-center justify-center relative overflow-hidden"
        >
          {viewMode === '3d' ? (
            <div className="w-full h-full max-w-[760px] relative rounded-2xl overflow-hidden border border-amber-300/30 bg-slate-950/35 shadow-2xl">
              <Board3DStage
                rows={8}
                cols={8}
                lightColor="#F4E2C6"
                darkColor="#8B5A3C"
                pieces={pieces3D}
                selectedCell={board3DSelected}
                validTargets={board3DTargets}
                lastMove={board3DLastMove}
                onCellClick={handleSquareClick}
                className="w-full h-full"
              />
              {flipped && (
                <div className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-950/70 border border-white/15 text-[10px] font-bold text-amber-200">
                  Góc nhìn Quân Đen
                </div>
              )}
            </div>
          ) : (
            <div className="h-full max-h-full max-w-full aspect-square p-1.5 [@media(min-height:520px)]:p-2.5 rounded-2xl bg-gradient-to-br from-[#5C3A21] via-[#3E2414] to-[#26140B] border-2 border-amber-400/50 shadow-[0_14px_40px_rgba(0,0,0,0.55)] flex items-center justify-center">
              <div className="w-full h-full grid grid-cols-8 grid-rows-8 rounded-lg overflow-hidden border border-amber-200/40">
                {Array.from({ length: 64 }).map((_, idx) => {
                  const dispRow = Math.floor(idx / 8);
                  const dispCol = idx % 8;
                  const r = flipped ? 7 - dispRow : dispRow;
                  const c = flipped ? 7 - dispCol : dispCol;
                  const piece = state.board[r * 8 + c];
                  const isDark = (r + c) % 2 === 1;
                  const isSelected = selectedCell?.row === r && selectedCell?.col === c;
                  const isTarget = validTargetSet.has(`${r},${c}`);
                  const isLastFrom =
                    state.lastMove?.fromRow === r && state.lastMove?.fromCol === c;
                  const isLastTo =
                    state.lastMove?.toRow === r && state.lastMove?.toCol === c;
                  const isLast = isLastFrom || isLastTo;
                  const isHintFrom =
                    tacticalHint?.fromRow === r && tacticalHint?.fromCol === c;
                  const isHintTo =
                    tacticalHint?.toRow === r && tacticalHint?.toCol === c;
                  const isCheckedKing = checkedKingPos?.row === r && checkedKingPos?.col === c;
                  const moveSeq = state.moveHistory.length;

                  return (
                    <button
                      key={`${dispRow}-${dispCol}`}
                      type="button"
                      onClick={() => handleSquareClick(dispRow, dispCol)}
                      aria-label={`Ô ${FILES[c]}${RANKS[r]}${piece ? ` (${piece.color === 'w' ? 'Trắng' : 'Đen'} ${piece.type.toUpperCase()})` : ''}`}
                      className={`relative w-full h-full flex items-center justify-center transition cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 focus-visible:z-20 ${
                        isDark ? 'bg-[#8F5B3C]' : 'bg-[#F5E4C8]'
                      } ${isLast ? 'ring-inset ring-2 ring-amber-400/90' : ''} ${
                        isSelected ? 'ring-inset ring-3 ring-yellow-300 bg-amber-300/45' : ''
                      } ${isCheckedKing ? 'bg-rose-500/85 animate-pulse' : ''}`}
                    >
                      {isHintFrom && (
                        <span className="pointer-events-none absolute inset-0.5 rounded-md border-2 border-dashed border-emerald-300 bg-emerald-400/25 animate-pulse z-10" />
                      )}
                      {isHintTo && (
                        <span className="pointer-events-none absolute inset-0.5 rounded-md ring-2 ring-emerald-300 bg-emerald-400/35 anim-cell-ripple z-10" />
                      )}
                      {isLastFrom && (
                        <span
                          key={`chess-from-${moveSeq}`}
                          className="pointer-events-none absolute inset-1 rounded-md border-2 border-dashed border-amber-300/90 bg-amber-400/20 anim-origin-marker"
                        />
                      )}
                      {isLastTo && (
                        <span
                          key={`chess-to-${moveSeq}`}
                          className="pointer-events-none absolute inset-0.5 rounded-md ring-2 ring-amber-300 bg-amber-300/20 anim-cell-ripple"
                        />
                      )}
                      {dispCol === 0 && (
                        <span
                          className={`pointer-events-none absolute top-0.5 left-0.5 text-[8px] [@media(min-height:520px)]:text-[10px] font-black leading-none ${
                            isDark ? 'text-[#F5E4C8]/80' : 'text-[#7C4A2D]/80'
                          }`}
                        >
                          {RANKS[r]}
                        </span>
                      )}
                      {dispRow === 7 && (
                        <span
                          className={`pointer-events-none absolute bottom-0.5 right-0.5 text-[8px] [@media(min-height:520px)]:text-[10px] font-black leading-none ${
                            isDark ? 'text-[#F5E4C8]/80' : 'text-[#7C4A2D]/80'
                          }`}
                        >
                          {FILES[c]}
                        </span>
                      )}

                      {isTarget && !piece && (
                        <span className="w-2.5 h-2.5 [@media(min-height:520px)]:w-3.5 [@media(min-height:520px)]:h-3.5 rounded-full bg-emerald-500/80 ring-2 ring-emerald-200/90" />
                      )}
                      {isTarget && piece && (
                        <span className="pointer-events-none absolute inset-1 rounded-full border-3 border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.7)]" />
                      )}

                      {piece && (
                        <span
                          key={isLastTo ? `chess-drop-${moveSeq}` : undefined}
                          className={`relative z-10 text-xl sm:text-2xl [@media(min-height:520px)]:text-4xl leading-none select-none ${
                            isLastTo ? 'anim-piece-drop' : ''
                          } ${
                            piece.color === 'w'
                              ? 'text-white drop-shadow-[0_2px_2px_rgba(15,23,42,0.85)]'
                              : 'text-slate-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.55)]'
                          }`}
                        >
                          {PIECE_UNICODE[piece.color][piece.type]}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tactical Hint Toast Pill */}
          {tacticalHint && !isGameOver && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-emerald-600/95 border border-emerald-200/80 text-white text-[11px] font-black shadow-xl whitespace-nowrap animate-pop-in">
              💡 Gợi ý: {tacticalHint.label}
            </div>
          )}

          {/* Floating Emoji Reactions */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%` }}
                className="absolute bottom-6 flex flex-col items-center animate-bounce"
              >
                <span className="text-3xl drop-shadow-lg">{r.emoji}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-slate-950/75 text-[9px] font-bold text-white">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* Terminal Winner Overlay (centered on board, clear of bottom-right Dare Wheel!) */}
          {isGameOver && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3">
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Kết quả ván Cờ Vua"
                className="bg-slate-900/95 rounded-2xl p-4 [@media(min-height:520px)]:p-5 max-w-xs w-full text-center border border-amber-300/50 shadow-2xl space-y-2.5 animate-pop-in"
              >
                <div className="text-3xl leading-none">{winnerPlayer ? '👑' : '🤝'}</div>
                <div className="text-base [@media(min-height:520px)]:text-lg font-black text-amber-200">
                  {winnerPlayer ? `${winnerPlayer.name} chiến thắng!` : 'Ván cờ Hòa!'}
                </div>
                <p className="text-xs text-white/85 font-semibold leading-snug">
                  {state.winReason ?? state.lastEvent}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void dispatchAction({ type: 'next_round', playerId: actingPlayerId })}
                    aria-label="Chơi ván Cờ Vua mới"
                    className="arcade-btn-3d px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Ván mới
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void dispatchAction({ type: 'reset_game', playerId: actingPlayerId })}
                    aria-label="Đặt lại trận Cờ Vua"
                    className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Đặt lại
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Pawn Promotion Picker Modal */}
          {pendingPromotion && (
            <div
              className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3"
              onClick={() => setPendingPromotion(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Chọn quân phong cấp"
                onClick={(e) => e.stopPropagation()}
                className="bg-slate-900/95 rounded-2xl p-4 max-w-xs w-full text-center border border-amber-300/60 shadow-2xl space-y-3 animate-pop-in"
              >
                <div className="text-sm font-black text-amber-200 flex items-center justify-center gap-1.5">
                  <Crown className="w-4 h-4" />
                  Chọn quân Phong Cấp
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {PROMOTION_META.map(({ piece, label }) => (
                    <button
                      key={piece}
                      type="button"
                      onClick={() => handleConfirmPromotion(piece)}
                      aria-label={`Phong cấp thành ${label}`}
                      className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl bg-white/15 hover:bg-amber-400/35 border border-amber-200/40 transition cursor-pointer"
                    >
                      <span className="text-2xl leading-none">
                        {PIECE_UNICODE[pendingPromotion.color][piece]}
                      </span>
                      <span className="text-[10px] font-extrabold text-amber-100">{label}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setPendingPromotion(null)}
                  aria-label="Hủy chọn phong cấp"
                  className="text-[11px] font-bold text-white/70 hover:text-white cursor-pointer"
                >
                  Hủy chọn
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT HUD RAIL */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Thao Tác"
          className={`w-[176px] min-[740px]:w-[224px] [@media(min-height:520px)]:w-[270px] shrink-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0 ${
            isGameOver ? 'pb-11' : ''
          }`}
        >
          {/* Player Cards (Top Opponent + Bottom Self) */}
          {[topPlayer, bottomPlayer].map((p) => {
            if (!p) return null;
            const avatar = getAvatarById(p.avatarId);
            const active = state.phase === 'playing' && currentPlayer?.id === p.id;
            const advantage = p.side === 'w' ? materialStats.balance : -materialStats.balance;
            const capturedList =
              p.side === 'w' ? materialStats.capturedByWhite : materialStats.capturedByBlack;
            return (
              <div
                key={p.id}
                className={`rounded-xl px-2.5 py-1.5 [@media(min-height:520px)]:p-2.5 border transition ${
                  active
                    ? 'bg-amber-500/25 border-amber-300/75 shadow-[0_0_16px_rgba(245,158,11,0.28)]'
                    : 'bg-slate-950/50 border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base leading-none shrink-0">{avatar.emoji}</span>
                    <div className="min-w-0">
                      <div className="text-[11px] [@media(min-height:520px)]:text-xs font-extrabold truncate flex items-center gap-1">
                        <span>{p.side === 'w' ? '♔' : '♚'}</span>
                        <span className="truncate">{p.name}</span>
                      </div>
                      <div className="text-[9px] text-amber-200/80 font-bold flex items-center gap-1">
                        <span>{p.side === 'w' ? 'Quân Trắng' : 'Quân Đen'}</span>
                        {advantage > 0 && (
                          <span className="px-1 py-0.2 rounded-full bg-emerald-500/25 border border-emerald-300/45 text-emerald-200 font-black">
                            +{advantage}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="px-2 py-0.5 rounded-lg bg-white/10 text-xs font-black text-amber-200 shrink-0">
                    {state.scores[p.id] ?? 0}
                  </div>
                </div>
                {capturedList.length > 0 && (
                  <div className="mt-1 flex items-center flex-wrap gap-0.5 text-[11px] leading-none text-white/90">
                    {capturedList.slice(0, 12).map((cap, i) => (
                      <span key={`${cap}-${i}`}>
                        {PIECE_UNICODE[p.side === 'w' ? 'b' : 'w'][cap]}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Event & Recent Moves */}
          <div className="flex-1 min-h-0 rounded-xl bg-slate-950/50 border border-white/15 p-2 flex flex-col gap-1.5 overflow-hidden">
            <div className="flex items-center justify-between text-[10px] font-black text-amber-200/90 uppercase tracking-wider">
              <span>Ván #{state.roundNumber}</span>
              <span>Nước #{state.fullMoveNumber}</span>
            </div>
            <div className="text-[11px] text-white/90 font-semibold leading-snug line-clamp-2">
              {actionError ?? state.lastEvent}
            </div>
            {recentMoves.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-auto overflow-hidden">
                {recentMoves.map((mv, idx) => (
                  <span
                    key={`${mv.notation}-${idx}`}
                    className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono font-bold text-amber-100"
                  >
                    {mv.color === 'w' ? '♔' : '♚'} {mv.notation}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Quick Reactions Strip */}
          <div className="flex items-center justify-between gap-1 px-1.5 py-1 rounded-xl bg-slate-950/45 border border-white/10">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                aria-label={`Thả biểu cảm ${emoji}`}
                className="flex-1 h-6 rounded-lg hover:bg-white/15 text-sm leading-none flex items-center justify-center transition active:scale-90 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Primary Controls */}
          <div className="flex items-center gap-1 min-[740px]:gap-1.5">
            {state.phase === 'playing' ? (
              <>
                {isMyTurn && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRequestHint}
                    className="px-1.5 min-[740px]:px-2.5 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/50 text-emerald-100 font-extrabold text-[10px] min-[740px]:text-[11px] inline-flex items-center justify-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap"
                    title="Gợi ý nước đi chiến thuật tốt nhất (Phím H)"
                    aria-label="Gợi ý nước đi Cờ Vua tốt nhất"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    Gợi ý
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void dispatchAction({ type: 'resign', playerId: actingPlayerId })}
                  aria-label="Xin thua ván Cờ Vua hiện tại"
                  className="flex-1 min-w-0 px-1 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/40 text-rose-100 font-extrabold text-[10px] min-[740px]:text-[11px] inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
                >
                  <Flag className="w-3 h-3 min-[740px]:w-3.5 min-[740px]:h-3.5 shrink-0" />
                  <span className="truncate">Xin thua</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void dispatchAction({ type: 'next_round', playerId: actingPlayerId })}
                  className="px-2 min-[740px]:px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-[11px] inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                  title="Ván mới"
                  aria-label="Chơi ván Cờ Vua mới"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void dispatchAction({ type: 'next_round', playerId: actingPlayerId })}
                aria-label="Chơi ván Cờ Vua tiếp theo"
                className="arcade-btn-3d flex-1 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ván tiếp theo
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Slide-Over Chat Drawer */}
      {showChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Khung trò chuyện Cờ Vua"
          className="absolute top-9 right-0 bottom-0 w-72 max-w-[85vw] z-40 bg-slate-950/96 border-l border-white/15 flex flex-col p-3 gap-2 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-amber-200">💬 Trò chuyện cặp đôi</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng khung trò chuyện"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {REACTION_EMOJIS.slice(0, 8).map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                aria-label={`Thả biểu cảm ${emoji}`}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-sm cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
            {snapshot.chat.length === 0 ? (
              <div className="text-[11px] text-white/50 text-center py-4">
                Chưa có tin nhắn nào. Gửi lời cổ vũ nhé!
              </div>
            ) : (
              snapshot.chat.map((msg) => (
                <div key={msg.id} className="rounded-lg bg-white/10 px-2 py-1 text-[11px]">
                  <span className="font-black text-amber-200">{msg.senderName}: </span>
                  <span className="text-white/90">{msg.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChatSubmit} className="flex gap-1.5">
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin..."
              aria-label="Nhập tin nhắn trò chuyện"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật Cờ Vua 3D Hoàng Gia"
            className="bg-slate-900/95 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 border border-amber-300/40 shadow-2xl space-y-2.5 text-xs text-white/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-200">♟️ Luật Cờ Vua 3D Hoàng Gia</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật Cờ Vua"
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>Quân Trắng đi trước. Chạm quân cờ để xem các ô hợp lệ phát sáng màu ngọc lục bảo.</li>
              <li>Hỗ trợ đầy đủ luật FIDE: <b>Nhập thành</b> (di chuyển Vua 2 ô), <b>Bắt Tốt qua đường</b> (En Passant), và <b>Phong Cấp</b> khi Tốt đi đến hàng cuối.</li>
              <li><b>Chiếu bí</b> đối thủ để giành chiến thắng. Hết nước đi hợp lệ (Stalemate), 50 nước không ăn quân, hoặc thiếu quân sẽ hòa cờ.</li>
              <li>Nhấn nút <b>3D / 2D</b> trên thanh HUD để chuyển đổi tức thì giữa bàn cờ Three.js 3D và bản 2D sắc nét!</li>
            </ul>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
