import { getCurrentCatTePlayer } from './engine.js';
import { canCatTeCardBeat } from './rules.js';
import type { CatTeAction, CatTeState } from './types.js';

/**
 * Deterministic, stall-free Cát Tê Bot AI:
 * - Leading Tricks 1–4: plays highest card if still needing Tồn (to avoid Chết Tùng),
 *   else plays medium-strong card while saving top card for Chưng / Trick 6.
 * - Leading Trick 5 (Chưng): leads strongest card to secure control of Trick 6 suit.
 * - Responding: plays smallest beating card to win Tồn / steal Chưng; otherwise folds lowest off-suit card.
 */
export function getNextCatTeBotAction(state: CatTeState): CatTeAction | null {
  if (state.phase === 'round_over') {
    return null;
  }

  const current = getCurrentCatTePlayer(state);
  if (!current || !current.isBot || current.eliminated || current.hand.length === 0) {
    return null;
  }

  const sortedByRank = [...current.hand].sort((a, b) => a.rank - b.rank);

  // Leading a trick (must PLAY_CARD face-up)
  if (state.trickWinningCard === null) {
    if (state.phase === 'chung_round') {
      // Trick 5 Chưng: lead highest card to try to hold Chưng and control Trick 6 suit
      const pick = sortedByRank[sortedByRank.length - 1];
      return { type: 'PLAY_CARD', playerId: current.id, cardId: pick.id };
    }

    if (!current.hasTon) {
      // Need Tồn urgently -> lead strongest card!
      const pick = sortedByRank[sortedByRank.length - 1];
      return { type: 'PLAY_CARD', playerId: current.id, cardId: pick.id };
    }

    // Already have Tồn -> lead a strong-medium card to conserve highest Ace/King for Chưng
    const pickIdx = Math.max(0, sortedByRank.length - 2);
    return { type: 'PLAY_CARD', playerId: current.id, cardId: sortedByRank[pickIdx].id };
  }

  // Responding to an existing face-up winning card
  const beatingCards = sortedByRank.filter((c) => canCatTeCardBeat(c, state.trickWinningCard));

  if (beatingCards.length > 0) {
    // In Chưng round, always steal Chưng with smallest winning card!
    if (state.phase === 'chung_round') {
      return { type: 'PLAY_CARD', playerId: current.id, cardId: beatingCards[0].id };
    }

    // In Tricks 1–4: win with smallest beating card if needing Tồn, or if not wasting an Ace unnecessarily
    const smallestWinner = beatingCards[0];
    if (!current.hasTon || state.trickNumber >= 3 || smallestWinner.rank < 12) {
      return { type: 'PLAY_CARD', playerId: current.id, cardId: smallestWinner.id };
    }
  }

  // Fold lowest-rank card (preferring singleton suits so stronger suits stay intact)
  const suitCounts = new Map<number, number>();
  for (const c of current.hand) {
    suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
  }

  let foldPick = sortedByRank[0];
  let bestFoldScore = Infinity;
  for (const c of sortedByRank) {
    const score = c.rank * 10 + (suitCounts.get(c.suit) ?? 1) * 3;
    if (score < bestFoldScore) {
      bestFoldScore = score;
      foldPick = c;
    }
  }

  return { type: 'FOLD_CARD', playerId: current.id, cardId: foldPick.id };
}
