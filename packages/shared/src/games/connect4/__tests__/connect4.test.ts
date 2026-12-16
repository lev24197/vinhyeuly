import { describe, expect, it } from 'vitest';
import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  DEFAULT_CONNECT4_SETTINGS,
  applyConnect4Action,
  createInitialConnect4State,
  getConnect4Cell,
  getNextConnect4BotAction,
  type Connect4Cell,
  type Connect4PlayerInput,
  type Connect4RngProvider,
  type Connect4State,
} from '../index.js';

function createSeededRng(seed = 707, startTime = 1700000000000): Connect4RngProvider {
  let s = seed >>> 0;
  let tick = startTime;
  return {
    nextFloat: () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    now: () => {
      tick += 100;
      return tick;
    },
  };
}

const twoHumans: Connect4PlayerInput[] = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#F59E0B', isBot: false },
];

const twoBots: Connect4PlayerInput[] = [
  { id: 'bot1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#F59E0B', isBot: true },
];

function dropSequence(state: Connect4State, cols: number[], rng: Connect4RngProvider): Connect4State {
  let cur = state;
  for (const col of cols) {
    const pid = cur.players[cur.currentPlayerIndex].id;
    const res = applyConnect4Action(cur, { type: 'DROP_DISC', playerId: pid, col }, rng);
    expect(res.ok, `Expected col ${col} drop by ${pid} to succeed: ${res.error}`).toBe(true);
    cur = res.state;
  }
  return cur;
}

describe('Thả Xu 4 Hàng (Connect 4) — Gravity, Full Column, 4-Axis Wins & Draw', () => {
  it('stacks discs via gravity and rejects drops into a full column', () => {
    const rng = createSeededRng(1);
    let state = createInitialConnect4State(twoHumans, DEFAULT_CONNECT4_SETTINGS, rng);
    expect(state.cols).toBe(CONNECT4_COLS);
    expect(state.rows).toBe(CONNECT4_ROWS);

    // Alternate dropping 6 discs into column 0 (no 4-in-a-row since marks alternate 1,2,1,2,1,2)
    state = dropSequence(state, [0, 0, 0, 0, 0, 0], rng);
    expect(getConnect4Cell(state.board, 5, 0)).toBe(1);
    expect(getConnect4Cell(state.board, 4, 0)).toBe(2);
    expect(getConnect4Cell(state.board, 0, 0)).toBe(2);

    // 7th disc into full column 0 must be rejected!
    const fullRes = applyConnect4Action(state, { type: 'DROP_DISC', playerId: 'vinh', col: 0 }, rng);
    expect(fullRes.ok).toBe(false);
    expect(fullRes.error).toContain('đầy');
  });

  it('detects horizontal, vertical, diagonal, and anti-diagonal 4-in-a-row wins', () => {
    const rng = createSeededRng(2);

    // 1. Horizontal win on bottom row (vinh: 0,1,2,3; ly: 0,1,2)
    let s = createInitialConnect4State(twoHumans, undefined, rng);
    s = dropSequence(s, [0, 0, 1, 1, 2, 2, 3], rng);
    expect(s.phase).toBe('game_over');
    expect(s.winnerId).toBe('vinh');
    expect(s.winningCells).toHaveLength(4);
    expect(s.scores.vinh).toBe(1);

    // 2. Vertical win in column 3 (vinh: 3x4; ly: 4x3)
    let v = createInitialConnect4State(twoHumans, undefined, rng);
    v = dropSequence(v, [3, 4, 3, 4, 3, 4, 3], rng);
    expect(v.phase).toBe('game_over');
    expect(v.winnerId).toBe('vinh');
    expect(v.winningCells).toHaveLength(4);

    // 3. Diagonal up-right win (vinh at (5,0),(4,1),(3,2),(2,3))
    let d1 = createInitialConnect4State(twoHumans, undefined, rng);
    d1 = dropSequence(d1, [0, 1, 1, 2, 3, 2, 2, 3, 4, 3, 3], rng);
    expect(d1.phase).toBe('game_over');
    expect(d1.winnerId).toBe('vinh');
    expect(d1.winningCells).toHaveLength(4);

    // 4. Diagonal down-right win (vinh at (2,0),(3,1),(4,2),(5,3))
    let d2 = createInitialConnect4State(twoHumans, undefined, rng);
    d2 = dropSequence(d2, [3, 2, 2, 1, 0, 1, 1, 0, 6, 0, 0], rng);
    expect(d2.phase).toBe('game_over');
    expect(d2.winnerId).toBe('vinh');
    expect(d2.winningCells).toHaveLength(4);
  });

  it('detects draw when board fills without 4-in-a-row and alternates starter on REMATCH', () => {
    const rng = createSeededRng(3);
    const base = createInitialConnect4State(twoHumans, undefined, rng);

    // Construct a verified no-win 41-disc board with only (0,6) empty
    // Pattern per 3-col block repeated so max run is 2 horizontally, 3 vertically, <4 diagonally:
    const grid: Connect4Cell[][] = [
      [1, 2, 1, 2, 1, 2, 0],
      [1, 2, 1, 2, 1, 2, 1],
      [2, 1, 2, 1, 2, 1, 2],
      [2, 1, 2, 1, 2, 1, 2],
      [1, 2, 1, 2, 1, 2, 1],
      [1, 2, 1, 2, 1, 2, 1],
    ];
    const almostFull: Connect4State = {
      ...base,
      board: grid.flat(),
      moveCount: 41,
      currentPlayerIndex: 1, // ly (mark 2) drops at (0,6) -> no 4-in-a-row -> draw!
    };

    const drawRes = applyConnect4Action(almostFull, { type: 'DROP_DISC', playerId: 'ly', col: 6 }, rng);
    expect(drawRes.ok).toBe(true);
    expect(drawRes.state.phase).toBe('game_over');
    expect(drawRes.state.isDraw).toBe(true);
    expect(drawRes.state.winnerId).toBeNull();

    // Rematch resets board, keeps scores, and alternates starting player!
    const rematch = applyConnect4Action(drawRes.state, { type: 'REMATCH', playerId: 'vinh' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.round).toBe(2);
    expect(rematch.state.startingPlayerIndex).toBe(1);
    expect(rematch.state.currentPlayerIndex).toBe(1);
    expect(rematch.state.moveCount).toBe(0);
  });
});

describe('Thả Xu 4 Hàng — Alpha-Beta Bot AI Tactics & 20-Game Simulation', () => {
  it('takes immediate winning drop and blocks vertical/horizontal/diagonal 3-in-a-row threats', () => {
    const rng = createSeededRng(10);
    const base = createInitialConnect4State(twoBots, undefined, rng);

    // 1. Bot takes immediate win in col 3 (bot1 mark 1 has (5,0),(5,1),(5,2))
    const winBoard = new Array<Connect4Cell>(42).fill(0);
    winBoard[5 * 7 + 0] = 1;
    winBoard[5 * 7 + 1] = 1;
    winBoard[5 * 7 + 2] = 1;
    winBoard[4 * 7 + 0] = 2;
    winBoard[4 * 7 + 1] = 2;
    const winAction = getNextConnect4BotAction({
      ...base,
      board: winBoard,
      moveCount: 5,
      currentPlayerIndex: 0,
    });
    expect(winAction).toEqual({ type: 'DROP_DISC', playerId: 'bot1', col: 3 });

    // 2. Bot blocks opponent vertical 3-in-a-row in col 2
    const vertBoard = new Array<Connect4Cell>(42).fill(0);
    vertBoard[5 * 7 + 2] = 1;
    vertBoard[4 * 7 + 2] = 1;
    vertBoard[3 * 7 + 2] = 1;
    vertBoard[5 * 7 + 0] = 2;
    vertBoard[5 * 7 + 6] = 2;
    const blockVert = getNextConnect4BotAction({
      ...base,
      board: vertBoard,
      moveCount: 5,
      currentPlayerIndex: 1,
    });
    expect(blockVert).toEqual({ type: 'DROP_DISC', playerId: 'bot2', col: 2 });

    // 3. Bot blocks opponent horizontal 3-in-a-row at col 4
    const horizBoard = new Array<Connect4Cell>(42).fill(0);
    horizBoard[5 * 7 + 1] = 1;
    horizBoard[5 * 7 + 2] = 1;
    horizBoard[5 * 7 + 3] = 1;
    horizBoard[5 * 7 + 0] = 2;
    horizBoard[4 * 7 + 0] = 2;
    const blockHoriz = getNextConnect4BotAction({
      ...base,
      board: horizBoard,
      moveCount: 5,
      currentPlayerIndex: 1,
    });
    expect(blockHoriz).toEqual({ type: 'DROP_DISC', playerId: 'bot2', col: 4 });

    // 4. Bot blocks opponent diagonal 3-in-a-row at col 3 ((5,0),(4,1),(3,2) + support in col 3!)
    const diagBoard = new Array<Connect4Cell>(42).fill(0);
    diagBoard[5 * 7 + 0] = 1;
    diagBoard[5 * 7 + 1] = 2;
    diagBoard[4 * 7 + 1] = 1;
    diagBoard[5 * 7 + 2] = 2;
    diagBoard[4 * 7 + 2] = 2;
    diagBoard[3 * 7 + 2] = 1;
    diagBoard[5 * 7 + 3] = 1;
    diagBoard[4 * 7 + 3] = 2;
    diagBoard[3 * 7 + 3] = 2;
    // Now dropping into col 3 lands on row 2 -> completes (5,0)-(4,1)-(3,2)-(2,3)!
    const blockDiag = getNextConnect4BotAction({
      ...base,
      board: diagBoard,
      moveCount: 9,
      currentPlayerIndex: 1,
    });
    expect(blockDiag).toEqual({ type: 'DROP_DISC', playerId: 'bot2', col: 3 });
  });

  it('completes 20 full Bot-vs-Bot Connect 4 games cleanly and quickly with 0 stalls', () => {
    const start = Date.now();
    let state = createInitialConnect4State(twoBots, DEFAULT_CONNECT4_SETTINGS, createSeededRng(100));

    for (let game = 1; game <= 20; game++) {
      const rng = createSeededRng(game * 997 + 17);
      let steps = 0;

      while (state.phase === 'playing' && steps < 45) {
        const action = getNextConnect4BotAction(state);
        expect(action, `Bot stalled on game ${game}, step ${steps}`).not.toBeNull();
        const res = applyConnect4Action(state, action!, rng);
        expect(res.ok, `Invalid bot action on game ${game}: ${res.error}`).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(getNextConnect4BotAction(state)).toBeNull();

      if (game < 20) {
        const next = applyConnect4Action(state, { type: 'REMATCH', playerId: 'bot1' }, rng);
        expect(next.ok).toBe(true);
        state = next.state;
      }
    }

    const elapsedMs = Date.now() - start;
    // 20 full games should run well under 5 seconds total (avg < 5ms per move!)
    expect(elapsedMs).toBeLessThan(5000);
  });

  it('takes immediate 1-move wins on vertical, horizontal, and diagonal axes over blocking and runs < 5ms', () => {
    const rng = createSeededRng(42);
    const base = createInitialConnect4State(twoBots, undefined, rng);

    // 1. Vertical 1-move win (col 4) beats blocking opponent vertical threat (col 0)
    const vertWinBoard = new Array<Connect4Cell>(42).fill(0);
    vertWinBoard[5 * 7 + 4] = 1;
    vertWinBoard[4 * 7 + 4] = 1;
    vertWinBoard[3 * 7 + 4] = 1;
    vertWinBoard[5 * 7 + 0] = 2;
    vertWinBoard[4 * 7 + 0] = 2;
    vertWinBoard[3 * 7 + 0] = 2;
    expect(
      getNextConnect4BotAction({
        ...base,
        board: vertWinBoard,
        moveCount: 6,
        currentPlayerIndex: 0,
      })
    ).toEqual({ type: 'DROP_DISC', playerId: 'bot1', col: 4 });

    // 2. Horizontal 1-move win (col 5) while opponent also threatens col 6 vertically
    const horizWinBoard = new Array<Connect4Cell>(42).fill(0);
    horizWinBoard[5 * 7 + 1] = 2;
    horizWinBoard[5 * 7 + 2] = 1;
    horizWinBoard[5 * 7 + 3] = 1;
    horizWinBoard[5 * 7 + 4] = 1;
    horizWinBoard[5 * 7 + 6] = 2;
    horizWinBoard[4 * 7 + 6] = 2;
    horizWinBoard[3 * 7 + 6] = 2;
    expect(
      getNextConnect4BotAction({
        ...base,
        board: horizWinBoard,
        moveCount: 7,
        currentPlayerIndex: 0,
      })
    ).toEqual({ type: 'DROP_DISC', playerId: 'bot1', col: 5 });

    // 3. Diagonal up-right 1-move win at (2,4) via col 4
    const diagWinBoard = new Array<Connect4Cell>(42).fill(0);
    diagWinBoard[5 * 7 + 1] = 1;
    diagWinBoard[5 * 7 + 2] = 2;
    diagWinBoard[4 * 7 + 2] = 1;
    diagWinBoard[5 * 7 + 3] = 2;
    diagWinBoard[4 * 7 + 3] = 2;
    diagWinBoard[3 * 7 + 3] = 1;
    diagWinBoard[5 * 7 + 4] = 1;
    diagWinBoard[4 * 7 + 4] = 2;
    diagWinBoard[3 * 7 + 4] = 2;
    expect(
      getNextConnect4BotAction({
        ...base,
        board: diagWinBoard,
        moveCount: 9,
        currentPlayerIndex: 0,
      })
    ).toEqual({ type: 'DROP_DISC', playerId: 'bot1', col: 4 });

    // 4. Anti-diagonal down-right 1-move win at (5,3) via col 3 for bot2
    const antiDiagBoard = new Array<Connect4Cell>(42).fill(0);
    antiDiagBoard[5 * 7 + 0] = 1;
    antiDiagBoard[4 * 7 + 0] = 1;
    antiDiagBoard[3 * 7 + 0] = 1;
    antiDiagBoard[2 * 7 + 0] = 2;
    antiDiagBoard[5 * 7 + 1] = 1;
    antiDiagBoard[4 * 7 + 1] = 2;
    antiDiagBoard[3 * 7 + 1] = 2;
    antiDiagBoard[5 * 7 + 2] = 1;
    antiDiagBoard[4 * 7 + 2] = 2;
    expect(
      getNextConnect4BotAction({
        ...base,
        board: antiDiagBoard,
        moveCount: 9,
        currentPlayerIndex: 1,
      })
    ).toEqual({ type: 'DROP_DISC', playerId: 'bot2', col: 3 });

    // 5. Speed proof: warm up then measure every move of a full Bot-vs-Bot match (< 5ms max, < 2ms avg)
    let state = createInitialConnect4State(twoBots, DEFAULT_CONNECT4_SETTINGS, createSeededRng(303));
    for (let w = 0; w < 2 && state.phase === 'playing'; w++) {
      const a = getNextConnect4BotAction(state)!;
      state = applyConnect4Action(state, a, rng).state;
    }

    const moveTimes: number[] = [];
    while (state.phase === 'playing' && moveTimes.length < 42) {
      const t0 = performance.now();
      const action = getNextConnect4BotAction(state);
      const dt = performance.now() - t0;
      expect(action).not.toBeNull();
      moveTimes.push(dt);
      state = applyConnect4Action(state, action!, rng).state;
    }

    const totalMs = moveTimes.reduce((sum, t) => sum + t, 0);
    const sorted = [...moveTimes].sort((a, b) => a - b);
    const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    expect(moveTimes.length).toBeGreaterThan(4);
    expect(totalMs / moveTimes.length).toBeLessThan(2);
    expect(p95Ms).toBeLessThan(5);
  });
});
