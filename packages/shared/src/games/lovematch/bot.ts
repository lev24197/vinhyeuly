import type { LoveMatchAction, LoveMatchState } from './types.js';

/**
 * Exact O(1) helper for dispatch.ts `getPendingBotPlayerId`.
 */
export function getPendingLoveMatchBotPlayerId(state: LoveMatchState): string | null {
  if (state.phase === 'game_over') return null;

  if (state.phase === 'answering') {
    const waitingBot = state.players.find(
      (p) => p.isBot && state.submissions[p.id] === undefined
    );
    return waitingBot ? waitingBot.id : null;
  }

  if (state.phase === 'reveal') {
    // Only auto-advance 'reveal' when there are no human players (Bot-vs-Bot stress tests)
    // so humans always have time to enjoy the dramatic reveal card!
    const hasHuman = state.players.some((p) => !p.isBot);
    if (!hasHuman && state.players[0]?.isBot) {
      return state.players[0].id;
    }
    return null;
  }

  return null;
}

export function getNextLoveMatchBotAction(state: LoveMatchState): LoveMatchAction | null {
  const botId = getPendingLoveMatchBotPlayerId(state);
  if (!botId) return null;

  if (state.phase === 'reveal') {
    return { type: 'NEXT_ROUND', playerId: botId };
  }

  const optCount = Math.max(1, state.currentPrompt.options.length);
  // Deterministic personality-flavored pick based on prompt id + bot id + round
  let hash = state.currentRound * 31;
  for (let i = 0; i < state.currentPrompt.id.length; i++) {
    hash = (hash * 33 + state.currentPrompt.id.charCodeAt(i)) >>> 0;
  }
  for (let i = 0; i < botId.length; i++) {
    hash = (hash * 17 + botId.charCodeAt(i)) >>> 0;
  }
  // Slight sweet affinity bias so couple bot matches feel warm & fun
  const optionIndex = hash % optCount;

  return {
    type: 'SUBMIT_CHOICE',
    playerId: botId,
    optionIndex,
  };
}
