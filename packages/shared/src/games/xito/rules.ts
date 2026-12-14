import type {
  ParsedXiToCard,
  XiToHandEvaluation,
  XiToRank,
  XiToSuit,
} from './types.js';

export const XITO_RANKS: readonly XiToRank[] = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const XITO_SUITS: readonly XiToSuit[] = ['S', 'C', 'D', 'H'];

const RANK_TO_VALUE: Record<XiToRank, number> = {
  '7': 0,
  '8': 1,
  '9': 2,
  '10': 3,
  J: 4,
  Q: 5,
  K: 6,
  A: 7,
};

const VALUE_TO_VIET: readonly string[] = ['7', '8', '9', '10', 'J', 'Q', 'K', 'Át'];

const SUIT_META: Record<
  XiToSuit,
  { value: number; symbol: '♠' | '♣' | '♦' | '♥'; isRed: boolean }
> = {
  S: { value: 0, symbol: '♠', isRed: false },
  C: { value: 1, symbol: '♣', isRed: false },
  D: { value: 2, symbol: '♦', isRed: true },
  H: { value: 3, symbol: '♥', isRed: true },
};

/** Authentic 32-card Vietnamese Xì Tố deck (7..A across 4 suits, NO 2..6). */
export const XITO_DECK: readonly string[] = XITO_SUITS.flatMap((suit) =>
  XITO_RANKS.map((rank) => `${rank}${suit}`)
);

export function parseXiToCard(cardId: string): ParsedXiToCard {
  const normalized = cardId.trim().toUpperCase();
  const suit = normalized.slice(-1) as XiToSuit;
  const rawRank = normalized.slice(0, -1);
  const rank = (rawRank === 'T' ? '10' : rawRank) as XiToRank;

  const suitInfo = SUIT_META[suit];
  const rankValue = RANK_TO_VALUE[rank];
  if (!suitInfo || rankValue === undefined) {
    throw new Error(`Invalid Xì Tố card id: "${cardId}" (32-card deck allows 7..A only)`);
  }

  return {
    id: `${rank}${suit}`,
    rank,
    rankValue,
    suit,
    suitValue: suitInfo.value,
    suitSymbol: suitInfo.symbol,
    isRed: suitInfo.isRed,
  };
}

function cardScore(c: ParsedXiToCard): number {
  return c.rankValue * 4 + c.suitValue;
}

function shortRank(val: number): string {
  return XITO_RANKS[val] ?? '?';
}

function vietRank(val: number): string {
  return VALUE_TO_VIET[val] ?? '?';
}

/**
 * Compares two Xì Tố hand evaluations (both full 5-card and partial visible stud hands).
 * Returns > 0 if `a` beats `b`, < 0 if `b` beats `a`, 0 if strictly equal.
 */
export function compareXiToHands(a: XiToHandEvaluation, b: XiToHandEvaluation): number {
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
 * Evaluates a full 5-card Vietnamese Xì Tố hand:
 * Thùng Phá Sảnh > Tứ Quý > Cù Lũ > Thùng > Sảnh > Sám Cô > Thú > Đôi > Mậu Thầu
 * with authentic Vietnamese suit tie-breaker (`♠ < ♣ < ♦ < ♥`) on the decisive card.
 */
export function evaluateXiToHand(cardIds: ReadonlyArray<string>): XiToHandEvaluation {
  if (cardIds.length !== 5) {
    throw new Error(`Xì Tố full hand must contain 5 cards, got ${cardIds.length}.`);
  }

  const cards = cardIds.map(parseXiToCard).sort((a, b) => cardScore(b) - cardScore(a));
  const ranksDesc = cards.map((c) => c.rankValue);
  const isFlush = cards.every((c) => c.suit === cards[0].suit);

  const uniqueRanks = Array.from(new Set(ranksDesc));
  const isStraight = uniqueRanks.length === 5 && uniqueRanks[0] - uniqueRanks[4] === 4;

  // Group cards by rankValue
  const byRank = new Map<number, ParsedXiToCard[]>();
  for (const c of cards) {
    const list = byRank.get(c.rankValue) ?? [];
    list.push(c);
    byRank.set(c.rankValue, list);
  }
  const groups = Array.from(byRank.entries()).sort(
    (a, b) => b[1].length - a[1].length || b[0] - a[0]
  );

  // 8. Thùng Phá Sảnh (Straight Flush)
  if (isFlush && isStraight) {
    const high = cards[0];
    return {
      category: 'straight_flush',
      categoryRank: 8,
      tieBreakers: [high.rankValue, high.suitValue],
      label:
        high.rankValue === 7
          ? `Thùng Phá Sảnh Lớn ${high.suitSymbol}`
          : `Thùng Phá Sảnh tới ${vietRank(high.rankValue)} ${high.suitSymbol}`,
      shortBadge:
        high.rankValue === 7
          ? `👑 TPS Lớn ${high.suitSymbol}`
          : `🔥 TPS ${shortRank(high.rankValue)}${high.suitSymbol}`,
    };
  }

  // 7. Tứ Quý (Four of a Kind)
  if (groups[0][1].length === 4) {
    const quadRank = groups[0][0];
    const kicker = groups[1][1][0];
    return {
      category: 'four_of_a_kind',
      categoryRank: 7,
      tieBreakers: [quadRank, cardScore(kicker)],
      label: `Tứ Quý ${vietRank(quadRank)}`,
      shortBadge: `⚡ Tứ Quý ${shortRank(quadRank)}`,
    };
  }

  // 6. Cù Lũ (Full House)
  if (groups[0][1].length === 3 && groups[1][1].length === 2) {
    const tripRank = groups[0][0];
    const pairRank = groups[1][0];
    return {
      category: 'full_house',
      categoryRank: 6,
      tieBreakers: [tripRank, pairRank],
      label: `Cù Lũ ${vietRank(tripRank)} – ${vietRank(pairRank)}`,
      shortBadge: `💎 Cù Lũ ${shortRank(tripRank)}-${shortRank(pairRank)}`,
    };
  }

  // 5. Thùng (Flush)
  if (isFlush) {
    const sym = cards[0].suitSymbol;
    return {
      category: 'flush',
      categoryRank: 5,
      tieBreakers: [...ranksDesc, cards[0].suitValue],
      label: `Thùng ${sym} (cao ${vietRank(cards[0].rankValue)})`,
      shortBadge: `🌊 Thùng ${sym}`,
    };
  }

  // 4. Sảnh (Straight: 7-8-9-10-J .. 10-J-Q-K-A)
  if (isStraight) {
    const high = cards[0];
    return {
      category: 'straight',
      categoryRank: 4,
      tieBreakers: [high.rankValue, high.suitValue],
      label: `Sảnh tới ${vietRank(high.rankValue)}${high.suitSymbol}`,
      shortBadge: `✨ Sảnh ${shortRank(high.rankValue)}${high.suitSymbol}`,
    };
  }

  // 3. Sám Cô (Three of a Kind)
  if (groups[0][1].length === 3) {
    const tripRank = groups[0][0];
    const kickers = groups.slice(1).map(([, list]) => cardScore(list[0]));
    return {
      category: 'three_of_a_kind',
      categoryRank: 3,
      tieBreakers: [tripRank, ...kickers],
      label: `Sám Cô ${vietRank(tripRank)}`,
      shortBadge: `🔥 Sám Cô ${shortRank(tripRank)}`,
    };
  }

  // 2. Thú (Two Pair)
  if (groups[0][1].length === 2 && groups[1][1].length === 2) {
    const highPairRank = groups[0][0];
    const highPairTopSuit = Math.max(...groups[0][1].map((c) => c.suitValue));
    const lowPairRank = groups[1][0];
    const kicker = groups[2][1][0];
    return {
      category: 'two_pair',
      categoryRank: 2,
      tieBreakers: [highPairRank, lowPairRank, kicker.rankValue, highPairTopSuit, kicker.suitValue],
      label: `Thú ${vietRank(highPairRank)} & ${vietRank(lowPairRank)}`,
      shortBadge: `✨ Thú ${shortRank(highPairRank)}-${shortRank(lowPairRank)}`,
    };
  }

  // 1. Đôi (One Pair)
  if (groups[0][1].length === 2) {
    const pairRank = groups[0][0];
    const pairTopSuit = Math.max(...groups[0][1].map((c) => c.suitValue));
    const kickerRanks = groups.slice(1).map(([r]) => r);
    return {
      category: 'one_pair',
      categoryRank: 1,
      tieBreakers: [pairRank, ...kickerRanks, pairTopSuit],
      label: `Đôi ${vietRank(pairRank)}`,
      shortBadge: `✨ Đôi ${vietRank(pairRank)}`,
    };
  }

  // 0. Mậu Thầu (High Card)
  return {
    category: 'high_card',
    categoryRank: 0,
    tieBreakers: [...ranksDesc, cards[0].suitValue],
    label: `Mậu Thầu ${vietRank(cards[0].rankValue)}${cards[0].suitSymbol}`,
    shortBadge: `🃏 Mậu Thầu ${shortRank(cards[0].rankValue)}${cards[0].suitSymbol}`,
  };
}

/**
 * Evaluates a partial (1..4 cards) or full (5 cards) Stud hand.
 * Used to determine which player holds the strongest visible board to lead each street
 * AND to display live partial hand rank hints as cards are dealt.
 */
export function evaluateVisibleStudHand(cardIds: ReadonlyArray<string>): XiToHandEvaluation {
  if (cardIds.length === 0) {
    return {
      category: 'high_card',
      categoryRank: 0,
      tieBreakers: [-1],
      label: 'Chưa có bài',
      shortBadge: '🃏 Chờ chia',
    };
  }
  if (cardIds.length === 5) {
    return evaluateXiToHand(cardIds);
  }

  const cards = cardIds.map(parseXiToCard).sort((a, b) => cardScore(b) - cardScore(a));
  const ranksDesc = cards.map((c) => c.rankValue);

  const byRank = new Map<number, ParsedXiToCard[]>();
  for (const c of cards) {
    const list = byRank.get(c.rankValue) ?? [];
    list.push(c);
    byRank.set(c.rankValue, list);
  }
  const groups = Array.from(byRank.entries()).sort(
    (a, b) => b[1].length - a[1].length || b[0] - a[0]
  );

  if (groups[0][1].length === 4) {
    const quadRank = groups[0][0];
    return {
      category: 'four_of_a_kind',
      categoryRank: 7,
      tieBreakers: [quadRank],
      label: `Tứ Quý ${vietRank(quadRank)}`,
      shortBadge: `⚡ Tứ Quý ${shortRank(quadRank)}`,
    };
  }

  if (groups[0][1].length === 3) {
    const tripRank = groups[0][0];
    const kickers = groups.slice(1).map(([, l]) => cardScore(l[0]));
    return {
      category: 'three_of_a_kind',
      categoryRank: 3,
      tieBreakers: [tripRank, ...kickers],
      label: `Sám Cô ${vietRank(tripRank)}`,
      shortBadge: `🔥 Sám Cô ${shortRank(tripRank)}`,
    };
  }

  if (groups.length >= 2 && groups[0][1].length === 2 && groups[1][1].length === 2) {
    const highPairRank = groups[0][0];
    const highPairTopSuit = Math.max(...groups[0][1].map((c) => c.suitValue));
    const lowPairRank = groups[1][0];
    return {
      category: 'two_pair',
      categoryRank: 2,
      tieBreakers: [highPairRank, lowPairRank, highPairTopSuit],
      label: `Thú ${vietRank(highPairRank)} & ${vietRank(lowPairRank)}`,
      shortBadge: `✨ Thú ${shortRank(highPairRank)}-${shortRank(lowPairRank)}`,
    };
  }

  if (groups[0][1].length === 2) {
    const pairRank = groups[0][0];
    const pairTopSuit = Math.max(...groups[0][1].map((c) => c.suitValue));
    const kickers = groups.slice(1).map(([r]) => r);
    return {
      category: 'one_pair',
      categoryRank: 1,
      tieBreakers: [pairRank, ...kickers, pairTopSuit],
      label: `Đôi ${vietRank(pairRank)}`,
      shortBadge: `✨ Đôi ${vietRank(pairRank)}`,
    };
  }

  return {
    category: 'high_card',
    categoryRank: 0,
    tieBreakers: [...ranksDesc, cards[0].suitValue],
    label: `Lá cao ${vietRank(cards[0].rankValue)}${cards[0].suitSymbol}`,
    shortBadge: `🃏 Cao ${shortRank(cards[0].rankValue)}${cards[0].suitSymbol}`,
  };
}
