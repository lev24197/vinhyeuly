import type { RngProvider, WordScrambleAction, WordScrambleState } from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * Exact O(1) pending-bot detector for `dispatch.ts` and `pendingBot.test.ts`.
 * Returns the active turn player's id ONLY when `phase === 'playing'` and that
 * active player is a Bot — NEVER steals a human player's active turn!
 */
export function getPendingWordScrambleBotPlayerId(state: WordScrambleState): string | null {
  if (!state || state.phase !== 'playing') {
    return null;
  }
  const active = state.players[state.currentTurnIndex];
  return active && active.isBot ? active.id : null;
}

export function getNextWordScrambleBotAction(
  state: WordScrambleState,
  rng: RngProvider = defaultBotRng
): WordScrambleAction | null {
  const botId = getPendingWordScrambleBotPlayerId(state);
  if (!botId) {
    return null;
  }

  const maxHints = Math.max(0, state.currentWord.letters.length - 1);
  const roll = rng.nextFloat();

  // Occasionally use 1 hint first for realistic pacing
  if (state.hintsUsedThisRound === 0 && maxHints > 0 && roll < 0.2) {
    return {
      type: 'USE_HINT',
      playerId: botId,
    };
  }

  // Occasionally skip a long word so matches stay competitive for humans
  if (state.currentWord.letters.length >= 7 && roll >= 0.88) {
    return {
      type: 'SKIP_WORD',
      playerId: botId,
    };
  }

  return {
    type: 'SUBMIT_GUESS',
    playerId: botId,
    guess: state.currentWord.display,
  };
}
