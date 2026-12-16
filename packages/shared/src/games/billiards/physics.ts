import type { BilliardsBall, BilliardsBallGroup } from './types.js';

export const TABLE_WIDTH = 1000;
export const TABLE_HEIGHT = 500;
export const RAIL_MARGIN = 36;
export const BALL_RADIUS = 14;
export const POCKET_RADIUS = 28;

export const BILLIARDS_POCKETS: ReadonlyArray<{ x: number; y: number; name: string }> = [
  { x: RAIL_MARGIN, y: RAIL_MARGIN, name: 'TL' },
  { x: TABLE_WIDTH / 2, y: RAIL_MARGIN - 8, name: 'TM' },
  { x: TABLE_WIDTH - RAIL_MARGIN, y: RAIL_MARGIN, name: 'TR' },
  { x: RAIL_MARGIN, y: TABLE_HEIGHT - RAIL_MARGIN, name: 'BL' },
  { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT - RAIL_MARGIN + 8, name: 'BM' },
  { x: TABLE_WIDTH - RAIL_MARGIN, y: TABLE_HEIGHT - RAIL_MARGIN, name: 'BR' },
];

export function getBallGroup(id: number): BilliardsBallGroup {
  if (id === 0) return 'cue';
  if (id === 8) return 'eight';
  return id <= 7 ? 'solid' : 'stripe';
}

export function createInitialBilliardsRack(): BilliardsBall[] {
  const balls: BilliardsBall[] = [
    { id: 0, group: 'cue', x: 250, y: TABLE_HEIGHT / 2, vx: 0, vy: 0, pocketed: false },
  ];

  // Classic 15-ball rack order: 8-ball at center (row 2, col 1), mixed solids & stripes on back corners
  const rackIds = [
    1,
    9, 2,
    3, 8, 10,
    11, 4, 12, 5,
    6, 13, 7, 14, 15,
  ];

  const apexX = 720;
  const apexY = TABLE_HEIGHT / 2;
  const spacing = BALL_RADIUS * 2 + 0.8;
  const rowStepX = spacing * Math.sqrt(3) / 2;

  let idx = 0;
  for (let row = 0; row < 5; row++) {
    const count = row + 1;
    const x = apexX + row * rowStepX;
    const startY = apexY - ((count - 1) * spacing) / 2;
    for (let col = 0; col < count; col++) {
      const id = rackIds[idx++];
      balls.push({
        id,
        group: getBallGroup(id),
        x: Math.round(x * 100) / 100,
        y: Math.round((startY + col * spacing) * 100) / 100,
        vx: 0,
        vy: 0,
        pocketed: false,
      });
    }
  }

  return balls;
}

export function findSafeCuePlacement(
  balls: ReadonlyArray<BilliardsBall>,
  preferredX = 250,
  preferredY = TABLE_HEIGHT / 2
): { x: number; y: number } {
  const minX = RAIL_MARGIN + BALL_RADIUS + 4;
  const maxX = TABLE_WIDTH - RAIL_MARGIN - BALL_RADIUS - 4;
  const minY = RAIL_MARGIN + BALL_RADIUS + 4;
  const maxY = TABLE_HEIGHT - RAIL_MARGIN - BALL_RADIUS - 4;

  const isFree = (x: number, y: number): boolean => {
    if (x < minX || x > maxX || y < minY || y > maxY) return false;
    for (const b of balls) {
      if (b.id === 0 || b.pocketed) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      if (dx * dx + dy * dy < (BALL_RADIUS * 2 + 2) ** 2) return false;
    }
    return true;
  };

  const cx = Math.max(minX, Math.min(maxX, preferredX));
  const cy = Math.max(minY, Math.min(maxY, preferredY));
  if (isFree(cx, cy)) return { x: cx, y: cy };

  // Spiral search around preferred point
  for (let rad = 20; rad <= 320; rad += 20) {
    for (let step = 0; step < 16; step++) {
      const a = (step / 16) * Math.PI * 2;
      const tx = cx + Math.cos(a) * rad;
      const ty = cy + Math.sin(a) * rad;
      if (isFree(tx, ty)) return { x: Math.round(tx), y: Math.round(ty) };
    }
  }

  return { x: 250, y: TABLE_HEIGHT / 2 };
}

export interface ShotSimulationResult {
  balls: BilliardsBall[];
  pocketedIds: number[];
  firstHitBallId: number | null;
  cueScratched: boolean;
  cuePath: Array<{ x: number; y: number }>;
}

/**
 * Pure deterministic 2D rigid-body pool physics simulation on a 1000x500 table with 6 pockets.
 * Runs fixed 1/120s sub-steps until all balls come to rest.
 */
export function simulateBilliardsShot(
  initialBalls: ReadonlyArray<BilliardsBall>,
  angleRad: number,
  rawPower: number
): ShotSimulationResult {
  const balls: BilliardsBall[] = initialBalls.map((b) => ({ ...b, vx: 0, vy: 0 }));
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) {
    return { balls, pocketedIds: [], firstHitBallId: null, cueScratched: true, cuePath: [] };
  }

  const safeAngle = Number.isFinite(angleRad) ? angleRad : 0;
  const power = Math.max(0.1, Math.min(1, Number.isFinite(rawPower) ? rawPower : 0.6));
  const speed0 = 220 + power * 1280;
  cue.vx = Math.cos(safeAngle) * speed0;
  cue.vy = Math.sin(safeAngle) * speed0;

  const dt = 1 / 120;
  const maxSteps = 720;
  const minX = RAIL_MARGIN + BALL_RADIUS;
  const maxX = TABLE_WIDTH - RAIL_MARGIN - BALL_RADIUS;
  const minY = RAIL_MARGIN + BALL_RADIUS;
  const maxY = TABLE_HEIGHT - RAIL_MARGIN - BALL_RADIUS;
  const wallRestitution = 0.86;
  const ballRestitution = 0.96;
  const linearFriction = 190;
  const minDist = BALL_RADIUS * 2;
  const minDistSq = minDist * minDist;
  const pocketCaptureSq = POCKET_RADIUS * POCKET_RADIUS;

  const pocketedIds: number[] = [];
  let firstHitBallId: number | null = null;
  let cueScratched = false;
  const cuePath: Array<{ x: number; y: number }> = [{ x: Math.round(cue.x), y: Math.round(cue.y) }];

  for (let step = 0; step < maxSteps; step++) {
    // 1. Move & check pockets + rails
    for (const b of balls) {
      if (b.pocketed) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Pocket capture check
      let fellIn = false;
      for (const p of BILLIARDS_POCKETS) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        if (dx * dx + dy * dy <= pocketCaptureSq) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          b.x = p.x;
          b.y = p.y;
          if (b.id === 0) {
            cueScratched = true;
          } else {
            pocketedIds.push(b.id);
          }
          fellIn = true;
          break;
        }
      }
      if (fellIn) continue;

      // Cushion bounce
      if (b.x < minX) {
        b.x = minX;
        b.vx = Math.abs(b.vx) * wallRestitution;
      } else if (b.x > maxX) {
        b.x = maxX;
        b.vx = -Math.abs(b.vx) * wallRestitution;
      }
      if (b.y < minY) {
        b.y = minY;
        b.vy = Math.abs(b.vy) * wallRestitution;
      } else if (b.y > maxY) {
        b.y = maxY;
        b.vy = -Math.abs(b.vy) * wallRestitution;
      }
    }

    // 2. Elastic ball-ball collisions
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.pocketed) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.pocketed) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDistSq || distSq < 1e-8) continue;

        if (firstHitBallId === null) {
          if (a.id === 0) firstHitBallId = b.id;
          else if (b.id === 0) firstHitBallId = a.id;
        }

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;

        // Positional correction to prevent sinking/tunneling
        const overlap = (minDist - dist) * 0.501;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        // Relative velocity along normal
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < 0) {
          const impulse = (-(1 + ballRestitution) * velAlongNormal) / 2;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;
        }
      }
    }

    // 3. Apply friction damping & check rest
    let anyMoving = false;
    for (const b of balls) {
      if (b.pocketed) continue;
      const spd = Math.hypot(b.vx, b.vy);
      if (spd < 5) {
        b.vx = 0;
        b.vy = 0;
      } else {
        const nextSpd = Math.max(0, spd - linearFriction * dt) * 0.9935;
        const ratio = nextSpd / spd;
        b.vx *= ratio;
        b.vy *= ratio;
        if (nextSpd >= 5) anyMoving = true;
      }
    }

    if (step % 8 === 0 && !cue.pocketed && cuePath.length < 40) {
      cuePath.push({ x: Math.round(cue.x), y: Math.round(cue.y) });
    }

    if (!anyMoving) break;
  }

  // Zero out residual velocities and round coordinates cleanly
  for (const b of balls) {
    b.vx = 0;
    b.vy = 0;
    b.x = Math.round(b.x * 100) / 100;
    b.y = Math.round(b.y * 100) / 100;
  }

  return { balls, pocketedIds, firstHitBallId, cueScratched, cuePath };
}
