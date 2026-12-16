import {
  COLOR_MATCH_COLOR_IDS,
  getDecoyColorId,
  getExpectedColorId,
} from './engine.js';
import type { ColorMatchAction, ColorMatchState, RngProvider } from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * Exact O(1) pending-bot detector for `dispatch.ts` and `pendingBot.test.ts`.
 * Returns active bot's id ONLY when `phase === 'playing'` and `active.isBot === true`.
 */
export function getPendingColorMatchBotPlayerId(state: ColorMatchState): string | null {
  if (!state || state.phase !== 'playing') {
    return null;
  }
  const active = state.players[state.currentTurnIndex];
  return active && active.isBot ? active.id : null;
}

export function getNextColorMatchBotAction(
  state: ColorMatchState,
  rng: RngProvider = defaultBotRng
): ColorMatchAction | null {
  const botId = getPendingColorMatchBotPlayerId(state);
  if (!botId) {
    return null;
  }

  const expected = getExpectedColorId(state.currentCard);
  const decoy = getDecoyColorId(state.currentCard);
  const roll = rng.nextFloat();

  // ~82% sharp reflex, ~14% realistic Stroop trap slip when tricky, ~4% mis-tap
  let chosen = expected;
  if (roll >= 0.82 && roll < 0.96 && state.currentCard.isTricky) {
    chosen = decoy;
  } else if (roll >= 0.96) {
    const others = COLOR_MATCH_COLOR_IDS.filter((c) => c !== expected);
    chosen = others[Math.floor(rng.nextFloat() * others.length) % others.length] ?? expected;
  }

  return {
    type: 'SUBMIT_COLOR',
    playerId: botId,
    colorId: chosen,
  };
}
