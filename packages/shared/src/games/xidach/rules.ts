import type {
  XiDachCardInfo,
  XiDachHandEval,
  XiDachRankLabel,
  XiDachSuitSymbol,
} from './types.js';

export const XIDACH_RANK_LABELS: readonly XiDachRankLabel[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
] as const;

export const XIDACH_SUIT_SYMBOLS: readonly XiDachSuitSymbol[] = [
  '♠',
  '♣',
  '♦',
  '♥',
] as const;

export const XIDACH_PLAYER_MIN_STAND = 16;
export const XIDACH_DEALER_MIN_STAND = 15;
export const XIDACH_MAX_CARDS = 5;

export function isValidXiDachCardId(cardId: number): boolean {
  return Number.isInteger(cardId) && cardId >= 0 && cardId <= 51;
}

export function makeXiDachCardId(rank: number, suit: number): number {
  return rank * 4 + suit;
}

/**
 * Returns rank index: 0 = 'A', 1 = '2', ..., 9 = '10', 10 = 'J', 11 = 'Q', 12 = 'K'.
 */
export function getXiDachCardRank(cardId: number): number {
  return Math.floor(cardId / 4);
}

/**
 * Returns suit index: 0 = '♠', 1 = '♣', 2 = '♦', 3 = '♥'.
 */
export function getXiDachCardSuit(cardId: number): number {
  return cardId % 4;
}

export function formatXiDachCardLabel(cardId: number): string {
  if (!isValidXiDachCardId(cardId)) return '?';
  return `${XIDACH_RANK_LABELS[getXiDachCardRank(cardId)]}${XIDACH_SUIT_SYMBOLS[getXiDachCardSuit(cardId)]}`;
}

export function getXiDachCardInfo(cardId: number): XiDachCardInfo {
  const rank = getXiDachCardRank(cardId);
  const suit = getXiDachCardSuit(cardId);
  const rankLabel = XIDACH_RANK_LABELS[rank] ?? 'A';
  const suitSymbol = XIDACH_SUIT_SYMBOLS[suit] ?? '♠';
  return {
    id: cardId,
    rank,
    suit,
    rankLabel,
    suitSymbol,
    label: `${rankLabel}${suitSymbol}`,
    isRed: suit === 2 || suit === 3,
    isAce: rank === 0,
  };
}

function getNonAceCardValue(rank: number): number {
  if (rank === 0) return 0;
  if (rank >= 9) return 10; // 10, J, Q, K
  return rank + 1; // 2..9
}

/**
 * Evaluates a Vietnamese Xì Dách hand:
 * - Xì Bàng: 2 cards, both Aces (A-A) -> tier 5, x2
 * - Xì Dách: 2 cards, 1 Ace + 1 ten-value card (10/J/Q/K) -> tier 4, x2
 * - Dynamic Aces:
 *   - 2-3 cards: each Ace can be 11, 10, or 1 to maximize total <= 21
 *   - 4-5 cards: Aces count as 1 (traditional VN Xì Dách Ngũ Linh rule)
 * - Ngũ Linh: 5 cards with total <= 21 -> tier 3, x2 (lower total beats higher total!)
 * - Normal: total <= 21 -> tier 2, x1
 * - Quắc (Bust): total > 21 -> tier 0, x0
 */
export function evaluateXiDachHand(cardIds: readonly number[]): XiDachHandEval {
  const count = cardIds.length;
  if (count === 0) {
    return {
      rank: 'normal',
      tier: 2,
      score: 0,
      isSoft: false,
      multiplier: 1,
      label: '0 điểm',
    };
  }

  let aceCount = 0;
  let nonAceSum = 0;
  let tenCardCount = 0;

  for (const cid of cardIds) {
    const rank = getXiDachCardRank(cid);
    if (rank === 0) {
      aceCount++;
    } else {
      const val = getNonAceCardValue(rank);
      nonAceSum += val;
      if (val === 10) tenCardCount++;
    }
  }

  // 1. Xì Bàng (A-A)
  if (count === 2 && aceCount === 2) {
    return {
      rank: 'xi_bang',
      tier: 5,
      score: 21,
      isSoft: true,
      multiplier: 2,
      label: '🔥 XÌ BÀNG!',
    };
  }

  // 2. Xì Dách (A + 10/J/Q/K)
  if (count === 2 && aceCount === 1 && tenCardCount === 1) {
    return {
      rank: 'xi_dach',
      tier: 4,
      score: 21,
      isSoft: true,
      multiplier: 2,
      label: '⚡ XÌ DÁCH!',
    };
  }

  // 3. Dynamic Ace calculation
  let bestScore: number;
  let isSoft = false;

  if (count >= 4 || aceCount === 0) {
    // 4-5 cards: Aces count as 1
    bestScore = nonAceSum + aceCount;
    isSoft = false;
  } else {
    // 2-3 cards: each Ace can be 11, 10, or 1
    const options = [11, 10, 1];
    let bestUnderOrEqual = -1;
    let bestUnderIsSoft = false;
    let lowestOver = Infinity;

    const search = (idx: number, acc: number, softUsed: boolean) => {
      if (idx === aceCount) {
        if (acc <= 21) {
          if (acc > bestUnderOrEqual) {
            bestUnderOrEqual = acc;
            bestUnderIsSoft = softUsed;
          }
        } else if (acc < lowestOver) {
          lowestOver = acc;
        }
        return;
      }
      for (const val of options) {
        search(idx + 1, acc + val, softUsed || val > 1);
      }
    };

    search(0, nonAceSum, false);

    if (bestUnderOrEqual >= 0) {
      bestScore = bestUnderOrEqual;
      isSoft = bestUnderIsSoft;
    } else {
      bestScore = lowestOver;
      isSoft = false;
    }
  }

  // 4. Quắc (Bust)
  if (bestScore > 21) {
    return {
      rank: 'bust',
      tier: 0,
      score: bestScore,
      isSoft: false,
      multiplier: 0,
      label: `💥 QUẮC (${bestScore})`,
    };
  }

  // 5. Ngũ Linh (5 cards with total <= 21)
  if (count === 5) {
    return {
      rank: 'ngu_linh',
      tier: 3,
      score: bestScore,
      isSoft: false,
      multiplier: 2,
      label: `🌟 NGŨ LINH (${bestScore})`,
    };
  }

  // 6. Normal hand
  return {
    rank: 'normal',
    tier: 2,
    score: bestScore,
    isSoft,
    multiplier: 1,
    label: `✨ ${bestScore} điểm`,
  };
}

export function canXiDachPlayerStand(
  cardIds: readonly number[],
  isDealer: boolean
): boolean {
  const ev = evaluateXiDachHand(cardIds);
  if (ev.rank === 'xi_bang' || ev.rank === 'xi_dach' || ev.rank === 'ngu_linh') {
    return true;
  }
  if (ev.rank === 'bust') return false;
  const minScore = isDealer ? XIDACH_DEALER_MIN_STAND : XIDACH_PLAYER_MIN_STAND;
  return ev.score >= minScore;
}

export interface XiDachCompareResult {
  outcome: 'win' | 'lose' | 'push'; // from Nhà Con (player) perspective
  multiplier: number; // payout multiplier (0 on push, 1 normal, 2 special)
}

/**
 * Compares Nhà Con (`playerEval`) vs Nhà Cái (`dealerEval`) under authentic Vietnamese Xì Dách rules:
 * - Xì Bàng > Xì Dách > Ngũ Linh > Normal (21..15) > Quắc
 * - Both Quắc -> Push (Hòa)
 * - Both Ngũ Linh -> lower total wins! Equal -> Push
 * - Both Xì Bàng or both Xì Dách -> Push
 */
export function compareXiDachHands(
  playerEval: XiDachHandEval,
  dealerEval: XiDachHandEval
): XiDachCompareResult {
  // Both busted -> Push (Hòa)
  if (playerEval.rank === 'bust' && dealerEval.rank === 'bust') {
    return { outcome: 'push', multiplier: 0 };
  }

  // Only player busted -> Dealer wins
  if (playerEval.rank === 'bust') {
    return {
      outcome: 'lose',
      multiplier: Math.max(1, dealerEval.multiplier),
    };
  }

  // Only dealer busted -> Player wins
  if (dealerEval.rank === 'bust') {
    return {
      outcome: 'win',
      multiplier: Math.max(1, playerEval.multiplier),
    };
  }

  // Higher rank tier wins
  if (playerEval.tier !== dealerEval.tier) {
    if (playerEval.tier > dealerEval.tier) {
      return { outcome: 'win', multiplier: Math.max(1, playerEval.multiplier) };
    }
    return { outcome: 'lose', multiplier: Math.max(1, dealerEval.multiplier) };
  }

  // Same tier
  if (playerEval.rank === 'xi_bang' || playerEval.rank === 'xi_dach') {
    return { outcome: 'push', multiplier: 0 };
  }

  if (playerEval.rank === 'ngu_linh') {
    // Lower Ngũ Linh total beats higher Ngũ Linh total!
    if (playerEval.score < dealerEval.score) {
      return { outcome: 'win', multiplier: 2 };
    }
    if (playerEval.score > dealerEval.score) {
      return { outcome: 'lose', multiplier: 2 };
    }
    return { outcome: 'push', multiplier: 0 };
  }

  // Both normal: higher score wins
  if (playerEval.score > dealerEval.score) {
    return { outcome: 'win', multiplier: 1 };
  }
  if (playerEval.score < dealerEval.score) {
    return { outcome: 'lose', multiplier: 1 };
  }
  return { outcome: 'push', multiplier: 0 };
}
