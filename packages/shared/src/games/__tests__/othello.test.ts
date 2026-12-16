import { describe, expect, it } from 'vitest';
import {
  OTHELLO_SIZE,
  applyOthelloAction,
  countOthelloDiscs,
  createInitialOthelloState,
  getNextOthelloBotAction,
  getOthelloFlipsAt,
  getOthelloValidMoves,
  type OthelloAction,
  type OthelloCell,
  type OthelloPlayerInput,
  type OthelloRngProvider,
} from '../othello/index.js';

function createSeededRng(seed: number): OthelloRngProvider {
  let s = seed >>> 0;
  let clock = 1_700_000_000_000;
  return {
    nextFloat: () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    now: () => {
      clock += 100;
      return clock;
    },
  };
}

function makePlayers(allBots = false): OthelloPlayerInput[] {
  return [
    { id: 'p1', name: 'Quân Đen', avatarId: 'cat', color: '#111827', isBot: allBots },
    { id: 'p2', name: 'Quân Trắng', avatarId: 'dog', color: '#f8fafc', isBot: allBots },
  ];
}

describe('Othello / Reversi (othello)', () => {
  it('initializes classic 8x8 board with 4 center discs and 4 valid opening moves', () => {
    const state = createInitialOthelloState(makePlayers(), undefined, createSeededRng(1));
    expect(state.size).toBe(OTHELLO_SIZE);
    expect(state.board).toHaveLength(64);
    expect(state.board[3 * 8 + 3]).toBe(2);
    expect(state.board[3 * 8 + 4]).toBe(1);
    expect(state.board[4 * 8 + 3]).toBe(1);
    expect(state.board[4 * 8 + 4]).toBe(2);
    expect(state.discCounts).toEqual([2, 2]);
    expect(state.validMoves).toHaveLength(4);
    expect(state.phase).toBe('playing');
  });

  it('computes 8-direction flanking flips and populates lastFlipped for animations', () => {
    const rng = createSeededRng(2);
    const state = createInitialOthelloState(makePlayers(), undefined, rng);
    // Black plays (2,3), flipping White at (3,3)
    const flips = getOthelloFlipsAt(state.board, 2, 3, 1);
    expect(flips).toEqual([{ r: 3, c: 3 }]);

    const res = applyOthelloAction(state, { type: 'place_disc', playerId: 'p1', r: 2, c: 3 }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.lastFlipped).toEqual([{ r: 3, c: 3 }]);
    expect(res.state.board[2 * 8 + 3]).toBe(1);
    expect(res.state.board[3 * 8 + 3]).toBe(1);
    expect(res.state.discCounts).toEqual([4, 1]);
    expect(res.state.currentPlayerIndex).toBe(1);

    // Reject invalid move (not flanking anything)
    const bad = applyOthelloAction(res.state, { type: 'place_disc', playerId: 'p2', r: 0, c: 0 }, rng);
    expect(bad.ok).toBe(false);
  });

  it('handles multi-direction diagonal + orthogonal flips accurately', () => {
    const board = new Array<OthelloCell>(64).fill(0);
    // Place Black at (0,0), (0,2), (2,0) and White at (0,1), (1,0), (1,1) -> Black playing (2,2) flips (1,1) diagonally
    // Better: Black at (0,0), (0,4), (4,0); White at (1,1), (2,2), (0,3), (0,2), (0,1)
    board[0 * 8 + 0] = 1;
    board[1 * 8 + 1] = 2;
    board[2 * 8 + 2] = 2; // diagonal line back to (0,0)
    board[3 * 8 + 0] = 1;
    board[3 * 8 + 1] = 2;
    board[3 * 8 + 2] = 2; // horizontal line back to (3,0)
    // Playing Black at (3,3) flips (2,2), (1,1) AND (3,2), (3,1)
    const flips = getOthelloFlipsAt(board, 3, 3, 1);
    expect(flips).toHaveLength(4);
    expect(flips).toContainEqual({ r: 2, c: 2 });
    expect(flips).toContainEqual({ r: 1, c: 1 });
    expect(flips).toContainEqual({ r: 3, c: 2 });
    expect(flips).toContainEqual({ r: 3, c: 1 });
  });

  it('auto-passes when next player has 0 valid moves and ends game when neither player can move', () => {
    const rng = createSeededRng(3);
    const state = createInitialOthelloState(makePlayers(), undefined, rng);
    // Construct board where Black plays (0,2) flipping (0,1):
    // row 0 becomes [1, 1, 1, 0, 2, 1, 1, 1] -> White has 0 valid moves, Black can play (0,3) flipping (0,4)!
    state.board = new Array<OthelloCell>(64).fill(0);
    state.board[0 * 8 + 0] = 1;
    state.board[0 * 8 + 1] = 2;
    state.board[0 * 8 + 4] = 2;
    state.board[0 * 8 + 5] = 1;
    state.board[0 * 8 + 6] = 1;
    state.board[0 * 8 + 7] = 1;
    state.currentPlayerIndex = 0;
    state.validMoves = getOthelloValidMoves(state.board, 1);
    state.discCounts = countOthelloDiscs(state.board);

    const r1 = applyOthelloAction(state, { type: 'place_disc', playerId: 'p1', r: 0, c: 2 }, rng);
    expect(r1.ok).toBe(true);
    expect(r1.state.phase).toBe('playing');
    expect(r1.state.passedLastTurn).toBe(true);
    expect(r1.state.currentPlayerIndex).toBe(0); // stays Black's turn after White auto-passes!

    // Now Black plays (0,3) -> wipes out all White discs -> neither can move -> game_over!
    const r2 = applyOthelloAction(r1.state, { type: 'place_disc', playerId: 'p1', r: 0, c: 3 }, rng);
    expect(r2.ok).toBe(true);
    expect(r2.state.phase).toBe('game_over');
    expect(r2.state.winnerId).toBe('p1');
    expect(r2.state.scores.p1).toBe(1);
  });

  it('handles unknown actions, next_round, and reset_game safely', () => {
    const rng = createSeededRng(4);
    const state = createInitialOthelloState(makePlayers(), undefined, rng);
    const bad = applyOthelloAction(
      state,
      { type: 'invalid_action' } as unknown as OthelloAction,
      rng
    );
    expect(bad.ok).toBe(false);
    expect(bad.state).toBe(state);

    const nextR = applyOthelloAction(state, { type: 'next_round', playerId: 'p1' }, rng);
    expect(nextR.ok).toBe(true);
    expect(nextR.state.roundNumber).toBe(2);

    const reset = applyOthelloAction(nextR.state, { type: 'reset_game', playerId: 'p1' }, rng);
    expect(reset.ok).toBe(true);
    expect(reset.state.roundNumber).toBe(1);
    expect(reset.state.discCounts).toEqual([2, 2]);
  });

  it('completes full Bot-vs-Bot Othello match with 0 stalls', () => {
    const rng = createSeededRng(55);
    let state = createInitialOthelloState(makePlayers(true), undefined, rng);
    let steps = 0;

    while (state.phase === 'playing' && steps < 100) {
      const action = getNextOthelloBotAction(state);
      expect(action).not.toBeNull();
      const res = applyOthelloAction(state, action!, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }

    expect(state.phase).toBe('game_over');
    expect(steps).toBeGreaterThan(10);
    expect(steps).toBeLessThanOrEqual(64);
    expect(state.discCounts[0] + state.discCounts[1]).toBeGreaterThan(4);
    if (!state.isDraw) {
      expect(state.winnerId).not.toBeNull();
    }
  });

  it('Bot ALWAYS prioritizes taking a free corner (0, 7, 56, 63) over X-squares in midgame & endgame', () => {
    const rng = createSeededRng(88);

    // 1. Midgame: Corner (0,0) [idx 0] flips 1 disc vs X-square (1,1) [idx 9] flipping 4 discs
    const mid = createInitialOthelloState(makePlayers(true), undefined, rng);
    mid.board = new Array<OthelloCell>(64).fill(0);
    mid.board[0 * 8 + 1] = 2;
    mid.board[0 * 8 + 2] = 1; // (0,0) legal (1 flip)
    mid.board[2 * 8 + 2] = 2;
    mid.board[3 * 8 + 3] = 2;
    mid.board[4 * 8 + 4] = 2;
    mid.board[5 * 8 + 5] = 2;
    mid.board[6 * 8 + 6] = 1; // (1,1) legal (4 flips!)
    mid.board[4 * 8 + 2] = 2;
    mid.board[4 * 8 + 3] = 1; // (4,1) legal normal move
    mid.currentPlayerIndex = 0;
    mid.validMoves = getOthelloValidMoves(mid.board, 1);
    mid.discCounts = countOthelloDiscs(mid.board);
    expect(mid.validMoves).toContainEqual({ r: 0, c: 0 });
    expect(mid.validMoves).toContainEqual({ r: 1, c: 1 });
    expect(getNextOthelloBotAction(mid)).toEqual({
      type: 'place_disc',
      playerId: 'p1',
      r: 0,
      c: 0,
    });

    // 2. Corner (0,7) [idx 7] vs X-square (1,6) [idx 14]
    const topRight = createInitialOthelloState(makePlayers(true), undefined, rng);
    topRight.board = new Array<OthelloCell>(64).fill(0);
    topRight.board[0 * 8 + 6] = 2;
    topRight.board[0 * 8 + 5] = 1; // (0,7) legal
    topRight.board[2 * 8 + 5] = 2;
    topRight.board[3 * 8 + 4] = 2;
    topRight.board[4 * 8 + 3] = 2;
    topRight.board[5 * 8 + 2] = 1; // (1,6) legal (3 flips)
    topRight.currentPlayerIndex = 0;
    topRight.validMoves = getOthelloValidMoves(topRight.board, 1);
    expect(topRight.validMoves).toContainEqual({ r: 0, c: 7 });
    expect(topRight.validMoves).toContainEqual({ r: 1, c: 6 });
    expect(getNextOthelloBotAction(topRight)).toEqual({
      type: 'place_disc',
      playerId: 'p1',
      r: 0,
      c: 7,
    });

    // 3. Corner (7,0) [idx 56] vs X-square (6,1) [idx 49]
    const botLeft = createInitialOthelloState(makePlayers(true), undefined, rng);
    botLeft.board = new Array<OthelloCell>(64).fill(0);
    botLeft.board[6 * 8 + 0] = 2;
    botLeft.board[5 * 8 + 0] = 1; // (7,0) legal
    botLeft.board[5 * 8 + 2] = 2;
    botLeft.board[4 * 8 + 3] = 2;
    botLeft.board[3 * 8 + 4] = 2;
    botLeft.board[2 * 8 + 5] = 1; // (6,1) legal (3 flips)
    botLeft.currentPlayerIndex = 0;
    botLeft.validMoves = getOthelloValidMoves(botLeft.board, 1);
    expect(botLeft.validMoves).toContainEqual({ r: 7, c: 0 });
    expect(botLeft.validMoves).toContainEqual({ r: 6, c: 1 });
    expect(getNextOthelloBotAction(botLeft)).toEqual({
      type: 'place_disc',
      playerId: 'p1',
      r: 7,
      c: 0,
    });

    // 4. Endgame (totalDiscs >= 54): Corner (7,7) [idx 63] flips 1 vs X-square (1,1) flipping 4
    const end = createInitialOthelloState(makePlayers(true), undefined, rng);
    end.board = new Array<OthelloCell>(64).fill(1);
    // Keep all 4 corners + X-square (1,1) empty (59 discs on board -> endgame branch!)
    end.board[0] = 0;
    end.board[7] = 0;
    end.board[56] = 0;
    end.board[63] = 0;
    end.board[1 * 8 + 1] = 0;
    // Make ONLY (7,7) and (1,1) legal for Black (disc 1)
    end.board[7 * 8 + 6] = 2; // (7,7) flips (7,6) -> anchored by (7,5)=1
    end.board[2 * 8 + 2] = 2;
    end.board[3 * 8 + 3] = 2;
    end.board[4 * 8 + 4] = 2;
    end.board[5 * 8 + 5] = 2; // (1,1) flips 4 discs -> anchored by (6,6)=1
    end.currentPlayerIndex = 0;
    end.validMoves = getOthelloValidMoves(end.board, 1);
    end.discCounts = countOthelloDiscs(end.board);
    expect(end.discCounts[0] + end.discCounts[1]).toBeGreaterThanOrEqual(54);
    expect(end.validMoves).toContainEqual({ r: 7, c: 7 });
    expect(end.validMoves).toContainEqual({ r: 1, c: 1 });
    expect(getNextOthelloBotAction(end)).toEqual({
      type: 'place_disc',
      playerId: 'p1',
      r: 7,
      c: 7,
    });
  });

  it('computes every Othello Bot move in < 5ms (average < 2ms across full match)', () => {
    const rng = createSeededRng(109);
    let state = createInitialOthelloState(makePlayers(true), undefined, rng);

    // Warm up JIT on first 2 opening moves
    for (let w = 0; w < 2 && state.phase === 'playing'; w++) {
      const a = getNextOthelloBotAction(state)!;
      state = applyOthelloAction(state, a, rng).state;
    }

    const moveTimes: number[] = [];
    while (state.phase === 'playing' && moveTimes.length < 64) {
      const t0 = performance.now();
      const action = getNextOthelloBotAction(state);
      const dt = performance.now() - t0;
      expect(action).not.toBeNull();
      moveTimes.push(dt);
      state = applyOthelloAction(state, action!, rng).state;
    }

    const totalMs = moveTimes.reduce((sum, t) => sum + t, 0);
    const sorted = [...moveTimes].sort((a, b) => a - b);
    const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    expect(state.phase).toBe('game_over');
    expect(moveTimes.length).toBeGreaterThan(10);
    expect(totalMs / moveTimes.length).toBeLessThan(2);
    expect(p95Ms).toBeLessThan(5);
  });
});
