import type { RngProvider, VietRiddlesAction, VietRiddlesState } from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * Exact O(1) pending-bot detector for `dispatch.ts` and `pendingBot.test.ts`.
 * Returns active bot's id ONLY when `phase === 'playing'` and `active.isBot === true`.
 */
export function getPendingVietRiddlesBotPlayerId(state: VietRiddlesState): string | null {
  if (!state || state.phase !== 'playing') {
    return null;
  }
  const active = state.players[state.currentTurnIndex];
  return active && active.isBot ? active.id : null;
}

export function getNextVietRiddlesBotAction(
  state: VietRiddlesState,
  rng: RngProvider = defaultBotRng
): VietRiddlesAction | null {
  const botId = getPendingVietRiddlesBotPlayerId(state);
  if (!botId) {
    return null;
  }

  const roll = rng.nextFloat();

  // Occasionally trigger 50/50 lifeline for lively realism
  if (!state.fiftyFiftyUsedThisRound && roll < 0.16) {
    return {
      type: 'USE_FIFTY_FIFTY',
      playerId: botId,
    };
  }

  const available = ([0, 1, 2, 3] as const).filter(
    (idx) => !state.eliminatedIndices.includes(idx)
  );
  const answerIdx = state.currentRiddle.answerIndex;

  // ~78% clever accuracy (higher when 50/50 already used!)
  const accuracyThreshold = state.fiftyFiftyUsedThisRound ? 0.88 : 0.76;
  if (rng.nextFloat() < accuracyThreshold) {
    return {
      type: 'SUBMIT_ANSWER',
      playerId: botId,
      optionIndex: answerIdx,
    };
  }

  const wrongPool = available.filter((i) => i !== answerIdx);
  const picked =
    wrongPool.length > 0
      ? wrongPool[Math.floor(rng.nextFloat() * wrongPool.length) % wrongPool.length]
      : answerIdx;

  return {
    type: 'SUBMIT_ANSWER',
    playerId: botId,
    optionIndex: picked,
  };
}
