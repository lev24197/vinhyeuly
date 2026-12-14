import {
  XIANGQI_COLS,
  XIANGQI_ROWS,
  applyXiangqiMoveOnBoard,
  getLegalXiangqiMoves,
  hasCrossedRiver,
  oppositeXiangqiSide,
} from './rules.js';
import type {
  XiangqiAction,
  XiangqiMove,
  XiangqiPiece,
  XiangqiPieceType,
  XiangqiSide,
  XiangqiState,
} from './types.js';

const XQ_VALUES: Record<XiangqiPieceType, number> = {
  general: 20000,
  chariot: 900,
  cannon: 460,
  horse: 420,
  elephant: 210,
  advisor: 210,
  soldier: 95,
};

function evaluateXiangqiBoard(
  board: ReadonlyArray<XiangqiPiece | null>,
  perspective: XiangqiSide
): number {
  let score = 0;
  for (let r = 0; r < XIANGQI_ROWS; r++) {
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const p = board[r * XIANGQI_COLS + c];
      if (!p) continue;
      let val = XQ_VALUES[p.type];
      const centerBonus = 4 - Math.abs(c - 4);
      if (p.type === 'soldier') {
        if (hasCrossedRiver(r, p.side)) {
          val += 85 + centerBonus * 10;
        }
      } else if (p.type === 'cannon') {
        val += centerBonus * 8;
      } else if (p.type === 'horse') {
        val += centerBonus * 7 + (hasCrossedRiver(r, p.side) ? 25 : 0);
      } else if (p.type === 'chariot') {
        val += centerBonus * 5 + (hasCrossedRiver(r, p.side) ? 20 : 0);
      }

      score += p.side === perspective ? val : -val;
    }
  }
  return score;
}

function orderMove(m: XiangqiMove, board: ReadonlyArray<XiangqiPiece | null>): number {
  let s = 0;
  if (m.captured) {
    const atk = board[m.fromRow * XIANGQI_COLS + m.fromCol]?.type ?? 'soldier';
    s += 10 * XQ_VALUES[m.captured] - XQ_VALUES[atk];
  }
  s += (4 - Math.abs(m.toCol - 4)) * 3;
  return s;
}

function alphaBetaXq(
  board: ReadonlyArray<XiangqiPiece | null>,
  sideToMove: XiangqiSide,
  depth: number,
  alpha: number,
  beta: number,
  maxSide: XiangqiSide
): number {
  if (depth === 0) {
    return evaluateXiangqiBoard(board, maxSide);
  }

  const moves = getLegalXiangqiMoves(board, sideToMove);
  if (moves.length === 0) {
    const loseScore = 50_000 + depth * 100;
    return sideToMove === maxSide ? -loseScore : loseScore;
  }

  moves.sort((a, b) => orderMove(b, board) - orderMove(a, board));
  const nextSide = oppositeXiangqiSide(sideToMove);
  const isMax = sideToMove === maxSide;

  if (isMax) {
    let best = -Infinity;
    for (const mv of moves) {
      const nextBoard = applyXiangqiMoveOnBoard(board, mv);
      const val = alphaBetaXq(nextBoard, nextSide, depth - 1, alpha, beta, maxSide);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const mv of moves) {
      const nextBoard = applyXiangqiMoveOnBoard(board, mv);
      const val = alphaBetaXq(nextBoard, nextSide, depth - 1, alpha, beta, maxSide);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function getNextXiangqiBotAction(state: XiangqiState): XiangqiAction | null {
  if (state.phase !== 'playing') return null;
  const bot = state.players[state.currentPlayerIndex];
  if (!bot?.isBot) return null;

  const legalMoves = getLegalXiangqiMoves(state.board, bot.side);
  if (legalMoves.length === 0) return null;

  legalMoves.sort((a, b) => orderMove(b, state.board) - orderMove(a, state.board));

  const depth = Math.min(2, state.settings.botDepth);
  const nextSide = oppositeXiangqiSide(bot.side);
  const prevOwn =
    state.moveHistory.length >= 2 ? state.moveHistory[state.moveHistory.length - 2] : null;

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;

  for (let i = 0; i < legalMoves.length; i++) {
    const mv = legalMoves[i];
    const nextBoard = applyXiangqiMoveOnBoard(state.board, mv);
    let score = alphaBetaXq(
      nextBoard,
      nextSide,
      Math.max(0, depth - 1),
      alpha,
      Infinity,
      bot.side
    );

    if (
      prevOwn &&
      prevOwn.side === bot.side &&
      prevOwn.fromRow === mv.toRow &&
      prevOwn.fromCol === mv.toCol &&
      prevOwn.toRow === mv.fromRow &&
      prevOwn.toCol === mv.fromCol
    ) {
      score -= 22;
    }

    const tie = ((i * 5 + state.moveHistory.length * 3) % 5) * 0.01;
    if (score + tie > bestScore) {
      bestScore = score + tie;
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
  };
}
