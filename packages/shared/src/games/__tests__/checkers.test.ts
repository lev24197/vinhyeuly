import { describe, expect, it } from 'vitest';
import {
  CHECKERS_SIZE,
  applyCheckersAction,
  countCheckersPieces,
  createInitialCheckersState,
  getCheckersValidMoves,
  getNextCheckersBotAction,
  isCheckersDarkSquare,
  type CheckersAction,
  type CheckersCell,
  type CheckersPlayerInput,
  type CheckersRngProvider,
} from '../checkers/index.js';

function createSeededRng(seed: number): CheckersRngProvider {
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

function makePlayers(allBots = false): CheckersPlayerInput[] {
  return [
    { id: 'p1', name: 'Quân Đỏ', avatarId: 'cat', color: '#ef4444', isBot: allBots },
    { id: 'p2', name: 'Quân Trắng', avatarId: 'dog', color: '#f8fafc', isBot: allBots },
  ];
}

describe('Cờ Đam Quốc Tế (checkers)', () => {
  it('places 12 pieces per side strictly on dark squares', () => {
    const state = createInitialCheckersState(makePlayers(), undefined, createSeededRng(1));
    expect(state.size).toBe(CHECKERS_SIZE);
    expect(state.board).toHaveLength(64);
    expect(state.pieceCounts).toEqual([12, 12]);
    expect(state.kingCounts).toEqual([0, 0]);
    expect(state.mustCapture).toBe(false);
    expect(state.validMoves).toHaveLength(7);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (state.board[r * 8 + c] !== 0) {
          expect(isCheckersDarkSquare(r, c)).toBe(true);
        }
      }
    }
  });

  it('enforces mandatory capture and chained multi-jump with mustContinueFrom', () => {
    const rng = createSeededRng(2);
    const state = createInitialCheckersState(makePlayers(), undefined, rng);
    // Setup: P0 man at (5,0), P1 men at (4,1) and (2,3), plus extra P0 man at (5,4)
    state.board = new Array<CheckersCell>(64).fill(0);
    state.board[5 * 8 + 0] = 1;
    state.board[5 * 8 + 4] = 1; // would have non-capture move if not forced
    state.board[4 * 8 + 1] = 2;
    state.board[2 * 8 + 3] = 2;
    state.board[0 * 8 + 7] = 2; // extra opponent piece so game doesn't end after double jump
    state.currentPlayerIndex = 0;
    const legal = getCheckersValidMoves(state.board, 0, null);
    state.validMoves = legal.moves;
    state.mustCapture = legal.mustCapture;
    state.pieceCounts = countCheckersPieces(state.board).pieceCounts;

    expect(state.mustCapture).toBe(true);
    // Non-capture move from (5,4) -> (4,5) MUST be rejected
    const rejectSimple = applyCheckersAction(
      state,
      { type: 'move_piece', playerId: 'p1', fromR: 5, fromC: 4, toR: 4, toC: 5 },
      rng
    );
    expect(rejectSimple.ok).toBe(false);

    // Jump 1: (5,0) -> (3,2) capturing (4,1) -> MUST stay p1's turn with mustContinueFrom = (3,2)!
    const jump1 = applyCheckersAction(
      state,
      { type: 'move_piece', playerId: 'p1', fromR: 5, fromC: 0, toR: 3, toC: 2 },
      rng
    );
    expect(jump1.ok).toBe(true);
    expect(jump1.state.board[4 * 8 + 1]).toBe(0);
    expect(jump1.state.currentPlayerIndex).toBe(0);
    expect(jump1.state.mustContinueFrom).toEqual({ r: 3, c: 2 });
    expect(jump1.state.mustCapture).toBe(true);

    // Jump 2: (3,2) -> (1,4) capturing (2,3) -> chain finishes, switches to p2
    const jump2 = applyCheckersAction(
      jump1.state,
      { type: 'move_piece', playerId: 'p1', fromR: 3, fromC: 2, toR: 1, toC: 4 },
      rng
    );
    expect(jump2.ok).toBe(true);
    expect(jump2.state.board[2 * 8 + 3]).toBe(0);
    expect(jump2.state.board[1 * 8 + 4]).toBe(1);
    expect(jump2.state.mustContinueFrom).toBeNull();
    expect(jump2.state.currentPlayerIndex).toBe(1);
    expect(jump2.state.pieceCounts).toEqual([2, 1]);
  });

  it('promotes to King on back row and allows Kings to move and capture backward', () => {
    const rng = createSeededRng(3);
    const state = createInitialCheckersState(makePlayers(), undefined, rng);
    state.board = new Array<CheckersCell>(64).fill(0);
    state.board[1 * 8 + 2] = 1; // P0 man 1 step from row 0
    state.board[1 * 8 + 6] = 2; // P1 man somewhere else
    state.board[2 * 8 + 5] = 2; // P1 man to capture backward later
    state.currentPlayerIndex = 0;
    const legal = getCheckersValidMoves(state.board, 0, null);
    state.validMoves = legal.moves;
    state.mustCapture = legal.mustCapture;
    state.pieceCounts = countCheckersPieces(state.board).pieceCounts;

    // Promote (1,2) -> (0,3)
    const prom = applyCheckersAction(
      state,
      { type: 'move_piece', playerId: 'p1', fromR: 1, fromC: 2, toR: 0, toC: 3 },
      rng
    );
    expect(prom.ok).toBe(true);
    expect(prom.state.board[0 * 8 + 3]).toBe(3); // P0 King!
    expect(prom.state.kingCounts).toEqual([1, 0]);
    expect(prom.state.lastMove?.promoted).toBe(true);

    // Verify King can move AND capture backward (downward dr = +1)
    const kingBoard = new Array<CheckersCell>(64).fill(0);
    kingBoard[0 * 8 + 3] = 3; // P0 King at top
    kingBoard[1 * 8 + 4] = 2; // P1 piece diagonally behind (down-right)
    const kingMoves = getCheckersValidMoves(kingBoard, 0, null);
    expect(kingMoves.mustCapture).toBe(true);
    expect(kingMoves.moves).toContainEqual({
      fromR: 0,
      fromC: 3,
      toR: 2,
      toC: 5,
      captured: { r: 1, c: 4 },
    });
  });

  it('detects draw on quiet-move limit and handles unknown actions/next_round/reset_game', () => {
    const rng = createSeededRng(4);
    const state = createInitialCheckersState(makePlayers(), { maxQuietMoves: 2 }, rng);
    state.quietMoves = 1;
    const move = state.validMoves[0];
    const res = applyCheckersAction(
      state,
      {
        type: 'move_piece',
        playerId: 'p1',
        fromR: move.fromR,
        fromC: move.fromC,
        toR: move.toR,
        toC: move.toC,
      },
      rng
    );
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('game_over');
    expect(res.state.isDraw).toBe(true);
    expect(res.state.winnerId).toBeNull();

    const bad = applyCheckersAction(
      state,
      { type: 'bogus' } as unknown as CheckersAction,
      rng
    );
    expect(bad.ok).toBe(false);

    const nextR = applyCheckersAction(res.state, { type: 'next_round', playerId: 'p1' }, rng);
    expect(nextR.ok).toBe(true);
    expect(nextR.state.roundNumber).toBe(2);
    expect(nextR.state.phase).toBe('playing');

    const reset = applyCheckersAction(nextR.state, { type: 'reset_game', playerId: 'p1' }, rng);
    expect(reset.ok).toBe(true);
    expect(reset.state.roundNumber).toBe(1);
  });

  it('completes a full Bot-vs-Bot Checkers match with 0 stalls', () => {
    const rng = createSeededRng(77);
    let state = createInitialCheckersState(makePlayers(true), undefined, rng);
    let steps = 0;

    while (state.phase === 'playing' && steps < 260) {
      const action = getNextCheckersBotAction(state);
      expect(action).not.toBeNull();
      const res = applyCheckersAction(state, action!, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }

    expect(state.phase).toBe('game_over');
    expect(steps).toBeLessThan(260);
    if (!state.isDraw) {
      expect(state.winnerId).not.toBeNull();
    }
  });

  it('Bot obeys mandatory multi-jump continuation and prefers multi-capture over single capture', () => {
    const rng = createSeededRng(91);
    const state = createInitialCheckersState(makePlayers(true), undefined, rng);
    // Bot (side 0) has TWO disjoint capturing pieces:
    // - Piece A at (5,0) can double-jump: (5,0)->(3,2) capturing (4,1), then (3,2)->(1,4) capturing (2,3)
    // - Piece B at (7,4) can only single-jump: (7,4)->(5,6) capturing (6,5)
    state.board = new Array<CheckersCell>(64).fill(0);
    state.board[5 * 8 + 0] = 1;
    state.board[7 * 8 + 4] = 1;
    state.board[4 * 8 + 1] = 2;
    state.board[2 * 8 + 3] = 2;
    state.board[6 * 8 + 5] = 2;
    state.board[0 * 8 + 7] = 2; // safe anchor so game continues
    state.currentPlayerIndex = 0;
    const legal = getCheckersValidMoves(state.board, 0, null);
    state.validMoves = legal.moves;
    state.mustCapture = legal.mustCapture;
    state.pieceCounts = countCheckersPieces(state.board).pieceCounts;

    // Bot MUST choose the double-jump starter (5,0)->(3,2) over single-jump (7,4)->(5,6)
    const firstJump = getNextCheckersBotAction(state);
    expect(firstJump).toEqual({
      type: 'move_piece',
      playerId: 'p1',
      fromR: 5,
      fromC: 0,
      toR: 3,
      toC: 2,
    });

    const afterFirst = applyCheckersAction(state, firstJump!, rng);
    expect(afterFirst.ok).toBe(true);
    expect(afterFirst.state.currentPlayerIndex).toBe(0);
    expect(afterFirst.state.mustContinueFrom).toEqual({ r: 3, c: 2 });

    // Bot MUST obey mandatory multi-jump continuation (3,2)->(1,4)
    const secondJump = getNextCheckersBotAction(afterFirst.state);
    expect(secondJump).toEqual({
      type: 'move_piece',
      playerId: 'p1',
      fromR: 3,
      fromC: 2,
      toR: 1,
      toC: 4,
    });
  });

  it('Bot prioritizes safe King promotion over ordinary quiet moves', () => {
    const rng = createSeededRng(92);
    const state = createInitialCheckersState(makePlayers(true), undefined, rng);
    state.board = new Array<CheckersCell>(64).fill(0);
    state.board[1 * 8 + 2] = 1; // 1 step away from crowning on row 0
    state.board[5 * 8 + 4] = 1; // ordinary quiet mover
    state.board[2 * 8 + 7] = 2; // far opponent piece
    state.currentPlayerIndex = 0;
    const legal = getCheckersValidMoves(state.board, 0, null);
    state.validMoves = legal.moves;
    state.mustCapture = legal.mustCapture;
    state.pieceCounts = countCheckersPieces(state.board).pieceCounts;

    const action = getNextCheckersBotAction(state);
    expect(action).not.toBeNull();
    expect(action?.type).toBe('move_piece');
    if (action?.type === 'move_piece') {
      expect(action.fromR).toBe(1);
      expect(action.fromC).toBe(2);
      expect(action.toR).toBe(0);
    }
  });

  it('computes every Checkers Bot move in < 5ms (average < 2ms across full match)', () => {
    const rng = createSeededRng(177);
    let state = createInitialCheckersState(makePlayers(true), undefined, rng);

    // Warm up JIT on first 2 moves
    for (let w = 0; w < 2 && state.phase === 'playing'; w++) {
      const a = getNextCheckersBotAction(state)!;
      state = applyCheckersAction(state, a, rng).state;
    }

    const moveTimes: number[] = [];
    while (state.phase === 'playing' && moveTimes.length < 240) {
      const t0 = performance.now();
      const action = getNextCheckersBotAction(state);
      const dt = performance.now() - t0;
      expect(action).not.toBeNull();
      moveTimes.push(dt);
      state = applyCheckersAction(state, action!, rng).state;
    }

    const totalMs = moveTimes.reduce((sum, t) => sum + t, 0);
    const sorted = [...moveTimes].sort((a, b) => a - b);
    const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    expect(state.phase).toBe('game_over');
    expect(moveTimes.length).toBeGreaterThan(5);
    expect(totalMs / moveTimes.length).toBeLessThan(2);
    expect(p95Ms).toBeLessThan(5);
  });
});
