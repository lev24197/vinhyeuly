import { describe, expect, it } from 'vitest';
import {
  CATCHER_BOMB_PENALTY,
  CATCHER_CUPCAKE_PTS,
  CATCHER_FEVER_THRESHOLD_SEC,
  CATCHER_GOLDEN_HEART_PTS,
  CATCHER_STRAWBERRY_PTS,
  DEFAULT_HEART_CATCHER_SETTINGS,
  applyHeartCatcherAction,
  computeCatchItemPoints,
  computeCatcherBotTargetX,
  createCatcherArenaFrame,
  createInitialHeartCatcherState,
  getNextHeartCatcherBotAction,
  getPendingHeartCatcherBotPlayerId,
  stepCatcherArenaFrame,
} from '../heartcatcher/index.js';

const PLAYERS_HUMAN_VS_BOT = [
  { id: 'p1', name: 'Anh Yêu', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#0EA5E9', isBot: true },
];

const PLAYERS_BOT_VS_BOT = [
  { id: 'b1', name: 'Bot Bánh Hồng', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'b2', name: 'Bot Bánh Xanh', avatarId: 'cat', color: '#0EA5E9', isBot: true },
];

describe('Heart Catcher 60fps (#61) engine, falling physics, Fever x2 & Bot AI', () => {
  it('scores strawberry (+10), cupcake (+20), golden heart (+35), Fever x2, and bomb (-25 + combo reset)', () => {
    expect(computeCatchItemPoints('strawberry', false)).toBe(CATCHER_STRAWBERRY_PTS);
    expect(computeCatchItemPoints('cupcake', false)).toBe(CATCHER_CUPCAKE_PTS);
    expect(computeCatchItemPoints('golden_heart', false)).toBe(CATCHER_GOLDEN_HEART_PTS);
    expect(computeCatchItemPoints('golden_heart', true)).toBe(CATCHER_GOLDEN_HEART_PTS * 2);
    expect(computeCatchItemPoints('bomb', true)).toBe(-CATCHER_BOMB_PENALTY);

    let frame = createCatcherArenaFrame(45);
    expect(frame.durationSec).toBe(DEFAULT_HEART_CATCHER_SETTINGS.durationSec);
    // Drop a strawberry, a cupcake, and a golden heart directly into the basket
    frame.items = [
      { id: 1, kind: 'strawberry', x: frame.basketX, y: frame.basketY - 12, vy: 200, radius: 18, wobblePhase: 0 },
      { id: 2, kind: 'cupcake', x: frame.basketX, y: frame.basketY - 12, vy: 200, radius: 20, wobblePhase: 0 },
      { id: 3, kind: 'golden_heart', x: frame.basketX, y: frame.basketY - 12, vy: 200, radius: 20, wobblePhase: 0 },
    ];
    frame = stepCatcherArenaFrame(frame, {}, 1 / 60);
    expect(frame.score).toBe(65);
    expect(frame.caught).toBe(3);
    expect(frame.goldenHearts).toBe(1);
    expect(frame.combo).toBe(3);

    // Enter Fever x2 (final 12s) and catch golden heart (+70) then bomb (-25 & combo reset)
    frame.timeLeftSec = CATCHER_FEVER_THRESHOLD_SEC - 1;
    frame.items = [
      { id: 4, kind: 'golden_heart', x: frame.basketX, y: frame.basketY - 12, vy: 200, radius: 20, wobblePhase: 0 },
    ];
    frame = stepCatcherArenaFrame(frame, {}, 1 / 60);
    expect(frame.feverActive).toBe(true);
    expect(frame.score).toBe(135);
    expect(frame.combo).toBe(4);

    frame.items = [
      { id: 5, kind: 'bomb', x: frame.basketX, y: frame.basketY - 12, vy: 200, radius: 18, wobblePhase: 0 },
    ];
    frame = stepCatcherArenaFrame(frame, {}, 1 / 60);
    expect(frame.score).toBe(110);
    expect(frame.combo).toBe(0);
    expect(frame.bombsHit).toBe(1);
  });

  it('spawns items, activates Fever in final 12s, and steers Bot toward golden hearts away from bombs', () => {
    let frame = createCatcherArenaFrame(15);
    for (let i = 0; i < 90; i++) {
      frame = stepCatcherArenaFrame(frame, {}, 0.04);
    }
    expect(frame.feverActive).toBe(true);
    expect(frame.items.length).toBeGreaterThanOrEqual(1);

    // Bot prioritizes Golden Heart on the right side
    frame.basketX = 200;
    frame.items = [
      { id: 10, kind: 'golden_heart', x: 520, y: 260, vy: 220, radius: 20, wobblePhase: 0 },
    ];
    const targetX = computeCatcherBotTargetX(frame, 'hard');
    expect(targetX).toBeGreaterThan(frame.basketX);
  });

  it('runs REPORT_SCORE, FINISH_ROUND, O(1) bot finish guard, winner detection, and REMATCH', () => {
    let state = createInitialHeartCatcherState(PLAYERS_HUMAN_VS_BOT);
    expect(state.phase).toBe('playing');
    expect(getPendingHeartCatcherBotPlayerId(state)).toBeNull();

    const rep = applyHeartCatcherAction(state, {
      type: 'REPORT_SCORE',
      playerId: 'p1',
      score: 420,
      caught: 18,
      goldenHearts: 3,
      maxCombo: 9,
    });
    expect(rep.ok).toBe(true);
    expect(rep.state.scores.p1).toBe(420);

    const finHuman = applyHeartCatcherAction(rep.state, {
      type: 'FINISH_ROUND',
      playerId: 'p1',
      score: 790,
      caught: 30,
      goldenHearts: 6,
      maxCombo: 12,
    });
    expect(finHuman.state.phase).toBe('playing');
    expect(getPendingHeartCatcherBotPlayerId(finHuman.state)).toBe('p2');

    const finBot = applyHeartCatcherAction(finHuman.state, {
      type: 'FINISH_ROUND',
      playerId: 'p2',
      score: 640,
      caught: 25,
      goldenHearts: 4,
      maxCombo: 8,
    });
    expect(finBot.state.phase).toBe('game_over');
    expect(finBot.state.winnerId).toBe('p1');

    const rematch = applyHeartCatcherAction(finBot.state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.winnerId).toBeNull();
    expect(rematch.state.scores.p1).toBe(0);
  });

  it('completes a full Bot-vs-Bot match cleanly with 0 stalls', () => {
    let state = createInitialHeartCatcherState(PLAYERS_BOT_VS_BOT);
    let steps = 0;
    while (state.phase !== 'game_over' && steps < 10) {
      const pending = getPendingHeartCatcherBotPlayerId(state);
      expect(pending).not.toBeNull();
      const action = getNextHeartCatcherBotAction(state);
      expect(action).not.toBeNull();
      const res = applyHeartCatcherAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
  });
});
