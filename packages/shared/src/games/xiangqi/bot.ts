import {
  XIANGQI_COLS,
  XIANGQI_ROWS,
  generatePseudoXiangqiMoves,
  getLegalXiangqiMoves,
  hasCrossedRiver,
  isXiangqiInBounds,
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

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

// Reverse-horse checks from General square (gr, gc):
// horse sits at (gr + hr, gc + hc) and its hobble leg is at (gr + lr, gc + lc)
const REV_HORSE_CHECKS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-2, -1, -1, -1],
  [-2, 1, -1, 1],
  [2, -1, 1, -1],
  [2, 1, 1, 1],
  [-1, -2, -1, -1],
  [1, -2, 1, -1],
  [-1, 2, -1, 1],
  [1, 2, 1, 1],
];

/**
 * O(1) zero-allocation check + Facing Generals detector for `side`'s General.
 * Avoids generating all ~44 enemy pseudo-moves on every search leaf (~25x faster).
 */
function isGeneralAttackedFast(
  board: ReadonlyArray<XiangqiPiece | null>,
  side: XiangqiSide
): boolean {
  const rStart = side === 'r' ? 7 : 0;
  const rEnd = side === 'r' ? 9 : 2;
  let gr = -1;
  let gc = -1;

  for (let r = rStart; r <= rEnd; r++) {
    const off = r * XIANGQI_COLS;
    for (let c = 3; c <= 5; c++) {
      const p = board[off + c];
      if (p && p.side === side && p.type === 'general') {
        gr = r;
        gc = c;
        break;
      }
    }
    if (gr !== -1) break;
  }
  if (gr === -1) return true;

  const enemy = oppositeXiangqiSide(side);

  // 1. Orthogonal rays: Chariot, Facing General, Cannon (1 screen), adjacent enemy Soldier
  for (let d = 0; d < 4; d++) {
    const dr = ORTHO_DIRS[d][0];
    const dc = ORTHO_DIRS[d][1];
    let r = gr + dr;
    let c = gc + dc;
    let dist = 1;
    let screened = false;

    while (r >= 0 && r < XIANGQI_ROWS && c >= 0 && c < XIANGQI_COLS) {
      const p = board[r * XIANGQI_COLS + c];
      if (p) {
        if (!screened) {
          if (p.side === enemy) {
            if (p.type === 'chariot') return true;
            if (p.type === 'general' && dc === 0) return true; // Facing Generals!
            if (p.type === 'soldier' && dist === 1) {
              // Red general at bottom: black soldier moves down (+1), so attacks from (gr-1, gc) or sideways
              // Black general at top: red soldier moves up (-1), so attacks from (gr+1, gc) or sideways
              const attackFromRow = side === 'r' ? -1 : 1;
              if (dr === attackFromRow || dr === 0) return true;
            }
          }
          screened = true;
        } else {
          if (p.side === enemy && p.type === 'cannon') return true;
          break;
        }
      }
      r += dr;
      c += dc;
      dist++;
    }
  }

  // 2. Reverse-Horse attacks (checking horse hobble leg is empty)
  for (let i = 0; i < 8; i++) {
    const [hr, hc, lr, lc] = REV_HORSE_CHECKS[i];
    const r = gr + hr;
    const c = gc + hc;
    if (!isXiangqiInBounds(r, c)) continue;
    const p = board[r * XIANGQI_COLS + c];
    if (p && p.side === enemy && p.type === 'horse') {
      if (board[(gr + lr) * XIANGQI_COLS + (gc + lc)] === null) {
        return true;
      }
    }
  }

  return false;
}

function evaluateXiangqiBoard(
  board: ReadonlyArray<XiangqiPiece | null>,
  perspective: XiangqiSide
): number {
  let score = 0;
  for (let r = 0; r < XIANGQI_ROWS; r++) {
    const off = r * XIANGQI_COLS;
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const p = board[off + c];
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
  board: Array<XiangqiPiece | null>,
  sideToMove: XiangqiSide,
  depth: number,
  alpha: number,
  beta: number,
  maxSide: XiangqiSide
): number {
  if (depth === 0) {
    return evaluateXiangqiBoard(board, maxSide);
  }

  const pseudo = generatePseudoXiangqiMoves(board, sideToMove);
  pseudo.sort((a, b) => orderMove(b, board) - orderMove(a, board));

  const nextSide = oppositeXiangqiSide(sideToMove);
  const isMax = sideToMove === maxSide;
  let legalCount = 0;

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < pseudo.length; i++) {
      const mv = pseudo[i];
      const fromIdx = mv.fromRow * XIANGQI_COLS + mv.fromCol;
      const toIdx = mv.toRow * XIANGQI_COLS + mv.toCol;
      const mover = board[fromIdx];
      const captured = board[toIdx];

      board[toIdx] = mover;
      board[fromIdx] = null;

      if (!isGeneralAttackedFast(board, sideToMove)) {
        legalCount++;
        const val = alphaBetaXq(board, nextSide, depth - 1, alpha, beta, maxSide);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
      }

      board[fromIdx] = mover;
      board[toIdx] = captured;

      if (beta <= alpha) break;
    }
    if (legalCount === 0) {
      return -(50_000 + depth * 100);
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < pseudo.length; i++) {
      const mv = pseudo[i];
      const fromIdx = mv.fromRow * XIANGQI_COLS + mv.fromCol;
      const toIdx = mv.toRow * XIANGQI_COLS + mv.toCol;
      const mover = board[fromIdx];
      const captured = board[toIdx];

      board[toIdx] = mover;
      board[fromIdx] = null;

      if (!isGeneralAttackedFast(board, sideToMove)) {
        legalCount++;
        const val = alphaBetaXq(board, nextSide, depth - 1, alpha, beta, maxSide);
        if (val < best) best = val;
        if (best < beta) beta = best;
      }

      board[fromIdx] = mover;
      board[toIdx] = captured;

      if (beta <= alpha) break;
    }
    if (legalCount === 0) {
      return 50_000 + depth * 100;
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

  if (legalMoves.length === 1) {
    const only = legalMoves[0];
    return {
      type: 'move',
      playerId: bot.id,
      fromRow: only.fromRow,
      fromCol: only.fromCol,
      toRow: only.toRow,
      toCol: only.toCol,
    };
  }

  legalMoves.sort((a, b) => orderMove(b, state.board) - orderMove(a, state.board));

  const depth = Math.min(2, state.settings.botDepth);
  const nextSide = oppositeXiangqiSide(bot.side);
  const prevOwn =
    state.moveHistory.length >= 2 ? state.moveHistory[state.moveHistory.length - 2] : null;

  // Single mutable scratch board for zero-clone in-place make/unmake
  const workBoard: Array<XiangqiPiece | null> = state.board.slice();

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;

  for (let i = 0; i < legalMoves.length; i++) {
    const mv = legalMoves[i];
    const fromIdx = mv.fromRow * XIANGQI_COLS + mv.fromCol;
    const toIdx = mv.toRow * XIANGQI_COLS + mv.toCol;
    const mover = workBoard[fromIdx];
    const captured = workBoard[toIdx];

    workBoard[toIdx] = mover;
    workBoard[fromIdx] = null;

    let score = alphaBetaXq(
      workBoard,
      nextSide,
      Math.max(0, depth - 1),
      alpha,
      Infinity,
      bot.side
    );

    workBoard[fromIdx] = mover;
    workBoard[toIdx] = captured;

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
