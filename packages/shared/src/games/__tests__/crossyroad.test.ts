import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  CROSSY_POINTS_PER_ROW,
  CROSSY_STAR_BONUS,
  applyCrossyRoadAction,
  colToCrossyX,
  computeCrossyBotHop,
  createCrossyFrame,
  createInitialCrossyRoadState,
  getNextCrossyRoadBotAction,
  getPendingCrossyRoadBotPlayerId,
  hopCrossyPlayer,
  stepCrossyFrame,
} from '../crossyroad/index.js';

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

describe('crossyroad (Game #99 — 60fps Lane-Hopping Traffic & River Crossing)', () => {
  it('spawns grass, road, and river lanes procedurally with guaranteed crossable safe gaps', () => {
    let frame = createCrossyFrame(45, 992026);
    // Advance camera to generate rows up to 35+
    frame.cameraRow = 20;
    frame = stepCrossyFrame(frame, 1 / 60);

    const kinds = new Set(frame.lanes.map((l) => l.kind));
    expect(kinds.has('grass')).toBe(true);
    expect(kinds.has('road')).toBe(true);
    expect(kinds.has('river')).toBe(true);

    for (const lane of frame.lanes) {
      if (lane.kind === 'grass') {
        expect(lane.treeCols.length).toBeLessThanOrEqual(4);
      } else if (lane.kind === 'road') {
        expect(lane.vehicles.length).toBeGreaterThanOrEqual(2);
        const spacing = lane.loopSpan / lane.vehicles.length;
        for (const veh of lane.vehicles) {
          expect(spacing - veh.width).toBeGreaterThanOrEqual(140);
        }
      } else if (lane.kind === 'river') {
        expect(lane.logs.length).toBeGreaterThanOrEqual(2);
        const spacing = lane.loopSpan / lane.logs.length;
        for (const lg of lane.logs) {
          expect(lg.width / spacing).toBeGreaterThanOrEqual(0.5);
          expect(spacing - lg.width).toBeLessThanOrEqual(120);
        }
      }
    }
  });

  it('handles forward hop scoring, star pickup, car collision, river log riding, and water splash', () => {
    // 1. Forward hop + Heart Star pickup
    let frame = createCrossyFrame(45, 555);
    frame.stars = [
      {
        id: 900,
        row: 1,
        col: 5,
        x: colToCrossyX(5),
        collected: false,
        phase: 0,
      },
    ];
    frame = hopCrossyPlayer(frame, 'up');
    let sawStar = false;
    for (let i = 0; i < 12; i++) {
      frame = stepCrossyFrame(frame, 1 / 60);
      if (frame.events.some((e) => e.kind === 'star')) sawStar = true;
    }
    expect(frame.hopping).toBe(false);
    expect(frame.maxForwardRow).toBe(1);
    expect(sawStar).toBe(true);
    expect(frame.starsCollected).toBe(1);
    expect(frame.score).toBe(CROSSY_POINTS_PER_ROW + CROSSY_STAR_BONUS);

    // 2. Car collision on road lane
    let crashFrame = createCrossyFrame(45, 111);
    crashFrame.playerRow = 2;
    crashFrame.playerX = 260;
    crashFrame.lanes = [
      {
        row: 2,
        kind: 'road',
        speed: 90,
        loopSpan: 720,
        treeCols: [],
        vehicles: [{ id: 1, x: 256, width: 64, style: 'taxi', color: '#FACC15' }],
        logs: [],
      },
    ];
    crashFrame = stepCrossyFrame(crashFrame, 1 / 60);
    expect(crashFrame.finished).toBe(true);
    expect(crashFrame.endReason).toBe('crash');
    expect(crashFrame.events.some((e) => e.kind === 'crash')).toBe(true);

    // 3. River log riding carries player horizontally cleanly
    let riverFrame = createCrossyFrame(45, 222);
    riverFrame.playerRow = 3;
    riverFrame.playerX = 220;
    riverFrame.lanes = [
      {
        row: 3,
        kind: 'river',
        speed: 60,
        loopSpan: 720,
        treeCols: [],
        vehicles: [],
        logs: [{ id: 2, x: 220, width: 140 }],
      },
    ];
    for (let i = 0; i < 30; i++) {
      riverFrame = stepCrossyFrame(riverFrame, 1 / 60);
    }
    expect(riverFrame.finished).toBe(false);
    expect(riverFrame.playerX).toBeCloseTo(250, 0);

    // 4. Water splash when no log supports player on river lane
    let splashFrame = createCrossyFrame(45, 333);
    splashFrame.playerRow = 3;
    splashFrame.playerX = 260;
    splashFrame.lanes = [
      {
        row: 3,
        kind: 'river',
        speed: 60,
        loopSpan: 720,
        treeCols: [],
        vehicles: [],
        logs: [{ id: 3, x: 60, width: 120 }],
      },
    ];
    splashFrame = stepCrossyFrame(splashFrame, 1 / 60);
    expect(splashFrame.finished).toBe(true);
    expect(splashFrame.endReason).toBe('water');
    expect(splashFrame.events.some((e) => e.kind === 'splash')).toBe(true);
  });

  it('Bot autopilot crosses at least 8 lanes cleanly without instant crash across multiple seeds', () => {
    for (const seed of [101, 2026, 9999]) {
      let frame = createCrossyFrame(45, seed);
      for (let i = 0; i < 1500 && !frame.finished; i++) {
        const hopDir = computeCrossyBotHop(frame, 'normal');
        if (hopDir) {
          frame = hopCrossyPlayer(frame, hopDir);
        }
        frame = stepCrossyFrame(frame, 1 / 60);
      }
      expect(frame.maxForwardRow).toBeGreaterThanOrEqual(8);
      expect(frame.score).toBeGreaterThanOrEqual(80);
    }
  });

  it('runs 2P & Bot-vs-Bot crossings with exact O(1) pending-bot parity and clean REMATCH', () => {
    const rng = createTestRng(2026099);
    let state = createInitialCrossyRoadState(
      [
        { id: 'human', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'bot', name: 'Bé Mèo Bot', avatarId: 'cat', isBot: true },
      ],
      { durationSec: 45 },
      rng
    );

    // While human is crossing, pending bot MUST be null
    expect(getPendingCrossyRoadBotPlayerId(state)).toBeNull();
    expect(getNextCrossyRoadBotAction(state, rng)).toBeNull();

    // Sync live progress
    let res = applyCrossyRoadAction(
      state,
      { type: 'REPORT_SCORE', playerId: 'human', score: 260, maxRow: 22, starsCollected: 2 },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.scores.human).toBe(260);

    res = applyCrossyRoadAction(
      state,
      { type: 'REPORT_SCORE', playerId: 'bot', score: 210, maxRow: 19, starsCollected: 1 },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;

    // Human finishes -> Bot becomes pending!
    res = applyCrossyRoadAction(
      state,
      {
        type: 'FINISH_CROSSING',
        playerId: 'human',
        score: 300,
        maxRow: 26,
        starsCollected: 2,
        endReason: 'timeout',
      },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('playing');
    expect(getPendingCrossyRoadBotPlayerId(state)).toBe('bot');

    const botAction = getNextCrossyRoadBotAction(state, rng);
    expect(botAction?.type).toBe('FINISH_CROSSING');
    expect(botAction?.playerId).toBe('bot');
    if (botAction?.type === 'FINISH_CROSSING') {
      expect(botAction.score).toBe(210);
    }

    res = applyCrossyRoadAction(state, botAction!, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('human');
    expect(getPendingCrossyRoadBotPlayerId(state)).toBeNull();

    // REMATCH resets cleanly
    const prevSeed = state.seed;
    res = applyCrossyRoadAction(state, { type: 'REMATCH', playerId: 'human' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(2);
    expect(state.winnerId).toBeNull();
    expect(state.scores.human).toBe(0);
    expect(state.scores.bot).toBe(0);
    expect(state.seed).not.toBe(prevSeed);

    // Full Bot-vs-Bot match verifies exact O(1) parity on every step
    let bState = createInitialCrossyRoadState(
      [
        { id: 'b1', name: 'Bot 1', avatarId: 'bear', isBot: true },
        { id: 'b2', name: 'Bot 2', avatarId: 'cat', isBot: true },
      ],
      { durationSec: 45 },
      rng
    );
    for (let turn = 0; turn < 6 && bState.phase === 'playing'; turn++) {
      const pendingId = getPendingCrossyRoadBotPlayerId(bState);
      const act = getNextCrossyRoadBotAction(bState, rng);
      expect(pendingId).toBe(act?.playerId ?? null);
      if (!act) break;
      const step = applyCrossyRoadAction(bState, act, rng);
      expect(step.ok).toBe(true);
      bState = step.state;
    }
    expect(bState.phase).toBe('game_over');
    expect(bState.winnerId).not.toBeNull();
    expect(getPendingCrossyRoadBotPlayerId(bState)).toBeNull();
  });
});
