import { describe, expect, it } from 'vitest';
import {
  MINESWEEPER_COLS,
  MINESWEEPER_DEFAULT_MINES,
  MINESWEEPER_ROWS,
  applyMinesweeperAction,
  createInitialMinesweeperState,
  getNextMinesweeperBotAction,
  type MinesweeperAction,
  type MinesweeperPlayerInput,
  type MinesweeperRngProvider,
} from '../minesweeper/index.js';

function createSeededRng(seed: number): MinesweeperRngProvider {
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

function makePlayers(allBots = false): MinesweeperPlayerInput[] {
  return [
    { id: 'p1', name: 'Thợ Gỡ Mìn 1', avatarId: 'cat', color: '#ef4444', isBot: allBots },
    { id: 'p2', name: 'Thợ Gỡ Mìn 2', avatarId: 'dog', color: '#3b82f6', isBot: allBots },
  ];
}

describe('Dò Mìn Đối Kháng (minesweeper)', () => {
  it('initializes 12x8 board with 16 mines and guarantees safe first click with 0-cell flood-fill', () => {
    const rng = createSeededRng(10);
    const state = createInitialMinesweeperState(makePlayers(), undefined, rng);
    expect(state.cols).toBe(MINESWEEPER_COLS);
    expect(state.rows).toBe(MINESWEEPER_ROWS);
    expect(state.mineCount).toBe(MINESWEEPER_DEFAULT_MINES);
    expect(state.board).toHaveLength(96);
    expect(state.minesPlaced).toBe(false);

    // First click anywhere MUST be safe and flood-fill at least the 3x3 safe zone
    const first = applyMinesweeperAction(
      state,
      { type: 'reveal_cell', playerId: 'p1', r: 4, c: 6 },
      rng
    );
    expect(first.ok).toBe(true);
    expect(first.state.minesPlaced).toBe(true);
    const clickedCell = first.state.board[4 * 12 + 6];
    expect(clickedCell.hasMine).toBe(false);
    expect(clickedCell.revealed).toBe(true);
    expect(clickedCell.adjacentMines).toBe(0);
    expect(first.state.revealedSafeCount).toBeGreaterThanOrEqual(9);
    expect(first.state.players[0].matchPoints).toBe(first.state.revealedSafeCount);
    expect(first.state.board.filter((c) => c.hasMine)).toHaveLength(16);
    expect(first.state.currentPlayerIndex).toBe(1);
  });

  it('penalizes hitting a mine (-5 pts) without immediately ending the match', () => {
    const rng = createSeededRng(20);
    let state = createInitialMinesweeperState(makePlayers(), undefined, rng);
    state = applyMinesweeperAction(state, { type: 'reveal_cell', playerId: 'p1', r: 4, c: 6 }, rng)
      .state;

    const mineCell = state.board.find((c) => c.hasMine && !c.revealed)!;
    const hit = applyMinesweeperAction(
      state,
      { type: 'reveal_cell', playerId: 'p2', r: mineCell.r, c: mineCell.c },
      rng
    );
    expect(hit.ok).toBe(true);
    expect(hit.state.phase).toBe('playing'); // continues!
    expect(hit.state.players[1].matchPoints).toBe(-5);
    expect(hit.state.players[1].minesHit).toBe(1);
    expect(hit.state.board[mineCell.r * 12 + mineCell.c].exploded).toBe(true);
    expect(hit.state.lastAction?.type).toBe('reveal_mine');
    expect(hit.state.lastAction?.pointsDelta).toBe(-5);
  });

  it('scores flags at end of game (+3 for correct mine, -2 for wrong safe cell)', () => {
    const rng = createSeededRng(30);
    let state = createInitialMinesweeperState(makePlayers(), { maxTurns: 4 }, rng);
    // Turn 1: p1 reveals safe cell
    state = applyMinesweeperAction(state, { type: 'reveal_cell', playerId: 'p1', r: 0, c: 0 }, rng)
      .state;

    const hiddenMine = state.board.find((c) => c.hasMine && !c.revealed)!;
    const hiddenSafe = state.board.find((c) => !c.hasMine && !c.revealed)!;

    // Turn 2: p2 flags an actual mine (+3 at end)
    state = applyMinesweeperAction(
      state,
      { type: 'toggle_flag', playerId: 'p2', r: hiddenMine.r, c: hiddenMine.c },
      rng
    ).state;

    // Turn 3: p1 wrongly flags a safe cell (-2 at end)
    const p1PointsBeforeEnd = state.players[0].matchPoints;
    state = applyMinesweeperAction(
      state,
      { type: 'toggle_flag', playerId: 'p1', r: hiddenSafe.r, c: hiddenSafe.c },
      rng
    ).state;

    // Turn 4 (final turn): p2 flags another actual mine (+3 at end -> total +6)
    const hiddenMine2 = state.board.find((c) => c.hasMine && !c.revealed && !c.flaggedBy)!;
    const finalRes = applyMinesweeperAction(
      state,
      { type: 'toggle_flag', playerId: 'p2', r: hiddenMine2.r, c: hiddenMine2.c },
      rng
    );

    expect(finalRes.ok).toBe(true);
    expect(finalRes.state.phase).toBe('game_over');
    expect(finalRes.state.players[0].wrongFlags).toBe(1);
    expect(finalRes.state.players[0].flagBonus).toBe(-2);
    expect(finalRes.state.players[0].matchPoints).toBe(p1PointsBeforeEnd - 2);
    expect(finalRes.state.players[1].correctFlags).toBe(2);
    expect(finalRes.state.players[1].flagBonus).toBe(6);
    expect(finalRes.state.players[1].matchPoints).toBe(6);
  });

  it('handles unknown actions, next_round, and reset_game safely', () => {
    const rng = createSeededRng(40);
    const state = createInitialMinesweeperState(makePlayers(), undefined, rng);
    const bad = applyMinesweeperAction(
      state,
      { type: 'invalid_cmd' } as unknown as MinesweeperAction,
      rng
    );
    expect(bad.ok).toBe(false);

    const nextR = applyMinesweeperAction(state, { type: 'next_round', playerId: 'p1' }, rng);
    expect(nextR.ok).toBe(true);
    expect(nextR.state.roundNumber).toBe(2);

    const reset = applyMinesweeperAction(nextR.state, { type: 'reset_game', playerId: 'p1' }, rng);
    expect(reset.ok).toBe(true);
    expect(reset.state.roundNumber).toBe(1);
  });

  it('completes 5 full Bot-vs-Bot Minesweeper duels with logical deduction and 0 stalls', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const rng = createSeededRng(900 + seed * 19);
      let state = createInitialMinesweeperState(makePlayers(true), undefined, rng);
      let steps = 0;

      while (state.phase === 'playing' && steps < 100) {
        const action = getNextMinesweeperBotAction(state);
        expect(action).not.toBeNull();
        const res = applyMinesweeperAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(steps).toBeLessThanOrEqual(80);
      expect(state.revealedSafeCount).toBeGreaterThan(10);
      if (!state.isDraw) {
        expect(state.winnerId).not.toBeNull();
      }
    }
  });
});
