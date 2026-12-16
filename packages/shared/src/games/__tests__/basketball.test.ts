import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  HOOPS_BASE_HOOP_X,
  applyBasketballAction,
  computeBasketballBotShot,
  computeRecommendedBasketballShot,
  createBasketballFrame,
  createInitialBasketballState,
  getNextBasketballBotAction,
  getPendingBasketballBotPlayerId,
  shootBasketball,
  stepBasketballFrame,
} from '../basketball/index.js';

function createSeededRng(seed = 9101): RngProvider {
  let state = seed >>> 0;
  let nowTs = 1_785_000_000_000;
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

describe('Arcade Basketball 60fps Hoops Engine (#91 basketball)', () => {
  it('launches a spinning basketball along a gravity parabola cleanly', () => {
    let frame = createBasketballFrame(45);
    expect(frame.inFlight).toBe(false);

    frame = shootBasketball(frame, 410, -520);
    expect(frame.inFlight).toBe(true);
    expect(frame.ballVy).toBeLessThan(-450);

    const startY = frame.ballY;
    const startVy = frame.ballVy;
    for (let i = 0; i < 20; i++) {
      frame = stepBasketballFrame(frame, 1 / 60);
    }
    expect(frame.ballX).toBeGreaterThan(frame.shooterX + 100);
    expect(frame.ballY).toBeLessThan(startY);
    expect(frame.ballVy).toBeGreaterThan(startVy); // gravity pulling down
  });

  it('scores +3 Swish, activates hoop sway at streak >= 3, and awards +6 on 5th Money Ball', () => {
    let frame = createBasketballFrame(45);

    // Sink 5 consecutive recommended Swish shots (shots 1..4 = +3 each, shot 5 Money Ball = +6 => 18 total!)
    let swishEvents = 0;
    let sawMoneyBallSwish = false;
    let sawSway = false;

    for (let shotNum = 1; shotNum <= 5; shotNum++) {
      expect(frame.shotIndex).toBe(shotNum);
      expect(frame.isMoneyBall).toBe(shotNum === 5);

      const rec = computeRecommendedBasketballShot(frame);
      frame = shootBasketball(frame, rec.vx, rec.vy);

      for (let t = 0; t < 180 && frame.inFlight; t++) {
        frame = stepBasketballFrame(frame, 1 / 60);
        if (Math.abs(frame.hoopX - HOOPS_BASE_HOOP_X) > 2) sawSway = true;
        for (const ev of frame.events) {
          if (ev.kind === 'swish') {
            swishEvents += 1;
            expect(frame.netWaveSec).toBeGreaterThan(0.5);
            if (ev.isMoneyBall) {
              sawMoneyBallSwish = true;
              expect(ev.points).toBe(6);
            }
          }
        }
      }
      expect(frame.inFlight).toBe(false);
    }

    expect(swishEvents).toBe(5);
    expect(sawMoneyBallSwish).toBe(true);
    expect(sawSway).toBe(true);
    expect(frame.streak).toBe(5);
    expect(frame.swishes).toBe(5);
    expect(frame.score).toBe(18);
  });

  it('handles rim/backboard collisions, miss streak reset, and 0s clock finish', () => {
    let frame = createBasketballFrame(15);
    frame.streak = 3;

    // Airball short shot -> hits floor, resets streak to 0, reloads next ball cleanly!
    frame = shootBasketball(frame, 200, -180);
    let sawMiss = false;
    for (let t = 0; t < 180 && frame.inFlight; t++) {
      frame = stepBasketballFrame(frame, 1 / 60);
      if (frame.events.some((e) => e.kind === 'miss')) sawMiss = true;
    }
    expect(sawMiss).toBe(true);
    expect(frame.streak).toBe(0);
    expect(frame.inFlight).toBe(false);
    expect(frame.shotIndex).toBe(2);

    // Direct shot hitting glass backboard rebounds backward cleanly
    let boardFrame = createBasketballFrame(15);
    boardFrame.inFlight = true;
    boardFrame.ballX = 562;
    boardFrame.ballY = 140;
    boardFrame.ballVx = 380;
    boardFrame.ballVy = 0;
    let sawBoard = false;
    for (let t = 0; t < 20; t++) {
      boardFrame = stepBasketballFrame(boardFrame, 1 / 60);
      if (boardFrame.events.some((e) => e.kind === 'backboard')) {
        sawBoard = true;
        break;
      }
    }
    expect(sawBoard).toBe(true);
    expect(boardFrame.ballVx).toBeLessThan(0);

    // Clock hitting 0 finishes shootout cleanly
    let endFrame = createBasketballFrame(15);
    endFrame.timeLeftSec = 0.02;
    endFrame = stepBasketballFrame(endFrame, 0.04);
    expect(endFrame.timeLeftSec).toBe(0);
    expect(endFrame.finished).toBe(true);
  });

  it('runs full 2P & Bot-vs-Bot 45s shootout with exact O(1) parity, Bot shot & REMATCH', () => {
    const rng = createSeededRng(9105);

    const botShot = computeBasketballBotShot(createBasketballFrame(45), 'normal', rng);
    expect(botShot).not.toBeNull();
    expect(botShot!.vx).toBeGreaterThan(150);
    expect(botShot!.vy).toBeLessThan(-200);

    let state = createInitialBasketballState(
      [
        { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'bot1', name: 'Bot Mèo', avatarId: 'cat', isBot: true },
      ],
      undefined,
      rng
    );

    // While human shoots, O(1) pending bot MUST stay null!
    expect(getPendingBasketballBotPlayerId(state)).toBeNull();
    expect(getNextBasketballBotAction(state, rng)).toBeNull();

    state = applyBasketballAction(
      state,
      { type: 'REPORT_SCORE', playerId: 'p1', score: 21, madeShots: 7, swishes: 5, maxStreak: 4 },
      rng
    ).state;
    expect(state.scores.p1).toBe(21);
    expect(getPendingBasketballBotPlayerId(state)).toBeNull();

    state = applyBasketballAction(
      state,
      { type: 'FINISH_SHOOTOUT', playerId: 'p1', score: 39, madeShots: 13, swishes: 9, maxStreak: 6 },
      rng
    ).state;
    expect(state.players[0].finished).toBe(true);
    expect(getPendingBasketballBotPlayerId(state)).toBe('bot1');

    state = applyBasketballAction(
      state,
      { type: 'FINISH_SHOOTOUT', playerId: 'bot1', score: 31, madeShots: 11, swishes: 6, maxStreak: 3 },
      rng
    ).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(getPendingBasketballBotPlayerId(state)).toBeNull();

    const rematch = applyBasketballAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.players.every((p) => !p.finished && p.score === 0)).toBe(true);

    // Bot-vs-Bot completes cleanly using O(1) helper
    let botState = createInitialBasketballState(
      [
        { id: 'b1', name: 'Xạ Thủ Hồng', avatarId: 'fox', isBot: true },
        { id: 'b2', name: 'Xạ Thủ Xanh', avatarId: 'panda', isBot: true },
      ],
      undefined,
      rng
    );
    let steps = 0;
    while (botState.phase === 'playing' && steps < 10) {
      const pending = getPendingBasketballBotPlayerId(botState);
      const act = getNextBasketballBotAction(botState, rng);
      expect(pending).not.toBeNull();
      expect(act).not.toBeNull();
      expect(act!.playerId).toBe(pending);
      botState = applyBasketballAction(botState, act!, rng).state;
      steps += 1;
    }
    expect(botState.phase).toBe('game_over');
    expect(botState.winnerId).not.toBeNull();
    expect(getPendingBasketballBotPlayerId(botState)).toBeNull();
  });
});
