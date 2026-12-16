import type {
  PongBotLevel,
  PongFrameState,
  PongPaddle,
  PongSide,
  PongStepResult,
} from './types.js';

export const PONG_WIDTH = 1000;
export const PONG_HEIGHT = 560;
export const PONG_CENTER_X = PONG_WIDTH / 2;
export const PONG_CENTER_Y = PONG_HEIGHT / 2;
export const PONG_BALL_RADIUS = 13;
export const PONG_PADDLE_WIDTH = 16;
export const PONG_PADDLE_HEIGHT = 112;
export const PONG_LEFT_PADDLE_X = 46;
export const PONG_RIGHT_PADDLE_X = PONG_WIDTH - 46;
export const PONG_BASE_BALL_SPEED = 520;
export const PONG_MAX_BALL_SPEED = 1120;

export interface PongPhysicsOptions {
  leftMaxSpeed?: number;
  rightMaxSpeed?: number;
  maxPaddleSpeed?: number;
  speedBoostPerHit?: number;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export function clampPongPaddleY(y: number, paddleHeight = PONG_PADDLE_HEIGHT): number {
  const half = paddleHeight / 2;
  return clamp(y, half + 8, PONG_HEIGHT - half - 8);
}

/**
 * Creates a fresh normalized 1000 × 560 Neon Pong arena frame serving toward `serveToSide`.
 */
export function createInitialPongFrame(
  serveToSide: PongSide = 'right',
  countdownSec = 0,
  serveAngleRad = 0.22
): PongFrameState {
  const dir = serveToSide === 'right' ? 1 : -1;
  const clampedAngle = clamp(serveAngleRad, -0.55, 0.55);

  return {
    width: PONG_WIDTH,
    height: PONG_HEIGHT,
    ball: {
      x: PONG_CENTER_X,
      y: PONG_CENTER_Y,
      vx: Math.cos(clampedAngle) * PONG_BASE_BALL_SPEED * dir,
      vy: Math.sin(clampedAngle) * PONG_BASE_BALL_SPEED,
      radius: PONG_BALL_RADIUS,
      spin: 0,
    },
    leftPaddle: {
      x: PONG_LEFT_PADDLE_X,
      y: PONG_CENTER_Y,
      vy: 0,
      width: PONG_PADDLE_WIDTH,
      height: PONG_PADDLE_HEIGHT,
    },
    rightPaddle: {
      x: PONG_RIGHT_PADDLE_X,
      y: PONG_CENTER_Y,
      vy: 0,
      width: PONG_PADDLE_WIDTH,
      height: PONG_PADDLE_HEIGHT,
    },
    rallyCount: 0,
    maxRally: 0,
    countdownSec: Math.max(0, countdownSec),
  };
}

function movePongPaddle(
  paddle: PongPaddle,
  targetY: number | null,
  subDt: number,
  maxSpeed: number
): void {
  if (targetY === null || !Number.isFinite(targetY) || !Number.isFinite(subDt) || subDt <= 0) {
    paddle.vy *= 0.8;
    return;
  }
  const desiredY = clampPongPaddleY(targetY, paddle.height);
  const dy = desiredY - paddle.y;
  const maxStep = maxSpeed * subDt;
  const nextY = Math.abs(dy) > maxStep ? paddle.y + Math.sign(dy) * maxStep : desiredY;
  paddle.vy = (nextY - paddle.y) / subDt;
  paddle.y = nextY;
}

function checkPaddleBounce(
  frame: PongFrameState,
  paddle: PongPaddle,
  side: PongSide,
  speedBoostPerHit: number
): { x: number; y: number; speed: number } | null {
  const ball = frame.ball;
  const halfW = paddle.width / 2;
  const halfH = paddle.height / 2;

  const movingTowardPaddle = side === 'left' ? ball.vx < 0 : ball.vx > 0;
  if (!movingTowardPaddle) return null;

  const closestX = clamp(ball.x, paddle.x - halfW, paddle.x + halfW);
  const closestY = clamp(ball.y, paddle.y - halfH, paddle.y + halfH);
  const dx = ball.x - closestX;
  const dy = ball.y - closestY;

  if (dx * dx + dy * dy > ball.radius * ball.radius) {
    return null;
  }

  // Bounce cleanly off front face with angle + spin acceleration!
  const relHit = clamp((ball.y - paddle.y) / halfH, -1, 1);
  const maxBounceAngle = (56 * Math.PI) / 180;
  const bounceAngle = relHit * maxBounceAngle;

  const currentSpeed = Math.hypot(ball.vx, ball.vy);
  const nextSpeed = Math.min(
    PONG_MAX_BALL_SPEED,
    Math.max(PONG_BASE_BALL_SPEED, currentSpeed * speedBoostPerHit + 16)
  );

  const dir = side === 'left' ? 1 : -1;
  ball.vx = Math.cos(bounceAngle) * nextSpeed * dir;
  ball.vy = Math.sin(bounceAngle) * nextSpeed + paddle.vy * 0.14;
  ball.spin = clamp(ball.spin * 0.35 + (paddle.vy / 600) * 1.4, -3.5, 3.5);

  // Separate ball outside paddle front face
  ball.x =
    side === 'left'
      ? paddle.x + halfW + ball.radius + 1
      : paddle.x - halfW - ball.radius - 1;

  frame.rallyCount += 1;
  if (frame.rallyCount > frame.maxRally) {
    frame.maxRally = frame.rallyCount;
  }

  return {
    x: side === 'left' ? paddle.x + halfW : paddle.x - halfW,
    y: ball.y,
    speed: nextSpeed,
  };
}

/**
 * Pure deterministic sub-stepped 60fps physics step for Neon Pong:
 * handles ball spin acceleration, rally tracking, paddle deflections, wall bounces, and goals.
 */
export function stepPongFrame(
  prevFrame: PongFrameState,
  rawDt: number,
  leftTargetY: number | null,
  rightTargetY: number | null,
  options: PongPhysicsOptions = {}
): PongStepResult {
  const dt = clamp(rawDt, 0, 0.05);
  const leftMaxSpeed = options.leftMaxSpeed ?? options.maxPaddleSpeed ?? 980;
  const rightMaxSpeed = options.rightMaxSpeed ?? options.maxPaddleSpeed ?? 980;
  const speedBoostPerHit = options.speedBoostPerHit ?? 1.05;

  const frame: PongFrameState = {
    ...prevFrame,
    ball: { ...prevFrame.ball },
    leftPaddle: { ...prevFrame.leftPaddle },
    rightPaddle: { ...prevFrame.rightPaddle },
  };

  if (dt <= 0) {
    return { frame, scoredBy: null, wallHit: false, paddleHit: null, impactPoint: null };
  }

  if (frame.countdownSec > 0) {
    frame.countdownSec = Math.max(0, frame.countdownSec - dt);
    movePongPaddle(frame.leftPaddle, leftTargetY, dt, leftMaxSpeed);
    movePongPaddle(frame.rightPaddle, rightTargetY, dt, rightMaxSpeed);
    return { frame, scoredBy: null, wallHit: false, paddleHit: null, impactPoint: null };
  }

  const speed = Math.hypot(frame.ball.vx, frame.ball.vy);
  const subSteps = speed > 620 || dt > 0.018 ? 3 : 2;
  const subDt = dt / subSteps;

  let wallHit = false;
  let paddleHit: PongSide | null = null;
  let impactPoint: { x: number; y: number; speed: number } | null = null;

  for (let s = 0; s < subSteps; s++) {
    movePongPaddle(frame.leftPaddle, leftTargetY, subDt, leftMaxSpeed);
    movePongPaddle(frame.rightPaddle, rightTargetY, subDt, rightMaxSpeed);

    // Apply subtle Magnus spin curve to vertical velocity
    frame.ball.vy += frame.ball.spin * subDt * 95;
    frame.ball.spin *= Math.pow(0.992, subDt * 60);

    frame.ball.x += frame.ball.vx * subDt;
    frame.ball.y += frame.ball.vy * subDt;

    // Top & bottom wall bounces
    if (frame.ball.y < frame.ball.radius) {
      frame.ball.y = frame.ball.radius;
      frame.ball.vy = Math.abs(frame.ball.vy);
      frame.ball.spin *= -0.5;
      wallHit = true;
    } else if (frame.ball.y > frame.height - frame.ball.radius) {
      frame.ball.y = frame.height - frame.ball.radius;
      frame.ball.vy = -Math.abs(frame.ball.vy);
      frame.ball.spin *= -0.5;
      wallHit = true;
    }

    // Paddle collisions
    const leftHit = checkPaddleBounce(frame, frame.leftPaddle, 'left', speedBoostPerHit);
    if (leftHit) {
      paddleHit = 'left';
      impactPoint = leftHit;
    }
    const rightHit = checkPaddleBounce(frame, frame.rightPaddle, 'right', speedBoostPerHit);
    if (rightHit) {
      paddleHit = 'right';
      impactPoint = rightHit;
    }

    // Goal detection
    if (frame.ball.x < -frame.ball.radius) {
      return {
        frame,
        scoredBy: 'right',
        wallHit,
        paddleHit,
        impactPoint: { x: 4, y: frame.ball.y, speed: Math.hypot(frame.ball.vx, frame.ball.vy) },
      };
    }
    if (frame.ball.x > frame.width + frame.ball.radius) {
      return {
        frame,
        scoredBy: 'left',
        wallHit,
        paddleHit,
        impactPoint: {
          x: frame.width - 4,
          y: frame.ball.y,
          speed: Math.hypot(frame.ball.vx, frame.ball.vy),
        },
      };
    }
  }

  return { frame, scoredBy: null, wallHit, paddleHit, impactPoint };
}

export function getPongBotSpeed(botLevel: PongBotLevel): number {
  switch (botLevel) {
    case 'chill':
      return 410;
    case 'pro':
      return 790;
    case 'normal':
    default:
      return 580;
  }
}

/**
 * Predictive Pong Bot AI: tracks incoming trajectory (including 1 wall reflection on 'pro'),
 * drifts smoothly back toward center when ball is heading away.
 */
export function computePongBotTargetY(
  frame: PongFrameState,
  side: PongSide,
  botLevel: PongBotLevel = 'normal'
): number {
  const isLeft = side === 'left';
  const paddle = isLeft ? frame.leftPaddle : frame.rightPaddle;
  const ball = frame.ball;
  const headingTowardMe = isLeft ? ball.vx < -10 : ball.vx > 10;

  if (!headingTowardMe) {
    // Gently recenter while watching ball
    return clampPongPaddleY(
      PONG_CENTER_Y + (ball.y - PONG_CENTER_Y) * 0.35,
      paddle.height
    );
  }

  if (botLevel === 'chill') {
    return clampPongPaddleY(ball.y, paddle.height);
  }

  // Predict Y at paddle X (including 1 wall bounce reflection)
  const distX = Math.abs(paddle.x - ball.x);
  const timeToReach = Math.min(1.4, distX / Math.max(80, Math.abs(ball.vx)));
  let predY = ball.y + ball.vy * timeToReach;

  const span = frame.height - 2 * ball.radius;
  if (botLevel === 'pro' && span > 0) {
    let offset = predY - ball.radius;
    offset = ((offset % (2 * span)) + 2 * span) % (2 * span);
    predY = offset <= span ? ball.radius + offset : frame.height - ball.radius - (offset - span);
    // Slight intentional edge offset for sharp angled returns
    const angleBias = ball.y > PONG_CENTER_Y ? -20 : 20;
    predY += angleBias;
  } else {
    predY = clamp(predY, ball.radius, frame.height - ball.radius);
  }

  return clampPongPaddleY(predY, paddle.height);
}
