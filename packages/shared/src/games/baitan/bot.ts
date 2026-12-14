import {
  canAttackBaiTanWithCard,
  canDefendBaiTanCard,
  getBaiTanCardRank,
  getBaiTanCardSuit,
} from './rules.js';
import type { BaiTanAction, BaiTanState } from './types.js';

/**
 * Smart, deterministic, stall-free Bài Tấn Bot AI:
 * - Attacking: opens with lowest non-trump card (preferring duplicate ranks for follow-up chains);
 *   chains low non-trump matching ranks after defenses, conserves high trumps while deck > 0, and cleanly calls END_BOUT.
 * - Defending: defends with cheapest legal card (non-trump before trump), avoids burning Ace of Trumps on tiny
 *   early 1-card attacks, and cleanly calls TAKE_CARDS when unable to defend.
 */
export function getNextBaiTanBotAction(state: BaiTanState): BaiTanAction | null {
  if (state.phase === 'round_over') return null;

  if (state.phase === 'attacking') {
    const attacker = state.players[state.attackerIndex];
    const defender = state.players[state.defenderIndex];
    if (!attacker || !attacker.isBot) return null;

    if (state.tablePairs.length === 0) {
      if (attacker.hand.length === 0) return null;

      // Count rank frequencies so Bot prefers leading a low non-trump rank with duplicates (combo chain!)
      const rankFreq = new Map<number, number>();
      for (const cid of attacker.hand) {
        const r = getBaiTanCardRank(cid);
        rankFreq.set(r, (rankFreq.get(r) ?? 0) + 1);
      }

      const sortedCandidates = [...attacker.hand].sort((a, b) => {
        const aTrump = getBaiTanCardSuit(a) === state.trumpSuit ? 1 : 0;
        const bTrump = getBaiTanCardSuit(b) === state.trumpSuit ? 1 : 0;
        if (aTrump !== bTrump) return aTrump - bTrump;

        const aRank = getBaiTanCardRank(a);
        const bRank = getBaiTanCardRank(b);
        const aScore = aRank - ((rankFreq.get(aRank) ?? 1) > 1 ? 1.5 : 0);
        const bScore = bRank - ((rankFreq.get(bRank) ?? 1) > 1 ? 1.5 : 0);
        return aScore - bScore || a - b;
      });

      return {
        type: 'ATTACK_CARD',
        playerId: attacker.id,
        cardId: sortedCandidates[0],
      };
    }

    // Follow-up attack after defender defended previous card(s)
    const legalFollowUps = attacker.hand.filter((cid) =>
      canAttackBaiTanWithCard(
        cid,
        state.tablePairs,
        defender.hand.length,
        state.settings.maxAttacksPerBout
      )
    );

    if (legalFollowUps.length === 0) {
      return { type: 'END_BOUT', playerId: attacker.id };
    }

    // Sort cheapest non-trump first
    legalFollowUps.sort((a, b) => {
      const aTrump = getBaiTanCardSuit(a) === state.trumpSuit ? 1 : 0;
      const bTrump = getBaiTanCardSuit(b) === state.trumpSuit ? 1 : 0;
      if (aTrump !== bTrump) return aTrump - bTrump;
      return getBaiTanCardRank(a) - getBaiTanCardRank(b);
    });

    const best = legalFollowUps[0];
    const isTrump = getBaiTanCardSuit(best) === state.trumpSuit;
    const rank = getBaiTanCardRank(best);

    // Conserve high trumps (J/Q/K/A) during mid-game when deck still has plenty of cards
    if (isTrump && rank >= 9 && state.deck.length > 4 && attacker.hand.length > 2) {
      return { type: 'END_BOUT', playerId: attacker.id };
    }

    return {
      type: 'ATTACK_CARD',
      playerId: attacker.id,
      cardId: best,
    };
  }

  if (state.phase === 'defending') {
    const defender = state.players[state.defenderIndex];
    if (!defender || !defender.isBot) return null;

    const openPair = state.tablePairs[state.tablePairs.length - 1];
    if (!openPair || openPair.defenseCard !== null) return null;

    const legalDefenses = defender.hand.filter((cid) =>
      canDefendBaiTanCard(cid, openPair.attackCard, state.trumpSuit)
    );

    if (legalDefenses.length === 0) {
      return { type: 'TAKE_CARDS', playerId: defender.id };
    }

    // Pick cheapest legal defense (non-trump before trump, lowest rank first)
    legalDefenses.sort((a, b) => {
      const aTrump = getBaiTanCardSuit(a) === state.trumpSuit ? 1 : 0;
      const bTrump = getBaiTanCardSuit(b) === state.trumpSuit ? 1 : 0;
      if (aTrump !== bTrump) return aTrump - bTrump;
      return getBaiTanCardRank(a) - getBaiTanCardRank(b);
    });

    const cheapest = legalDefenses[0];
    const isCheapestTrump = getBaiTanCardSuit(cheapest) === state.trumpSuit;
    const cheapestRank = getBaiTanCardRank(cheapest);
    const attackRank = getBaiTanCardRank(openPair.attackCard);

    // Strategic conservation: don't burn Ace of Trumps on a tiny early 1-card attack!
    if (
      isCheapestTrump &&
      cheapestRank === 12 &&
      attackRank <= 4 &&
      state.deck.length >= 12 &&
      state.tablePairs.length === 1 &&
      defender.hand.length <= 7
    ) {
      return { type: 'TAKE_CARDS', playerId: defender.id };
    }

    return {
      type: 'DEFEND_CARD',
      playerId: defender.id,
      cardId: cheapest,
    };
  }

  return null;
}
