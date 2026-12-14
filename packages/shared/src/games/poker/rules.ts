import type {
  ParsedPokerCard,
  PokerHandEvaluation,
  PokerRank,
  PokerSuit,
} from './types.js';

export const POKER_RANKS: readonly PokerRank[] = [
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
  'A',
];

export const POKER_SUITS: readonly PokerSuit[] = ['S', 'C', 'D', 'H'];

const RANK_TO_VALUE: Record<PokerRank, number> = {
  '2': 0,
  '3': 1,
  '4': 2,
  '5': 3,
  '6': 4,
  '7': 5,
  '8': 6,
  '9': 7,
  '10': 8,
  J: 9,
  Q: 10,
  K: 11,
  A: 12,
};

const VALUE_TO_VIET_RANK: readonly string[] = [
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
  'Át',
];

const SUIT_META: Record<PokerSuit, { symbol: '♠' | '♣' | '♦' | '♥'; isRed: boolean }> = {
  S: { symbol: '♠', isRed: false },
  C: { symbol: '♣', isRed: false },
  D: { symbol: '♦', isRed: true },
  H: { symbol: '♥', isRed: true },
};

export const POKER_DECK: readonly string[] = POKER_SUITS.flatMap((suit) =>
  POKER_RANKS.map((rank) => `${rank}${suit}`)
);

export function parsePokerCard(cardId: string): ParsedPokerCard {
  const normalized = cardId.trim().toUpperCase();
  const suit = normalized.slice(-1) as PokerSuit;
  const rawRank = normalized.slice(0, -1);
  const rank = (rawRank === 'T' ? '10' : rawRank) as PokerRank;

  const suitInfo = SUIT_META[suit];
  const rankValue = RANK_TO_VALUE[rank];
  if (!suitInfo || rankValue === undefined) {
    throw new Error(`Invalid Poker card id: "${cardId}"`);
  }

  return {
    id: `${rank}${suit}`,
    rank,
    rankValue,
    suit,
    suitSymbol: suitInfo.symbol,
    isRed: suitInfo.isRed,
  };
}

function rankShortLabel(rankValue: number): string {
  return POKER_RANKS[rankValue] ?? '?';
}

function rankVietLabel(rankValue: number): string {
  return VALUE_TO_VIET_RANK[rankValue] ?? '?';
}

/**
 * Compares two PokerHandEvaluations lexicographically.
 * Returns > 0 if `a` beats `b`, < 0 if `b` beats `a`, 0 for an exact split-pot tie.
 */
export function comparePokerHands(a: PokerHandEvaluation, b: PokerHandEvaluation): number {
  if (a.categoryRank !== b.categoryRank) {
    return a.categoryRank - b.categoryRank;
  }
  const len = Math.max(a.tieBreakers.length, b.tieBreakers.length);
  for (let i = 0; i < len; i++) {
    const av = a.tieBreakers[i] ?? -1;
    const bv = b.tieBreakers[i] ?? -1;
    if (av !== bv) return av - bv;
  }
  return 0;
}

/**
 * Evaluates an exact 5-card Texas Hold'em hand across all 10 official hand ranks,
 * including A-2-3-4-5 wheel straight and exact kicker tie-breakers.
 */
export function evaluateFiveCardHand(cards: ReadonlyArray<ParsedPokerCard>): PokerHandEvaluation {
  if (cards.length !== 5) {
    throw new Error(`Expected 5 cards for evaluation, got ${cards.length}.`);
  }

  const sorted = [...cards].sort((a, b) => b.rankValue - a.rankValue);
  const values = sorted.map((c) => c.rankValue);
  const cardIds = sorted.map((c) => c.id);
  const isFlush = sorted.every((c) => c.suit === sorted[0].suit);

  // Straight detection (standard 5 consecutive OR A-2-3-4-5 wheel where high card = '5' [val 3])
  const uniqueValues = Array.from(new Set(values));
  let isStraight = false;
  let straightHigh = -1;
  if (uniqueValues.length === 5) {
    if (uniqueValues[0] - uniqueValues[4] === 4) {
      isStraight = true;
      straightHigh = uniqueValues[0];
    } else if (
      uniqueValues[0] === 12 &&
      uniqueValues[1] === 3 &&
      uniqueValues[2] === 2 &&
      uniqueValues[3] === 1 &&
      uniqueValues[4] === 0
    ) {
      // Wheel straight: A-2-3-4-5 (5-high)
      isStraight = true;
      straightHigh = 3;
    }
  }

  // Group counts by rankValue
  const countMap = new Map<number, number>();
  for (const v of values) {
    countMap.set(v, (countMap.get(v) ?? 0) + 1);
  }
  const groups = Array.from(countMap.entries()).sort(
    (a, b) => b[1] - a[1] || b[0] - a[0]
  );

  // 9. Royal Flush & 8. Straight Flush
  if (isFlush && isStraight) {
    if (straightHigh === 12) {
      return {
        category: 'royal_flush',
        categoryRank: 9,
        tieBreakers: [12],
        bestFiveCardIds: cardIds,
        label: 'Sảnh Chúa (Royal Flush)',
        shortBadge: '👑 Sảnh Chúa',
      };
    }
    return {
      category: 'straight_flush',
      categoryRank: 8,
      tieBreakers: [straightHigh],
      bestFiveCardIds: cardIds,
      label: `Thùng Phá Sảnh tới ${rankShortLabel(straightHigh)}`,
      shortBadge: `🔥 Thùng Phá Sảnh ${rankShortLabel(straightHigh)}`,
    };
  }

  // 7. Four of a Kind
  if (groups[0][1] === 4) {
    const quadRank = groups[0][0];
    const kicker = groups[1][0];
    return {
      category: 'four_of_a_kind',
      categoryRank: 7,
      tieBreakers: [quadRank, kicker],
      bestFiveCardIds: cardIds,
      label: `Tứ Quý ${rankVietLabel(quadRank)}`,
      shortBadge: `⚡ Tứ Quý ${rankShortLabel(quadRank)}`,
    };
  }

  // 6. Full House
  if (groups[0][1] === 3 && groups[1][1] === 2) {
    const tripRank = groups[0][0];
    const pairRank = groups[1][0];
    return {
      category: 'full_house',
      categoryRank: 6,
      tieBreakers: [tripRank, pairRank],
      bestFiveCardIds: cardIds,
      label: `Cù Lũ ${rankVietLabel(tripRank)} – ${rankVietLabel(pairRank)}`,
      shortBadge: `💎 Cù Lũ ${rankShortLabel(tripRank)}-${rankShortLabel(pairRank)}`,
    };
  }

  // 5. Flush
  if (isFlush) {
    const sym = sorted[0].suitSymbol;
    return {
      category: 'flush',
      categoryRank: 5,
      tieBreakers: values,
      bestFiveCardIds: cardIds,
      label: `Thùng ${sym} (cao ${rankVietLabel(values[0])})`,
      shortBadge: `🌊 Thùng ${sym}`,
    };
  }

  // 4. Straight
  if (isStraight) {
    return {
      category: 'straight',
      categoryRank: 4,
      tieBreakers: [straightHigh],
      bestFiveCardIds: cardIds,
      label: `Sảnh tới ${rankVietLabel(straightHigh)}`,
      shortBadge: `✨ Sảnh ${rankShortLabel(straightHigh)}`,
    };
  }

  // 3. Three of a Kind
  if (groups[0][1] === 3) {
    const tripRank = groups[0][0];
    const kickers = groups.slice(1).map(([r]) => r);
    return {
      category: 'three_of_a_kind',
      categoryRank: 3,
      tieBreakers: [tripRank, ...kickers],
      bestFiveCardIds: cardIds,
      label: `Sám Cô ${rankVietLabel(tripRank)}`,
      shortBadge: `🔥 Sám Cô ${rankShortLabel(tripRank)}`,
    };
  }

  // 2. Two Pair
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const highPair = groups[0][0];
    const lowPair = groups[1][0];
    const kicker = groups[2][0];
    return {
      category: 'two_pair',
      categoryRank: 2,
      tieBreakers: [highPair, lowPair, kicker],
      bestFiveCardIds: cardIds,
      label: `Hai Đôi ${rankVietLabel(highPair)} & ${rankVietLabel(lowPair)}`,
      shortBadge: `✨ 2 Đôi ${rankShortLabel(highPair)}-${rankShortLabel(lowPair)}`,
    };
  }

  // 1. One Pair
  if (groups[0][1] === 2) {
    const pairRank = groups[0][0];
    const kickers = groups.slice(1).map(([r]) => r);
    return {
      category: 'one_pair',
      categoryRank: 1,
      tieBreakers: [pairRank, ...kickers],
      bestFiveCardIds: cardIds,
      label: `Đôi ${rankVietLabel(pairRank)}`,
      shortBadge: `✨ Đôi ${rankVietLabel(pairRank)}`,
    };
  }

  // 0. High Card
  return {
    category: 'high_card',
    categoryRank: 0,
    tieBreakers: values,
    bestFiveCardIds: cardIds,
    label: `Mậu Thầu ${rankVietLabel(values[0])}`,
    shortBadge: `🃏 Mậu Thầu ${rankShortLabel(values[0])}`,
  };
}

/**
 * Evaluates the best 5-card Texas Hold'em hand from any 5 to 7 cards.
 */
export function evaluateHoldemBestFive(cardIds: ReadonlyArray<string>): PokerHandEvaluation {
  if (cardIds.length < 5) {
    throw new Error(`Hold'em evaluation requires at least 5 cards, got ${cardIds.length}.`);
  }

  const parsed = cardIds.map(parsePokerCard);
  if (parsed.length === 5) {
    return evaluateFiveCardHand(parsed);
  }

  const n = parsed.length;
  let best: PokerHandEvaluation | null = null;

  for (let i = 0; i < n - 4; i++) {
    for (let j = i + 1; j < n - 3; j++) {
      for (let k = j + 1; k < n - 2; k++) {
        for (let l = k + 1; l < n - 1; l++) {
          for (let m = l + 1; m < n; m++) {
            const candidate = evaluateFiveCardHand([
              parsed[i],
              parsed[j],
              parsed[k],
              parsed[l],
              parsed[m],
            ]);
            if (!best || comparePokerHands(candidate, best) > 0) {
              best = candidate;
            }
          }
        }
      }
    }
  }

  return best!;
}

/**
 * Evaluates a 2-card Pre-Flop starting hand for both Bot decision-making and live UI hints.
 */
export function evaluatePreFlopHoleCards(cardIds: ReadonlyArray<string>): {
  strength: number; // 0..1
  shortBadge: string;
} {
  if (cardIds.length < 2) {
    return { strength: 0.3, shortBadge: '🃏 Chờ chia bài' };
  }

  const [c1, c2] = cardIds.slice(0, 2).map(parsePokerCard);
  const high = c1.rankValue >= c2.rankValue ? c1 : c2;
  const low = c1.rankValue >= c2.rankValue ? c2 : c1;
  const isPair = high.rankValue === low.rankValue;
  const isSuited = high.suit === low.suit;
  const gap = high.rankValue - low.rankValue;

  if (isPair) {
    // Pocket 22 (~0.62) up to AA (~0.98)
    const strength = Math.min(0.98, 0.62 + (high.rankValue / 12) * 0.36);
    return {
      strength,
      shortBadge: high.rankValue >= 10 ? `🔥 Đôi ${rankVietLabel(high.rankValue)}` : `✨ Đôi ${rankVietLabel(high.rankValue)}`,
    };
  }

  let strength = 0.22 + (high.rankValue / 12) * 0.36 + (low.rankValue / 12) * 0.22;
  if (isSuited) strength += 0.08;
  if (gap === 1 || (high.rankValue === 12 && low.rankValue === 0)) strength += 0.06;
  else if (gap === 2) strength += 0.03;

  strength = Math.max(0.12, Math.min(0.92, strength));
  const labelSuffix = isSuited ? ' Đồng chất' : '';
  const prefix = strength >= 0.78 ? '🔥 ' : strength >= 0.55 ? '✨ ' : '🃏 ';
  return {
    strength,
    shortBadge: `${prefix}${high.rank}-${low.rank}${labelSuffix}`,
  };
}
