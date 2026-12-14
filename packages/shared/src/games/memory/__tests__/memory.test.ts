import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MEMORY_SETTINGS,
  applyMemoryAction,
  createInitialMemoryState,
  getMemoryPairsRemaining,
  getNextMemoryBotAction,
  type MemoryPlayerInput,
  type MemoryRngProvider,
} from '../index.js';

function createSeededRng(seed = 1337, startTime = 1700000000000): MemoryRngProvider {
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

const twoHumans: MemoryPlayerInput[] = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

const twoBots: MemoryPlayerInput[] = [
  { id: 'bot1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#EA580C', isBot: true },
];

const fourBots: MemoryPlayerInput[] = [
  ...twoBots,
  { id: 'bot3', name: 'Mèo Mướp', avatarId: 'cat', color: '#2563EB', isBot: true },
  { id: 'bot4', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706', isBot: true },
];

describe('Lật Thẻ Ký Ức Đối Kháng — Grid Pair Integrity', () => {
  it('deals valid 24-card (6x4, 12 pairs) and 30-card (6x5, 15 pairs) boards', () => {
    const normal = createInitialMemoryState(twoHumans, { difficulty: 'normal' }, createSeededRng(1));
    expect(normal.cols).toBe(6);
    expect(normal.rows).toBe(4);
    expect(normal.cards).toHaveLength(24);
    expect(getMemoryPairsRemaining(normal)).toBe(12);

    const normalCounts = new Map<number, number>();
    for (const c of normal.cards) {
      normalCounts.set(c.pairId, (normalCounts.get(c.pairId) ?? 0) + 1);
    }
    expect(normalCounts.size).toBe(12);
    expect([...normalCounts.values()].every((n) => n === 2)).toBe(true);

    const hard = createInitialMemoryState(twoHumans, { difficulty: 'hard' }, createSeededRng(2));
    expect(hard.cols).toBe(6);
    expect(hard.rows).toBe(5);
    expect(hard.cards).toHaveLength(30);
    expect(getMemoryPairsRemaining(hard)).toBe(15);

    const hardCounts = new Map<number, number>();
    for (const c of hard.cards) {
      hardCounts.set(c.pairId, (hardCounts.get(c.pairId) ?? 0) + 1);
    }
    expect(hardCounts.size).toBe(15);
    expect([...hardCounts.values()].every((n) => n === 2)).toBe(true);
  });
});

describe('Lật Thẻ Ký Ức Đối Kháng — Match Combo, Mismatch Resolve, Win & Rematch', () => {
  it('awards +100 + combo*25 on match, keeps turn, and resolves mismatch to next player', () => {
    const rng = createSeededRng(42);
    let state = createInitialMemoryState(twoHumans, DEFAULT_MEMORY_SETTINGS, rng);

    // Find indices of pair 0 and pair 1
    const pair0 = state.cards.filter((c) => c.pairId === 0).map((c) => c.index);
    const pair1 = state.cards.filter((c) => c.pairId === 1).map((c) => c.index);
    const pair2 = state.cards.filter((c) => c.pairId === 2).map((c) => c.index);
    const pair3 = state.cards.filter((c) => c.pairId === 3).map((c) => c.index);

    // 1st match by vinh (combo 0 -> +100, combo becomes 1, keeps turn!)
    let res = applyMemoryAction(state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: pair0[0] }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('picking_second');

    // Cannot re-flip same card
    expect(
      applyMemoryAction(res.state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: pair0[0] }, rng).ok
    ).toBe(false);

    res = applyMemoryAction(res.state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: pair0[1] }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('picking_first');
    expect(state.currentPlayerIndex).toBe(0); // keeps turn!
    expect(state.players[0].score).toBe(100);
    expect(state.players[0].combo).toBe(1);
    expect(state.cards[pair0[0]].matchedBy).toBe('vinh');
    expect(state.cards[pair0[1]].matchedBy).toBe('vinh');

    // 2nd consecutive match by vinh (combo 1 -> +125, total 225, combo becomes 2!)
    res = applyMemoryAction(state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: pair1[0] }, rng);
    res = applyMemoryAction(res.state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: pair1[1] }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.players[0].score).toBe(225);
    expect(state.players[0].combo).toBe(2);
    expect(state.lastBanner).toContain('COMBO x2');

    // Mismatch by vinh (pair2[0] vs pair3[0]) -> enters resolving_mismatch
    res = applyMemoryAction(state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: pair2[0] }, rng);
    res = applyMemoryAction(res.state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: pair3[0] }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('resolving_mismatch');
    expect(state.flippedIndices).toEqual([pair2[0], pair3[0]]);

    // Cannot flip while resolving mismatch
    expect(
      applyMemoryAction(state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: pair2[1] }, rng).ok
    ).toBe(false);

    // RESOLVE_MISMATCH flips back, resets combo, advances turn to ly!
    res = applyMemoryAction(state, { type: 'RESOLVE_MISMATCH', playerId: 'ly' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('picking_first');
    expect(state.flippedIndices).toEqual([]);
    expect(state.players[0].combo).toBe(0);
    expect(state.currentPlayerIndex).toBe(1); // ly's turn!
  });

  it('detects game_over on final match and preserves roundWins on REMATCH', () => {
    const rng = createSeededRng(99);
    let state = createInitialMemoryState(twoHumans, { difficulty: 'normal' }, rng);

    // Match all 12 pairs cleanly with vinh (keeps turn every match!)
    for (let pairId = 0; pairId < 12; pairId++) {
      const [i1, i2] = state.cards.filter((c) => c.pairId === pairId).map((c) => c.index);
      const r1 = applyMemoryAction(state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: i1 }, rng);
      expect(r1.ok).toBe(true);
      const r2 = applyMemoryAction(r1.state, { type: 'FLIP_CARD', playerId: 'vinh', cardIndex: i2 }, rng);
      expect(r2.ok).toBe(true);
      state = r2.state;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('vinh');
    expect(state.roundWins.vinh).toBe(1);
    expect(getMemoryPairsRemaining(state)).toBe(0);

    // Rematch reshuffles fresh board, keeps roundWins, alternates starting player!
    const rematch = applyMemoryAction(state, { type: 'REMATCH', playerId: 'vinh' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('picking_first');
    expect(rematch.state.round).toBe(2);
    expect(rematch.state.roundWins.vinh).toBe(1);
    expect(rematch.state.currentPlayerIndex).toBe(1);
    expect(getMemoryPairsRemaining(rematch.state)).toBe(12);
    expect(rematch.state.players.every((p) => p.score === 0)).toBe(true);
  });
});

describe('Lật Thẻ Ký Ức Đối Kháng — 20-Game Bot-vs-Bot Simulation (Zero Stalls)', () => {
  it('completes 20 full Bot-vs-Bot games (normal 24 & hard 30, 2p & 4p) with 0 stalls', () => {
    for (let game = 1; game <= 20; game++) {
      const rng = createSeededRng(game * 3571 + 19);
      const difficulty = game % 3 === 0 ? 'hard' : 'normal';
      const players = game % 2 === 0 ? fourBots : twoBots;
      let state = createInitialMemoryState(players, { difficulty }, rng);

      let steps = 0;
      const MAX_STEPS = 400;

      while (state.phase !== 'game_over' && steps < MAX_STEPS) {
        const action = getNextMemoryBotAction(state);
        expect(action, `Bot stalled on game ${game}, step ${steps}`).not.toBeNull();

        const res = applyMemoryAction(state, action!, rng);
        expect(res.ok, `Invalid bot action on game ${game}, step ${steps}: ${res.error}`).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase, `Game ${game} did not finish within ${MAX_STEPS} steps`).toBe('game_over');
      expect(getMemoryPairsRemaining(state)).toBe(0);
      expect(getNextMemoryBotAction(state)).toBeNull();
    }
  });
});
