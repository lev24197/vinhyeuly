import { describe, expect, it } from 'vitest';
import {
  AIR_HOCKEY_CENTER_X,
  AIR_HOCKEY_CENTER_Y,
  AIR_HOCKEY_HEIGHT,
  AIR_HOCKEY_PADDLE_RADIUS,
  AIR_HOCKEY_PUCK_RADIUS,
  AIR_HOCKEY_WIDTH,
  DEFAULT_AIR_HOCKEY_SETTINGS,
  applyAirHockeyAction,
  clampAirHockeyPaddleTarget,
  computeAirHockeyBotTarget,
  createInitialAirHockeyState,
  createInitialRinkState,
  getAirHockeyBotSpeed,
  stepAirHockeyPhysics,
} from '../index.js';

const twoPlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
];

describe('Air Hockey (Khúc Côn Cầu Bàn) Physics & Engine', () => {
  it('clamps paddles strictly to their respective halves and preserves top/bottom/end wall bounces', () => {
    // Left paddle cannot cross center line; right paddle cannot cross center line
    const leftClamped = clampAirHockeyPaddleTarget('left', { x: 900, y: -50 });
    expect(leftClamped.x).toBe(AIR_HOCKEY_CENTER_X - AIR_HOCKEY_PADDLE_RADIUS);
    expect(leftClamped.y).toBe(AIR_HOCKEY_PADDLE_RADIUS);

    const rightClamped = clampAirHockeyPaddleTarget('right', { x: 100, y: 900 });
    expect(rightClamped.x).toBe(AIR_HOCKEY_CENTER_X + AIR_HOCKEY_PADDLE_RADIUS);
    expect(rightClamped.y).toBe(AIR_HOCKEY_HEIGHT - AIR_HOCKEY_PADDLE_RADIUS);

    // Top wall bounce reverses vy and conserves most speed
    let rink = createInitialRinkState();
    rink.puck.x = 500;
    rink.puck.y = AIR_HOCKEY_PUCK_RADIUS + 4;
    rink.puck.vx = 180;
    rink.puck.vy = -420;

    const step = stepAirHockeyPhysics(rink, 0.016, null, null);
    expect(step.wallHit).toBe(true);
    expect(step.scoredBy).toBeNull();
    expect(step.rink.puck.vy).toBeGreaterThan(350);
    expect(step.rink.puck.y).toBeGreaterThanOrEqual(AIR_HOCKEY_PUCK_RADIUS);

    // Solid corner end-wall (outside goal mouth) bounces puck back into rink
    rink = createInitialRinkState();
    rink.puck.x = AIR_HOCKEY_WIDTH - AIR_HOCKEY_PUCK_RADIUS - 3;
    rink.puck.y = 70; // well above goal mouth [175..385]
    rink.puck.vx = 500;
    rink.puck.vy = 0;

    const endWallStep = stepAirHockeyPhysics(rink, 0.016, null, null);
    expect(endWallStep.wallHit).toBe(true);
    expect(endWallStep.scoredBy).toBeNull();
    expect(endWallStep.rink.puck.vx).toBeLessThan(-400);
  });

  it('transfers paddle velocity cleanly on elastic circle-circle impact', () => {
    const rink = createInitialRinkState();
    rink.leftPaddle.x = 340;
    rink.leftPaddle.y = 280;
    rink.puck.x = 405;
    rink.puck.y = 280;
    rink.puck.vx = 0;
    rink.puck.vy = 0;

    // Slam left paddle rightwards into stationary puck
    const res = stepAirHockeyPhysics(
      rink,
      0.016,
      { x: 430, y: 280 },
      { x: 875, y: 280 }
    );

    expect(res.paddleHit).toBe('left');
    expect(res.impactPoint).not.toBeNull();
    expect(res.rink.puck.vx).toBeGreaterThan(300);
    // Puck is cleanly separated outside paddle radius
    const dist = Math.hypot(
      res.rink.puck.x - res.rink.leftPaddle.x,
      res.rink.puck.y - res.rink.leftPaddle.y
    );
    expect(dist).toBeGreaterThanOrEqual(AIR_HOCKEY_PUCK_RADIUS + AIR_HOCKEY_PADDLE_RADIUS - 1);
  });

  it('detects goals cleanly on both left and right goal mouths without tunneling', () => {
    // Puck fired fast into RIGHT goal -> Left scores!
    let rink = createInitialRinkState();
    rink.puck.x = AIR_HOCKEY_WIDTH - 15;
    rink.puck.y = AIR_HOCKEY_CENTER_Y;
    rink.puck.vx = 950;
    rink.puck.vy = 0;

    let scored: 'left' | 'right' | null = null;
    for (let i = 0; i < 6 && !scored; i++) {
      const res = stepAirHockeyPhysics(rink, 0.016, null, null);
      rink = res.rink;
      scored = res.scoredBy;
    }
    expect(scored).toBe('left');

    // Puck fired fast into LEFT goal -> Right scores!
    rink = createInitialRinkState();
    rink.puck.x = 15;
    rink.puck.y = AIR_HOCKEY_CENTER_Y;
    rink.puck.vx = -950;
    rink.puck.vy = 0;

    scored = null;
    for (let i = 0; i < 6 && !scored; i++) {
      const res = stepAirHockeyPhysics(rink, 0.016, null, null);
      rink = res.rink;
      scored = res.scoredBy;
    }
    expect(scored).toBe('right');
  });

  it('Smart Bot AI guards crease defensively when puck is away and strikes when puck enters its half', () => {
    // 1. Puck on left half -> Right bot retreats to defend goal crease near x ~ 898
    const rinkDefend = createInitialRinkState();
    rinkDefend.puck.x = 220;
    rinkDefend.puck.y = 140;
    rinkDefend.puck.vx = -120;
    rinkDefend.puck.vy = 20;

    const defTarget = computeAirHockeyBotTarget(rinkDefend, 'right', 'normal');
    expect(defTarget.x).toBeGreaterThan(850);
    expect(defTarget.y).toBeGreaterThanOrEqual(175);
    expect(defTarget.y).toBeLessThanOrEqual(385);

    // 2. Puck enters right half -> Right bot moves forward to intercept/strike toward left goal
    let rinkAttack = createInitialRinkState();
    rinkAttack.puck.x = 680;
    rinkAttack.puck.y = 290;
    rinkAttack.puck.vx = 180;
    rinkAttack.puck.vy = 10;
    rinkAttack.rightPaddle.x = 860;
    rinkAttack.rightPaddle.y = 280;

    const atkTarget = computeAirHockeyBotTarget(rinkAttack, 'right', 'pro');
    expect(atkTarget.x).toBeLessThan(rinkAttack.rightPaddle.x);
    expect(Math.abs(atkTarget.y - rinkAttack.puck.y)).toBeLessThan(80);

    // Simulate 45 frames of pro Bot intercepting the puck -> hits puck back leftward!
    let botHit = false;
    const botSpeed = getAirHockeyBotSpeed('pro');
    for (let f = 0; f < 45; f++) {
      const t = computeAirHockeyBotTarget(rinkAttack, 'right', 'pro');
      const step = stepAirHockeyPhysics(rinkAttack, 1 / 60, null, t, { rightMaxSpeed: botSpeed });
      rinkAttack = step.rink;
      if (step.paddleHit === 'right') {
        botHit = true;
        break;
      }
    }
    expect(botHit).toBe(true);
    expect(rinkAttack.puck.vx).toBeLessThan(0);
  });

  it('tracks match goals to targetScore, crowns winner, and resets cleanly on REMATCH keeping roundWins', () => {
    let state = createInitialAirHockeyState(twoPlayers, { targetScore: 5, botLevel: 'normal' });
    expect(state.phase).toBe('ready');
    expect(DEFAULT_AIR_HOCKEY_SETTINGS.targetScore).toBe(7);

    state = applyAirHockeyAction(state, { type: 'START_MATCH', playerId: 'vinh' }).state;
    expect(state.phase).toBe('playing');

    // Score 4 for Vinh, 2 for Ly
    for (let i = 0; i < 4; i++) {
      const res = applyAirHockeyAction(state, {
        type: 'SCORE_GOAL',
        playerId: 'vinh',
        scorerId: 'vinh',
      });
      expect(res.ok).toBe(true);
      state = res.state;
      expect(state.serveToSide).toBe('right');
    }
    for (let i = 0; i < 2; i++) {
      state = applyAirHockeyAction(state, {
        type: 'SCORE_GOAL',
        playerId: 'vinh',
        scorerId: 'ly',
      }).state;
      expect(state.serveToSide).toBe('left');
    }
    expect(state.phase).toBe('playing');
    expect(state.scores).toEqual({ vinh: 4, ly: 2 });

    // 5th goal for Vinh wins!
    state = applyAirHockeyAction(state, {
      type: 'SCORE_GOAL',
      playerId: 'vinh',
      scorerId: 'vinh',
    }).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('vinh');
    expect(state.roundWins).toEqual({ vinh: 1, ly: 0 });

    // Further goals rejected after game_over
    expect(
      applyAirHockeyAction(state, { type: 'SCORE_GOAL', playerId: 'vinh', scorerId: 'ly' }).ok
    ).toBe(false);

    // REMATCH resets match goals to 0 while keeping cumulative roundWins!
    const rematchRes = applyAirHockeyAction(state, { type: 'REMATCH', playerId: 'vinh' });
    expect(rematchRes.ok).toBe(true);
    expect(rematchRes.state.phase).toBe('playing');
    expect(rematchRes.state.round).toBe(2);
    expect(rematchRes.state.scores).toEqual({ vinh: 0, ly: 0 });
    expect(rematchRes.state.roundWins).toEqual({ vinh: 1, ly: 0 });
    expect(rematchRes.state.winnerId).toBeNull();
  });
});
