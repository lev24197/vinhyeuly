import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_PINBALL_SETTINGS,
  PINBALL_ARCH_CX,
  PINBALL_ARCH_CY,
  PINBALL_ARCH_RADIUS,
  PINBALL_ARENA_H,
  PINBALL_ARENA_W,
  PINBALL_BALLS_PER_GAME,
  PINBALL_BALL_RADIUS,
  PINBALL_GRAVITY,
  PINBALL_LANE_DIVIDER_TOP_Y,
  PINBALL_LANE_DIVIDER_X,
  PINBALL_LEFT_WALL,
  PINBALL_MAX_SPEED,
  PINBALL_PLUNGER_X,
  PINBALL_PLUNGER_Y,
  PINBALL_RIGHT_WALL,
  type PinballAction,
  type PinballActionResult,
  type PinballBumper,
  type PinballDropTarget,
  type PinballFlipper,
  type PinballFrame,
  type PinballPlayer,
  type PinballSettings,
  type PinballSlingshot,
  type PinballState,
  type PinballStepInput,
} from './types.js';

let pinballLogCounter = 1;

const FLIPPER_OMEGA = 17.5; // rad/sec
const WALL_RESTITUTION = 0.68;
const BUMPER_IMPULSE_SPEED = 560;
const SLINGSHOT_IMPULSE_SPEED = 520;
const PLAYER_COLORS = ['#FB7185', '#22D3EE', '#34D399', '#FACC15'] as const;

export const PINBALL_FUNNEL_RAILS: readonly { ax: number; ay: number; bx: number; by: number }[] = [
  // Lower left & right inlane funnel rails leading smoothly onto flippers (>= 72px clearance under slingshots)
  { ax: PINBALL_LEFT_WALL, ay: 434, bx: 104, by: 472 },
  { ax: PINBALL_LANE_DIVIDER_X, ay: 434, bx: 244, by: 472 },
  // Sealed upper-left arch deflector ramp kicking descending arch balls right into the 3 Pop Bumpers!
  { ax: PINBALL_LEFT_WALL, ay: 124, bx: 58, by: 206 },
  { ax: 58, ay: 206, bx: PINBALL_LEFT_WALL, by: 234 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<PinballSettings>): PinballSettings {
  const totalBalls = clamp(
    typeof partial?.totalBalls === 'number' && Number.isFinite(partial.totalBalls)
      ? Math.round(partial.totalBalls)
      : DEFAULT_PINBALL_SETTINGS.totalBalls,
    1,
    5
  );
  return { totalBalls };
}

function createInitialBumpers(): PinballBumper[] {
  return [
    { id: 1, x: 118, y: 178, radius: 24, points: 50, color: '#FB7185', litSec: 0 },
    { id: 2, x: 230, y: 178, radius: 24, points: 50, color: '#22D3EE', litSec: 0 },
    { id: 3, x: 174, y: 246, radius: 24, points: 50, color: '#FACC15', litSec: 0 },
  ];
}

function createInitialTargets(): PinballDropTarget[] {
  return [
    { id: 1, x: 96, y: 100, radius: 13, points: 75, hit: false, flashSec: 0 },
    { id: 2, x: 174, y: 80, radius: 13, points: 75, hit: false, flashSec: 0 },
    { id: 3, x: 252, y: 100, radius: 13, points: 75, hit: false, flashSec: 0 },
  ];
}

function createInitialSlingshots(): PinballSlingshot[] {
  return [
    {
      id: 1,
      side: 'left',
      ax: 62,
      ay: 316,
      bx: 100,
      by: 374,
      cx: 62,
      cy: 374,
      points: 30,
      litSec: 0,
    },
    {
      id: 2,
      side: 'right',
      ax: 286,
      ay: 316,
      bx: 248,
      by: 374,
      cx: 286,
      cy: 374,
      points: 30,
      litSec: 0,
    },
  ];
}

function createFlipper(side: 'left' | 'right'): PinballFlipper {
  if (side === 'left') {
    const rest = (27 * Math.PI) / 180;
    const active = (-28 * Math.PI) / 180;
    return {
      side: 'left',
      pivotX: 104,
      pivotY: 472,
      length: 56,
      radius: 7.5,
      restAngle: rest,
      activeAngle: active,
      angle: rest,
      omega: 0,
    };
  }
  const rest = (153 * Math.PI) / 180;
  const active = (208 * Math.PI) / 180;
  return {
    side: 'right',
    pivotX: 244,
    pivotY: 472,
    length: 56,
    radius: 7.5,
    restAngle: rest,
    activeAngle: active,
    angle: rest,
    omega: 0,
  };
}

export function clonePinballFrame(frame: PinballFrame): PinballFrame {
  return {
    ...frame,
    trail: frame.trail.map((pt) => ({ ...pt })),
    bumpers: frame.bumpers.map((b) => ({ ...b })),
    targets: frame.targets.map((t) => ({ ...t })),
    slingshots: frame.slingshots.map((s) => ({ ...s })),
    leftFlipper: { ...frame.leftFlipper },
    rightFlipper: { ...frame.rightFlipper },
    events: frame.events.map((e) => ({ ...e })),
  };
}

export function createPinballFrame(totalBalls = PINBALL_BALLS_PER_GAME): PinballFrame {
  const safeBalls = clamp(Math.round(totalBalls), 1, 5);
  return {
    width: PINBALL_ARENA_W,
    height: PINBALL_ARENA_H,
    ballX: PINBALL_PLUNGER_X,
    ballY: PINBALL_PLUNGER_Y,
    ballVx: 0,
    ballVy: 0,
    inPlay: false,
    gateClosed: false,
    stallSec: 0,
    trail: [],
    bumpers: createInitialBumpers(),
    targets: createInitialTargets(),
    slingshots: createInitialSlingshots(),
    leftFlipper: createFlipper('left'),
    rightFlipper: createFlipper('right'),
    score: 0,
    multiplier: 1,
    bumperHits: 0,
    ballsLeft: safeBalls,
    totalBalls: safeBalls,
    finished: false,
    events: [],
  };
}

/**
 * Launches the pinball up the right plunger lane around the curved top arch into the playfield!
 */
export function launchPinballBall(
  prevFrame: PinballFrame,
  powerRatio = 0.9,
  rng: RngProvider = defaultRng
): PinballFrame {
  if (prevFrame.finished || prevFrame.inPlay) {
    return { ...clonePinballFrame(prevFrame), events: [] };
  }

  const next = clonePinballFrame(prevFrame);
  const clampedPower = clamp(powerRatio, 0.55, 1.0);
  const jitter = (rng.nextFloat() * 2 - 1) * 45;
  next.ballX = PINBALL_PLUNGER_X;
  next.ballY = PINBALL_PLUNGER_Y;
  next.ballVx = -4;
  next.ballVy = -(820 + clampedPower * 150 + jitter);
  next.inPlay = true;
  next.gateClosed = false;
  next.stallSec = 0;
  next.trail = [{ x: next.ballX, y: next.ballY }];
  next.events = [{ kind: 'launch', x: next.ballX, y: next.ballY, color: '#22D3EE' }];
  return next;
}

function resolveBallVsSegment(
  frame: PinballFrame,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  segRadius: number,
  restitution: number,
  extraImpulseSpeed = 0
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 0.0001 ? clamp(((frame.ballX - ax) * dx + (frame.ballY - ay) * dy) / lenSq, 0, 1) : 0;
  const px = ax + dx * t;
  const py = ay + dy * t;
  const rx = frame.ballX - px;
  const ry = frame.ballY - py;
  const distSq = rx * rx + ry * ry;
  const minDist = PINBALL_BALL_RADIUS + segRadius;

  if (distSq >= minDist * minDist || distSq < 0.00001) return false;

  const dist = Math.sqrt(distSq);
  const nx = rx / dist;
  const ny = ry / dist;
  frame.ballX += nx * (minDist - dist + 0.15);
  frame.ballY += ny * (minDist - dist + 0.15);

  const vn = frame.ballVx * nx + frame.ballVy * ny;
  if (vn < 0) {
    frame.ballVx -= (1 + restitution) * vn * nx;
    frame.ballVy -= (1 + restitution) * vn * ny;
  }
  if (extraImpulseSpeed > 0) {
    const outSpeed = Math.max(extraImpulseSpeed, Math.hypot(frame.ballVx, frame.ballVy));
    frame.ballVx = nx * outSpeed;
    frame.ballVy = ny * outSpeed;
  }
  return true;
}

function resolveBallVsFlipper(frame: PinballFrame, flip: PinballFlipper): boolean {
  const tipX = flip.pivotX + Math.cos(flip.angle) * flip.length;
  const tipY = flip.pivotY + Math.sin(flip.angle) * flip.length;
  const dx = tipX - flip.pivotX;
  const dy = tipY - flip.pivotY;
  const lenSq = dx * dx + dy * dy;
  const t =
    lenSq > 0.0001
      ? clamp(((frame.ballX - flip.pivotX) * dx + (frame.ballY - flip.pivotY) * dy) / lenSq, 0, 1)
      : 0;
  const px = flip.pivotX + dx * t;
  const py = flip.pivotY + dy * t;

  const rx = frame.ballX - px;
  const ry = frame.ballY - py;
  const distSq = rx * rx + ry * ry;
  const minDist = PINBALL_BALL_RADIUS + flip.radius;
  if (distSq >= minDist * minDist || distSq < 0.00001) return false;

  const dist = Math.sqrt(distSq);
  const nx = rx / dist;
  const ny = ry / dist;
  frame.ballX += nx * (minDist - dist + 0.2);
  frame.ballY += ny * (minDist - dist + 0.2);

  // Instantaneous linear velocity of flipper contact point from angular rotation
  const armX = px - flip.pivotX;
  const armY = py - flip.pivotY;
  const surfVx = -flip.omega * armY;
  const surfVy = flip.omega * armX;

  const relVx = frame.ballVx - surfVx;
  const relVy = frame.ballVy - surfVy;
  const relVn = relVx * nx + relVy * ny;

  if (relVn < 0) {
    const bounce = 0.72;
    frame.ballVx -= (1 + bounce) * relVn * nx;
    frame.ballVy -= (1 + bounce) * relVn * ny;
  }

  // Crisp upward power kick whenever flipper is actively swinging upward!
  const swingingUp =
    (flip.side === 'left' && flip.omega < -1.5) || (flip.side === 'right' && flip.omega > 1.5);
  if (swingingUp) {
    const leverage = 0.55 + t * 0.65;
    frame.ballVx += nx * 240 * leverage + (flip.side === 'left' ? 40 : -40);
    frame.ballVy = Math.min(frame.ballVy - 380 * leverage, -660 * leverage);
    return true;
  }

  return false;
}

function stepFlipperAngle(flip: PinballFlipper, pressed: boolean, subDt: number): void {
  const target = pressed ? flip.activeAngle : flip.restAngle;
  const diff = target - flip.angle;
  const maxStep = FLIPPER_OMEGA * subDt;
  const prev = flip.angle;
  if (Math.abs(diff) <= maxStep) {
    flip.angle = target;
  } else {
    flip.angle += Math.sign(diff) * maxStep;
  }
  flip.omega = (flip.angle - prev) / subDt;
}

/**
 * Steps sub-stepped 60fps Arcade Pinball physics forward by `dtSec` seconds.
 */
export function stepPinballFrame(
  prevFrame: PinballFrame,
  input: PinballStepInput = {},
  dtSec = 1 / 60,
  rng: RngProvider = defaultRng
): PinballFrame {
  if (prevFrame.finished) {
    return { ...clonePinballFrame(prevFrame), events: [] };
  }

  let next = clonePinballFrame(prevFrame);
  next.events = [];

  if (input.launch && !next.inPlay) {
    next = launchPinballBall(next, 0.92, rng);
  }

  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;

  // Decay visual light timers
  for (const b of next.bumpers) b.litSec = Math.max(0, b.litSec - dt);
  for (const t of next.targets) t.flashSec = Math.max(0, t.flashSec - dt);
  for (const s of next.slingshots) s.litSec = Math.max(0, s.litSec - dt);

  const subSteps = 5;
  const subDt = dt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    stepFlipperAngle(next.leftFlipper, Boolean(input.leftFlipper), subDt);
    stepFlipperAngle(next.rightFlipper, Boolean(input.rightFlipper), subDt);

    if (!next.inPlay) continue;

    // 1. Integrate gravity & ball velocity
    next.ballVy += PINBALL_GRAVITY * subDt;
    next.ballX += next.ballVx * subDt;
    next.ballY += next.ballVy * subDt;

    // 2. Curved top arch containment (y < PINBALL_ARCH_CY)
    if (next.ballY < PINBALL_ARCH_CY) {
      const dx = next.ballX - PINBALL_ARCH_CX;
      const dy = next.ballY - PINBALL_ARCH_CY;
      const dist = Math.hypot(dx, dy);
      const maxR = PINBALL_ARCH_RADIUS - PINBALL_BALL_RADIUS;
      if (dist > maxR && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        next.ballX = PINBALL_ARCH_CX + nx * maxR;
        next.ballY = PINBALL_ARCH_CY + ny * maxR;
        const vn = next.ballVx * nx + next.ballVy * ny;
        if (vn > 0) {
          // Smooth slide around curved top arch with gentle radial bounce
          const archRest = 0.14;
          next.ballVx -= (1 + archRest) * vn * nx;
          next.ballVy -= (1 + archRest) * vn * ny;
        }
      }
    }

    // 3. Outer left & right cabinet walls
    if (next.ballX < PINBALL_LEFT_WALL + PINBALL_BALL_RADIUS) {
      next.ballX = PINBALL_LEFT_WALL + PINBALL_BALL_RADIUS;
      if (next.ballVx < 0) next.ballVx = -next.ballVx * WALL_RESTITUTION;
    }
    if (next.ballX > PINBALL_RIGHT_WALL - PINBALL_BALL_RADIUS) {
      next.ballX = PINBALL_RIGHT_WALL - PINBALL_BALL_RADIUS;
      if (next.ballVx > 0) next.ballVx = -next.ballVx * WALL_RESTITUTION;
    }

    // 4. Plunger lane divider wall + one-way upper gate
    if (next.ballX < PINBALL_LANE_DIVIDER_X - PINBALL_BALL_RADIUS - 2) {
      next.gateClosed = true;
    }
    if (next.gateClosed) {
      // One-way gate prevents ball re-entering right plunger lane
      if (next.ballX > PINBALL_LANE_DIVIDER_X - PINBALL_BALL_RADIUS) {
        next.ballX = PINBALL_LANE_DIVIDER_X - PINBALL_BALL_RADIUS;
        if (next.ballVx > 0) next.ballVx = -next.ballVx * WALL_RESTITUTION;
      }
    } else {
      // Divider separates lane below top mouth
      resolveBallVsSegment(
        next,
        PINBALL_LANE_DIVIDER_X,
        PINBALL_LANE_DIVIDER_TOP_Y,
        PINBALL_LANE_DIVIDER_X,
        PINBALL_ARENA_H,
        3,
        0.55
      );
      // Plunger floor catch if ball drops back into open launch lane
      if (next.ballX > PINBALL_LANE_DIVIDER_X && next.ballY > PINBALL_PLUNGER_Y) {
        next.ballY = PINBALL_PLUNGER_Y;
        next.ballVx = 0;
        next.ballVy = 0;
        next.inPlay = false;
        break;
      }
    }

    // 5. Left & Right Inlane Guide Funnel Rails + Upper-Left Arch Deflector Ramp
    for (let ri = 0; ri < PINBALL_FUNNEL_RAILS.length; ri++) {
      const rail = PINBALL_FUNNEL_RAILS[ri];
      const isDeflector = ri >= 2;
      resolveBallVsSegment(
        next,
        rail.ax,
        rail.ay,
        rail.bx,
        rail.by,
        3.5,
        isDeflector ? 0.78 : 0.48
      );
    }

    // 6. 3 Glowing Neon Pop Bumpers
    for (const bumper of next.bumpers) {
      const dx = next.ballX - bumper.x;
      const dy = next.ballY - bumper.y;
      const distSq = dx * dx + dy * dy;
      const minDist = PINBALL_BALL_RADIUS + bumper.radius;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        next.ballX = bumper.x + nx * (minDist + 0.25);
        next.ballY = bumper.y + ny * (minDist + 0.25);

        const bounceSpeed = Math.max(BUMPER_IMPULSE_SPEED, Math.hypot(next.ballVx, next.ballVy) * 1.05);
        next.ballVx = nx * bounceSpeed;
        next.ballVy = ny * bounceSpeed;
        bumper.litSec = 0.26;

        const pts = bumper.points * next.multiplier;
        next.score += pts;
        next.bumperHits += 1;
        next.events.push({
          kind: 'bumper',
          x: bumper.x,
          y: bumper.y,
          color: bumper.color,
          points: pts,
        });
      }
    }

    // 7. 3 Bonus Drop Targets (clearing all 3 raises multiplier up to x4!)
    for (const target of next.targets) {
      const dx = next.ballX - target.x;
      const dy = next.ballY - target.y;
      const distSq = dx * dx + dy * dy;
      const minDist = PINBALL_BALL_RADIUS + target.radius;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        next.ballX = target.x + nx * (minDist + 0.2);
        next.ballY = target.y + ny * (minDist + 0.2);
        const vn = next.ballVx * nx + next.ballVy * ny;
        if (vn < 0) {
          next.ballVx -= 1.7 * vn * nx;
          next.ballVy -= 1.7 * vn * ny;
        }
        if (!target.hit) {
          target.hit = true;
          target.flashSec = 0.35;
          const pts = target.points * next.multiplier;
          next.score += pts;
          next.events.push({
            kind: 'target',
            x: target.x,
            y: target.y,
            color: '#34D399',
            points: pts,
          });
        }
      }
    }

    if (next.targets.every((t) => t.hit)) {
      next.multiplier = Math.min(4, next.multiplier + 1);
      const bonus = 200 * next.multiplier;
      next.score += bonus;
      for (const t of next.targets) {
        t.hit = false;
        t.flashSec = 0.45;
      }
      next.events.push({
        kind: 'multiplier_up',
        x: 174,
        y: 120,
        color: '#FACC15',
        points: bonus,
        multiplier: next.multiplier,
      });
    }

    // 8. 2 Triangular Slingshot Kickers
    for (const sling of next.slingshots) {
      // Active bouncy diagonal face A -> B
      if (resolveBallVsSegment(next, sling.ax, sling.ay, sling.bx, sling.by, 4, 0.85, SLINGSHOT_IMPULSE_SPEED)) {
        sling.litSec = 0.24;
        const pts = sling.points * next.multiplier;
        next.score += pts;
        next.events.push({
          kind: 'slingshot',
          x: (sling.ax + sling.bx) * 0.5,
          y: (sling.ay + sling.by) * 0.5,
          color: '#A855F7',
          points: pts,
        });
      }
      // Passive back & bottom triangle sides
      resolveBallVsSegment(next, sling.ax, sling.ay, sling.cx, sling.cy, 3.5, 0.55);
      resolveBallVsSegment(next, sling.bx, sling.by, sling.cx, sling.cy, 3.5, 0.55);
    }

    // 9. Pivoted Left & Right Flippers
    if (resolveBallVsFlipper(next, next.leftFlipper)) {
      next.events.push({
        kind: 'flipper_hit',
        x: next.ballX,
        y: next.ballY,
        color: '#FB7185',
      });
    }
    if (resolveBallVsFlipper(next, next.rightFlipper)) {
      next.events.push({
        kind: 'flipper_hit',
        x: next.ballX,
        y: next.ballY,
        color: '#22D3EE',
      });
    }

    // Clamp peak speed for crisp anti-tunneling
    const curSpd = Math.hypot(next.ballVx, next.ballVy);
    if (curSpd > PINBALL_MAX_SPEED) {
      const k = PINBALL_MAX_SPEED / curSpd;
      next.ballVx *= k;
      next.ballVy *= k;
    }

    // 10. Center Drain check
    if (next.ballY > PINBALL_ARENA_H + 18) {
      next.ballsLeft = Math.max(0, next.ballsLeft - 1);
      next.inPlay = false;
      next.gateClosed = false;
      next.ballVx = 0;
      next.ballVy = 0;
      next.trail = [];
      next.events.push({
        kind: 'ball_drain',
        x: 174,
        y: PINBALL_ARENA_H - 22,
        color: '#F43F5E',
      });

      if (next.ballsLeft <= 0) {
        next.finished = true;
      } else {
        next.ballX = PINBALL_PLUNGER_X;
        next.ballY = PINBALL_PLUNGER_Y;
        next.multiplier = 1;
      }
      break;
    }
  }

  // Displacement-based anti-stall watchdog (immune to pinched high-speed jitter!)
  if (next.inPlay) {
    const lastPt = next.trail[next.trail.length - 1];
    const movedEnough = !lastPt || Math.hypot(next.ballX - lastPt.x, next.ballY - lastPt.y) >= 8;
    if (movedEnough) {
      next.stallSec = 0;
      next.trail.push({ x: next.ballX, y: next.ballY });
      if (next.trail.length > 12) next.trail.shift();
    } else {
      next.stallSec += dt;
      if (next.stallSec >= 1.1) {
        const inwardDir = next.ballX < 174 ? 1 : -1;
        next.ballVx = inwardDir * (220 + rng.nextFloat() * 80);
        next.ballVy = -380;
        next.stallSec = 0;
        next.trail = [{ x: next.ballX, y: next.ballY }];
      }
    }
  }

  return next;
}

// ============================================================================
// Match State Machine (3-Ball Score Sync, Finish Game, Winner Crown, Rematch)
// ============================================================================

function addPinballLog(
  state: PinballState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `pinball_${rng.now()}_${pinballLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function clonePinballState(state: PinballState): PinballState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getPinballPlayer(
  state: PinballState,
  playerId: string
): PinballPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function applyPinballStats(
  target: PinballPlayer,
  scoresMap: Record<string, number>,
  patch: {
    score?: number;
    ballsLeft?: number;
    maxMultiplier?: number;
    bumperHits?: number;
  }
): void {
  if (typeof patch.score === 'number' && Number.isFinite(patch.score)) {
    target.score = Math.max(0, Math.floor(patch.score));
    scoresMap[target.id] = target.score;
  }
  if (typeof patch.ballsLeft === 'number' && Number.isFinite(patch.ballsLeft)) {
    target.ballsLeft = clamp(Math.floor(patch.ballsLeft), 0, 5);
  }
  if (typeof patch.maxMultiplier === 'number' && Number.isFinite(patch.maxMultiplier)) {
    target.maxMultiplier = Math.max(target.maxMultiplier, clamp(Math.floor(patch.maxMultiplier), 1, 4));
  }
  if (typeof patch.bumperHits === 'number' && Number.isFinite(patch.bumperHits)) {
    target.bumperHits = Math.max(0, Math.floor(patch.bumperHits));
  }
}

export function createInitialPinballState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<PinballSettings>,
  rng: RngProvider = defaultRng
): PinballState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Pinball Vũ Trụ 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: PinballPlayer[] = playerInputs.slice(0, 4).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    ballsLeft: settings.totalBalls,
    maxMultiplier: 1,
    bumperHits: 0,
    finished: false,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const statusText = `Phóng ${settings.totalBalls} bi Pinball Vũ Trụ! Phá 3 bia mục tiêu nhân điểm lên ×4!`;

  const state: PinballState = {
    phase: 'playing',
    settings,
    totalBalls: settings.totalBalls,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '🕹️ PINBALL VŨ TRỤ SẴN SÀNG!',
    logs: [],
    updatedAt: rng.now(),
  };

  addPinballLog(state, '🕹️', statusText, rng);
  return state;
}

export function applyPinballAction(
  prevState: PinballState,
  action: PinballAction,
  rng: RngProvider = defaultRng
): PinballActionResult {
  const actor = getPinballPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_SCORE': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = clonePinballState(prevState);
      const nextActor = getPinballPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      applyPinballStats(nextActor, next.scores, action);
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_GAME': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = clonePinballState(prevState);
      const nextActor = getPinballPlayer(next, actor.id)!;

      applyPinballStats(nextActor, next.scores, action);
      nextActor.ballsLeft = 0;
      nextActor.finished = true;
      next.updatedAt = rng.now();

      addPinballLog(
        next,
        '🕹️',
        `${nextActor.name} kết thúc 3 bi Pinball với ${nextActor.score} điểm (Max ×${nextActor.maxMultiplier})!`,
        rng,
        nextActor.id
      );

      if (next.players.every((p) => p.finished)) {
        const sorted = [...next.players].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.maxMultiplier !== a.maxMultiplier) return b.maxMultiplier - a.maxMultiplier;
          return b.bumperHits - a.bumperHits;
        });
        const champ = sorted[0];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.lastBanner = `🏆 ${champ.name} VUA PINBALL VŨ TRỤ (${champ.score} điểm)!`;
        next.statusText = `${champ.name} chiến thắng với ${champ.score} điểm · Max ×${champ.maxMultiplier}!`;
        addPinballLog(next, '🏆', next.statusText, rng, champ.id);
      } else {
        next.statusText = `${nextActor.name} chốt ${nextActor.score} điểm — đang chờ đối thủ...`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = clonePinballState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      for (const p of next.players) {
        p.score = 0;
        p.ballsLeft = next.settings.totalBalls;
        p.maxMultiplier = 1;
        p.bumperHits = 0;
        p.finished = false;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 VÁN PINBALL #${next.roundNumber} KHỞI ĐỘNG!`;
      next.statusText = `${actor.name} mở ván Pinball Vũ Trụ #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addPinballLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
