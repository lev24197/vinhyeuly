import type { LoveStoryAction, LoveStoryState, RngProvider } from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * Exact O(1) pending-bot check for `dispatch.ts`:
 * - `'choosing'`: returns the first bot that hasn't submitted its twist yet.
 * - `'reveal'`: advances ONLY when all players are bots (so humans can enjoy reading each funny chapter!).
 * - Otherwise `null`.
 */
export function getPendingLoveStoryBotPlayerId(state: LoveStoryState): string | null {
  if (state.phase === 'choosing') {
    const pendingBot = state.players.find(
      (p) => p.isBot && state.submissions[p.id] === undefined
    );
    return pendingBot ? pendingBot.id : null;
  }
  if (state.phase === 'reveal') {
    const allBots = state.players.length > 0 && state.players.every((p) => p.isBot);
    return allBots ? state.players[0].id : null;
  }
  return null;
}

/**
 * Generates deterministic next action for pending Love Story Bot.
 */
export function getNextLoveStoryBotAction(
  state: LoveStoryState,
  rng: RngProvider = defaultBotRng
): LoveStoryAction | null {
  const actorId = getPendingLoveStoryBotPlayerId(state);
  if (!actorId) return null;

  if (state.phase === 'reveal') {
    return { type: 'NEXT_CHAPTER', playerId: actorId };
  }

  const options = state.currentChapter.options;
  const r = Math.min(0.9999999, Math.max(0, Number.isFinite(rng.nextFloat()) ? rng.nextFloat() : 0));
  const chosen = options[Math.floor(r * options.length)] ?? options[0];

  return {
    type: 'SUBMIT_TWIST',
    playerId: actorId,
    optionId: chosen.id,
  };
}
