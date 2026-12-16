import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FLAPPY_DUEL_SETTINGS,
  FLAPPY_FLAP_VELOCITY,
  FLAPPY_HEART_COIN_BONUS,
  applyFlappyDuelAction,
  chooseFlappyBotFlap,
  createFlappyArenaFrame,
  createInitialFlappyDuelState,
  flapFlappyBird,
  getNextFlappyDuelBotAction,
  getPendingFlappyDuelBotPlayerId,
  stepFlappyArenaFrame,
} from '../flappyduel/index.js';

function makeSeededRng(seed = 123) {
  let s = seed >>> 0;
  let now = 1700000000000;
  return {
    nextFloat: () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    rollDie: () => 3,
    now: () => {
      now += 100;
      return now;
    },
  };
}

describe('Flappy Duel Engine, Physics & Bot AI', () => {
  it('generates identical deterministic pipe streams for the same seed and applies flap + gravity physics', () => {
    expect(DEFAULT_FLAPPY_DUEL_SETTINGS).toEqual({ targetWins: 2, targetPipes: 20 });

    const fA = createFlappyArenaFrame(2026, ['p1', 'p2'], 20);
    const fB = createFlappyArenaFrame(2026, ['p1', 'p2'], 20);
    expect(fA.pipes.map((p) => [p.x, p.gapY, p.hasCoin])).toEqual(
      fB.pipes.map((p) => [p.x, p.gapY, p.hasCoin])
    );

    // Flapping starts flight with crisp upward velocity
    let frame = flapFlappyBird(fA, 0);
    expect(frame.started).toBe(true);
    expect(frame.birds[0].vy).toBe(FLAPPY_FLAP_VELOCITY);

    // Without further flaps, gravity brings the bird smoothly to ground crash
    let sawCrash = false;
    for (let i = 0; i < 180; i += 1) {
      const res = stepFlappyArenaFrame(frame, 1 / 60);
      frame = res.frame;
      if (res.events.some((ev) => ev.type === 'crash' && ev.birdIndex === 0)) {
        sawCrash = true;
        break;
      }
    }
    expect(sawCrash).toBe(true);
    expect(frame.birds[0].alive).toBe(false);
    expect(frame.birds[0].crashReason).toBe('ground');
  });

  it('predictive hard bot clears pipes and collects golden Heart Coins cleanly', () => {
    let frame = createFlappyArenaFrame(777, ['botA', 'botB'], 12);
    frame = flapFlappyBird(frame, 0);
    frame = flapFlappyBird(frame, 1);

    let coinEvents = 0;
    let pipeEvents = 0;
    for (let tick = 0; tick < 60 * 14; tick += 1) {
      if (chooseFlappyBotFlap(frame, 'hard', 0)) {
        frame = flapFlappyBird(frame, 0);
      }
      if (chooseFlappyBotFlap(frame, 'hard', 1)) {
        frame = flapFlappyBird(frame, 1);
      }
      const res = stepFlappyArenaFrame(frame, 1 / 60);
      frame = res.frame;
      for (const ev of res.events) {
        if (ev.type === 'coin' && ev.birdIndex === 1) coinEvents += 1;
        if (ev.type === 'pipe_pass' && ev.birdIndex === 1) pipeEvents += 1;
      }
      if (frame.birds[1].pipesCleared >= 6) break;
    }

    expect(frame.birds[1].alive).toBe(true);
    expect(frame.birds[1].pipesCleared).toBeGreaterThanOrEqual(6);
    expect(pipeEvents).toBeGreaterThanOrEqual(6);
    expect(frame.birds[1].score).toBe(
      frame.birds[1].pipesCleared + frame.birds[1].coins * FLAPPY_HEART_COIN_BONUS
    );
    expect(coinEvents).toBe(frame.birds[1].coins);
  });

  it('detects pipe collision cleanly when bird flies into pipe obstacle', () => {
    let frame = createFlappyArenaFrame(999, ['p1', 'p2'], 20);
    frame = flapFlappyBird(frame, 0);
    // Position first pipe directly ahead with gap far away from bird so collision is guaranteed
    frame = {
      ...frame,
      birds: [
        { ...frame.birds[0], y: 24, vy: 0 },
        frame.birds[1],
      ],
      pipes: [
        {
          ...frame.pipes[0],
          x: 162,
          gapY: 260,
          gapHeight: 100,
        },
        ...frame.pipes.slice(1),
      ],
    };

    let pipeCrash = false;
    for (let i = 0; i < 30; i += 1) {
      const res = stepFlappyArenaFrame(frame, 1 / 60);
      frame = res.frame;
      if (res.events.some((ev) => ev.type === 'crash' && ev.birdIndex === 0)) {
        pipeCrash = frame.birds[0].crashReason === 'pipe';
        break;
      }
    }
    expect(pipeCrash).toBe(true);
  });

  it('handles REPORT_FLIGHT targetPipes win, PLAYER_CRASH KO, BO3 NEXT_ROUND, and REMATCH', () => {
    const rng = makeSeededRng(55);
    let state = createInitialFlappyDuelState(
      [
        { id: 'p1', name: 'Ly', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'p2', name: 'Vinh', avatarId: 'bunny', color: '#0EA5E9', isBot: false },
      ],
      { targetWins: 2, targetPipes: 10 },
      rng
    );

    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(1);

    // P1 clears 6 pipes + 2 Heart Coins (+10 pts)
    let res = applyFlappyDuelAction(
      state,
      { type: 'REPORT_FLIGHT', playerId: 'p1', pipesCleared: 6, coins: 2 },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.players[0].score).toBe(10);
    expect(state.players[0].bestScore).toBe(10);
    expect(state.phase).toBe('playing');

    // P1 reaches targetPipes (10) -> wins Round 1!
    res = applyFlappyDuelAction(
      state,
      { type: 'REPORT_FLIGHT', playerId: 'p1', pipesCleared: 10, coins: 3 },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('round_over');
    expect(state.roundWinnerId).toBe('p1');
    expect(state.players[0].wins).toBe(1);

    // NEXT_ROUND resets pipes/score/alive while preserving wins and bestScore
    const oldSeed = state.seed;
    res = applyFlappyDuelAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(2);
    expect(state.seed).not.toBe(oldSeed);
    expect(state.players[0].pipesCleared).toBe(0);
    expect(state.players[0].wins).toBe(1);
    expect(state.players[0].bestScore).toBe(16);

    // P2 crashes -> P1 wins Round 2 -> Match over!
    res = applyFlappyDuelAction(
      state,
      { type: 'PLAYER_CRASH', playerId: 'p2', pipesCleared: 4, coins: 1 },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(state.players[0].wins).toBe(2);
    expect(state.players[1].alive).toBe(false);

    // Invalid action after game_over fails cleanly
    expect(
      applyFlappyDuelAction(state, { type: 'REPORT_FLIGHT', playerId: 'p1', pipesCleared: 11 }, rng).ok
    ).toBe(false);

    // REMATCH resets match cleanly
    res = applyFlappyDuelAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(1);
    expect(state.winnerId).toBeNull();
    expect(state.players[0].wins).toBe(0);
    expect(state.players[1].alive).toBe(true);
  });

  it('satisfies O(1) getPendingFlappyDuelBotPlayerId and completes a full Bot-vs-Bot match cleanly', () => {
    const hvb = createInitialFlappyDuelState([
      { id: 'human', name: 'An', avatarId: 'peach', color: '#F43F5E', isBot: false },
      { id: 'bot1', name: 'Bot', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
    ]);
    expect(getPendingFlappyDuelBotPlayerId(hvb)).toBeNull();
    expect(getNextFlappyDuelBotAction(hvb)).toBeNull();

    const rng = makeSeededRng(42);
    let bvb = createInitialFlappyDuelState(
      [
        { id: 'bot-a', name: 'Chim Hồng', avatarId: 'peach', color: '#F43F5E', isBot: true },
        { id: 'bot-b', name: 'Chim Xanh', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
      ],
      { targetWins: 2, targetPipes: 12 },
      rng
    );
    expect(getPendingFlappyDuelBotPlayerId(bvb)).toBe('bot-a');

    let steps = 0;
    while (bvb.phase !== 'game_over' && steps < 120) {
      const act = getNextFlappyDuelBotAction(bvb, rng);
      expect(act).not.toBeNull();
      const applied = applyFlappyDuelAction(bvb, act!, rng);
      expect(applied.ok).toBe(true);
      bvb = applied.state;
      steps += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.winnerId).toBeTruthy();
    expect(getPendingFlappyDuelBotPlayerId(bvb)).toBeNull();
  });
});
