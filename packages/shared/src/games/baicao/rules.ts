import type { BaiCaoCard, BaiCaoHandEval } from './types.js';

export const BAICAO_RANK_LABELS = [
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
] as const;

export const BAICAO_SUIT_SYMBOLS = ['♠', '♣', '♦', '♥'] as const;

/** Creates a standard 52-card Bài Cào deck (ranks 2..A, suits ♠ < ♣ < ♦ < ♥). */
export function createBaiCaoDeck(): BaiCaoCard[] {
  const deck: BaiCaoCard[] = [];
  for (let rank = 0; rank < 13; rank++) {
    for (let suit = 0; suit < 4; suit++) {
      deck.push({
        id: `bc_${rank}_${suit}`,
        rank,
        suit,
      });
    }
  }
  return deck;
}

export function makeBaiCaoCard(rank: number, suit: number): BaiCaoCard {
  return {
    id: `bc_${rank}_${suit}`,
    rank,
    suit,
  };
}

export function formatBaiCaoCard(card: BaiCaoCard): string {
  const rankStr = BAICAO_RANK_LABELS[card.rank] ?? '?';
  const suitStr = BAICAO_SUIT_SYMBOLS[card.suit] ?? '';
  return `${rankStr}${suitStr}`;
}

export function isBaiCaoRedSuit(suit: number): boolean {
  return suit === 2 || suit === 3;
}

/** Point value in Bài Cào: A = 1, 2..9 = face, 10/J/Q/K = 0. */
export function getBaiCaoCardPoint(card: BaiCaoCard): number {
  if (card.rank === 12) return 1; // Ace = 1
  if (card.rank >= 8 && card.rank <= 11) return 0; // 10, J, Q, K = 0
  return card.rank + 2; // 0->2 .. 7->9
}

function isFaceCard(card: BaiCaoCard): boolean {
  return card.rank >= 9 && card.rank <= 11; // J, Q, K
}

/**
 * Evaluates a 3-card Bài Cào hand:
 * 1. Sáp (3 of a kind, A > K > ... > 2) — x3 payout
 * 2. Ba Tây / Ba Cào (all 3 face cards J/Q/K, not Sáp) — x2 payout
 * 3. Điểm (9 nút -> 0 nút / Bù): (v1+v2+v3) % 10, tie-break by highest card rank & suit (♠ < ♣ < ♦ < ♥)
 */
export function evaluateBaiCaoHand(cards: readonly BaiCaoCard[]): BaiCaoHandEval {
  if (cards.length < 3) {
    return {
      tier: 'diem',
      points: 0,
      multiplier: 1,
      label: 'Chưa đủ bài',
      tieBreakValues: [0],
    };
  }

  const sorted = [...cards].sort((a, b) => {
    if (b.rank !== a.rank) return b.rank - a.rank;
    return b.suit - a.suit;
  });

  const [c0, c1, c2] = sorted;
  const cardTieTuple = [c0.rank, c0.suit, c1.rank, c1.suit, c2.rank, c2.suit];

  // 1. Sáp (3 same rank, A highest down to 2)
  if (c0.rank === c1.rank && c1.rank === c2.rank) {
    const rankLabel = BAICAO_RANK_LABELS[c0.rank] ?? '';
    return {
      tier: 'sap',
      points: 11,
      multiplier: 3,
      label: `🔥 SÁP ${rankLabel}`,
      tieBreakValues: [3, c0.rank, ...cardTieTuple],
    };
  }

  // 2. Ba Tây / Ba Cào (all 3 J/Q/K, not Sáp)
  if (isFaceCard(c0) && isFaceCard(c1) && isFaceCard(c2)) {
    return {
      tier: 'ba_tay',
      points: 10,
      multiplier: 2,
      label: '👑 BA TÂY',
      tieBreakValues: [2, 10, ...cardTieTuple],
    };
  }

  // 3. Điểm (9 nút -> 0 nút / Bù)
  const totalPoints =
    (getBaiCaoCardPoint(c0) + getBaiCaoCardPoint(c1) + getBaiCaoCardPoint(c2)) % 10;

  const label =
    totalPoints === 0
      ? '😅 BÙ (0)'
      : totalPoints === 9
      ? '✨ 9 NÚT'
      : `${totalPoints} Nút`;

  return {
    tier: 'diem',
    points: totalPoints,
    multiplier: 1,
    label,
    tieBreakValues: [1, totalPoints, ...cardTieTuple],
  };
}

/**
 * Compares two evaluated Bài Cào hands.
 * Returns > 0 if `a` beats `b`, < 0 if `b` beats `a`, 0 if exact tie.
 */
export function compareBaiCaoHands(a: BaiCaoHandEval, b: BaiCaoHandEval): number {
  const len = Math.max(a.tieBreakValues.length, b.tieBreakValues.length);
  for (let i = 0; i < len; i++) {
    const va = a.tieBreakValues[i] ?? 0;
    const vb = b.tieBreakValues[i] ?? 0;
    if (va !== vb) return va - vb;
  }
  return 0;
}
