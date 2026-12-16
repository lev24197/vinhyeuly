import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MINI_SOCCER_SETTINGS,
  MINI_SOCCER_CENTER_X,
  MINI_SOCCER_CENTER_Y,
  MINI_SOCCER_HEIGHT,
  MINI_SOCCER_WIDTH,
  applyMiniSoccerAction,
  computeMiniSoccerBotMove,
  createInitialMiniSoccerFrame,
  createInitialMiniSoccerState,
  getNextMiniSoccerBotAction,
  stepMiniSoccerPhysics,
} from '../minisoccer/index.js';

const PLAYERS_HUMAN_VS_BOT = [
  { id: 'p1', name: 'Anh Yêu', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#06B6D4', isBot: true },
];

const PLAYERS_BOT_VS_BOT = [
  { id: 'b1', name: 'Bot Đỏ', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'b2', name: 'Bot Xanh', avatarId: 'cat', color: '#06B6D4', isBot: true },
];

describe('Mini Soccer 60fps engine & physics', () => {
  it('initializes clean 2-player state with default settings', () => {
    const state = createInitialMiniSoccerState(PLAYERS_HUMAN_VS_BOT);
    expect(state.phase).toBe('playing');
    expect(state.settings.targetScore).toBe(DEFAULT_MINI_SOCCER_SETTINGS.targetScore);
    expect(state.settings.matchDurationSec).toBe(DEFAULT_MINI_SOCCER_SETTINGS.matchDurationSec);
    expect(state.players).toHaveLength(2);
    expect(state.players[0].side).toBe('left');
    expect(state.players[1].side).toBe('right');
    expect(state.scores.p1).toBe(0);
    expect(state.scores.p2).toBe(0);
    expect(state.winnerId).toBeNull();
  });

  it('scores goals, pauses for kickoff, resumes, wins at targetScore, and rematches cleanly', () => {
    let state = createInitialMiniSoccerState(PLAYERS_HUMAN_VS_BOT, { targetScore: 3 });

    // Goal 1 -> goal_pause
    const g1 = applyMiniSoccerAction(state, { type: 'SCORE_GOAL', playerId: 'p1', scorerSide: 'left' });
    expect(g1.ok).toBe(true);
    expect(g1.state.phase).toBe('goal_pause');
    expect(g1.state.players[0].goals).toBe(1);
    expect(g1.state.scores.p1).toBe(1);
    expect(g1.state.kickoffSide).toBe('right');
    expect(g1.state.scoreHistory).toHaveLength(1);

    // Bot helper resumes kickoff from goal_pause cleanly
    const botResume = getNextMiniSoccerBotAction(g1.state);
    expect(botResume).toEqual({ type: 'NEXT_KICKOFF', playerId: 'p2' });
    const resumed = applyMiniSoccerAction(g1.state, botResume!);
    expect(resumed.ok).toBe(true);
    expect(resumed.state.phase).toBe('playing');
    state = resumed.state;

    // Goal 2 & Goal 3 -> game_over winner p1
    state = applyMiniSoccerAction(state, { type: 'SCORE_GOAL', playerId: 'p1', scorerSide: 'left' }).state;
    state = applyMiniSoccerAction(state, { type: 'NEXT_KICKOFF', playerId: 'p1' }).state;
    const winRes = applyMiniSoccerAction(state, { type: 'SCORE_GOAL', playerId: 'p1', scorerSide: 'left' });
    expect(winRes.ok).toBe(true);
    expect(winRes.state.phase).toBe('game_over');
    expect(winRes.state.winnerId).toBe('p1');
    expect(winRes.state.scores.p1).toBe(3);

    // Rematch resets scores and increments roundNumber
    const rematch = applyMiniSoccerAction(winRes.state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.scores.p1).toBe(0);
    expect(rematch.state.scores.p2).toBe(0);
    expect(rematch.state.winnerId).toBeNull();
    expect(rematch.state.scoreHistory).toHaveLength(0);
  });

  it('handles FINISH_MATCH for time-up wins and draws cleanly', () => {
    const state = createInitialMiniSoccerState(PLAYERS_HUMAN_VS_BOT);
    const drawRes = applyMiniSoccerAction(state, {
      type: 'FINISH_MATCH',
      playerId: 'p1',
      winnerSide: 'draw',
    });
    expect(drawRes.ok).toBe(true);
    expect(drawRes.state.phase).toBe('game_over');
    expect(drawRes.state.winnerId).toBeNull();
    expect(drawRes.state.lastBanner).toContain('HÒA');
  });

  it('physics steps bounce off top/bottom walls, fire dash boost power kicks, collect heart powerup, and detect goals', () => {
    // 1. Wall bounce
    let frame = createInitialMiniSoccerFrame('left', 0);
    frame.ball.x = MINI_SOCCER_CENTER_X;
    frame.ball.y = 26;
    frame.ball.vx = 0;
    frame.ball.vy = -520;
    const wallStep = stepMiniSoccerPhysics(frame, 0.03, null, null);
    expect(wallStep.wallHit).toBe(true);
    expect(wallStep.frame.ball.vy).toBeGreaterThan(0);

    // 2. Dash boost & power kick
    frame = createInitialMiniSoccerFrame('left', 0);
    frame.leftPlayer.x = 450;
    frame.leftPlayer.y = MINI_SOCCER_CENTER_Y;
    frame.ball.x = 496;
    frame.ball.y = MINI_SOCCER_CENTER_Y;
    frame.ball.vx = 0;
    frame.ball.vy = 0;
    const dashStep = stepMiniSoccerPhysics(
      frame,
      0.016,
      { moveX: 1, moveY: 0, dash: true },
      null
    );
    expect(dashStep.dashTriggered).toBe('left');
    expect(dashStep.kickHit).toBe('left');
    expect(dashStep.frame.ball.vx).toBeGreaterThan(750);
    expect(dashStep.frame.leftPlayer.dashCooldown).toBeGreaterThan(1);

    // 3. Heart speedup powerup pickup
    frame = createInitialMiniSoccerFrame('left', 0);
    frame.powerup = { id: 99, x: 250, y: MINI_SOCCER_CENTER_Y, radius: 18, kind: 'heart_speed' };
    frame.leftPlayer.x = 240;
    frame.leftPlayer.y = MINI_SOCCER_CENTER_Y;
    const powerStep = stepMiniSoccerPhysics(frame, 0.016, { moveX: 1, moveY: 0 }, null);
    expect(powerStep.powerupCollectedBy).toBe('left');
    expect(powerStep.frame.powerup).toBeNull();
    expect(powerStep.frame.leftPlayer.speedBoostTimer).toBeGreaterThan(4);

    // 4. Right goal detection (left scores!)
    frame = createInitialMiniSoccerFrame('left', 0);
    frame.ball.x = MINI_SOCCER_WIDTH - 6;
    frame.ball.y = MINI_SOCCER_CENTER_Y;
    frame.ball.vx = 720;
    frame.ball.vy = 0;
    const goalStep = stepMiniSoccerPhysics(frame, 0.04, null, null);
    expect(goalStep.scoredBy).toBe('left');

    // 5. Bot 60fps AI returns finite target coordinates inside pitch
    const botMove = computeMiniSoccerBotMove(createInitialMiniSoccerFrame('right', 0), 'right', 'hard');
    expect(Number.isFinite(botMove.targetX)).toBe(true);
    expect(Number.isFinite(botMove.targetY)).toBe(true);
    expect(botMove.targetX!).toBeGreaterThanOrEqual(0);
    expect(botMove.targetX!).toBeLessThanOrEqual(MINI_SOCCER_WIDTH);
    expect(botMove.targetY!).toBeGreaterThanOrEqual(0);
    expect(botMove.targetY!).toBeLessThanOrEqual(MINI_SOCCER_HEIGHT);
  });

  it('completes a full Bot-vs-Bot simulation to game_over with 0 stalls', () => {
    let state = createInitialMiniSoccerState(PLAYERS_BOT_VS_BOT, { targetScore: 5 });
    let steps = 0;
    while (state.phase !== 'game_over' && steps < 40) {
      const action = getNextMiniSoccerBotAction(state);
      expect(action).not.toBeNull();
      const res = applyMiniSoccerAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
  });
});
