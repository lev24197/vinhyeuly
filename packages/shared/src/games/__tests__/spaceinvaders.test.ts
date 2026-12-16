import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SPACE_INVADERS_SETTINGS,
  SPACE_ALIEN_COLS,
  SPACE_ALIEN_ROWS,
  SPACE_TWIN_LASER_SEC,
  SPACE_UFO_POINTS,
  SPACE_WAVE_CLEAR_BONUS,
  applySpaceInvadersAction,
  computeSpaceBotInput,
  createInitialSpaceInvadersState,
  createSpaceArenaFrame,
  getNextSpaceInvadersBotAction,
  getPendingSpaceInvadersBotPlayerId,
  stepSpaceArenaFrame,
} from '../spaceinvaders/index.js';

const PLAYERS_HUMAN_VS_BOT = [
  { id: 'p1', name: 'Anh Yêu', avatarId: 'bear', color: '#FB7185', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

const PLAYERS_BOT_VS_BOT = [
  { id: 'b1', name: 'Phi Công Hồng', avatarId: 'bear', color: '#FB7185', isBot: true },
  { id: 'b2', name: 'Phi Công Xanh', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

describe('Space Invaders 60fps (#67) engine, waves, UFO Twin Laser & Bot AI', () => {
  it('spawns a 4x8 alien formation, 3 energy shields, and fires/destroys aliens with wave clear bonus', () => {
    let frame = createSpaceArenaFrame();
    expect(frame.durationSec).toBe(DEFAULT_SPACE_INVADERS_SETTINGS.durationSec);
    expect(frame.aliens).toHaveLength(SPACE_ALIEN_ROWS * SPACE_ALIEN_COLS);
    expect(frame.shields).toHaveLength(3);

    // Leave 1 single alien right above the player ship and fire straight into it!
    const targetAlien = { ...frame.aliens[0], x: frame.shipX, y: 340, alive: true };
    frame.aliens = [targetAlien];
    frame = stepSpaceArenaFrame(frame, { fire: true }, 1 / 60);
    expect(frame.bolts.some((b) => b.fromPlayer)).toBe(true);

    // Step until bolt hits alien -> wave clears (+100 bonus) and Wave 2 spawns 32 fresh aliens!
    for (let i = 0; i < 20 && frame.wave === 1; i++) {
      frame = stepSpaceArenaFrame(frame, {}, 1 / 60);
    }
    expect(frame.aliensDestroyed).toBe(1);
    expect(frame.wave).toBe(2);
    expect(frame.score).toBe(targetAlien.points + SPACE_UFO_POINTS * 0 + SPACE_WAVE_CLEAR_BONUS);
    expect(frame.aliens).toHaveLength(SPACE_ALIEN_ROWS * SPACE_ALIEN_COLS);
  });

  it('awards +50 on Golden UFO hit, drops Twin Laser powerup (7s), and fires twin bolts', () => {
    let frame = createSpaceArenaFrame();
    frame.ufo = { active: true, x: frame.shipX, y: 120, vx: 120, width: 52, height: 22 };
    frame.bolts = [{ id: 90, x: frame.shipX, y: 132, vy: -560, fromPlayer: true, twin: false }];

    frame = stepSpaceArenaFrame(frame, {}, 1 / 60);
    expect(frame.ufo.active).toBe(false);
    expect(frame.ufosHit).toBe(1);
    expect(frame.score).toBe(SPACE_UFO_POINTS);
    expect(frame.powerups).toHaveLength(1);

    // Catch powerup directly at ship -> activates 7s Twin Laser & fires 2 bolts at once!
    frame.powerups[0].x = frame.shipX;
    frame.powerups[0].y = frame.shipY - 6;
    frame = stepSpaceArenaFrame(frame, { fire: false }, 1 / 60);
    expect(frame.twinLaserSec).toBeCloseTo(SPACE_TWIN_LASER_SEC, 1);

    frame.fireCooldownSec = 0;
    frame = stepSpaceArenaFrame(frame, { fire: true }, 1 / 60);
    const twinBolts = frame.bolts.filter((b) => b.fromPlayer && b.twin);
    expect(twinBolts).toHaveLength(2);
  });

  it('absorbs enemy plasma on shields, decrements lives on ship hit, and runs Bot AI dodge', () => {
    let frame = createSpaceArenaFrame(45, 2);
    const shield = frame.shields[1];
    const initHp = shield.hp;
    // Plasma hits center shield
    frame.bolts = [{ id: 50, x: shield.x, y: shield.y - 6, vy: 260, fromPlayer: false, twin: false }];
    frame = stepSpaceArenaFrame(frame, {}, 1 / 60);
    expect(frame.shields[1].hp).toBe(initHp - 1);

    // Plasma hits player ship -> life lost!
    frame.bolts = [{ id: 51, x: frame.shipX, y: frame.shipY - 6, vy: 260, fromPlayer: false, twin: false }];
    frame = stepSpaceArenaFrame(frame, {}, 1 / 60);
    expect(frame.lives).toBe(1);

    // Bot AI actively steers away from an incoming bolt directly above ship
    frame.bolts = [{ id: 52, x: frame.shipX, y: frame.shipY - 60, vy: 250, fromPlayer: false, twin: false }];
    const botIn = computeSpaceBotInput(frame, 'hard');
    expect(Math.abs((botIn.targetShipX ?? frame.shipX) - frame.shipX)).toBeGreaterThan(2);
  });

  it('runs REPORT_SCORE, FINISH_MISSION, O(1) bot guard, winner crown, REMATCH, and Bot-vs-Bot', () => {
    let state = createInitialSpaceInvadersState(PLAYERS_HUMAN_VS_BOT);
    expect(state.phase).toBe('playing');
    expect(getPendingSpaceInvadersBotPlayerId(state)).toBeNull();

    const rep = applySpaceInvadersAction(state, {
      type: 'REPORT_SCORE',
      playerId: 'p1',
      score: 480,
      aliensDestroyed: 22,
      ufosHit: 1,
      wave: 2,
      lives: 3,
    });
    expect(rep.ok).toBe(true);
    expect(rep.state.scores.p1).toBe(480);

    const finH = applySpaceInvadersAction(rep.state, {
      type: 'FINISH_MISSION',
      playerId: 'p1',
      score: 820,
      aliensDestroyed: 36,
      ufosHit: 2,
      wave: 2,
    });
    expect(finH.state.phase).toBe('playing');
    expect(getPendingSpaceInvadersBotPlayerId(finH.state)).toBe('p2');

    const finB = applySpaceInvadersAction(finH.state, {
      type: 'FINISH_MISSION',
      playerId: 'p2',
      score: 640,
      aliensDestroyed: 30,
      ufosHit: 1,
      wave: 2,
    });
    expect(finB.state.phase).toBe('game_over');
    expect(finB.state.winnerId).toBe('p1');

    const rematch = applySpaceInvadersAction(finB.state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.scores.p1).toBe(0);

    // Full Bot-vs-Bot mission stress test
    let botState = createInitialSpaceInvadersState(PLAYERS_BOT_VS_BOT);
    let steps = 0;
    while (botState.phase !== 'game_over' && steps < 10) {
      const pending = getPendingSpaceInvadersBotPlayerId(botState);
      expect(pending).not.toBeNull();
      const action = getNextSpaceInvadersBotAction(botState);
      expect(action).not.toBeNull();
      const res = applySpaceInvadersAction(botState, action!);
      expect(res.ok).toBe(true);
      botState = res.state;
      steps++;
    }
    expect(botState.phase).toBe('game_over');
    expect(botState.winnerId).not.toBeNull();
  });
});
