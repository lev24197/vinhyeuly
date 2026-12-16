import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  DOODLE_ARENA_W,
  DOODLE_BOUNCE_VY,
  DOODLE_JUMPER_RADIUS,
  DOODLE_POINTS_PER_METER,
  DOODLE_SPRING_VY,
  DOODLE_STAR_BONUS,
  applyDoodleJumpAction,
  computeDoodleJumpBotInput,
  createDoodleJumpFrame,
  createInitialDoodleJumpState,
  getNextDoodleJumpBotAction,
  getPendingDoodleJumpBotPlayerId,
  stepDoodleJumpFrame,
} from '../doodlejump/index.js';

function createTestRng(seed: number): RngProvider {
  let state = seed >>> 0;
  let tick = 1730000000000;
  return {
    nextFloat() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    },
    nextInt(maxExclusive: number) {
      return Math.floor(this.nextFloat() * maxExclusive);
    },
    now() {
      tick += 1000;
      return tick;
    },
  };
}

describe('doodlejump (Game #95 — 60fps Cloud-Hopper Endless Climber)', () => {
  it('handles solid bounce, golden super-spring launch, star pickup, and camera altitude rise', () => {
    let frame = createDoodleJumpFrame(45, 777);
    // Test clean solid bounce
    frame.platforms = [
      {
        id: 100,
        x: 220,
        y: 360,
        width: 90,
        height: 15,
        kind: 'solid',
        vx: 0,
        broken: false,
        springTriggered: false,
      },
      {
        id: 101,
        x: 220,
        y: 260,
        width: 90,
        height: 15,
        kind: 'spring',
        vx: 0,
        broken: false,
        springTriggered: false,
      },
    ];
    frame.stars = [
      {
        id: 102,
        x: 220,
        y: 120,
        radius: 12,
        collected: false,
        phase: 0,
      },
    ];
    frame.playerX = 220;
    frame.playerY = 360 - 7.5 - DOODLE_JUMPER_RADIUS - 3;
    frame.playerVy = 180;
    frame.cameraY = 0;

    frame = stepDoodleJumpFrame(frame, { steer: 0 }, 1 / 60);
    expect(frame.playerVy).toBeLessThan(-500);
    expect(frame.events.some((e) => e.kind === 'bounce')).toBe(true);

    // Now drop onto the golden spring pad at y=260
    frame.playerX = 220;
    frame.playerY = 260 - 7.5 - DOODLE_JUMPER_RADIUS - 3;
    frame.playerVy = 210;

    frame = stepDoodleJumpFrame(frame, { steer: 0 }, 1 / 60);
    expect(frame.events.some((e) => e.kind === 'spring')).toBe(true);
    expect(frame.springsHit).toBe(1);
    expect(frame.playerVy).toBeLessThan(DOODLE_SPRING_VY + 60);
    expect(frame.springBoostSec).toBeGreaterThan(0.5);

    // Step 45 frames upward — spring blasts through the Heart Star & raises camera cleanly!
    let sawStarEvent = false;
    for (let i = 0; i < 45; i++) {
      frame = stepDoodleJumpFrame(frame, { steer: 0 }, 1 / 60);
      if (frame.events.some((e) => e.kind === 'star')) sawStarEvent = true;
    }

    expect(sawStarEvent).toBe(true);
    expect(frame.starsCollected).toBe(1);
    expect(frame.coinBonus).toBe(DOODLE_STAR_BONUS);
    expect(frame.cameraY).toBeLessThan(-140);
    expect(frame.maxAltitudeMeters).toBeGreaterThanOrEqual(45);
    expect(frame.score).toBe(
      frame.maxAltitudeMeters * DOODLE_POINTS_PER_METER + frame.coinBonus
    );
  });

  it('wraps smoothly across left/right edges and vanishes fragile clouds after 1 bounce', () => {
    let frame = createDoodleJumpFrame(45, 999);
    // Start near left edge steering left -> wraps to right side!
    frame.playerX = 6;
    frame.playerY = 220;
    frame.playerVx = -320;
    frame.playerVy = -120;

    for (let i = 0; i < 5; i++) {
      frame = stepDoodleJumpFrame(frame, { steer: -1 }, 1 / 60);
    }
    expect(frame.playerX).toBeGreaterThan(DOODLE_ARENA_W - 60);

    // Steer right across right edge -> wraps back near left side!
    frame.playerX = DOODLE_ARENA_W - 5;
    frame.playerVx = 320;
    frame.playerVy = -120;
    for (let i = 0; i < 5; i++) {
      frame = stepDoodleJumpFrame(frame, { steer: 1 }, 1 / 60);
    }
    expect(frame.playerX).toBeLessThan(60);

    // Fragile cloud vanishes after exactly 1 bounce
    frame.platforms = [
      {
        id: 201,
        x: 220,
        y: 340,
        width: 90,
        height: 15,
        kind: 'fragile',
        vx: 0,
        broken: false,
        springTriggered: false,
      },
    ];
    frame.playerX = 220;
    frame.playerY = 340 - 7.5 - DOODLE_JUMPER_RADIUS - 3;
    frame.playerVx = 0;
    frame.playerVy = 180;

    frame = stepDoodleJumpFrame(frame, { steer: 0 }, 1 / 60);
    expect(frame.events.some((e) => e.kind === 'crack')).toBe(true);
    expect(frame.playerVy).toBeLessThan(DOODLE_BOUNCE_VY + 40);
    expect(frame.platforms.find((p) => p.id === 201)?.broken).toBe(true);

    // Second pass through same y=340 falls straight past the broken cloud without bouncing
    frame.playerX = 220;
    frame.playerY = 340 - 7.5 - DOODLE_JUMPER_RADIUS - 2;
    frame.playerVy = 260;
    for (let i = 0; i < 12; i++) {
      frame = stepDoodleJumpFrame(frame, { steer: 0 }, 1 / 60);
    }
    expect(frame.playerY).toBeGreaterThan(360);
    expect(frame.playerVy).toBeGreaterThan(350);
  });

  it('Bot autopilot climbs cleanly past 120m without instant fall, and falling below camera ends run', () => {
    for (const seed of [101, 2026, 9595]) {
      let frame = createDoodleJumpFrame(45, seed);
      for (let i = 0; i < 1200 && !frame.finished; i++) {
        const input = computeDoodleJumpBotInput(frame, 'normal');
        frame = stepDoodleJumpFrame(frame, input, 1 / 60);
      }
      expect(frame.maxAltitudeMeters).toBeGreaterThan(120);
      expect(frame.score).toBeGreaterThan(600);
      expect(frame.bounces).toBeGreaterThan(10);
    }

    // Verify falling below camera bottom ends run cleanly
    let fallFrame = createDoodleJumpFrame(45, 42);
    fallFrame.platforms = [];
    fallFrame.playerX = 220;
    fallFrame.playerY = 420;
    fallFrame.playerVy = 260;
    fallFrame.cameraY = 0;

    let sawFell = false;
    for (let i = 0; i < 60 && !fallFrame.finished; i++) {
      fallFrame = stepDoodleJumpFrame(fallFrame, { steer: 0 }, 1 / 60);
      if (fallFrame.events.some((e) => e.kind === 'fell')) sawFell = true;
    }
    expect(fallFrame.finished).toBe(true);
    expect(fallFrame.endReason).toBe('fell');
    expect(sawFell).toBe(true);
  });

  it('runs 2P & Bot-vs-Bot climbs with exact O(1) pending-bot parity and clean REMATCH', () => {
    const rng = createTestRng(2026095);
    let state = createInitialDoodleJumpState(
      [
        { id: 'human', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'bot', name: 'Bé Mèo Bot', avatarId: 'cat', isBot: true },
      ],
      { durationSec: 45 },
      rng
    );

    // While human is climbing, pending bot MUST be null
    expect(getPendingDoodleJumpBotPlayerId(state)).toBeNull();
    expect(getNextDoodleJumpBotAction(state, rng)).toBeNull();

    // Sync live progress for both players
    let res = applyDoodleJumpAction(
      state,
      {
        type: 'REPORT_SCORE',
        playerId: 'human',
        score: 1480,
        maxAltitudeMeters: 278,
        starsCollected: 3,
        springsHit: 4,
      },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.scores.human).toBe(1480);

    res = applyDoodleJumpAction(
      state,
      {
        type: 'REPORT_SCORE',
        playerId: 'bot',
        score: 1210,
        maxAltitudeMeters: 230,
        starsCollected: 2,
        springsHit: 3,
      },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;

    // Human finishes climb -> now Bot becomes pending!
    res = applyDoodleJumpAction(
      state,
      {
        type: 'FINISH_CLIMB',
        playerId: 'human',
        score: 1620,
        maxAltitudeMeters: 300,
        starsCollected: 4,
        springsHit: 5,
        endReason: 'timeout',
      },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('playing');
    expect(getPendingDoodleJumpBotPlayerId(state)).toBe('bot');

    const botAction = getNextDoodleJumpBotAction(state, rng);
    expect(botAction?.type).toBe('FINISH_CLIMB');
    expect(botAction?.playerId).toBe('bot');
    if (botAction?.type === 'FINISH_CLIMB') {
      expect(botAction.score).toBe(1210);
    }

    res = applyDoodleJumpAction(state, botAction!, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('human');
    expect(getPendingDoodleJumpBotPlayerId(state)).toBeNull();

    // REMATCH resets cleanly
    const prevSeed = state.seed;
    res = applyDoodleJumpAction(state, { type: 'REMATCH', playerId: 'human' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(2);
    expect(state.winnerId).toBeNull();
    expect(state.scores.human).toBe(0);
    expect(state.scores.bot).toBe(0);
    expect(state.seed).not.toBe(prevSeed);

    // Full Bot-vs-Bot match verifies exact O(1) parity on every step
    let bState = createInitialDoodleJumpState(
      [
        { id: 'b1', name: 'Bot 1', avatarId: 'bear', isBot: true },
        { id: 'b2', name: 'Bot 2', avatarId: 'cat', isBot: true },
      ],
      { durationSec: 45 },
      rng
    );
    for (let turn = 0; turn < 6 && bState.phase === 'playing'; turn++) {
      const pendingId = getPendingDoodleJumpBotPlayerId(bState);
      const act = getNextDoodleJumpBotAction(bState, rng);
      expect(pendingId).toBe(act?.playerId ?? null);
      if (!act) break;
      const step = applyDoodleJumpAction(bState, act, rng);
      expect(step.ok).toBe(true);
      bState = step.state;
    }
    expect(bState.phase).toBe('game_over');
    expect(bState.winnerId).not.toBeNull();
    expect(getPendingDoodleJumpBotPlayerId(bState)).toBeNull();
  });
});
