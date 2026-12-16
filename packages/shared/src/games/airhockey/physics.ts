import type {
  AirHockeyBotLevel,
  AirHockeyImpact,
  AirHockeyPaddle,
  AirHockeyRinkState,
  AirHockeySide,
  AirHockeyStepResult,
  AirHockeyTargetPoint,
} from './types.js';

export const AIR_HOCKEY_WIDTH = 1000;
export const AIR_HOCKEY_HEIGHT = 560;
export const AIR_HOCKEY_CENTER_X = AIR_HOCKEY_WIDTH / 2;
export const AIR_HOCKEY_CENTER_Y = AIR_HOCKEY_HEIGHT / 2;
export const AIR_HOCKEY_GOAL_HALF_HEIGHT = 105;
export const AIR_HOCKEY_PUCK_RADIUS = 22;
export const AIR_HOCKEY_PADDLE_RADIUS = 36;
export const AIR_HOCKEY_MAX_PUCK_SPEED = 1180;

export interface AirHockeyPhysicsOptions {
  maxPaddleSpeed?: number;
  leftMaxSpeed?: number;
  rightMaxSpeed?: number;
  wallRestitution?: number;
  paddleRestitution?: number;
  frictionPer60Hz?: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampAirHockeyPaddleTarget(
  side: AirHockeySide,
  target: AirHockeyTargetPoint,
  radius = AIR_HOCKEY_PADDLE_RADIUS
): AirHockeyTargetPoint {
  const minX = side === 'left' ? radius : AIR_HOCKEY_CENTER_X + radius;
  const maxX = side === 'left' ? AIR_HOCKEY_CENTER_X - radius : AIR_HOCKEY_WIDTH - radius;
  const minY = radius;
  const maxY = AIR_HOCKEY_HEIGHT - radius;
  return {
    x: clamp(target.x, minX, maxX),
    y: clamp(target.y, minY, maxY),
  };
}

/**
 * Creates a fresh normalized 1000 × 560 rink state.
 * When `serveToSide` is given, places the puck slightly inside that side's half for a clean serve.
 */
export function createInitialRinkState(
  serveToSide: AirHockeySide | null = null,
  countdownSec = 0
): AirHockeyRinkState {
  const puckX =
    serveToSide === 'left'
      ? AIR_HOCKEY_CENTER_X - 90
      : serveToSide === 'right'
      ? AIR_HOCKEY_CENTER_X + 90
      : AIR_HOCKEY_CENTER_X;

  return {
    width: AIR_HOCKEY_WIDTH,
    height: AIR_HOCKEY_HEIGHT,
    goalHalfHeight: AIR_HOCKEY_GOAL_HALF_HEIGHT,
    puck: {
      x: puckX,
      y: AIR_HOCKEY_CENTER_Y,
      vx: 0,
      vy: 0,
      radius: AIR_HOCKEY_PUCK_RADIUS,
    },
    leftPaddle: {
      x: 125,
      y: AIR_HOCKEY_CENTER_Y,
      vx: 0,
      vy: 0,
      radius: AIR_HOCKEY_PADDLE_RADIUS,
    },
    rightPaddle: {
      x: AIR_HOCKEY_WIDTH - 125,
      y: AIR_HOCKEY_CENTER_Y,
      vx: 0,
      vy: 0,
      radius: AIR_HOCKEY_PADDLE_RADIUS,
    },
    countdownSec: Math.max(0, countdownSec),
  };
}

function advancePaddle(
  paddle: AirHockeyPaddle,
  side: AirHockeySide,
  target: AirHockeyTargetPoint | null,
  subDt: number,
  maxSpeed: number
): void {
  if (
    !target ||
    !Number.isFinite(target.x) ||
    !Number.isFinite(target.y) ||
    !Number.isFinite(subDt) ||
    subDt <= 0
  ) {
    paddle.vx *= 0.8;
    paddle.vy *= 0.8;
    return;
  }

  const clamped = clampAirHockeyPaddleTarget(side, target, paddle.radius);
  const dx = clamped.x - paddle.x;
  const dy = clamped.y - paddle.y;
  const dist = Math.hypot(dx, dy);
  const maxStep = maxSpeed * subDt;

  let nextX = clamped.x;
  let nextY = clamped.y;
  if (dist > maxStep && dist > 1e-6) {
    const ratio = maxStep / dist;
    nextX = paddle.x + dx * ratio;
    nextY = paddle.y + dy * ratio;
  }

  paddle.vx = (nextX - paddle.x) / subDt;
  paddle.vy = (nextY - paddle.y) / subDt;
  paddle.x = nextX;
  paddle.y = nextY;
}

function resolvePaddleCollision(
  puck: AirHockeyRinkState['puck'],
  paddle: AirHockeyPaddle,
  restitution: number
): AirHockeyImpact | null {
  const dx = puck.x - paddle.x;
  const dy = puck.y - paddle.y;
  const dist = Math.hypot(dx, dy);
  const minDist = puck.radius + paddle.radius;

  if (dist >= minDist) {
    return null;
  }

  let nx = dist > 1e-5 ? dx / dist : paddle.x < AIR_HOCKEY_CENTER_X ? 1 : -1;
  let ny = dist > 1e-5 ? dy / dist : 0;

  // Separate overlap cleanly so puck never gets pinned inside paddle
  const overlap = minDist - dist;
  puck.x += nx * (overlap + 0.5);
  puck.y += ny * (overlap + 0.5);

  const relVx = puck.vx - paddle.vx;
  const relVy = puck.vy - paddle.vy;
  const relVn = relVx * nx + relVy * ny;

  if (relVn < 0) {
    const impulse = -(1 + restitution) * relVn;
    puck.vx += impulse * nx + paddle.vx * 0.24;
    puck.vy += impulse * ny + paddle.vy * 0.24;
  } else {
    // Gentle push even if puck was stationary and overtaken
    puck.vx += paddle.vx * 0.65 + nx * 180;
    puck.vy += paddle.vy * 0.65 + ny * 180;
  }

  // Ensure crisp feel on soft touches
  const speed = Math.hypot(puck.vx, puck.vy);
  if (speed < 280) {
    const scale = 280 / Math.max(speed, 1);
    puck.vx *= scale;
    puck.vy *= scale;
  }

  // Clamp max puck velocity
  const finalSpeed = Math.hypot(puck.vx, puck.vy);
  if (finalSpeed > AIR_HOCKEY_MAX_PUCK_SPEED) {
    const scale = AIR_HOCKEY_MAX_PUCK_SPEED / finalSpeed;
    puck.vx *= scale;
    puck.vy *= scale;
  }

  return {
    x: paddle.x + nx * paddle.radius,
    y: paddle.y + ny * paddle.radius,
    speed: Math.min(finalSpeed, AIR_HOCKEY_MAX_PUCK_SPEED),
  };
}

function resolveGoalPostCollision(
  puck: AirHockeyRinkState['puck'],
  postX: number,
  postY: number,
  restitution: number
): boolean {
  const postRadius = 7;
  const dx = puck.x - postX;
  const dy = puck.y - postY;
  const dist = Math.hypot(dx, dy);
  const minDist = puck.radius + postRadius;
  if (dist >= minDist || dist < 1e-5) return false;

  const nx = dx / dist;
  const ny = dy / dist;
  puck.x = postX + nx * (minDist + 0.5);
  puck.y = postY + ny * (minDist + 0.5);

  const vn = puck.vx * nx + puck.vy * ny;
  if (vn < 0) {
    puck.vx -= (1 + restitution) * vn * nx;
    puck.vy -= (1 + restitution) * vn * ny;
  }
  return true;
}

/**
 * Pure deterministic physics step for the 1000 × 560 Air Hockey rink.
 * Uses automatic sub-stepping so fast pucks never tunnel through walls or paddles.
 */
export function stepAirHockeyPhysics(
  prevRink: AirHockeyRinkState,
  rawDt: number,
  leftTarget: AirHockeyTargetPoint | null,
  rightTarget: AirHockeyTargetPoint | null,
  options: AirHockeyPhysicsOptions = {}
): AirHockeyStepResult {
  const dt = clamp(rawDt, 0, 0.05);
  const wallRestitution = options.wallRestitution ?? 0.94;
  const paddleRestitution = options.paddleRestitution ?? 0.92;
  const frictionPer60Hz = options.frictionPer60Hz ?? 0.993;
  const leftMaxSpeed = options.leftMaxSpeed ?? options.maxPaddleSpeed ?? 1650;
  const rightMaxSpeed = options.rightMaxSpeed ?? options.maxPaddleSpeed ?? 1650;

  const rink: AirHockeyRinkState = {
    ...prevRink,
    puck: { ...prevRink.puck },
    leftPaddle: { ...prevRink.leftPaddle },
    rightPaddle: { ...prevRink.rightPaddle },
  };

  if (dt <= 0) {
    return { rink, scoredBy: null, wallHit: false, paddleHit: null, impactPoint: null };
  }

  // During pre-serve countdown, allow players to position paddles while puck stays held
  if (rink.countdownSec > 0) {
    rink.countdownSec = Math.max(0, rink.countdownSec - dt);
    advancePaddle(rink.leftPaddle, 'left', leftTarget, dt, leftMaxSpeed);
    advancePaddle(rink.rightPaddle, 'right', rightTarget, dt, rightMaxSpeed);
    return { rink, scoredBy: null, wallHit: false, paddleHit: null, impactPoint: null };
  }

  const initialSpeed = Math.hypot(rink.puck.vx, rink.puck.vy);
  const subSteps = initialSpeed > 450 || dt > 0.018 ? 3 : 2;
  const subDt = dt / subSteps;

  let wallHit = false;
  let paddleHit: AirHockeySide | null = null;
  let impactPoint: AirHockeyImpact | null = null;

  const goalTop = AIR_HOCKEY_CENTER_Y - rink.goalHalfHeight;
  const goalBottom = AIR_HOCKEY_CENTER_Y + rink.goalHalfHeight;

  for (let s = 0; s < subSteps; s++) {
    advancePaddle(rink.leftPaddle, 'left', leftTarget, subDt, leftMaxSpeed);
    advancePaddle(rink.rightPaddle, 'right', rightTarget, subDt, rightMaxSpeed);

    rink.puck.x += rink.puck.vx * subDt;
    rink.puck.y += rink.puck.vy * subDt;

    // Elastic paddle collisions
    const leftHit = resolvePaddleCollision(rink.puck, rink.leftPaddle, paddleRestitution);
    if (leftHit) {
      paddleHit = 'left';
      impactPoint = leftHit;
    }
    const rightHit = resolvePaddleCollision(rink.puck, rink.rightPaddle, paddleRestitution);
    if (rightHit) {
      paddleHit = 'right';
      impactPoint = rightHit;
    }

    // Top and bottom rail bounces
    if (rink.puck.y < rink.puck.radius) {
      rink.puck.y = rink.puck.radius;
      rink.puck.vy = Math.abs(rink.puck.vy) * wallRestitution;
      wallHit = true;
    } else if (rink.puck.y > rink.height - rink.puck.radius) {
      rink.puck.y = rink.height - rink.puck.radius;
      rink.puck.vy = -Math.abs(rink.puck.vy) * wallRestitution;
      wallHit = true;
    }

    // Goal post circle collisions
    if (
      resolveGoalPostCollision(rink.puck, 0, goalTop, wallRestitution) ||
      resolveGoalPostCollision(rink.puck, 0, goalBottom, wallRestitution) ||
      resolveGoalPostCollision(rink.puck, rink.width, goalTop, wallRestitution) ||
      resolveGoalPostCollision(rink.puck, rink.width, goalBottom, wallRestitution)
    ) {
      wallHit = true;
    }

    const inGoalMouth = Math.abs(rink.puck.y - AIR_HOCKEY_CENTER_Y) < rink.goalHalfHeight;

    // Goal detection when puck fully crosses left (x < 0) or right (x > width) goal line inside mouth
    if (inGoalMouth) {
      if (rink.puck.x < 0) {
        return {
          rink,
          scoredBy: 'right',
          wallHit,
          paddleHit,
          impactPoint: { x: 8, y: rink.puck.y, speed: Math.hypot(rink.puck.vx, rink.puck.vy) },
        };
      }
      if (rink.puck.x > rink.width) {
        return {
          rink,
          scoredBy: 'left',
          wallHit,
          paddleHit,
          impactPoint: {
            x: rink.width - 8,
            y: rink.puck.y,
            speed: Math.hypot(rink.puck.vx, rink.puck.vy),
          },
        };
      }
    } else {
      // Solid end walls outside the goal mouth
      if (rink.puck.x < rink.puck.radius) {
        rink.puck.x = rink.puck.radius;
        rink.puck.vx = Math.abs(rink.puck.vx) * wallRestitution;
        wallHit = true;
      } else if (rink.puck.x > rink.width - rink.puck.radius) {
        rink.puck.x = rink.width - rink.puck.radius;
        rink.puck.vx = -Math.abs(rink.puck.vx) * wallRestitution;
        wallHit = true;
      }
    }

    // Smooth air-table low drag & speed cap
    const drag = Math.pow(frictionPer60Hz, subDt * 60);
    rink.puck.vx *= drag;
    rink.puck.vy *= drag;

    const speed = Math.hypot(rink.puck.vx, rink.puck.vy);
    if (speed > AIR_HOCKEY_MAX_PUCK_SPEED) {
      const scale = AIR_HOCKEY_MAX_PUCK_SPEED / speed;
      rink.puck.vx *= scale;
      rink.puck.vy *= scale;
    }
  }

  return { rink, scoredBy: null, wallHit, paddleHit, impactPoint };
}

export function getAirHockeyBotSpeed(botLevel: AirHockeyBotLevel): number {
  switch (botLevel) {
    case 'chill':
      return 520;
    case 'pro':
      return 1040;
    case 'normal':
    default:
      return 760;
  }
}

/**
 * Pure Smart Physics Bot AI:
 * - Guards goal crease smoothly when puck is in opponent's half.
 * - Circles behind puck if puck slips behind paddle (avoids own-goals!).
 * - Predicts puck trajectory & strikes angled / bank shots toward opponent's goal when puck enters Bot's half.
 */
export function computeAirHockeyBotTarget(
  rink: AirHockeyRinkState,
  side: AirHockeySide,
  botLevel: AirHockeyBotLevel = 'normal'
): AirHockeyTargetPoint {
  const isLeft = side === 'left';
  const paddle = isLeft ? rink.leftPaddle : rink.rightPaddle;
  const puck = rink.puck;

  const predictHorizon = botLevel === 'pro' ? 0.14 : botLevel === 'normal' ? 0.09 : 0.04;
  const predX = clamp(puck.x + puck.vx * predictHorizon, puck.radius, rink.width - puck.radius);
  let predY = puck.y + puck.vy * predictHorizon;
  if (predY < puck.radius) predY = 2 * puck.radius - predY;
  if (predY > rink.height - puck.radius) predY = 2 * (rink.height - puck.radius) - predY;
  predY = clamp(predY, puck.radius, rink.height - puck.radius);

  const puckInMyHalf = isLeft ? puck.x <= AIR_HOCKEY_CENTER_X + 12 : puck.x >= AIR_HOCKEY_CENTER_X - 12;
  const headingTowardMe = isLeft ? puck.vx < -40 : puck.vx > 40;

  // 1. Defensive crease positioning when puck is away on opponent's half
  if (!puckInMyHalf) {
    const creaseX = isLeft ? 102 : rink.width - 102;
    const trackY = headingTowardMe
      ? clamp(predY, AIR_HOCKEY_CENTER_Y - 95, AIR_HOCKEY_CENTER_Y + 95)
      : AIR_HOCKEY_CENTER_Y + (puck.y - AIR_HOCKEY_CENTER_Y) * 0.42;
    return clampAirHockeyPaddleTarget(side, { x: creaseX, y: trackY }, paddle.radius);
  }

  // 2. If puck slipped behind Bot's paddle (between paddle and own goal), loop around cleanly!
  const puckBehindPaddle = isLeft ? puck.x < paddle.x - 10 : puck.x > paddle.x + 10;
  if (puckBehindPaddle) {
    const retreatX = isLeft
      ? Math.max(paddle.radius + 10, puck.x - 45)
      : Math.min(rink.width - paddle.radius - 10, puck.x + 45);
    const dodgeDir = puck.y >= AIR_HOCKEY_CENTER_Y ? -1 : 1;
    const dodgeY = clamp(puck.y + dodgeDir * 72, paddle.radius, rink.height - paddle.radius);
    return clampAirHockeyPaddleTarget(side, { x: retreatX, y: dodgeY }, paddle.radius);
  }

  // 3. Attack / Intercept inside Bot's half with smart angled shot alignment
  const oppGoalX = isLeft ? rink.width : 0;
  // Pro aims smart angled corners / gentle bank shots; Normal aims slightly off-center
  const aimOffset =
    botLevel === 'pro'
      ? puck.y > AIR_HOCKEY_CENTER_Y
        ? -62
        : 62
      : botLevel === 'normal'
      ? puck.y > AIR_HOCKEY_CENTER_Y
        ? -28
        : 28
      : 0;
  const aimY = AIR_HOCKEY_CENTER_Y + aimOffset;

  const shotDx = oppGoalX - predX;
  const shotDy = aimY - predY;
  const shotLen = Math.hypot(shotDx, shotDy) || 1;
  const dirX = shotDx / shotLen;
  const dirY = shotDy / shotLen;

  // Strike through the puck along the desired shot line!
  const strikeLead = botLevel === 'chill' ? 4 : 18;
  const targetX = predX + dirX * strikeLead;
  const targetY = predY + dirY * strikeLead;

  return clampAirHockeyPaddleTarget(side, { x: targetX, y: targetY }, paddle.radius);
}
