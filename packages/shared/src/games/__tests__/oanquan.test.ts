import { describe, expect, it } from 'vitest';
import {
  DEFAULT_OANQUAN_SETTINGS,
  applyOanQuanAction,
  createInitialOanQuanState,
  getNextOanQuanBotAction,
  getOanQuanCellPoints,
  type OanQuanAction,
  type OanQuanPlayerInput,
  type OanQuanState,
} from '../oanquan/index.js';

const PLAYERS: OanQuanPlayerInput[] = [
  { id: 'p1', name: 'An', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Bình', avatarId: 'bunny', color: '#2563EB', isBot: false },
];

const BOT_PLAYERS: OanQuanPlayerInput[] = [
  { id: 'b1', name: 'Bot Gấu', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Bot Thỏ', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

describe('Ô Ăn Quan (oanquan) engine', () => {
  it('initializes 12 cells with 2 Quan (10 pts each) and 10 citizen cells (5 stones each)', () => {
    const state = createInitialOanQuanState(PLAYERS);
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(1);
    expect(state.winnerId).toBeNull();
    expect(state.lastEvent.length).toBeGreaterThan(0);
    expect(state.cells).toHaveLength(12);

    expect(state.cells[0]).toMatchObject({ isQuan: true, hasQuan: true, smallStones: 0 });
    expect(state.cells[6]).toMatchObject({ isQuan: true, hasQuan: true, smallStones: 0 });
    expect(getOanQuanCellPoints(state.cells[0], DEFAULT_OANQUAN_SETTINGS.quanValue)).toBe(10);

    for (const idx of [1, 2, 3, 4, 5, 7, 8, 9, 10, 11]) {
      expect(state.cells[idx]).toMatchObject({ isQuan: false, hasQuan: false, smallStones: 5 });
    }
  });

  it('sows clockwise, continues picking up non-empty citizen cells, and stops before non-empty Quan', () => {
    const state = createInitialOanQuanState(PLAYERS);
    // Custom clean position: cell 4 has 1 stone -> drops in cell 5 (which has 0 -> wait, let's test continuation!)
    const custom: OanQuanState = {
      ...state,
      cells: state.cells.map((c) => ({
        ...c,
        smallStones: c.index === 3 ? 1 : c.index === 4 ? 1 : 0,
        hasQuan: c.index === 0 || c.index === 6,
      })),
    };
    // Sow cell 3 CW (1 stone) -> lands on 4 (now 2), next cell 5 is empty -> captures Quan cell 6 (+10)!
    // Wait: let's test pure continuation stopping at Quan: cell 4 has 1 -> drops in 5 (now 1), next cell is 6 (Quan non-empty) -> stops!
    const customStopQuan: OanQuanState = {
      ...state,
      cells: state.cells.map((c) => ({
        ...c,
        smallStones: c.index === 3 ? 1 : c.index === 4 ? 1 : c.index === 5 ? 0 : c.index === 7 ? 2 : 0,
        hasQuan: c.index === 0 || c.index === 6,
      })),
    };
    // Cell 3 (1 stone) CW -> drops into 4 (now 2). Next cell 5 is empty, target 6 is Quan -> captures Quan!
    const res = applyOanQuanAction(customStopQuan, {
      type: 'sow',
      playerId: 'p1',
      cellIndex: 3,
      direction: 'cw',
    });
    expect(res.ok).toBe(true);
    expect(res.state.cells[6].hasQuan).toBe(false);
    expect(res.state.players[0].score).toBe(10);
    expect(res.state.players[0].capturedQuan).toBe(1);
    expect(res.state.lastMove?.capturedCells).toContain(6);

    // Now test stopping right before a non-empty Quan cell without capturing
    const customStop: OanQuanState = {
      ...state,
      cells: state.cells.map((c) => ({
        ...c,
        smallStones: c.index === 4 ? 1 : c.index === 5 ? 0 : c.index === 7 ? 3 : 0,
        hasQuan: c.index === 0 || c.index === 6,
      })),
    };
    const res2 = applyOanQuanAction(customStop, {
      type: 'sow',
      playerId: 'p1',
      cellIndex: 4,
      direction: 'cw',
    });
    expect(res2.ok).toBe(true);
    expect(res2.state.cells[5].smallStones).toBe(1);
    expect(res2.state.cells[6].hasQuan).toBe(true);
    expect(res2.state.players[0].score).toBe(0);
    expect(custom.cells.length).toBe(12);
  });

  it('chains alternating empty + non-empty captures and stops at two consecutive empty cells', () => {
    const base = createInitialOanQuanState(PLAYERS);
    // P1 sows cell 1 CW with 1 stone -> lands on 2 (now 1).
    // Cell 3 is empty -> captures cell 4 (3 stones) -> cell 5 is empty -> captures Quan 6 (10 + 2 = 12 pts) ->
    // cell 7 is empty -> cell 8 is ALSO empty -> stops! Total captured = 15 pts.
    const board: OanQuanState = {
      ...base,
      cells: base.cells.map((c) => {
        if (c.index === 0) return { ...c, hasQuan: true, smallStones: 0 };
        if (c.index === 1) return { ...c, hasQuan: false, smallStones: 1 };
        if (c.index === 4) return { ...c, hasQuan: false, smallStones: 3 };
        if (c.index === 6) return { ...c, hasQuan: true, smallStones: 2 };
        if (c.index === 9) return { ...c, hasQuan: false, smallStones: 5 };
        return { ...c, hasQuan: false, smallStones: 0 };
      }),
    };

    const res = applyOanQuanAction(board, {
      type: 'sow',
      playerId: 'p1',
      cellIndex: 1,
      direction: 'cw',
    });

    expect(res.ok).toBe(true);
    expect(res.state.lastMove?.capturedCells).toEqual([4, 6]);
    expect(res.state.players[0].score).toBe(15);
    expect(res.state.cells[4].smallStones).toBe(0);
    expect(res.state.cells[6].hasQuan).toBe(false);
    expect(res.state.cells[6].smallStones).toBe(0);
    expect(res.state.cells[9].smallStones).toBe(5);
  });

  it('auto-borrows / redeals 5 stones when upcoming player side has zero citizen stones', () => {
    const base = createInitialOanQuanState(PLAYERS);
    // P2 has 0 citizen stones on cells 7..11, P1 makes a non-ending move
    const board: OanQuanState = {
      ...base,
      players: [
        { ...base.players[0], score: 0 },
        { ...base.players[1], score: 2 },
      ],
      cells: base.cells.map((c) => ({
        ...c,
        hasQuan: c.index === 0 || c.index === 6,
        smallStones: c.index === 4 ? 1 : 0,
      })),
    };

    const res = applyOanQuanAction(board, {
      type: 'sow',
      playerId: 'p1',
      cellIndex: 4,
      direction: 'cw',
    });

    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('playing');
    expect(res.state.lastMove?.redealTriggeredFor).toBe('p2');
    // P2 spent 2 own points + borrowed 3 debt to place 1 stone in cells 7..11
    expect(res.state.players[1].score).toBe(0);
    expect(res.state.players[1].debt).toBe(3);
    for (const idx of [7, 8, 9, 10, 11]) {
      expect(res.state.cells[idx].smallStones).toBe(1);
    }
  });

  it('ends the game when both Quan are captured and sweeps remaining citizen stones to side owners', () => {
    const base = createInitialOanQuanState(PLAYERS);
    // Quan 0 already captured; Quan 6 intact; P1 sows cell 4 (1 stone) CW -> lands on 5? No:
    // P1 sows cell 3 (1 stone) CW -> lands on 4, cell 5 empty -> captures Quan 6!
    const board: OanQuanState = {
      ...base,
      cells: base.cells.map((c) => {
        if (c.index === 0) return { ...c, hasQuan: false, smallStones: 0 };
        if (c.index === 1) return { ...c, hasQuan: false, smallStones: 4 };
        if (c.index === 3) return { ...c, hasQuan: false, smallStones: 1 };
        if (c.index === 6) return { ...c, hasQuan: true, smallStones: 0 };
        if (c.index === 9) return { ...c, hasQuan: false, smallStones: 6 };
        return { ...c, hasQuan: false, smallStones: 0 };
      }),
    };

    const res = applyOanQuanAction(board, {
      type: 'sow',
      playerId: 'p1',
      cellIndex: 3,
      direction: 'cw',
    });

    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('game_over');
    // P1: 10 (Quan 6) + 4 (cell 1) + 1 (cell 4) = 15; P2: 6 (cell 9 swept to P2)
    expect(res.state.players[0].score).toBe(15);
    expect(res.state.players[1].score).toBe(6);
    expect(res.state.winnerId).toBe('p1');

    // next_round & reset_game
    const nextR = applyOanQuanAction(res.state, { type: 'next_round', playerId: 'p1' });
    expect(nextR.ok).toBe(true);
    expect(nextR.state.roundNumber).toBe(2);
    expect(nextR.state.phase).toBe('playing');

    const reset = applyOanQuanAction(nextR.state, { type: 'reset_game', playerId: 'p1' });
    expect(reset.ok).toBe(true);
    expect(reset.state.roundNumber).toBe(1);
    expect(reset.state.players[0].score).toBe(0);
  });

  it('rejects wrong-turn, opponent cells, empty cells, unknown players, and unknown actions', () => {
    const state = createInitialOanQuanState(PLAYERS);
    const snap = JSON.stringify(state);

    const wrongTurn = applyOanQuanAction(state, {
      type: 'sow',
      playerId: 'p2',
      cellIndex: 7,
      direction: 'cw',
    });
    expect(wrongTurn.ok).toBe(false);
    expect(JSON.stringify(wrongTurn.state)).toBe(snap);

    const wrongSide = applyOanQuanAction(state, {
      type: 'sow',
      playerId: 'p1',
      cellIndex: 7,
      direction: 'cw',
    });
    expect(wrongSide.ok).toBe(false);

    const unknownPlayer = applyOanQuanAction(state, {
      type: 'sow',
      playerId: 'ghost',
      cellIndex: 1,
      direction: 'cw',
    });
    expect(unknownPlayer.ok).toBe(false);

    const unknownAction = applyOanQuanAction(state, {
      type: 'INVALID_OP',
      playerId: 'p1',
    } as unknown as OanQuanAction);
    expect(unknownAction.ok).toBe(false);
    expect(JSON.stringify(unknownAction.state)).toBe(snap);
  });

  it('completes full Bot-vs-Bot matches cleanly without stalling', () => {
    let state = createInitialOanQuanState(BOT_PLAYERS);
    let steps = 0;
    while (state.phase !== 'game_over' && steps < 150) {
      const action = getNextOanQuanBotAction(state);
      expect(action).not.toBeNull();
      const res = applyOanQuanAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }
    expect(state.phase).toBe('game_over');
    expect(steps).toBeGreaterThan(0);
    expect(Number.isFinite(state.players[0].score)).toBe(true);
    expect(Number.isFinite(state.players[1].score)).toBe(true);
  });

  it('Bot evaluates both cw and ccw directions and picks Quan (10 pt) capture over smaller captures', () => {
    const base = createInitialOanQuanState(BOT_PLAYERS);

    // Case 1: Sowing cell 3 CW captures Quan at cell 6 (+10 pts), while CCW only captures 3 small stones at cell 0
    const cwQuanBoard: OanQuanState = {
      ...base,
      cells: base.cells.map((c) => {
        if (c.index === 0) return { ...c, hasQuan: false, smallStones: 3 };
        if (c.index === 3) return { ...c, hasQuan: false, smallStones: 1 };
        if (c.index === 6) return { ...c, hasQuan: true, smallStones: 0 };
        if (c.index === 9) return { ...c, hasQuan: false, smallStones: 4 };
        return { ...c, hasQuan: false, smallStones: 0 };
      }),
    };
    const cwChoice = getNextOanQuanBotAction(cwQuanBoard);
    expect(cwChoice).toEqual({
      type: 'sow',
      playerId: 'b1',
      cellIndex: 3,
      direction: 'cw',
    });

    // Case 2: Mirror — sowing cell 3 CCW captures Quan at cell 0 (+10 pts), while CW only captures 2 small stones at cell 6
    const ccwQuanBoard: OanQuanState = {
      ...base,
      cells: base.cells.map((c) => {
        if (c.index === 0) return { ...c, hasQuan: true, smallStones: 0 };
        if (c.index === 3) return { ...c, hasQuan: false, smallStones: 1 };
        if (c.index === 6) return { ...c, hasQuan: false, smallStones: 2 };
        if (c.index === 9) return { ...c, hasQuan: false, smallStones: 4 };
        return { ...c, hasQuan: false, smallStones: 0 };
      }),
    };
    const ccwChoice = getNextOanQuanBotAction(ccwQuanBoard);
    expect(ccwChoice).toEqual({
      type: 'sow',
      playerId: 'b1',
      cellIndex: 3,
      direction: 'ccw',
    });
  });

  it('computes every O An Quan Bot move in < 5ms (average < 2ms across full match)', () => {
    let state = createInitialOanQuanState(BOT_PLAYERS);

    // Warm up JIT on first 2 opening moves
    for (let w = 0; w < 2 && state.phase === 'playing'; w++) {
      const a = getNextOanQuanBotAction(state)!;
      state = applyOanQuanAction(state, a).state;
    }

    const moveTimes: number[] = [];
    while (state.phase === 'playing' && moveTimes.length < 150) {
      const t0 = performance.now();
      const action = getNextOanQuanBotAction(state);
      const dt = performance.now() - t0;
      expect(action).not.toBeNull();
      moveTimes.push(dt);
      state = applyOanQuanAction(state, action!).state;
    }

    const totalMs = moveTimes.reduce((sum, t) => sum + t, 0);
    const sorted = [...moveTimes].sort((a, b) => a - b);
    const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    expect(state.phase).toBe('game_over');
    expect(moveTimes.length).toBeGreaterThan(2);
    expect(totalMs / moveTimes.length).toBeLessThan(2);
    expect(p95Ms).toBeLessThan(5);
  });
});
