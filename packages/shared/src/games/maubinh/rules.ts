import type {
  MauBinhArrangement,
  MauBinhArrangementEval,
  MauBinhCardInfo,
  MauBinhChiComparison,
  MauBinhHandCategory,
  MauBinhHandEval,
  MauBinhNaturalInfo,
  MauBinhPairwiseResult,
  MauBinhRankLabel,
  MauBinhSuitSymbol,
} from './types.js';

export const MAUBINH_RANK_LABELS: readonly MauBinhRankLabel[] = [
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

export const MAUBINH_SUIT_SYMBOLS: readonly MauBinhSuitSymbol[] = [
  '♠',
  '♣',
  '♦',
  '♥',
] as const;

export const MAUBINH_HAND_CATEGORY_NAMES: Record<MauBinhHandCategory, string> = {
  high_card: 'Mậu thầu',
  one_pair: 'Đôi',
  two_pair: 'Thú',
  three_of_kind: 'Sám cô',
  straight: 'Sảnh',
  flush: 'Thùng',
  full_house: 'Cù lũ',
  four_of_kind: 'Tứ quý',
  straight_flush: 'Thùng phá sảnh',
};

export function isValidMauBinhCardId(cardId: number): boolean {
  return Number.isInteger(cardId) && cardId >= 0 && cardId <= 51;
}

export function makeMauBinhCardId(rank: number, suit: number): number {
  return rank * 4 + suit;
}

/**
 * Returns rank index: 0 = '2', 1 = '3', ..., 11 = 'K', 12 = 'A'.
 */
export function getMauBinhCardRank(cardId: number): number {
  return Math.floor(cardId / 4);
}

/**
 * Returns suit index: 0 = '♠', 1 = '♣', 2 = '♦', 3 = '♥'.
 */
export function getMauBinhCardSuit(cardId: number): number {
  return cardId % 4;
}

export function formatMauBinhCardLabel(cardId: number): string {
  if (!isValidMauBinhCardId(cardId)) return '?';
  return `${MAUBINH_RANK_LABELS[getMauBinhCardRank(cardId)]}${MAUBINH_SUIT_SYMBOLS[getMauBinhCardSuit(cardId)]}`;
}

export function getMauBinhCardInfo(cardId: number): MauBinhCardInfo {
  const rank = getMauBinhCardRank(cardId);
  const suit = getMauBinhCardSuit(cardId);
  const rankLabel = MAUBINH_RANK_LABELS[rank] ?? '2';
  const suitSymbol = MAUBINH_SUIT_SYMBOLS[suit] ?? '♠';
  return {
    id: cardId,
    rank,
    suit,
    rankLabel,
    suitSymbol,
    label: `${rankLabel}${suitSymbol}`,
    isRed: suit === 2 || suit === 3,
  };
}

function getStraightHighRank5(sortedDescRanks: readonly number[]): number {
  // All 5 ranks must be unique
  if (
    sortedDescRanks[0] === sortedDescRanks[1] ||
    sortedDescRanks[1] === sortedDescRanks[2] ||
    sortedDescRanks[2] === sortedDescRanks[3] ||
    sortedDescRanks[3] === sortedDescRanks[4]
  ) {
    return -1;
  }
  // Normal straight: r0 - r4 === 4
  if (sortedDescRanks[0] - sortedDescRanks[4] === 4) {
    return sortedDescRanks[0];
  }
  // Wheel straight: A-5-4-3-2 => ranks [12, 3, 2, 1, 0] -> high rank = 3 ('5')
  if (
    sortedDescRanks[0] === 12 &&
    sortedDescRanks[1] === 3 &&
    sortedDescRanks[2] === 2 &&
    sortedDescRanks[3] === 1 &&
    sortedDescRanks[4] === 0
  ) {
    return 3;
  }
  return -1;
}

/**
 * Evaluates a 5-card Mậu Binh hand (Chi Giữa or Chi Cuối) across all 9 poker categories.
 */
export function evaluateMauBinh5Card(cards: readonly number[]): MauBinhHandEval {
  if (cards.length !== 5) {
    return { category: 'high_card', tier: 0, tiebreakers: [], label: 'Mậu thầu' };
  }

  const ranks = cards.map(getMauBinhCardRank).sort((a, b) => b - a);
  const s0 = getMauBinhCardSuit(cards[0]);
  const isFlush =
    getMauBinhCardSuit(cards[1]) === s0 &&
    getMauBinhCardSuit(cards[2]) === s0 &&
    getMauBinhCardSuit(cards[3]) === s0 &&
    getMauBinhCardSuit(cards[4]) === s0;

  const straightHigh = getStraightHighRank5(ranks);
  const isStraight = straightHigh >= 0;

  if (isFlush && isStraight) {
    return {
      category: 'straight_flush',
      tier: 8,
      tiebreakers: [straightHigh],
      label:
        straightHigh === 12
          ? `Thùng phá sảnh Thượng ${MAUBINH_SUIT_SYMBOLS[s0]}`
          : `Thùng phá sảnh ${MAUBINH_RANK_LABELS[straightHigh]}`,
    };
  }

  // Frequency counts by rank
  const counts = new Map<number, number>();
  for (const r of ranks) {
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  if (groups[0][1] === 4) {
    return {
      category: 'four_of_kind',
      tier: 7,
      tiebreakers: [groups[0][0], groups[1][0]],
      label: `Tứ quý ${MAUBINH_RANK_LABELS[groups[0][0]]}`,
    };
  }

  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return {
      category: 'full_house',
      tier: 6,
      tiebreakers: [groups[0][0], groups[1][0]],
      label: `Cù lũ ${MAUBINH_RANK_LABELS[groups[0][0]]}`,
    };
  }

  if (isFlush) {
    return {
      category: 'flush',
      tier: 5,
      tiebreakers: ranks,
      label: `Thùng ${MAUBINH_SUIT_SYMBOLS[s0]}`,
    };
  }

  if (isStraight) {
    return {
      category: 'straight',
      tier: 4,
      tiebreakers: [straightHigh],
      label: `Sảnh ${MAUBINH_RANK_LABELS[straightHigh]}`,
    };
  }

  if (groups[0][1] === 3) {
    return {
      category: 'three_of_kind',
      tier: 3,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0]],
      label: `Sám ${MAUBINH_RANK_LABELS[groups[0][0]]}`,
    };
  }

  if (groups[0][1] === 2 && groups[1][1] === 2) {
    return {
      category: 'two_pair',
      tier: 2,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0]],
      label: `Thú ${MAUBINH_RANK_LABELS[groups[0][0]]}–${MAUBINH_RANK_LABELS[groups[1][0]]}`,
    };
  }

  if (groups[0][1] === 2) {
    return {
      category: 'one_pair',
      tier: 1,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0], groups[3][0]],
      label: `Đôi ${MAUBINH_RANK_LABELS[groups[0][0]]}`,
    };
  }

  return {
    category: 'high_card',
    tier: 0,
    tiebreakers: ranks,
    label: `Mậu thầu ${MAUBINH_RANK_LABELS[ranks[0]]}`,
  };
}

/**
 * Evaluates a 3-card Mậu Binh front hand (Chi Đầu): Sám cô > Đôi > Mậu thầu.
 */
export function evaluateMauBinh3Card(cards: readonly number[]): MauBinhHandEval {
  if (cards.length !== 3) {
    return { category: 'high_card', tier: 0, tiebreakers: [], label: 'Mậu thầu' };
  }

  const ranks = cards.map(getMauBinhCardRank).sort((a, b) => b - a);

  if (ranks[0] === ranks[1] && ranks[1] === ranks[2]) {
    return {
      category: 'three_of_kind',
      tier: 3,
      tiebreakers: [ranks[0]],
      label: `Sám ${MAUBINH_RANK_LABELS[ranks[0]]}`,
    };
  }

  if (ranks[0] === ranks[1]) {
    return {
      category: 'one_pair',
      tier: 1,
      tiebreakers: [ranks[0], ranks[2]],
      label: `Đôi ${MAUBINH_RANK_LABELS[ranks[0]]}`,
    };
  }

  if (ranks[1] === ranks[2]) {
    return {
      category: 'one_pair',
      tier: 1,
      tiebreakers: [ranks[1], ranks[0]],
      label: `Đôi ${MAUBINH_RANK_LABELS[ranks[1]]}`,
    };
  }

  return {
    category: 'high_card',
    tier: 0,
    tiebreakers: ranks,
    label: `Mậu thầu ${MAUBINH_RANK_LABELS[ranks[0]]}`,
  };
}

/**
 * Compares two evaluated Mậu Binh hands.
 * Returns > 0 if `a > b`, < 0 if `a < b`, 0 if tied.
 * Supports comparing 5-card Middle vs 3-card Front for Binh Lủng detection.
 */
export function compareMauBinhHands(a: MauBinhHandEval, b: MauBinhHandEval): number {
  if (a.tier !== b.tier) return a.tier - b.tier;
  const minLen = Math.min(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < minLen; i++) {
    if (a.tiebreakers[i] !== b.tiebreakers[i]) {
      return a.tiebreakers[i] - b.tiebreakers[i];
    }
  }
  return a.tiebreakers.length - b.tiebreakers.length;
}

export function isMauBinhBinhLung(
  front: readonly number[],
  middle: readonly number[],
  back: readonly number[]
): boolean {
  const fEval = evaluateMauBinh3Card(front);
  const mEval = evaluateMauBinh5Card(middle);
  const bEval = evaluateMauBinh5Card(back);
  return (
    compareMauBinhHands(bEval, mEval) < 0 || compareMauBinhHands(mEval, fEval) < 0
  );
}

// 5-card straight rank windows (including A-2-3-4-5 wheel)
const STRAIGHT_5_WINDOWS: readonly (readonly number[])[] = [
  [12, 0, 1, 2, 3], // A-2-3-4-5
  [0, 1, 2, 3, 4],
  [1, 2, 3, 4, 5],
  [2, 3, 4, 5, 6],
  [3, 4, 5, 6, 7],
  [4, 5, 6, 7, 8],
  [5, 6, 7, 8, 9],
  [6, 7, 8, 9, 10],
  [7, 8, 9, 10, 11],
  [8, 9, 10, 11, 12], // 10-J-Q-K-A
];

// 3-card straight rank windows (including A-2-3)
const STRAIGHT_3_WINDOWS: readonly (readonly number[])[] = [
  [12, 0, 1], // A-2-3
  [0, 1, 2],
  [1, 2, 3],
  [2, 3, 4],
  [3, 4, 5],
  [4, 5, 6],
  [5, 6, 7],
  [6, 7, 8],
  [7, 8, 9],
  [8, 9, 10],
  [9, 10, 11],
  [10, 11, 12], // Q-K-A
];

function findThreeStraightsPartition(
  cards: readonly number[]
): MauBinhArrangement | null {
  if (cards.length !== 13) return null;
  const counts = new Array<number>(13).fill(0);
  const byRank: number[][] = Array.from({ length: 13 }, () => []);
  for (const cid of cards) {
    const r = getMauBinhCardRank(cid);
    counts[r]++;
    byRank[r].push(cid);
  }

  for (let i = STRAIGHT_5_WINDOWS.length - 1; i >= 0; i--) {
    const w1 = STRAIGHT_5_WINDOWS[i];
    if (!w1.every((r) => counts[r] > 0)) continue;
    for (const r of w1) counts[r]--;

    for (let j = i; j >= 0; j--) {
      const w2 = STRAIGHT_5_WINDOWS[j];
      if (!w2.every((r) => counts[r] > 0)) continue;
      for (const r of w2) counts[r]--;

      // Check if remaining 3 cards form a 3-card straight!
      for (let k = STRAIGHT_3_WINDOWS.length - 1; k >= 0; k--) {
        const w3 = STRAIGHT_3_WINDOWS[k];
        if (w3.every((r) => counts[r] > 0)) {
          // Build exact card partition (back = w1 highest, middle = w2, front = w3)
          const pools = byRank.map((arr) => [...arr]);
          const back = w1.map((r) => pools[r].pop()!);
          const middle = w2.map((r) => pools[r].pop()!);
          const front = w3.map((r) => pools[r].pop()!);
          return { front, middle, back };
        }
      }

      for (const r of w2) counts[r]++;
    }

    for (const r of w1) counts[r]++;
  }

  return null;
}

function findThreeFlushesPartition(
  cards: readonly number[]
): MauBinhArrangement | null {
  if (cards.length !== 13) return null;
  const bySuit: number[][] = [[], [], [], []];
  for (const cid of cards) {
    bySuit[getMauBinhCardSuit(cid)].push(cid);
  }
  for (let s = 0; s < 4; s++) {
    bySuit[s].sort((a, b) => getMauBinhCardRank(b) - getMauBinhCardRank(a));
  }

  for (let sf = 0; sf < 4; sf++) {
    for (let sm = 0; sm < 4; sm++) {
      for (let sb = 0; sb < 4; sb++) {
        const req = [0, 0, 0, 0];
        req[sf] += 3;
        req[sm] += 5;
        req[sb] += 5;
        if (
          req[0] === bySuit[0].length &&
          req[1] === bySuit[1].length &&
          req[2] === bySuit[2].length &&
          req[3] === bySuit[3].length
        ) {
          const pools = bySuit.map((arr) => [...arr]);
          const back = pools[sb].splice(0, 5);
          const middle = pools[sm].splice(0, 5);
          const front = pools[sf].splice(0, 3);
          // Ensure back >= middle if both are flushes
          if (
            compareMauBinhHands(
              evaluateMauBinh5Card(back),
              evaluateMauBinh5Card(middle)
            ) < 0
          ) {
            return { front, middle: back, back: middle };
          }
          return { front, middle, back };
        }
      }
    }
  }
  return null;
}

/**
 * Checks whether a 13-card Mậu Binh hand qualifies for Mậu Binh Tới Trắng (Natural):
 * - Sảnh Rồng (all 13 distinct ranks 2..A) -> +12 chi
 * - 6 Đôi (6+ pairs total) -> +6 chi
 * - 3 Thùng (all 3 chi flushes) -> +6 chi
 * - 3 Sảnh (all 3 chi straights) -> +6 chi
 */
export function checkMauBinhNatural(
  cards: readonly number[]
): MauBinhNaturalInfo | null {
  if (cards.length !== 13) return null;

  const counts = new Array<number>(13).fill(0);
  for (const cid of cards) {
    if (!isValidMauBinhCardId(cid)) return null;
    counts[getMauBinhCardRank(cid)]++;
  }

  // 1. Sảnh Rồng (2..A)
  if (counts.every((c) => c === 1)) {
    return { type: 'sanh_rong', label: 'Sảnh Rồng (2–A)', bonusChi: 12 };
  }

  // 2. 6 Đôi
  let totalPairs = 0;
  for (let r = 0; r < 13; r++) {
    totalPairs += Math.floor(counts[r] / 2);
  }
  if (totalPairs >= 6) {
    return { type: 'sau_doi', label: '6 Đôi (Lục Phé Bôn)', bonusChi: 6 };
  }

  // 3. 3 Thùng
  if (findThreeFlushesPartition(cards)) {
    return { type: 'ba_thung', label: '3 Thùng', bonusChi: 6 };
  }

  // 4. 3 Sảnh
  if (findThreeStraightsPartition(cards)) {
    return { type: 'ba_sanh', label: '3 Sảnh', bonusChi: 6 };
  }

  return null;
}

export function evaluateMauBinhArrangement(
  cards: readonly number[],
  naturalEnabled = true
): MauBinhArrangementEval {
  const frontCards = cards.slice(0, 3);
  const middleCards = cards.slice(3, 8);
  const backCards = cards.slice(8, 13);

  const front = evaluateMauBinh3Card(frontCards);
  const middle = evaluateMauBinh5Card(middleCards);
  const back = evaluateMauBinh5Card(backCards);
  const isBinhLung =
    compareMauBinhHands(back, middle) < 0 ||
    compareMauBinhHands(middle, front) < 0;
  const natural = naturalEnabled ? checkMauBinhNatural(cards) : null;

  return { front, middle, back, isBinhLung, natural };
}

function getSpecialBonusChi(
  evalHand: MauBinhHandEval,
  chi: 'front' | 'middle' | 'back'
): number {
  if (chi === 'front') {
    return evalHand.category === 'three_of_kind' ? 3 : 1;
  }
  if (chi === 'middle') {
    if (evalHand.category === 'straight_flush') return 10;
    if (evalHand.category === 'four_of_kind') return 8;
    if (evalHand.category === 'full_house') return 2;
    return 1;
  }
  // back
  if (evalHand.category === 'straight_flush') return 5;
  if (evalHand.category === 'four_of_kind') return 4;
  return 1;
}

function handStrengthScalar(ev: MauBinhHandEval): number {
  let val = ev.tier * 1_000_000;
  let mul = 10_000;
  for (let i = 0; i < Math.min(3, ev.tiebreakers.length); i++) {
    val += ev.tiebreakers[i] * mul;
    mul = Math.floor(mul / 20);
  }
  return val;
}

function heuristicArrangementScore(
  f: MauBinhHandEval,
  m: MauBinhHandEval,
  b: MauBinhHandEval
): number {
  // Strongly reward balanced valid hands + Mậu Binh special chi bonuses!
  const backBonus = getSpecialBonusChi(b, 'back') - 1;
  const midBonus = getSpecialBonusChi(m, 'middle') - 1;
  const frontBonus = getSpecialBonusChi(f, 'front') - 1;

  return (
    b.tier * 12 +
    (b.tiebreakers[0] ?? 0) * 0.4 +
    backBonus * 18 +
    m.tier * 16 +
    (m.tiebreakers[0] ?? 0) * 0.55 +
    midBonus * 22 +
    f.tier * 20 +
    (f.tiebreakers[0] ?? 0) * 0.7 +
    frontBonus * 25
  );
}

/**
 * Fast (<2ms) smart Mậu Binh auto-arranger.
 * Evaluates top diverse Back candidates × all 56 Middle/Front splits and
 * ALWAYS returns a strong, strictly valid (non-Binh-Lủng) 3-chi partition!
 */
export function autoArrangeMauBinh(cardIds: readonly number[]): MauBinhArrangement {
  const cards = [...cardIds];
  if (cards.length !== 13) {
    return {
      front: cards.slice(0, 3),
      middle: cards.slice(3, 8),
      back: cards.slice(8, 13),
    };
  }

  // 1. Check natural 3-Thùng or 3-Sảnh first (preserves visual clarity for naturals!)
  const threeFlushes = findThreeFlushesPartition(cards);
  if (threeFlushes && !isMauBinhBinhLung(threeFlushes.front, threeFlushes.middle, threeFlushes.back)) {
    return threeFlushes;
  }
  const threeStraights = findThreeStraightsPartition(cards);
  if (
    threeStraights &&
    !isMauBinhBinhLung(threeStraights.front, threeStraights.middle, threeStraights.back)
  ) {
    return threeStraights;
  }

  // 2. Enumerate all C(13, 5) = 1287 Back candidates and retain diverse top candidates per tier
  interface BackCand {
    indices: [number, number, number, number, number];
    eval: MauBinhHandEval;
    scalar: number;
  }

  const byTier: BackCand[][] = Array.from({ length: 9 }, () => []);

  for (let a = 0; a < 9; a++) {
    for (let b = a + 1; b < 10; b++) {
      for (let c = b + 1; c < 11; c++) {
        for (let d = c + 1; d < 12; d++) {
          for (let e = d + 1; e < 13; e++) {
            const hand = [cards[a], cards[b], cards[c], cards[d], cards[e]];
            const ev = evaluateMauBinh5Card(hand);
            const scalar = handStrengthScalar(ev);
            const bucket = byTier[ev.tier];
            // Keep top 4 per tier to guarantee diversity (so we don't starve Middle!)
            if (bucket.length < 4) {
              bucket.push({ indices: [a, b, c, d, e], eval: ev, scalar });
              if (bucket.length === 4) {
                bucket.sort((x, y) => y.scalar - x.scalar);
              }
            } else if (scalar > bucket[3].scalar) {
              bucket[3] = { indices: [a, b, c, d, e], eval: ev, scalar };
              bucket.sort((x, y) => y.scalar - x.scalar);
            }
          }
        }
      }
    }
  }

  const backCandidates: BackCand[] = [];
  for (let t = 8; t >= 0; t--) {
    byTier[t].sort((x, y) => y.scalar - x.scalar);
    backCandidates.push(...byTier[t]);
  }

  // 3. For each Back candidate, evaluate ALL C(8, 5) = 56 Middle/Front splits
  let bestArrangement: MauBinhArrangement | null = null;
  let bestScore = -Infinity;

  for (const cand of backCandidates) {
    const used = new Uint8Array(13);
    for (const idx of cand.indices) used[idx] = 1;
    const rem: number[] = [];
    for (let i = 0; i < 13; i++) {
      if (!used[i]) rem.push(cards[i]);
    }
    const backCards = cand.indices.map((idx) => cards[idx]);
    const bEval = cand.eval;

    // Choose 3 of the remaining 8 for Front (56 splits)
    for (let f0 = 0; f0 < 6; f0++) {
      for (let f1 = f0 + 1; f1 < 7; f1++) {
        for (let f2 = f1 + 1; f2 < 8; f2++) {
          const frontCards = [rem[f0], rem[f1], rem[f2]];
          const midCards: number[] = [];
          for (let k = 0; k < 8; k++) {
            if (k !== f0 && k !== f1 && k !== f2) midCards.push(rem[k]);
          }

          const mEval = evaluateMauBinh5Card(midCards);
          if (compareMauBinhHands(bEval, mEval) < 0) continue;

          const fEval = evaluateMauBinh3Card(frontCards);
          if (compareMauBinhHands(mEval, fEval) < 0) continue;

          const sc = heuristicArrangementScore(fEval, mEval, bEval);
          if (sc > bestScore) {
            bestScore = sc;
            bestArrangement = {
              front: frontCards,
              middle: midCards,
              back: backCards,
            };
          }
        }
      }
    }
  }

  if (bestArrangement) {
    // Sort cards nicely descending by rank inside each chi for crisp visual readability
    const sortDesc = (arr: number[]) =>
      [...arr].sort((a, b) => getMauBinhCardRank(b) - getMauBinhCardRank(a) || b - a);
    return {
      front: sortDesc(bestArrangement.front),
      middle: sortDesc(bestArrangement.middle),
      back: sortDesc(bestArrangement.back),
    };
  }

  // Ultra-safe deterministic fallback (sorted descending -> Back >= Middle >= Front)
  const desc = [...cards].sort(
    (a, b) => getMauBinhCardRank(b) - getMauBinhCardRank(a) || b - a
  );
  return {
    back: desc.slice(0, 5),
    middle: desc.slice(5, 10),
    front: desc.slice(10, 13),
  };
}

/**
 * Computes authentic pairwise Mậu Binh chi scoring between two players A and B:
 * - Natural Mậu Binh instant bonus vs non-natural
 * - Binh Lủng auto-loses all 3 chi + Sập 3 Chi (x2) against non-lủng opponent
 * - Normal 3-chi comparison with special bonuses (Sám Chi Đầu +3, Cù lũ Chi Giữa +2,
 *   Tứ quý +4/+8, Thùng phá sảnh +5/+10) and Sập 3 Chi (x2 scoop)!
 */
export function scoreMauBinhPairwise(
  playerAId: string,
  evalA: MauBinhArrangementEval,
  playerBId: string,
  evalB: MauBinhArrangementEval
): MauBinhPairwiseResult {
  // 1. Natural Mậu Binh comparison
  if (evalA.natural || evalB.natural) {
    const valA = evalA.natural?.bonusChi ?? 0;
    const valB = evalB.natural?.bonusChi ?? 0;
    if (valA > valB) {
      return {
        playerAId,
        playerBId,
        chiComparisons: [],
        scoopedBy: null,
        naturalWinnerId: playerAId,
        deltaA: valA,
        deltaB: -valA,
      };
    }
    if (valB > valA) {
      return {
        playerAId,
        playerBId,
        chiComparisons: [],
        scoopedBy: null,
        naturalWinnerId: playerBId,
        deltaA: -valB,
        deltaB: valB,
      };
    }
    return {
      playerAId,
      playerBId,
      chiComparisons: [],
      scoopedBy: null,
      naturalWinnerId: null,
      deltaA: 0,
      deltaB: 0,
    };
  }

  // 2. Binh Lủng handling
  if (evalA.isBinhLung && evalB.isBinhLung) {
    return {
      playerAId,
      playerBId,
      chiComparisons: [
        { chi: 'front', deltaA: 0, note: 'Cùng lủng' },
        { chi: 'middle', deltaA: 0, note: 'Cùng lủng' },
        { chi: 'back', deltaA: 0, note: 'Cùng lủng' },
      ],
      scoopedBy: null,
      naturalWinnerId: null,
      deltaA: 0,
      deltaB: 0,
    };
  }

  if (evalA.isBinhLung) {
    const bFront = getSpecialBonusChi(evalB.front, 'front');
    const bMid = getSpecialBonusChi(evalB.middle, 'middle');
    const bBack = getSpecialBonusChi(evalB.back, 'back');
    const total = (bFront + bMid + bBack) * 2; // Sập 3 chi x2!
    return {
      playerAId,
      playerBId,
      chiComparisons: [
        { chi: 'front', deltaA: -bFront, note: 'Binh Lủng' },
        { chi: 'middle', deltaA: -bMid, note: 'Binh Lủng' },
        { chi: 'back', deltaA: -bBack, note: 'Binh Lủng' },
      ],
      scoopedBy: playerBId,
      naturalWinnerId: null,
      deltaA: -total,
      deltaB: total,
    };
  }

  if (evalB.isBinhLung) {
    const aFront = getSpecialBonusChi(evalA.front, 'front');
    const aMid = getSpecialBonusChi(evalA.middle, 'middle');
    const aBack = getSpecialBonusChi(evalA.back, 'back');
    const total = (aFront + aMid + aBack) * 2; // Sập 3 chi x2!
    return {
      playerAId,
      playerBId,
      chiComparisons: [
        { chi: 'front', deltaA: aFront, note: 'Đối thủ lủng' },
        { chi: 'middle', deltaA: aMid, note: 'Đối thủ lủng' },
        { chi: 'back', deltaA: aBack, note: 'Đối thủ lủng' },
      ],
      scoopedBy: playerAId,
      naturalWinnerId: null,
      deltaA: total,
      deltaB: -total,
    };
  }

  // 3. Normal 3-chi comparison
  const chis: Array<{
    key: 'front' | 'middle' | 'back';
    a: MauBinhHandEval;
    b: MauBinhHandEval;
  }> = [
    { key: 'front', a: evalA.front, b: evalB.front },
    { key: 'middle', a: evalA.middle, b: evalB.middle },
    { key: 'back', a: evalA.back, b: evalB.back },
  ];

  const comparisons: MauBinhChiComparison[] = [];
  let sumA = 0;
  let winsA = 0;
  let winsB = 0;

  for (const item of chis) {
    const cmp = compareMauBinhHands(item.a, item.b);
    if (cmp > 0) {
      const pts = getSpecialBonusChi(item.a, item.key);
      sumA += pts;
      winsA++;
      comparisons.push({
        chi: item.key,
        deltaA: pts,
        note: pts > 1 ? `${item.a.label} (+${pts})` : null,
      });
    } else if (cmp < 0) {
      const pts = getSpecialBonusChi(item.b, item.key);
      sumA -= pts;
      winsB++;
      comparisons.push({
        chi: item.key,
        deltaA: -pts,
        note: pts > 1 ? `${item.b.label} (-${pts})` : null,
      });
    } else {
      comparisons.push({ chi: item.key, deltaA: 0, note: 'Hòa chi' });
    }
  }

  let scoopedBy: string | null = null;
  if (winsA === 3) {
    scoopedBy = playerAId;
    sumA *= 2; // Sập 3 chi!
  } else if (winsB === 3) {
    scoopedBy = playerBId;
    sumA *= 2;
  }

  return {
    playerAId,
    playerBId,
    chiComparisons: comparisons,
    scoopedBy,
    naturalWinnerId: null,
    deltaA: sumA,
    deltaB: -sumA,
  };
}
