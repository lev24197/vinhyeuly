import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  PLINKO_BUCKET_COUNT,
  PLINKO_MARBLES_PER_PLAYER,
  PLINKO_MULTIPLIERS,
  PLINKO_ROWS,
  applyPlinkoAction,
  createInitialPlinkoState,
  createPlinkoBoardFrame,
  dropPlinkoMarble,
  getNextPlinkoBotAction,
  getPendingPlinkoBotPlayerId,
  getPlinkoPointsForSlot,
  stepPlinkoBoardFrame,
} from '../plinko/index.js';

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

describe('plinko (Thả Bi May Mắn Plinko 60fps) engine', () => {
  it('builds authentic 10-row triangular peg pyramid and 9 exact multiplier slots', () => {
    const board = createPlinkoBoardFrame(8);
    expect(PLINKO_ROWS).toBe(10);
    // 3 + 4 + 5 + 6 + 7 + 8 + 9 + 10 + 11 + 12 = 75 pegs
    expect(board.pegs.length).toBe(75);
    expect(PLINKO_BUCKET_COUNT).toBe(9);
    expect([...PLINKO_MULTIPLIERS]).toEqual([10, 5, 2, 1, 0.5, 1, 2, 5, 10]);
    expect(getPlinkoPointsForSlot(0)).toEqual({ multiplier: 10, points: 1000 });
    expect(getPlinkoPointsForSlot(1)).toEqual({ multiplier: 5, points: 500 });
    expect(getPlinkoPointsForSlot(4)).toEqual({ multiplier: 0.5, points: 50 });
    expect(getPlinkoPointsForSlot(8)).toEqual({ multiplier: 10, points: 1000 });
  });

  it('simulates gravity, peg bounces with glow flash, and exact bucket landing rewards', () => {
    const rng = createSeededRng(99);
    let board = createPlinkoBoardFrame(1);
    board = dropPlinkoMarble(board, 270, rng);
    expect(board.marbles.length).toBe(1);
    expect(board.droppedCount).toBe(1);

    let sawPegGlow = false;
    let landingEvent = null;
    let ticks = 0;

    while (!board.finished && ticks < 300) {
      board = stepPlinkoBoardFrame(board, 0.025);
      if (board.pegs.some((p) => p.glow > 0)) sawPegGlow = true;
      if (board.recentEvents.length > 0) {
        landingEvent = board.recentEvents[0];
      }
      ticks += 1;
    }

    expect(board.finished).toBe(true);
    expect(sawPegGlow).toBe(true);
    expect(landingEvent).not.toBeNull();
    expect(landingEvent!.slotIndex).toBeGreaterThanOrEqual(0);
    expect(landingEvent!.slotIndex).toBeLessThan(9);
    expect(board.score).toBe(landingEvent!.points);
    expect(board.landedCount).toBe(1);
  });

  it('supports rapid multi-ball 8-marble drop completion and enforces marble cap', () => {
    const rng = createSeededRng(2026);
    let board = createPlinkoBoardFrame(PLINKO_MARBLES_PER_PLAYER);

    // Rapidly drop all 8 marbles at varied X positions (plus a 9th drop that must be ignored!)
    const dropXs = [140, 195, 240, 270, 300, 345, 395, 420, 270];
    for (const x of dropXs) {
      board = dropPlinkoMarble(board, x, rng);
      board = stepPlinkoBoardFrame(board, 0.04);
    }

    expect(board.droppedCount).toBe(8);
    expect(board.marbles.length).toBeGreaterThan(1); // multiple marbles in flight concurrently!

    let ticks = 0;
    while (!board.finished && ticks < 400) {
      board = stepPlinkoBoardFrame(board, 0.03);
      ticks += 1;
    }

    expect(board.finished).toBe(true);
    expect(board.landedCount).toBe(8);
    expect(board.marbles.length).toBe(0);
    expect(board.score).toBeGreaterThanOrEqual(400); // minimum 8 * 50đ = 400đ
  });

  it('enforces O(1) Human-vs-Bot parity, REMATCH, and 6 Bot-vs-Bot matches with 0 stalls', () => {
    const rng = createSeededRng(505);
    let state = createInitialPlinkoState(
      [
        { id: 'human', name: 'Bạn', avatarId: 'fox', isBot: false },
        { id: 'bot', name: 'Bot', avatarId: 'cat', isBot: true },
      ],
      { marblesPerPlayer: 8 },
      rng,
    );

    // While human is dropping marbles, O(1) pending bot MUST stay null
    expect(getPendingPlinkoBotPlayerId(state)).toBeNull();

    // Live progress report works cleanly
    state = applyPlinkoAction(
      state,
      {
        type: 'REPORT_DROP',
        playerId: 'human',
        score: 1200,
        droppedCount: 4,
        landedCount: 3,
        jackpots: 1,
        bestMultiplier: 10,
      },
      rng,
    ).state;
    expect(state.scores.human).toBe(1200);

    // Human finishes all 8 marbles -> pending bot wakes up!
    state = applyPlinkoAction(
      state,
      {
        type: 'FINISH_MATCH',
        playerId: 'human',
        score: 2150,
        landedCount: 8,
        jackpots: 1,
        bestMultiplier: 10,
      },
      rng,
    ).state;
    expect(state.phase).toBe('playing');
    expect(getPendingPlinkoBotPlayerId(state)).toBe('bot');

    const botAct = getNextPlinkoBotAction(state, rng);
    expect(botAct).not.toBeNull();
    expect(botAct!.type).toBe('FINISH_MATCH');
    state = applyPlinkoAction(state, botAct!, rng).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();

    // Rematch resets cleanly
    const rem = applyPlinkoAction(state, { type: 'REMATCH', playerId: 'human' }, rng);
    expect(rem.ok).toBe(true);
    expect(rem.state.phase).toBe('playing');
    expect(rem.state.players[0].score).toBe(0);
    expect(rem.state.players[1].finished).toBe(false);

    // 6 full Bot-vs-Bot physics matches -> 0 stalls!
    for (let seed = 1; seed <= 6; seed += 1) {
      const bRng = createSeededRng(seed * 7919);
      let bState = createInitialPlinkoState(
        [
          { id: 'b1', name: 'Bot 1', avatarId: 'fox', isBot: true },
          { id: 'b2', name: 'Bot 2', avatarId: 'cat', isBot: true },
        ],
        { marblesPerPlayer: 8 },
        bRng,
      );
      let steps = 0;
      while (bState.phase === 'playing' && steps < 10) {
        const pid = getPendingPlinkoBotPlayerId(bState);
        expect(pid).not.toBeNull();
        const act = getNextPlinkoBotAction(bState, bRng);
        expect(act).not.toBeNull();
        expect(act!.playerId).toBe(pid);
        bState = applyPlinkoAction(bState, act!, bRng).state;
        steps += 1;
      }
      expect(bState.phase).toBe('game_over');
      expect(bState.winnerId).not.toBeNull();
      expect(getPendingPlinkoBotPlayerId(bState)).toBeNull();
    }
  });
});
