import type { SimonPadColor, SimonSaysAction, SimonSaysState } from './types.js';

function deterministicRoll(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10_000) / 10_000;
}

/** Exact O(1) pending-bot helper for `dispatch.ts`. */
export function getPendingSimonSaysBotPlayerId(state: SimonSaysState): string | null {
  if (state.phase !== 'playing') return null;
  const active = state.players[state.currentPlayerIndex];
  if (!active || !active.isBot || active.eliminated) return null;
  return active.id;
}

/**
 * Turn-based Simon Says Bot AI:
 * - Reproduces early sequences accurately (rounds 1–5) for a fun fair duel.
 * - Introduces realistic human-like slip probability on very long rounds (>= 8)
 *   so human players have an exciting, winnable showdown and Bot-vs-Bot finishes cleanly.
 */
export function getNextSimonSaysBotAction(state: SimonSaysState): SimonSaysAction | null {
  const botId = getPendingSimonSaysBotPlayerId(state);
  if (!botId) return null;

  const roll = deterministicRoll(
    `${state.round}|${state.sequence.join(',')}|${botId}|${state.turnCount}`
  );

  // Realistic escalating slip curve on deep sequences (round >= 8 => 10+ notes!)
  let failChance = 0;
  if (state.round === 6) failChance = 0.06;
  else if (state.round === 7) failChance = 0.12;
  else if (state.round === 8) failChance = 0.25;
  else if (state.round === 9) failChance = 0.42;
  else if (state.round === 10) failChance = 0.6;
  else if (state.round >= 11) failChance = 0.78;

  if (roll < failChance) {
    const lastPad = state.sequence[state.sequence.length - 1] ?? 0;
    const wrongPad = ((lastPad + 1) % 4) as SimonPadColor;
    return { type: 'FAIL_SEQUENCE', playerId: botId, wrongPad };
  }

  return { type: 'COMPLETE_ROUND_SEQUENCE', playerId: botId };
}
