import type {
  BlackjackHand,
  BlackjackHandEval,
  BlackjackRank,
  BlackjackSuit,
  ParsedBlackjackCard,
  RngProvider,
} from './types.js';

export const BLACKJACK_RANKS: readonly BlackjackRank[] = [
  '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A',
];
export const BLACKJACK_SUITS: readonly BlackjackSuit[] = ['S', 'C', 'D', 'H'];

const SUIT_META: Record<BlackjackSuit, { symbol: '♠' | '♣' | '♦' | '♥'; isRed: boolean }> = {
  S: { symbol: '♠', isRed: false },
  C: { symbol: '♣', isRed: false },
  D: { symbol: '♦', isRed: true },
  H: { symbol: '♥', isRed: true },
};

export function parseBlackjackCard(cardId: string): ParsedBlackjackCard {
  const norm = cardId.trim().toUpperCase();
  const suit = norm.slice(-1) as BlackjackSuit;
  const rawRank = norm.slice(0, -1);
  const rank = (rawRank === 'T' ? '10' : rawRank) as BlackjackRank;
  const suitInfo = SUIT_META[suit];
  if (!suitInfo || !BLACKJACK_RANKS.includes(rank)) {
    throw new Error(`Invalid Blackjack card id: "${cardId}"`);
  }

  let baseValue = 10;
  if (rank === 'A') baseValue = 11;
  else if (rank !== 'J' && rank !== 'Q' && rank !== 'K') baseValue = Number(rank);

  return {
    id: `${rank}${suit}`,
    rank,
    suit,
    suitSymbol: suitInfo.symbol,
    isRed: suitInfo.isRed,
    baseValue,
  };
}

export function createShuffledShoe(deckCount: number, rng: RngProvider): string[] {
  const cards: string[] = [];
  for (let d = 0; d < deckCount; d++) {
    for (const s of BLACKJACK_SUITS) {
      for (const r of BLACKJACK_RANKS) {
        cards.push(`${r}${s}`);
      }
    }
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function evaluateBlackjackHand(
  cardIds: ReadonlyArray<string>,
  fromSplit = false
): BlackjackHandEval {
  let total = 0;
  let acesAsEleven = 0;

  for (const cid of cardIds) {
    const c = parseBlackjackCard(cid);
    total += c.baseValue;
    if (c.rank === 'A') acesAsEleven++;
  }

  while (total > 21 && acesAsEleven > 0) {
    total -= 10;
    acesAsEleven--;
  }

  const isBlackjack = !fromSplit && cardIds.length === 2 && total === 21;
  return {
    total,
    isSoft: acesAsEleven > 0 && total <= 21,
    isBust: total > 21,
    isBlackjack,
  };
}

export function canDoubleBlackjackHand(hand: BlackjackHand, playerChips: number): boolean {
  return !hand.stood && hand.cards.length === 2 && playerChips >= hand.bet;
}

export function canSplitBlackjackHand(
  hands: ReadonlyArray<BlackjackHand>,
  handIndex: number,
  playerChips: number
): boolean {
  if (hands.length >= 2) return false;
  const hand = hands[handIndex];
  if (!hand || hand.stood || hand.cards.length !== 2 || playerChips < hand.bet) return false;
  const c0 = parseBlackjackCard(hand.cards[0]);
  const c1 = parseBlackjackCard(hand.cards[1]);
  return c0.baseValue === c1.baseValue;
}
