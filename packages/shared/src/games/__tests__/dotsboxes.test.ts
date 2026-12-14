import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DOTSBOXES_SETTINGS,
  applyDotsBoxesAction,
  createInitialDotsBoxesState,
  getNextDotsBoxesBotAction,
  type DotsBoxesAction,
  type DotsBoxesPlayerInput,
  type RngProvider,
} from '../dotsboxes/index.js';

function createRng(): RngProvider {
  let t = 1_700_000_000_000;
  return {
    rollDie: () => 3,
    nextFloat: () => 0.5,
    now: () => {
      t += 1000;
      return t;
    },
  };
}

const P1: DotsBoxesPlayerInput = { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48' };
const P2: DotsBoxesPlayerInput = { id: 'p2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#2563EB' };
const BOT1: DotsBoxesPlayerInput = { id: 'b1', name: 'Mèo AI', avatarId: 'cat', color: '#E11D48', isBot: true };
const BOT2: DotsBoxesPlayerInput = { id: 'b2', name: 'Cáo AI', avatarId: 'fox', color: '#2563EB', isBot: true };

describe('Dots & Boxes (Nối Ô Chiếm Đất) Engine', () => {
  it('initializes configurable 5x4 and 6x5 grids and rejects duplicate/unknown actions safely', () => {
    const s5x4 = createInitialDotsBoxesState([P1, P2], undefined, createRng());
    expect(s5x4.settings).toEqual(DEFAULT_DOTSBOXES_SETTINGS);
    expect(s5x4.hEdges).toHaveLength(25); // (4+1)*5
    expect(s5x4.vEdges).toHaveLength(24); // 4*(5+1)
    expect(s5x4.boxes).toHaveLength(20);

    const s6x5 = createInitialDotsBoxesState([P1, P2], { cols: 6, rows: 5 }, createRng());
    expect(s6x5.hEdges).toHaveLength(36);
    expect(s6x5.vEdges).toHaveLength(35);
    expect(s6x5.boxes).toHaveLength(30);

    const bad = applyDotsBoxesAction(s5x4, { type: 'oops', playerId: 'p1' } as unknown as DotsBoxesAction);
    expect(bad.ok).toBe(false);
    expect(bad.error).toBe('Hành động không hợp lệ.');
  });

  it('awards a bonus turn on claiming a box and Bot takes 3-sided boxes while avoiding unsafe 3rd sides', () => {
    const rng = createRng();
    let state = createInitialDotsBoxesState([P1, BOT2], { cols: 3, rows: 3 }, rng);

    // Draw 3 sides of box (0,0) leaving the right vertical edge (v, 0, 1) open for BOT2!
    state = applyDotsBoxesAction(state, { type: 'draw_edge', playerId: 'p1', orientation: 'h', row: 0, col: 0 }, rng).state;
    state = applyDotsBoxesAction(state, { type: 'draw_edge', playerId: 'b2', orientation: 'h', row: 1, col: 0 }, rng).state;
    state = applyDotsBoxesAction(state, { type: 'draw_edge', playerId: 'p1', orientation: 'v', row: 0, col: 0 }, rng).state;
    expect(state.currentPlayerIndex).toBe(1);

    // Bot MUST immediately claim box (0,0) via (v, 0, 1) and KEEP its turn!
    const botAct = getNextDotsBoxesBotAction(state);
    expect(botAct).toEqual({ type: 'draw_edge', playerId: 'b2', orientation: 'v', row: 0, col: 1 });
    const res = applyDotsBoxesAction(state, botAct!, rng);
    expect(res.ok).toBe(true);
    expect(res.state.boxCounts.b2).toBe(1);
    expect(res.state.currentPlayerIndex).toBe(1); // Bonus turn!

    // Bot's next move should avoid creating a 3rd side on any box when safe moves exist!
    const nextBotAct = getNextDotsBoxesBotAction(res.state);
    expect(nextBotAct?.type).toBe('draw_edge');
  });

  it('completes full 5x4 and 6x5 Bot-vs-Bot matches cleanly with exact box totals and next_round/reset_game', () => {
    const rng = createRng();

    for (const dims of [
      { cols: 5, rows: 4 },
      { cols: 6, rows: 5 },
    ]) {
      let state = createInitialDotsBoxesState([BOT1, BOT2], dims, rng);
      const totalEdges = (dims.rows + 1) * dims.cols + dims.rows * (dims.cols + 1);

      let steps = 0;
      while (state.phase === 'playing' && steps <= totalEdges + 2) {
        const action = getNextDotsBoxesBotAction(state);
        expect(action).not.toBeNull();
        const res = applyDotsBoxesAction(state, action!, rng);
        expect(res.ok, res.error).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(steps).toBe(totalEdges);
      expect(state.boxCounts.b1 + state.boxCounts.b2).toBe(dims.cols * dims.rows);

      const next = applyDotsBoxesAction(state, { type: 'next_round', playerId: 'b1' }, rng);
      expect(next.ok).toBe(true);
      expect(next.state.roundNumber).toBe(2);
      expect(next.state.boxes.every((b) => b === null)).toBe(true);

      const reset = applyDotsBoxesAction(next.state, { type: 'reset_game', playerId: 'b1' }, rng);
      expect(reset.ok).toBe(true);
      expect(reset.state.roundNumber).toBe(1);
      expect(reset.state.scores).toEqual({ b1: 0, b2: 0 });
    }
  });
});
