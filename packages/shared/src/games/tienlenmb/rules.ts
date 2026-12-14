import type {
  TienLenMBCardInfo,
  TienLenMBColor,
  TienLenMBCombo,
  TienLenMBInstantWinType,
  TienLenMBRankLabel,
  TienLenMBSuitSymbol,
} from './types.js';

export const TIENLENMB_RANK_LABELS: readonly TienLenMBRankLabel[] = [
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

export const TIENLENMB_SUIT_SYMBOLS: readonly TienLenMBSuitSymbol[] = [
  '♠',
  '♣',
  '♦',
  '♥',
] as const;

export const TIENLENMB_PIG_RANK = 12;

export function isValidTienLenMBCardId(cardId: number): boolean {
  return Number.isInteger(cardId) && cardId >= 0 && cardId <= 51;
}

export function makeTienLenMBCardId(rank: number, suit: number): number {
  return rank * 4 + suit;
}

export function getTienLenMBCardRank(cardId: number): number {
  return Math.floor(cardId / 4);
}

export function getTienLenMBCardSuit(cardId: number): number {
  return cardId % 4;
}

export function getTienLenMBCardColor(cardId: number): TienLenMBColor {
  const s = getTienLenMBCardSuit(cardId);
  return s === 2 || s === 3 ? 'red' : 'black';
}

export function formatTienLenMBCardLabel(cardId: number): string {
  if (!isValidTienLenMBCardId(cardId)) return '?';
  return `${TIENLENMB_RANK_LABELS[getTienLenMBCardRank(cardId)]}${TIENLENMB_SUIT_SYMBOLS[getTienLenMBCardSuit(cardId)]}`;
}

export function getTienLenMBCardInfo(cardId: number): TienLenMBCardInfo {
  const rank = getTienLenMBCardRank(cardId);
  const suit = getTienLenMBCardSuit(cardId);
  const isRed = suit === 2 || suit === 3;
  const rankLabel = TIENLENMB_RANK_LABELS[rank] ?? '3';
  const suitSymbol = TIENLENMB_SUIT_SYMBOLS[suit] ?? '♠';
  return {
    id: cardId,
    rank,
    suit,
    color: isRed ? 'red' : 'black',
    rankLabel,
    suitSymbol,
    label: `${rankLabel}${suitSymbol}`,
    isRed,
    isPig: rank === TIENLENMB_PIG_RANK,
  };
}

export function sortTienLenMBCards(cardIds: readonly number[]): number[] {
  return [...cardIds].sort((a, b) => a - b);
}

/**
 * Classifies a combination under strict Tiến Lên Miền Bắc rules:
 * - single: 1 card (tracks exact suit)
 * - pair: 2 same-rank cards that MUST be the SAME COLOR (♠♣ Black or ♦♥ Red!)
 * - triple: 3 same-rank cards (tracks dominant color: 2 Red = 'red', 2 Black = 'black')
 * - four_of_kind (Tứ quý): 4 same-rank cards
 * - straight: >= 3 consecutive ranks (NO 2s) that MUST be the EXACT SAME SUIT (đồng chất!)
 * - double_seq: 3+ consecutive same-color pairs (6+ cards, NO 2s)
 */
export function classifyTienLenMBCombo(cardIds: readonly number[]): TienLenMBCombo | null {
  if (!Array.isArray(cardIds) || cardIds.length === 0) return null;

  const seen = new Set<number>();
  for (const id of cardIds) {
    if (!isValidTienLenMBCardId(id) || seen.has(id)) return null;
    seen.add(id);
  }

  const cards = sortTienLenMBCards(cardIds);
  const len = cards.length;
  const ranks = cards.map(getTienLenMBCardRank);
  const suits = cards.map(getTienLenMBCardSuit);
  const maxCardId = cards[len - 1];
  const maxRank = ranks[len - 1];

  // 1. Single
  if (len === 1) {
    return {
      type: 'single',
      cards,
      length: 1,
      maxCardId,
      maxRank,
      suit: suits[0],
      color: getTienLenMBCardColor(cards[0]),
      label: formatTienLenMBCardLabel(cards[0]),
    };
  }

  // 2. Pair — STRICT SAME COLOR (Đỏ với Đỏ ♦♥, Đen với Đen ♠♣)
  if (len === 2) {
    if (ranks[0] === ranks[1]) {
      const c0 = getTienLenMBCardColor(cards[0]);
      const c1 = getTienLenMBCardColor(cards[1]);
      if (c0 === c1) {
        return {
          type: 'pair',
          cards,
          length: 2,
          maxCardId,
          maxRank,
          suit: null,
          color: c0,
          label: `Đôi ${TIENLENMB_RANK_LABELS[maxRank]} ${c0 === 'red' ? 'Đỏ' : 'Đen'}`,
        };
      }
    }
    return null;
  }

  // 3. Triple (3 of a kind — tracks dominant color: 2 Red => 'red', 2 Black => 'black')
  if (len === 3 && ranks[0] === ranks[1] && ranks[1] === ranks[2]) {
    const redCount = cards.filter((id) => getTienLenMBCardColor(id) === 'red').length;
    const domColor: TienLenMBColor = redCount >= 2 ? 'red' : 'black';
    return {
      type: 'triple',
      cards,
      length: 3,
      maxCardId,
      maxRank,
      suit: null,
      color: domColor,
      label: `Sám ${TIENLENMB_RANK_LABELS[maxRank]} ${domColor === 'red' ? 'Đỏ' : 'Đen'}`,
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
      suit: null,
      color: null,
      label: `Tứ quý ${TIENLENMB_RANK_LABELS[maxRank]}`,
    };
  }

  // 5. Straight — STRICT ĐỒNG CHẤT (exact same suit, >= 3 consecutive ranks, NO 2s!)
  if (len >= 3 && maxRank < TIENLENMB_PIG_RANK) {
    const firstSuit = suits[0];
    let ok = true;
    for (let i = 1; i < len; i++) {
      if (ranks[i] !== ranks[i - 1] + 1 || suits[i] !== firstSuit) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return {
        type: 'straight',
        cards,
        length: len,
        maxCardId,
        maxRank,
        suit: firstSuit,
        color: getTienLenMBCardColor(cards[0]),
        label: `Sảnh ${len} lá ${TIENLENMB_SUIT_SYMBOLS[firstSuit]}`,
      };
    }
  }

  // 6. Double sequence (3+ consecutive same-color pairs, NO 2s)
  if (len >= 6 && len % 2 === 0 && maxRank < TIENLENMB_PIG_RANK) {
    const pairCount = len / 2;
    let ok = true;
    for (let k = 0; k < pairCount; k++) {
      const i0 = k * 2;
      const i1 = i0 + 1;
      if (
        ranks[i0] !== ranks[i1] ||
        getTienLenMBCardColor(cards[i0]) !== getTienLenMBCardColor(cards[i1])
      ) {
        ok = false;
        break;
      }
      if (k > 0 && ranks[i0] !== ranks[(k - 1) * 2] + 1) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return {
        type: 'double_seq',
        cards,
        length: len,
        maxCardId,
        maxRank,
        suit: null,
        color: null,
        label: `${pairCount} đôi thông`,
      };
    }
  }

  return null;
}

/**
 * Strict Northern Vietnamese Tiến Lên Miền Bắc beating rules:
 * - Single: must match EXACT SAME SUIT & higher rank (e.g. 5♥ beaten by higher ♥ or 2♥);
 *   2 vs 2 also allows higher suit (2♥ > 2♦ > 2♣ > 2♠).
 * - Pair: must match SAME COLOR & higher rank (Red 2s also beats Black 2s!).
 * - Triple: must match SAME DOMINANT COLOR & higher rank.
 * - Straight: must match SAME LENGTH & EXACT SAME SUIT & higher top rank!
 * - Chặt Heo: Tứ quý beats single 2, pair of 2s, 3 đôi thông, or smaller Tứ quý;
 *   3 đôi thông beats single 2 or smaller 3 đôi thông!
 */
export function canBeatTienLenMBCombo(
  next: TienLenMBCombo,
  prev: TienLenMBCombo
): boolean {
  // Single
  if (next.type === 'single' && prev.type === 'single') {
    if (next.maxRank === TIENLENMB_PIG_RANK && prev.maxRank === TIENLENMB_PIG_RANK) {
      return (next.suit ?? 0) > (prev.suit ?? 0);
    }
    return next.suit === prev.suit && next.maxRank > prev.maxRank;
  }

  // Pair
  if (next.type === 'pair' && prev.type === 'pair') {
    if (next.maxRank === TIENLENMB_PIG_RANK && prev.maxRank === TIENLENMB_PIG_RANK) {
      return next.color === 'red' && prev.color === 'black';
    }
    return next.color === prev.color && next.maxRank > prev.maxRank;
  }

  // Triple
  if (next.type === 'triple' && prev.type === 'triple') {
    return next.color === prev.color && next.maxRank > prev.maxRank;
  }

  // Straight (strict đồng chất!)
  if (next.type === 'straight' && prev.type === 'straight') {
    return (
      next.length === prev.length &&
      next.suit === prev.suit &&
      next.maxRank > prev.maxRank
    );
  }

  // Four of a kind
  if (next.type === 'four_of_kind') {
    if (prev.type === 'four_of_kind') return next.maxRank > prev.maxRank;
    if (prev.type === 'single' && prev.maxRank === TIENLENMB_PIG_RANK) return true;
    if (prev.type === 'pair' && prev.maxRank === TIENLENMB_PIG_RANK) return true;
    if (prev.type === 'double_seq' && prev.length === 6) return true;
    return false;
  }

  // Double sequence (3+ đôi thông)
  if (next.type === 'double_seq') {
    if (prev.type === 'double_seq' && next.length === prev.length) {
      return next.maxCardId > prev.maxCardId;
    }
    if (prev.type === 'single' && prev.maxRank === TIENLENMB_PIG_RANK) return true;
    if (next.length >= 8) {
      if (prev.type === 'pair' && prev.maxRank === TIENLENMB_PIG_RANK) return true;
      if (prev.type === 'four_of_kind') return true;
      if (prev.type === 'double_seq' && next.length > prev.length) return true;
    }
  }

  return false;
}

export function isTienLenMBChatHeo(
  next: TienLenMBCombo,
  prev: TienLenMBCombo | null
): boolean {
  if (!prev || !canBeatTienLenMBCombo(next, prev)) return false;
  const prevIsPigOrSpecial =
    (prev.type === 'single' && prev.maxRank === TIENLENMB_PIG_RANK) ||
    (prev.type === 'pair' && prev.maxRank === TIENLENMB_PIG_RANK) ||
    prev.type === 'double_seq' ||
    prev.type === 'four_of_kind';
  const nextIsCutter =
    next.type === 'four_of_kind' || next.type === 'double_seq';
  return prevIsPigOrSpecial && nextIsCutter && next.type !== prev.type;
}

export function checkTienLenMBInstantWin(
  hand: readonly number[]
): TienLenMBInstantWinType | null {
  if (hand.length < 12) return null;
  const counts = new Array<number>(13).fill(0);
  for (const cid of hand) {
    if (!isValidTienLenMBCardId(cid)) return null;
    counts[getTienLenMBCardRank(cid)]++;
  }

  if (counts[TIENLENMB_PIG_RANK] === 4) return 'tu_quy_2';

  let hasDragon = true;
  for (let r = 0; r < TIENLENMB_PIG_RANK; r++) {
    if (counts[r] < 1) {
      hasDragon = false;
      break;
    }
  }
  if (hasDragon) return 'sanh_rong';

  // Count same-color pairs across all ranks
  let sameColorPairs = 0;
  for (let r = 0; r <= TIENLENMB_PIG_RANK; r++) {
    const black = hand.filter(
      (c) => getTienLenMBCardRank(c) === r && getTienLenMBCardColor(c) === 'black'
    ).length;
    const red = hand.filter(
      (c) => getTienLenMBCardRank(c) === r && getTienLenMBCardColor(c) === 'red'
    ).length;
    sameColorPairs += Math.floor(black / 2) + Math.floor(red / 2);
  }
  if (sameColorPairs >= 6) return 'sau_doi';

  return null;
}

export function formatTienLenMBInstantWinLabel(
  type: TienLenMBInstantWinType
): string {
  switch (type) {
    case 'tu_quy_2':
      return 'Tứ quý 2';
    case 'sanh_rong':
      return 'Sảnh Rồng (3–A)';
    case 'sau_doi':
      return '6 Đôi Đồng Màu';
  }
}

export function findTienLenMBBeatingCombos(
  hand: readonly number[],
  tableCombo: TienLenMBCombo | null,
  requiredCardId: number | null = null
): TienLenMBCombo[] {
  const sorted = sortTienLenMBCards(hand);
  const byRank: number[][] = Array.from({ length: 13 }, () => []);
  const bySuit: number[][] = [[], [], [], []];

  for (const cid of sorted) {
    if (!isValidTienLenMBCardId(cid)) continue;
    byRank[getTienLenMBCardRank(cid)].push(cid);
    bySuit[getTienLenMBCardSuit(cid)].push(cid);
  }

  const out: TienLenMBCombo[] = [];
  const seen = new Set<string>();

  const push = (ids: number[]) => {
    if (requiredCardId !== null && !ids.includes(requiredCardId)) return;
    const combo = classifyTienLenMBCombo(ids);
    if (!combo) return;
    if (tableCombo && !canBeatTienLenMBCombo(combo, tableCombo)) return;
    const key = combo.cards.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      out.push(combo);
    }
  };

  // 1. Singles
  for (const cid of sorted) push([cid]);

  // 2. Same-color pairs, triples, quads
  for (let r = 0; r <= TIENLENMB_PIG_RANK; r++) {
    const cards = byRank[r];
    if (cards.length >= 2) {
      const blacks = cards.filter((c) => getTienLenMBCardColor(c) === 'black');
      const reds = cards.filter((c) => getTienLenMBCardColor(c) === 'red');
      if (blacks.length === 2) push(blacks);
      if (reds.length === 2) push(reds);
    }
    if (cards.length >= 3) {
      for (let i = 0; i < cards.length; i++) {
        for (let j = i + 1; j < cards.length; j++) {
          for (let k = j + 1; k < cards.length; k++) {
            push([cards[i], cards[j], cards[k]]);
          }
        }
      }
    }
    if (cards.length === 4) push([...cards]);
  }

  // 3. Same-suit straights (đồng chất, length 3..12, no 2s)
  for (let s = 0; s < 4; s++) {
    const suited = bySuit[s].filter((c) => getTienLenMBCardRank(c) < TIENLENMB_PIG_RANK);
    for (let i = 0; i < suited.length; i++) {
      const run: number[] = [suited[i]];
      for (let j = i + 1; j < suited.length; j++) {
        if (getTienLenMBCardRank(suited[j]) === getTienLenMBCardRank(run[run.length - 1]) + 1) {
          run.push(suited[j]);
          if (run.length >= 3) push([...run]);
        } else {
          break;
        }
      }
    }
  }

  // 4. Double sequences (3+ consecutive same-color pairs, no 2s)
  const sameColorPairByRank: number[][][] = Array.from({ length: 12 }, (_, r) => {
    const cards = byRank[r];
    const pairs: number[][] = [];
    const blacks = cards.filter((c) => getTienLenMBCardColor(c) === 'black');
    const reds = cards.filter((c) => getTienLenMBCardColor(c) === 'red');
    if (blacks.length === 2) pairs.push(blacks);
    if (reds.length === 2) pairs.push(reds);
    return pairs;
  });

  for (let start = 0; start < 12; start++) {
    if (sameColorPairByRank[start].length === 0) continue;
    for (let end = start + 2; end < 12; end++) {
      if (
        sameColorPairByRank[start + 1].length === 0 ||
        sameColorPairByRank[end].length === 0
      ) {
        break;
      }
      const chosen: number[] = [];
      for (let r = start; r <= end; r++) {
        const pairList = sameColorPairByRank[r];
        const reqPair =
          requiredCardId !== null
            ? pairList.find((p) => p.includes(requiredCardId))
            : undefined;
        chosen.push(...(reqPair ?? pairList[0]));
      }
      push(chosen);
    }
  }

  return out;
}
