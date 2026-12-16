import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import { getGolfHoleSpec, getMovingGateRect } from './courses.js';
import {
  GOLF_BALL_RADIUS,
  GOLF_MAX_SHOT_SPEED,
  GOLF_MIN_SHOT_SPEED,
  type GolfHoleFrame,
  type GolfHoleSpec,
  type GolfPoint,
  type GolfRectObstacle,
  type GolfSuggestedShot,
  type MiniGolfAction,
  type MiniGolfBotDifficulty,
  type MiniGolfState,
} from './types.js';

function segmentIntersectsExpandedRect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rect: { x: number; y: number; w: number; h: number },
  pad: number
): boolean {
  const minX = rect.x - pad;
  const maxX = rect.x + rect.w + pad;
  const minY = rect.y - pad;
  const maxY = rect.y + rect.h + pad;

  const dx = bx - ax;
  const dy = by - ay;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ax < minX || ax > maxX) return false;
  } else {
    let t1 = (minX - ax) / dx;
    let t2 = (maxX - ax) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < 1e-6) {
    if (ay < minY || ay > maxY) return false;
  } else {
    let t1 = (minY - ay) / dy;
    let t2 = (maxY - ay) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMax >= tMin && tMax >= 0 && tMin <= 1;
}

function hasClearLineOfSight(
  from: GolfPoint,
  to: GolfPoint,
  obstacles: readonly GolfRectObstacle[]
): boolean {
  const pad = GOLF_BALL_RADIUS + 2;
  for (const obs of obstacles) {
    if (segmentIntersectsExpandedRect(from.x, from.y, to.x, to.y, obs, pad)) {
      return false;
    }
  }
  return true;
}

/**
 * Exact travel distance S(v0) under turf friction dv/dt = -1.55*v - 26 until stop speed 14.
 */
function estimateTurfDistance(v0: number): number {
  const k = 1.55;
  const a = 26;
  const vStop = 14;
  if (v0 <= vStop) return 0;
  return (v0 - vStop) / k - (a / (k * k)) * Math.log((k * v0 + a) / (k * vStop + a));
}

function solveSpeedForDistance(targetDist: number): number {
  let lo = GOLF_MIN_SHOT_SPEED;
  let hi = GOLF_MAX_SHOT_SPEED;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) * 0.5;
    if (estimateTurfDistance(mid) < targetDist) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) * 0.5;
}

/**
 * Computes a clean, obstacle-aware putt toward the cup or next tactical waypoint.
 * Shared by both the mobile `🎯 Đánh Gợi Ý` helper and the live Rival Bot!
 */
export function computeMiniGolfSuggestedShot(
  frame: GolfHoleFrame,
  hole: GolfHoleSpec = getGolfHoleSpec(frame.holeIndex)
): GolfSuggestedShot {
  const from: GolfPoint = { x: frame.ballX, y: frame.ballY };
  let target: GolfPoint = hole.cup;

  if (!hasClearLineOfSight(from, hole.cup, hole.obstacles)) {
    // Pick the farthest visible waypoint along the hole's tactical route
    let chosen: GolfPoint | null = null;
    for (let i = hole.hintWaypoints.length - 1; i >= 0; i--) {
      const wp = hole.hintWaypoints[i];
      if (Math.hypot(wp.x - from.x, wp.y - from.y) < 26) continue;
      if (hasClearLineOfSight(from, wp, hole.obstacles)) {
        chosen = wp;
        break;
      }
    }
    if (chosen) {
      target = chosen;
    } else if (hole.hintWaypoints.length > 0) {
      // Fallback: nearest waypoint ahead
      target = hole.hintWaypoints[0];
      let bestDist = Infinity;
      for (const wp of hole.hintWaypoints) {
        const d = Math.hypot(wp.x - from.x, wp.y - from.y);
        if (d > 22 && d < bestDist) {
          bestDist = d;
          target = wp;
        }
      }
    }
  }

  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const dist = Math.max(1, Math.hypot(dx, dy));

  // Add slight extra roll when shooting directly at cup so it drops cleanly into the hole
  const aimingAtCup = target.x === hole.cup.x && target.y === hole.cup.y;
  const desiredDist = aimingAtCup ? dist + 28 : dist + 8;
  const speed = solveSpeedForDistance(desiredDist);

  return {
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed,
    targetX: target.x,
    targetY: target.y,
    powerRatio: Math.max(0.08, Math.min(1, speed / GOLF_MAX_SHOT_SPEED)),
  };
}

/**
 * Live 60fps Rival Bot putt decision: waits for moving gates to clear when on normal/hard,
 * then launches an accuracy-scaled shot!
 */
export function computeMiniGolfBotShot(
  frame: GolfHoleFrame,
  difficulty: MiniGolfBotDifficulty = 'normal',
  rng: RngProvider = defaultRng
): { vx: number; vy: number } | null {
  if (frame.moving || frame.finished) return null;

  const hole = getGolfHoleSpec(frame.holeIndex);
  const suggestion = computeMiniGolfSuggestedShot(frame, hole);

  // Check if a moving gate currently blocks the immediate shot trajectory (normal/hard wait!)
  if (difficulty !== 'easy' && hole.movingGates.length > 0) {
    const lookaheadSec = 0.25;
    for (const gate of hole.movingGates) {
      const rect = getMovingGateRect(gate, frame.elapsedSec + lookaheadSec);
      if (
        segmentIntersectsExpandedRect(
          frame.ballX,
          frame.ballY,
          suggestion.targetX,
          suggestion.targetY,
          rect,
          GOLF_BALL_RADIUS + 4
        )
      ) {
        return null;
      }
    }
  }

  const angleSpread = difficulty === 'easy' ? 0.14 : difficulty === 'normal' ? 0.065 : 0.02;
  const powerSpread = difficulty === 'easy' ? 0.15 : difficulty === 'normal' ? 0.07 : 0.025;

  const angle = Math.atan2(suggestion.vy, suggestion.vx) + (rng.nextFloat() * 2 - 1) * angleSpread;
  const speed = Math.hypot(suggestion.vx, suggestion.vy) * (1 + (rng.nextFloat() * 2 - 1) * powerSpread);

  return {
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
  };
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('minigolf', state)`.
 * - Returns an unfinished bot ONLY when all human players finished OR all players are bots.
 * - Returns `null` while humans are still playing so the 60fps canvas drives the Rival Bot!
 */
export function getPendingMiniGolfBotPlayerId(state: MiniGolfState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextMiniGolfBotAction(
  state: MiniGolfState,
  rng: RngProvider = defaultRng
): MiniGolfAction | null {
  const botId = getPendingMiniGolfBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const holeStrokes: number[] = [];
  for (let i = 0; i < state.totalHoles; i++) {
    const existing = bot.holeStrokes[i];
    if (typeof existing === 'number' && Number.isFinite(existing)) {
      holeStrokes.push(existing);
    } else {
      const hole = getGolfHoleSpec(i);
      const roll = rng.nextFloat();
      const offset = roll < 0.2 ? -1 : roll < 0.65 ? 0 : roll < 0.9 ? 1 : 2;
      holeStrokes.push(Math.max(1, Math.min(state.settings.maxStrokesPerHole, hole.par + offset)));
    }
  }

  return {
    type: 'FINISH_COURSE',
    playerId: bot.id,
    holeStrokes,
  };
}
