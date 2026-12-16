import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  GOLF_ARENA_H,
  GOLF_ARENA_W,
  GOLF_BALL_RADIUS,
  GOLF_COURSES,
  GOLF_CUP_RADIUS,
  GOLF_MARGIN,
  GOLF_TOTAL_HOLES,
  GOLF_TOTAL_PAR,
  applyMiniGolfAction,
  computeMiniGolfBotShot,
  computeMiniGolfSuggestedShot,
  createGolfHoleFrame,
  createInitialMiniGolfState,
  getMovingGateRect,
  getNextMiniGolfBotAction,
  getPendingMiniGolfBotPlayerId,
  shootGolfBall,
  stepGolfHoleFrame,
} from '../minigolf/index.js';

function createSeededRng(seed = 7101): RngProvider {
  let state = seed >>> 0;
  let nowTs = 1_760_000_000_000;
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

function pointNearRect(
  px: number,
  py: number,
  rect: { x: number; y: number; w: number; h: number },
  pad: number
): boolean {
  return (
    px >= rect.x - pad &&
    px <= rect.x + rect.w + pad &&
    py >= rect.y - pad &&
    py <= rect.y + rect.h + pad
  );
}

describe('Mini-Golf 60fps Engine & 6-Hole Courses (#71 minigolf)', () => {
  it('validates all 6 handcrafted holes have safe bounds, clear tee/cup, and valid features', () => {
    expect(GOLF_COURSES).toHaveLength(GOLF_TOTAL_HOLES);
    expect(GOLF_TOTAL_PAR).toBe(18);

    const expectedNames = [
      'Thảo Nguyên Khởi Đầu',
      'Khúc Cua Gỗ Sồi',
      'Hố Cát Hoàng Hôn',
      'Cối Xay Gió Đôi',
      'Cầu Vồng Tăng Tốc',
      'Đảo Kim Cương',
    ];

    for (let i = 0; i < GOLF_COURSES.length; i++) {
      const hole = GOLF_COURSES[i];
      expect(hole.index).toBe(i);
      expect(hole.name).toBe(expectedNames[i]);
      expect(hole.par).toBeGreaterThanOrEqual(2);
      expect(hole.par).toBeLessThanOrEqual(4);

      // Tee & Cup cleanly inside playable turf with comfortable margin
      const minX = GOLF_MARGIN + GOLF_CUP_RADIUS + 8;
      const maxX = GOLF_ARENA_W - GOLF_MARGIN - GOLF_CUP_RADIUS - 8;
      const minY = GOLF_MARGIN + GOLF_CUP_RADIUS + 8;
      const maxY = GOLF_ARENA_H - GOLF_MARGIN - GOLF_CUP_RADIUS - 8;

      expect(hole.tee.x).toBeGreaterThanOrEqual(minX);
      expect(hole.tee.x).toBeLessThanOrEqual(maxX);
      expect(hole.tee.y).toBeGreaterThanOrEqual(minY);
      expect(hole.tee.y).toBeLessThanOrEqual(maxY);

      expect(hole.cup.x).toBeGreaterThanOrEqual(minX);
      expect(hole.cup.x).toBeLessThanOrEqual(maxX);
      expect(hole.cup.y).toBeGreaterThanOrEqual(minY);
      expect(hole.cup.y).toBeLessThanOrEqual(maxY);

      // Distance between tee & cup is substantial
      expect(Math.hypot(hole.cup.x - hole.tee.x, hole.cup.y - hole.tee.y)).toBeGreaterThan(220);

      // Obstacles inside playable turf & clear of tee/cup
      for (const obs of hole.obstacles) {
        expect(obs.x).toBeGreaterThanOrEqual(GOLF_MARGIN);
        expect(obs.y).toBeGreaterThanOrEqual(GOLF_MARGIN);
        expect(obs.x + obs.w).toBeLessThanOrEqual(GOLF_ARENA_W - GOLF_MARGIN);
        expect(obs.y + obs.h).toBeLessThanOrEqual(GOLF_ARENA_H - GOLF_MARGIN);
        expect(pointNearRect(hole.tee.x, hole.tee.y, obs, GOLF_BALL_RADIUS + 4)).toBe(false);
        expect(pointNearRect(hole.cup.x, hole.cup.y, obs, GOLF_CUP_RADIUS + 4)).toBe(false);
      }

      // Moving gates stay inside playable turf across full oscillation & never hit tee/cup
      for (const gate of hole.movingGates) {
        for (let t = 0; t < 12; t++) {
          const r = getMovingGateRect(gate, t * 0.35);
          expect(r.x).toBeGreaterThanOrEqual(GOLF_MARGIN - 1);
          expect(r.y).toBeGreaterThanOrEqual(GOLF_MARGIN - 1);
          expect(r.x + r.w).toBeLessThanOrEqual(GOLF_ARENA_W - GOLF_MARGIN + 1);
          expect(r.y + r.h).toBeLessThanOrEqual(GOLF_ARENA_H - GOLF_MARGIN + 1);
          expect(pointNearRect(hole.tee.x, hole.tee.y, r, GOLF_BALL_RADIUS + 4)).toBe(false);
          expect(pointNearRect(hole.cup.x, hole.cup.y, r, GOLF_CUP_RADIUS + 4)).toBe(false);
        }
      }
    }

    // Special course features exist on their signature holes
    expect(GOLF_COURSES[2].sandTraps.length).toBeGreaterThan(0);
    expect(GOLF_COURSES[3].movingGates.length).toBeGreaterThan(0);
    expect(GOLF_COURSES[4].boostPads.length).toBeGreaterThan(0);
  });

  it('handles wall reflection, turf friction halt, sand drag, and boost pad acceleration', () => {
    // 1. Wall bounce + clean friction halt on Hole 1
    let frame = createGolfHoleFrame(0);
    frame = shootGolfBall(frame, 0, -460);
    expect(frame.moving).toBe(true);
    expect(frame.strokes).toBe(1);

    let sawBounce = false;
    for (let i = 0; i < 420 && frame.moving; i++) {
      frame = stepGolfHoleFrame(frame, 1 / 60);
      if (frame.events.some((e) => e.kind === 'bounce')) sawBounce = true;
      expect(frame.ballX).toBeGreaterThanOrEqual(GOLF_MARGIN + GOLF_BALL_RADIUS - 0.5);
      expect(frame.ballX).toBeLessThanOrEqual(GOLF_ARENA_W - GOLF_MARGIN - GOLF_BALL_RADIUS + 0.5);
      expect(frame.ballY).toBeGreaterThanOrEqual(GOLF_MARGIN + GOLF_BALL_RADIUS - 0.5);
      expect(frame.ballY).toBeLessThanOrEqual(GOLF_ARENA_H - GOLF_MARGIN - GOLF_BALL_RADIUS + 0.5);
    }
    expect(sawBounce).toBe(true);
    expect(frame.moving).toBe(false);
    expect(frame.ballVx).toBe(0);
    expect(frame.ballVy).toBe(0);

    // 2. Sand trap slows ball dramatically faster than open grass (Hole 3)
    const sandFrame0 = createGolfHoleFrame(2);
    const inSand = { ...sandFrame0, ballX: 300, ballY: 96 };
    const onGrass = { ...sandFrame0, ballX: 110, ballY: 220 };
    let fSand = shootGolfBall(inSand, 240, 0);
    let fGrass = shootGolfBall(onGrass, 240, 0);
    for (let i = 0; i < 15; i++) {
      fSand = stepGolfHoleFrame(fSand, 1 / 60);
      fGrass = stepGolfHoleFrame(fGrass, 1 / 60);
    }
    expect(Math.hypot(fSand.ballVx, fSand.ballVy)).toBeLessThan(
      Math.hypot(fGrass.ballVx, fGrass.ballVy) * 0.65
    );

    // 3. Boost pad rockets ball rightward on Hole 5
    let boostFrame = createGolfHoleFrame(4);
    boostFrame = { ...boostFrame, ballX: 205, ballY: 112 };
    boostFrame = shootGolfBall(boostFrame, 120, 0);
    let sawBoost = false;
    for (let i = 0; i < 20; i++) {
      boostFrame = stepGolfHoleFrame(boostFrame, 1 / 60);
      if (boostFrame.events.some((e) => e.kind === 'boost')) sawBoost = true;
    }
    expect(sawBoost).toBe(true);
    expect(boostFrame.ballVx).toBeGreaterThan(220);
  });

  it('sinks direct Hole-in-One on Hole 1 and enforces max 8 strokes cap cleanly', () => {
    // 1. Direct suggested putt on Hole 1 -> Hole-in-One!
    let frame = createGolfHoleFrame(0);
    const shot = computeMiniGolfSuggestedShot(frame);
    frame = shootGolfBall(frame, shot.vx, shot.vy);

    for (let i = 0; i < 360 && !frame.finished; i++) {
      frame = stepGolfHoleFrame(frame, 1 / 60);
    }
    expect(frame.sunk).toBe(true);
    expect(frame.finished).toBe(true);
    expect(frame.strokes).toBe(1);
    expect(frame.resultLabel).toBe('🦅 HOLE-IN-ONE!');
    expect(frame.resultTone).toBe('gold');

    // 2. Max 8 strokes cap finishes hole even when never reaching the cup
    let capped = createGolfHoleFrame(0, 8);
    for (let s = 0; s < 8 && !capped.finished; s++) {
      capped = shootGolfBall(capped, -60, 0);
      for (let t = 0; t < 240 && capped.moving; t++) {
        capped = stepGolfHoleFrame(capped, 1 / 60);
      }
    }
    expect(capped.strokes).toBe(8);
    expect(capped.sunk).toBe(false);
    expect(capped.finished).toBe(true);
  });

  it('runs full 2P & Bot-vs-Bot 6-hole scoring (lowest strokes wins), O(1) parity, and REMATCH', () => {
    const rng = createSeededRng(7199);

    // Part A: Human vs Bot O(1) parity & lowest-strokes victory
    let state = createInitialMiniGolfState(
      [
        { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'bot1', name: 'Bot Mèo', avatarId: 'cat', isBot: true },
      ],
      undefined,
      rng
    );

    // While human hasn't finished all 6 holes, dispatch O(1) pending bot MUST stay null!
    expect(getPendingMiniGolfBotPlayerId(state)).toBeNull();
    expect(getNextMiniGolfBotAction(state, rng)).toBeNull();

    // Human reports brilliant 6-hole scorecard: [1, 3, 2, 3, 2, 4] = 15 strokes (-3 under Par 18!)
    const p1Strokes = [1, 3, 2, 3, 2, 4];
    for (let h = 0; h < GOLF_TOTAL_HOLES; h++) {
      const res = applyMiniGolfAction(
        state,
        { type: 'REPORT_HOLE', playerId: 'p1', holeIndex: h, strokes: p1Strokes[h] },
        rng
      );
      expect(res.ok).toBe(true);
      state = res.state;
      if (h < GOLF_TOTAL_HOLES - 1) {
        expect(getPendingMiniGolfBotPlayerId(state)).toBeNull();
      }
    }

    expect(state.players[0].finished).toBe(true);
    expect(state.players[0].totalStrokes).toBe(15);
    expect(state.players[0].holesInOne).toBe(1);
    expect(state.players[0].relativeToPar).toBe(-3);

    // Now human is done -> pending bot triggers O(1)!
    expect(getPendingMiniGolfBotPlayerId(state)).toBe('bot1');

    // Bot reports 20 strokes -> p1 wins with LOWER total strokes (15 < 20)!
    const botFin = applyMiniGolfAction(
      state,
      { type: 'FINISH_COURSE', playerId: 'bot1', holeStrokes: [3, 4, 3, 3, 3, 4] },
      rng
    );
    expect(botFin.ok).toBe(true);
    state = botFin.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(state.scores.p1).toBe(15);
    expect(state.scores.bot1).toBe(20);
    expect(getPendingMiniGolfBotPlayerId(state)).toBeNull();

    // REMATCH resets cleanly
    const rematch = applyMiniGolfAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.winnerId).toBeNull();
    expect(rematch.state.players.every((p) => !p.finished && p.totalStrokes === 0)).toBe(true);

    // Part B: Bot-vs-Bot completes cleanly using getNextMiniGolfBotAction + live shot helper works
    let botState = createInitialMiniGolfState(
      [
        { id: 'b1', name: 'Bot 1', avatarId: 'fox', isBot: true },
        { id: 'b2', name: 'Bot 2', avatarId: 'panda', isBot: true },
      ],
      undefined,
      rng
    );

    let steps = 0;
    while (botState.phase === 'playing' && steps < 10) {
      const pending = getPendingMiniGolfBotPlayerId(botState);
      const act = getNextMiniGolfBotAction(botState, rng);
      expect(pending).not.toBeNull();
      expect(act).not.toBeNull();
      expect(act?.playerId).toBe(pending);
      const res = applyMiniGolfAction(botState, act!, rng);
      expect(res.ok).toBe(true);
      botState = res.state;
      steps += 1;
    }
    expect(botState.phase).toBe('game_over');
    expect(botState.winnerId).not.toBeNull();
    expect(getPendingMiniGolfBotPlayerId(botState)).toBeNull();

    // Verify live Bot shot generator produces finite shot on Hole 1
    const liveShot = computeMiniGolfBotShot(createGolfHoleFrame(0), 'normal', rng);
    expect(liveShot).not.toBeNull();
    expect(Number.isFinite(liveShot!.vx)).toBe(true);
    expect(Number.isFinite(liveShot!.vy)).toBe(true);
  });

  it('completes all 6 holes cleanly under max strokes using suggested-shot physics autopilot', () => {
    for (let h = 0; h < GOLF_TOTAL_HOLES; h++) {
      let frame = createGolfHoleFrame(h, 8);
      for (let attempt = 0; attempt < 8 && !frame.finished; attempt++) {
        // Wait briefly if a moving gate is blocking on Hole 4 or 6
        let waitTicks = 0;
        while (waitTicks < 180) {
          const botTry = computeMiniGolfBotShot(frame, 'hard', createSeededRng(7200 + h * 10 + attempt));
          if (botTry) break;
          frame = stepGolfHoleFrame(frame, 1 / 60);
          waitTicks++;
        }
        const shot = computeMiniGolfSuggestedShot(frame);
        frame = shootGolfBall(frame, shot.vx, shot.vy);
        for (let t = 0; t < 480 && frame.moving; t++) {
          frame = stepGolfHoleFrame(frame, 1 / 60);
        }
      }
      expect(frame.finished).toBe(true);
      expect(frame.sunk).toBe(true);
      expect(frame.strokes).toBeLessThanOrEqual(8);
    }
  });
});
