import type { NonogramAction, NonogramState, RngProvider } from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * Exact O(1) pending-bot detector for `dispatch.ts` and `pendingBot.test.ts`.
 * Returns active bot's id ONLY when `phase === 'playing'` and `active.isBot === true`.
 */
export function getPendingNonogramBotPlayerId(state: NonogramState): string | null {
  if (!state || state.phase !== 'playing') {
    return null;
  }
  const active = state.players[state.currentTurnIndex];
  return active && active.isBot ? active.id : null;
}

export function getNextNonogramBotAction(
  state: NonogramState,
  rng: RngProvider = defaultBotRng
): NonogramAction | null {
  const botId = getPendingNonogramBotPlayerId(state);
  if (!botId) {
    return null;
  }

  // Remove any wrongly filled cell first
  const wrongFillIdx = state.cells.findIndex(
    (cell, idx) => state.currentPuzzle.solution[idx] === 0 && cell === 1
  );
  if (wrongFillIdx >= 0) {
    return {
      type: 'TOGGLE_CELL',
      playerId: botId,
      index: wrongFillIdx,
      mode: 'fill',
    };
  }

  // Collect all remaining target cells to fill
  const missingIndices: number[] = [];
  for (let i = 0; i < state.currentPuzzle.solution.length; i += 1) {
    if (state.currentPuzzle.solution[i] === 1 && state.cells[i] !== 1) {
      missingIndices.push(i);
    }
  }

  if (missingIndices.length === 0) {
    return {
      type: 'COMPLETE_PUZZLE',
      playerId: botId,
    };
  }

  // Pick a random missing target pixel for natural-looking Picross solving
  const pickIdx =
    missingIndices[Math.floor(rng.nextFloat() * missingIndices.length) % missingIndices.length];

  return {
    type: 'TOGGLE_CELL',
    playerId: botId,
    index: pickIdx,
    mode: 'fill',
  };
}
