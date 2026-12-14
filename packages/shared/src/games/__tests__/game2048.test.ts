import { describe, expect, it } from 'vitest';
import {
  applyGame2048Action,
  createInitialGame2048State,
  getNextGame2048BotAction,
  slide2048Board,
  type Game2048Action,
  type Game2048Board,
  type Game2048PlayerInput,
  type Game2048Rng,
  type Game2048State,
} from '../game2048/index.js';

function createSeededRng(seedStart: number): Game2048Rng {
  let seed = seedStart >>> 0;
  let nowMs = 1_700_000_000_000;
  return {
    nextFloat: () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    now: () => {
      nowMs += 100;
      return nowMs;
    },
  };
}

function makePlayers(count: number, isBot = false): Game2048PlayerInput[] {
  const list: Game2048PlayerInput[] = [
    { id: 'p1', name: 'An', avatarId: 'bear', color: '#E11D48', isBot },
    { id: 'p2', name: 'Bình', avatarId: 'bunny', color: '#2563EB', isBot },
    { id: 'p3', name: 'Chi', avatarId: 'cat', color: '#16A34A', isBot },
    { id: 'p4', name: 'Dũng', avatarId: 'fox', color: '#D97706', isBot },
  ];
  return list.slice(0, count);
}

describe('Competitive 2048 Duel (game2048) engine', () => {
  it('slides and merges tiles authentically without double-merging in a single move', () => {
    const board: Game2048Board = [
      [2, 2, 2, 2],
      [2, 2, 4, 0],
      [4, 0, 4, 8],
      [0, 0, 0, 0],
    ];

    const left = slide2048Board(board, 'left');
    expect(left.moved).toBe(true);
    expect(left.board).toEqual([
      [4, 4, 0, 0],
      [4, 4, 0, 0],
      [8, 8, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(left.gainedScore).toBe(4 + 4 + 4 + 8);

    const right = slide2048Board(board, 'right');
    expect(right.moved).toBe(true);
    expect(right.board[0]).toEqual([0, 0, 4, 4]);
    expect(right.board[1]).toEqual([0, 0, 4, 4]);
    expect(right.board[2]).toEqual([0, 0, 8, 8]);

    // Vertical slide check
    const vBoard: Game2048Board = [
      [2, 0, 0, 0],
      [2, 0, 0, 0],
      [4, 0, 0, 0],
      [4, 0, 0, 0],
    ];
    const up = slide2048Board(vBoard, 'up');
    expect(up.moved).toBe(true);
    expect(up.board.map((r) => r[0])).toEqual([4, 8, 0, 0]);
    expect(up.gainedScore).toBe(12);
  });

  it('starts all players with identical synchronized 4x4 boards and rejects no-op slides', () => {
    const rng = createSeededRng(707);
    const state = createInitialGame2048State(makePlayers(2), { targetMoves: 20 }, rng);
    expect(state.phase).toBe('playing');
    expect(state.boards.p1).toEqual(state.boards.p2);
    expect(state.movesLeft.p1).toBe(20);
    expect(state.movesLeft.p2).toBe(20);

    // Controlled board where sliding left does nothing
    const controlled: Game2048State = {
      ...state,
      boards: {
        ...state.boards,
        p1: [
          [2, 4, 0, 0],
          [8, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
      },
    };
    const noOp = applyGame2048Action(
      controlled,
      { type: 'slide', playerId: 'p1', direction: 'left' },
      rng
    );
    expect(noOp.ok).toBe(false);
    expect(noOp.state.movesLeft.p1).toBe(20);

    // Sliding right succeeds, spawns 1 tile, and decrements movesLeft
    const rightMove = applyGame2048Action(
      controlled,
      { type: 'slide', playerId: 'p1', direction: 'right' },
      rng
    );
    expect(rightMove.ok).toBe(true);
    expect(rightMove.state.movesLeft.p1).toBe(19);
    const nonZeroCount = rightMove.state.boards.p1.flat().filter((v) => v > 0).length;
    expect(nonZeroCount).toBe(4);
  });

  it('grants immediate victory when a player merges the target 2048 tile', () => {
    const rng = createSeededRng(808);
    const base = createInitialGame2048State(makePlayers(2), { targetMoves: 60, targetTile: 2048 }, rng);
    const ready: Game2048State = {
      ...base,
      boards: {
        ...base.boards,
        p2: [
          [1024, 1024, 0, 0],
          [2, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
      },
    };

    const res = applyGame2048Action(ready, { type: 'slide', playerId: 'p2', direction: 'left' }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('game_over');
    expect(res.state.winnerId).toBe('p2');
    expect(res.state.maxTiles.p2).toBe(2048);
    expect(res.state.scores.p2).toBe(2048);
  });

  it('rejects unknown players, invalid directions, and unknown action types safely', () => {
    const rng = createSeededRng(909);
    const state = createInitialGame2048State(makePlayers(2), undefined, rng);
    const snap = JSON.stringify(state);

    expect(
      applyGame2048Action(state, { type: 'slide', playerId: 'ghost', direction: 'up' }, rng).ok
    ).toBe(false);

    expect(
      applyGame2048Action(
        state,
        { type: 'slide', playerId: 'p1', direction: 'diagonal' } as unknown as Game2048Action,
        rng
      ).ok
    ).toBe(false);

    const unknownAction = applyGame2048Action(
      state,
      { type: 'UNKNOWN_OP', playerId: 'p1' } as unknown as Game2048Action,
      rng
    );
    expect(unknownAction.ok).toBe(false);
    expect(JSON.stringify(unknownAction.state)).toBe(snap);
  });

  it('completes full 2-player and 4-player heuristic Bot-vs-Bot duels cleanly under 300 steps', () => {
    for (const count of [2, 4]) {
      const rng = createSeededRng(1000 + count);
      let state = createInitialGame2048State(makePlayers(count, true), { targetMoves: 60 }, rng);
      let steps = 0;

      while (state.phase !== 'game_over' && steps < 280) {
        const action = getNextGame2048BotAction(state);
        expect(action).not.toBeNull();
        const res = applyGame2048Action(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(steps).toBeLessThanOrEqual(count * 60);
      // Heuristic bot should build meaningful scores and merged tiles
      const bestScore = Math.max(...state.players.map((p) => p.score));
      const bestTile = Math.max(...state.players.map((p) => p.maxTile));
      expect(bestScore).toBeGreaterThanOrEqual(200);
      expect(bestTile).toBeGreaterThanOrEqual(32);

      const nextR = applyGame2048Action(state, { type: 'next_round', playerId: 'p1' }, rng);
      expect(nextR.ok).toBe(true);
      expect(nextR.state.roundNumber).toBe(2);

      const reset = applyGame2048Action(nextR.state, { type: 'reset_game', playerId: 'p1' }, rng);
      expect(reset.ok).toBe(true);
      expect(reset.state.roundNumber).toBe(1);
    }
  });
});
