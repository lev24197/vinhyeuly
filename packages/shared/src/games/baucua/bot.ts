import { getBauCuaTotalBet } from './engine.js';
import type { BauCuaAction, BauCuaState, BauCuaSymbol } from './types.js';

/**
 * Deterministic Bot AI for Bầu Cua Tôm Cá:
 * - Picks 1–2 favorite doors based on round & seat index (favoring hot/cold variety)
 * - Places affordable bets, then clicks `ready_roll` cleanly.
 */
export function getNextBauCuaBotAction(state: BauCuaState): BauCuaAction | null {
  if (state.phase !== 'betting') {
    return null;
  }

  for (let idx = 0; idx < state.players.length; idx++) {
    const bot = state.players[idx];
    if (!bot.isBot || bot.ready) continue;

    const totalBet = getBauCuaTotalBet(bot.bets);
    const activeDoors = ([0, 1, 2, 3, 4, 5] as BauCuaSymbol[]).filter(
      (s) => (bot.bets[s] ?? 0) > 0
    ).length;

    const desiredDoors = (state.roundNumber + idx) % 2 === 0 ? 2 : 1;

    if (activeDoors < desiredDoors && bot.chips >= state.settings.minBet) {
      const symbol = ((state.roundNumber * 5 + idx * 3 + activeDoors * 2) % 6) as BauCuaSymbol;
      const desiredAmt = activeDoors === 0 ? 50 : 20;
      const doorHeadroom = state.settings.maxBetPerDoor - (bot.bets[symbol] ?? 0);
      const amount = Math.min(bot.chips, doorHeadroom, Math.max(state.settings.minBet, desiredAmt));
      if (amount > 0) {
        return {
          type: 'place_bet',
          playerId: bot.id,
          symbol,
          amount,
        };
      }
    }

    if (totalBet > 0 || bot.chips < state.settings.minBet) {
      return {
        type: 'ready_roll',
        playerId: bot.id,
      };
    }
  }

  return null;
}
