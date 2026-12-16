import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SLIDING_PUZZLE_SETTINGS,
  applySlideOnTiles,
  applySlidingPuzzleAction,
  createInitialSlidingPuzzleState,
  createSolvedSlidingBoard,
  findBestSlidingHintMove,
  generateSolvableSlidingBoard,
  getMovableIndices,
  getNextSlidingPuzzleBotAction,
  getPendingSlidingPuzzleBotPlayerId,
  isSlidingSolvable,
  isSlidingSolved,
} from '../slidingpuzzle/index.js';

function makeSeededRng(seed = 2026) {
  let s = seed >>> 0;
  let now = 1700000000000;
  return {
    nextFloat: () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    rollDie: () => 5,
    now: () => {
      now += 100;
      return now;
    },
  };
}

describe('Sliding Puzzle 3x3 & 4x4 Engine & Bot AI', () => {
  it('generates 100% mathematically solvable, non-trivial boards for both 3x3 and 4x4', () => {
    expect(DEFAULT_SLIDING_PUZZLE_SETTINGS).toEqual({ size: 3 });

    for (const size of [3, 4] as const) {
      for (let seed = 1; seed <= 8; seed += 1) {
        const board = generateSolvableSlidingBoard(size, makeSeededRng(seed * 97));
        expect(board).toHaveLength(size * size);
        expect(new Set(board).size).toBe(size * size);
        expect(isSlidingSolved(board)).toBe(false);
        expect(isSlidingSolvable(board, size)).toBe(true);
      }
    }
  });

  it('supports single-tile adjacent slides and multi-tile row/column segment slides', () => {
    // Solved 3x3: [1,2,3, 4,5,6, 7,8,0] -> blank at index 8 (row 2, col 2)
    const solved = createSolvedSlidingBoard(3);
    const movable = getMovableIndices(solved, 3);
    // Movable indices sharing row 2 or col 2: 2, 5, 6, 7
    expect(movable.sort((a, b) => a - b)).toEqual([2, 5, 6, 7]);

    // Slide entire bottom row right by clicking index 6 (value 7) -> [1,2,3, 4,5,6, 0,7,8]
    const rowSlide = applySlideOnTiles(solved, 3, 6);
    expect(rowSlide.moved).toBe(true);
    expect(rowSlide.steps).toBe(2);
    expect(rowSlide.tiles).toEqual([1, 2, 3, 4, 5, 6, 0, 7, 8]);

    // Slide index 0 down into blank at index 6 -> [0,2,3, 1,5,6, 4,7,8]
    const colSlide = applySlideOnTiles(rowSlide.tiles, 3, 0);
    expect(colSlide.moved).toBe(true);
    expect(colSlide.steps).toBe(2);
    expect(colSlide.tiles).toEqual([0, 2, 3, 1, 5, 6, 4, 7, 8]);

    // Diagonal tile (index 4, not in row 0 or col 0) cannot slide
    const invalid = applySlideOnTiles(colSlide.tiles, 3, 4);
    expect(invalid.moved).toBe(false);
  });

  it('solves 3x3 boards via findBestSlidingHintMove, triggers completion victory, and supports CHANGE_SIZE / REMATCH', () => {
    const rng = makeSeededRng(42);
    let state = createInitialSlidingPuzzleState(
      [
        { id: 'p1', name: 'Ly', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'p2', name: 'Vinh', avatarId: 'bunny', color: '#0EA5E9', isBot: false },
      ],
      { size: 3 },
      rng
    );

    expect(state.phase).toBe('playing');

    // Use 1 engine USE_HINT first
    const hintRes = applySlidingPuzzleAction(state, { type: 'USE_HINT', playerId: 'p1' }, rng);
    expect(hintRes.ok).toBe(true);
    state = hintRes.state;
    expect(state.players[0].hintsUsed).toBe(1);
    expect(state.players[0].moves).toBe(1);

    // Follow findBestSlidingHintMove to completion!
    let guard = 0;
    while (state.phase === 'playing' && guard < 60) {
      const nextIdx = findBestSlidingHintMove(state.players[0].tiles, state.size);
      expect(nextIdx).not.toBeNull();
      const res = applySlidingPuzzleAction(
        state,
        { type: 'SLIDE_TILE', playerId: 'p1', tileIndex: nextIdx! },
        rng
      );
      expect(res.ok).toBe(true);
      state = res.state;
      guard += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(isSlidingSolved(state.players[0].tiles)).toBe(true);
    expect(state.players[0].finished).toBe(true);

    // CHANGE_SIZE to 4x4 & REMATCH work cleanly
    const sizeRes = applySlidingPuzzleAction(
      state,
      { type: 'CHANGE_SIZE', playerId: 'p1', size: 4 },
      rng
    );
    expect(sizeRes.ok).toBe(true);
    expect(sizeRes.state.size).toBe(4);
    expect(sizeRes.state.players[0].tiles).toHaveLength(16);
    expect(isSlidingSolvable(sizeRes.state.players[0].tiles, 4)).toBe(true);

    const rematchRes = applySlidingPuzzleAction(
      sizeRes.state,
      { type: 'REMATCH', playerId: 'p1' },
      rng
    );
    expect(rematchRes.ok).toBe(true);
    expect(rematchRes.state.roundNumber).toBe(2);
    expect(rematchRes.state.phase).toBe('playing');
  });

  it('satisfies O(1) getPendingSlidingPuzzleBotPlayerId and completes a full Bot-vs-Bot match cleanly', () => {
    const rng = makeSeededRng(77);
    const hvb = createInitialSlidingPuzzleState(
      [
        { id: 'human', name: 'Ly', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'bot1', name: 'Bot', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
      ],
      { size: 3 },
      rng
    );
    expect(getPendingSlidingPuzzleBotPlayerId(hvb)).toBeNull();
    expect(getNextSlidingPuzzleBotAction(hvb)).toBeNull();

    let bvb = createInitialSlidingPuzzleState(
      [
        { id: 'bot-a', name: 'Bot Hồng', avatarId: 'peach', color: '#F43F5E', isBot: true },
        { id: 'bot-b', name: 'Bot Xanh', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
      ],
      { size: 3 },
      rng
    );
    expect(getPendingSlidingPuzzleBotPlayerId(bvb)).toBe('bot-a');

    let guard = 0;
    while (bvb.phase !== 'game_over' && guard < 80) {
      const act = getNextSlidingPuzzleBotAction(bvb);
      expect(act).not.toBeNull();
      const applied = applySlidingPuzzleAction(bvb, act!, rng);
      expect(applied.ok).toBe(true);
      bvb = applied.state;
      guard += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.winnerId).toBeTruthy();
    expect(getPendingSlidingPuzzleBotPlayerId(bvb)).toBeNull();
  });
});
