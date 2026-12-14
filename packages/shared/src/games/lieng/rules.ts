import type {
  LiengHandEvaluation,
  LiengRank,
  LiengSuit,
  ParsedLiengCard,
} from './types.js';

export const LIENG_RANKS: readonly LiengRank[] = [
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

export const LIENG_SUITS: readonly LiengSuit[] = ['S', 'C', 'D', 'H'];

const RANK_VALUES: Record<LiengRank, number> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

const POINT_VALUES: Record<LiengRank, number> = {
  A: 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 0,
  J: 0,
  Q: 0,
  K: 0,
};

const SUIT_META: Record<
  LiengSuit,
  { value: number; symbol: '♠' | '♣' | '♦' | '♥'; isRed: boolean }
> = {
  S: { value: 0, symbol: '♠', isRed: false },
  C: { value: 1, symbol: '♣', isRed: false },
  D: { value: 2, symbol: '♦', isRed: true },
  H: { value: 3, symbol: '♥', isRed: true },
};

export const LIENG_DECK: readonly string[] = LIENG_SUITS.flatMap((suit) =>
  LIENG_RANKS.map((rank) => `${rank}${suit}`)
);

export function parseLiengCard(cardId: string): ParsedLiengCard {
  const normalized = cardId.trim().toUpperCase();
  const suit = normalized.slice(-1) as LiengSuit;
  const rank = normalized.slice(0, -1) as LiengRank;

  const suitInfo = SUIT_META[suit];
  const rankValue = RANK_VALUES[rank];
  if (!suitInfo || !rankValue) {
    throw new Error(`Invalid Liêng card id: "${cardId}"`);
  }

  return {
    id: `${rank}${suit}`,
    rank,
    rankValue,
    suit,
    suitValue: suitInfo.value,
    suitSymbol: suitInfo.symbol,
    isRed: suitInfo.isRed,
    pointValue: POINT_VALUES[rank],
  };
}

function cardOrderScore(card: ParsedLiengCard): number {
  return card.rankValue * 4 + card.suitValue;
}

/**
 * Evaluates a 3-card Vietnamese Liêng hand.
 * Ranking high to low:
 * 1. Sáp (3 of a kind; A highest down to 2)
 * 2. Liêng (3 consecutive ranks; Q-K-A highest, J-Q-K ... 2-3-4, A-2-3 lowest)
 * 3. Ảnh (3 face cards J/Q/K, not Sáp or Liêng)
 * 4. Điểm ((v1 + v2 + v3) % 10; A=1, 2..9=face, 10/J/Q/K=0; tie-break by highest card rank & suit ♠ < ♣ < ♦ < ♥)
 */
export function evaluateLiengHand(cardIds: ReadonlyArray<string>): LiengHandEvaluation {
  if (cardIds.length !== 3) {
    throw new Error(`Liêng hand must have exactly 3 cards, got ${cardIds.length}.`);
  }

  const cards = cardIds.map(parseLiengCard);
  const sortedDesc = [...cards].sort((a, b) => cardOrderScore(b) - cardOrderScore(a));
  const sortedAsc = [...cards].sort((a, b) => a.rankValue - b.rankValue);

  const tieBreakers: [number, number, number] = [
    cardOrderScore(sortedDesc[0]),
    cardOrderScore(sortedDesc[1]),
    cardOrderScore(sortedDesc[2]),
  ];

  const points = (cards[0].pointValue + cards[1].pointValue + cards[2].pointValue) % 10;
  const [r0, r1, r2] = [sortedAsc[0].rankValue, sortedAsc[1].rankValue, sortedAsc[2].rankValue];

  // 1. Sáp (3 of a kind)
  if (r0 === r1 && r1 === r2) {
    const rankLabel = sortedDesc[0].rank;
    return {
      category: 'sap',
      categoryRank: 3,
      primaryRank: r2, // A (14) highest down to 2
      points,
      tieBreakers,
      label: `Sáp ${rankLabel}`,
      shortBadge: `🔥 SÁP ${rankLabel}`,
    };
  }

  // 2. Liêng (3 consecutive ranks: Q-K-A highest -> ... -> 2-3-4 -> A-2-3 lowest)
  const isNormalStraight = r1 === r0 + 1 && r2 === r1 + 1;
  const isAceLowStraight = r0 === 2 && r1 === 3 && r2 === 14;
  if (isNormalStraight || isAceLowStraight) {
    const straightRank = isAceLowStraight ? 3 : r2;
    const seqLabel = isAceLowStraight
      ? 'A-2-3'
      : `${sortedAsc[0].rank}-${sortedAsc[1].rank}-${sortedAsc[2].rank}`;
    return {
      category: 'lieng',
      categoryRank: 2,
      primaryRank: straightRank,
      points,
      tieBreakers,
      label: `Liêng ${seqLabel}`,
      shortBadge: `⚡ LIÊNG ${seqLabel}`,
    };
  }

  // 3. Ảnh (all 3 face cards J/Q/K, excluding Sáp & Liêng already handled above)
  const isAllFace = cards.every((c) => c.rankValue >= 11 && c.rankValue <= 13);
  if (isAllFace) {
    return {
      category: 'anh',
      categoryRank: 1,
      primaryRank: sortedDesc[0].rankValue,
      points,
      tieBreakers,
      label: 'Ảnh (Ba Tây)',
      shortBadge: '👑 ẢNH',
    };
  }

  // 4. Điểm (0..9)
  return {
    category: 'diem',
    categoryRank: 0,
    primaryRank: points,
    points,
    tieBreakers,
    label: points === 0 ? '0 Điểm (Bù)' : `${points} Điểm`,
    shortBadge: points === 0 ? '😅 0 Điểm' : `✨ ${points} Điểm`,
  };
}

/**
 * Compares two Liêng hand evaluations.
 * Returns > 0 if `a` beats `b`, < 0 if `b` beats `a`, 0 if strictly identical.
 */
export function compareLiengHands(a: LiengHandEvaluation, b: LiengHandEvaluation): number {
  if (a.categoryRank !== b.categoryRank) {
    return a.categoryRank - b.categoryRank;
  }
  if (a.primaryRank !== b.primaryRank) {
    return a.primaryRank - b.primaryRank;
  }
  for (let i = 0; i < 3; i++) {
    if (a.tieBreakers[i] !== b.tieBreakers[i]) {
      return a.tieBreakers[i] - b.tieBreakers[i];
    }
  }
  return 0;
}
