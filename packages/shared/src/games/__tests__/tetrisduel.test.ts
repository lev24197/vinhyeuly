import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TETRIS_DUEL_SETTINGS,
  TETRIS_COLS,
  TETRIS_ROWS,
  TETROMINO_SHAPES,
  TETROMINO_TYPES,
  addHeartGarbageRows,
  applyTetrisDuelAction,
  canPlacePiece,
  chooseBestTetrisPlacement,
  clearCompletedRows,
  computeGarbageToSend,
  computeGhostRow,
  createEmptyTetrisBoard,
  createInitialTetrisDuelState,
  generateSevenBag,
  getNextTetrisDuelBotAction,
  lockPieceOntoBoard,
  rotateMatrix,
} from '../tetrisduel/index.js';

const PLAYERS_HUMAN_VS_BOT = [
  { id: 'p1', name: 'Anh Yêu', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

const PLAYERS_BOT_VS_BOT = [
  { id: 'b1', name: 'Bot Đỏ', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'b2', name: 'Bot Xanh', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

describe('Tetris Duel 60fps engine, 7-bag, garbage & Bot AI', () => {
  it('generates valid 7-bags containing all 7 tetrominoes exactly once and rotates cleanly', () => {
    const bag = generateSevenBag();
    expect(bag).toHaveLength(7);
    expect(new Set(bag).size).toBe(7);
    for (const t of TETROMINO_TYPES) {
      expect(bag).toContain(t);
    }

    // 4 clockwise rotations return identical shape
    const tShape = TETROMINO_SHAPES.T;
    const rot1 = rotateMatrix(tShape, 1);
    const rot4 = rotateMatrix(tShape, 4);
    expect(rot1).not.toEqual(tShape);
    expect(rot4).toEqual(tShape);
  });

  it('places pieces, clears completed rows, and computes/inserts Heart Garbage rows accurately', () => {
    const board = createEmptyTetrisBoard();
    expect(board).toHaveLength(TETRIS_ROWS);
    expect(board[0]).toHaveLength(TETRIS_COLS);

    // Fill bottom 2 rows completely except a 2x2 slot for O piece at cols 4..5
    for (let r = TETRIS_ROWS - 2; r < TETRIS_ROWS; r++) {
      for (let c = 0; c < TETRIS_COLS; c++) {
        board[r][c] = c === 4 || c === 5 ? 0 : 1;
      }
    }

    const oShape = TETROMINO_SHAPES.O;
    expect(canPlacePiece(board, oShape, 0, 4)).toBe(true);
    const ghostRow = computeGhostRow(board, oShape, 0, 4);
    expect(ghostRow).toBe(TETRIS_ROWS - 2);

    const locked = lockPieceOntoBoard(board, oShape, ghostRow, 4, 2);
    const { board: cleared, clearedCount } = clearCompletedRows(locked);
    expect(clearedCount).toBe(2);
    expect(cleared[TETRIS_ROWS - 1].every((c) => c === 0)).toBe(true);

    // Garbage attack formula: 2->1, 3->2, 4->4 + combo bonuses
    expect(computeGarbageToSend(1, 1)).toBe(0);
    expect(computeGarbageToSend(2, 1)).toBe(1);
    expect(computeGarbageToSend(3, 1)).toBe(2);
    expect(computeGarbageToSend(4, 1)).toBe(4);
    expect(computeGarbageToSend(4, 4)).toBe(6);

    // Insert 3 heart garbage rows with gap at col 7
    const gRes = addHeartGarbageRows(cleared, 3, 7);
    expect(gRes.toppedOut).toBe(false);
    expect(gRes.board[TETRIS_ROWS - 1][7]).toBe(0);
    expect(gRes.board[TETRIS_ROWS - 1][0]).toBe(8);
    expect(gRes.board[TETRIS_ROWS - 3][9]).toBe(8);
  });

  it('handles REPORT_LINES garbage counter-cancel, BO3 top-out win, NEXT_ROUND, and REMATCH', () => {
    let state = createInitialTetrisDuelState(PLAYERS_HUMAN_VS_BOT);
    expect(state.phase).toBe('playing');
    expect(state.settings.targetWins).toBe(DEFAULT_TETRIS_DUEL_SETTINGS.targetWins);

    // P1 clears Tetris (4 lines) -> sends 4 heart garbage rows to P2
    const r1 = applyTetrisDuelAction(state, {
      type: 'REPORT_LINES',
      playerId: 'p1',
      linesCleared: 4,
    });
    expect(r1.ok).toBe(true);
    expect(r1.state.players[0].lines).toBe(4);
    expect(r1.state.players[1].pendingGarbage).toBe(4);
    expect(r1.state.players[1].totalGarbageReceived).toBe(4);

    // P2 counters with Triple (3 lines -> 2 garbage) -> cancels 2 of its own 4 pending garbage!
    const r2 = applyTetrisDuelAction(r1.state, {
      type: 'REPORT_LINES',
      playerId: 'p2',
      linesCleared: 3,
    });
    expect(r2.ok).toBe(true);
    expect(r2.state.players[1].pendingGarbage).toBe(2);
    expect(r2.state.players[0].pendingGarbage).toBe(0);

    // P2 tops out -> P1 wins Round 1 (1-0) -> round_over
    const top1 = applyTetrisDuelAction(r2.state, {
      type: 'PLAYER_TOPPED_OUT',
      playerId: 'p2',
    });
    expect(top1.ok).toBe(true);
    expect(top1.state.phase).toBe('round_over');
    expect(top1.state.players[0].wins).toBe(1);
    expect(top1.state.scores.p1).toBe(1);

    // Bot helper resumes round_over via NEXT_ROUND
    const nextAction = getNextTetrisDuelBotAction(top1.state);
    expect(nextAction).toEqual({ type: 'NEXT_ROUND', playerId: 'p2' });
    state = applyTetrisDuelAction(top1.state, nextAction!).state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(2);
    expect(state.players[1].pendingGarbage).toBe(0);

    // P2 tops out again -> P1 reaches targetWins (2) -> game_over!
    const winRes = applyTetrisDuelAction(state, {
      type: 'PLAYER_TOPPED_OUT',
      playerId: 'p2',
    });
    expect(winRes.ok).toBe(true);
    expect(winRes.state.phase).toBe('game_over');
    expect(winRes.state.winnerId).toBe('p1');

    // Rematch resets everything cleanly
    const rematch = applyTetrisDuelAction(winRes.state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.players[0].wins).toBe(0);
    expect(rematch.state.scores.p1).toBe(0);
    expect(rematch.state.winnerId).toBeNull();
  });

  it('heuristic Bot AI selects a line-clearing I-piece placement into an open well', () => {
    const board = createEmptyTetrisBoard();
    // Create a 4-row-high Tetris well at col 9!
    for (let r = TETRIS_ROWS - 4; r < TETRIS_ROWS; r++) {
      for (let c = 0; c < TETRIS_COLS - 1; c++) {
        board[r][c] = 1;
      }
    }

    const placement = chooseBestTetrisPlacement(board, 'I');
    expect(placement).not.toBeNull();

    const shape = rotateMatrix(TETROMINO_SHAPES.I, placement!.rotation);
    const placed = lockPieceOntoBoard(board, shape, placement!.row, placement!.col, 1);
    const { clearedCount } = clearCompletedRows(placed);
    expect(clearedCount).toBe(4);
  });

  it('completes a full Bot-vs-Bot simulation to game_over with 0 stalls', () => {
    let state = createInitialTetrisDuelState(PLAYERS_BOT_VS_BOT, { targetWins: 2 });
    let steps = 0;
    while (state.phase !== 'game_over' && steps < 60) {
      const action = getNextTetrisDuelBotAction(state);
      expect(action).not.toBeNull();
      const res = applyTetrisDuelAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
  });
});
