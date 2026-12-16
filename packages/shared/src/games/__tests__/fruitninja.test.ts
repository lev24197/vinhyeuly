import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  FRUIT_ARENA_H,
  FRUIT_BASE_POINTS,
  FRUIT_GOLDEN_POINTS,
  applyFruitBladeSegment,
  applyFruitNinjaAction,
  computeFruitBotSlash,
  createFruitArenaFrame,
  createInitialFruitNinjaState,
  getNextFruitNinjaBotAction,
  getPendingFruitNinjaBotPlayerId,
  stepFruitArenaFrame,
} from '../fruitninja/index.js';

function createSeededRng(seed = 8301): RngProvider {
  let state = seed >>> 0;
  let nowTs = 1_775_000_000_000;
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

describe('Fruit Ninja 60fps Parabolic Slicing Engine (#83 fruitninja)', () => {
  it('spawns rhythmic fruit waves and moves fruits cleanly under gravity arcs', () => {
    const rng = createSeededRng(8302);
    let frame = createFruitArenaFrame(45, 3, rng);
    expect(frame.fruits.length).toBeGreaterThanOrEqual(2);
    expect(frame.waveCount).toBe(1);

    const startY = frame.fruits[0].y;
    const startVy = frame.fruits[0].vy;
    expect(startVy).toBeLessThan(0); // launched upward

    // Step 0.5s -> fruit rises smoothly while gravity reduces upward velocity
    for (let i = 0; i < 30; i++) {
      frame = stepFruitArenaFrame(frame, 1 / 60, rng);
    }
    expect(frame.fruits.length).toBeGreaterThan(0);
    expect(frame.fruits[0].y).toBeLessThan(startY);
    expect(frame.fruits[0].vy).toBeGreaterThan(startVy);
  });

  it('slices fruits into 2 rotating halves + juice droplets and awards 3-fruit Combo bonus', () => {
    const rng = createSeededRng(8303);
    const frame = createFruitArenaFrame(45, 3, rng);

    // Place 3 deterministic fruits + 1 golden star along y = 200 to test exact sweep + Combo!
    frame.fruits = [
      {
        id: 101,
        kind: 'watermelon',
        x: 180,
        y: 200,
        vx: 0,
        vy: -50,
        radius: 30,
        rotation: 0,
        vRot: 1,
        points: FRUIT_BASE_POINTS,
        sliced: false,
      },
      {
        id: 102,
        kind: 'orange',
        x: 300,
        y: 200,
        vx: 0,
        vy: -50,
        radius: 24,
        rotation: 0,
        vRot: -1,
        points: FRUIT_BASE_POINTS,
        sliced: false,
      },
      {
        id: 103,
        kind: 'golden_star',
        x: 420,
        y: 200,
        vx: 0,
        vy: -50,
        radius: 25,
        rotation: 0,
        vRot: 2,
        points: FRUIT_GOLDEN_POINTS,
        sliced: false,
      },
    ];

    const sliced = applyFruitBladeSegment(frame, 120, 200, 480, 200, rng);
    expect(sliced.fruits).toHaveLength(0);
    // 3 fruits -> 6 spinning halves (2 per fruit) + 24 juice droplets
    expect(sliced.halves).toHaveLength(6);
    expect(sliced.juice.length).toBeGreaterThanOrEqual(18);
    expect(sliced.slicedCount).toBe(3);
    expect(sliced.goldenCount).toBe(1);
    expect(sliced.maxCombo).toBe(3);
    // Score = 10 + 10 + 30 + Combo(3 * 10 = 30) = 80!
    expect(sliced.score).toBe(80);
    expect(sliced.events.some((e) => e.kind === 'combo' && e.comboCount === 3)).toBe(true);
    expect(sliced.events.some((e) => e.kind === 'slice_golden')).toBe(true);
  });

  it('deducts hearts on bomb slice, finishes at 0 lives or 0s, and bot dodges bombs', () => {
    const rng = createSeededRng(8304);
    let frame = createFruitArenaFrame(15, 2, rng);

    // Place a fruit beside a bomb and verify Bot slash avoids the bomb!
    frame.fruits = [
      {
        id: 201,
        kind: 'watermelon',
        x: 200,
        y: 180,
        vx: 0,
        vy: 0,
        radius: 30,
        rotation: 0,
        vRot: 0,
        points: FRUIT_BASE_POINTS,
        sliced: false,
      },
      {
        id: 202,
        kind: 'bomb',
        x: 460,
        y: 180,
        vx: 0,
        vy: 0,
        radius: 23,
        rotation: 0,
        vRot: 0,
        points: 0,
        sliced: false,
      },
    ];

    const botSlash = computeFruitBotSlash(frame, 'hard', rng);
    expect(botSlash).not.toBeNull();
    const afterBot = applyFruitBladeSegment(
      frame,
      botSlash!.x1,
      botSlash!.y1,
      botSlash!.x2,
      botSlash!.y2,
      rng
    );
    expect(afterBot.slicedCount).toBe(1);
    expect(afterBot.bombsHit).toBe(0);
    expect(afterBot.lives).toBe(2);

    // Explicitly slicing 2 bombs ends run cleanly with 0 lives
    frame.fruits = [
      {
        id: 301,
        kind: 'bomb',
        x: 220,
        y: 220,
        vx: 0,
        vy: 0,
        radius: 23,
        rotation: 0,
        vRot: 0,
        points: 0,
        sliced: false,
      },
      {
        id: 302,
        kind: 'bomb',
        x: 340,
        y: 220,
        vx: 0,
        vy: 0,
        radius: 23,
        rotation: 0,
        vRot: 0,
        points: 0,
        sliced: false,
      },
    ];
    const boom = applyFruitBladeSegment(frame, 180, 220, 400, 220, rng);
    expect(boom.lives).toBe(0);
    expect(boom.bombsHit).toBe(2);
    expect(boom.finished).toBe(true);

    // Stepping clock to 0 also finishes cleanly
    let timed = createFruitArenaFrame(15, 3, rng);
    timed.timeLeftSec = 0.02;
    timed = stepFruitArenaFrame(timed, 0.04, rng);
    expect(timed.timeLeftSec).toBe(0);
    expect(timed.finished).toBe(true);
    expect(timed.height).toBe(FRUIT_ARENA_H);
  });

  it('runs full 2P & Bot-vs-Bot match lifecycle with exact O(1) parity & REMATCH', () => {
    const rng = createSeededRng(8305);

    let state = createInitialFruitNinjaState(
      [
        { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'bot1', name: 'Bot Mèo', avatarId: 'cat', isBot: true },
      ],
      undefined,
      rng
    );

    // While human plays, O(1) pending bot MUST return null!
    expect(getPendingFruitNinjaBotPlayerId(state)).toBeNull();
    expect(getNextFruitNinjaBotAction(state, rng)).toBeNull();

    // Live REPORT_SCORE updates score without finishing match
    state = applyFruitNinjaAction(
      state,
      { type: 'REPORT_SCORE', playerId: 'p1', score: 180, slicedCount: 15, maxCombo: 3 },
      rng
    ).state;
    expect(state.scores.p1).toBe(180);
    expect(getPendingFruitNinjaBotPlayerId(state)).toBeNull();

    // Human finishes with 420 pts -> now pending bot activates O(1)!
    state = applyFruitNinjaAction(
      state,
      { type: 'FINISH_RUN', playerId: 'p1', score: 420, slicedCount: 34, goldenCount: 2, maxCombo: 4 },
      rng
    ).state;
    expect(state.players[0].finished).toBe(true);
    expect(getPendingFruitNinjaBotPlayerId(state)).toBe('bot1');

    // Bot finishes with 310 pts -> Human wins!
    state = applyFruitNinjaAction(
      state,
      { type: 'FINISH_RUN', playerId: 'bot1', score: 310, slicedCount: 26, goldenCount: 1, maxCombo: 3 },
      rng
    ).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(getPendingFruitNinjaBotPlayerId(state)).toBeNull();

    // REMATCH cleanly resets
    const rematch = applyFruitNinjaAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.players.every((p) => !p.finished && p.score === 0 && p.lives === 3)).toBe(true);

    // Bot-vs-Bot completes cleanly using O(1) helper
    let botState = createInitialFruitNinjaState(
      [
        { id: 'b1', name: 'Ninja Hồng', avatarId: 'fox', isBot: true },
        { id: 'b2', name: 'Ninja Xanh', avatarId: 'panda', isBot: true },
      ],
      undefined,
      rng
    );
    let steps = 0;
    while (botState.phase === 'playing' && steps < 10) {
      const pending = getPendingFruitNinjaBotPlayerId(botState);
      const act = getNextFruitNinjaBotAction(botState, rng);
      expect(pending).not.toBeNull();
      expect(act).not.toBeNull();
      expect(act!.playerId).toBe(pending);
      botState = applyFruitNinjaAction(botState, act!, rng).state;
      steps += 1;
    }
    expect(botState.phase).toBe('game_over');
    expect(botState.winnerId).not.toBeNull();
    expect(getPendingFruitNinjaBotPlayerId(botState)).toBeNull();
  });
});
