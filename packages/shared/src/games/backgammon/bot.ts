import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import {
  getBackgammonCurrentPlayer,
  getLegalBackgammonMoves,
  getPointOwnerCount,
} from './engine.js';
import type {
  BackgammonAction,
  BackgammonMove,
  BackgammonSide,
  BackgammonState,
} from './types.js';

/**
 * Exact O(1) turn-based bot detector for `dispatch.ts` parity.
 */
export function getPendingBackgammonBotPlayerId(state: BackgammonState): string | null {
  if (state.phase !== 'playing' || state.players.length === 0) {
    return null;
  }
  const active = getBackgammonCurrentPlayer(state);
  return active && active.isBot ? active.id : null;
}

/** True when opponent still has checkers able to threaten point `idx`. */
function isExposedToOpponent(
  points: readonly number[],
  bar: readonly [number, number],
  idx: number,
  side: BackgammonSide,
): boolean {
  const opp: BackgammonSide = side === 0 ? 1 : 0;
  if (bar[opp] > 0) {
    // Opponent entering from Bar threatens our home (0..5 for side 0, 18..23 for side 1)
    if (side === 0 && idx <= 5) return true;
    if (side === 1 && idx >= 18) return true;
  }
  if (side === 0) {
    // Opponent Side 1 moves 0 -> 23, so opponent checkers at index < idx can hit idx
    for (let i = Math.max(0, idx - 12); i < idx; i += 1) {
      if (points[i] < 0) return true;
    }
    return false;
  }
  // Opponent Side 0 moves 23 -> 0, so opponent checkers at index > idx can hit idx
  for (let i = idx + 1; i <= Math.min(23, idx + 12); i += 1) {
    if (points[i] > 0) return true;
  }
  return false;
}

/**
 * Fast (<1ms) tactical Backgammon move evaluator shared by Bot AI & On-Demand `💡 Gợi ý`:
 * Prioritizes Bar entry, Bearing Off, hitting opponent blots, forming safe 2+ anchor points
 * (especially inside Home quadrant), avoiding exposed lone blots, and advancing back checkers.
 */
export function findBestBackgammonMove(
  state: BackgammonState,
  rng: RngProvider = defaultRng,
): BackgammonMove | null {
  if (state.phase !== 'playing' || state.turnStage !== 'moving') return null;

  const active = getBackgammonCurrentPlayer(state);
  const side = active.side;
  const moves = getLegalBackgammonMoves(state.points, state.bar, side, state.remainingDice);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  let best = moves[0];
  let bestScore = -Infinity;

  for (const m of moves) {
    let score = rng.nextFloat() * 3;

    // 1. Bearing off is top priority!
    if (m.isBearOff) {
      score += 220 + m.dieValue * 4;
    }

    // 2. Bar re-entry bonus
    if (m.from === 'bar') {
      score += 140;
    }

    // 3. Hitting an opponent blot sends them all the way back to the Bar!
    if (m.isHit) {
      score += 135;
    }

    // 4. Evaluate destination point safety / anchor creation
    if (typeof m.to === 'number') {
      const existingAtTo = getPointOwnerCount(state.points, m.to, side);
      const inOwnHome = side === 0 ? m.to <= 5 : m.to >= 18;

      if (existingAtTo === 1) {
        // Covers a lone blot -> builds a rock-solid 2-checker safe anchor!
        score += inOwnHome ? 125 : 92;
      } else if (existingAtTo >= 2) {
        // Safe stack (mildly penalize over-stacking >= 4)
        score += existingAtTo >= 4 ? -10 : 18;
      } else {
        // Landing alone (new blot)
        const exposed = isExposedToOpponent(state.points, state.bar, m.to, side);
        if (exposed) {
          score -= inOwnHome ? 45 : 70;
        } else {
          score += 12;
        }
      }

      if (inOwnHome) {
        score += 22;
      }
    }

    // 5. Evaluate origin point effects (leaving blot or breaking 2-point anchor)
    if (typeof m.from === 'number') {
      const countAtFrom = getPointOwnerCount(state.points, m.from, side);
      const distFromExit = side === 0 ? m.from + 1 : 24 - m.from;

      // Encourage bringing far-back checkers forward!
      score += distFromExit * 2.4;

      if (countAtFrom === 1) {
        // Rescuing a lone blot from danger!
        if (isExposedToOpponent(state.points, state.bar, m.from, side)) {
          score += 52;
        }
      } else if (countAtFrom === 2) {
        // Breaking a 2-checker anchor leaves a blot behind
        const exposed = isExposedToOpponent(state.points, state.bar, m.from, side);
        score -= exposed ? 62 : 18;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  return best;
}

export function getNextBackgammonBotAction(
  state: BackgammonState,
  rng: RngProvider = defaultRng,
): BackgammonAction | null {
  const botId = getPendingBackgammonBotPlayerId(state);
  if (!botId) return null;

  if (state.turnStage === 'rolling') {
    return { type: 'ROLL_DICE', playerId: botId };
  }

  const move = findBestBackgammonMove(state, rng);
  if (!move) return null;

  return {
    type: 'MOVE_CHECKER',
    playerId: botId,
    from: move.from,
    dieValue: move.dieValue,
  };
}
