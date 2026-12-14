import {
  BALL_RADIUS,
  BILLIARDS_POCKETS,
  TABLE_HEIGHT,
  findSafeCuePlacement,
} from './physics.js';
import type { BilliardsAction, BilliardsBall, BilliardsState } from './types.js';

function isLineClear(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  balls: ReadonlyArray<BilliardsBall>,
  ignoreIds: ReadonlySet<number>
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return true;
  const clearanceSq = (BALL_RADIUS * 2.05) ** 2;

  for (const b of balls) {
    if (b.pocketed || ignoreIds.has(b.id)) continue;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / lenSq));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    const dSq = (b.x - px) ** 2 + (b.y - py) ** 2;
    if (dSq < clearanceSq) return false;
  }
  return true;
}

function getTargetBalls(state: BilliardsState, playerIdx: number): BilliardsBall[] {
  const player = state.players[playerIdx];
  const unpocketed = state.balls.filter((b) => !b.pocketed && b.id !== 0);
  if (!player.group) {
    return unpocketed.filter((b) => b.group === 'solid' || b.group === 'stripe');
  }
  const own = unpocketed.filter((b) => b.group === player.group);
  if (own.length > 0) return own;
  return unpocketed.filter((b) => b.id === 8);
}

export function getNextBilliardsBotAction(state: BilliardsState): BilliardsAction | null {
  if (state.phase === 'game_over') return null;
  const bot = state.players[state.currentPlayerIndex];
  if (!bot?.isBot) return null;

  const targets = getTargetBalls(state, state.currentPlayerIndex);

  // 1. Ball-in-hand: place cue ball lined up behind the easiest target ball toward a pocket
  if (state.phase === 'ball_in_hand') {
    let preferred = { x: 250, y: TABLE_HEIGHT / 2 };
    if (targets.length > 0) {
      const target = targets[0];
      // Pick nearest pocket to target
      let bestPocket = BILLIARDS_POCKETS[0];
      let bestDist = Infinity;
      for (const p of BILLIARDS_POCKETS) {
        const d = Math.hypot(p.x - target.x, p.y - target.y);
        if (d < bestDist) {
          bestDist = d;
          bestPocket = p;
        }
      }
      const dx = bestPocket.x - target.x;
      const dy = bestPocket.y - target.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      preferred = {
        x: target.x - (dx / len) * 110,
        y: target.y - (dy / len) * 110,
      };
    }

    const safe = findSafeCuePlacement(state.balls, preferred.x, preferred.y);
    return { type: 'place_cue', playerId: bot.id, x: safe.x, y: safe.y };
  }

  // 2. Aiming: Break shot if first shot of rack
  const cue = state.balls.find((b) => b.id === 0);
  if (!cue || targets.length === 0) return null;

  if (state.shotCount === 0) {
    const apex = state.balls.find((b) => b.id === 1 && !b.pocketed) ?? targets[0];
    const breakAngle = Math.atan2(apex.y - cue.y, apex.x - cue.x) + 0.015;
    return { type: 'shoot', playerId: bot.id, angleRad: breakAngle, power: 0.96 };
  }

  // Evaluate ghost-ball shots for all (targetBall, pocket) pairs
  let bestAngle = Math.atan2(targets[0].y - cue.y, targets[0].x - cue.x);
  let bestPower = 0.65;
  let bestScore = -Infinity;

  for (const target of targets) {
    for (const pocket of BILLIARDS_POCKETS) {
      const tpX = pocket.x - target.x;
      const tpY = pocket.y - target.y;
      const tpDist = Math.hypot(tpX, tpY);
      if (tpDist < 1) continue;

      const ux = tpX / tpDist;
      const uy = tpY / tpDist;

      // Exact ghost-ball impact point
      const ghostX = target.x - ux * (BALL_RADIUS * 2);
      const ghostY = target.y - uy * (BALL_RADIUS * 2);

      const cgX = ghostX - cue.x;
      const cgY = ghostY - cue.y;
      const cgDist = Math.hypot(cgX, cgY);
      if (cgDist < 1) continue;

      const cux = cgX / cgDist;
      const cuy = cgY / cgDist;

      // Cut alignment dot product (1.0 = dead straight, <= 0 = impossible back-cut)
      const alignment = cux * ux + cuy * uy;
      if (alignment <= 0.15) continue;

      const ignoreCueAndTarget = new Set([0, target.id]);
      const cuePathClear = isLineClear(cue.x, cue.y, ghostX, ghostY, state.balls, ignoreCueAndTarget);
      const objPathClear = isLineClear(target.x, target.y, pocket.x, pocket.y, state.balls, ignoreCueAndTarget);

      let score = alignment * 120 - (cgDist + tpDist) * 0.09;
      if (cuePathClear) score += 80;
      if (objPathClear) score += 80;

      if (score > bestScore) {
        bestScore = score;
        bestAngle = Math.atan2(cgY, cgX);
        bestPower = Math.max(0.38, Math.min(0.88, 0.32 + (cgDist + tpDist) / 1400));
      }
    }
  }

  return {
    type: 'shoot',
    playerId: bot.id,
    angleRad: bestAngle,
    power: bestPower,
  };
}
