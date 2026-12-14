import type {
  SamLocCardInfo,
  SamLocCombo,
  SamLocInstantWinType,
  SamLocRankLabel,
  SamLocSuitSymbol,
} from './types.js';

export const SAMLOC_RANK_LABELS: readonly SamLocRankLabel[] = [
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
  '2',
] as const;

export const SAMLOC_SUIT_SYMBOLS: readonly SamLocSuitSymbol[] = [
  '♠',
  '♣',
  '♦',
  '♥',
] as const;

export const SAMLOC_PIG_RANK = 12; // Rank index for '2' (Heo)
export const SAMLOC_ACE_RANK = 11; // Rank index for 'A'

export function isValidSamLocCardId(cardId: number): boolean {
  return Number.isInteger(cardId) && cardId >= 0 && cardId <= 51;
}

export function makeSamLocCardId(rank: number, suit: number): number {
  return rank * 4 + suit;
}

export function getSamLocCardRank(cardId: number): number {
  return Math.floor(cardId / 4);
}

export function getSamLocCardSuit(cardId: number): number {
  return cardId % 4;
}

export function formatSamLocCardLabel(cardId: number): string {
  if (!isValidSamLocCardId(cardId)) return '?';
  return `${SAMLOC_RANK_LABELS[getSamLocCardRank(cardId)]}${SAMLOC_SUIT_SYMBOLS[getSamLocCardSuit(cardId)]}`;
}

export function getSamLocCardInfo(cardId: number): SamLocCardInfo {
  const rank = getSamLocCardRank(cardId);
  const suit = getSamLocCardSuit(cardId);
  const rankLabel = SAMLOC_RANK_LABELS[rank] ?? '3';
  const suitSymbol = SAMLOC_SUIT_SYMBOLS[suit] ?? '♠';
  return {
    id: cardId,
    rank,
    suit,
    rankLabel,
    suitSymbol,
    label: `${rankLabel}${suitSymbol}`,
    isRed: suit === 2 || suit === 3,
    isPig: rank === SAMLOC_PIG_RANK,
  };
}

export function sortSamLocCardsByValue(cardIds: readonly number[]): number[] {
  return [...cardIds].sort((a, b) => a - b);
}

/**
 * Groups cards by natural Sâm Lốc sets (Tứ quý -> Sám -> Sảnh -> Đôi -> Lẻ -> Heo)
 * returning a lossless permutation of the input cards.
 */
export function sortSamLocCardsByGroups(cardIds: readonly number[]): number[] {
  const sorted = sortSamLocCardsByValue(cardIds);
  const pigs: number[] = [];
  const byRank = new Map<number, number[]>();

  for (const card of sorted) {
    const rank = getSamLocCardRank(card);
    if (rank === SAMLOC_PIG_RANK) {
      pigs.push(card);
    } else {
      const list = byRank.get(rank);
      if (list) list.push(card);
      else byRank.set(rank, [card]);
    }
  }

  const result: number[] = [];

  // 1. Tứ quý
  for (let r = 0; r < SAMLOC_PIG_RANK; r++) {
    const cards = byRank.get(r);
    if (cards && cards.length === 4) {
      result.push(...cards);
      byRank.delete(r);
    }
  }

  // 2. Sám cô
  for (let r = 0; r < SAMLOC_PIG_RANK; r++) {
    const cards = byRank.get(r);
    if (cards && cards.length === 3) {
      result.push(...cards);
      byRank.delete(r);
    }
  }

  // 3. Sảnh (3+ consecutive ranks)
  let found = true;
  while (found) {
    found = false;
    let start = 0;
    while (start < SAMLOC_PIG_RANK) {
      if ((byRank.get(start)?.length ?? 0) >= 1) {
        let end = start;
        while (end + 1 < SAMLOC_PIG_RANK && (byRank.get(end + 1)?.length ?? 0) >= 1) {
          end++;
        }
        if (end - start + 1 >= 3) {
          for (let k = start; k <= end; k++) {
            const list = byRank.get(k)!;
            result.push(list.shift()!);
            if (list.length === 0) byRank.delete(k);
          }
          found = true;
          break;
        }
        start = end + 1;
      } else {
        start++;
      }
    }
  }

  // 4. Đôi
  for (let r = 0; r < SAMLOC_PIG_RANK; r++) {
    const cards = byRank.get(r);
    if (cards && cards.length >= 2) {
      result.push(cards.shift()!, cards.shift()!);
      if (cards.length === 0) byRank.delete(r);
    }
  }

  // 5. Remaining singles
  for (let r = 0; r < SAMLOC_PIG_RANK; r++) {
    const cards = byRank.get(r);
    if (cards && cards.length > 0) {
      result.push(...cards);
      byRank.delete(r);
    }
  }

  // 6. All 2s (Heo) at the right end
  result.push(...pigs);
  return result;
}

/**
 * Classifies a list of card IDs into a valid Sâm Lốc combination:
 * - single (1), pair (2), triple (3), four_of_kind (4), straight (>= 3 consecutive ranks)
 * - Supports standard straights (3..A) PLUS authentic Sâm Lốc low straights:
 *   - A-2-3... (compareRank = highest normal rank, e.g. A-2-3 -> 0 ('3'))
 *   - 2-3-4... (compareRank = highest normal rank, e.g. 2-3-4 -> 1 ('4'))
 *   - Q-K-A-2 and K-A-2 remain INVALID!
 */
export function classifySamLocCombo(cardIds: readonly number[]): SamLocCombo | null {
  if (!Array.isArray(cardIds) || cardIds.length === 0) return null;

  const seen = new Set<number>();
  for (const id of cardIds) {
    if (!isValidSamLocCardId(id) || seen.has(id)) return null;
    seen.add(id);
  }

  const cards = sortSamLocCardsByValue(cardIds);
  const len = cards.length;
  const ranks = cards.map(getSamLocCardRank);

  // 1. Single
  if (len === 1) {
    return {
      type: 'single',
      cards,
      length: 1,
      compareRank: ranks[0],
      label: formatSamLocCardLabel(cards[0]),
    };
  }

  // 2. Pair
  if (len === 2) {
    if (ranks[0] === ranks[1]) {
      return {
        type: 'pair',
        cards,
        length: 2,
        compareRank: ranks[0],
        label: `Đôi ${SAMLOC_RANK_LABELS[ranks[0]]}`,
      };
    }
    return null;
  }

  // 3. Triple
  if (len === 3 && ranks[0] === ranks[1] && ranks[1] === ranks[2]) {
    return {
      type: 'triple',
      cards,
      length: 3,
      compareRank: ranks[0],
      label: `Sám ${SAMLOC_RANK_LABELS[ranks[0]]}`,
    };
  }

  // 4. Four of a kind (Tứ quý)
  if (
    len === 4 &&
    ranks[0] === ranks[1] &&
    ranks[1] === ranks[2] &&
    ranks[2] === ranks[3]
  ) {
    return {
      type: 'four_of_kind',
      cards,
      length: 4,
      compareRank: ranks[0],
      label: `Tứ quý ${SAMLOC_RANK_LABELS[ranks[0]]}`,
    };
  }

  // 5. Straight (>= 3 distinct consecutive ranks)
  if (len >= 3) {
    const uniqueRanks = new Set(ranks);
    if (uniqueRanks.size !== len) return null;

    const hasPig = uniqueRanks.has(SAMLOC_PIG_RANK);
    const hasAce = uniqueRanks.has(SAMLOC_ACE_RANK);

    // 5a. Standard straight (no 2s: 3..A, ranks 0..11)
    if (!hasPig) {
      let ok = true;
      for (let i = 1; i < len; i++) {
        if (ranks[i] !== ranks[i - 1] + 1) {
          ok = false;
          break;
        }
      }
      if (ok) {
        const highRank = ranks[len - 1];
        return {
          type: 'straight',
          cards,
          length: len,
          compareRank: highRank,
          label: `Sảnh ${len} lá (${SAMLOC_RANK_LABELS[ranks[0]]}–${SAMLOC_RANK_LABELS[highRank]})`,
        };
      }
      return null;
    }

    // 5b. Low straight containing 2 (A-2-3... or 2-3-4...; Q-K-A-2 & K-A-2 are INVALID!)
    // Map A -> -2, 2 -> -1, 3..K -> 0..10
    const mapped = cards
      .map((cid) => {
        const r = getSamLocCardRank(cid);
        const lowVal = r === SAMLOC_ACE_RANK ? -2 : r === SAMLOC_PIG_RANK ? -1 : r;
        return { cid, lowVal };
      })
      .sort((a, b) => a.lowVal - b.lowVal);

    const expectedStart = hasAce ? -2 : -1;
    if (mapped[0].lowVal !== expectedStart) return null;
    // Must end at least at rank 0 ('3') and cannot exceed rank 10 ('K')
    if (mapped[len - 1].lowVal > 10) return null;

    for (let i = 1; i < len; i++) {
      if (mapped[i].lowVal !== mapped[i - 1].lowVal + 1) return null;
    }

    const highRank = mapped[len - 1].lowVal; // e.g. A-2-3 -> 0 ('3'), 2-3-4 -> 1 ('4')
    const orderedCards = mapped.map((m) => m.cid);
    const startLabel = hasAce ? 'A' : '2';
    return {
      type: 'straight',
      cards: orderedCards,
      length: len,
      compareRank: highRank,
      label: `Sảnh ${len} lá (${startLabel}–${SAMLOC_RANK_LABELS[highRank]})`,
    };
  }

  return null;
}

/**
 * Checks whether `next` legally beats `prev` under authentic Sâm Lốc rules:
 * - NO suit hierarchy: same type & length requires STRICTLY higher `compareRank`!
 *   (e.g. 4♠ beats 3♥, while 3♥ does NOT beat 3♠!)
 * - Tứ quý beats a single 2 (Heo) or a smaller Tứ quý!
 */
export function canBeatSamLocCombo(next: SamLocCombo, prev: SamLocCombo): boolean {
  if (next.type === prev.type && next.length === prev.length) {
    return next.compareRank > prev.compareRank;
  }

  // Tứ quý chops single 2!
  if (
    next.type === 'four_of_kind' &&
    prev.type === 'single' &&
    prev.compareRank === SAMLOC_PIG_RANK
  ) {
    return true;
  }

  return false;
}

export function isSamLocChatHeoMove(
  next: SamLocCombo,
  prev: SamLocCombo | null
): boolean {
  if (!prev) return false;
  return (
    next.type === 'four_of_kind' &&
    prev.type === 'single' &&
    prev.compareRank === SAMLOC_PIG_RANK
  );
}

export function formatSamLocInstantWinLabel(type: SamLocInstantWinType): string {
  switch (type) {
    case 'tu_quy_2':
      return 'Tứ quý 2';
    case 'sanh_10':
      return 'Sảnh Rồng 10 lá';
    case 'dong_mau':
      return '10 lá Đồng Màu';
    case 'nam_doi':
      return '5 Đôi';
  }
}

/**
 * Checks whether a 10-card opening hand qualifies for Sâm Lốc Tới Trắng:
 * - Tứ quý 2 (all four 2s)
 * - Sảnh 10 lá (all 10 cards form 1 straight!)
 * - Đồng màu (all 10 cards red or all 10 cards black)
 * - 5 Đôi (5+ pairs across the 10 cards; quads count as 2 pairs)
 */
export function checkSamLocInstantWin(
  hand: readonly number[]
): SamLocInstantWinType | null {
  if (hand.length !== 10) return null;

  const counts = new Array<number>(13).fill(0);
  let redCount = 0;

  for (const id of hand) {
    if (!isValidSamLocCardId(id)) return null;
    counts[getSamLocCardRank(id)]++;
    const suit = getSamLocCardSuit(id);
    if (suit === 2 || suit === 3) redCount++;
  }

  // 1. Tứ quý 2
  if (counts[SAMLOC_PIG_RANK] === 4) {
    return 'tu_quy_2';
  }

  // 2. Sảnh 10 lá
  const wholeCombo = classifySamLocCombo(hand);
  if (wholeCombo && wholeCombo.type === 'straight' && wholeCombo.length === 10) {
    return 'sanh_10';
  }

  // 3. 10 lá đồng màu (all red or all black)
  if (redCount === 10 || redCount === 0) {
    return 'dong_mau';
  }

  // 4. 5 đôi
  let pairs = 0;
  for (let r = 0; r <= SAMLOC_PIG_RANK; r++) {
    pairs += Math.floor(counts[r] / 2);
  }
  if (pairs >= 5) {
    return 'nam_doi';
  }

  return null;
}

/**
 * Generates representative legal combos from `hand` filtered by optional `tableCombo`
 * and `requiredCardId`. Fast (<0.1ms) and guaranteed to find a beating play if one exists.
 */
export function findSamLocBeatingCombos(
  hand: readonly number[],
  tableCombo: SamLocCombo | null,
  requiredCardId: number | null = null
): SamLocCombo[] {
  const sorted = sortSamLocCardsByValue(hand);
  const byRank: number[][] = Array.from({ length: 13 }, () => []);
  for (const card of sorted) {
    if (isValidSamLocCardId(card)) {
      byRank[getSamLocCardRank(card)].push(card);
    }
  }

  const candidates: SamLocCombo[] = [];
  const seenKeys = new Set<string>();

  const pushCandidate = (cardIds: number[]) => {
    if (requiredCardId !== null && !cardIds.includes(requiredCardId)) return;
    const combo = classifySamLocCombo(cardIds);
    if (!combo) return;
    if (tableCombo && !canBeatSamLocCombo(combo, tableCombo)) return;
    const key = `${combo.type}:${combo.length}:${combo.compareRank}:${combo.cards.join(',')}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      candidates.push(combo);
    }
  };

  // Pick 1 representative card of rank `r` (preferring requiredCardId if it matches)
  const pickOneOfRank = (r: number): number => {
    const list = byRank[r];
    if (requiredCardId !== null && getSamLocCardRank(requiredCardId) === r && list.includes(requiredCardId)) {
      return requiredCardId;
    }
    return list[0];
  };

  // 1. Singles (since suit doesn't matter, 1 per rank + requiredCardId suffices, or all <=10 cards)
  for (const card of sorted) {
    pushCandidate([card]);
  }

  // 2. Pairs, Triples, Quads
  for (let r = 0; r <= SAMLOC_PIG_RANK; r++) {
    const cards = byRank[r];
    if (cards.length >= 2) {
      if (requiredCardId !== null && getSamLocCardRank(requiredCardId) === r && cards.includes(requiredCardId)) {
        const other = cards.find((c) => c !== requiredCardId)!;
        pushCandidate([requiredCardId, other]);
      } else {
        pushCandidate([cards[0], cards[1]]);
      }
    }
    if (cards.length >= 3) {
      if (requiredCardId !== null && getSamLocCardRank(requiredCardId) === r && cards.includes(requiredCardId)) {
        const others = cards.filter((c) => c !== requiredCardId).slice(0, 2);
        pushCandidate([requiredCardId, ...others]);
      } else {
        pushCandidate([cards[0], cards[1], cards[2]]);
      }
    }
    if (cards.length === 4) {
      pushCandidate([...cards]);
    }
  }

  // 3. Standard straights (ranks 0..11, length 3..10)
  for (let start = 0; start < SAMLOC_PIG_RANK; start++) {
    if (byRank[start].length === 0) continue;
    for (let end = start + 2; end < SAMLOC_PIG_RANK; end++) {
      if (byRank[start + 1].length === 0 || byRank[end].length === 0) break;
      const cards: number[] = [];
      for (let r = start; r <= end; r++) {
        cards.push(pickOneOfRank(r));
      }
      pushCandidate(cards);
    }
  }

  // 4. Low straights: A-2-3... and 2-3-4...
  const lowSeqRanks = [
    SAMLOC_ACE_RANK, // idx 0 -> A (-2)
    SAMLOC_PIG_RANK, // idx 1 -> 2 (-1)
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, // 3..K
  ];
  for (const startPos of [0, 1]) {
    if (byRank[lowSeqRanks[startPos]].length === 0) continue;
    for (let endPos = startPos + 2; endPos < lowSeqRanks.length; endPos++) {
      if (byRank[lowSeqRanks[startPos + 1]].length === 0 || byRank[lowSeqRanks[endPos]].length === 0) {
        break;
      }
      if (endPos - startPos + 1 > 10) break;
      const cards: number[] = [];
      for (let p = startPos; p <= endPos; p++) {
        cards.push(pickOneOfRank(lowSeqRanks[p]));
      }
      pushCandidate(cards);
    }
  }

  return candidates;
}
