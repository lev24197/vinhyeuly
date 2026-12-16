import type { RngProvider, TypingLoveAction, TypingLoveState } from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * Exact O(1) pending-bot detector for `dispatch.ts` and `pendingBot.test.ts`.
 * Returns active bot's id ONLY when `phase === 'playing'` and `active.isBot === true`.
 */
export function getPendingTypingLoveBotPlayerId(state: TypingLoveState): string | null {
  if (!state || state.phase !== 'playing') {
    return null;
  }
  const active = state.players[state.currentTurnIndex];
  return active && active.isBot ? active.id : null;
}

export function getNextTypingLoveBotAction(
  state: TypingLoveState,
  rng: RngProvider = defaultBotRng
): TypingLoveAction | null {
  const botId = getPendingTypingLoveBotPlayerId(state);
  if (!botId) {
    return null;
  }

  const roll = rng.nextFloat();
  if (roll > 0.92) {
    return {
      type: 'SKIP_QUOTE',
      playerId: botId,
    };
  }

  // Realistic human-paced couple speed (5.8s..12.8s) and 0..2 mistakes
  const wordCount = Math.max(5, state.currentQuote.words.length);
  const perWordMs = 720 + Math.floor(rng.nextFloat() * 650);
  const elapsedMs = Math.round(wordCount * perWordMs);
  const mistakes = roll < 0.65 ? 0 : roll < 0.85 ? 1 : 2;

  return {
    type: 'COMPLETE_QUOTE',
    playerId: botId,
    elapsedMs,
    mistakes,
  };
}
