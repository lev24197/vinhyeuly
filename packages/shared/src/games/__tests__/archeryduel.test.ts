import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ARCHERY_DUEL_SETTINGS,
  applyArcheryDuelAction,
  createInitialArcheryDuelState,
  getNextArcheryDuelBotAction,
  getPendingArcheryDuelBotPlayerId,
  scoreArcheryOffsetY,
  simulateArrowTrajectory,
  solveOptimalArcheryShot,
} from '../archeryduel/index.js';

const PLAYERS_HUMAN_VS_BOT = [
  { id: 'p1', name: 'Anh Yêu', avatarId: 'bear', color: '#FB7185', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

const PLAYERS_BOT_VS_BOT = [
  { id: 'b1', name: 'Cung Thủ Hồng', avatarId: 'bear', color: '#FB7185', isBot: true },
  { id: 'b2', name: 'Cung Thủ Xanh', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

describe('Archery Duel 60fps (#60) ballistic physics, wind drift & Bot AI', () => {
  it('scores concentric Olympic rings accurately (10 Bullseye..1..0 Miss) and simulates wind drift', () => {
    expect(scoreArcheryOffsetY(0)).toBe(10);
    expect(scoreArcheryOffsetY(7.5)).toBe(10);
    expect(scoreArcheryOffsetY(12)).toBe(9);
    expect(scoreArcheryOffsetY(70)).toBe(1);
    expect(scoreArcheryOffsetY(80)).toBe(0);

    // Optimal shot hits exact 10-point Bullseye across calm, tailwind, and headwind!
    for (const windX of [-3.0, 0, 3.0]) {
      const opt = solveOptimalArcheryShot(windX, 12, 0.8);
      const traj = simulateArrowTrajectory(opt.aimAngleDeg, opt.power, windX, 12);
      expect(traj.hitTarget).toBe(true);
      expect(traj.pointsScored).toBe(10);
      expect(traj.isBullseye).toBe(true);
      expect(traj.points.length).toBeGreaterThan(10);
    }

    // Wind drift verification: same angle/power lands higher in tailwind than headwind!
    const headSim = simulateArrowTrajectory(14, 0.8, -3.2, 0);
    const tailSim = simulateArrowTrajectory(14, 0.8, 3.2, 0);
    expect(tailSim.landY).toBeLessThan(headSim.landY);
  });

  it('alternates 5 arrows per player, enforces turn order, crowns winner, and resets on REMATCH', () => {
    let state = createInitialArcheryDuelState(PLAYERS_HUMAN_VS_BOT);
    expect(state.phase).toBe('playing');
    expect(state.arrowsPerPlayer).toBe(DEFAULT_ARCHERY_DUEL_SETTINGS.arrowsPerPlayer);
    expect(getPendingArcheryDuelBotPlayerId(state)).toBeNull();

    // Out-of-turn shot rejected cleanly
    const wrongTurn = applyArcheryDuelAction(state, {
      type: 'FIRE_ARROW',
      playerId: 'p2',
      aimAngleDeg: 14,
      power: 0.8,
    });
    expect(wrongTurn.ok).toBe(false);

    // Play 5 alternating rounds (10 arrows total): P1 shoots exact Bullseyes, P2 Bot shoots!
    for (let i = 0; i < 5; i++) {
      const opt = solveOptimalArcheryShot(state.windX, state.targetYOffset, 0.8);
      const r1 = applyArcheryDuelAction(state, {
        type: 'FIRE_ARROW',
        playerId: 'p1',
        aimAngleDeg: opt.aimAngleDeg,
        power: opt.power,
      });
      expect(r1.ok).toBe(true);
      expect(r1.state.lastShot?.points).toBe(10);
      expect(r1.state.lastShot?.isBullseye).toBe(true);
      expect(getPendingArcheryDuelBotPlayerId(r1.state)).toBe('p2');

      const botAct = getNextArcheryDuelBotAction(r1.state);
      expect(botAct).not.toBeNull();
      const r2 = applyArcheryDuelAction(r1.state, botAct!);
      expect(r2.ok).toBe(true);
      state = r2.state;
    }

    expect(state.phase).toBe('game_over');
    expect(state.players[0].arrowsShot).toBe(5);
    expect(state.players[1].arrowsShot).toBe(5);
    expect(state.players[0].score).toBe(50);
    expect(state.players[0].bullseyes).toBe(5);
    expect(state.winnerId).toBe('p1');

    // Rematch resets cleanly
    const rematch = applyArcheryDuelAction(state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.winnerId).toBeNull();
    expect(rematch.state.players[0].score).toBe(0);
    expect(rematch.state.players[0].arrowsShot).toBe(0);
  });

  it('completes a full Bot-vs-Bot 5-arrow showdown with 0 stalls', () => {
    let state = createInitialArcheryDuelState(PLAYERS_BOT_VS_BOT);
    let steps = 0;
    while (state.phase !== 'game_over' && steps < 20) {
      const pending = getPendingArcheryDuelBotPlayerId(state);
      expect(pending).not.toBeNull();
      const action = getNextArcheryDuelBotAction(state);
      expect(action).not.toBeNull();
      const res = applyArcheryDuelAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }
    expect(state.phase).toBe('game_over');
    expect(steps).toBe(10);
    expect(state.winnerId).not.toBeNull();
  });
});
