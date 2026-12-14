import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PONG_SETTINGS,
  PONG_BALL_RADIUS,
  PONG_CENTER_Y,
  PONG_LEFT_PADDLE_X,
  PONG_PADDLE_WIDTH,
  PONG_WIDTH,
  applyPongAction,
  computePongBotTargetY,
  createInitialPongFrame,
  createInitialPongState,
  getNextPongBotAction,
  getPongBotSpeed,
  stepPongFrame,
  type PongAction,
} from '../pong/index.js';

const twoPlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#38BDF8', isBot: true },
];

const twoBots = [
  { id: 'b1', name: 'Bot Trái', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'b2', name: 'Bot Phải', avatarId: 'cat', color: '#38BDF8', isBot: true },
];

describe('Bóng Bàn Neon 60fps (Pong) Physics & Engine', () => {
  it('accelerates ball with spin on paddle hit, increments rallyCount, and bounces cleanly off walls', () => {
    expect(DEFAULT_PONG_SETTINGS.targetScore).toBe(7);

    // Top wall bounce
    let frame = createInitialPongFrame('right', 0);
    frame.ball.x = 500;
    frame.ball.y = PONG_BALL_RADIUS + 3;
    frame.ball.vx = 400;
    frame.ball.vy = -420;
    const wallRes = stepPongFrame(frame, 0.016, PONG_CENTER_Y, PONG_CENTER_Y);
    expect(wallRes.wallHit).toBe(true);
    expect(wallRes.frame.ball.vy).toBeGreaterThan(0);

    // Paddle impact accelerates ball, adds spin, increments rallyCount!
    frame = createInitialPongFrame('left', 0, 0);
    frame.leftPaddle.y = 280;
    frame.ball.x = PONG_LEFT_PADDLE_X + PONG_PADDLE_WIDTH / 2 + PONG_BALL_RADIUS + 4;
    frame.ball.y = 305; // slightly below paddle center
    frame.ball.vx = -520;
    frame.ball.vy = 0;

    const initialSpeed = Math.hypot(frame.ball.vx, frame.ball.vy);
    const hitRes = stepPongFrame(frame, 0.016, 360, PONG_CENTER_Y);
    expect(hitRes.paddleHit).toBe('left');
    expect(hitRes.frame.rallyCount).toBe(1);
    expect(hitRes.frame.ball.vx).toBeGreaterThan(0);
    expect(Math.hypot(hitRes.frame.ball.vx, hitRes.frame.ball.vy)).toBeGreaterThan(initialSpeed);
    expect(Math.abs(hitRes.frame.ball.spin)).toBeGreaterThan(0);
  });

  it('detects goals on both ends and Bot AI intercepts incoming ball reliably', () => {
    // Ball exits right edge -> Left scores!
    let frame = createInitialPongFrame('right', 0, 0);
    frame.ball.x = PONG_WIDTH - 4;
    frame.ball.vx = 900;
    frame.ball.vy = 0;
    frame.rightPaddle.y = 80; // out of the way

    let scored: 'left' | 'right' | null = null;
    for (let i = 0; i < 6 && !scored; i++) {
      const res = stepPongFrame(frame, 0.016, PONG_CENTER_Y, 80);
      frame = res.frame;
      scored = res.scoredBy;
    }
    expect(scored).toBe('left');

    // Pro Bot intercepts incoming ball on right side!
    let botFrame = createInitialPongFrame('right', 0, 0.35);
    botFrame.ball.x = 500;
    botFrame.ball.y = 280;
    const botSpeed = getPongBotSpeed('pro');
    let botReturned = false;
    for (let f = 0; f < 90; f++) {
      const targetY = computePongBotTargetY(botFrame, 'right', 'pro');
      const res = stepPongFrame(botFrame, 1 / 60, PONG_CENTER_Y, targetY, {
        rightMaxSpeed: botSpeed,
      });
      botFrame = res.frame;
      if (res.paddleHit === 'right') {
        botReturned = true;
        break;
      }
    }
    expect(botReturned).toBe(true);
    expect(botFrame.ball.vx).toBeLessThan(0);
  });

  it('tracks sync_paddle, set_bot_level, score_goal to game_over, and Bot-vs-Bot stress match', () => {
    let state = createInitialPongState(twoPlayers, { targetScore: 5, botLevel: 'normal' });
    expect(state.phase).toBe('ready');

    state = applyPongAction(state, { type: 'start_match', playerId: 'vinh' }).state;
    expect(state.phase).toBe('playing');

    state = applyPongAction(state, { type: 'sync_paddle', playerId: 'vinh', y: 180 }).state;
    expect(state.paddleY.left).toBe(180);

    state = applyPongAction(state, { type: 'set_bot_level', playerId: 'vinh', botLevel: 'pro' }).state;
    expect(state.settings.botLevel).toBe('pro');

    // Unknown action safely rejected
    expect(
      applyPongAction(
        state,
        { type: 'invalid', playerId: 'vinh' } as unknown as PongAction
      ).ok
    ).toBe(false);

    // Pure Bot-vs-Bot stress completion (zero stalls!)
    let botState = createInitialPongState(twoBots, { targetScore: 7 });
    let steps = 0;
    while (botState.phase !== 'game_over' && steps < 40) {
      const action = getNextPongBotAction(botState);
      expect(action).not.toBeNull();
      const res = applyPongAction(botState, action!);
      expect(res.ok).toBe(true);
      botState = res.state;
      steps++;
    }
    expect(botState.phase).toBe('game_over');
    expect(botState.winnerId).toBeTruthy();
    expect(botState.bestRally).toBeGreaterThan(0);

    const reset = applyPongAction(botState, { type: 'reset_game', playerId: 'b1' }).state;
    expect(reset.phase).toBe('playing');
    expect(reset.roundNumber).toBe(1);
    expect(reset.scores).toEqual({ b1: 0, b2: 0 });
  });
});
