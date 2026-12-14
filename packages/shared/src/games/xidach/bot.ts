import {
  XIDACH_DEALER_MIN_STAND,
  XIDACH_PLAYER_MIN_STAND,
  evaluateXiDachHand,
} from './rules.js';
import type { XiDachAction, XiDachState } from './types.js';

/**
 * Deterministic, smart, stall-free Xì Dách Bot AI:
 * - Betting: picks sensible bet scaled to chip stack with gentle deterministic variety.
 * - Nhà Con: hits below 16, chases Ngũ Linh on 4-card 16-17, hits soft 16, stands safely at 18+.
 * - Nhà Cái: hits below 15; stands immediately if all Nhà Con busted; otherwise aims for 17+
 *   (or chases Ngũ Linh on 4-card 17 / upgrades soft 17) then reveals & settles!
 */
export function getNextXiDachBotAction(state: XiDachState): XiDachAction | null {
  if (state.phase === 'round_over') return null;

  if (state.phase === 'betting') {
    for (let i = 0; i < state.players.length; i++) {
      if (i === state.dealerIndex) continue;
      const p = state.players[i];
      if (p.isBot && !p.betConfirmed) {
        const maxAllowed = Math.min(state.settings.maxBet, p.chips);
        const minAllowed = Math.min(state.settings.minBet, p.chips);
        let desired = state.settings.defaultBet;

        const mood = (state.round + i) % 3;
        if (p.chips >= 1200) {
          desired = mood === 0 ? 100 : mood === 1 ? 50 : 100;
        } else if (p.chips >= 400) {
          desired = mood === 0 ? 50 : mood === 1 ? 50 : 20;
        } else {
          desired = 20;
        }

        const amount = Math.max(minAllowed, Math.min(maxAllowed, desired));
        return { type: 'PLACE_BET', playerId: p.id, amount };
      }
    }
    return null;
  }

  if (state.phase === 'player_turns') {
    const actor = state.players[state.currentPlayerIndex];
    if (!actor || !actor.isBot || actor.stood || actor.busted) return null;

    const ev = evaluateXiDachHand(actor.hand);

    // Must hit if below 16 (chưa đủ tuổi)
    if (ev.score < XIDACH_PLAYER_MIN_STAND) {
      return { type: 'HIT', playerId: actor.id };
    }

    // Strategically chase Ngũ Linh when holding 4 cards at 16 or 17!
    if (actor.hand.length === 4 && ev.score <= 17) {
      return { type: 'HIT', playerId: actor.id };
    }

    // Risk-free upgrade on soft 16 (Ace counted as 10/11)
    if (ev.isSoft && ev.score === 16 && actor.hand.length < 4) {
      return { type: 'HIT', playerId: actor.id };
    }

    // Stand safely at 16+ hard (2-3 cards) or 18+
    return { type: 'STAND', playerId: actor.id };
  }

  if (state.phase === 'dealer_turn') {
    const dealer = state.players[state.dealerIndex];
    if (!dealer || !dealer.isBot || dealer.stood || dealer.busted) return null;

    const ev = evaluateXiDachHand(dealer.hand);

    // Must hit if below 15 (Nhà Cái chưa đủ tuổi)
    if (ev.score < XIDACH_DEALER_MIN_STAND) {
      return { type: 'HIT', playerId: dealer.id };
    }

    const livePlayers = state.players.filter(
      (p, idx) => idx !== state.dealerIndex && !p.busted
    );

    // If every Nhà Con already busted, reveal immediately once >= 15!
    if (livePlayers.length === 0) {
      return { type: 'REVEAL_ALL', playerId: dealer.id };
    }

    // Dealer aims for 17+ to pressure table
    if (ev.score <= 16) {
      return { type: 'HIT', playerId: dealer.id };
    }

    // Chase Ngũ Linh on 4-card 17 or upgrade soft 17
    if (ev.score === 17 && (dealer.hand.length === 4 || ev.isSoft)) {
      return { type: 'HIT', playerId: dealer.id };
    }

    return { type: 'REVEAL_ALL', playerId: dealer.id };
  }

  return null;
}
