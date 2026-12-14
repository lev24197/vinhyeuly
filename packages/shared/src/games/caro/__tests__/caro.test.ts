import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CARO_SETTINGS,
  applyCaroAction,
  createInitialCaroState,
  getNextCaroBotAction,
  type CaroPlayerInput,
  type CaroState,
  type RngProvider,
} from '../index.js';

function createDeterministicRng(startMs = 1_700_000_000_000): RngProvider {
  let time = startMs;
  return {
    rollDie: () => 3,
    nextFloat: () => 0.5,
    now: () => {
      time += 1000;
      return time;
    },
  };
}

const P1: CaroPlayerInput = {
  id: 'p1',
  name: 'Bé Gấu',
  avatarId: 'bear',
  color: '#E11D48',
};

const P2: CaroPlayerInput = {
  id: 'p2',
  name: 'Thỏ Trắng',
  avatarId: 'bunny',
  color: '#2563EB',
};

const BOT1: CaroPlayerInput = {
  id: 'bot1',
  name: 'Mèo AI',
  avatarId: 'cat',
  color: '#E11D48',
  isBot: true,
};

const BOT2: CaroPlayerInput = {
  id: 'bot2',
  name: 'Cáo AI',
  avatarId: 'fox',
  color: '#2563EB',
  isBot: true,
};

function playMoves(
  initial: CaroState,
  moves: Array<[string, number, number]>,
  rng: RngProvider = createDeterministicRng()
): CaroState {
  let state = initial;
  for (const [playerId, row, col] of moves) {
    const res = applyCaroAction(state, { type: 'PLACE_MARK', playerId, row, col }, rng);
    expect(res.ok, `Move (${playerId} @ ${row},${col}) failed: ${res.error}`).toBe(true);
    state = res.state;
  }
  return state;
}

describe('Caro engine — initialization & validation', () => {
  it('initializes a 15x15 empty board with default settings', () => {
    const state = createInitialCaroState([P1, P2], undefined, createDeterministicRng());
    expect(state.phase).toBe('playing');
    expect(state.settings).toEqual(DEFAULT_CARO_SETTINGS);
    expect(state.board).toHaveLength(225);
    expect(state.board.every((cell) => cell === 0)).toBe(true);
    expect(state.players[0].mark).toBe(1);
    expect(state.players[1].mark).toBe(2);
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
    expect(state.winningLine).toBeNull();
    expect(state.lastMove).toBeNull();
  });

  it('rejects out-of-bounds, wrong turn, and occupied cells without mutating state', () => {
    const rng = createDeterministicRng();
    const s0 = createInitialCaroState([P1, P2], undefined, rng);

    const wrongTurn = applyCaroAction(s0, { type: 'PLACE_MARK', playerId: 'p2', row: 7, col: 7 }, rng);
    expect(wrongTurn.ok).toBe(false);
    expect(wrongTurn.state).toBe(s0);

    const oob = applyCaroAction(s0, { type: 'PLACE_MARK', playerId: 'p1', row: -1, col: 15 }, rng);
    expect(oob.ok).toBe(false);

    const s1 = applyCaroAction(s0, { type: 'PLACE_MARK', playerId: 'p1', row: 7, col: 7 }, rng);
    expect(s1.ok).toBe(true);
    expect(s0.board[7 * 15 + 7]).toBe(0); // immutability check

    const occupied = applyCaroAction(s1.state, { type: 'PLACE_MARK', playerId: 'p2', row: 7, col: 7 }, rng);
    expect(occupied.ok).toBe(false);
  });
});

describe('Caro engine — 5-in-a-row win detection (all 4 directions)', () => {
  it('detects horizontal 5-in-a-row win and records winningLine & scores', () => {
    const s0 = createInitialCaroState([P1, P2], undefined, createDeterministicRng());
    const finalState = playMoves(s0, [
      ['p1', 7, 3], ['p2', 0, 0],
      ['p1', 7, 4], ['p2', 0, 1],
      ['p1', 7, 5], ['p2', 0, 2],
      ['p1', 7, 6], ['p2', 0, 3],
      ['p1', 7, 7],
    ]);

    expect(finalState.phase).toBe('game_over');
    expect(finalState.winnerId).toBe('p1');
    expect(finalState.scores.p1).toBe(1);
    expect(finalState.scores.p2).toBe(0);
    expect(finalState.winningLine).toEqual([
      [7, 3], [7, 4], [7, 5], [7, 6], [7, 7],
    ]);
  });

  it('detects vertical 5-in-a-row win', () => {
    const s0 = createInitialCaroState([P1, P2], undefined, createDeterministicRng());
    const finalState = playMoves(s0, [
      ['p1', 0, 0], ['p2', 2, 10],
      ['p1', 0, 1], ['p2', 3, 10],
      ['p1', 0, 2], ['p2', 4, 10],
      ['p1', 0, 3], ['p2', 5, 10],
      ['p1', 1, 0], ['p2', 6, 10],
    ]);

    expect(finalState.phase).toBe('game_over');
    expect(finalState.winnerId).toBe('p2');
    expect(finalState.winningLine).toEqual([
      [2, 10], [3, 10], [4, 10], [5, 10], [6, 10],
    ]);
  });

  it('detects main diagonal (top-left to bottom-right) 5-in-a-row win', () => {
    const s0 = createInitialCaroState([P1, P2], undefined, createDeterministicRng());
    const finalState = playMoves(s0, [
      ['p1', 3, 3], ['p2', 0, 14],
      ['p1', 4, 4], ['p2', 0, 13],
      ['p1', 5, 5], ['p2', 0, 12],
      ['p1', 6, 6], ['p2', 0, 11],
      ['p1', 7, 7],
    ]);

    expect(finalState.phase).toBe('game_over');
    expect(finalState.winnerId).toBe('p1');
    expect(finalState.winningLine).toEqual([
      [3, 3], [4, 4], [5, 5], [6, 6], [7, 7],
    ]);
  });

  it('detects anti-diagonal (top-right to bottom-left) 5-in-a-row win', () => {
    const s0 = createInitialCaroState([P1, P2], undefined, createDeterministicRng());
    const finalState = playMoves(s0, [
      ['p1', 4, 10], ['p2', 0, 0],
      ['p1', 5, 9],  ['p2', 0, 1],
      ['p1', 6, 8],  ['p2', 0, 2],
      ['p1', 7, 7],  ['p2', 0, 3],
      ['p1', 8, 6],
    ]);

    expect(finalState.phase).toBe('game_over');
    expect(finalState.winnerId).toBe('p1');
    expect(finalState.winningLine).toEqual([
      [4, 10], [5, 9], [6, 8], [7, 7], [8, 6],
    ]);
  });
});

describe('Caro engine — blockTwoEnds rule & draw detection', () => {
  it('ignores exact 5-in-a-row blocked on both ends by opponent when blockTwoEnds is true', () => {
    const s0 = createInitialCaroState(
      [P1, P2],
      { blockTwoEnds: true },
      createDeterministicRng()
    );

    // P2 blocks (7,2) and (7,8); P1 fills (7,3..7) -> exact 5 blocked on both ends!
    const afterBlockedFive = playMoves(s0, [
      ['p1', 7, 3], ['p2', 7, 2],
      ['p1', 7, 4], ['p2', 7, 8],
      ['p1', 7, 5], ['p2', 0, 0],
      ['p1', 7, 6], ['p2', 0, 1],
      ['p1', 7, 7],
    ]);

    expect(afterBlockedFive.phase).toBe('playing');
    expect(afterBlockedFive.winnerId).toBeNull();
    expect(afterBlockedFive.winningLine).toBeNull();

    // Verify the exact same sequence DOES win when blockTwoEnds is false
    const sClassic = createInitialCaroState(
      [P1, P2],
      { blockTwoEnds: false },
      createDeterministicRng()
    );
    const classicWin = playMoves(sClassic, [
      ['p1', 7, 3], ['p2', 7, 2],
      ['p1', 7, 4], ['p2', 7, 8],
      ['p1', 7, 5], ['p2', 0, 0],
      ['p1', 7, 6], ['p2', 0, 1],
      ['p1', 7, 7],
    ]);
    expect(classicWin.phase).toBe('game_over');
    expect(classicWin.winnerId).toBe('p1');
  });

  it('still awards a win under blockTwoEnds if only one end is blocked or if 6 in a row', () => {
    const s0 = createInitialCaroState(
      [P1, P2],
      { blockTwoEnds: true },
      createDeterministicRng()
    );

    // Only left end (7,2) blocked; right end (7,8) is empty
    const oneEndBlocked = playMoves(s0, [
      ['p1', 7, 3], ['p2', 7, 2],
      ['p1', 7, 4], ['p2', 0, 0],
      ['p1', 7, 5], ['p2', 0, 1],
      ['p1', 7, 6], ['p2', 0, 2],
      ['p1', 7, 7],
    ]);
    expect(oneEndBlocked.phase).toBe('game_over');
    expect(oneEndBlocked.winnerId).toBe('p1');

    // 6-in-a-row blocked on both ends by opponent (cols 2..7 blocked at 1 and 8) STILL wins!
    const s6 = createInitialCaroState(
      [P1, P2],
      { blockTwoEnds: true },
      createDeterministicRng()
    );
    const sixInARow = playMoves(s6, [
      ['p1', 7, 2], ['p2', 7, 1],
      ['p1', 7, 3], ['p2', 7, 8],
      ['p1', 7, 4], ['p2', 0, 0],
      ['p1', 7, 6], ['p2', 0, 1],
      ['p1', 7, 7], ['p2', 0, 2],
      ['p1', 7, 5], // bridges (7,2..4) and (7,6..7) into 6-in-a-row!
    ]);
    expect(sixInARow.phase).toBe('game_over');
    expect(sixInARow.winnerId).toBe('p1');
    expect(sixInARow.winningLine).toHaveLength(6);
  });

  it('detects a draw when the entire board is filled without any 5-in-a-row', () => {
    // 5x5 draw grid verified to have ZERO 5-in-a-row across all rows, cols, and both diagonals
    // Count of 1s = 13, count of 2s = 12 (exact alternating turns starting with P1)
    const targetGrid = [
      [1, 1, 2, 1, 2],
      [2, 2, 1, 2, 1],
      [1, 2, 1, 1, 2],
      [2, 1, 2, 2, 1],
      [1, 1, 2, 1, 2],
    ];
    const p1Cells: Array<[number, number]> = [];
    const p2Cells: Array<[number, number]> = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (targetGrid[r][c] === 1) p1Cells.push([r, c]);
        else p2Cells.push([r, c]);
      }
    }
    expect(p1Cells.length).toBe(13);
    expect(p2Cells.length).toBe(12);

    const moves: Array<[string, number, number]> = [];
    for (let i = 0; i < 12; i++) {
      moves.push(['p1', p1Cells[i][0], p1Cells[i][1]]);
      moves.push(['p2', p2Cells[i][0], p2Cells[i][1]]);
    }
    moves.push(['p1', p1Cells[12][0], p1Cells[12][1]]);

    const s0 = createInitialCaroState([P1, P2], { boardSize: 5 }, createDeterministicRng());
    const finalState = playMoves(s0, moves);

    expect(finalState.phase).toBe('game_over');
    expect(finalState.isDraw).toBe(true);
    expect(finalState.winnerId).toBeNull();
    expect(finalState.draws).toBe(1);
    expect(finalState.moveHistory).toHaveLength(25);
  });
});

describe('Caro engine — Couple Undo, Surrender & Rematch', () => {
  it('supports REQUEST_UNDO -> ACCEPT_UNDO (popping 1 or 2 moves back to requester turn) and REJECT_UNDO', () => {
    const rng = createDeterministicRng();
    let state = createInitialCaroState([P1, P2], undefined, rng);

    // Cannot undo before moving
    expect(applyCaroAction(state, { type: 'REQUEST_UNDO', playerId: 'p1' }, rng).ok).toBe(false);

    // P1 moves at (7,7), now it is P2's turn
    state = playMoves(state, [['p1', 7, 7]], rng);
    expect(state.currentPlayerIndex).toBe(1);

    // P1 requests undo -> P2 rejects
    let res = applyCaroAction(state, { type: 'REQUEST_UNDO', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.pendingUndo).toEqual({ requesterId: 'p1', targetId: 'p2' });
    state = res.state;

    // Requester cannot self-accept
    expect(applyCaroAction(state, { type: 'ACCEPT_UNDO', playerId: 'p1' }, rng).ok).toBe(false);
    // Cannot place mark while undo is pending
    expect(
      applyCaroAction(state, { type: 'PLACE_MARK', playerId: 'p2', row: 7, col: 8 }, rng).ok
    ).toBe(false);

    // P2 rejects -> board intact, still P2's turn
    res = applyCaroAction(state, { type: 'REJECT_UNDO', playerId: 'p2' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.pendingUndo).toBeNull();
    expect(state.moveHistory).toHaveLength(1);
    expect(state.currentPlayerIndex).toBe(1);

    // P2 replies at (7,8) -> now it is P1's turn again; P1 asks to undo (should pop BOTH (7,8) and (7,7)!)
    state = playMoves(state, [['p2', 7, 8]], rng);
    expect(state.moveHistory).toHaveLength(2);
    expect(state.currentPlayerIndex).toBe(0);

    state = applyCaroAction(state, { type: 'REQUEST_UNDO', playerId: 'p1' }, rng).state;
    res = applyCaroAction(state, { type: 'ACCEPT_UNDO', playerId: 'p2' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;

    expect(state.pendingUndo).toBeNull();
    expect(state.moveHistory).toHaveLength(0);
    expect(state.board[7 * 15 + 7]).toBe(0);
    expect(state.board[7 * 15 + 8]).toBe(0);
    expect(state.lastMove).toBeNull();
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.players[0].undosUsed).toBe(1);

    // Play 3 moves then P2 requests undo -> only P2's last move (1 move) should pop!
    state = playMoves(
      state,
      [
        ['p1', 7, 7],
        ['p2', 7, 8],
        ['p1', 8, 7],
      ],
      rng
    );
    // P2 requests undo on P2's turn -> pops (8,7) and (7,8) back to P2's previous turn
    state = applyCaroAction(state, { type: 'REQUEST_UNDO', playerId: 'p2' }, rng).state;
    state = applyCaroAction(state, { type: 'ACCEPT_UNDO', playerId: 'p1' }, rng).state;
    expect(state.moveHistory).toHaveLength(1);
    expect(state.lastMove).toEqual({ row: 7, col: 7, playerId: 'p1' });
    expect(state.currentPlayerIndex).toBe(1);
  });

  it('handles Bot auto-accepting up to 3 undos per match and rejecting the 4th', () => {
    const rng = createDeterministicRng();
    let state = createInitialCaroState([P1, BOT2], undefined, rng);

    for (let attempt = 1; attempt <= 4; attempt++) {
      state = applyCaroAction(
        state,
        { type: 'PLACE_MARK', playerId: 'p1', row: 7, col: 7 },
        rng
      ).state;
      state = applyCaroAction(state, { type: 'REQUEST_UNDO', playerId: 'p1' }, rng).state;

      const botAction = getNextCaroBotAction(state);
      if (attempt <= 3) {
        expect(botAction).toEqual({ type: 'ACCEPT_UNDO', playerId: 'bot2' });
        state = applyCaroAction(state, botAction!, rng).state;
        expect(state.botUndoAcceptedCount).toBe(attempt);
        expect(state.moveHistory).toHaveLength(0);
      } else {
        expect(botAction).toEqual({ type: 'REJECT_UNDO', playerId: 'bot2' });
        state = applyCaroAction(state, botAction!, rng).state;
        expect(state.moveHistory).toHaveLength(1);
        expect(state.pendingUndo).toBeNull();
      }
    }
  });

  it('handles SURRENDER and REMATCH keeping scoreboard and alternating first player', () => {
    const rng = createDeterministicRng();
    let state = createInitialCaroState([P1, P2], undefined, rng);
    state = playMoves(state, [['p1', 7, 7]], rng);

    // P1 surrenders -> P2 wins
    const surr = applyCaroAction(state, { type: 'SURRENDER', playerId: 'p1' }, rng);
    expect(surr.ok).toBe(true);
    state = surr.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p2');
    expect(state.scores).toEqual({ p1: 0, p2: 1 });

    // Rematch -> round 2, P2 goes first, board empty, score preserved
    const rematch1 = applyCaroAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch1.ok).toBe(true);
    state = rematch1.state;
    expect(state.phase).toBe('playing');
    expect(state.round).toBe(2);
    expect(state.startingPlayerIndex).toBe(1);
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.board.every((c) => c === 0)).toBe(true);
    expect(state.moveHistory).toHaveLength(0);
    expect(state.scores).toEqual({ p1: 0, p2: 1 });

    // Second rematch -> alternates back to P1 going first
    const rematch2 = applyCaroAction(state, { type: 'REMATCH', playerId: 'p2' }, rng);
    expect(rematch2.ok).toBe(true);
    expect(rematch2.state.round).toBe(3);
    expect(rematch2.state.startingPlayerIndex).toBe(0);
    expect(rematch2.state.currentPlayerIndex).toBe(0);
    expect(rematch2.state.scores).toEqual({ p1: 0, p2: 1 });
  });
});

describe('Caro Bot AI — tactical accuracy & stress test', () => {
  it('takes the center cell on an empty 15x15 board', () => {
    const state = createInitialCaroState([BOT1, P2], undefined, createDeterministicRng());
    const action = getNextCaroBotAction(state);
    expect(action).toEqual({ type: 'PLACE_MARK', playerId: 'bot1', row: 7, col: 7 });
  });

  it('blocks opponent immediate 4-in-a-row threat', () => {
    const rng = createDeterministicRng();
    let state = createInitialCaroState([P1, BOT2], undefined, rng);
    // P1 creates 4 in a row at (7,3..6), BOT2 places away at (0,0..2)
    state = playMoves(
      state,
      [
        ['p1', 7, 3], ['bot2', 0, 0],
        ['p1', 7, 4], ['bot2', 0, 1],
        ['p1', 7, 5], ['bot2', 0, 2],
        ['p1', 7, 6],
      ],
      rng
    );

    const botAction = getNextCaroBotAction(state);
    expect(botAction?.type).toBe('PLACE_MARK');
    if (botAction?.type === 'PLACE_MARK') {
      expect(botAction.row).toBe(7);
      expect([2, 7]).toContain(botAction.col);
    }
  });

  it('takes its own winning 5-in-a-row immediately even when opponent also has 4', () => {
    const rng = createDeterministicRng();
    let state = createInitialCaroState([P1, BOT2], undefined, rng);
    // Both P1 (row 7) and BOT2 (row 10) have 4-in-a-row, and it is BOT2's turn!
    state = playMoves(
      state,
      [
        ['p1', 7, 3], ['bot2', 10, 4],
        ['p1', 7, 4], ['bot2', 10, 5],
        ['p1', 7, 5], ['bot2', 10, 6],
        ['p1', 7, 6], ['bot2', 10, 7],
        ['p1', 2, 2],
      ],
      rng
    );

    const botAction = getNextCaroBotAction(state);
    expect(botAction?.type).toBe('PLACE_MARK');
    if (botAction?.type === 'PLACE_MARK') {
      const res = applyCaroAction(state, botAction, rng);
      expect(res.ok).toBe(true);
      expect(res.state.phase).toBe('game_over');
      expect(res.state.winnerId).toBe('bot2');
    }
  });

  it('completes a 20-game Bot-vs-Bot stress simulation with 0 crashes and fast move times', () => {
    const rng = createDeterministicRng();
    let state = createInitialCaroState([BOT1, BOT2], undefined, rng);

    let totalMoves = 0;
    const startTime = performance.now();

    for (let game = 0; game < 20; game++) {
      if (game > 0) {
        const rematchRes = applyCaroAction(state, { type: 'REMATCH', playerId: 'bot1' }, rng);
        expect(rematchRes.ok).toBe(true);
        state = rematchRes.state;
      }

      // Seed slightly different opening cells so all 20 games explore varied board positions
      const openingRow = 5 + (game % 5);
      const openingCol = 5 + (Math.floor(game / 5) % 5);
      const firstPlayerId = state.players[state.currentPlayerIndex].id;
      const openRes = applyCaroAction(
        state,
        { type: 'PLACE_MARK', playerId: firstPlayerId, row: openingRow, col: openingCol },
        rng
      );
      expect(openRes.ok).toBe(true);
      state = openRes.state;
      totalMoves++;

      let safetySteps = 0;
      while (state.phase === 'playing' && safetySteps < 230) {
        const action = getNextCaroBotAction(state);
        expect(action).not.toBeNull();
        const res = applyCaroAction(state, action!, rng);
        expect(res.ok, `Game ${game + 1} step ${safetySteps} failed: ${res.error}`).toBe(true);
        state = res.state;
        totalMoves++;
        safetySteps++;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId !== null || state.isDraw).toBe(true);
    }

    const elapsedMs = performance.now() - startTime;
    const avgMsPerMove = elapsedMs / Math.max(1, totalMoves);

    expect(state.round).toBe(20);
    expect((state.scores.bot1 ?? 0) + (state.scores.bot2 ?? 0) + state.draws).toBe(20);
    expect(avgMsPerMove).toBeLessThan(5);
  });
});
