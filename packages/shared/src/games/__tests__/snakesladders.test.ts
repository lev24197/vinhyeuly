import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_SNAKES_LADDERS_SETTINGS,
  SNAKES_LADDERS_ALL_JUMPS,
  SNAKES_LADDERS_LADDERS,
  SNAKES_LADDERS_SNAKES,
  applySnakesLaddersAction,
  createInitialSnakesLaddersState,
  getNextSnakesLaddersBotAction,
  getSnakesLaddersTileCoord,
  type SnakesLaddersAction,
} from '../snakesladders/index.js';

function createSeededRng(diceQueue: number[], seed = 55): RngProvider {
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

describe('Rắn Leo Thang Tình Yêu Engine', () => {
  it('defines 8 ladders & 8 snakes with 32 non-overlapping endpoints and valid 10x10 serpentine coords', () => {
    expect(SNAKES_LADDERS_LADDERS).toHaveLength(8);
    expect(SNAKES_LADDERS_SNAKES).toHaveLength(8);
    expect(DEFAULT_SNAKES_LADDERS_SETTINGS.bounceOnOvershoot).toBe(true);

    const endpoints = new Set<number>();
    for (const j of SNAKES_LADDERS_ALL_JUMPS) {
      if (j.kind === 'ladder') expect(j.to).toBeGreaterThan(j.from);
      else expect(j.to).toBeLessThan(j.from);
      expect(endpoints.has(j.from)).toBe(false);
      expect(endpoints.has(j.to)).toBe(false);
      endpoints.add(j.from);
      endpoints.add(j.to);
    }

    expect(getSnakesLaddersTileCoord(1)).toEqual([9, 0]);
    expect(getSnakesLaddersTileCoord(10)).toEqual([9, 9]);
    expect(getSnakesLaddersTileCoord(11)).toEqual([8, 9]);
    expect(getSnakesLaddersTileCoord(20)).toEqual([8, 0]);
    expect(getSnakesLaddersTileCoord(100)).toEqual([0, 0]);
  });

  it('handles ladders, snakes, max-2 bonus 6s, bounce-back vs exact-100, and win detection', () => {
    // Roll 4 -> climbs ladder 4->25; Ly rolls 6, 6, 6 -> max 2 consecutive bonus rolls then turn ends!
    const rng = createSeededRng([4, 6, 6, 6, 2]);
    let state = createInitialSnakesLaddersState(twoPlayers, { bounceOnOvershoot: true }, rng);

    // Vinh rolls 4 -> ladder 4 -> 25
    state = applySnakesLaddersAction(state, { type: 'roll_dice', playerId: 'vinh' }, rng).state;
    expect(state.players[0].position).toBe(25);
    expect(state.players[0].laddersClimbed).toBe(1);
    expect(state.lastMove?.jumpKind).toBe('ladder');
    expect(state.currentPlayerIndex).toBe(1);

    // Ly rolls 6 (bonus #1 -> pos 6), 6 (bonus #2 -> pos 12), 6 (no 3rd bonus -> pos 18, turn passes!)
    state = applySnakesLaddersAction(state, { type: 'roll_dice', playerId: 'ly' }, rng).state;
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.consecutiveSixes).toBe(1);
    state = applySnakesLaddersAction(state, { type: 'roll_dice', playerId: 'ly' }, rng).state;
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.consecutiveSixes).toBe(2);
    state = applySnakesLaddersAction(state, { type: 'roll_dice', playerId: 'ly' }, rng).state;
    expect(state.players[1].position).toBe(18);
    expect(state.currentPlayerIndex).toBe(0); // max 2 bonus 6s enforced!

    // Vinh at 25 rolls 2 -> hits snake 27 -> drops to 7!
    state = applySnakesLaddersAction(state, { type: 'roll_dice', playerId: 'vinh' }, rng).state;
    expect(state.players[0].position).toBe(7);
    expect(state.players[0].snakesBitten).toBe(1);
    expect(state.lastMove?.jumpKind).toBe('snake');

    // Bounce-back near 100: pos 98 + roll 4 = 102 -> bounces to 98!
    const rngBounce = createSeededRng([4, 2]);
    state.currentPlayerIndex = 0;
    state.players[0].position = 98;
    state = applySnakesLaddersAction(state, { type: 'roll_dice', playerId: 'vinh' }, rngBounce).state;
    expect(state.players[0].position).toBe(98);

    // Exact 100 win!
    state.currentPlayerIndex = 0;
    state = applySnakesLaddersAction(state, { type: 'roll_dice', playerId: 'vinh' }, rngBounce).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('vinh');
    expect(state.scores.vinh).toBe(1);

    // Unknown action rejected safely
    expect(
      applySnakesLaddersAction(
        state,
        { type: 'invalid', playerId: 'vinh' } as unknown as SnakesLaddersAction,
        rngBounce
      ).ok
    ).toBe(false);
  });

  it('completes 15 full 4-Bot matches across bounce & exact-100 settings with 0 stalls', () => {
    for (let g = 0; g < 15; g++) {
      const rng = createSeededRng([], 400 + g * 37);
      let state = createInitialSnakesLaddersState(
        fourBots,
        { bounceOnOvershoot: g % 2 === 0 },
        rng
      );

      let steps = 0;
      while (state.phase !== 'game_over' && steps < 1000) {
        const action = getNextSnakesLaddersBotAction(state);
        expect(action).not.toBeNull();
        const res = applySnakesLaddersAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).toBeTruthy();
      const winner = state.players.find((p) => p.id === state.winnerId);
      expect(winner?.position).toBe(100);
    }
  });
});
