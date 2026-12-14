import type {
  BestMeldsResult,
  PhomCard,
  PhomMeld,
  PhomMeldKind,
  PhomPlayer,
  PhomRank,
  PhomSuit,
  SendCardTarget,
} from './types.js';

export const PHOM_RANK_LABELS = [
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

export const PHOM_SUIT_SYMBOLS = ['♠', '♣', '♦', '♥'] as const;

export function makePhomCard(rank: PhomRank, suit: PhomSuit): PhomCard {
  return {
    id: `${rank}_${suit}`,
    rank,
    suit,
  };
}

export function createPhomDeck(): PhomCard[] {
  const deck: PhomCard[] = [];
  for (let suit = 0; suit < 4; suit++) {
    for (let rank = 0; rank < 13; rank++) {
      deck.push(makePhomCard(rank as PhomRank, suit as PhomSuit));
    }
  }
  return deck;
}

/**
 * Deadwood point value in Vietnamese Phỏm:
 * A = 1, 2..10 = face value, J = 11, Q = 12, K = 13.
 */
export function getCardPoints(card: PhomCard): number {
  return card.rank + 1;
}

export function getCardLabel(card: PhomCard): string {
  return `${PHOM_RANK_LABELS[card.rank]}${PHOM_SUIT_SYMBOLS[card.suit]}`;
}

export function isRedSuit(suit: PhomSuit): boolean {
  return suit === 2 || suit === 3;
}

export function sortPhomCards(
  cards: readonly PhomCard[],
  by: 'rank' | 'suit' = 'rank'
): PhomCard[] {
  return [...cards].sort((a, b) => {
    if (by === 'suit') {
      return a.suit - b.suit || a.rank - b.rank;
    }
    return a.rank - b.rank || a.suit - b.suit;
  });
}

export function sumCardPoints(cards: readonly PhomCard[]): number {
  let total = 0;
  for (const c of cards) {
    total += getCardPoints(c);
  }
  return total;
}

/**
 * Validate whether a group of cards is a legal Phỏm meld:
 * - Sáp (set): 3 or 4 cards of the same rank with distinct suits
 * - Sảnh đồng chất (run): >= 3 consecutive ranks (A=0..K=12) of the same suit
 */
export function classifyMeld(cards: readonly PhomCard[]): PhomMeldKind | null {
  if (cards.length < 3) return null;

  const seenIds = new Set<string>();
  for (const c of cards) {
    if (seenIds.has(c.id)) return null;
    seenIds.add(c.id);
  }

  // Check Sáp (3 or 4 of a kind)
  if (cards.length <= 4) {
    const firstRank = cards[0].rank;
    const sameRank = cards.every((c) => c.rank === firstRank);
    if (sameRank) {
      const suits = new Set(cards.map((c) => c.suit));
      if (suits.size === cards.length) {
        return 'set';
      }
    }
  }

  // Check Sảnh đồng chất (>= 3 consecutive ranks of same suit)
  const firstSuit = cards[0].suit;
  if (cards.every((c) => c.suit === firstSuit)) {
    const sorted = [...cards].sort((a, b) => a.rank - b.rank);
    let consecutive = true;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].rank !== sorted[i - 1].rank + 1) {
        consecutive = false;
        break;
      }
    }
    if (consecutive) {
      return 'run';
    }
  }

  return null;
}

export function isValidMeld(cards: readonly PhomCard[]): boolean {
  return classifyMeld(cards) !== null;
}

interface InternalCandidate {
  kind: PhomMeldKind;
  cards: PhomCard[];
  mask: number;
  points: number;
  size: number;
}

function enumerateCandidates(hand: readonly PhomCard[]): InternalCandidate[] {
  const indexById = new Map<string, number>();
  hand.forEach((c, idx) => indexById.set(c.id, idx));

  const candidates: InternalCandidate[] = [];
  const seenMasks = new Set<number>();

  const pushCandidate = (kind: PhomMeldKind, cards: PhomCard[]) => {
    let mask = 0;
    let points = 0;
    for (const c of cards) {
      const idx = indexById.get(c.id)!;
      mask |= 1 << idx;
      points += getCardPoints(c);
    }
    if (seenMasks.has(mask)) return;
    seenMasks.add(mask);
    candidates.push({
      kind,
      cards: kind === 'run' ? sortPhomCards(cards, 'rank') : sortPhomCards(cards, 'suit'),
      mask,
      points,
      size: cards.length,
    });
  };

  // 1. Sets (Sáp): group by rank
  const byRank = new Map<PhomRank, PhomCard[]>();
  for (const c of hand) {
    const list = byRank.get(c.rank) ?? [];
    list.push(c);
    byRank.set(c.rank, list);
  }
  for (const group of byRank.values()) {
    if (group.length === 3) {
      pushCandidate('set', group);
    } else if (group.length === 4) {
      pushCandidate('set', group);
      // Also include all 3-card subsets so the 4th card can optionally join a run
      for (let omit = 0; omit < 4; omit++) {
        pushCandidate(
          'set',
          group.filter((_, idx) => idx !== omit)
        );
      }
    }
  }

  // 2. Runs (Sảnh đồng chất): group by suit, enumerate all contiguous sub-slices >= 3
  const bySuit = new Map<PhomSuit, PhomCard[]>();
  for (const c of hand) {
    const list = bySuit.get(c.suit) ?? [];
    list.push(c);
    bySuit.set(c.suit, list);
  }
  for (const group of bySuit.values()) {
    if (group.length < 3) continue;
    const sorted = [...group].sort((a, b) => a.rank - b.rank);
    let start = 0;
    while (start < sorted.length) {
      let end = start;
      while (end + 1 < sorted.length && sorted[end + 1].rank === sorted[end].rank + 1) {
        end++;
      }
      const seqLen = end - start + 1;
      if (seqLen >= 3) {
        for (let i = start; i <= end - 2; i++) {
          for (let j = i + 2; j <= end; j++) {
            pushCandidate('run', sorted.slice(i, j + 1));
          }
        }
      }
      start = end + 1;
    }
  }

  // Explore high-value melds first for faster pruning
  candidates.sort((a, b) => b.points - a.points || b.size - a.size);
  return candidates;
}

/**
 * Finds the optimal disjoint Phỏm partition that minimizes deadwood points
 * while guaranteeing every eaten card currently in `hand` belongs to a meld.
 */
export function findBestMelds(
  hand: readonly PhomCard[],
  eatenCardIds: readonly string[] = []
): BestMeldsResult {
  const totalPoints = sumCardPoints(hand);
  const eatenSet = new Set(eatenCardIds);

  let requiredMask = 0;
  hand.forEach((c, idx) => {
    if (eatenSet.has(c.id)) {
      requiredMask |= 1 << idx;
    }
  });

  const candidates = enumerateCandidates(hand);

  let foundValid = false;
  let bestMeldedPoints = -1;
  let bestMeldedCards = -1;
  let bestMeldCount = -1;
  let bestChoice: InternalCandidate[] = [];

  const chosen: InternalCandidate[] = [];

  const evaluateCurrent = (usedMask: number, meldedPoints: number, meldedCards: number) => {
    if ((usedMask & requiredMask) !== requiredMask) return;
    const isBetter =
      !foundValid ||
      meldedPoints > bestMeldedPoints ||
      (meldedPoints === bestMeldedPoints && meldedCards > bestMeldedCards) ||
      (meldedPoints === bestMeldedPoints &&
        meldedCards === bestMeldedCards &&
        chosen.length > bestMeldCount);

    if (isBetter) {
      foundValid = true;
      bestMeldedPoints = meldedPoints;
      bestMeldedCards = meldedCards;
      bestMeldCount = chosen.length;
      bestChoice = [...chosen];
    }
  };

  // Precompute suffix max possible points for lightweight branch-and-bound
  const suffixPoints = new Array<number>(candidates.length + 1).fill(0);
  for (let i = candidates.length - 1; i >= 0; i--) {
    suffixPoints[i] = suffixPoints[i + 1] + candidates[i].points;
  }

  const dfs = (index: number, usedMask: number, meldedPoints: number, meldedCards: number) => {
    evaluateCurrent(usedMask, meldedPoints, meldedCards);

    if (index >= candidates.length) return;
    if (foundValid && meldedPoints + suffixPoints[index] < bestMeldedPoints) return;

    for (let i = index; i < candidates.length; i++) {
      const cand = candidates[i];
      if ((usedMask & cand.mask) !== 0) continue;
      chosen.push(cand);
      dfs(i + 1, usedMask | cand.mask, meldedPoints + cand.points, meldedCards + cand.size);
      chosen.pop();
    }
  };

  dfs(0, 0, 0, 0);

  if (!foundValid) {
    return {
      valid: false,
      melds: [],
      deadwood: sortPhomCards(hand, 'rank'),
      deadwoodPoints: totalPoints,
    };
  }

  const usedIds = new Set<string>();
  const melds: PhomMeld[] = bestChoice.map((cand, idx) => {
    cand.cards.forEach((c) => usedIds.add(c.id));
    return {
      id: `meld_${idx}_${cand.cards.map((c) => c.id).join('-')}`,
      kind: cand.kind,
      cards: cand.cards,
    };
  });

  const deadwood = sortPhomCards(
    hand.filter((c) => !usedIds.has(c.id)),
    'rank'
  );

  return {
    valid: true,
    melds,
    deadwood,
    deadwoodPoints: totalPoints - bestMeldedPoints,
  };
}

/**
 * Checks whether discarding `cardId` keeps all eaten cards covered in valid melds
 * and does not discard an eaten card itself.
 */
export function canDiscardCard(
  hand: readonly PhomCard[],
  cardId: string,
  eatenCardIds: readonly string[]
): boolean {
  if (!hand.some((c) => c.id === cardId)) return false;
  if (eatenCardIds.includes(cardId)) return false;
  if (eatenCardIds.length === 0) return true;

  const remaining = hand.filter((c) => c.id !== cardId);
  return findBestMelds(remaining, eatenCardIds).valid;
}

export function getDiscardableCards(
  hand: readonly PhomCard[],
  eatenCardIds: readonly string[]
): PhomCard[] {
  return hand.filter((c) => canDiscardCard(hand, c.id, eatenCardIds));
}

/**
 * Checks whether taking `candidateCard` forms a valid Phỏm with `hand`
 * while keeping all previously eaten cards covered in valid melds and
 * either achieving instant Ù (0 deadwood) or leaving at least 1 legal discard.
 */
export function canEatCard(
  hand: readonly PhomCard[],
  candidateCard: PhomCard,
  eatenCardIds: readonly string[] = []
): boolean {
  if (hand.some((c) => c.id === candidateCard.id)) return false;

  const extendedHand = [...hand, candidateCard];
  const extendedEaten = [...eatenCardIds, candidateCard.id];

  const best = findBestMelds(extendedHand, extendedEaten);
  if (!best.valid || best.melds.length === 0) return false;

  // Instant Ù Tròn (all cards melded) is always legal to eat!
  if (best.deadwood.length === 0) return true;

  // Otherwise verify at least 1 card from `hand` can legally be discarded afterwards
  return extendedHand.some((c) => canDiscardCard(extendedHand, c.id, extendedEaten));
}

/**
 * Checks if a card can be sent (Gửi bài) into an existing laid-down Phỏm meld.
 */
export function canSendCardToMeld(card: PhomCard, meld: PhomMeld): boolean {
  return isValidMeld([...meld.cards, card]);
}

/**
 * Finds all valid (card -> opponent meld) send targets for a player who has laid melds.
 */
export function findSendableTargets(
  hand: readonly PhomCard[],
  players: readonly PhomPlayer[],
  senderId: string
): SendCardTarget[] {
  const targets: SendCardTarget[] = [];
  for (const card of hand) {
    for (const other of players) {
      if (other.id === senderId) continue;
      for (const meld of other.melds) {
        if (canSendCardToMeld(card, meld)) {
          targets.push({
            card,
            targetPlayerId: other.id,
            meldId: meld.id,
          });
        }
      }
    }
  }
  return targets;
}
