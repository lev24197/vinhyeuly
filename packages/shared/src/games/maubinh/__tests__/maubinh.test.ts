import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MAUBINH_SETTINGS,
  applyMauBinhAction,
  autoArrangeMauBinh,
  checkMauBinhNatural,
  compareMauBinhHands,
  createInitialMauBinhState,
  evaluateMauBinh3Card,
  evaluateMauBinh5Card,
  evaluateMauBinhArrangement,
  getNextMauBinhBotAction,
  isMauBinhBinhLung,
  makeMauBinhCardId,
  scoreMauBinhPairwise,
  type MauBinhPlayerInput,
  type MauBinhRngProvider,
} from '../index.js';

function createSeededRng(seed = 8080, startTime = 1700000000000): MauBinhRngProvider {
  let s = seed >>> 0;
  let tick = startTime;
  return {
    nextFloat: () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    now: () => {
      tick += 100;
      return tick;
    },
  };
}

const RANK_MAP: Record<string, number> = {
  '2': 0,
  '3': 1,
  '4': 2,
  '5': 3,
  '6': 4,
  '7': 5,
  '8': 6,
  '9': 7,
  '10': 8,
  J: 9,
  Q: 10,
  K: 11,
  A: 12,
};
const SUIT_MAP: Record<string, number> = {
  '♠': 0,
  '♣': 1,
  '♦': 2,
  '♥': 3,
};

function c(label: string): number {
  const suit = SUIT_MAP[label.slice(-1)];
  const rank = RANK_MAP[label.slice(0, -1)];
  if (rank === undefined || suit === undefined) {
    throw new Error(`Invalid card shorthand: ${label}`);
  }
  return makeMauBinhCardId(rank, suit);
}

const fourBots: MauBinhPlayerInput[] = [
  { id: 'b1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#EA580C', isBot: true },
  { id: 'b3', name: 'Mèo Mướp', avatarId: 'cat', color: '#2563EB', isBot: true },
  { id: 'b4', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706', isBot: true },
];

describe('Mậu Binh — All 9 Poker Ranks, 3-Card Front & Binh Lủng Detection', () => {
  it('evaluates and strictly orders all 9 5-card ranks plus 3-card front ranks', () => {
    const sf = evaluateMauBinh5Card([c('10♥'), c('J♥'), c('Q♥'), c('K♥'), c('A♥')]);
    const quad = evaluateMauBinh5Card([c('9♠'), c('9♣'), c('9♦'), c('9♥'), c('K♠')]);
    const fh = evaluateMauBinh5Card([c('Q♠'), c('Q♣'), c('Q♦'), c('5♠'), c('5♥')]);
    const fl = evaluateMauBinh5Card([c('2♠'), c('5♠'), c('8♠'), c('J♠'), c('A♠')]);
    const stHigh = evaluateMauBinh5Card([c('6♠'), c('7♣'), c('8♦'), c('9♥'), c('10♠')]);
    const stWheel = evaluateMauBinh5Card([c('A♠'), c('2♣'), c('3♦'), c('4♥'), c('5♠')]);
    const trip = evaluateMauBinh5Card([c('8♠'), c('8♣'), c('8♦'), c('A♥'), c('3♠')]);
    const twoPair = evaluateMauBinh5Card([c('K♠'), c('K♣'), c('4♦'), c('4♥'), c('9♠')]);
    const onePair = evaluateMauBinh5Card([c('A♠'), c('A♣'), c('9♦'), c('6♥'), c('2♠')]);
    const high = evaluateMauBinh5Card([c('A♠'), c('K♣'), c('9♦'), c('6♥'), c('2♠')]);

    expect(sf.category).toBe('straight_flush');
    expect(quad.category).toBe('four_of_kind');
    expect(fh.category).toBe('full_house');
    expect(fl.category).toBe('flush');
    expect(stHigh.category).toBe('straight');
    expect(stWheel.category).toBe('straight');
    expect(trip.category).toBe('three_of_kind');
    expect(twoPair.category).toBe('two_pair');
    expect(onePair.category).toBe('one_pair');
    expect(high.category).toBe('high_card');

    const ordered = [sf, quad, fh, fl, stHigh, stWheel, trip, twoPair, onePair, high];
    for (let i = 0; i < ordered.length - 1; i++) {
      expect(compareMauBinhHands(ordered[i], ordered[i + 1])).toBeGreaterThan(0);
    }

    // 3-card front ranks: Sám cô > Đôi > Mậu thầu
    const fTrip = evaluateMauBinh3Card([c('7♠'), c('7♣'), c('7♦')]);
    const fPair = evaluateMauBinh3Card([c('A♠'), c('A♣'), c('5♦')]);
    const fHigh = evaluateMauBinh3Card([c('A♠'), c('K♣'), c('9♦')]);
    expect(fTrip.category).toBe('three_of_kind');
    expect(fPair.category).toBe('one_pair');
    expect(fHigh.category).toBe('high_card');
    expect(compareMauBinhHands(fTrip, fPair)).toBeGreaterThan(0);
    expect(compareMauBinhHands(fPair, fHigh)).toBeGreaterThan(0);
  });

  it('detects Binh Lủng accurately when Chi Cuối < Chi Giữa or Chi Giữa < Chi Đầu', () => {
    const pairA = [c('A♠'), c('A♣'), c('2♦')];
    const pair5 = [c('5♠'), c('5♣'), c('7♦'), c('8♥'), c('9♠')];
    const flush = [c('2♥'), c('4♥'), c('7♥'), c('J♥'), c('K♥')];

    // Front (Pair A) > Middle (Pair 5) -> Binh Lủng!
    expect(isMauBinhBinhLung(pairA, pair5, flush)).toBe(true);

    // Back (Pair 5) < Middle (Flush) -> Binh Lủng!
    expect(isMauBinhBinhLung([c('2♠'), c('3♣'), c('4♦')], flush, pair5)).toBe(true);

    // Valid: Front (Mậu thầu) <= Middle (Pair 5) <= Back (Flush)
    expect(isMauBinhBinhLung([c('2♠'), c('3♣'), c('4♦')], pair5, flush)).toBe(false);
  });
});

describe('Mậu Binh — Tới Trắng (Naturals), Smart Auto-Arranger & Pairwise Chi Scoring', () => {
  it('detects all 4 Mậu Binh Tới Trắng naturals (Sảnh Rồng, 6 Đôi, 3 Thùng, 3 Sảnh)', () => {
    // 1. Sảnh Rồng (2..A)
    const dragon = [
      c('2♠'), c('3♣'), c('4♦'), c('5♥'), c('6♠'), c('7♣'), c('8♦'),
      c('9♥'), c('10♠'), c('J♣'), c('Q♦'), c('K♥'), c('A♠'),
    ];
    expect(checkMauBinhNatural(dragon)?.type).toBe('sanh_rong');

    // 2. 6 Đôi
    const sixPairs = [
      c('2♠'), c('2♥'), c('4♣'), c('4♦'), c('6♠'), c('6♥'),
      c('8♣'), c('8♦'), c('J♠'), c('J♥'), c('A♣'), c('A♦'), c('9♠'),
    ];
    expect(checkMauBinhNatural(sixPairs)?.type).toBe('sau_doi');

    // 3. 3 Thùng (5♠ + 5♥ + 3♦)
    const threeFlushes = [
      c('2♦'), c('6♦'), c('K♦'),
      c('3♥'), c('5♥'), c('8♥'), c('J♥'), c('A♥'),
      c('2♠'), c('4♠'), c('9♠'), c('Q♠'), c('A♠'),
    ];
    expect(checkMauBinhNatural(threeFlushes)?.type).toBe('ba_thung');

    // 4. 3 Sảnh (2-3-4 + 5-6-7-8-9 + 10-J-Q-K-A, wait: 13 distinct ranks is Sảnh Rồng first! Use overlapping ranks: 3-4-5 + 5-6-7-8-9 + 8-9-10-J-Q!)
    const threeStraights = [
      c('3♠'), c('4♣'), c('5♦'),
      c('5♥'), c('6♠'), c('7♣'), c('8♦'), c('9♥'),
      c('8♠'), c('9♣'), c('10♦'), c('J♥'), c('Q♠'),
    ];
    expect(checkMauBinhNatural(threeStraights)?.type).toBe('ba_sanh');
  });

  it('autoArrangeMauBinh NEVER produces Binh Lủng across 40 random 13-card hands', () => {
    const rng = createSeededRng(2026);

    for (let t = 0; t < 40; t++) {
      const deck = Array.from({ length: 52 }, (_, i) => i);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(rng.nextFloat() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      const hand = deck.slice(0, 13);
      const arranged = autoArrangeMauBinh(hand);

      expect(arranged.front).toHaveLength(3);
      expect(arranged.middle).toHaveLength(5);
      expect(arranged.back).toHaveLength(5);

      const combined = [...arranged.front, ...arranged.middle, ...arranged.back].sort((a, b) => a - b);
      expect(combined).toEqual([...hand].sort((a, b) => a - b));
      expect(
        isMauBinhBinhLung(arranged.front, arranged.middle, arranged.back),
        `autoArrangeMauBinh produced Binh Lủng on trial ${t}`
      ).toBe(false);
    }
  });

  it('computes special chi bonuses (Sám Đầu +3, Cù Lũ Giữa +2, Tứ Quý Cuối +4) and Sập 3 Chi x2', () => {
    // Player A wins ALL 3 chi with Sám Chi Đầu (+3), Cù Lũ Chi Giữa (+2), Tứ Quý Chi Cuối (+4) -> raw 9 * 2 (Sập 3 Chi) = +18 chi!
    const cardsA = [
      c('7♠'), c('7♣'), c('7♦'), // Sám 7 Front (+3)
      c('9♠'), c('9♣'), c('9♦'), c('3♠'), c('3♣'), // Cù lũ 9 Middle (+2)
      c('K♠'), c('K♣'), c('K♦'), c('K♥'), c('2♠'), // Tứ quý K Back (+4)
    ];
    const cardsB = [
      c('2♣'), c('4♦'), c('6♥'), // Mậu thầu Front
      c('5♠'), c('5♣'), c('8♦'), c('10♥'), c('Q♠'), // Đôi 5 Middle
      c('A♠'), c('A♣'), c('J♦'), c('J♥'), c('4♠'), // Thú A-J Back
    ];

    const evalA = evaluateMauBinhArrangement(cardsA, false);
    const evalB = evaluateMauBinhArrangement(cardsB, false);
    expect(evalA.isBinhLung).toBe(false);
    expect(evalB.isBinhLung).toBe(false);

    const pr = scoreMauBinhPairwise('a', evalA, 'b', evalB);
    expect(pr.scoopedBy).toBe('a');
    expect(pr.deltaA).toBe(18);
    expect(pr.deltaB).toBe(-18);
  });
});

describe('Mậu Binh — 20-Round 4-Bot Full Simulation (Zero Stalls / Zero-Sum Scores)', () => {
  it('completes 20 full 4-Bot rounds cleanly with zero-sum scoring and 0 stalls', () => {
    let state = createInitialMauBinhState(fourBots, DEFAULT_MAUBINH_SETTINGS, createSeededRng(111));

    for (let round = 1; round <= 20; round++) {
      const rng = createSeededRng(round * 3331 + 7);
      expect(state.round).toBe(round);
      expect(state.phase).toBe('arranging');

      let steps = 0;
      while (state.phase === 'arranging' && steps < 20) {
        const action = getNextMauBinhBotAction(state);
        expect(action, `Bot stalled on round ${round}, step ${steps}`).not.toBeNull();
        const res = applyMauBinhAction(state, action!, rng);
        expect(res.ok, `Invalid action on round ${round}: ${res.error}`).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('showdown');
      expect(state.roundResults).toHaveLength(4);
      expect(state.pairwiseResults).toHaveLength(6); // C(4,2) = 6 pairs
      // Zero-sum check across all 4 players!
      const totalDelta = state.roundResults.reduce((sum, r) => sum + r.deltaChi, 0);
      expect(totalDelta).toBe(0);
      expect(getNextMauBinhBotAction(state)).toBeNull();

      if (round < 20) {
        const next = applyMauBinhAction(state, { type: 'NEXT_ROUND', playerId: 'b1' }, rng);
        expect(next.ok).toBe(true);
        state = next.state;
      }
    }

    // Cumulative scores across all 20 rounds remain strictly zero-sum!
    const totalScoreSum = Object.values(state.scores).reduce((s, v) => s + v, 0);
    expect(totalScoreSum).toBe(0);
  });
});
