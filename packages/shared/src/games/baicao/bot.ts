import { getBaiCaoDealer } from './engine.js';
import type { BaiCaoAction, BaiCaoState } from './types.js';

const BOT_BET_OPTIONS = [20, 50, 100] as const;

/**
 * Computes the next action for any pending Bot player in Bài Cào, or null if waiting on humans / showdown.
 * - During 'betting' (Cào Cái): picks a sensible affordable bet for the next unbet Bot.
 * - During 'peeling': smoothly reveals all 3 cards for the next Bot who hasn't revealed yet.
 */
export function getNextBaiCaoBotAction(state: BaiCaoState): BaiCaoAction | null {
  if (state.phase === 'showdown') {
    return null;
  }

  if (state.phase === 'betting') {
    const dealer = getBaiCaoDealer(state);
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.isBot && p.id !== dealer.id && !p.hasPlacedBet) {
        const pickIdx = (state.handNumber + i) % BOT_BET_OPTIONS.length;
        const desired = BOT_BET_OPTIONS[pickIdx];
        const amount = Math.min(p.chips, Math.max(20, desired));
        return {
          type: 'PLACE_BET',
          playerId: p.id,
          amount,
        };
      }
    }
    return null;
  }

  if (state.phase === 'peeling') {
    for (const p of state.players) {
      if (p.isBot && p.revealedCount < 3) {
        return {
          type: 'REVEAL_ALL',
          playerId: p.id,
        };
      }
    }
    return null;
  }

  return null;
}
