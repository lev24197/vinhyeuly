import { getOthelloValidMoves } from './engine.js';
import type { OthelloAction, OthelloCell, OthelloState } from './types.js';

// Classic 8x8 Othello base positional weights
const POSITIONAL_WEIGHTS: readonly number[] = [
  120, -22,  20,   6,   6,  20, -22, 120,
  -22, -55,  -6,  -5,  -5,  -6, -55, -22,
   20,  -6,  15,   3,   3,  15,  -6,  20,
    6,  -5,   3,   3,   3,   3,  -5,   6,
    6,  -5,   3,   3,   3,   3,  -5,   6,
   20,  -6,  15,   3,   3,  15,  -6,  20,
  -22, -55,  -6,  -5,  -5,  -6, -55, -22,
  120, -22,  20,   6,   6,  20, -22, 120,
];

const DIRS_R = [-1, -1, -1, 0, 0, 1, 1, 1] as const;
const DIRS_C = [-1, 0, 1, -1, 1, -1, 0, 1] as const;

// 8x8 corner groups: [cornerIdx, xSquareIdx, cSquareAIdx, cSquareBIdx]
const CORNER_GROUPS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 9, 1, 8],
  [7, 14, 6, 15],
  [56, 49, 48, 57],
  [63, 54, 55, 62],
];

const CORNER_CAPTURE_BONUS = 600;
const EMPTY_CORNER_X_PENALTY = 85;

// Reusable scratch buffers for standard 8x8 boards to avoid GC churn per move
const SCRATCH_BASE_8 = new Uint8Array(64);
const SCRATCH_NEXT_8 = new Uint8Array(64);
const SCRATCH_REPLY_8 = new Uint8Array(64);

// 8x8 scan order sorted descending by POSITIONAL_WEIGHTS (corners 0, 7, 56, 63 first!)
// Ensures opponent's strongest threats trigger Alpha-Beta cutoffs on the first iterations.
const SCAN_ORDER_8X8: readonly number[] = Array.from({ length: 64 }, (_, i) => i).sort(
  (a, b) => (POSITIONAL_WEIGHTS[b] ?? 0) - (POSITIONAL_WEIGHTS[a] ?? 0)
);

function isCornerCell(r: number, c: number, size: number): boolean {
  return (r === 0 || r === size - 1) && (c === 0 || c === size - 1);
}

function isEmptyCornerXSquare(
  board: readonly OthelloCell[] | Uint8Array,
  r: number,
  c: number,
  size: number
): boolean {
  if (size < 4) return false;
  if (r === 1 && c === 1) return board[0] === 0;
  if (r === 1 && c === size - 2) return board[size - 1] === 0;
  if (r === size - 2 && c === 1) return board[(size - 1) * size] === 0;
  if (r === size - 2 && c === size - 2) return board[size * size - 1] === 0;
  return false;
}

function hasFlipsAtFast(
  board: Uint8Array,
  r: number,
  c: number,
  disc: 1 | 2,
  opp: 1 | 2,
  size: number
): boolean {
  for (let d = 0; d < 8; d++) {
    const dr = DIRS_R[d];
    const dc = DIRS_C[d];
    let cr = r + dr;
    let cc = c + dc;
    if (cr < 0 || cr >= size || cc < 0 || cc >= size || board[cr * size + cc] !== opp) {
      continue;
    }
    cr += dr;
    cc += dc;
    while (cr >= 0 && cr < size && cc >= 0 && cc < size) {
      const cell = board[cr * size + cc];
      if (cell === disc) return true;
      if (cell === 0) break;
      cr += dr;
      cc += dc;
    }
  }
  return false;
}

function countMobilityDiffFast(board: Uint8Array, botDisc: 1 | 2, oppDisc: 1 | 2, size: number): number {
  let diff = 0;
  for (let r = 0; r < size; r++) {
    const rowOff = r * size;
    for (let c = 0; c < size; c++) {
      if (board[rowOff + c] !== 0) continue;
      let botCan = false;
      let oppCan = false;
      for (let d = 0; d < 8; d++) {
        const dr = DIRS_R[d];
        const dc = DIRS_C[d];
        let cr = r + dr;
        let cc = c + dc;
        if (cr < 0 || cr >= size || cc < 0 || cc >= size) continue;
        const first = board[cr * size + cc];
        if (first === 0) continue;

        if (first === oppDisc && !botCan) {
          cr += dr;
          cc += dc;
          while (cr >= 0 && cr < size && cc >= 0 && cc < size) {
            const cell = board[cr * size + cc];
            if (cell === botDisc) {
              botCan = true;
              break;
            }
            if (cell === 0) break;
            cr += dr;
            cc += dc;
          }
        } else if (first === botDisc && !oppCan) {
          cr += dr;
          cc += dc;
          while (cr >= 0 && cr < size && cc >= 0 && cc < size) {
            const cell = board[cr * size + cc];
            if (cell === oppDisc) {
              oppCan = true;
              break;
            }
            if (cell === 0) break;
            cr += dr;
            cc += dc;
          }
        }

        if (botCan && oppCan) break;
      }
      if (botCan) diff++;
      if (oppCan) diff--;
    }
  }
  return diff;
}

function applyMoveToBuffer(
  src: Uint8Array,
  dst: Uint8Array,
  r: number,
  c: number,
  disc: 1 | 2,
  size: number
): void {
  dst.set(src);
  const opp: 1 | 2 = disc === 1 ? 2 : 1;
  dst[r * size + c] = disc;

  for (let d = 0; d < 8; d++) {
    const dr = DIRS_R[d];
    const dc = DIRS_C[d];
    let cr = r + dr;
    let cc = c + dc;
    let steps = 0;
    while (cr >= 0 && cr < size && cc >= 0 && cc < size && dst[cr * size + cc] === opp) {
      cr += dr;
      cc += dc;
      steps++;
    }
    if (steps > 0 && cr >= 0 && cr < size && cc >= 0 && cc < size && dst[cr * size + cc] === disc) {
      let fr = r + dr;
      let fc = c + dc;
      for (let k = 0; k < steps; k++) {
        dst[fr * size + fc] = disc;
        fr += dr;
        fc += dc;
      }
    }
  }
}

function evaluateBoard(board: Uint8Array, botDisc: 1 | 2, size: number): number {
  const oppDisc: 1 | 2 = botDisc === 1 ? 2 : 1;
  let posScore = 0;
  let botCount = 0;
  let oppCount = 0;
  const len = size * size;

  for (let i = 0; i < len; i++) {
    const cell = board[i];
    if (cell === botDisc) {
      botCount++;
      posScore += POSITIONAL_WEIGHTS[i] ?? 0;
    } else if (cell === oppDisc) {
      oppCount++;
      posScore -= POSITIONAL_WEIGHTS[i] ?? 0;
    }
  }

  // Dynamic corner-adjacency adjustment: X/C squares become safe anchors once the corner is owned
  if (size === 8) {
    for (let g = 0; g < 4; g++) {
      const [cornerIdx, xIdx, cAIdx, cBIdx] = CORNER_GROUPS[g];
      const cornerOwner = board[cornerIdx];
      if (cornerOwner === botDisc) {
        if (board[xIdx] === botDisc) posScore += 75;
        if (board[cAIdx] === botDisc) posScore += 36;
        if (board[cBIdx] === botDisc) posScore += 36;
      } else if (cornerOwner === oppDisc) {
        if (board[xIdx] === oppDisc) posScore -= 75;
        if (board[cAIdx] === oppDisc) posScore -= 36;
        if (board[cBIdx] === oppDisc) posScore -= 36;
      } else {
        // Empty corner: penalize giving away X-square tempo even harder
        if (board[xIdx] === botDisc) posScore -= 25;
        else if (board[xIdx] === oppDisc) posScore += 25;
      }
    }
  }

  const totalDiscs = botCount + oppCount;
  // Endgame: disc count dominates while retaining corner stability
  if (totalDiscs >= 54) {
    return (botCount - oppCount) * 20 + posScore * 0.45;
  }

  return posScore + countMobilityDiffFast(board, botDisc, oppDisc, size) * 9;
}

/**
 * Positional 2-ply Othello Bot AI with zero-allocation mobility & flip buffers,
 * Alpha-Beta cutoff with positional move ordering, strict free-corner priority
 * (0, 7, 56, 63), dynamic X/C-square corner safety, and endgame disc focus.
 * Runs in <1ms/move and is stall-free.
 */
export function getNextOthelloBotAction(state: OthelloState): OthelloAction | null {
  if (state.phase !== 'playing') return null;

  const actor = state.players[state.currentPlayerIndex];
  if (!actor || !actor.isBot) return null;

  const size = state.size;
  const rawMoves =
    state.validMoves.length > 0
      ? state.validMoves
      : getOthelloValidMoves(state.board, actor.disc, size);

  if (rawMoves.length === 0) return null;
  if (rawMoves.length === 1) {
    return {
      type: 'place_disc',
      playerId: actor.id,
      r: rawMoves[0].r,
      c: rawMoves[0].c,
    };
  }

  const len = size * size;
  const baseBoard = len === 64 ? SCRATCH_BASE_8 : new Uint8Array(len);
  const nextBoard = len === 64 ? SCRATCH_NEXT_8 : new Uint8Array(len);
  const replyBoard = len === 64 ? SCRATCH_REPLY_8 : new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    baseBoard[i] = state.board[i] ?? 0;
  }

  // Strict free-corner priority: if corners (0, 7, 56, 63) are legal, narrow to corners directly!
  const cornerMoves = rawMoves.filter((mv) => isCornerCell(mv.r, mv.c, size));
  if (cornerMoves.length === 1) {
    return {
      type: 'place_disc',
      playerId: actor.id,
      r: cornerMoves[0].r,
      c: cornerMoves[0].c,
    };
  }

  const candidatePool = cornerMoves.length > 0 ? cornerMoves : rawMoves;

  // Order candidate moves best-first (high positional weight -> low weight) for maximal Alpha-Beta cutoffs
  const moves =
    candidatePool.length > 2
      ? [...candidatePool].sort(
          (a, b) =>
            (POSITIONAL_WEIGHTS[b.r * size + b.c] ?? 0) -
            (POSITIONAL_WEIGHTS[a.r * size + a.c] ?? 0)
        )
      : candidatePool;

  const oppDisc: 1 | 2 = actor.disc === 1 ? 2 : 1;

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (let m = 0; m < moves.length; m++) {
    const mv = moves[m];
    const rootBonus = isCornerCell(mv.r, mv.c, size)
      ? CORNER_CAPTURE_BONUS
      : isEmptyCornerXSquare(baseBoard, mv.r, mv.c, size)
        ? -EMPTY_CORNER_X_PENALTY
        : 0;

    applyMoveToBuffer(baseBoard, nextBoard, mv.r, mv.c, actor.disc, size);

    // 2-ply reply lookahead with priority-ordered scan & exact Alpha-Beta cutoff
    let oppMoveCount = 0;
    let worstForBot = Infinity;
    let pruned = false;

    if (size === 8) {
      for (let s = 0; s < 64; s++) {
        const idx = SCAN_ORDER_8X8[s];
        if (nextBoard[idx] !== 0) continue;
        const r = idx >> 3;
        const c = idx & 7;
        if (!hasFlipsAtFast(nextBoard, r, c, oppDisc, actor.disc, 8)) continue;

        oppMoveCount++;
        applyMoveToBuffer(nextBoard, replyBoard, r, c, oppDisc, 8);
        let val = evaluateBoard(replyBoard, actor.disc, 8);
        if (isCornerCell(r, c, 8)) {
          val -= 240;
        }
        if (val < worstForBot) {
          worstForBot = val;
          if (worstForBot + rootBonus <= bestScore) {
            pruned = true;
            break;
          }
        }
      }
    } else {
      for (let r = 0; r < size && !pruned; r++) {
        const rowOff = r * size;
        for (let c = 0; c < size; c++) {
          if (nextBoard[rowOff + c] !== 0) continue;
          if (!hasFlipsAtFast(nextBoard, r, c, oppDisc, actor.disc, size)) continue;

          oppMoveCount++;
          applyMoveToBuffer(nextBoard, replyBoard, r, c, oppDisc, size);
          let val = evaluateBoard(replyBoard, actor.disc, size);
          if (isCornerCell(r, c, size)) {
            val -= 240;
          }
          if (val < worstForBot) {
            worstForBot = val;
            if (worstForBot + rootBonus <= bestScore) {
              pruned = true;
              break;
            }
          }
        }
      }
    }

    if (pruned) continue;

    const score =
      (oppMoveCount === 0
        ? evaluateBoard(nextBoard, actor.disc, size) + 75
        : worstForBot) + rootBonus;

    if (score > bestScore) {
      bestScore = score;
      bestMove = mv;
    }
  }

  return {
    type: 'place_disc',
    playerId: actor.id,
    r: bestMove.r,
    c: bestMove.c,
  };
}
