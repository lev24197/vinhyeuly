import type {
  TienLenCardInfo,
  TienLenCombo,
  TienLenInstantWinType,
  TienLenRankLabel,
  TienLenSuitSymbol,
} from './types.js';

export const TIENLEN_RANK_LABELS: readonly TienLenRankLabel[] = [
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

export const TIENLEN_SUIT_SYMBOLS: readonly TienLenSuitSymbol[] = [
  '♠',
  '♣',
  '♦',
  '♥',
] as const;

export const TIENLEN_PIG_RANK = 12; // Rank index for '2' (Heo)

export function isValidTienLenCardId(cardId: number): boolean {
  return Number.isInteger(cardId) && cardId >= 0 && cardId <= 51;
}

export function makeTienLenCardId(rank: number, suit: number): number {
  return rank * 4 + suit;
}

/**
 * Returns rank index: 0 = '3', 1 = '4', ..., 10 = 'K', 11 = 'A', 12 = '2' (Heo).
 */
export function getCardRank(cardId: number): number {
  return Math.floor(cardId / 4);
}

/**
 * Returns suit index: 0 = '♠', 1 = '♣', 2 = '♦', 3 = '♥'.
 */
export function getCardSuit(cardId: number): number {
  return cardId % 4;
}

export function formatCardLabel(cardId: number): string {
  if (!isValidTienLenCardId(cardId)) return '?';
  return `${TIENLEN_RANK_LABELS[getCardRank(cardId)]}${TIENLEN_SUIT_SYMBOLS[getCardSuit(cardId)]}`;
}

export function getTienLenCardInfo(cardId: number): TienLenCardInfo {
  const rank = getCardRank(cardId);
  const suit = getCardSuit(cardId);
  const rankLabel = TIENLEN_RANK_LABELS[rank] ?? '3';
  const suitSymbol = TIENLEN_SUIT_SYMBOLS[suit] ?? '♠';
  return {
    id: cardId,
    rank,
    suit,
    rankLabel,
    suitSymbol,
    label: `${rankLabel}${suitSymbol}`,
    isRed: suit === 2 || suit === 3,
    isPig: rank === TIENLEN_PIG_RANK,
  };
}

export function sortCardsByValue(cardIds: readonly number[]): number[] {
  return [...cardIds].sort((a, b) => a - b);
}

/**
 * Groups cards by natural Tiến Lên sets (Tứ quý -> Đôi thông -> Sám -> Sảnh -> Đôi -> Lẻ -> Heo)
 * while returning an exact permutation of the input cardIds.
 */
export function sortCardsByGroups(cardIds: readonly number[]): number[] {
  const sorted = sortCardsByValue(cardIds);
  const pigs: number[] = [];
  const byRank = new Map<number, number[]>();

  for (const card of sorted) {
    const rank = getCardRank(card);
    if (rank === TIENLEN_PIG_RANK) {
      pigs.push(card);
    } else {
      const list = byRank.get(rank);
      if (list) list.push(card);
      else byRank.set(rank, [card]);
    }
  }

  const result: number[] = [];

  // 1. Tứ quý (four of a kind, non-2)
  for (let r = 0; r < TIENLEN_PIG_RANK; r++) {
    const cards = byRank.get(r);
    if (cards && cards.length === 4) {
      result.push(...cards);
      byRank.delete(r);
    }
  }

  // 2. Đôi thông (3+ consecutive pairs, non-2)
  let r = 0;
  while (r < TIENLEN_PIG_RANK) {
    if ((byRank.get(r)?.length ?? 0) >= 2) {
      let end = r;
      while (end + 1 < TIENLEN_PIG_RANK && (byRank.get(end + 1)?.length ?? 0) >= 2) {
        end++;
      }
      if (end - r + 1 >= 3) {
        for (let k = r; k <= end; k++) {
          const cards = byRank.get(k)!;
          result.push(cards.shift()!, cards.shift()!);
          if (cards.length === 0) byRank.delete(k);
        }
        continue; // check again from r if extra pairs remained
      }
      r = end + 1;
    } else {
      r++;
    }
  }

  // 3. Sám cô (triples)
  for (let rank = 0; rank < TIENLEN_PIG_RANK; rank++) {
    const cards = byRank.get(rank);
    if (cards && cards.length === 3) {
      result.push(...cards);
      byRank.delete(rank);
    }
  }

  // 4. Sảnh (>= 3 consecutive ranks using remaining cards)
  let foundStraight = true;
  while (foundStraight) {
    foundStraight = false;
    let start = 0;
    while (start < TIENLEN_PIG_RANK) {
      if ((byRank.get(start)?.length ?? 0) >= 1) {
        let end = start;
        while (end + 1 < TIENLEN_PIG_RANK && (byRank.get(end + 1)?.length ?? 0) >= 1) {
          end++;
        }
        if (end - start + 1 >= 3) {
          for (let k = start; k <= end; k++) {
            const cards = byRank.get(k)!;
            result.push(cards.shift()!);
            if (cards.length === 0) byRank.delete(k);
          }
          foundStraight = true;
          break;
        }
        start = end + 1;
      } else {
        start++;
      }
    }
  }

  // 5. Đôi (pairs)
  for (let rank = 0; rank < TIENLEN_PIG_RANK; rank++) {
    const cards = byRank.get(rank);
    if (cards && cards.length >= 2) {
      result.push(cards.shift()!, cards.shift()!);
      if (cards.length === 0) byRank.delete(rank);
    }
  }

  // 6. Remaining singles sorted ascending
  for (let rank = 0; rank < TIENLEN_PIG_RANK; rank++) {
    const cards = byRank.get(rank);
    if (cards && cards.length > 0) {
      result.push(...cards);
      byRank.delete(rank);
    }
  }

  // 7. All 2s (Heo) at the right end
  result.push(...pigs);

  return result;
}

/**
 * Classifies a list of card IDs into a valid Tiến Lên Miền Nam combination,
 * or returns null if invalid.
 */
export function classifyCombo(cardIds: readonly number[]): TienLenCombo | null {
  if (!Array.isArray(cardIds) || cardIds.length === 0) return null;

  const seen = new Set<number>();
  for (const id of cardIds) {
    if (!isValidTienLenCardId(id) || seen.has(id)) return null;
    seen.add(id);
  }

  const cards = sortCardsByValue(cardIds);
  const len = cards.length;
  const ranks = cards.map(getCardRank);
  const maxCardId = cards[len - 1];
  const maxRank = ranks[len - 1];

  // 1. Single (Rác / Lẻ)
  if (len === 1) {
    return {
      type: 'single',
      cards,
      length: 1,
      maxCardId,
      maxRank,
      label: formatCardLabel(cards[0]),
    };
  }

  // 2. Pair (Đôi)
  if (len === 2) {
    if (ranks[0] === ranks[1]) {
      return {
        type: 'pair',
        cards,
        length: 2,
        maxCardId,
        maxRank,
        label: `Đôi ${TIENLEN_RANK_LABELS[maxRank]}`,
      };
    }
    return null;
  }

  // 3. Triple (Sám cô)
  if (len === 3 && ranks[0] === ranks[1] && ranks[1] === ranks[2]) {
    return {
      type: 'triple',
      cards,
      length: 3,
      maxCardId,
      maxRank,
      label: `Sám ${TIENLEN_RANK_LABELS[maxRank]}`,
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
      maxCardId,
      maxRank,
      label: `Tứ quý ${TIENLEN_RANK_LABELS[maxRank]}`,
    };
  }

  // 5. Straight (Sảnh >= 3 consecutive ranks, NO 2s!)
  if (len >= 3 && maxRank < TIENLEN_PIG_RANK) {
    let isStraight = true;
    for (let i = 1; i < len; i++) {
      if (ranks[i] !== ranks[i - 1] + 1) {
        isStraight = false;
        break;
      }
    }
    if (isStraight) {
      return {
        type: 'straight',
        cards,
        length: len,
        maxCardId,
        maxRank,
        label: len === 12 ? 'Sảnh Rồng 3–A' : `Sảnh ${len} lá`,
      };
    }
  }

  // 6. Double sequence (3+ consecutive pairs, NO 2s!)
  if (len >= 6 && len % 2 === 0 && maxRank < TIENLEN_PIG_RANK) {
    const pairCount = len / 2;
    let isDoubleSeq = true;
    for (let k = 0; k < pairCount; k++) {
      const r1 = ranks[k * 2];
      const r2 = ranks[k * 2 + 1];
      if (r1 !== r2) {
        isDoubleSeq = false;
        break;
      }
      if (k > 0 && r1 !== ranks[(k - 1) * 2] + 1) {
        isDoubleSeq = false;
        break;
      }
    }
    if (isDoubleSeq) {
      return {
        type: 'double_seq',
        cards,
        length: len,
        pairCount,
        maxCardId,
        maxRank,
        label: `${pairCount} đôi thông`,
      };
    }
  }

  return null;
}

/**
 * Checks whether `next` legally beats `prev` under authentic Tiến Lên Miền Nam rules,
 * including all Chặt Heo / Chặt Chồng cases.
 */
export function canBeatCombo(next: TienLenCombo, prev: TienLenCombo): boolean {
  // Same type & same length: strictly higher maxCardId wins
  if (next.type === prev.type && next.length === prev.length) {
    return next.maxCardId > prev.maxCardId;
  }

  const prevIsSinglePig = prev.type === 'single' && prev.maxRank === TIENLEN_PIG_RANK;
  const prevIsPairPig = prev.type === 'pair' && prev.maxRank === TIENLEN_PIG_RANK;
  const prevIsThreeDoubleSeq = prev.type === 'double_seq' && prev.length === 6;
  const prevIsFourOfKind = prev.type === 'four_of_kind';
  const prevIsFourPlusDoubleSeq = prev.type === 'double_seq' && prev.length >= 8;

  // 3 đôi thông beats single 2 (or smaller 3 đôi thông handled above)
  if (next.type === 'double_seq' && next.length === 6) {
    return prevIsSinglePig;
  }

  // Tứ quý beats single 2, pair of 2s, 3 đôi thông (or smaller tứ quý handled above)
  if (next.type === 'four_of_kind') {
    return prevIsSinglePig || prevIsPairPig || prevIsThreeDoubleSeq;
  }

  // 4+ đôi thông beats single 2, pair of 2s, 3 đôi thông, tứ quý, or smaller double_seq
  if (next.type === 'double_seq' && next.length >= 8) {
    if (prevIsSinglePig || prevIsPairPig || prevIsThreeDoubleSeq || prevIsFourOfKind) {
      return true;
    }
    if (prevIsFourPlusDoubleSeq && next.length > prev.length) {
      return true;
    }
  }

  return false;
}

export function isTienLenChatHeoMove(next: TienLenCombo, prev: TienLenCombo | null): boolean {
  if (!prev) return false;
  if (!canBeatCombo(next, prev)) return false;

  const prevIsPigOrSpecial =
    (prev.type === 'single' && prev.maxRank === TIENLEN_PIG_RANK) ||
    (prev.type === 'pair' && prev.maxRank === TIENLEN_PIG_RANK) ||
    (prev.type === 'double_seq' && prev.length >= 6) ||
    prev.type === 'four_of_kind';

  const nextIsSpecialCutter =
    next.type === 'four_of_kind' ||
    (next.type === 'double_seq' && next.length >= 6);

  // Chặt Heo specifically when a special cutter beats a 2, pair of 2s, or cuts a smaller special class
  return prevIsPigOrSpecial && nextIsSpecialCutter && next.type !== prev.type;
}

export function formatTienLenInstantWinLabel(type: TienLenInstantWinType): string {
  switch (type) {
    case 'tu_quy_2':
      return 'Tứ quý 2';
    case 'sanh_rong':
      return 'Sảnh Rồng (3–A)';
    case 'nam_doi_thong':
      return '5 Đôi Thông';
    case 'sau_doi':
      return '6 Đôi';
  }
}

/**
 * Checks whether a 13-card opening hand qualifies for Tới Trắng (Instant Win on deal):
 * - Tứ quý 2 (all four 2s)
 * - Sảnh Rồng (at least one card of every rank 3..A)
 * - 5 đôi thông (5 consecutive ranks with >= 2 cards each, no 2s)
 * - 6 đôi (6+ pairs total; four-of-a-kind counts as 2 pairs)
 */
export function checkTienLenInstantWin(hand: readonly number[]): TienLenInstantWinType | null {
  if (hand.length < 12) return null;

  const counts = new Array<number>(13).fill(0);
  for (const id of hand) {
    if (!isValidTienLenCardId(id)) return null;
    counts[getCardRank(id)]++;
  }

  // 1. Tứ quý 2
  if (counts[TIENLEN_PIG_RANK] === 4) {
    return 'tu_quy_2';
  }

  // 2. Sảnh Rồng (3..A, ranks 0..11)
  let hasDragon = true;
  for (let r = 0; r < TIENLEN_PIG_RANK; r++) {
    if (counts[r] < 1) {
      hasDragon = false;
      break;
    }
  }
  if (hasDragon) {
    return 'sanh_rong';
  }

  // 3. 5 đôi thông (ranks 0..11)
  let consecutivePairs = 0;
  for (let r = 0; r < TIENLEN_PIG_RANK; r++) {
    if (counts[r] >= 2) {
      consecutivePairs++;
      if (consecutivePairs >= 5) {
        return 'nam_doi_thong';
      }
    } else {
      consecutivePairs = 0;
    }
  }

  // 4. 6 đôi (across all ranks including 2s; quads count as 2 pairs)
  let pairTotal = 0;
  for (let r = 0; r <= TIENLEN_PIG_RANK; r++) {
    pairTotal += Math.floor(counts[r] / 2);
  }
  if (pairTotal >= 6) {
    return 'sau_doi';
  }

  return null;
}

export function formatTienLenComboLabel(combo: TienLenCombo): string {
  return combo.label;
}

/**
 * Generates representative legal combos from `hand` (all singles, pairs, triples,
 * quads, and all max-card variants of straights & double sequences) filtered by
 * optional `tableCombo` and `requiredCardId`.
 * Guaranteed to find a beating combo whenever one exists, with zero combinatorial explosion.
 */
export function findTienLenBeatingCombos(
  hand: readonly number[],
  tableCombo: TienLenCombo | null,
  requiredCardId: number | null = null
): TienLenCombo[] {
  const sorted = sortCardsByValue(hand);
  const byRank: number[][] = Array.from({ length: 13 }, () => []);
  for (const card of sorted) {
    if (isValidTienLenCardId(card)) {
      byRank[getCardRank(card)].push(card);
    }
  }

  const candidates: TienLenCombo[] = [];
  const seenKeys = new Set<string>();

  const pushCandidate = (cardIds: number[]) => {
    if (requiredCardId !== null && !cardIds.includes(requiredCardId)) return;
    const combo = classifyCombo(cardIds);
    if (!combo) return;
    if (tableCombo && !canBeatCombo(combo, tableCombo)) return;
    const key = combo.cards.join(',');
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      candidates.push(combo);
    }
  };

  const pickPairVariants = (cards: number[]): number[][] => {
    const out: number[][] = [];
    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) {
        out.push([cards[i], cards[j]]);
      }
    }
    return out;
  };

  // 1. Singles
  for (const card of sorted) {
    pushCandidate([card]);
  }

  // 2. Pairs, Triples, Quads
  for (let r = 0; r <= TIENLEN_PIG_RANK; r++) {
    const cards = byRank[r];
    if (cards.length >= 2) {
      for (const pair of pickPairVariants(cards)) {
        pushCandidate(pair);
      }
    }
    if (cards.length >= 3) {
      for (let i = 0; i < cards.length; i++) {
        for (let j = i + 1; j < cards.length; j++) {
          for (let k = j + 1; k < cards.length; k++) {
            pushCandidate([cards[i], cards[j], cards[k]]);
          }
        }
      }
    }
    if (cards.length === 4) {
      pushCandidate([...cards]);
    }
  }

  // 3. Straights (length 3..12, ranks 0..11)
  for (let start = 0; start < TIENLEN_PIG_RANK; start++) {
    if (byRank[start].length === 0) continue;
    for (let end = start + 2; end < TIENLEN_PIG_RANK; end++) {
      if (byRank[end].length === 0) break;
      // Check intermediate rank presence (guaranteed since we break when missing, wait check start+1 too)
      if (byRank[start + 1].length === 0) break;

      const base: number[] = [];
      for (let r = start; r < end; r++) {
        if (requiredCardId !== null && getCardRank(requiredCardId) === r && byRank[r].includes(requiredCardId)) {
          base.push(requiredCardId);
        } else {
          base.push(byRank[r][0]);
        }
      }

      // Try each available top card to cover every possible maxCardId
      for (const topCard of byRank[end]) {
        pushCandidate([...base, topCard]);
      }
    }
  }

  // 4. Double sequences (3..6 consecutive pairs, ranks 0..11)
  for (let start = 0; start < TIENLEN_PIG_RANK; start++) {
    if (byRank[start].length < 2) continue;
    for (let end = start + 2; end < TIENLEN_PIG_RANK; end++) {
      if (byRank[start + 1].length < 2) break;
      if (byRank[end].length < 2) break;

      const base: number[] = [];
      for (let r = start; r < end; r++) {
        const cards = byRank[r];
        if (requiredCardId !== null && getCardRank(requiredCardId) === r && cards.includes(requiredCardId)) {
          const other = cards.find((c) => c !== requiredCardId)!;
          base.push(requiredCardId, other);
        } else {
          base.push(cards[0], cards[1]);
        }
      }

      for (const topPair of pickPairVariants(byRank[end])) {
        pushCandidate([...base, ...topPair]);
      }
    }
  }

  return candidates;
}
