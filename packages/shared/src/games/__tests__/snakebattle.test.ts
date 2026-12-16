import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SNAKE_BATTLE_SETTINGS,
  SNAKE_STAR_POINTS,
  SNAKE_STAR_SHIELD_MS,
  SNAKE_STRAWBERRY_POINTS,
  applySnakeBattleAction,
  chooseSnakeBotDirection,
  createInitialSnakeArenaFrame,
  createInitialSnakeBattleState,
  getNextSnakeBattleBotAction,
  getPendingSnakeBattleBotPlayerId,
  stepSnakeArenaFrame,
} from '../snakebattle/index.js';

const PLAYERS_HUMAN_VS_BOT = [
  { id: 'p1', name: 'Anh Yêu', avatarId: 'bear', color: '#FB7185', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

const PLAYERS_BOT_VS_BOT = [
  { id: 'b1', name: 'Rắn Hồng Bot', avatarId: 'bear', color: '#FB7185', isBot: true },
  { id: 'b2', name: 'Rắn Xanh Bot', avatarId: 'cat', color: '#22D3EE', isBot: true },
];

describe('Snake Battle 60fps engine, arena simulation & Bot AI', () => {
  it('initializes a 28x18 arena with symmetric snakes, ignores 180-degree reverse, and grows on strawberry', () => {
    const frame = createInitialSnakeArenaFrame();
    expect(frame.cols).toBe(DEFAULT_SNAKE_BATTLE_SETTINGS.gridCols);
    expect(frame.rows).toBe(DEFAULT_SNAKE_BATTLE_SETTINGS.gridRows);
    expect(frame.snakes.rose.segments).toHaveLength(4);
    expect(frame.snakes.cyan.segments).toHaveLength(4);
    expect(frame.snakes.rose.dir).toBe('right');
    expect(frame.snakes.cyan.dir).toBe('left');

    // Place a strawberry directly in front of Rose snake
    const roseHead = frame.snakes.rose.segments[0];
    frame.foods = [{ id: 99, x: roseHead.x + 1, y: roseHead.y, kind: 'strawberry', ttlTicks: -1 }];

    // Attempt illegal 180-degree reverse ('left') -> must continue 'right' and eat strawberry!
    const next = stepSnakeArenaFrame(frame, { rose: 'left', cyan: 'left' }, 115);
    expect(next.snakes.rose.dir).toBe('right');
    expect(next.snakes.rose.score).toBe(SNAKE_STRAWBERRY_POINTS);
    expect(next.snakes.rose.segments).toHaveLength(5);
    expect(next.events.some((e) => e.kind === 'eat_strawberry' && e.side === 'rose')).toBe(true);
  });

  it('grants +25 pts and 3s shield on golden star, protecting snake from wall & body KOs', () => {
    const frame = createInitialSnakeArenaFrame();
    const roseHead = frame.snakes.rose.segments[0];
    frame.foods = [{ id: 55, x: roseHead.x + 1, y: roseHead.y, kind: 'star', ttlTicks: 30 }];

    const afterStar = stepSnakeArenaFrame(frame, { rose: 'right', cyan: 'up' }, 115);
    expect(afterStar.snakes.rose.score).toBe(SNAKE_STAR_POINTS);
    expect(afterStar.snakes.rose.shieldMs).toBe(SNAKE_STAR_SHIELD_MS);
    expect(afterStar.events.some((e) => e.kind === 'eat_star' && e.side === 'rose')).toBe(true);

    // Move Rose to top edge facing up with active shield -> wraps safely instead of dying!
    afterStar.snakes.rose.segments = [
      { x: 5, y: 0 },
      { x: 5, y: 1 },
      { x: 5, y: 2 },
      { x: 5, y: 3 },
    ];
    afterStar.snakes.rose.dir = 'up';
    const wrapped = stepSnakeArenaFrame(afterStar, { rose: 'up', cyan: 'up' }, 115);
    expect(wrapped.roundOver).toBe(false);
    expect(wrapped.snakes.rose.alive).toBe(true);
    expect(wrapped.snakes.rose.segments[0]).toEqual({ x: 5, y: frame.rows - 1 });
    expect(wrapped.events.some((e) => e.kind === 'shield_save' && e.side === 'rose')).toBe(true);
  });

  it('eliminates unshielded wall/body collisions and resolves head-to-head tiebreaker by length', () => {
    // 1. Wall KO
    const wallFrame = createInitialSnakeArenaFrame();
    wallFrame.snakes.rose.segments = [
      { x: 0, y: 5 },
      { x: 1, y: 5 },
      { x: 2, y: 5 },
      { x: 3, y: 5 },
    ];
    wallFrame.snakes.rose.dir = 'left';
    const afterWall = stepSnakeArenaFrame(wallFrame, { rose: 'left', cyan: 'down' }, 115);
    expect(afterWall.roundOver).toBe(true);
    expect(afterWall.winnerSide).toBe('cyan');
    expect(afterWall.snakes.rose.alive).toBe(false);

    // 2. Head-to-head tiebreaker by length (Rose length 6 vs Cyan length 4 -> Rose wins!)
    const h2h = createInitialSnakeArenaFrame();
    h2h.foods = [];
    h2h.snakes.rose.segments = [
      { x: 9, y: 8 },
      { x: 8, y: 8 },
      { x: 7, y: 8 },
      { x: 6, y: 8 },
      { x: 5, y: 8 },
      { x: 4, y: 8 },
    ];
    h2h.snakes.rose.dir = 'right';
    h2h.snakes.cyan.segments = [
      { x: 11, y: 8 },
      { x: 12, y: 8 },
      { x: 13, y: 8 },
      { x: 14, y: 8 },
    ];
    h2h.snakes.cyan.dir = 'left';

    const afterH2H = stepSnakeArenaFrame(h2h, { rose: 'right', cyan: 'left' }, 115);
    expect(afterH2H.roundOver).toBe(true);
    expect(afterH2H.winnerSide).toBe('rose');
    expect(afterH2H.snakes.rose.alive).toBe(true);
    expect(afterH2H.snakes.cyan.alive).toBe(false);
  });

  it('runs BO3 match flow (REPORT_ROUND_WIN, draw round, NEXT_ROUND, game_over, REMATCH)', () => {
    let state = createInitialSnakeBattleState(PLAYERS_HUMAN_VS_BOT);
    expect(state.phase).toBe('playing');
    expect(getPendingSnakeBattleBotPlayerId(state)).toBeNull();

    // Draw round keeps scores 0-0 and moves to round_over
    const drawRes = applySnakeBattleAction(state, {
      type: 'REPORT_ROUND_WIN',
      playerId: 'p1',
      winnerId: null,
      reason: 'Hòa ngang sức',
    });
    expect(drawRes.ok).toBe(true);
    expect(drawRes.state.phase).toBe('round_over');
    expect(drawRes.state.roundWinnerId).toBeNull();
    expect(getPendingSnakeBattleBotPlayerId(drawRes.state)).toBe('p2');

    // Bot helper resumes NEXT_ROUND cleanly
    const nextAction = getNextSnakeBattleBotAction(drawRes.state);
    expect(nextAction).toEqual({ type: 'NEXT_ROUND', playerId: 'p2' });
    state = applySnakeBattleAction(drawRes.state, nextAction!).state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(2);

    // P1 wins round 2 -> 1-0 -> round_over
    const win1 = applySnakeBattleAction(state, {
      type: 'REPORT_ROUND_WIN',
      playerId: 'p1',
      winnerId: 'p1',
      roseScore: 60,
      roseLength: 9,
    });
    expect(win1.state.phase).toBe('round_over');
    expect(win1.state.players[0].wins).toBe(1);
    expect(win1.state.scores.p1).toBe(1);

    state = applySnakeBattleAction(win1.state, { type: 'NEXT_ROUND', playerId: 'p1' }).state;

    // P1 wins round 3 -> 2-0 -> game_over!
    const win2 = applySnakeBattleAction(state, {
      type: 'REPORT_ROUND_WIN',
      playerId: 'p1',
      winnerId: 'p1',
      roseScore: 80,
      roseLength: 11,
    });
    expect(win2.state.phase).toBe('game_over');
    expect(win2.state.winnerId).toBe('p1');

    // Rematch resets everything cleanly
    const rematch = applySnakeBattleAction(win2.state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(1);
    expect(rematch.state.winnerId).toBeNull();
    expect(rematch.state.players[0].wins).toBe(0);
    expect(rematch.state.scores.p1).toBe(0);
  });

  it('Bot AI avoids lethal walls, navigates live arena, and completes Bot-vs-Bot match cleanly', () => {
    // Wall avoidance check: snake pinned at top wall facing 'up' must turn left/right
    const frame = createInitialSnakeArenaFrame();
    frame.snakes.cyan.segments = [
      { x: 14, y: 0 },
      { x: 14, y: 1 },
      { x: 14, y: 2 },
      { x: 14, y: 3 },
    ];
    frame.snakes.cyan.dir = 'up';
    const picked = chooseSnakeBotDirection(frame, 'cyan', 'hard');
    expect(picked === 'left' || picked === 'right').toBe(true);

    // 25-tick live dual-Bot arena simulation without instant self-destruction
    let sim = createInitialSnakeArenaFrame();
    for (let t = 0; t < 25 && !sim.roundOver; t++) {
      const rDir = chooseSnakeBotDirection(sim, 'rose', 'normal');
      const cDir = chooseSnakeBotDirection(sim, 'cyan', 'hard');
      sim = stepSnakeArenaFrame(sim, { rose: rDir, cyan: cDir }, 115);
    }
    expect(sim.tick).toBeGreaterThanOrEqual(10);

    // Full Bot-vs-Bot state machine stress test to game_over
    let state = createInitialSnakeBattleState(PLAYERS_BOT_VS_BOT, { targetWins: 2 });
    let steps = 0;
    while (state.phase !== 'game_over' && steps < 40) {
      const pending = getPendingSnakeBattleBotPlayerId(state);
      expect(pending).not.toBeNull();
      const action = getNextSnakeBattleBotAction(state);
      expect(action).not.toBeNull();
      const res = applySnakeBattleAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
  });
});
