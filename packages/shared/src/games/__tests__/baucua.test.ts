import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  BAUCUA_SYMBOLS,
  DEFAULT_BAUCUA_SETTINGS,
  applyBauCuaAction,
  createInitialBauCuaState,
  getNextBauCuaBotAction,
  type BauCuaAction,
} from '../baucua/index.js';

function createSeededRng(diceQueue: number[], seed = 42): RngProvider {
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
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#10B981', isBot: false },
];

const fourBots = [
  { id: 'b1', name: 'Gấu', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'b2', name: 'Thỏ', avatarId: 'bunny', color: '#F97316', isBot: true },
  { id: 'b3', name: 'Mèo', avatarId: 'cat', color: '#10B981', isBot: true },
  { id: 'b4', name: 'Cáo', avatarId: 'fox', color: '#3B82F6', isBot: true },
];

describe('Bầu Cua Tôm Cá 3D Engine', () => {
  it('supports placing bets, clearing bets, and exact 1x/2x/3x payouts', () => {
    expect(BAUCUA_SYMBOLS).toHaveLength(6);
    expect(DEFAULT_BAUCUA_SETTINGS.startingChips).toBe(1000);

    // Dice queue [2, 2, 2] -> symbol 1 (Cua) x3!!
    const rng = createSeededRng([2, 2, 2]);
    let state = createInitialBauCuaState(twoPlayers, undefined, rng);

    // Vinh bets 100 on Bầu (0), clears it, then bets 100 on Cua (1)
    state = applyBauCuaAction(
      state,
      { type: 'place_bet', playerId: 'vinh', symbol: 0, amount: 100 },
      rng
    ).state;
    expect(state.players[0].chips).toBe(900);

    state = applyBauCuaAction(state, { type: 'clear_bets', playerId: 'vinh' }, rng).state;
    expect(state.players[0].chips).toBe(1000);

    state = applyBauCuaAction(
      state,
      { type: 'place_bet', playerId: 'vinh', symbol: 1, amount: 100 },
      rng
    ).state;
    // Ly bets 50 on Cua (1) and 50 on Cá (3)
    state = applyBauCuaAction(
      state,
      { type: 'place_bet', playerId: 'ly', symbol: 1, amount: 50 },
      rng
    ).state;
    state = applyBauCuaAction(
      state,
      { type: 'place_bet', playerId: 'ly', symbol: 3, amount: 50 },
      rng
    ).state;

    state = applyBauCuaAction(state, { type: 'ready_roll', playerId: 'vinh' }, rng).state;
    expect(state.phase).toBe('betting');

    state = applyBauCuaAction(state, { type: 'ready_roll', playerId: 'ly' }, rng).state;
    expect(state.phase).toBe('round_over');
    expect(state.lastDice).toEqual([1, 1, 1]);
    // Vinh staked 100 on Cua x3 -> return 400 -> chips 1300 (+300 net)
    expect(state.players[0].chips).toBe(1300);
    expect(state.players[0].lastDelta).toBe(300);
    // Ly staked 50 on Cua x3 (return 200) + 50 on Cá x0 (return 0) -> net +100 -> chips 1100
    expect(state.players[1].chips).toBe(1100);
    expect(state.players[1].lastDelta).toBe(100);
    expect(state.winnerId).toBe('vinh');

    // Auto-refill on next_round if a player drops to 0 chips
    state.players[1].chips = 0;
    const next = applyBauCuaAction(state, { type: 'next_round', playerId: 'vinh' }, rng).state;
    expect(next.roundNumber).toBe(2);
    expect(next.players[1].chips).toBe(1000);

    // Unknown action safely rejected
    const bad = applyBauCuaAction(
      next,
      { type: 'unknown_act', playerId: 'vinh' } as unknown as BauCuaAction,
      rng
    );
    expect(bad.ok).toBe(false);
    expect(bad.error).toBeTruthy();
  });

  it('runs 20 full 4-Bot rounds cleanly with zero stalls or negative chips', () => {
    const rng = createSeededRng([], 123);
    let state = createInitialBauCuaState(fourBots, undefined, rng);

    for (let r = 1; r <= 20; r++) {
      let guard = 0;
      while (state.phase !== 'round_over' && guard < 30) {
        const action = getNextBauCuaBotAction(state);
        expect(action).not.toBeNull();
        const res = applyBauCuaAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        guard++;
      }

      expect(state.phase).toBe('round_over');
      expect(state.lastDice).toHaveLength(3);
      expect(state.players.every((p) => p.chips >= 0 && Number.isFinite(p.chips))).toBe(true);

      if (r < 20) {
        state = applyBauCuaAction(state, { type: 'next_round', playerId: 'b1' }, rng).state;
      }
    }

    const reset = applyBauCuaAction(state, { type: 'reset_game', playerId: 'b1' }, rng).state;
    expect(reset.roundNumber).toBe(1);
    expect(reset.players.every((p) => p.chips === 1000)).toBe(true);
  });
});
