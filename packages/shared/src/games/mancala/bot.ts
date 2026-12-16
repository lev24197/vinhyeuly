import {
  getLegalMancalaPits,
  getMancalaStoreIndex,
  getOppositePitIndex,
  simulateMancalaSow,
  sumSideGems,
} from './engine.js';
import {
  MANCALA_P0_STORE,
  MANCALA_P1_STORE,
  type MancalaAction,
  type MancalaSide,
  type MancalaState,
} from './types.js';

const DEFAULT_SEARCH_DEPTH = 4;
const MAX_EXTRA_EXTENSIONS = 3;
const INF = 1_000_000;

/**
 * Exact O(1) pending bot helper for dispatch.ts (`getPendingBotPlayerId`).
 */
export function getPendingMancalaBotPlayerId(state: MancalaState): string | null {
  if (state.phase !== 'playing') return null;
  const active = state.players[state.currentPlayerIndex];
  return active && active.isBot ? active.id : null;
}

function evaluateBoard(
  pits: readonly number[],
  rootSide: MancalaSide,
  halfTotal: number,
  isTerminal: boolean
): number {
  const myStoreIdx = getMancalaStoreIndex(rootSide);
  const oppSide: MancalaSide = rootSide === 0 ? 1 : 0;
  const oppStoreIdx = getMancalaStoreIndex(oppSide);

  const myStore = pits[myStoreIdx];
  const oppStore = pits[oppStoreIdx];
  const storeDiff = myStore - oppStore;

  if (isTerminal) {
    if (storeDiff > 0) return 10_000 + storeDiff * 15;
    if (storeDiff < 0) return -10_000 + storeDiff * 15;
    return 0;
  }

  let score = storeDiff * 24;

  // Mathematically sealed victory (> half of all 48 gems already in Store)
  if (myStore > halfTotal) score += 500;
  else if (oppStore > halfTotal) score -= 500;

  const mySideGems = sumSideGems(pits, rootSide);
  const oppSideGems = sumSideGems(pits, oppSide);
  score += (mySideGems - oppSideGems) * 1;

  // Count immediate extra-turn setups and capture threats for both sides
  const myStart = rootSide === 0 ? 0 : 7;
  const oppStart = oppSide === 0 ? 0 : 7;

  for (let i = myStart; i < myStart + 6; i += 1) {
    const stones = pits[i];
    if (stones > 0) {
      if (stones === myStoreIdx - i) {
        score += 10;
      }
      // Check if this pit can land on a later empty own pit facing opponent gems
      const target = i + stones;
      if (target < myStoreIdx && pits[target] === 0) {
        const oppIdx = getOppositePitIndex(target);
        if (oppIdx !== null && pits[oppIdx] > 0) {
          score += Math.min(8, pits[oppIdx]) * 3;
        }
      }
    }
  }

  for (let i = oppStart; i < oppStart + 6; i += 1) {
    const stones = pits[i];
    if (stones > 0) {
      if (stones === oppStoreIdx - i) {
        score -= 10;
      }
      const target = i + stones;
      if (target < oppStoreIdx && pits[target] === 0) {
        const oppIdx = getOppositePitIndex(target);
        if (oppIdx !== null && pits[oppIdx] > 0) {
          score -= Math.min(8, pits[oppIdx]) * 2.5;
        }
      }
    }
  }

  return score;
}

function orderMoves(pits: readonly number[], side: MancalaSide): number[] {
  const legal = getLegalMancalaPits(pits, side);
  if (legal.length <= 1) return legal;

  const ownStore = getMancalaStoreIndex(side);

  return legal.sort((a, b) => {
    const aExtra = pits[a] === ownStore - a ? 1 : 0;
    const bExtra = pits[b] === ownStore - b ? 1 : 0;
    if (aExtra !== bExtra) return bExtra - aExtra;

    const aTarget = a + pits[a];
    const bTarget = b + pits[b];
    const aCap =
      aTarget < ownStore && pits[aTarget] === 0 && (pits[12 - aTarget] ?? 0) > 0
        ? pits[12 - aTarget]
        : 0;
    const bCap =
      bTarget < ownStore && pits[bTarget] === 0 && (pits[12 - bTarget] ?? 0) > 0
        ? pits[12 - bTarget]
        : 0;
    if (aCap !== bCap) return bCap - aCap;

    // Rightmost pit bias (closer to Store gives faster extra-turn chains)
    return b - a;
  });
}

function alphaBeta(
  pits: readonly number[],
  depth: number,
  extraLeft: number,
  alpha: number,
  beta: number,
  turnSide: MancalaSide,
  rootSide: MancalaSide,
  halfTotal: number
): number {
  const moves = orderMoves(pits, turnSide);
  if (moves.length === 0) {
    return evaluateBoard(pits, rootSide, halfTotal, true);
  }
  if (depth <= 0) {
    return evaluateBoard(pits, rootSide, halfTotal, false);
  }

  const maximizing = turnSide === rootSide;

  if (maximizing) {
    let best = -INF;
    let curAlpha = alpha;
    for (let i = 0; i < moves.length; i += 1) {
      const sim = simulateMancalaSow(pits, moves[i], turnSide);
      if (!sim) continue;
      let val: number;
      if (sim.sweptGameOver) {
        val = evaluateBoard(sim.pits, rootSide, halfTotal, true);
      } else {
        const nextSide: MancalaSide = sim.isExtraTurn
          ? turnSide
          : ((1 - turnSide) as MancalaSide);
        const extend = sim.isExtraTurn && extraLeft > 0;
        const nextDepth = extend ? depth : depth - 1;
        const nextExtra = extend ? extraLeft - 1 : extraLeft;
        val = alphaBeta(
          sim.pits,
          nextDepth,
          nextExtra,
          curAlpha,
          beta,
          nextSide,
          rootSide,
          halfTotal
        );
      }
      if (val > best) best = val;
      if (best > curAlpha) curAlpha = best;
      if (beta <= curAlpha) break;
    }
    return best;
  }

  let best = INF;
  let curBeta = beta;
  for (let i = 0; i < moves.length; i += 1) {
    const sim = simulateMancalaSow(pits, moves[i], turnSide);
    if (!sim) continue;
    let val: number;
    if (sim.sweptGameOver) {
      val = evaluateBoard(sim.pits, rootSide, halfTotal, true);
    } else {
      const nextSide: MancalaSide = sim.isExtraTurn
        ? turnSide
        : ((1 - turnSide) as MancalaSide);
      const extend = sim.isExtraTurn && extraLeft > 0;
      const nextDepth = extend ? depth : depth - 1;
      const nextExtra = extend ? extraLeft - 1 : extraLeft;
      val = alphaBeta(
        sim.pits,
        nextDepth,
        nextExtra,
        alpha,
        curBeta,
        nextSide,
        rootSide,
        halfTotal
      );
    }
    if (val < best) best = val;
    if (best < curBeta) curBeta = best;
    if (curBeta <= alpha) break;
  }
  return best;
}

/**
 * Fast depth-4 Alpha-Beta minimax solver (<2ms) for both Bot AI and On-Demand 💡 Gợi ý.
 */
export function findBestMancalaPit(
  state: MancalaState,
  maxDepth = DEFAULT_SEARCH_DEPTH
): number | null {
  if (state.phase !== 'playing') return null;

  const side = state.currentPlayerIndex;
  const moves = orderMoves(state.pits, side);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  let totalGems = 0;
  for (let i = 0; i < state.pits.length; i += 1) totalGems += state.pits[i];
  const halfTotal = totalGems / 2;

  let bestPit = moves[0];
  let bestVal = -INF;
  let alpha = -INF;
  const beta = INF;

  for (let i = 0; i < moves.length; i += 1) {
    const pit = moves[i];
    const sim = simulateMancalaSow(state.pits, pit, side);
    if (!sim) continue;

    let val: number;
    if (sim.sweptGameOver) {
      val = evaluateBoard(sim.pits, side, halfTotal, true);
    } else {
      const nextSide: MancalaSide = sim.isExtraTurn
        ? side
        : ((1 - side) as MancalaSide);
      const extend = sim.isExtraTurn;
      const nextDepth = extend ? maxDepth : Math.max(0, maxDepth - 1);
      const nextExtra = extend ? MAX_EXTRA_EXTENSIONS - 1 : MAX_EXTRA_EXTENSIONS;
      val = alphaBeta(
        sim.pits,
        nextDepth,
        nextExtra,
        alpha,
        beta,
        nextSide,
        side,
        halfTotal
      );
    }

    // Small immediate tactical bonus for clean extra-turn & capture tie-breaking
    if (sim.isExtraTurn) val += 1.5;
    if (sim.isCapture) val += 0.5;

    if (val > bestVal) {
      bestVal = val;
      bestPit = pit;
    }
    if (bestVal > alpha) {
      alpha = bestVal;
    }
  }

  return bestPit;
}

export function getNextMancalaBotAction(state: MancalaState): MancalaAction | null {
  const pendingBotId = getPendingMancalaBotPlayerId(state);
  if (!pendingBotId) return null;

  const bestPit = findBestMancalaPit(state, DEFAULT_SEARCH_DEPTH);
  if (bestPit === null) return null;

  return {
    type: 'SOW_PIT',
    playerId: pendingBotId,
    pitIndex: bestPit,
  };
}

export const MANCALA_BOT_STORE_INDICES = [MANCALA_P0_STORE, MANCALA_P1_STORE] as const;
