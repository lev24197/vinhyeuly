import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import { getCurrentArcheryDuelPlayer, solveOptimalArcheryShot } from './engine.js';
import type { ArcheryDuelAction, ArcheryDuelState } from './types.js';

/**
 * Exact O(1) turn-based helper for `dispatch.ts` `getPendingBotPlayerId('archeryduel', state)`.
 */
export function getPendingArcheryDuelBotPlayerId(state: ArcheryDuelState): string | null {
  if (state.phase !== 'playing') return null;
  const active = state.players[state.currentPlayerIndex];
  return active?.isBot ? active.id : null;
}

/**
 * Computes a wind-compensated shot for the Bot archer with realistic human scatter
 * so every duel feels tense, fair, and exciting!
 */
export function getNextArcheryDuelBotAction(
  state: ArcheryDuelState,
  rng: RngProvider = defaultRng
): ArcheryDuelAction | null {
  if (state.phase !== 'playing') return null;
  const active = getCurrentArcheryDuelPlayer(state);
  if (!active || !active.isBot) return null;

  const preferredPower = 0.74 + rng.nextFloat() * 0.14;
  const optimal = solveOptimalArcheryShot(state.windX, state.targetYOffset, preferredPower);

  // Realistic human-like scatter (produces thrilling 6..10 shots with occasional Bullseyes!)
  const angleScatter = (rng.nextFloat() * 2 - 1) * 2.2;
  const powerScatter = (rng.nextFloat() * 2 - 1) * 0.04;

  return {
    type: 'FIRE_ARROW',
    playerId: active.id,
    aimAngleDeg: Math.round((optimal.aimAngleDeg + angleScatter) * 10) / 10,
    power: Math.round((optimal.power + powerScatter) * 100) / 100,
  };
}
