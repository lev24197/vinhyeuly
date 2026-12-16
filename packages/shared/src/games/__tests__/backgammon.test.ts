import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  BACKGAMMON_CHECKERS_PER_SIDE,
  applyBackgammonAction,
  canSideBearOff,
  computeBackgammonPipCount,
  countSideCheckersTotal,
  createInitialBackgammonState,
  getLegalBackgammonMoves,
  getNextBackgammonBotAction,
  getPendingBackgammonBotPlayerId,
} from '../backgammon/index.js';

function createSeededRng(seed: number): RngProvider {
  let state = seed >>> 0;
  let tick = 1700000000000;
  return {
    rollDie: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return (state % 6) + 1;
    },
    nextFloat: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    },
    now: () => {
      tick += 1000;
      return tick;
    },
  };
}

function createScriptedRng(faces: number[]): RngProvider {
  let idx = 0;
  let tick = 1700000000000;
  return {
    rollDie: () => faces[idx++ % faces.length],
    nextFloat: () => {
      const f = faces[idx++ % faces.length];
      return (f - 0.5) / 6;
    },
    now: () => {
      tick += 1000;
      return tick;
    },
  };
}

describe('backgammon (Cờ Backgammon 24-Point) engine', () => {
  it('enforces 10-per-side setup, Doubles 4-move generation, and blocked-point rejection', () => {
    const rng = createScriptedRng([5, 5]); // Doubles 5-5!
    let state = createInitialBackgammonState(
      [
        { id: 'p0', name: 'Hồng', avatarId: 'fox', isBot: false },
        { id: 'p1', name: 'Xanh', avatarId: 'bunny', isBot: false },
      ],
      {},
      rng,
    );

    expect(countSideCheckersTotal(state.points, state.bar, state.borneOff, 0)).toBe(10);
    expect(countSideCheckersTotal(state.points, state.bar, state.borneOff, 1)).toBe(10);
    expect(computeBackgammonPipCount(state.points, state.bar, 0)).toBe(123);
    expect(computeBackgammonPipCount(state.points, state.bar, 1)).toBe(123);

    // Roll Doubles [5, 5] -> 4 moves!
    state = applyBackgammonAction(state, { type: 'ROLL_DICE', playerId: 'p0' }, rng).state;
    expect(state.turnStage).toBe('moving');
    expect(state.remainingDice).toEqual([5, 5, 5, 5]);
    expect(state.lastBanner).toContain('ĐÔI 5-5');

    // Point 18 holds 2 Cyan checkers (-2) -> Rose checker at 23 moving by 5 to 18 MUST be blocked!
    const blockedRes = applyBackgammonAction(
      state,
      { type: 'MOVE_CHECKER', playerId: 'p0', from: 23, dieValue: 5 },
      rng,
    );
    expect(blockedRes.ok).toBe(false);

    // Moving Rose checker from 12 by 5 to 7 (own point) succeeds and consumes 1 of 4 dice
    const okRes = applyBackgammonAction(
      state,
      { type: 'MOVE_CHECKER', playerId: 'p0', from: 12, dieValue: 5 },
      rng,
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.state.remainingDice).toEqual([5, 5, 5]);
  });

  it('sends lone opponent blot to Bar on Hit and enforces mandatory Bar re-entry priority', () => {
    const rng = createScriptedRng([3, 2]);
    const base = createInitialBackgammonState(
      [
        { id: 'p0', name: 'Hồng', avatarId: 'fox', isBot: false },
        { id: 'p1', name: 'Xanh', avatarId: 'bunny', isBot: false },
      ],
      {},
      rng,
    );

    // Place Rose checker at 10 and lone Cyan blot (-1) at 7; Rose has die 3 -> Hits 7!
    const points = Array<number>(24).fill(0);
    points[10] = 2;
    points[5] = 8;
    points[7] = -1; // lone Cyan blot
    points[18] = -9;

    const rigged = {
      ...base,
      points,
      turnStage: 'moving' as const,
      rolledDice: [3, 2] as [number, number],
      remainingDice: [3],
    };

    const hitRes = applyBackgammonAction(
      rigged,
      { type: 'MOVE_CHECKER', playerId: 'p0', from: 10, dieValue: 3 },
      rng,
    );
    expect(hitRes.ok).toBe(true);
    expect(hitRes.state.bar[1]).toBe(1); // Cyan blot sent to Bar!
    expect(hitRes.state.points[7]).toBe(1); // Rose owns point 7 now
    expect(hitRes.state.lastBanner).toContain('ĐÁ QUÂN LÊN THANH');
    expect(hitRes.state.currentPlayerIndex).toBe(1); // Cyan's turn!

    // Cyan rolls [3, 2] with 1 checker on Bar -> ONLY 'bar' moves are legal!
    const cyanRoll = applyBackgammonAction(
      hitRes.state,
      { type: 'ROLL_DICE', playerId: 'p1' },
      rng,
    ).state;
    const cyanLegal = getLegalBackgammonMoves(
      cyanRoll.points,
      cyanRoll.bar,
      1,
      cyanRoll.remainingDice,
    );
    expect(cyanLegal.length).toBeGreaterThan(0);
    expect(cyanLegal.every((m) => m.from === 'bar')).toBe(true);

    // Attempting to move Cyan checker on board point 18 while Bar > 0 is rejected!
    const illegalBoardMove = applyBackgammonAction(
      cyanRoll,
      { type: 'MOVE_CHECKER', playerId: 'p1', from: 18, dieValue: 3 },
      rng,
    );
    expect(illegalBoardMove.ok).toBe(false);
  });

  it('enforces Bearing Off rules, 10/10 victory, wrong-turn guard, and clean REMATCH', () => {
    const rng = createScriptedRng([6, 2]);
    const base = createInitialBackgammonState(
      [
        { id: 'p0', name: 'Hồng', avatarId: 'fox', isBot: false },
        { id: 'p1', name: 'Xanh', avatarId: 'bunny', isBot: false },
      ],
      {},
      rng,
    );

    // Rose already bore off 9 checkers and has 1 last checker at point 2 (dist 3); rolling 6 overshoots cleanly!
    const points = Array<number>(24).fill(0);
    points[2] = 1; // Rose furthest & sole remaining checker at dist 3
    points[20] = -10;

    expect(canSideBearOff(points, [0, 0], 0)).toBe(true);

    const endgame = {
      ...base,
      points,
      borneOff: [9, 0] as [number, number],
      turnStage: 'moving' as const,
      rolledDice: [6, 2] as [number, number],
      remainingDice: [6, 2],
    };

    // Wrong-turn player rejected
    const wrong = applyBackgammonAction(
      endgame,
      { type: 'MOVE_CHECKER', playerId: 'p1', from: 20, dieValue: 2 },
      rng,
    );
    expect(wrong.ok).toBe(false);

    // Overshoot bearing off with die 6 wins 10/10!
    const winRes = applyBackgammonAction(
      endgame,
      { type: 'MOVE_CHECKER', playerId: 'p0', from: 2, dieValue: 6 },
      rng,
    );
    expect(winRes.ok).toBe(true);
    expect(winRes.state.phase).toBe('game_over');
    expect(winRes.state.winnerId).toBe('p0');
    expect(winRes.state.borneOff[0]).toBe(BACKGAMMON_CHECKERS_PER_SIDE);

    // Rematch resets board cleanly preserving wins
    const rem = applyBackgammonAction(winRes.state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rem.ok).toBe(true);
    expect(rem.state.phase).toBe('playing');
    expect(rem.state.borneOff).toEqual([0, 0]);
    expect(rem.state.players[0].wins).toBe(1);
  });

  it('completes 4 full Bot-vs-Bot Backgammon matches to 10/10 victory with O(1) parity and 0 stalls', () => {
    for (let seed = 1; seed <= 4; seed += 1) {
      const rng = createSeededRng(seed * 4999);
      let state = createInitialBackgammonState(
        [
          { id: 'bot0', name: 'Bot Hồng', avatarId: 'fox', isBot: true },
          { id: 'bot1', name: 'Bot Xanh', avatarId: 'cat', isBot: true },
        ],
        {},
        rng,
      );

      let steps = 0;
      while (state.phase === 'playing' && steps < 600) {
        const pid = getPendingBackgammonBotPlayerId(state);
        expect(pid).toBe(state.players[state.currentPlayerIndex].id);
        const act = getNextBackgammonBotAction(state, rng);
        expect(act).not.toBeNull();
        expect(act!.playerId).toBe(pid);
        const res = applyBackgammonAction(state, act!, rng);
        expect(res.ok).toBe(true);
        state = res.state;

        // Checker conservation invariant on every single step!
        expect(countSideCheckersTotal(state.points, state.bar, state.borneOff, 0)).toBe(10);
        expect(countSideCheckersTotal(state.points, state.bar, state.borneOff, 1)).toBe(10);
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
      expect(getPendingBackgammonBotPlayerId(state)).toBeNull();
      const winSide = state.players.find((p) => p.id === state.winnerId)!.side;
      expect(state.borneOff[winSide]).toBe(10);
    }
  });
});
