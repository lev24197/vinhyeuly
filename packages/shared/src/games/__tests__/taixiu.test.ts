import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_TAIXIU_SETTINGS,
  TAIXIU_BET_OPTIONS,
  applyTaiXiuAction,
  createInitialTaiXiuState,
  evaluateTaiXiuDice,
  getNextTaiXiuBotAction,
  type TaiXiuAction,
} from '../taixiu/index.js';

function createSeededRng(diceQueue: number[], seed = 77): RngProvider {
  let idx = 0;
  let s = seed >>> 0;
  let nowMs = 1_700_000_000_000;
  const nextU32 = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s;
  };
  return {
    rollDie: () => (idx < diceQueue.length ? diceQueue[idx++] : (nextU32() % 6) + 1),
    nextFloat: () => nextU32() / 4294967296,
    now: () => {
      nowMs += 100;
      return nowMs;
    },
  };
}

const twoPlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#3B82F6', isBot: false },
];

const fourBots = [
  { id: 'b1', name: 'Gấu', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'b2', name: 'Thỏ', avatarId: 'bunny', color: '#F97316', isBot: true },
  { id: 'b3', name: 'Mèo', avatarId: 'cat', color: '#10B981', isBot: true },
  { id: 'b4', name: 'Cáo', avatarId: 'fox', color: '#3B82F6', isBot: true },
];

describe('Tài Xỉu 3D Hoàng Gia Engine', () => {
  it('evaluates Tài, Xỉu, Chẵn, Lẻ, and Bộ Ba Đồng Nhất (×10) accurately', () => {
    expect(TAIXIU_BET_OPTIONS).toHaveLength(5);
    expect(DEFAULT_TAIXIU_SETTINGS.startingChips).toBe(1000);

    // 4+5+6 = 15 -> Tài + Lẻ
    expect(evaluateTaiXiuDice([4, 5, 6])).toEqual({
      sum: 15,
      result: 'tai',
      winningOptions: ['tai', 'le'],
    });
    // 1+2+3 = 6 -> Xỉu + Chẵn
    expect(evaluateTaiXiuDice([1, 2, 3])).toEqual({
      sum: 6,
      result: 'xiu',
      winningOptions: ['xiu', 'chan'],
    });
    // 4+4+4 = 12 -> Triple! (Tài/Xỉu/Chẵn/Lẻ lose, Triple wins ×10!)
    expect(evaluateTaiXiuDice([4, 4, 4])).toEqual({
      sum: 12,
      result: 'triple',
      winningOptions: ['triple'],
    });

    // Test ×10 triple payout vs Tài loss
    const rng = createSeededRng([5, 5, 5]);
    let state = createInitialTaiXiuState(twoPlayers, undefined, rng);
    state = applyTaiXiuAction(
      state,
      { type: 'place_bet', playerId: 'vinh', option: 'triple', amount: 50 },
      rng
    ).state;
    state = applyTaiXiuAction(
      state,
      { type: 'place_bet', playerId: 'ly', option: 'tai', amount: 100 },
      rng
    ).state;
    state = applyTaiXiuAction(state, { type: 'ready_roll', playerId: 'vinh' }, rng).state;
    state = applyTaiXiuAction(state, { type: 'ready_roll', playerId: 'ly' }, rng).state;

    expect(state.phase).toBe('round_over');
    expect(state.lastResult).toBe('triple');
    expect(state.lastSum).toBe(15);
    expect(state.history).toHaveLength(1);
    expect(state.history[0].result).toBe('triple');
    // Vinh bet 50 on triple -> +500 profit -> 1500 chips!
    expect(state.players[0].chips).toBe(1500);
    expect(state.players[0].lastDelta).toBe(500);
    // Ly bet 100 on Tài -> triple sweeps -> 900 chips (-100)
    expect(state.players[1].chips).toBe(900);
    expect(state.winnerId).toBe('vinh');

    // Unknown action rejected safely
    expect(
      applyTaiXiuAction(
        state,
        { type: 'bogus', playerId: 'vinh' } as unknown as TaiXiuAction,
        rng
      ).ok
    ).toBe(false);
  });

  it('runs 20 consecutive 4-Bot rounds tracking history ribbon with 0 stalls', () => {
    const rng = createSeededRng([], 321);
    let state = createInitialTaiXiuState(fourBots, undefined, rng);

    for (let r = 1; r <= 20; r++) {
      let guard = 0;
      while (state.phase !== 'round_over' && guard < 30) {
        const action = getNextTaiXiuBotAction(state);
        expect(action).not.toBeNull();
        const res = applyTaiXiuAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        guard++;
      }

      expect(state.phase).toBe('round_over');
      expect(state.history).toHaveLength(r);
      expect(state.players.every((p) => p.chips >= 0 && Number.isFinite(p.chips))).toBe(true);

      if (r < 20) {
        state = applyTaiXiuAction(state, { type: 'next_round', playerId: 'b1' }, rng).state;
      }
    }

    const reset = applyTaiXiuAction(state, { type: 'reset_game', playerId: 'b1' }, rng).state;
    expect(reset.roundNumber).toBe(1);
    expect(reset.history).toHaveLength(0);
    expect(reset.players.every((p) => p.chips === 1000)).toBe(true);
  });
});
