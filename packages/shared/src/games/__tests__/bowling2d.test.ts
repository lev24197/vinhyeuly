import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  BOWLING_LANE_CENTER_X,
  BOWLING_LANE_LEFT,
  BOWLING_LANE_RIGHT,
  applyBowling2DAction,
  computeBowlingScoreboard,
  createBowlingLaneFrame,
  createInitialBowling2DState,
  getNextBowling2DBotAction,
  getPendingBowling2DBotPlayerId,
  launchBowlingBall,
  stepBowlingLaneFrame,
} from '../bowling2d/index.js';

function createSeededRng(seed: number): RngProvider {
  let state = seed >>> 0;
  let tick = 1700000000000;
  return {
    rollDie: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return (state % 6) + 1;
    },
    nextFloat: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    },
    now: () => {
      tick += 1000;
      return tick;
    },
  };
}

describe('bowling2d (Bowling Đôi 60fps) engine', () => {
  it('racks authentic 10-pin triangle and sends wild throws cleanly into gutters', () => {
    let lane = createBowlingLaneFrame(5);
    expect(lane.pins.length).toBe(10);
    expect(lane.pins.every((p) => p.standing)).toBe(true);
    expect(
      lane.pins.every((p) => p.x > BOWLING_LANE_LEFT && p.x < BOWLING_LANE_RIGHT),
    ).toBe(true);

    // Wild hard-left throw falls into left gutter and scores 0 pins
    lane = launchBowlingBall(lane, {
      startX: BOWLING_LANE_LEFT + 22,
      angleDeg: -16,
      spin: -0.6,
    });
    let ticks = 0;
    while (lane.ball.rolling && ticks < 200) {
      lane = stepBowlingLaneFrame(lane, 0.03);
      ticks += 1;
    }

    expect(lane.ball.rolling).toBe(false);
    expect(lane.rolls).toEqual([0]);
    expect(lane.lastEvent?.kind).toBe('gutter');
    expect(lane.pins.length).toBe(10);
  });

  it('triggers elastic ball-vs-pin & pin-vs-pin chain reaction on pocket throw', () => {
    let lane = createBowlingLaneFrame(5);
    // Clean pocket throw with gentle hook curve
    lane = launchBowlingBall(lane, {
      startX: BOWLING_LANE_CENTER_X + 10,
      angleDeg: -2.2,
      spin: -0.25,
      power: 1.05,
    });

    let sawSparks = false;
    let ticks = 0;
    while (lane.ball.rolling && ticks < 200) {
      lane = stepBowlingLaneFrame(lane, 0.025);
      if (lane.sparks.length > 0) sawSparks = true;
      ticks += 1;
    }

    expect(lane.ball.rolling).toBe(false);
    expect(sawSparks).toBe(true);
    expect(lane.rolls.length).toBe(1);
    expect(lane.rolls[0]).toBeGreaterThanOrEqual(6);
  });

  it('computes authentic 5-frame Ten-Pin Strike, Spare & final-frame bonus scoring accurately', () => {
    // Perfect 5-frame game = 7 consecutive Strikes = 150 points!
    const perfect = computeBowlingScoreboard([10, 10, 10, 10, 10, 10, 10], 5);
    expect(perfect.isFinished).toBe(true);
    expect(perfect.totalScore).toBe(150);
    expect(perfect.strikes).toBe(7);
    expect(perfect.spares).toBe(0);
    expect(perfect.frames.map((f) => f.cumulative)).toEqual([30, 60, 90, 120, 150]);

    // Mixed Strikes, Spares, Open, and Frame 5 Spare + Strike bonus ball:
    // F1: X (10+7+3=20) | F2: 7 / (20+10+9=39) | F3: 9 - (39+9=48) | F4: X (48+10+8+2=68) | F5: 8 / X (68+20=88)
    const mixed = computeBowlingScoreboard([10, 7, 3, 9, 0, 10, 8, 2, 10], 5);
    expect(mixed.isFinished).toBe(true);
    expect(mixed.totalScore).toBe(88);
    expect(mixed.strikes).toBe(3);
    expect(mixed.spares).toBe(2);
    expect(mixed.frames.map((f) => f.cumulative)).toEqual([20, 39, 48, 68, 88]);
    expect(mixed.frames[4].symbols).toEqual(['8', '/', 'X']);

    // Open Frame 5 ends after 2 rolls without 3rd ball
    const openEnd = computeBowlingScoreboard([4, 5, 3, 6, 2, 7, 8, 1, 5, 3], 5);
    expect(openEnd.isFinished).toBe(true);
    expect(openEnd.totalScore).toBe(44);
  });

  it('supports Human-vs-Bot O(1) parity, REMATCH, and 6 full Bot-vs-Bot 5-frame matches with 0 stalls', () => {
    const rng = createSeededRng(42);
    let state = createInitialBowling2DState(
      [
        { id: 'human', name: 'Bạn', avatarId: 'fox', isBot: false },
        { id: 'bot', name: 'Bot', avatarId: 'cat', isBot: true },
      ],
      { totalFrames: 5 },
      rng,
    );

    // While human bowls, O(1) pending bot MUST stay null
    expect(getPendingBowling2DBotPlayerId(state)).toBeNull();

    // Human reports progress, then finishes 5 frames
    state = applyBowling2DAction(
      state,
      {
        type: 'REPORT_FRAME',
        playerId: 'human',
        rolls: [10, 8, 2],
        score: 30,
        strikes: 1,
        spares: 1,
        framesCompleted: 2,
      },
      rng,
    ).state;
    expect(state.scores.human).toBe(30);

    state = applyBowling2DAction(
      state,
      {
        type: 'FINISH_MATCH',
        playerId: 'human',
        rolls: [10, 8, 2, 9, 0, 10, 7, 3, 9],
        score: 87,
        strikes: 2,
        spares: 2,
      },
      rng,
    ).state;
    expect(state.phase).toBe('playing');
    expect(getPendingBowling2DBotPlayerId(state)).toBe('bot');

    const botAct = getNextBowling2DBotAction(state, rng);
    expect(botAct).not.toBeNull();
    expect(botAct!.type).toBe('FINISH_MATCH');
    state = applyBowling2DAction(state, botAct!, rng).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();

    // Rematch resets cleanly
    const rem = applyBowling2DAction(state, { type: 'REMATCH', playerId: 'human' }, rng);
    expect(rem.ok).toBe(true);
    expect(rem.state.phase).toBe('playing');
    expect(rem.state.players[0].score).toBe(0);
    expect(rem.state.players[1].finished).toBe(false);

    // 6 Bot-vs-Bot full physics matches -> 0 stalls!
    for (let seed = 1; seed <= 6; seed += 1) {
      const bRng = createSeededRng(seed * 6131);
      let bState = createInitialBowling2DState(
        [
          { id: 'bot1', name: 'Bot 1', avatarId: 'fox', isBot: true },
          { id: 'bot2', name: 'Bot 2', avatarId: 'cat', isBot: true },
        ],
        { totalFrames: 5 },
        bRng,
      );
      let steps = 0;
      while (bState.phase === 'playing' && steps < 10) {
        const pid = getPendingBowling2DBotPlayerId(bState);
        expect(pid).not.toBeNull();
        const act = getNextBowling2DBotAction(bState, bRng);
        expect(act).not.toBeNull();
        expect(act!.playerId).toBe(pid);
        bState = applyBowling2DAction(bState, act!, bRng).state;
        steps += 1;
      }
      expect(bState.phase).toBe('game_over');
      expect(bState.winnerId).not.toBeNull();
      expect(getPendingBowling2DBotPlayerId(bState)).toBeNull();
    }
  });
});
