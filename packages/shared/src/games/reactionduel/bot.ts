import type {
  ReactionBotDifficulty,
  ReactionDuelAction,
  ReactionDuelState,
  RngProvider,
} from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * Generates a realistic calibrated reflex time (ms) for Bot opponent by difficulty.
 * - easy: ~380ms (325..435ms)
 * - normal: ~285ms (240..330ms)
 * - hard: ~215ms (180..250ms)
 */
export function rollCalibratedBotReflexMs(
  difficulty: ReactionBotDifficulty = 'normal',
  randFloat: () => number = Math.random
): number {
  const safe = Math.min(0.9999999, Math.max(0, Number.isFinite(randFloat()) ? randFloat() : 0.5));
  if (difficulty === 'easy') return Math.round(325 + safe * 110);
  if (difficulty === 'hard') return Math.round(180 + safe * 70);
  return Math.round(240 + safe * 90);
}

/**
 * Exact O(1) pending-bot check for `dispatch.ts`:
 * - `round_over`: returns first bot in `state.players` (null if all humans).
 * - `ready`: returns `players[0].id` ONLY when ALL players are bots (automated stress tests), else `null`
 *   so human players drive the live reflex signal countdown on screen!
 */
export function getPendingReactionDuelBotPlayerId(state: ReactionDuelState): string | null {
  if (state.phase === 'round_over') {
    const bot = state.players.find((p) => p.isBot);
    return bot ? bot.id : null;
  }
  if (state.phase === 'ready') {
    const allBots = state.players.length > 0 && state.players.every((p) => p.isBot);
    return allBots ? state.players[0].id : null;
  }
  return null;
}

/**
 * Generates deterministic next action for pending Reaction Duel Bot.
 */
export function getNextReactionDuelBotAction(
  state: ReactionDuelState,
  rng: RngProvider = defaultBotRng
): ReactionDuelAction | null {
  const actorId = getPendingReactionDuelBotPlayerId(state);
  if (!actorId) return null;

  if (state.phase === 'round_over') {
    return { type: 'NEXT_ROUND', playerId: actorId };
  }

  // Pure Bot-vs-Bot simulation during 'ready'
  const falseRoll = rng.nextFloat();
  if (falseRoll < 0.08 && state.players.length >= 2) {
    const offender = rng.nextFloat() < 0.5 ? state.players[0].id : state.players[1].id;
    return {
      type: 'SUBMIT_ROUND_RESULT',
      playerId: actorId,
      myMs: null,
      rivalMs: null,
      falseStartBy: offender,
    };
  }

  const myMs = rollCalibratedBotReflexMs('normal', () => rng.nextFloat());
  const rivalMs = rollCalibratedBotReflexMs('normal', () => rng.nextFloat());
  return {
    type: 'SUBMIT_ROUND_RESULT',
    playerId: actorId,
    myMs,
    rivalMs,
    falseStartBy: null,
  };
}
