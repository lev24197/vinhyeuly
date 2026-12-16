import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WHACK_A_MOLE_SETTINGS,
  WHACK_BOMB_PENALTY,
  WHACK_BURROW_COUNT,
  WHACK_FEVER_THRESHOLD_SEC,
  applyWhackAMoleAction,
  computeWhackHitPoints,
  createInitialWhackAMoleState,
  createWhackArenaFrame,
  getNextWhackAMoleBotAction,
  getPendingWhackAMoleBotPlayerId,
  hitWhackBurrow,
  stepWhackArenaFrame,
} from '../whackamole/index.js';

const PLAYERS_HUMAN_VS_BOT = [
  { id: 'p1', name: 'Anh Yêu', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#0EA5E9', isBot: true },
];

const PLAYERS_BOT_VS_BOT = [
  { id: 'b1', name: 'Bot Búa Hồng', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'b2', name: 'Bot Búa Xanh', avatarId: 'cat', color: '#0EA5E9', isBot: true },
];

describe('Whack-a-Mole 60fps engine, 9-burrow spawner, Fever x2 & Bot AI', () => {
  it('initializes 9 empty burrows and spawns moles smoothly over steps', () => {
    let frame = createWhackArenaFrame();
    expect(frame.durationSec).toBe(DEFAULT_WHACK_A_MOLE_SETTINGS.durationSec);
    expect(frame.burrows).toHaveLength(WHACK_BURROW_COUNT);
    expect(frame.feverActive).toBe(false);

    // Advance 600ms -> at least 1 mole spawns cleanly
    for (let i = 0; i < 12; i++) {
      frame = stepWhackArenaFrame(frame, 50);
    }
    const active = frame.burrows.filter((b) => b.mole !== null);
    expect(active.length).toBeGreaterThanOrEqual(1);
  });

  it('scores normal (+10 x combo), golden (+30 x combo), Fever x2, and bomb penalty (-20 + combo reset)', () => {
    expect(computeWhackHitPoints('normal', 1, false)).toBe(10);
    expect(computeWhackHitPoints('normal', 3, false)).toBe(30);
    expect(computeWhackHitPoints('golden', 2, false)).toBe(60);
    expect(computeWhackHitPoints('golden', 2, true)).toBe(120);
    expect(computeWhackHitPoints('bomb', 4, true)).toBe(-WHACK_BOMB_PENALTY);

    let frame = createWhackArenaFrame(45);
    // Inject 1 normal mole at burrow 0, 1 golden at burrow 4, 1 bomb at burrow 8
    frame.burrows[0] = { ...frame.burrows[0], mole: 'normal', phase: 'up', progress: 1, stayMs: 1000 };
    frame.burrows[4] = { ...frame.burrows[4], mole: 'golden', phase: 'up', progress: 1, stayMs: 1000 };
    frame.burrows[8] = { ...frame.burrows[8], mole: 'bomb', phase: 'up', progress: 1, stayMs: 1000 };

    // Hit normal -> combo 1 (+10)
    const r1 = hitWhackBurrow(frame, 0);
    expect(r1.hit).toBe(true);
    expect(r1.moleKind).toBe('normal');
    expect(r1.pointsDelta).toBe(10);
    expect(r1.combo).toBe(1);

    // Trigger Fever (final 12s) and hit golden -> combo 2 * 30 * 2 = +120!
    r1.frame.timeLeftSec = WHACK_FEVER_THRESHOLD_SEC - 1;
    r1.frame.feverActive = true;
    const r2 = hitWhackBurrow(r1.frame, 4);
    expect(r2.hit).toBe(true);
    expect(r2.moleKind).toBe('golden');
    expect(r2.pointsDelta).toBe(120);
    expect(r2.frame.score).toBe(130);
    expect(r2.frame.goldenHits).toBe(1);
    expect(r2.combo).toBe(2);

    // Hit bomb -> -20 and combo resets to 0
    const r3 = hitWhackBurrow(r2.frame, 8);
    expect(r3.hit).toBe(true);
    expect(r3.moleKind).toBe('bomb');
    expect(r3.pointsDelta).toBe(-20);
    expect(r3.combo).toBe(0);
    expect(r3.frame.score).toBe(110);
    expect(r3.frame.bombsHit).toBe(1);
  });

  it('activates Fever during final 12s and finishes arena cleanly when clock hits 0', () => {
    let frame = createWhackArenaFrame(15);
    // Advance 4 seconds -> timeLeft = 11s -> Fever active!
    for (let i = 0; i < 80; i++) {
      frame = stepWhackArenaFrame(frame, 50);
    }
    expect(frame.feverActive).toBe(true);
    expect(frame.finished).toBe(false);

    // Advance remaining 12 seconds -> finished cleanly
    for (let i = 0; i < 250 && !frame.finished; i++) {
      frame = stepWhackArenaFrame(frame, 50);
    }
    expect(frame.finished).toBe(true);
    expect(frame.timeLeftSec).toBe(0);
  });

  it('runs REPORT_SCORE, FINISH_ROUND, O(1) bot finish guard, winner detection, and REMATCH', () => {
    let state = createInitialWhackAMoleState(PLAYERS_HUMAN_VS_BOT);
    expect(state.phase).toBe('playing');
    // Live Human-vs-Bot playing -> bot engine yields null so 60fps canvas drives rival
    expect(getPendingWhackAMoleBotPlayerId(state)).toBeNull();
    expect(getNextWhackAMoleBotAction(state)).toBeNull();

    // Human reports mid-round score
    const rep = applyWhackAMoleAction(state, {
      type: 'REPORT_SCORE',
      playerId: 'p1',
      score: 340,
      hits: 14,
      goldenHits: 2,
      maxCombo: 6,
    });
    expect(rep.ok).toBe(true);
    expect(rep.state.players[0].score).toBe(340);
    expect(rep.state.scores.p1).toBe(340);

    // Human finishes round -> now Bot becomes pending cleanly!
    const finHuman = applyWhackAMoleAction(rep.state, {
      type: 'FINISH_ROUND',
      playerId: 'p1',
      score: 680,
      hits: 26,
      goldenHits: 5,
      maxCombo: 8,
    });
    expect(finHuman.state.phase).toBe('playing');
    expect(getPendingWhackAMoleBotPlayerId(finHuman.state)).toBe('p2');

    // Bot finishes with lower score -> p1 wins game_over!
    const finBot = applyWhackAMoleAction(finHuman.state, {
      type: 'FINISH_ROUND',
      playerId: 'p2',
      score: 490,
      hits: 20,
      goldenHits: 3,
      maxCombo: 5,
    });
    expect(finBot.state.phase).toBe('game_over');
    expect(finBot.state.winnerId).toBe('p1');

    // Rematch resets cleanly
    const rematch = applyWhackAMoleAction(finBot.state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.winnerId).toBeNull();
    expect(rematch.state.players[0].score).toBe(0);
    expect(rematch.state.players[0].finished).toBe(false);
  });

  it('completes a full Bot-vs-Bot match cleanly with 0 stalls', () => {
    let state = createInitialWhackAMoleState(PLAYERS_BOT_VS_BOT);
    let steps = 0;
    while (state.phase !== 'game_over' && steps < 10) {
      const pending = getPendingWhackAMoleBotPlayerId(state);
      expect(pending).not.toBeNull();
      const action = getNextWhackAMoleBotAction(state);
      expect(action).not.toBeNull();
      const res = applyWhackAMoleAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
  });
});
