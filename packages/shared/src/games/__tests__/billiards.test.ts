import { describe, expect, it } from 'vitest';
import {
  BALL_RADIUS,
  BILLIARDS_POCKETS,
  DEFAULT_BILLIARDS_SETTINGS,
  applyBilliardsAction,
  createInitialBilliardsState,
  getNextBilliardsBotAction,
  type BilliardsAction,
  type BilliardsPlayerInput,
  type BilliardsState,
  type RngProvider,
} from '../billiards/index.js';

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

const P1: BilliardsPlayerInput = { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48' };
const P2: BilliardsPlayerInput = { id: 'p2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#2563EB' };
const BOT1: BilliardsPlayerInput = { id: 'b1', name: 'Mèo Cơ Thủ', avatarId: 'cat', color: '#E11D48', isBot: true };
const BOT2: BilliardsPlayerInput = { id: 'b2', name: 'Cáo Cơ Thủ', avatarId: 'fox', color: '#2563EB', isBot: true };

describe('Billiards 8-Ball Mini Engine', () => {
  it('initializes 16 balls on 1000x500 table with 6 pockets and handles unknown action safely', () => {
    const state = createInitialBilliardsState([P1, P2], undefined, createRng());
    expect(state.settings).toEqual(DEFAULT_BILLIARDS_SETTINGS);
    expect(state.balls).toHaveLength(16);
    expect(BILLIARDS_POCKETS).toHaveLength(6);
    expect(state.phase).toBe('aiming');

    const bad = applyBilliardsAction(state, { type: 'noop', playerId: 'p1' } as unknown as BilliardsAction);
    expect(bad.ok).toBe(false);
    expect(bad.error).toBe('Hành động không hợp lệ.');
  });

  it('pockets a straight-in solid ball, assigns Solid/Stripe groups, keeps turn, and handles scratch -> ball_in_hand', () => {
    const rng = createRng();
    const base = createInitialBilliardsState([P1, P2], undefined, rng);

    // Line up ball #1 straight toward Top-Right pocket (964, 36)
    const rigged: BilliardsState = {
      ...base,
      balls: base.balls.map((b) => {
        if (b.id === 0) return { ...b, x: 750, y: 250 };
        if (b.id === 1) return { ...b, x: 857, y: 143 };
        if (b.id === 8) return { ...b, x: 200, y: 400 };
        return { ...b, pocketed: true, x: 0, y: 0 };
      }),
    };
    const angleTo1 = Math.atan2(143 - 250, 857 - 750);
    const shot1 = applyBilliardsAction(
      rigged,
      { type: 'shoot', playerId: 'p1', angleRad: angleTo1, power: 0.65 },
      rng
    );
    expect(shot1.ok).toBe(true);
    expect(shot1.state.lastShot?.pocketedIds).toContain(1);
    expect(shot1.state.players[0].group).toBe('solid');
    expect(shot1.state.players[1].group).toBe('stripe');
    expect(shot1.state.currentPlayerIndex).toBe(0); // keeps turn!

    // Now aim cue straight into Top-Left pocket (36, 36) with no object hit -> scratch + ball_in_hand!
    const cue = shot1.state.balls.find((b) => b.id === 0)!;
    const scratchAngle = Math.atan2(36 - cue.y, 36 - cue.x);
    const scratched = applyBilliardsAction(
      shot1.state,
      { type: 'shoot', playerId: 'p1', angleRad: scratchAngle, power: 0.9 },
      rng
    );
    expect(scratched.ok).toBe(true);
    expect(scratched.state.phase).toBe('ball_in_hand');
    expect(scratched.state.currentPlayerIndex).toBe(1);

    // P2 places cue ball legally
    const placed = applyBilliardsAction(
      scratched.state,
      { type: 'place_cue', playerId: 'p2', x: 300, y: 250 },
      rng
    );
    expect(placed.ok).toBe(true);
    expect(placed.state.phase).toBe('aiming');
  });

  it('awards win on legal 8-ball pocket and loss on early 8-ball pocket', () => {
    const rng = createRng();
    const base = createInitialBilliardsState([P1, P2], undefined, rng);

    // P1 cleared all solids -> shoots 8-ball straight into Top-Right pocket -> WINS!
    const clearedState: BilliardsState = {
      ...base,
      players: [
        { ...base.players[0], group: 'solid', pocketedCount: 7 },
        { ...base.players[1], group: 'stripe', pocketedCount: 2 },
      ],
      balls: base.balls.map((b) => {
        if (b.id === 0) return { ...b, x: 750, y: 250 };
        if (b.id === 8) return { ...b, x: 857, y: 143 };
        if (b.id === 9) return { ...b, x: 150, y: 400 };
        return { ...b, pocketed: true, x: 0, y: 0 };
      }),
    };
    const angleTo8 = Math.atan2(143 - 250, 857 - 750);
    const winShot = applyBilliardsAction(
      clearedState,
      { type: 'shoot', playerId: 'p1', angleRad: angleTo8, power: 0.65 },
      rng
    );
    expect(winShot.ok).toBe(true);
    expect(winShot.state.phase).toBe('game_over');
    expect(winShot.state.winnerId).toBe('p1');
    expect(winShot.state.scores.p1).toBe(1);

    // Early 8-ball pocket while solid #2 still on table -> P2 wins immediately!
    const earlyState: BilliardsState = {
      ...clearedState,
      balls: clearedState.balls.map((b) =>
        b.id === 2 ? { ...b, pocketed: false, x: 200, y: 200 } : b
      ),
    };
    const loseShot = applyBilliardsAction(
      earlyState,
      { type: 'shoot', playerId: 'p1', angleRad: angleTo8, power: 0.65 },
      rng
    );
    expect(loseShot.ok).toBe(true);
    expect(loseShot.state.phase).toBe('game_over');
    expect(loseShot.state.winnerId).toBe('p2');
    expect(BALL_RADIUS).toBe(14);
  });

  it('completes a full Bot-vs-Bot 8-Ball match cleanly with 0 stalls and supports next_round/reset_game', () => {
    const rng = createRng();
    let state = createInitialBilliardsState([BOT1, BOT2], undefined, rng);

    let steps = 0;
    while (state.phase !== 'game_over' && steps < 180) {
      const action = getNextBilliardsBotAction(state);
      expect(action, `Bot stalled at step ${steps} phase ${state.phase}`).not.toBeNull();
      const res = applyBilliardsAction(state, action!, rng);
      expect(res.ok, `Step ${steps} action ${action!.type} failed: ${res.error}`).toBe(true);
      state = res.state;
      steps++;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();

    const next = applyBilliardsAction(state, { type: 'next_round', playerId: 'b1' }, rng);
    expect(next.ok).toBe(true);
    expect(next.state.roundNumber).toBe(2);
    expect(next.state.phase).toBe('aiming');
  });
});
