import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  RACER_BOOST_PADS,
  RACER_CAR_RADIUS,
  RACER_INNER_RADIUS,
  RACER_OUTER_RADIUS,
  RACER_START_X,
  RACER_TOTAL_LAPS,
  applyMiniRacerAction,
  computeMiniRacerBotInput,
  createInitialMiniRacerState,
  createMiniRacerFrame,
  getNextMiniRacerBotAction,
  getPendingMiniRacerBotPlayerId,
  sampleTrackMetrics,
  stepMiniRacerFrame,
} from '../miniracer/index.js';

function createSeededRng(seed = 7901): RngProvider {
  let state = seed >>> 0;
  let nowTs = 1_770_000_000_000;
  const nextFloat = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return {
    nextFloat,
    rollDie: () => Math.floor(nextFloat() * 6) + 1,
    now: () => {
      nowTs += 1000;
      return nowTs;
    },
  };
}

describe('Mini-Racer 60fps Top-Down Drift Circuit (#79 miniracer)', () => {
  it('enforces smooth wall containment, boost pad surges, and nitro drain/recharge', () => {
    let frame = createMiniRacerFrame('p1', 'p2', 3);

    // Drive straight with Nitro ON for 1.5s -> should trigger nitro_start, hit Boost Pad #1, and stay inside track walls!
    let sawNitro = false;
    let sawBoost = false;
    let sawWall = false;
    for (let i = 0; i < 150; i++) {
      frame = stepMiniRacerFrame(
        frame,
        [{ steer: 0, nitro: i < 45 }, { steer: 0, nitro: false }],
        1 / 60
      );
      if (frame.events.some((e) => e.kind === 'nitro_start' && e.carId === 'p1')) sawNitro = true;
      if (frame.events.some((e) => e.kind === 'boost_pad' && e.carId === 'p1')) sawBoost = true;
      if (frame.events.some((e) => e.kind === 'wall_scrape' && e.carId === 'p1')) sawWall = true;

      for (const car of frame.cars) {
        const m = sampleTrackMetrics(car.x, car.y);
        expect(m.dist).toBeGreaterThanOrEqual(RACER_INNER_RADIUS + RACER_CAR_RADIUS - 2);
        expect(m.dist).toBeLessThanOrEqual(RACER_OUTER_RADIUS - RACER_CAR_RADIUS + 2);
      }
    }

    expect(RACER_BOOST_PADS).toHaveLength(3);
    expect(sawNitro).toBe(true);
    expect(sawBoost).toBe(true);
    expect(sawWall).toBe(true);

    // Nitro drains while active and recharges cleanly when released
    const nitroAfterBurst = frame.cars[0].nitro;
    let recharged = frame;
    for (let i = 0; i < 60; i++) {
      recharged = stepMiniRacerFrame(recharged, [{ steer: 0, nitro: false }, { steer: 0, nitro: false }], 1 / 60);
    }
    expect(recharged.cars[0].nitro).toBeGreaterThanOrEqual(nitroAfterBurst);
  });

  it('rejects shortcutting the Start/Finish line without passing all 4 ordered checkpoints', () => {
    let frame = createMiniRacerFrame('p1', 'p2', 3);
    // Starting at x=312 facing right, cross x=340 immediately without completing checkpoints 0..3
    for (let i = 0; i < 40; i++) {
      frame = stepMiniRacerFrame(frame, [{ steer: 0, nitro: false }, { steer: 0, nitro: false }], 1 / 60);
    }
    expect(frame.cars[0].x).toBeGreaterThan(RACER_START_X);
    expect(frame.cars[0].lapsCompleted).toBe(0);
    expect(frame.cars[0].nextCheckpoint).toBe(0);
  });

  it('completes all 3 laps cleanly via Bot waypoint steering without getting stuck', () => {
    let frame = createMiniRacerFrame('botA', 'botB', RACER_TOTAL_LAPS);

    let lapEvents = 0;
    let finishEvents = 0;
    // Simulate up to 32 seconds (1920 frames at 60fps)
    for (let tick = 0; tick < 1920; tick++) {
      const in0 = computeMiniRacerBotInput(frame.cars[0], 'hard');
      const in1 = computeMiniRacerBotInput(frame.cars[1], 'easy');
      frame = stepMiniRacerFrame(frame, [in0, in1], 1 / 60);

      for (const ev of frame.events) {
        if (ev.kind === 'lap_complete') lapEvents++;
        if (ev.kind === 'race_finish') finishEvents++;
      }
      if (frame.cars[0].finished && frame.cars[1].finished) break;
    }

    expect(frame.cars[0].finished).toBe(true);
    expect(frame.cars[1].finished).toBe(true);
    expect(frame.cars[0].lapsCompleted).toBe(3);
    expect(frame.cars[1].lapsCompleted).toBe(3);
    expect(lapEvents).toBe(4); // 2 intermediate laps per car
    expect(finishEvents).toBe(2);
    expect(frame.cars[0].finishMs).not.toBeNull();
    expect(frame.cars[1].finishMs).not.toBeNull();
    // Hard bot finishes faster than Easy bot!
    expect(frame.cars[0].finishMs!).toBeLessThan(frame.cars[1].finishMs!);
  });

  it('crowns lowest finishMs winner in 2P & Bot-vs-Bot races with O(1) parity & REMATCH', () => {
    const rng = createSeededRng(7905);

    // Part A: Human vs Bot O(1) parity
    let state = createInitialMiniRacerState(
      [
        { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'bot1', name: 'Bot Mèo', avatarId: 'cat', isBot: true },
      ],
      undefined,
      rng
    );

    // While human hasn't finished, O(1) dispatch pending bot MUST stay null!
    expect(getPendingMiniRacerBotPlayerId(state)).toBeNull();
    expect(getNextMiniRacerBotAction(state, rng)).toBeNull();

    // Human reports Laps 1 & 2, then finishes 3 laps in 17,400ms
    state = applyMiniRacerAction(
      state,
      { type: 'REPORT_LAP', playerId: 'p1', lapsCompleted: 1, elapsedMs: 5800, bestLapMs: 5800 },
      rng
    ).state;
    expect(getPendingMiniRacerBotPlayerId(state)).toBeNull();

    state = applyMiniRacerAction(
      state,
      { type: 'FINISH_RACE', playerId: 'p1', finishMs: 17400, bestLapMs: 5500 },
      rng
    ).state;
    expect(state.players[0].finished).toBe(true);
    expect(state.phase).toBe('playing');

    // Now human finished -> pending bot triggers O(1)!
    expect(getPendingMiniRacerBotPlayerId(state)).toBe('bot1');

    // Bot finishes slower at 19,200ms -> Human wins with LOWER finishMs!
    const botRes = applyMiniRacerAction(
      state,
      { type: 'FINISH_RACE', playerId: 'bot1', finishMs: 19200, bestLapMs: 6100 },
      rng
    );
    expect(botRes.ok).toBe(true);
    state = botRes.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(getPendingMiniRacerBotPlayerId(state)).toBeNull();

    // REMATCH resets cleanly
    const rematch = applyMiniRacerAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.players.every((p) => !p.finished && p.lapsCompleted === 0 && p.finishMs === null)).toBe(
      true
    );

    // Part B: Bot-vs-Bot completes cleanly using O(1) helper
    let botState = createInitialMiniRacerState(
      [
        { id: 'b1', name: 'Tay Đua Hồng', avatarId: 'fox', isBot: true },
        { id: 'b2', name: 'Tay Đua Xanh', avatarId: 'panda', isBot: true },
      ],
      undefined,
      rng
    );
    let steps = 0;
    while (botState.phase === 'playing' && steps < 10) {
      const pending = getPendingMiniRacerBotPlayerId(botState);
      const act = getNextMiniRacerBotAction(botState, rng);
      expect(pending).not.toBeNull();
      expect(act).not.toBeNull();
      expect(act!.playerId).toBe(pending);
      botState = applyMiniRacerAction(botState, act!, rng).state;
      steps += 1;
    }
    expect(botState.phase).toBe('game_over');
    expect(botState.winnerId).not.toBeNull();
    expect(getPendingMiniRacerBotPlayerId(botState)).toBeNull();
  });
});
