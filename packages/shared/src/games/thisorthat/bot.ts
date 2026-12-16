import type {
  RngProvider,
  ThisOrThatAction,
  ThisOrThatSide,
  ThisOrThatState,
} from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * O(1) pending-bot detector matching `pendingBot.test.ts` and `dispatch.ts` parity.
 * - In `'choosing'`: returns the first bot in `state.players` who hasn't voted yet.
 * - In `'reveal'`: advances automatically ONLY when ALL players are bots so human players
 *   can always read the Reveal verdict & Sync % at their own pace.
 */
export function getPendingThisOrThatBotPlayerId(state: ThisOrThatState): string | null {
  if (!state || state.phase === 'game_over') {
    return null;
  }

  if (state.phase === 'choosing') {
    const pendingBot = state.players.find(
      (p) => p.isBot && state.submissions[p.id] === undefined
    );
    return pendingBot ? pendingBot.id : null;
  }

  if (state.phase === 'reveal') {
    if (state.players.length > 0 && state.players.every((p) => p.isBot)) {
      return state.players[0].id;
    }
    return null;
  }

  return null;
}

export function getNextThisOrThatBotAction(
  state: ThisOrThatState,
  rng: RngProvider = defaultBotRng
): ThisOrThatAction | null {
  const botId = getPendingThisOrThatBotPlayerId(state);
  if (!botId) {
    return null;
  }

  if (state.phase === 'choosing') {
    // Give the bot a fun slight bias (~58%) toward matching a human's vibe if human voted,
    // or a natural 50/50 split when choosing first — keeps solo vs-Bot lively and unpredictable!
    const otherSubmission = Object.entries(state.submissions).find(
      ([id]) => id !== botId
    )?.[1];
    let side: ThisOrThatSide;
    if (otherSubmission && rng.nextFloat() < 0.56) {
      side = otherSubmission;
    } else {
      side = rng.nextFloat() < 0.5 ? 'A' : 'B';
    }
    return {
      type: 'SUBMIT_SIDE',
      playerId: botId,
      side,
    };
  }

  if (state.phase === 'reveal') {
    return {
      type: 'NEXT_ROUND',
      playerId: botId,
    };
  }

  return null;
}
