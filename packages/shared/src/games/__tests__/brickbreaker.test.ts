import { describe, expect, it } from 'vitest';
import {
  BRICK_COLS,
  BRICK_HEART_BONUS_POINTS,
  BRICK_INITIAL_LIVES,
  BRICK_ROWS,
  BRICK_WAVE_CLEAR_BONUS,
  DEFAULT_BRICK_BREAKER_SETTINGS,
  PADDLE_WIDE_WIDTH,
  applyBrickBreakerAction,
  computeBrickBotTargetX,
  createBrickArenaFrame,
  createInitialBrickBreakerState,
  getNextBrickBreakerBotAction,
  getPendingBrickBreakerBotPlayerId,
  stepBrickArenaFrame,
} from '../brickbreaker/index.js';

const PLAYERS_HUMAN_VS_BOT = [
  { id: 'p1', name: 'Anh Yêu', avatarId: 'bear', color: '#FB7185', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

const PLAYERS_BOT_VS_BOT = [
  { id: 'b1', name: 'Bot Hồng', avatarId: 'bear', color: '#FB7185', isBot: true },
  { id: 'b2', name: 'Bot Xanh', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

describe('Brick Breaker Neon 60fps engine, Arkanoid physics, powerups & Bot AI', () => {
  it('builds a 6x8 brick wall with 1-hit & 2-hit steel bricks and launches/bounces ball cleanly', () => {
    let frame = createBrickArenaFrame(1);
    expect(frame.bricks).toHaveLength(BRICK_ROWS * BRICK_COLS);
    expect(frame.bricks.some((b) => b.maxHp === 2)).toBe(true);
    expect(frame.bricks.some((b) => b.heartBrick)).toBe(true);
    expect(frame.balls).toHaveLength(1);
    expect(frame.balls[0].stuckToPaddle).toBe(true);

    // Launch ball and step 5 frames -> ball travels upward
    frame = stepBrickArenaFrame(frame, { launch: true }, 1 / 60);
    expect(frame.balls[0].stuckToPaddle).toBe(false);
    const yAfterLaunch = frame.balls[0].y;
    for (let i = 0; i < 6; i++) {
      frame = stepBrickArenaFrame(frame, {}, 1 / 60);
    }
    expect(frame.balls[0].y).toBeLessThan(yAfterLaunch);
  });

  it('breaks bricks, resolves multiball/wide/heart powerups, and awards wave clear bonus', () => {
    let frame = createBrickArenaFrame(1);
    // Keep only 1 single 1-HP brick directly above paddle and fire ball straight into it!
    const singleBrick = frame.bricks.find((b) => b.hp === 1)!;
    frame.bricks = [{ ...singleBrick, x: 280, y: 200, w: 80, h: 24, hp: 1, maxHp: 1 }];
    frame.balls = [{ id: 99, x: 320, y: 230, vx: 0, vy: -380, radius: 8, stuckToPaddle: false }];

    // Step until brick breaks -> triggers wave_clear (+200 bonus) and spawns wave 2 (48 bricks)!
    for (let i = 0; i < 4 && frame.wave === 1; i++) {
      frame = stepBrickArenaFrame(frame, {}, 1 / 60);
    }
    expect(frame.bricksBroken).toBe(1);
    expect(frame.wave).toBe(2);
    expect(frame.score).toBeGreaterThanOrEqual(singleBrick.points + BRICK_WAVE_CLEAR_BONUS);
    expect(frame.bricks).toHaveLength(BRICK_ROWS * BRICK_COLS);

    // Catch all 3 powerup kinds directly on paddle
    frame.balls[0].stuckToPaddle = false;
    frame.balls[0].vx = 120;
    frame.balls[0].vy = -360;
    frame.balls[0].y = 300;
    frame.lives = 2;
    const scoreBefore = frame.score;
    frame.powerups = [
      { id: 201, kind: 'multiball', x: frame.paddleX, y: frame.paddleY - 4, vy: 140 },
      { id: 202, kind: 'wide', x: frame.paddleX, y: frame.paddleY - 4, vy: 140 },
      { id: 203, kind: 'heart_bonus', x: frame.paddleX, y: frame.paddleY - 4, vy: 140 },
    ];
    frame = stepBrickArenaFrame(frame, {}, 1 / 60);
    expect(frame.balls.length).toBeGreaterThanOrEqual(3);
    expect(frame.paddleWidth).toBe(PADDLE_WIDE_WIDTH);
    expect(frame.lives).toBe(3);
    expect(frame.score).toBe(scoreBefore + BRICK_HEART_BONUS_POINTS);
  });

  it('decrements lives when ball falls out and marks alive=false at 0 lives', () => {
    let frame = createBrickArenaFrame(1);
    frame.lives = 1;
    frame.balls = [{ id: 10, x: 100, y: frame.height + 8, vx: 0, vy: 300, radius: 8, stuckToPaddle: false }];

    frame = stepBrickArenaFrame(frame, {}, 1 / 60);
    expect(frame.lives).toBe(0);
    expect(frame.alive).toBe(false);
    expect(frame.events.some((e) => e.kind === 'life_lost')).toBe(true);
  });

  it('runs BO3 state machine (REPORT_PROGRESS targetScore win, PLAYER_LOST_LIVES, NEXT_ROUND, REMATCH)', () => {
    let state = createInitialBrickBreakerState(PLAYERS_HUMAN_VS_BOT);
    expect(state.phase).toBe('playing');
    expect(state.settings.targetScore).toBe(DEFAULT_BRICK_BREAKER_SETTINGS.targetScore);
    expect(getPendingBrickBreakerBotPlayerId(state)).toBeNull();

    // P1 hits targetScore -> wins Round 1 (1-0) -> round_over
    const r1 = applyBrickBreakerAction(state, {
      type: 'REPORT_PROGRESS',
      playerId: 'p1',
      score: DEFAULT_BRICK_BREAKER_SETTINGS.targetScore,
      bricksBroken: 42,
      lives: 3,
    });
    expect(r1.ok).toBe(true);
    expect(r1.state.phase).toBe('round_over');
    expect(r1.state.players[0].wins).toBe(1);
    expect(r1.state.scores.p1).toBe(1);
    expect(getPendingBrickBreakerBotPlayerId(r1.state)).toBe('p2');

    // Bot helper resumes NEXT_ROUND cleanly
    const nextAct = getNextBrickBreakerBotAction(r1.state);
    expect(nextAct).toEqual({ type: 'NEXT_ROUND', playerId: 'p2' });
    state = applyBrickBreakerAction(r1.state, nextAct!).state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(2);
    expect(state.players[0].lives).toBe(BRICK_INITIAL_LIVES);

    // P2 loses all lives -> P1 wins Round 2 (2-0) -> game_over!
    const r2 = applyBrickBreakerAction(state, {
      type: 'PLAYER_LOST_LIVES',
      playerId: 'p2',
      score: 520,
    });
    expect(r2.ok).toBe(true);
    expect(r2.state.phase).toBe('game_over');
    expect(r2.state.winnerId).toBe('p1');

    // Rematch resets cleanly
    const rematch = applyBrickBreakerAction(r2.state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(1);
    expect(rematch.state.winnerId).toBeNull();
    expect(rematch.state.scores.p1).toBe(0);
  });

  it('tracks ball smoothly in Bot paddle AI and completes Bot-vs-Bot match cleanly', () => {
    const frame = createBrickArenaFrame(1);
    frame.balls = [{ id: 1, x: 520, y: 320, vx: 60, vy: 280, radius: 8, stuckToPaddle: false }];
    const targetX = computeBrickBotTargetX(frame, 'hard', 0);
    expect(targetX).toBeGreaterThan(frame.paddleX);

    let state = createInitialBrickBreakerState(PLAYERS_BOT_VS_BOT, { targetWins: 2 });
    let steps = 0;
    while (state.phase !== 'game_over' && steps < 20) {
      const pending = getPendingBrickBreakerBotPlayerId(state);
      expect(pending).not.toBeNull();
      const action = getNextBrickBreakerBotAction(state);
      expect(action).not.toBeNull();
      const res = applyBrickBreakerAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
  });
});
