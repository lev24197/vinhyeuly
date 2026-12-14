import type { CatTeCard, CatTeInstantWinType } from './types.js';

export const CATTE_RANK_LABELS = [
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

export const CATTE_SUIT_SYMBOLS = ['♠', '♣', '♦', '♥'] as const;

/** Creates standard 52-card Cát Tê deck (ranks 2=0 .. A=12, 4 suits). */
export function createCatTeDeck(): CatTeCard[] {
  const deck: CatTeCard[] = [];
  for (let rank = 0; rank < 13; rank++) {
    for (let suit = 0; suit < 4; suit++) {
      deck.push({
        id: `ct_${rank}_${suit}`,
        rank,
        suit,
      });
    }
  }
  return deck;
}

export function makeCatTeCard(rank: number, suit: number): CatTeCard {
  return {
    id: `ct_${rank}_${suit}`,
    rank,
    suit,
  };
}

export function formatCatTeCard(card: CatTeCard): string {
  return `${CATTE_RANK_LABELS[card.rank] ?? '?'}${CATTE_SUIT_SYMBOLS[card.suit] ?? ''}`;
}

export function isCatTeRedSuit(suit: number): boolean {
  return suit === 2 || suit === 3;
}

/** Sorts a Cát Tê hand cleanly by suit then ascending rank. */
export function sortCatTeHand(hand: readonly CatTeCard[]): CatTeCard[] {
  return [...hand].sort((a, b) => {
    if (a.suit !== b.suit) return a.suit - b.suit;
    return a.rank - b.rank;
  });
}

/**
 * In Cát Tê, responding with PLAY_CARD requires SAME SUIT & STRICTLY HIGHER RANK.
 * When leading (`winningCard === null`), any card is legal to play face-up.
 */
export function canCatTeCardBeat(
  candidate: CatTeCard,
  winningCard: CatTeCard | null
): boolean {
  if (!winningCard) return true;
  return candidate.suit === winningCard.suit && candidate.rank > winningCard.rank;
}

/**
 * Detects Thắng Trắng on initial 6-card deal:
 * - Tứ quý (4 cards of the same rank)
 * - 6 lá đồng chất (all 6 cards share the same suit)
 * - 5+ lá nhỏ hơn 6 (at least 5 cards with rank 0..3, i.e. 2, 3, 4, 5)
 */
export function checkCatTeInstantWin(
  hand: readonly CatTeCard[]
): { type: CatTeInstantWinType; label: string } | null {
  if (hand.length < 6) return null;

  // 1. Tứ quý
  const rankCounts = new Map<number, number>();
  for (const c of hand) {
    const next = (rankCounts.get(c.rank) ?? 0) + 1;
    rankCounts.set(c.rank, next);
    if (next >= 4) {
      return {
        type: 'four_of_kind',
        label: `⚡ TỨ QUÝ ${CATTE_RANK_LABELS[c.rank]} — THẮNG TRẮNG!`,
      };
    }
  }

  // 2. 6 lá đồng chất
  const firstSuit = hand[0].suit;
  if (hand.every((c) => c.suit === firstSuit)) {
    return {
      type: 'six_same_suit',
      label: `👑 6 LÁ ĐỒNG CHẤT ${CATTE_SUIT_SYMBOLS[firstSuit]} — THẮNG TRẮNG!`,
    };
  }

  // 3. 5+ lá nhỏ hơn 6 (ranks 0=2, 1=3, 2=4, 3=5)
  const underSixCount = hand.filter((c) => c.rank <= 3).length;
  if (underSixCount >= 5) {
    return {
      type: 'five_under_six',
      label: '✨ 5 LÁ NHỎ HƠN 6 — THẮNG TRẮNG!',
    };
  }

  return null;
}
