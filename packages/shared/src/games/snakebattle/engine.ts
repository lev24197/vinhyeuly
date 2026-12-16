import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_SNAKE_BATTLE_SETTINGS,
  type SnakeArenaEvent,
  type SnakeArenaFrame,
  type SnakeBattleAction,
  type SnakeBattleActionResult,
  type SnakeBattlePlayer,
  type SnakeBattleSettings,
  type SnakeBattleState,
  type SnakeDirection,
  type SnakeEntity,
  type SnakeFoodItem,
  type SnakeFoodKind,
  type SnakePoint,
  type SnakeSide,
} from './types.js';

let snakeLogCounter = 1;

export const SNAKE_INITIAL_LENGTH = 4;
export const SNAKE_STRAWBERRY_POINTS = 10;
export const SNAKE_STAR_POINTS = 25;
export const SNAKE_STAR_SHIELD_MS = 3000;
export const SNAKE_STAR_TTL_TICKS = 60;
export const SNAKE_STAR_RESPAWN_TICKS = 32;
export const SNAKE_MIN_STRAWBERRIES = 2;

const SIDE_COLORS: Record<SnakeSide, string> = {
  rose: '#FB7185',
  cyan: '#22D3EE',
};

const OPPOSITE_DIR: Record<SnakeDirection, SnakeDirection> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const DIR_DELTAS: Record<SnakeDirection, SnakePoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function isOppositeSnakeDirection(a: SnakeDirection, b: SnakeDirection): boolean {
  return OPPOSITE_DIR[a] === b;
}

export function getSnakeDirectionDelta(dir: SnakeDirection): SnakePoint {
  return DIR_DELTAS[dir];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<SnakeBattleSettings>): SnakeBattleSettings {
  const targetWins = clamp(
    typeof partial?.targetWins === 'number' && Number.isFinite(partial.targetWins)
      ? Math.round(partial.targetWins)
      : DEFAULT_SNAKE_BATTLE_SETTINGS.targetWins,
    1,
    5
  );
  const gridCols = clamp(
    typeof partial?.gridCols === 'number' && Number.isFinite(partial.gridCols)
      ? Math.round(partial.gridCols)
      : DEFAULT_SNAKE_BATTLE_SETTINGS.gridCols,
    16,
    40
  );
  const gridRows = clamp(
    typeof partial?.gridRows === 'number' && Number.isFinite(partial.gridRows)
      ? Math.round(partial.gridRows)
      : DEFAULT_SNAKE_BATTLE_SETTINGS.gridRows,
    12,
    30
  );
  return { targetWins, gridCols, gridRows };
}

function clonePoint(p: SnakePoint): SnakePoint {
  return { x: p.x, y: p.y };
}

function cloneEntity(e: SnakeEntity): SnakeEntity {
  return {
    ...e,
    segments: e.segments.map(clonePoint),
    prevSegments: e.prevSegments.map(clonePoint),
  };
}

export function cloneSnakeArenaFrame(frame: SnakeArenaFrame): SnakeArenaFrame {
  return {
    ...frame,
    snakes: {
      rose: cloneEntity(frame.snakes.rose),
      cyan: cloneEntity(frame.snakes.cyan),
    },
    foods: frame.foods.map((f) => ({ ...f })),
    events: frame.events.map((ev) => ({ ...ev })),
  };
}

function findFreeArenaCell(
  cols: number,
  rows: number,
  snakes: Record<SnakeSide, SnakeEntity>,
  foods: SnakeFoodItem[],
  rng: RngProvider
): SnakePoint | null {
  const occupied = new Set<string>();
  for (const side of ['rose', 'cyan'] as const) {
    for (const seg of snakes[side].segments) {
      occupied.add(`${seg.x},${seg.y}`);
    }
  }
  for (const f of foods) {
    occupied.add(`${f.x},${f.y}`);
  }

  // Fast random probes before full scan
  for (let attempt = 0; attempt < 24; attempt++) {
    const x = Math.floor(rng.nextFloat() * cols);
    const y = Math.floor(rng.nextFloat() * rows);
    if (!occupied.has(`${x},${y}`)) {
      return { x, y };
    }
  }

  const free: SnakePoint[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!occupied.has(`${x},${y}`)) {
        free.push({ x, y });
      }
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(rng.nextFloat() * free.length)];
}

function spawnFood(
  cols: number,
  rows: number,
  snakes: Record<SnakeSide, SnakeEntity>,
  foods: SnakeFoodItem[],
  nextFoodId: number,
  kind: SnakeFoodKind,
  rng: RngProvider
): { item: SnakeFoodItem | null; nextFoodId: number } {
  const cell = findFreeArenaCell(cols, rows, snakes, foods, rng);
  if (!cell) return { item: null, nextFoodId };
  return {
    item: {
      id: nextFoodId,
      x: cell.x,
      y: cell.y,
      kind,
      ttlTicks: kind === 'star' ? SNAKE_STAR_TTL_TICKS : -1,
    },
    nextFoodId: nextFoodId + 1,
  };
}

export function createInitialSnakeArenaFrame(
  cols = DEFAULT_SNAKE_BATTLE_SETTINGS.gridCols,
  rows = DEFAULT_SNAKE_BATTLE_SETTINGS.gridRows,
  rng: RngProvider = defaultRng
): SnakeArenaFrame {
  const midY = Math.floor(rows / 2);
  const roseHeadX = Math.min(6, Math.floor(cols / 4));
  const cyanHeadX = Math.max(cols - 7, cols - Math.floor(cols / 4) - 1);

  const roseSegs: SnakePoint[] = [];
  const cyanSegs: SnakePoint[] = [];
  for (let i = 0; i < SNAKE_INITIAL_LENGTH; i++) {
    roseSegs.push({ x: Math.max(0, roseHeadX - i), y: midY });
    cyanSegs.push({ x: Math.min(cols - 1, cyanHeadX + i), y: midY });
  }

  const snakes: Record<SnakeSide, SnakeEntity> = {
    rose: {
      side: 'rose',
      segments: roseSegs,
      prevSegments: roseSegs.map(clonePoint),
      dir: 'right',
      pendingGrowth: 0,
      score: 0,
      shieldMs: 0,
      alive: true,
      eliminatedReason: null,
    },
    cyan: {
      side: 'cyan',
      segments: cyanSegs,
      prevSegments: cyanSegs.map(clonePoint),
      dir: 'left',
      pendingGrowth: 0,
      score: 0,
      shieldMs: 0,
      alive: true,
      eliminatedReason: null,
    },
  };

  const foods: SnakeFoodItem[] = [];
  let nextFoodId = 1;

  // Place first strawberry near center for an immediate opening dash
  const centerX = Math.floor(cols / 2);
  const centerY = Math.max(1, midY - 2);
  foods.push({
    id: nextFoodId++,
    x: centerX,
    y: centerY,
    kind: 'strawberry',
    ttlTicks: -1,
  });

  // Second strawberry at a random free spot
  const s2 = spawnFood(cols, rows, snakes, foods, nextFoodId, 'strawberry', rng);
  if (s2.item) {
    foods.push(s2.item);
    nextFoodId = s2.nextFoodId;
  }

  // Opening golden star
  const star = spawnFood(cols, rows, snakes, foods, nextFoodId, 'star', rng);
  if (star.item) {
    foods.push(star.item);
    nextFoodId = star.nextFoodId;
  }

  return {
    cols,
    rows,
    tick: 0,
    elapsedMs: 0,
    snakes,
    foods,
    nextFoodId,
    starCooldownTicks: SNAKE_STAR_RESPAWN_TICKS,
    roundOver: false,
    winnerSide: null,
    winReason: null,
    events: [],
  };
}

function pointKey(p: SnakePoint): string {
  return `${p.x},${p.y}`;
}

/**
 * Advances the 2-snake neon arena by 1 simultaneous grid tick.
 * - `🍓` Strawberry: +1 length, +10 pts
 * - `⭐` Golden Star: +25 pts + 3s Shield (wraps walls & phases through enemy/self bodies!)
 * - Wall / Self / Enemy body collisions eliminate unshielded snakes.
 * - Head-to-head collision tiebreaks by length (then score; true tie => draw).
 */
export function stepSnakeArenaFrame(
  prevFrame: SnakeArenaFrame,
  inputs: Partial<Record<SnakeSide, SnakeDirection>> = {},
  dtMs = 115,
  rng: RngProvider = defaultRng
): SnakeArenaFrame {
  if (prevFrame.roundOver) {
    return { ...cloneSnakeArenaFrame(prevFrame), events: [] };
  }

  const next = cloneSnakeArenaFrame(prevFrame);
  next.tick += 1;
  next.elapsedMs += dtMs;
  next.events = [];

  const sides: readonly SnakeSide[] = ['rose', 'cyan'];

  // 1. Apply legal non-opposite directions & tick shield timers
  for (const side of sides) {
    const snake = next.snakes[side];
    snake.prevSegments = snake.segments.map(clonePoint);
    snake.shieldMs = Math.max(0, snake.shieldMs - dtMs);

    const requested = inputs[side];
    if (requested && !isOppositeSnakeDirection(snake.dir, requested)) {
      snake.dir = requested;
    }
  }

  // 2. Compute next head coordinates and wall interactions
  const nextHeads: Record<SnakeSide, SnakePoint> = {
    rose: { x: 0, y: 0 },
    cyan: { x: 0, y: 0 },
  };
  const wallHit: Record<SnakeSide, boolean> = { rose: false, cyan: false };

  for (const side of sides) {
    const snake = next.snakes[side];
    const head = snake.segments[0];
    const delta = DIR_DELTAS[snake.dir];
    let nx = head.x + delta.x;
    let ny = head.y + delta.y;

    if (nx < 0 || nx >= next.cols || ny < 0 || ny >= next.rows) {
      if (snake.shieldMs > 0) {
        // Shield saves the snake by phase-wrapping across the neon arena barrier
        nx = (nx + next.cols) % next.cols;
        ny = (ny + next.rows) % next.rows;
        next.events.push({ kind: 'shield_save', side, x: nx, y: ny });
      } else {
        wallHit[side] = true;
      }
    }
    nextHeads[side] = { x: nx, y: ny };
  }

  // 3. Check food pickups BEFORE evaluating body collisions (so eating a ⭐ grants shield cleanly!)
  const eatenFoodIds = new Set<number>();
  for (const side of sides) {
    if (wallHit[side]) continue;
    const snake = next.snakes[side];
    const nh = nextHeads[side];

    for (const food of next.foods) {
      if (eatenFoodIds.has(food.id)) continue;
      if (food.x === nh.x && food.y === nh.y) {
        eatenFoodIds.add(food.id);
        if (food.kind === 'strawberry') {
          snake.score += SNAKE_STRAWBERRY_POINTS;
          snake.pendingGrowth += 1;
          next.events.push({
            kind: 'eat_strawberry',
            side,
            x: nh.x,
            y: nh.y,
            points: SNAKE_STRAWBERRY_POINTS,
          });
        } else {
          snake.score += SNAKE_STAR_POINTS;
          snake.shieldMs = SNAKE_STAR_SHIELD_MS;
          next.events.push({
            kind: 'eat_star',
            side,
            x: nh.x,
            y: nh.y,
            points: SNAKE_STAR_POINTS,
          });
        }
      }
    }
  }

  // 4. Advance snake segments (respecting pending growth)
  for (const side of sides) {
    if (wallHit[side]) continue;
    const snake = next.snakes[side];
    snake.segments.unshift(clonePoint(nextHeads[side]));
    if (snake.pendingGrowth > 0) {
      snake.pendingGrowth -= 1;
    } else {
      snake.segments.pop();
    }
  }

  // 5. Evaluate simultaneous collisions (wall, self-body, enemy-body, head-to-head)
  const rose = next.snakes.rose;
  const cyan = next.snakes.cyan;
  const roseHead = rose.segments[0];
  const cyanHead = cyan.segments[0];

  const roseDeadReasons: string[] = [];
  const cyanDeadReasons: string[] = [];

  if (wallHit.rose) roseDeadReasons.push('đụng tường neon');
  if (wallHit.cyan) cyanDeadReasons.push('đụng tường neon');

  // Head-to-head (same cell OR direct crossover swap)
  const sameCellHeadHit = !wallHit.rose && !wallHit.cyan && roseHead.x === cyanHead.x && roseHead.y === cyanHead.y;
  const swapHeadHit =
    !wallHit.rose &&
    !wallHit.cyan &&
    roseHead.x === cyan.prevSegments[0].x &&
    roseHead.y === cyan.prevSegments[0].y &&
    cyanHead.x === rose.prevSegments[0].x &&
    cyanHead.y === rose.prevSegments[0].y;

  if (sameCellHeadHit || swapHeadHit) {
    const roseShield = rose.shieldMs > 0;
    const cyanShield = cyan.shieldMs > 0;

    if (roseShield && !cyanShield) {
      cyanDeadReasons.push('va trực diện vào khiên ⭐');
      next.events.push({ kind: 'shield_save', side: 'rose', x: roseHead.x, y: roseHead.y });
    } else if (cyanShield && !roseShield) {
      roseDeadReasons.push('va trực diện vào khiên ⭐');
      next.events.push({ kind: 'shield_save', side: 'cyan', x: cyanHead.x, y: cyanHead.y });
    } else if (rose.segments.length > cyan.segments.length) {
      cyanDeadReasons.push(`đối đầu thua độ dài (${rose.segments.length} vs ${cyan.segments.length})`);
    } else if (cyan.segments.length > rose.segments.length) {
      roseDeadReasons.push(`đối đầu thua độ dài (${cyan.segments.length} vs ${rose.segments.length})`);
    } else if (rose.score > cyan.score) {
      cyanDeadReasons.push('đối đầu thua điểm');
    } else if (cyan.score > rose.score) {
      roseDeadReasons.push('đối đầu thua điểm');
    } else {
      roseDeadReasons.push('va trực diện ngang sức');
      cyanDeadReasons.push('va trực diện ngang sức');
    }
  }

  // Self-body & Enemy-body collisions
  const roseBodySet = new Set(rose.segments.slice(1).map(pointKey));
  const cyanBodySet = new Set(cyan.segments.slice(1).map(pointKey));

  if (!wallHit.rose && roseDeadReasons.length === 0) {
    const rKey = pointKey(roseHead);
    if (roseBodySet.has(rKey)) {
      if (rose.shieldMs > 0) {
        next.events.push({ kind: 'shield_save', side: 'rose', x: roseHead.x, y: roseHead.y });
      } else {
        roseDeadReasons.push('tự cắn đuôi mình');
      }
    } else if (cyanBodySet.has(rKey)) {
      if (rose.shieldMs > 0) {
        next.events.push({ kind: 'shield_save', side: 'rose', x: roseHead.x, y: roseHead.y });
      } else {
        roseDeadReasons.push('đâm thân đối thủ');
      }
    }
  }

  if (!wallHit.cyan && cyanDeadReasons.length === 0) {
    const cKey = pointKey(cyanHead);
    if (cyanBodySet.has(cKey)) {
      if (cyan.shieldMs > 0) {
        next.events.push({ kind: 'shield_save', side: 'cyan', x: cyanHead.x, y: cyanHead.y });
      } else {
        cyanDeadReasons.push('tự cắn đuôi mình');
      }
    } else if (roseBodySet.has(cKey)) {
      if (cyan.shieldMs > 0) {
        next.events.push({ kind: 'shield_save', side: 'cyan', x: cyanHead.x, y: cyanHead.y });
      } else {
        cyanDeadReasons.push('đâm thân đối thủ');
      }
    }
  }

  if (roseDeadReasons.length > 0) {
    rose.alive = false;
    rose.eliminatedReason = roseDeadReasons[0];
    next.events.push({ kind: 'ko', side: 'rose', x: rose.segments[0].x, y: rose.segments[0].y });
  }
  if (cyanDeadReasons.length > 0) {
    cyan.alive = false;
    cyan.eliminatedReason = cyanDeadReasons[0];
    next.events.push({ kind: 'ko', side: 'cyan', x: cyan.segments[0].x, y: cyan.segments[0].y });
  }

  if (!rose.alive || !cyan.alive) {
    next.roundOver = true;
    if (rose.alive && !cyan.alive) {
      next.winnerSide = 'rose';
      next.winReason = `Rắn Xanh ${cyan.eliminatedReason ?? 'bị loại'}!`;
    } else if (cyan.alive && !rose.alive) {
      next.winnerSide = 'cyan';
      next.winReason = `Rắn Hồng ${rose.eliminatedReason ?? 'bị loại'}!`;
    } else {
      // Both died on the same tick -> length tiebreaker!
      if (rose.segments.length > cyan.segments.length) {
        next.winnerSide = 'rose';
        next.winReason = `Cùng va chạm — Rắn Hồng thắng nhờ dài hơn (${rose.segments.length} vs ${cyan.segments.length})!`;
      } else if (cyan.segments.length > rose.segments.length) {
        next.winnerSide = 'cyan';
        next.winReason = `Cùng va chạm — Rắn Xanh thắng nhờ dài hơn (${cyan.segments.length} vs ${rose.segments.length})!`;
      } else if (rose.score > cyan.score) {
        next.winnerSide = 'rose';
        next.winReason = 'Cùng va chạm — Rắn Hồng thắng nhờ cao điểm hơn!';
      } else if (cyan.score > rose.score) {
        next.winnerSide = 'cyan';
        next.winReason = 'Cùng va chạm — Rắn Xanh thắng nhờ cao điểm hơn!';
      } else {
        next.winnerSide = 'draw';
        next.winReason = 'Va chạm ngang tài ngang sức — Hòa ván này!';
      }
    }
    return next;
  }

  // 6. Maintain arena food supply (2 strawberries + periodic golden star)
  next.foods = next.foods
    .filter((f) => !eatenFoodIds.has(f.id))
    .map((f) => (f.ttlTicks > 0 ? { ...f, ttlTicks: f.ttlTicks - 1 } : f))
    .filter((f) => f.ttlTicks !== 0);

  let strawberryCount = next.foods.filter((f) => f.kind === 'strawberry').length;
  while (strawberryCount < SNAKE_MIN_STRAWBERRIES) {
    const res = spawnFood(next.cols, next.rows, next.snakes, next.foods, next.nextFoodId, 'strawberry', rng);
    if (!res.item) break;
    next.foods.push(res.item);
    next.nextFoodId = res.nextFoodId;
    strawberryCount++;
  }

  const hasStar = next.foods.some((f) => f.kind === 'star');
  if (!hasStar) {
    next.starCooldownTicks -= 1;
    if (next.starCooldownTicks <= 0) {
      const res = spawnFood(next.cols, next.rows, next.snakes, next.foods, next.nextFoodId, 'star', rng);
      if (res.item) {
        next.foods.push(res.item);
        next.nextFoodId = res.nextFoodId;
      }
      next.starCooldownTicks = SNAKE_STAR_RESPAWN_TICKS;
    }
  }

  return next;
}

// ============================================================================
// Match State Machine (BO3 Rounds, Scoreboard, Logs, Rematch)
// ============================================================================

function addSnakeLog(
  state: SnakeBattleState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `snake_${rng.now()}_${snakeLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneSnakeBattleState(state: SnakeBattleState): SnakeBattleState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getSnakeBattlePlayer(
  state: SnakeBattleState,
  playerId: string
): SnakeBattlePlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getSnakeBattlePlayerBySide(
  state: SnakeBattleState,
  side: SnakeSide
): SnakeBattlePlayer | undefined {
  return state.players.find((p) => p.side === side);
}

export function createInitialSnakeBattleState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<SnakeBattleSettings>,
  rng: RngProvider = defaultRng
): SnakeBattleState {
  if (playerInputs.length < 2) {
    throw new Error('Cần 2 người chơi để bắt đầu Rắn Neon Đối Kháng 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const sides: readonly SnakeSide[] = ['rose', 'cyan'];

  const players: SnakeBattlePlayer[] = playerInputs.slice(0, 2).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: SIDE_COLORS[sides[idx]],
    side: sides[idx],
    isBot: Boolean(input.isBot),
    score: 0,
    wins: 0,
    length: SNAKE_INITIAL_LENGTH,
    alive: true,
  }));

  const scores: Record<string, number> = {
    [players[0].id]: 0,
    [players[1].id]: 0,
  };

  const statusText = `Ván #1 Rắn Neon Đối Kháng! Chạm ${settings.targetWins} ván thắng để vô địch.`;

  const state: SnakeBattleState = {
    phase: 'playing',
    settings,
    players,
    scores,
    roundNumber: 1,
    roundWinnerId: null,
    winnerId: null,
    statusText,
    lastBanner: '🐍 RẮN NEON XUẤT KÍCH!',
    logs: [],
    updatedAt: rng.now(),
  };

  addSnakeLog(state, '🐍', statusText, rng);
  return state;
}

export function applySnakeBattleAction(
  prevState: SnakeBattleState,
  action: SnakeBattleAction,
  rng: RngProvider = defaultRng
): SnakeBattleActionResult {
  const actor = getSnakeBattlePlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong phòng đấu.' };
  }

  switch (action.type) {
    case 'REPORT_ROUND_WIN': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: true };
      }

      const next = cloneSnakeBattleState(prevState);
      const rosePlayer = next.players[0];
      const cyanPlayer = next.players[1];

      if (typeof action.roseScore === 'number' && Number.isFinite(action.roseScore)) {
        rosePlayer.score += Math.max(0, Math.floor(action.roseScore));
      }
      if (typeof action.cyanScore === 'number' && Number.isFinite(action.cyanScore)) {
        cyanPlayer.score += Math.max(0, Math.floor(action.cyanScore));
      }
      if (typeof action.roseLength === 'number' && Number.isFinite(action.roseLength)) {
        rosePlayer.length = Math.max(1, Math.floor(action.roseLength));
      }
      if (typeof action.cyanLength === 'number' && Number.isFinite(action.cyanLength)) {
        cyanPlayer.length = Math.max(1, Math.floor(action.cyanLength));
      }

      const winner = action.winnerId ? getSnakeBattlePlayer(next, action.winnerId) : undefined;
      const reasonSuffix = action.reason ? ` (${action.reason})` : '';

      if (!winner) {
        // Exact tie round
        rosePlayer.alive = false;
        cyanPlayer.alive = false;
        next.phase = 'round_over';
        next.roundWinnerId = null;
        next.lastBanner = `⚡ HÒA VÁN #${next.roundNumber}!`;
        next.statusText = `Hai rắn va chạm ngang tài!${reasonSuffix}`;
        next.updatedAt = rng.now();
        addSnakeLog(next, '⚡', next.statusText, rng);
        return { state: next, ok: true };
      }

      const loser = next.players.find((p) => p.id !== winner.id)!;
      winner.alive = true;
      loser.alive = false;
      winner.wins += 1;
      next.scores[winner.id] = winner.wins;
      next.roundWinnerId = winner.id;
      next.updatedAt = rng.now();

      if (winner.wins >= next.settings.targetWins) {
        next.phase = 'game_over';
        next.winnerId = winner.id;
        next.lastBanner = `🏆 ${winner.name} VÔ ĐỊCH RẮN NEON (${winner.wins} – ${loser.wins})!`;
        next.statusText = `${winner.name} thắng chung cuộc ${winner.wins} – ${loser.wins}!${reasonSuffix}`;
        addSnakeLog(next, '🏆', next.statusText, rng, winner.id);
      } else {
        next.phase = 'round_over';
        next.lastBanner = `✨ ${winner.name} THẮNG VÁN #${next.roundNumber}! (${winner.wins} – ${loser.wins})`;
        next.statusText = `${winner.name} dẫn trước ${winner.wins} – ${loser.wins}!${reasonSuffix}`;
        addSnakeLog(next, '🐍', next.statusText, rng, winner.id);
      }

      return { state: next, ok: true };
    }

    case 'NEXT_ROUND': {
      if (prevState.phase !== 'round_over') {
        return { state: prevState, ok: false, error: 'Chưa thể chuyển sang ván mới.' };
      }

      const next = cloneSnakeBattleState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.roundWinnerId = null;
      for (const p of next.players) {
        p.alive = true;
        p.length = SNAKE_INITIAL_LENGTH;
      }
      next.lastBanner = `🐍 VÁN #${next.roundNumber} BẮT ĐẦU!`;
      next.statusText = `Ván #${next.roundNumber} — ai săn ⭐ và cắt đầu đỉnh hơn?`;
      next.updatedAt = rng.now();
      addSnakeLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneSnakeBattleState(prevState);
      next.phase = 'playing';
      next.roundNumber = 1;
      next.roundWinnerId = null;
      next.winnerId = null;
      for (const p of next.players) {
        p.score = 0;
        p.wins = 0;
        p.length = SNAKE_INITIAL_LENGTH;
        p.alive = true;
        next.scores[p.id] = 0;
      }
      next.lastBanner = '🔄 TRẬN RẮN NEON MỚI KHỞI TRANH!';
      next.statusText = `${actor.name} mở trận Rắn Neon Đối Kháng mới!`;
      next.updatedAt = rng.now();
      addSnakeLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
