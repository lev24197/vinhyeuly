import { getSnakeDirectionDelta, isOppositeSnakeDirection } from './engine.js';
import type {
  SnakeArenaFrame,
  SnakeBattleAction,
  SnakeBattleState,
  SnakeBotDifficulty,
  SnakeDirection,
  SnakeSide,
} from './types.js';

const ALL_DIRECTIONS: readonly SnakeDirection[] = ['up', 'down', 'left', 'right'];

function cellKey(x: number, y: number): number {
  return y * 100 + x;
}

/**
 * Bounded BFS measuring open reachable territory from `(startX, startY)` so the Bot
 * avoids steering into tiny dead-end coils or boxing itself against walls.
 */
function measureReachableSpace(
  startX: number,
  startY: number,
  cols: number,
  rows: number,
  blocked: Set<number>,
  limit: number
): number {
  const visited = new Set<number>();
  const queueX: number[] = [startX];
  const queueY: number[] = [startY];
  visited.add(cellKey(startX, startY));
  let head = 0;

  while (head < queueX.length && visited.size < limit) {
    const cx = queueX[head];
    const cy = queueY[head];
    head++;

    for (const dir of ALL_DIRECTIONS) {
      const d = getSnakeDirectionDelta(dir);
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const key = cellKey(nx, ny);
      if (visited.has(key) || blocked.has(key)) continue;
      visited.add(key);
      queueX.push(nx);
      queueY.push(ny);
      if (visited.size >= limit) break;
    }
  }

  return visited.size;
}

/**
 * Smart survival lookahead + fruit-seeking Bot direction picker for 60fps Snake Battle.
 */
export function chooseSnakeBotDirection(
  frame: SnakeArenaFrame,
  side: SnakeSide,
  difficulty: SnakeBotDifficulty = 'normal'
): SnakeDirection {
  const me = frame.snakes[side];
  const oppSide: SnakeSide = side === 'rose' ? 'cyan' : 'rose';
  const opp = frame.snakes[oppSide];
  if (!me.alive || me.segments.length === 0) return me.dir;

  const head = me.segments[0];
  const oppHead = opp.segments[0];
  const hasShield = me.shieldMs > 280;

  // Build blocked tile lookup (tail tips vacate on next tick unless growing!)
  const blocked = new Set<number>();
  const myEnd = me.pendingGrowth > 0 ? me.segments.length : Math.max(1, me.segments.length - 1);
  for (let i = 0; i < myEnd; i++) {
    blocked.add(cellKey(me.segments[i].x, me.segments[i].y));
  }
  const oppEnd = opp.pendingGrowth > 0 ? opp.segments.length : Math.max(1, opp.segments.length - 1);
  for (let i = 0; i < oppEnd; i++) {
    blocked.add(cellKey(opp.segments[i].x, opp.segments[i].y));
  }

  const legalDirs = ALL_DIRECTIONS.filter((d) => !isOppositeSnakeDirection(me.dir, d));
  const bfsLimit = difficulty === 'hard' ? 46 : difficulty === 'normal' ? 24 : 0;

  let bestDir: SnakeDirection = me.dir;
  let bestScore = -Infinity;

  for (const dir of legalDirs) {
    const delta = getSnakeDirectionDelta(dir);
    let nx = head.x + delta.x;
    let ny = head.y + delta.y;

    const outOfBounds = nx < 0 || nx >= frame.cols || ny < 0 || ny >= frame.rows;
    if (outOfBounds) {
      if (hasShield) {
        nx = (nx + frame.cols) % frame.cols;
        ny = (ny + frame.rows) % frame.rows;
      } else {
        // Lethal wall collision
        const wallScore = -10000;
        if (wallScore > bestScore) {
          bestScore = wallScore;
          bestDir = dir;
        }
        continue;
      }
    }

    const nKey = cellKey(nx, ny);
    const hitsBody = blocked.has(nKey);
    if (hitsBody && !hasShield) {
      const bodyScore = -8000;
      if (bodyScore > bestScore) {
        bestScore = bodyScore;
        bestDir = dir;
      }
      continue;
    }

    let score = 0;

    // 1. Space lookahead (avoids dead-ends & self-boxing!)
    if (bfsLimit > 0 && !hasShield) {
      const space = measureReachableSpace(nx, ny, frame.cols, frame.rows, blocked, bfsLimit);
      score += space * 6.5;
      if (space < me.segments.length + 2) {
        score -= 480;
      }
    }

    // 2. Head-to-head risk / cutoff awareness
    if (opp.alive && oppHead) {
      const distToOppHead = Math.abs(nx - oppHead.x) + Math.abs(ny - oppHead.y);
      if (distToOppHead <= 1) {
        const canWinHeadOn = hasShield || me.segments.length > opp.segments.length;
        if (canWinHeadOn && difficulty === 'hard') {
          score += 55; // Aggressive cutoff when stronger!
        } else if (!canWinHeadOn) {
          score -= difficulty === 'easy' ? 120 : 620;
        }
      }
    }

    // 3. Nearest Strawberry / Golden Star attraction
    let bestFoodPull = -Infinity;
    for (const food of frame.foods) {
      const dist = Math.abs(nx - food.x) + Math.abs(ny - food.y);
      const priority = food.kind === 'star' ? (difficulty === 'easy' ? 28 : 56) : 34;
      const pull = priority - dist * (difficulty === 'easy' ? 1.8 : 3.2);
      if (pull > bestFoodPull) bestFoodPull = pull;
    }
    if (bestFoodPull > -Infinity) {
      score += bestFoodPull;
    }

    // 4. Slight center-arena preference (keeps options open away from walls)
    const wallMargin = Math.min(nx, frame.cols - 1 - nx, ny, frame.rows - 1 - ny);
    score += Math.min(3, wallMargin) * 4;

    // 5. Mild momentum preference to avoid unnecessary zig-zagging
    if (dir === me.dir) score += 2.5;

    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }

  return bestDir;
}

/**
 * O(1) helper for `dispatch.ts` `getPendingBotPlayerId('snakebattle', state)`.
 * - Returns a bot id on `round_over` so BO3 transitions smoothly.
 * - Returns `players[0].id` when ALL players are bots in `playing` (Bot-vs-Bot stress tests).
 * - Returns `null` during live Human-vs-Bot `playing` so the 60fps canvas drives the Bot!
 */
export function getPendingSnakeBattleBotPlayerId(state: SnakeBattleState): string | null {
  if (state.phase === 'round_over') {
    return state.players.find((p) => p.isBot)?.id ?? null;
  }
  if (state.phase === 'playing' && state.players.length >= 2 && state.players.every((p) => p.isBot)) {
    return state.players[0].id;
  }
  return null;
}

export function getNextSnakeBattleBotAction(state: SnakeBattleState): SnakeBattleAction | null {
  if (state.phase === 'round_over') {
    const bot = state.players.find((p) => p.isBot);
    if (!bot) return null;
    return { type: 'NEXT_ROUND', playerId: bot.id };
  }

  if (state.phase === 'playing' && state.players.length >= 2 && state.players.every((p) => p.isBot)) {
    const winnerIdx = (state.roundNumber - 1) % 2;
    const winner = state.players[winnerIdx];
    return {
      type: 'REPORT_ROUND_WIN',
      playerId: state.players[0].id,
      winnerId: winner.id,
      roseScore: winnerIdx === 0 ? 45 : 20,
      cyanScore: winnerIdx === 1 ? 45 : 20,
      roseLength: winnerIdx === 0 ? 8 : 5,
      cyanLength: winnerIdx === 1 ? 8 : 5,
      reason: 'Bot đấu tự động hoàn tất ván',
    };
  }

  return null;
}
