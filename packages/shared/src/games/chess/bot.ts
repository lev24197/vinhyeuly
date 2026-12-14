import {
  applyChessMoveOnBoard,
  getLegalChessMoves,
  isKingInCheck,
  oppositeChessColor,
} from './rules.js';
import type {
  ChessAction,
  ChessCastlingRights,
  ChessColor,
  ChessCoord,
  ChessLegalMove,
  ChessPiece,
  ChessPieceType,
  ChessState,
} from './types.js';

const PIECE_VALUES: Record<ChessPieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
   5,  5, 10, 25, 25, 10,  5,  5,
   0,  0,  0, 22, 22,  0,  0,  0,
   5, -5,-10,  0,  0,-10, -5,  5,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const KNIGHT_PST = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50,
];

const BISHOP_PST = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  8, 10, 10,  8,  0,-10,
  -10,  5,  5, 10, 10,  5,  5,-10,
  -10,  0, 10, 10, 10, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  5,  0,  0,  0,  0,  5,-10,
  -20,-10,-10,-10,-10,-10,-10,-20,
];

function evaluateBoard(board: ReadonlyArray<ChessPiece | null>, perspective: ChessColor): number {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p) continue;
    const r = Math.floor(i / 8);
    const c = i % 8;
    const pstIdx = p.color === 'w' ? i : (7 - r) * 8 + c;
    let val = PIECE_VALUES[p.type];
    if (p.type === 'p') val += PAWN_PST[pstIdx];
    else if (p.type === 'n') val += KNIGHT_PST[pstIdx];
    else if (p.type === 'b') val += BISHOP_PST[pstIdx];
    else if (p.type === 'r' && (p.color === 'w' ? r === 1 : r === 6)) val += 15;
    else if (p.type === 'q' && r >= 2 && r <= 5 && c >= 2 && c <= 5) val += 8;

    score += p.color === perspective ? val : -val;
  }
  return score;
}

function scoreMoveOrdering(m: ChessLegalMove, board: ReadonlyArray<ChessPiece | null>): number {
  let s = 0;
  if (m.captured) {
    const attacker = board[m.fromRow * 8 + m.fromCol]?.type ?? 'p';
    s += 10 * PIECE_VALUES[m.captured] - PIECE_VALUES[attacker];
  }
  if (m.promotion) {
    s += PIECE_VALUES[m.promotion];
  }
  if (m.isCastle) s += 60;
  return s;
}

function alphaBeta(
  board: ReadonlyArray<ChessPiece | null>,
  sideToMove: ChessColor,
  castling: ChessCastlingRights,
  enPassant: ChessCoord | null,
  depth: number,
  alpha: number,
  beta: number,
  maximizingColor: ChessColor
): number {
  if (depth === 0) {
    return evaluateBoard(board, maximizingColor);
  }

  const moves = getLegalChessMoves(board, sideToMove, castling, enPassant);

  if (moves.length === 0) {
    if (isKingInCheck(board, sideToMove)) {
      const mateScore = 50_000 + depth * 100;
      return sideToMove === maximizingColor ? -mateScore : mateScore;
    }
    return 0; // Stalemate
  }

  // Only consider queen promotions in internal search nodes to keep branching super fast (<15ms/move)
  const prunedMoves = moves.filter((m) => !m.promotion || m.promotion === 'q');
  prunedMoves.sort((a, b) => scoreMoveOrdering(b, board) - scoreMoveOrdering(a, board));

  const nextSide = oppositeChessColor(sideToMove);
  const isMax = sideToMove === maximizingColor;

  if (isMax) {
    let best = -Infinity;
    for (const mv of prunedMoves) {
      const applied = applyChessMoveOnBoard(board, castling, mv);
      const val = alphaBeta(
        applied.board,
        nextSide,
        applied.castling,
        applied.enPassantTarget,
        depth - 1,
        alpha,
        beta,
        maximizingColor
      );
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const mv of prunedMoves) {
      const applied = applyChessMoveOnBoard(board, castling, mv);
      const val = alphaBeta(
        applied.board,
        nextSide,
        applied.castling,
        applied.enPassantTarget,
        depth - 1,
        alpha,
        beta,
        maximizingColor
      );
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function getNextChessBotAction(state: ChessState): ChessAction | null {
  if (state.phase !== 'playing') return null;
  const bot = state.players[state.currentPlayerIndex];
  if (!bot?.isBot) return null;

  const legalMoves = getLegalChessMoves(
    state.board,
    bot.side,
    state.castling,
    state.enPassantTarget
  );
  if (legalMoves.length === 0) return null;

  const candidateMoves = legalMoves.filter((m) => !m.promotion || m.promotion === 'q');
  candidateMoves.sort(
    (a, b) => scoreMoveOrdering(b, state.board) - scoreMoveOrdering(a, state.board)
  );

  // Depth 2 in opening/middlegame, automatically deepen to 3 in sparse endgames (always <20ms/move!)
  const pieceCount = state.board.reduce((acc, p) => acc + (p ? 1 : 0), 0);
  const depth = Math.min(3, pieceCount <= 10 ? Math.max(2, state.settings.botDepth + 1) : state.settings.botDepth);
  const nextSide = oppositeChessColor(bot.side);

  let bestMove = candidateMoves[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;

  // Mild deterministic jitter on equal scores so Bot-vs-Bot avoids trivial 2-move repetition loops
  const plyBias = state.moveHistory.length;

  for (let i = 0; i < candidateMoves.length; i++) {
    const mv = candidateMoves[i];
    const applied = applyChessMoveOnBoard(state.board, state.castling, mv);
    let score = alphaBeta(
      applied.board,
      nextSide,
      applied.castling,
      applied.enPassantTarget,
      Math.max(0, depth - 1),
      alpha,
      beta,
      bot.side
    );

    // Discourage immediately reversing our own previous move when not forced
    const prevOwn = state.moveHistory.length >= 2 ? state.moveHistory[state.moveHistory.length - 2] : null;
    if (
      prevOwn &&
      prevOwn.color === bot.side &&
      prevOwn.fromRow === mv.toRow &&
      prevOwn.fromCol === mv.toCol &&
      prevOwn.toRow === mv.fromRow &&
      prevOwn.toCol === mv.fromCol
    ) {
      score -= 18;
    }

    const tieBreak = ((i * 7 + plyBias * 3) % 5) * 0.01;
    if (score + tieBreak > bestScore) {
      bestScore = score + tieBreak;
      bestMove = mv;
    }
    if (score > alpha) alpha = score;
  }

  return {
    type: 'move',
    playerId: bot.id,
    fromRow: bestMove.fromRow,
    fromCol: bestMove.fromCol,
    toRow: bestMove.toRow,
    toCol: bestMove.toCol,
    promotion: bestMove.promotion,
  };
}
