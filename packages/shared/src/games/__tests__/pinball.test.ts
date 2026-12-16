import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  PINBALL_LANE_DIVIDER_X,
  applyPinballAction,
  computePinballBotInput,
  createInitialPinballState,
  createPinballFrame,
  getNextPinballBotAction,
  getPendingPinballBotPlayerId,
  launchPinballBall,
  stepPinballFrame,
} from '../pinball/index.js';

function createSeededRng(seed = 8701): RngProvider {
  let state = seed >>> 0;
  let nowTs = 1_780_000_000_000;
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

describe('Cosmic Pinball 60fps Physics & Match Engine (#87 pinball)', () => {
  it('launches ball up plunger lane around top arch into main playfield and closes one-way gate', () => {
    const rng = createSeededRng(8702);
    let frame = createPinballFrame(3);
    expect(frame.inPlay).toBe(false);
    expect(frame.gateClosed).toBe(false);

    frame = launchPinballBall(frame, 0.92, rng);
    expect(frame.inPlay).toBe(true);
    expect(frame.ballVy).toBeLessThan(-800);

    let enteredMain = false;
    for (let i = 0; i < 120; i++) {
      frame = stepPinballFrame(frame, {}, 1 / 60, rng);
      if (frame.gateClosed && frame.ballX < PINBALL_LANE_DIVIDER_X) {
        enteredMain = true;
        break;
      }
    }
    expect(enteredMain).toBe(true);
    expect(frame.gateClosed).toBe(true);
  });

  it('bounces off pop bumpers awarding points x multiplier and levels up multiplier on 3 drop targets', () => {
    const rng = createSeededRng(8703);
    let frame = createPinballFrame(3);
    frame.inPlay = true;
    frame.gateClosed = true;
    frame.multiplier = 2;

    // Aim directly at bumper #1 (118, 178, r=24)
    frame.ballX = 118;
    frame.ballY = 138;
    frame.ballVx = 0;
    frame.ballVy = 260;

    let hitBumper = false;
    for (let i = 0; i < 20; i++) {
      frame = stepPinballFrame(frame, {}, 1 / 60, rng);
      if (frame.events.some((e) => e.kind === 'bumper')) {
        hitBumper = true;
        break;
      }
    }
    expect(hitBumper).toBe(true);
    expect(frame.score).toBeGreaterThanOrEqual(100); // 50 * 2
    expect(frame.bumperHits).toBeGreaterThanOrEqual(1);
    expect(frame.ballVy).toBeLessThan(0); // bounced sharply upward!

    // Clearing all 3 drop targets increments multiplier 2 -> 3 & resets targets
    frame.targets[0].hit = true;
    frame.targets[1].hit = true;
    frame.targets[2].hit = false;
    // Place ball grazing target #3 dynamically
    frame.ballX = frame.targets[2].x;
    frame.ballY = frame.targets[2].y + 20;
    frame.ballVx = 0;
    frame.ballVy = -180;

    let multUp = false;
    for (let i = 0; i < 20; i++) {
      frame = stepPinballFrame(frame, {}, 1 / 60, rng);
      if (frame.events.some((e) => e.kind === 'multiplier_up')) {
        multUp = true;
        break;
      }
    }
    expect(multUp).toBe(true);
    expect(frame.multiplier).toBe(3);
    expect(frame.targets.every((t) => !t.hit)).toBe(true);
  });

  it('launches ball upward on active flipper swing and decrements ballsLeft 3 -> 0 on center drain', () => {
    const rng = createSeededRng(8704);
    let frame = createPinballFrame(3);
    frame.inPlay = true;
    frame.gateClosed = true;

    // Position ball right above Left Flipper mid-blade (pivot 104,472) falling downward
    frame.ballX = 136;
    frame.ballY = 472;
    frame.ballVx = 10;
    frame.ballVy = 120;

    let flippedUp = false;
    for (let i = 0; i < 15; i++) {
      frame = stepPinballFrame(frame, { leftFlipper: true }, 1 / 60, rng);
      if (frame.events.some((e) => e.kind === 'flipper_hit') || frame.ballVy < -350) {
        flippedUp = true;
        break;
      }
    }
    expect(flippedUp).toBe(true);
    expect(frame.ballVy).toBeLessThan(-350);

    // Center drain 3 times -> ballsLeft 3 -> 2 -> 1 -> 0 & finished!
    let drainFrame = createPinballFrame(3);
    for (let b = 0; b < 3; b++) {
      drainFrame.inPlay = true;
      drainFrame.gateClosed = true;
      drainFrame.ballX = 174;
      drainFrame.ballY = 540;
      drainFrame.ballVx = 0;
      drainFrame.ballVy = 420;
      for (let t = 0; t < 20 && drainFrame.inPlay; t++) {
        drainFrame = stepPinballFrame(drainFrame, {}, 1 / 60, rng);
      }
    }
    expect(drainFrame.ballsLeft).toBe(0);
    expect(drainFrame.finished).toBe(true);
  });

  it('runs full 2P & Bot-vs-Bot match lifecycle with exact O(1) parity, Bot input & REMATCH', () => {
    const rng = createSeededRng(8705);

    // Verify Bot input launches plunger and activates flippers in zone
    const startFrame = createPinballFrame(3);
    expect(computePinballBotInput(startFrame, 'hard', rng).launch).toBe(true);

    let state = createInitialPinballState(
      [
        { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'bot1', name: 'Bot Mèo', avatarId: 'cat', isBot: true },
      ],
      undefined,
      rng
    );

    // While human is playing, O(1) pending bot MUST stay null!
    expect(getPendingPinballBotPlayerId(state)).toBeNull();
    expect(getNextPinballBotAction(state, rng)).toBeNull();

    state = applyPinballAction(
      state,
      { type: 'REPORT_SCORE', playerId: 'p1', score: 950, ballsLeft: 2, maxMultiplier: 2, bumperHits: 12 },
      rng
    ).state;
    expect(state.scores.p1).toBe(950);
    expect(getPendingPinballBotPlayerId(state)).toBeNull();

    state = applyPinballAction(
      state,
      { type: 'FINISH_GAME', playerId: 'p1', score: 2450, maxMultiplier: 3, bumperHits: 28 },
      rng
    ).state;
    expect(state.players[0].finished).toBe(true);
    expect(getPendingPinballBotPlayerId(state)).toBe('bot1');

    state = applyPinballAction(
      state,
      { type: 'FINISH_GAME', playerId: 'bot1', score: 1620, maxMultiplier: 2, bumperHits: 18 },
      rng
    ).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(getPendingPinballBotPlayerId(state)).toBeNull();

    const rematch = applyPinballAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.players.every((p) => !p.finished && p.score === 0 && p.ballsLeft === 3)).toBe(true);

    // Bot-vs-Bot completes cleanly using O(1) helper
    let botState = createInitialPinballState(
      [
        { id: 'b1', name: 'Pinball Hồng', avatarId: 'fox', isBot: true },
        { id: 'b2', name: 'Pinball Xanh', avatarId: 'panda', isBot: true },
      ],
      undefined,
      rng
    );
    let steps = 0;
    while (botState.phase === 'playing' && steps < 10) {
      const pending = getPendingPinballBotPlayerId(botState);
      const act = getNextPinballBotAction(botState, rng);
      expect(pending).not.toBeNull();
      expect(act).not.toBeNull();
      expect(act!.playerId).toBe(pending);
      botState = applyPinballAction(botState, act!, rng).state;
      steps += 1;
    }
    expect(botState.phase).toBe('game_over');
    expect(botState.winnerId).not.toBeNull();
    expect(getPendingPinballBotPlayerId(botState)).toBeNull();
  });

  it('guarantees launched Ball #1 scores off bumpers/targets and glides through inlanes without wedging', () => {
    for (let s = 0; s < 5; s++) {
      const rng = createSeededRng(8750 + s * 19);
      let frame = createPinballFrame(3);
      frame = launchPinballBall(frame, 0.94, rng);

      let maxY = 0;
      for (let t = 0; t < 600 && frame.inPlay; t++) {
        frame = stepPinballFrame(frame, {}, 1 / 60, rng);
        if (frame.ballY > maxY) maxY = frame.ballY;
      }

      // Every single launch hits bumpers/targets for score > 0 and reaches flippers/drains cleanly (never wedges!)
      expect(frame.score).toBeGreaterThan(0);
      expect(maxY).toBeGreaterThan(420);
      expect(frame.ballsLeft).toBe(2);
      expect(frame.inPlay).toBe(false);
    }

    // Direct drop down BOTH outer left (x=28) and right (x=320) inlanes reaches flippers smoothly (zero pinch!)
    for (const dropX of [28, 320]) {
      const rng = createSeededRng(8799);
      let laneFrame = createPinballFrame(3);
      laneFrame.inPlay = true;
      laneFrame.gateClosed = true;
      laneFrame.ballX = dropX;
      laneFrame.ballY = 300;
      laneFrame.ballVx = 0;
      laneFrame.ballVy = 120;

      let maxLaneY = 0;
      for (let t = 0; t < 240 && laneFrame.inPlay; t++) {
        laneFrame = stepPinballFrame(laneFrame, {}, 1 / 60, rng);
        if (laneFrame.ballY > maxLaneY) maxLaneY = laneFrame.ballY;
      }
      expect(maxLaneY).toBeGreaterThan(465);
      expect(laneFrame.ballsLeft).toBe(2);
    }
  });
});
