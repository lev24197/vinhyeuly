import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import {
  canJunglePieceCapture,
  cloneJungleBoard,
  getAllLegalJungleMovesForSide,
  getJungleCurrentPlayer,
  getJungleTerrain,
  isEnemyDenForSide,
  isPieceTrapped,
} from './engine.js';
import {
  JUNGLE_COLS,
  JUNGLE_ROWS,
  type JungleAction,
  type JungleMove,
  type JunglePiece,
  type JungleSide,
  type JungleState,
} from './types.js';

const RANK_VALUE: Record<number, number> = {
  1: 220, // Rat is precious because it beats Elephant & swims
  2: 140,
  3: 180,
  4: 230,
  5: 310,
  6: 460, // Tiger jumps rivers
  7: 560, // Lion jumps rivers
  8: 620, // Elephant
};

/**
 * Exact O(1) bot turn detector for `dispatch.ts` parity.
 */
export function getPendingJungleBotPlayerId(state: JungleState): string | null {
  if (state.phase !== 'playing' || state.players.length === 0) {
    return null;
  }
  const active = getJungleCurrentPlayer(state);
  return active && active.isBot ? active.id : null;
}

function manhattan(r1: number, c1: number, r2: number, c2: number): number {
  return Math.abs(r1 - r2) + Math.abs(c1 - c2);
}

/** Checks if `piece` at `(r, c)` would be immediately capturable by an opponent reply. */
function isSquareThreatened(
  board: readonly (readonly (JunglePiece | null)[])[],
  piece: JunglePiece,
  r: number,
  c: number,
): boolean {
  const oppSide: JungleSide = piece.side === 'red' ? 'blue' : 'red';
  const oppMoves = getAllLegalJungleMovesForSide(board, oppSide);
  for (const m of oppMoves) {
    if (m.toRow === r && m.toCol === c) {
      const attacker = board[m.fromRow][m.fromCol];
      if (attacker && canJunglePieceCapture(attacker, m.fromRow, m.fromCol, piece, r, c)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Fast (<2ms) tactical evaluator prioritizing:
 * 1. Instant Den capture (+100_000)
 * 2. Defending our Den / Traps against encroaching enemies
 * 3. Safe high-value captures & Rat hunting Elephant
 * 4. Advancing pieces steadily toward enemy Den while avoiding blundered captures
 * 5. Anti-oscillation penalty against immediately reversing the previous move
 */
export function findBestJungleMoveForSide(
  state: JungleState,
  side: JungleSide,
  rng: RngProvider = defaultRng,
): JungleMove | null {
  const moves = getAllLegalJungleMovesForSide(state.board, side);
  if (moves.length === 0) return null;

  const oppSide: JungleSide = side === 'red' ? 'blue' : 'red';
  const enemyDenRow = side === 'red' ? 0 : 8;
  const ownDenRow = side === 'red' ? 8 : 0;

  // Locate enemy Elephant & any enemy threatening our Den
  let enemyElephantPos: { row: number; col: number } | null = null;
  let urgentThreatPos: { row: number; col: number } | null = null;
  let minThreatDist = 99;

  for (let r = 0; r < JUNGLE_ROWS; r += 1) {
    for (let c = 0; c < JUNGLE_COLS; c += 1) {
      const p = state.board[r][c];
      if (!p || p.side !== oppSide) continue;
      if (p.rank === 8) enemyElephantPos = { row: r, col: c };
      const distToOwnDen = manhattan(r, c, ownDenRow, 3);
      if (distToOwnDen <= 2 && distToOwnDen < minThreatDist) {
        minThreatDist = distToOwnDen;
        urgentThreatPos = { row: r, col: c };
      }
    }
  }

  let bestMove: JungleMove = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    const piece = state.board[move.fromRow][move.fromCol];
    if (!piece) continue;

    // Immediate Den victory!
    if (isEnemyDenForSide(side, move.toRow, move.toCol)) {
      return move;
    }

    let score = rng.nextFloat() * 6; // subtle variety without hurting tactics

    // 1. Capture reward
    if (move.capturedPiece) {
      const capVal = RANK_VALUE[move.capturedPiece.rank] ?? 150;
      score += capVal * 1.45;
      // Extra celebration bonus for Rat hunting Elephant or capturing a Den invader!
      if (piece.rank === 1 && move.capturedPiece.rank === 8) {
        score += 360;
      }
      if (
        urgentThreatPos &&
        move.toRow === urgentThreatPos.row &&
        move.toCol === urgentThreatPos.col
      ) {
        score += 900;
      }
    }

    // 2. Progress toward enemy Den
    const prevDist = manhattan(move.fromRow, move.fromCol, enemyDenRow, 3);
    const nextDist = manhattan(move.toRow, move.toCol, enemyDenRow, 3);
    score += (prevDist - nextDist) * 28;
    // Stronger reward when getting very close to enemy Den!
    if (nextDist <= 2) {
      score += (3 - nextDist) * 110;
    }

    // 3. River jump initiative
    if (move.isRiverJump) {
      score += 42;
    }

    // 4. Rat actively stalks Enemy Elephant
    if (piece.rank === 1 && enemyElephantPos) {
      const prevEDist = manhattan(move.fromRow, move.fromCol, enemyElephantPos.row, enemyElephantPos.col);
      const nextEDist = manhattan(move.toRow, move.toCol, enemyElephantPos.row, enemyElephantPos.col);
      score += (prevEDist - nextEDist) * 22;
    }

    // 5. Avoid stepping recklessly into enemy Trap unless threatening Den next turn safely
    if (isPieceTrapped(side, move.toRow, move.toCol)) {
      score -= 180;
    }

    // 6. Defend our own Den if an enemy is right at our doorstep
    if (urgentThreatPos) {
      const prevDef = manhattan(move.fromRow, move.fromCol, ownDenRow, 3);
      const nextDef = manhattan(move.toRow, move.toCol, ownDenRow, 3);
      if (nextDef < prevDef && nextDef <= 2) {
        score += 140;
      }
    }

    // 7. One-ply safety check: penalize moving a valuable piece onto a threatened square
    const nextBoard = cloneJungleBoard(state.board);
    nextBoard[move.fromRow][move.fromCol] = null;
    nextBoard[move.toRow][move.toCol] = { ...piece };

    if (isSquareThreatened(nextBoard, piece, move.toRow, move.toCol)) {
      const myVal = RANK_VALUE[piece.rank] ?? 150;
      // Still allow favorable trades, punish naked blunders
      score -= myVal * 1.15;
    }

    // 8. Check if opponent could enter our Den right after this move!
    const oppReplies = getAllLegalJungleMovesForSide(nextBoard, oppSide);
    const oppWinsNext = oppReplies.some((m) => isEnemyDenForSide(oppSide, m.toRow, m.toCol));
    if (oppWinsNext) {
      score -= 50000;
    }

    // 9. Mild anti-oscillation penalty for stepping straight back where we came from
    if (
      state.lastMove &&
      state.lastMove.piece.side === side &&
      state.lastMove.toRow === move.fromRow &&
      state.lastMove.toCol === move.fromCol &&
      state.lastMove.fromRow === move.toRow &&
      state.lastMove.fromCol === move.toCol
    ) {
      score -= 65;
    }

    // Prefer controlling center river bridge when tied
    if (getJungleTerrain(move.toRow, move.toCol) === 'land' && move.toCol === 3) {
      score += 8;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

export function getNextJungleBotAction(
  state: JungleState,
  rng: RngProvider = defaultRng,
): JungleAction | null {
  const botId = getPendingJungleBotPlayerId(state);
  if (!botId) return null;

  const bot = getJungleCurrentPlayer(state);
  const best = findBestJungleMoveForSide(state, bot.side, rng);
  if (!best) return null;

  return {
    type: 'MOVE_PIECE',
    playerId: botId,
    fromRow: best.fromRow,
    fromCol: best.fromCol,
    toRow: best.toRow,
    toCol: best.toCol,
  };
}
