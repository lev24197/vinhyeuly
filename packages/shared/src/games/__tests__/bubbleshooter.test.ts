import { describe, expect, it } from 'vitest';
import {
  BUBBLE_COLS,
  BUBBLE_DANGER_ROW,
  BUBBLE_ROWS,
  DEFAULT_BUBBLE_SHOOTER_SETTINGS,
  applyBubbleShooterAction,
  computeBubbleAttackRows,
  computeBubbleBotShot,
  createInitialBubbleGrid,
  createInitialBubbleShooterState,
  findColorClusterBFS,
  findFloatingOrphans,
  getHexNeighbors,
  getNextBubbleShooterBotAction,
  pushPenaltyRow,
  resolveBubbleShotOnGrid,
  snapBubbleToHexCell,
  type BubbleGrid,
} from '../bubbleshooter/index.js';

function makeEmptyGrid(rows = BUBBLE_ROWS, cols = BUBBLE_COLS, parity: 0 | 1 = 0): BubbleGrid {
  const cells = Array.from({ length: rows }, (_, r) => {
    const shifted = ((r + parity) & 1) === 1;
    return new Array<number | null>(shifted ? cols - 1 : cols).fill(null);
  });
  return { rows, cols, parity, cells };
}

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('BubbleShooter hex-grid & match engine', () => {
  it('maintains symmetric 6-neighbor hex adjacency across both parities', () => {
    for (const parity of [0, 1] as const) {
      const grid = makeEmptyGrid(BUBBLE_ROWS, BUBBLE_COLS, parity);
      for (let r = 0; r < grid.rows; r++) {
        for (let c = 0; c < grid.cells[r].length; c++) {
          const neighbors = getHexNeighbors(grid, r, c);
          expect(neighbors.length).toBeLessThanOrEqual(6);
          for (const n of neighbors) {
            const back = getHexNeighbors(grid, n.row, n.col);
            expect(back.some((b) => b.row === r && b.col === c)).toBe(true);
          }
        }
      }
    }
  });

  it('pops 3+ same-color clusters via BFS and drops floating orphan subgraphs', () => {
    const grid = makeEmptyGrid();
    // Anchor red cluster at row 0: (0,2), (0,3)
    grid.cells[0][2] = 0;
    grid.cells[0][3] = 0;
    // Hang blue & gold bubbles beneath (1,2) -> (2,2), (2,3) ONLY attached via red cluster!
    grid.cells[1][2] = 1;
    grid.cells[2][2] = 2;
    grid.cells[2][3] = 3;
    // Also place an unrelated ceiling-anchored bubble at (0,0) -> (1,0) that MUST stay!
    grid.cells[0][0] = 4;
    grid.cells[1][0] = 5;

    // Adding a 3rd red bubble at (0,4) connects (0,2)-(0,3)-(0,4) -> pops 3 red & drops 3 orphans!
    const clusterCheck = findColorClusterBFS(
      { ...grid, cells: grid.cells.map((r, ri) => (ri === 0 ? r.map((v, ci) => (ci === 4 ? 0 : v)) : [...r])) },
      0,
      4,
    );
    expect(clusterCheck).toHaveLength(3);

    const res = resolveBubbleShotOnGrid(grid, 0, 4, 0);
    expect(res.poppedCells).toHaveLength(3);
    expect(res.droppedCells).toHaveLength(3);
    expect(res.grid.cells[0][2]).toBeNull();
    expect(res.grid.cells[0][3]).toBeNull();
    expect(res.grid.cells[0][4]).toBeNull();
    expect(res.grid.cells[1][2]).toBeNull();
    expect(res.grid.cells[2][2]).toBeNull();
    expect(res.grid.cells[2][3]).toBeNull();
    // Unrelated ceiling-anchored bubbles remain intact
    expect(res.grid.cells[0][0]).toBe(4);
    expect(res.grid.cells[1][0]).toBe(5);
    expect(findFloatingOrphans(res.grid)).toHaveLength(0);
  });

  it('does not pop clusters smaller than 3 and snaps incoming coordinates to anchored empty cells', () => {
    const grid = makeEmptyGrid();
    grid.cells[0][3] = 2;
    const snapped = snapBubbleToHexCell(grid, 145, 50, 20);
    expect(snapped.row).toBeGreaterThanOrEqual(0);
    expect(grid.cells[snapped.row][snapped.col]).toBeNull();

    const res = resolveBubbleShotOnGrid(grid, snapped.row, snapped.col, 2);
    expect(res.poppedCells).toHaveLength(0);
    expect(res.droppedCells).toHaveLength(0);
    expect(res.grid.cells[snapped.row][snapped.col]).toBe(2);
  });

  it('pushes penalty rows cleanly, flips parity, and detects danger-row overflow', () => {
    const rng = makeSeededRng(7);
    const grid = createInitialBubbleGrid(BUBBLE_ROWS, BUBBLE_COLS, 4, rng);
    const beforeRow0 = [...grid.cells[0]];
    const pushed = pushPenaltyRow(grid, 1, rng);

    expect(pushed.grid.parity).toBe(1);
    expect(pushed.overflowed).toBe(false);
    // Original row 0 shifted down verbatim to row 1!
    expect(pushed.grid.cells[1]).toEqual(beforeRow0);

    // Push a bubble near the bottom and verify overflow triggers
    const nearFull = makeEmptyGrid();
    nearFull.cells[BUBBLE_DANGER_ROW - 1][2] = 1;
    const overflowRes = pushPenaltyRow(nearFull, 1, rng);
    expect(overflowRes.overflowed).toBe(true);
  });

  it('calculates attack penalty rows, counter-cancels incoming rows, and handles BO3 overflow & rematch', () => {
    expect(computeBubbleAttackRows(3, 0, 1)).toBe(0);
    expect(computeBubbleAttackRows(5, 0, 1)).toBe(1);
    expect(computeBubbleAttackRows(4, 5, 1)).toBe(2);
    expect(computeBubbleAttackRows(3, 3, 2)).toBe(2);

    let state = createInitialBubbleShooterState(
      [
        { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#FF4D8D' },
        { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#00D2FF', isBot: true },
      ],
      { ...DEFAULT_BUBBLE_SHOOTER_SETTINGS, targetScore: 1200, targetWins: 2 },
    );

    // P1 lands a 6-bubble pop -> sends +1 penalty row to P2
    const r1 = applyBubbleShooterAction(state, {
      type: 'REPORT_POP',
      playerId: 'p1',
      poppedCount: 4,
      droppedCount: 2,
      combo: 1,
    });
    expect(r1.ok).toBe(true);
    state = r1.state;
    expect(state.players[1].pendingPenaltyRows).toBe(1);

    // P2 replies with a 9-bubble mega pop (2 attack rows) -> cancels its 1 pending row & sends 1 net row to P1!
    const r2 = applyBubbleShooterAction(state, {
      type: 'REPORT_POP',
      playerId: 'p2',
      poppedCount: 4,
      droppedCount: 5,
      combo: 2,
    });
    expect(r2.ok).toBe(true);
    state = r2.state;
    expect(state.players[1].pendingPenaltyRows).toBe(0);
    expect(state.players[0].pendingPenaltyRows).toBe(1);

    // P2 overflows -> P1 wins Round 1 ('round_over')
    const r3 = applyBubbleShooterAction(state, { type: 'PLAYER_OVERFLOW', playerId: 'p2' });
    expect(r3.ok).toBe(true);
    state = r3.state;
    expect(state.phase).toBe('round_over');
    expect(state.players[0].wins).toBe(1);
    expect(state.roundWinnerId).toBe('p1');

    // NEXT_ROUND advances to Round 2
    const r4 = applyBubbleShooterAction(state, { type: 'NEXT_ROUND', playerId: 'p1' });
    expect(r4.ok).toBe(true);
    state = r4.state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(2);
    expect(state.players[0].score).toBe(0);

    // P2 overflows again -> P1 wins Match (2/2, 'game_over')
    const r5 = applyBubbleShooterAction(state, { type: 'PLAYER_OVERFLOW', playerId: 'p2' });
    expect(r5.state.phase).toBe('game_over');
    expect(r5.state.winnerId).toBe('p1');
    expect(r5.state.scores.p1).toBe(2);

    // REMATCH resets match cleanly
    const r6 = applyBubbleShooterAction(r5.state, { type: 'REMATCH', playerId: 'p1' });
    expect(r6.ok).toBe(true);
    expect(r6.state.phase).toBe('playing');
    expect(r6.state.players[0].wins).toBe(0);

    // Unknown action returns ok: false safely
    const bad = applyBubbleShooterAction(r6.state, {
      type: 'INVALID_ACTION' as never,
      playerId: 'p1',
    });
    expect(bad.ok).toBe(false);
  });

  it('aims accurately with computeBubbleBotShot and finishes full Bot-vs-Bot duel with 0 stalls', () => {
    const grid = makeEmptyGrid();
    // Place two cyan bubbles (color 1) in center top so bot can clearly score a 3-pop
    grid.cells[0][3] = 1;
    grid.cells[0][4] = 1;
    grid.cells[0][0] = 3;
    grid.cells[0][7] = 4;

    const plan = computeBubbleBotShot(grid, 1, 20);
    expect(plan.expectedPop).toBeGreaterThanOrEqual(3);
    expect(plan.angleRad).toBeLessThan(0);

    // Full Bot-vs-Bot stress simulation
    let state = createInitialBubbleShooterState(
      [
        { id: 'bot1', name: 'Bot 1', avatarId: 'bear', color: '#FF4D8D', isBot: true },
        { id: 'bot2', name: 'Bot 2', avatarId: 'cat', color: '#00D2FF', isBot: true },
      ],
      { targetScore: 600, targetWins: 2 },
    );

    let steps = 0;
    while (state.phase !== 'game_over' && steps < 80) {
      const act = getNextBubbleShooterBotAction(state);
      expect(act).not.toBeNull();
      const res = applyBubbleShooterAction(state, act!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBeTruthy();
    expect(getNextBubbleShooterBotAction(state)).toBeNull();
  });
});
