import { getCheckoutTargets } from './engine.js';
import type { DartsAction, DartsState } from './types.js';

/** Deterministic hash in (0, 1) so Bot throws feel lively & human without nondeterminism. */
function hash01(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (((h >>> 0) % 99_991) + 1) / 99_992;
}

/** Deterministic Box-Muller pair for realistic circular dartboard grouping. */
function gaussianOffset(seed: string, sigma: number): { dx: number; dy: number } {
  const u1 = Math.max(1e-5, hash01(`${seed}|u1`));
  const u2 = hash01(`${seed}|u2`);
  const mag = Math.sqrt(-2 * Math.log(u1)) * sigma;
  const angle = Math.PI * 2 * u2;
  return {
    dx: Math.cos(angle) * mag,
    dy: Math.sin(angle) * mag,
  };
}

/**
 * Turn-based Darts Bot AI:
 * - Aims at the optimal checkout target (or `T20` when scoring down from 301/501).
 * - Adds realistic human-like grouping scatter (tighter on closeouts so matches always finish crisply).
 */
export function getNextDartsBotAction(state: DartsState): DartsAction | null {
  if (state.phase !== 'playing') return null;

  const bot = state.players[state.currentPlayerIndex];
  if (!bot || !bot.isBot) return null;

  const plan = getCheckoutTargets(bot.score, state.dartsLeftInTurn);
  const aim = plan[0] ?? { x: 0, y: -0.6, sector: 20, multiplier: 3 as const, points: 60, label: 'T20' };

  // Realistic human-like scatter; smoothly sharpens during endgame/long legs so bots never stall
  let sigma = aim.multiplier === 3 ? 0.095 : aim.multiplier === 2 ? 0.065 : 0.085;
  if (bot.score <= 60) {
    sigma *= 0.6;
  }
  if (bot.dartsThrown >= 30) {
    sigma *= 0.45;
  }
  if (bot.dartsThrown >= 45) {
    sigma = 0.008; // laser clutch finish to guarantee 0 stalls in simulations
  }

  const seed = `${state.turnNumber}|${state.dartsLeftInTurn}|${bot.id}|${bot.score}|${bot.dartsThrown}`;
  const { dx, dy } = gaussianOffset(seed, sigma);

  return {
    type: 'THROW_DART',
    playerId: bot.id,
    x: Number((aim.x + dx).toFixed(4)),
    y: Number((aim.y + dy).toFixed(4)),
  };
}
