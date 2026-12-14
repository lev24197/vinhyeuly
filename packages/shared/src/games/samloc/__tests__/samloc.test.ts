import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SAMLOC_SETTINGS,
  applySamLocAction,
  canBeatSamLocCombo,
  checkSamLocInstantWin,
  classifySamLocCombo,
  createInitialSamLocState,
  getNextSamLocBotAction,
  makeSamLocCardId,
  sortSamLocCardsByGroups,
  sortSamLocCardsByValue,
  type SamLocPlayerInput,
  type SamLocRngProvider,
  type SamLocState,
} from '../index.js';

function createSeededRng(seed = 9001, startTime = 1700000000000): SamLocRngProvider {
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
  '3': 0,
  '4': 1,
  '5': 2,
  '6': 3,
  '7': 4,
  '8': 5,
  '9': 6,
  '10': 7,
  J: 8,
  Q: 9,
  K: 10,
  A: 11,
  '2': 12,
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
  return makeSamLocCardId(rank, suit);
}

const fourBots: SamLocPlayerInput[] = [
  { id: 'b1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#EA580C', isBot: true },
  { id: 'b3', name: 'Mèo Mướp', avatarId: 'cat', color: '#2563EB', isBot: true },
  { id: 'b4', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706', isBot: true },
];

const twoHumans: SamLocPlayerInput[] = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

describe('Sâm Lốc — 10-Card Deal, Rank-Only Comparison & Low Straights', () => {
  it('deals exactly 10 unique cards per player and sorts losslessly', () => {
    const state = createInitialSamLocState(fourBots, { instantWinEnabled: false }, createSeededRng(7));
    expect(state.phase).toBe('bao_sam');
    const allDealt = new Set<number>();
    for (const p of state.players) {
      expect(p.hand).toHaveLength(10);
      expect(p.hand).toEqual(sortSamLocCardsByValue(p.hand));
      const grouped = sortSamLocCardsByGroups(p.hand);
      expect(grouped).toHaveLength(10);
      expect(sortSamLocCardsByValue(grouped)).toEqual(p.hand);
      for (const cid of p.hand) allDealt.add(cid);
    }
    expect(allDealt.size).toBe(40);
  });

  it('enforces NO suit hierarchy (3♥ cannot beat 3♠, 4♠ beats 3♥), A-2-3/2-3-4 straights, and Tứ quý chopping 2', () => {
    // Singles: strictly higher rank ONLY!
    expect(canBeatSamLocCombo(classifySamLocCombo([c('3♥')])!, classifySamLocCombo([c('3♠')])!)).toBe(false);
    expect(canBeatSamLocCombo(classifySamLocCombo([c('4♠')])!, classifySamLocCombo([c('3♥')])!)).toBe(true);
    expect(canBeatSamLocCombo(classifySamLocCombo([c('2♥')])!, classifySamLocCombo([c('2♠')])!)).toBe(false);

    // Pairs: same rank cannot beat regardless of suit
    expect(
      canBeatSamLocCombo(
        classifySamLocCombo([c('8♦'), c('8♥')])!,
        classifySamLocCombo([c('8♠'), c('8♣')])!
      )
    ).toBe(false);
    expect(
      canBeatSamLocCombo(
        classifySamLocCombo([c('9♠'), c('9♣')])!,
        classifySamLocCombo([c('8♦'), c('8♥')])!
      )
    ).toBe(true);

    // Authentic Sâm Lốc low straights: A-2-3 (high 3) < 2-3-4 (high 4) < 3-4-5 (high 5)
    const sA23 = classifySamLocCombo([c('A♠'), c('2♦'), c('3♣')]);
    const s234 = classifySamLocCombo([c('2♠'), c('3♥'), c('4♠')]);
    const s345 = classifySamLocCombo([c('3♠'), c('4♣'), c('5♦')]);
    expect(sA23?.type).toBe('straight');
    expect(sA23?.compareRank).toBe(0); // '3'
    expect(s234?.type).toBe('straight');
    expect(s234?.compareRank).toBe(1); // '4'
    expect(canBeatSamLocCombo(s234!, sA23!)).toBe(true);
    expect(canBeatSamLocCombo(sA23!, s234!)).toBe(false);
    expect(canBeatSamLocCombo(s345!, s234!)).toBe(true);

    // Q-K-A-2 and K-A-2 are INVALID!
    expect(classifySamLocCombo([c('Q♠'), c('K♣'), c('A♦'), c('2♥')])).toBeNull();
    expect(classifySamLocCombo([c('K♠'), c('A♣'), c('2♦')])).toBeNull();

    // Tứ quý beats single 2 and smaller Tứ quý (but not pair of 2s or A♥)
    const quad4 = classifySamLocCombo([c('4♠'), c('4♣'), c('4♦'), c('4♥')])!;
    const quad9 = classifySamLocCombo([c('9♠'), c('9♣'), c('9♦'), c('9♥')])!;
    const single2 = classifySamLocCombo([c('2♥')])!;
    const singleA = classifySamLocCombo([c('A♥')])!;
    expect(canBeatSamLocCombo(quad4, single2)).toBe(true);
    expect(canBeatSamLocCombo(quad9, quad4)).toBe(true);
    expect(canBeatSamLocCombo(quad4, quad9)).toBe(false);
    expect(canBeatSamLocCombo(quad4, singleA)).toBe(false);
  });
});

describe('Sâm Lốc — Tới Trắng, Báo Sâm (x2 & Đền Sâm!), Báo 1 Lá & Thối 2', () => {
  it('detects all 4 Tới Trắng hands (Sảnh 10, Tứ quý 2, Đồng màu, 5 đôi)', () => {
    // 1. Tứ quý 2
    expect(
      checkSamLocInstantWin([
        c('3♠'), c('5♣'), c('7♦'), c('9♥'), c('J♠'), c('K♣'),
        c('2♠'), c('2♣'), c('2♦'), c('2♥'),
      ])
    ).toBe('tu_quy_2');

    // 2. Sảnh 10 lá (3..Q)
    expect(
      checkSamLocInstantWin([
        c('3♠'), c('4♣'), c('5♦'), c('6♥'), c('7♠'),
        c('8♣'), c('9♦'), c('10♥'), c('J♠'), c('Q♣'),
      ])
    ).toBe('sanh_10');

    // 3. 10 lá Đồng Màu (all red!)
    expect(
      checkSamLocInstantWin([
        c('3♦'), c('4♥'), c('6♦'), c('7♥'), c('9♦'),
        c('10♥'), c('J♦'), c('Q♥'), c('A♦'), c('2♥'),
      ])
    ).toBe('dong_mau');

    // 4. 5 Đôi
    expect(
      checkSamLocInstantWin([
        c('3♠'), c('3♦'), c('6♣'), c('6♥'), c('8♠'),
        c('8♦'), c('J♣'), c('J♥'), c('A♠'), c('A♦'),
      ])
    ).toBe('nam_doi');

    // Ordinary mixed 10-card hand -> null
    expect(
      checkSamLocInstantWin([
        c('3♠'), c('4♦'), c('6♣'), c('8♥'), c('9♠'),
        c('10♦'), c('J♣'), c('Q♥'), c('K♠'), c('2♦'),
      ])
    ).toBeNull();
  });

  it('handles Báo Sâm jackpot win (x2) AND Báo Sâm blocked (Đền Sâm!)', () => {
    const rng = createSeededRng(55);
    const base = createInitialSamLocState(twoHumans, { instantWinEnabled: false }, rng);

    // Scenario A: Vinh declares Báo Sâm and empties hand unblocked -> x2 (+6 points)!
    const samWinSetup: SamLocState = {
      ...base,
      phase: 'bao_sam',
      currentPlayerIndex: 0,
      starterPlayerIndex: 0,
      players: [
        { ...base.players[0], hand: [c('A♠'), c('2♥')] },
        { ...base.players[1], hand: [c('3♠'), c('4♣')] },
      ],
    };

    let res = applySamLocAction(samWinSetup, { type: 'DECLARE_SAM', playerId: 'vinh' }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('playing');
    expect(res.state.samDeclarerId).toBe('vinh');

    // Vinh plays 2♥ -> Ly cannot beat -> Ly passes -> Vinh plays A♠ -> Báo Sâm x2 win!
    res = applySamLocAction(res.state, { type: 'PLAY_CARDS', playerId: 'vinh', cardIds: [c('2♥')] }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.lastBanner).toBe('🚨 BÁO 1 LÁ!');

    res = applySamLocAction(res.state, { type: 'PASS_TURN', playerId: 'ly' }, rng);
    expect(res.ok).toBe(true);

    res = applySamLocAction(res.state, { type: 'PLAY_CARDS', playerId: 'vinh', cardIds: [c('A♠')] }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('round_over');
    expect(res.state.winnerId).toBe('vinh');
    expect(res.state.scores.vinh).toBe(6);
    expect(res.state.lastBanner).toBe('⚡ THẮNG SÂM x2!');

    // Scenario B: Vinh declares Báo Sâm, plays 10♠, Ly blocks with J♣ -> immediate ĐỀN SÂM!
    const denSamSetup: SamLocState = {
      ...base,
      phase: 'bao_sam',
      currentPlayerIndex: 0,
      starterPlayerIndex: 0,
      players: [
        { ...base.players[0], hand: [c('10♠'), c('A♥')] },
        { ...base.players[1], hand: [c('J♣'), c('5♦')] },
      ],
    };

    res = applySamLocAction(denSamSetup, { type: 'DECLARE_SAM', playerId: 'vinh' }, rng);
    res = applySamLocAction(res.state, { type: 'PLAY_CARDS', playerId: 'vinh', cardIds: [c('10♠')] }, rng);
    expect(res.ok).toBe(true);

    res = applySamLocAction(res.state, { type: 'PLAY_CARDS', playerId: 'ly', cardIds: [c('J♣')] }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('round_over');
    expect(res.state.winnerId).toBe('ly');
    expect(res.state.lastBanner).toBe('💥 ĐỀN SÂM!');
    expect(res.state.scores.ly).toBe(6);
    expect(res.state.scores.vinh).toBe(-3);
  });

  it('flags Thối 2 cleanly when finishing on a 2 without deadlocking', () => {
    const rng = createSeededRng(77);
    const base = createInitialSamLocState(twoHumans, { instantWinEnabled: false }, rng);
    const pigEnd: SamLocState = {
      ...base,
      phase: 'playing',
      currentPlayerIndex: 0,
      players: [
        { ...base.players[0], hand: [c('2♥')] },
        { ...base.players[1], hand: [c('5♠'), c('6♣')] },
      ],
    };

    const res = applySamLocAction(pigEnd, { type: 'PLAY_CARDS', playerId: 'vinh', cardIds: [c('2♥')] }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('round_over');
    expect(res.state.lastBanner).toBe('🐷 THỐI 2!');
    expect(res.state.lastRoundResults[0].hadThoiHeo).toBe(true);
  });
});

describe('Sâm Lốc — 30-Game 4-Bot Full Simulation (Zero Stalls)', () => {
  it('completes 30 full 4-Bot Sâm Lốc games cleanly with 0 stalls and 0 invalid actions', () => {
    let state = createInitialSamLocState(fourBots, DEFAULT_SAMLOC_SETTINGS, createSeededRng(303));

    for (let game = 1; game <= 30; game++) {
      const rng = createSeededRng(game * 4999 + 11);
      let steps = 0;
      const MAX_STEPS = 350;

      while (state.phase !== 'round_over' && steps < MAX_STEPS) {
        const action = getNextSamLocBotAction(state);
        expect(action, `Bot stalled on game ${game}, phase ${state.phase}, step ${steps}`).not.toBeNull();

        const res = applySamLocAction(state, action!, rng);
        expect(
          res.ok,
          `Invalid bot action on game ${game}, step ${steps}: ${res.error}`
        ).toBe(true);

        state = res.state;
        steps++;
      }

      expect(state.phase, `Game ${game} failed to finish within ${MAX_STEPS} steps`).toBe('round_over');
      expect(state.winnerId).not.toBeNull();
      expect(getNextSamLocBotAction(state)).toBeNull();

      if (game < 30) {
        const nextRes = applySamLocAction(state, { type: 'NEXT_ROUND', playerId: 'b1' }, rng);
        expect(nextRes.ok).toBe(true);
        state = nextRes.state;
      }
    }
  });
});
