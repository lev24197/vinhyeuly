import { getTaiXiuTotalBet } from './engine.js';
import type { TaiXiuAction, TaiXiuBetOption, TaiXiuState } from './types.js';

/**
 * Deterministic Bot AI for Tài Xỉu 3D:
 * - Reads recent history streak (bridges/alternates Tài vs Xỉu) and occasionally sprinkles a side bet on Chẵn/Lẻ or Bộ Ba.
 */
export function getNextTaiXiuBotAction(state: TaiXiuState): TaiXiuAction | null {
  if (state.phase !== 'betting') {
    return null;
  }

  for (let idx = 0; idx < state.players.length; idx++) {
    const bot = state.players[idx];
    if (!bot.isBot || bot.ready) continue;

    const total = getTaiXiuTotalBet(bot.bets);
    if (total === 0 && bot.chips >= state.settings.minBet) {
      const lastRes = state.history[0]?.result;
      const primaryOpt: TaiXiuBetOption =
        (state.roundNumber + idx) % 2 === 0
          ? lastRes === 'xiu'
            ? 'tai'
            : 'xiu'
          : lastRes === 'tai'
          ? 'tai'
          : 'xiu';
      const amount = Math.min(
        bot.chips,
        state.settings.maxBetPerOption,
        Math.max(state.settings.minBet, 50)
      );
      return {
        type: 'place_bet',
        playerId: bot.id,
        option: primaryOpt,
        amount,
      };
    }

    // Optional fun side bet on Chẵn/Lẻ/Triple on every 3rd round if chips allow
    if (
      total > 0 &&
      bot.bets.chan === 0 &&
      bot.bets.le === 0 &&
      bot.bets.triple === 0 &&
      (state.roundNumber + idx) % 3 === 0 &&
      bot.chips >= 20
    ) {
      const sideOpt: TaiXiuBetOption =
        (state.roundNumber + idx) % 6 === 0
          ? 'triple'
          : (state.roundNumber + idx) % 2 === 0
          ? 'chan'
          : 'le';
      return {
        type: 'place_bet',
        playerId: bot.id,
        option: sideOpt,
        amount: Math.min(bot.chips, 20),
      };
    }

    return {
      type: 'ready_roll',
      playerId: bot.id,
    };
  }

  return null;
}
