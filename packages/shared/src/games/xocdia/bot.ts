import { sumXocDiaBets } from './engine.js';
import type { RngProvider, XocDiaAction, XocDiaSpotId, XocDiaState } from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * Exact O(1) pending-bot detector for `dispatch.ts` and `pendingBot.test.ts`.
 * - In `'betting'`: returns first bot in `state.players` that has NOT confirmed yet.
 * - In `'result'`: advances automatically ONLY when ALL players are bots so humans
 *   can always admire every porcelain bowl reveal & payout!
 */
export function getPendingXocDiaBotPlayerId(state: XocDiaState): string | null {
  if (!state || state.phase === 'game_over') {
    return null;
  }

  if (state.phase === 'betting') {
    const pendingBot = state.players.find((p) => p.isBot && !p.confirmed);
    return pendingBot ? pendingBot.id : null;
  }

  if (state.phase === 'result') {
    if (state.players.length > 0 && state.players.every((p) => p.isBot)) {
      return state.players[0].id;
    }
    return null;
  }

  return null;
}

export function getNextXocDiaBotAction(
  state: XocDiaState,
  rng: RngProvider = defaultBotRng
): XocDiaAction | null {
  const botId = getPendingXocDiaBotPlayerId(state);
  if (!botId) {
    return null;
  }

  if (state.phase === 'result') {
    return {
      type: 'NEXT_ROUND',
      playerId: botId,
    };
  }

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const alreadyStaked = sumXocDiaBets(bot.bets);
  if (alreadyStaked === 0 && bot.balance >= 50) {
    const roll = rng.nextFloat();
    let spot: XocDiaSpotId;
    if (roll < 0.42) {
      spot = 'chan';
    } else if (roll < 0.84) {
      spot = 'le';
    } else if (roll < 0.9) {
      spot = 'three_red';
    } else if (roll < 0.96) {
      spot = 'three_white';
    } else if (roll < 0.98) {
      spot = 'four_red';
    } else {
      spot = 'four_white';
    }

    const desiredChip = bot.balance >= 250 && rng.nextFloat() < 0.35 ? 250 : bot.balance >= 100 ? 100 : 50;
    const amount = Math.min(desiredChip, bot.balance);

    return {
      type: 'PLACE_BET',
      playerId: botId,
      spot,
      amount,
    };
  }

  return {
    type: 'CONFIRM_AND_SHAKE',
    playerId: botId,
  };
}
