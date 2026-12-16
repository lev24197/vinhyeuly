import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_MINI_SOCCER_SETTINGS,
  MINI_SOCCER_BALL_RADIUS,
  MINI_SOCCER_CENTER_X,
  MINI_SOCCER_CENTER_Y,
  MINI_SOCCER_GOAL_HALF_HEIGHT,
  MINI_SOCCER_HEIGHT,
  MINI_SOCCER_PLAYER_RADIUS,
  MINI_SOCCER_POWERUP_RADIUS,
  MINI_SOCCER_WIDTH,
  type MiniSoccerAction,
  type MiniSoccerActionResult,
  type MiniSoccerFrame,
  type MiniSoccerInput,
  type MiniSoccerPlayer,
  type MiniSoccerSettings,
  type MiniSoccerSide,
  type MiniSoccerState,
  type MiniSoccerStepResult,
  type MiniSoccerStriker,
} from './types.js';

let miniSoccerLogCounter = 1;
let miniSoccerPowerupId = 1;

const BASE_PLAYER_SPEED = 415;
const BOOSTED_SPEED_MULT = 1.32;
const DASH_SPEED = 860;
const DASH_DURATION_SEC = 0.24;
const DASH_COOLDOWN_SEC = 1.55;
const DASH_KICK_SPEED = 940;
const MAX_BALL_SPEED = 1080;
const BALL_FRICTION_PER_60FPS = 0.988;
const POWERUP_DURATION_SEC = 5.5;
const POWERUP_RESPAWN_SEC = 8.5;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function addMiniSoccerLog(
  state: MiniSoccerState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `minisoccer_log_${rng.now()}_${miniSoccerLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 60);
}

function cloneMiniSoccerState(state: MiniSoccerState): MiniSoccerState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    scoreHistory: state.scoreHistory.map((g) => ({ ...g })),
    logs: [...state.logs],
  };
}

function normalizeMiniSoccerSettings(
  partial?: Partial<MiniSoccerSettings>
): MiniSoccerSettings {
  const rawTarget =
    typeof partial?.targetScore === 'number' && Number.isFinite(partial.targetScore)
      ? Math.round(partial.targetScore)
      : DEFAULT_MINI_SOCCER_SETTINGS.targetScore;
  const targetScore = clamp(rawTarget, 3, 15);

  const rawDuration =
    typeof partial?.matchDurationSec === 'number' && Number.isFinite(partial.matchDurationSec)
      ? Math.round(partial.matchDurationSec)
      : DEFAULT_MINI_SOCCER_SETTINGS.matchDurationSec;
  const matchDurationSec = clamp(rawDuration, 45, 300);

  const gamePace =
    partial?.gamePace === 'relaxed' ||
    partial?.gamePace === 'normal' ||
    partial?.gamePace === 'fast'
      ? partial.gamePace
      : undefined;

  return gamePace
    ? { targetScore, matchDurationSec, gamePace }
    : { targetScore, matchDurationSec };
}

export function getMiniSoccerPlayer(
  state: MiniSoccerState,
  playerId: string
): MiniSoccerPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getMiniSoccerPlayerBySide(
  state: MiniSoccerState,
  side: MiniSoccerSide
): MiniSoccerPlayer | undefined {
  return state.players.find((p) => p.side === side);
}

export function createInitialMiniSoccerState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<MiniSoccerSettings>,
  rng: RngProvider = defaultRng
): MiniSoccerState {
  if (playerInputs.length < 2) {
    throw new Error('Cần 2 cầu thủ để bắt đầu trận Bóng Đá Mini 60fps.');
  }

  const settings = normalizeMiniSoccerSettings(partialSettings);
  const two = playerInputs.slice(0, 2);

  const players: MiniSoccerPlayer[] = [
    {
      id: two[0].id,
      name: two[0].name,
      avatarId: two[0].avatarId,
      color: two[0].color || '#F43F5E',
      isBot: Boolean(two[0].isBot),
      side: 'left',
      goals: 0,
      dashes: 0,
    },
    {
      id: two[1].id,
      name: two[1].name,
      avatarId: two[1].avatarId,
      color: two[1].color || '#06B6D4',
      isBot: Boolean(two[1].isBot),
      side: 'right',
      goals: 0,
      dashes: 0,
    },
  ];

  const scores: Record<string, number> = {
    [players[0].id]: 0,
    [players[1].id]: 0,
  };

  const statusText = `Khai cuộc Bóng Đá Mini 60fps! Chạm ${settings.targetScore} bàn để vô địch.`;

  const state: MiniSoccerState = {
    phase: 'playing',
    settings,
    players,
    scores,
    roundNumber: 1,
    kickoffSide: 'left',
    winnerId: null,
    lastGoalBy: null,
    scoreHistory: [],
    statusText,
    lastBanner: '⚽ KHAI CUỘC!',
    logs: [],
    updatedAt: rng.now(),
  };

  addMiniSoccerLog(state, '⚽', statusText, rng);
  return state;
}

export function applyMiniSoccerAction(
  prevState: MiniSoccerState,
  action: MiniSoccerAction,
  rng: RngProvider = defaultRng
): MiniSoccerActionResult {
  const actor = getMiniSoccerPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Cầu thủ không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'SCORE_GOAL': {
      if (prevState.phase === 'game_over') {
        return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc!' };
      }
      const scorer = getMiniSoccerPlayerBySide(prevState, action.scorerSide);
      if (!scorer) {
        return { state: prevState, ok: false, error: 'Bên ghi bàn không hợp lệ.' };
      }

      const next = cloneMiniSoccerState(prevState);
      const nextScorer = getMiniSoccerPlayerBySide(next, action.scorerSide)!;
      nextScorer.goals += 1;
      next.scores[nextScorer.id] = nextScorer.goals;
      next.lastGoalBy = nextScorer.id;
      next.kickoffSide = action.scorerSide === 'left' ? 'right' : 'left';
      next.updatedAt = rng.now();

      const leftP = getMiniSoccerPlayerBySide(next, 'left')!;
      const rightP = getMiniSoccerPlayerBySide(next, 'right')!;

      next.scoreHistory.push({
        scorerId: nextScorer.id,
        scorerName: nextScorer.name,
        scorerSide: action.scorerSide,
        leftGoals: leftP.goals,
        rightGoals: rightP.goals,
        timestamp: rng.now(),
      });

      if (nextScorer.goals >= next.settings.targetScore) {
        next.phase = 'game_over';
        next.winnerId = nextScorer.id;
        next.lastBanner = `🏆 ${nextScorer.name} VÔ ĐỊCH (${leftP.goals} – ${rightP.goals})!`;
        next.statusText = `${nextScorer.name} ghi bàn quyết định và thắng chung cuộc ${leftP.goals} – ${rightP.goals}!`;
        addMiniSoccerLog(next, '🏆', next.statusText, rng, nextScorer.id);
        return { state: next, ok: true };
      }

      next.phase = 'goal_pause';
      next.lastBanner = `⚽ VÀO!!! ${nextScorer.name} (${leftP.goals} – ${rightP.goals})`;
      next.statusText = `${nextScorer.name} sút tung lưới! Tỉ số ${leftP.goals} – ${rightP.goals}.`;
      addMiniSoccerLog(next, '⚽', next.statusText, rng, nextScorer.id);
      return { state: next, ok: true };
    }

    case 'NEXT_KICKOFF': {
      if (prevState.phase === 'game_over') {
        return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc!' };
      }
      if (prevState.phase === 'playing') {
        return { state: prevState, ok: true };
      }
      const next = cloneMiniSoccerState(prevState);
      next.phase = 'playing';
      next.lastBanner = '⚽ GIAO BÓNG!';
      next.statusText = 'Tiếp tục thi đấu — tranh bóng giữa sân!';
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_MATCH': {
      if (prevState.phase === 'game_over') {
        return { state: prevState, ok: true };
      }
      const next = cloneMiniSoccerState(prevState);
      const leftP = getMiniSoccerPlayerBySide(next, 'left')!;
      const rightP = getMiniSoccerPlayerBySide(next, 'right')!;
      next.phase = 'game_over';
      next.updatedAt = rng.now();

      if (action.winnerSide === 'left') {
        next.winnerId = leftP.id;
        next.lastBanner = `⏱️ HẾT GIỜ! ${leftP.name} THẮNG (${leftP.goals} – ${rightP.goals})`;
        next.statusText = `Hết giờ thi đấu! ${leftP.name} giành chiến thắng ${leftP.goals} – ${rightP.goals}!`;
      } else if (action.winnerSide === 'right') {
        next.winnerId = rightP.id;
        next.lastBanner = `⏱️ HẾT GIỜ! ${rightP.name} THẮNG (${leftP.goals} – ${rightP.goals})`;
        next.statusText = `Hết giờ thi đấu! ${rightP.name} giành chiến thắng ${leftP.goals} – ${rightP.goals}!`;
      } else {
        next.winnerId = null;
        next.lastBanner = `🤝 HẾT GIỜ — HÒA KỊCH TÍNH (${leftP.goals} – ${rightP.goals})!`;
        next.statusText = `Trận đấu kết thúc với tỉ số hòa ${leftP.goals} – ${rightP.goals}!`;
      }
      addMiniSoccerLog(next, '⏱️', next.statusText, rng, next.winnerId ?? undefined);
      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneMiniSoccerState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      for (const p of next.players) {
        p.goals = 0;
        p.dashes = 0;
        next.scores[p.id] = 0;
      }
      next.kickoffSide = next.roundNumber % 2 === 0 ? 'right' : 'left';
      next.winnerId = null;
      next.lastGoalBy = null;
      next.scoreHistory = [];
      next.lastBanner = `🔄 TRẬN #${next.roundNumber} KHAI CUỘC!`;
      next.statusText = `${actor.name} bắt đầu trận Bóng Đá Mini #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addMiniSoccerLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}

/**
 * Creates a fresh normalized 1000 × 560 Mini Soccer physics frame ready for kickoff.
 */
export function createInitialMiniSoccerFrame(
  kickoffSide: MiniSoccerSide = 'left',
  countdownSec = 0.6,
  matchTimeLeftSec = DEFAULT_MINI_SOCCER_SETTINGS.matchDurationSec
): MiniSoccerFrame {
  const ballOffset = kickoffSide === 'left' ? -24 : 24;
  return {
    width: MINI_SOCCER_WIDTH,
    height: MINI_SOCCER_HEIGHT,
    goalHalfHeight: MINI_SOCCER_GOAL_HALF_HEIGHT,
    ball: {
      x: MINI_SOCCER_CENTER_X + ballOffset,
      y: MINI_SOCCER_CENTER_Y,
      vx: 0,
      vy: 0,
      radius: MINI_SOCCER_BALL_RADIUS,
      spin: 0,
      angle: 0,
    },
    leftPlayer: {
      x: 210,
      y: MINI_SOCCER_CENTER_Y,
      vx: 0,
      vy: 0,
      radius: MINI_SOCCER_PLAYER_RADIUS,
      side: 'left',
      facingX: 1,
      facingY: 0,
      dashTimer: 0,
      dashCooldown: 0,
      speedBoostTimer: 0,
    },
    rightPlayer: {
      x: MINI_SOCCER_WIDTH - 210,
      y: MINI_SOCCER_CENTER_Y,
      vx: 0,
      vy: 0,
      radius: MINI_SOCCER_PLAYER_RADIUS,
      side: 'right',
      facingX: -1,
      facingY: 0,
      dashTimer: 0,
      dashCooldown: 0,
      speedBoostTimer: 0,
    },
    powerup: null,
    powerupSpawnTimer: 5.5,
    kickoffCountdownSec: Math.max(0, countdownSec),
    matchTimeLeftSec: Math.max(0, matchTimeLeftSec),
  };
}

function updateStriker(
  striker: MiniSoccerStriker,
  input: MiniSoccerInput | null,
  subDt: number,
  width: number,
  height: number,
  speedScale: number
): boolean {
  let triggeredDash = false;
  striker.dashCooldown = Math.max(0, striker.dashCooldown - subDt);
  striker.speedBoostTimer = Math.max(0, striker.speedBoostTimer - subDt);

  let dirX = 0;
  let dirY = 0;
  let distToTarget = Infinity;

  if (input) {
    if (
      typeof input.targetX === 'number' &&
      typeof input.targetY === 'number' &&
      Number.isFinite(input.targetX) &&
      Number.isFinite(input.targetY)
    ) {
      const dx = input.targetX - striker.x;
      const dy = input.targetY - striker.y;
      distToTarget = Math.hypot(dx, dy);
      if (distToTarget > 4) {
        dirX = dx / distToTarget;
        dirY = dy / distToTarget;
      }
    } else if (
      typeof input.moveX === 'number' ||
      typeof input.moveY === 'number'
    ) {
      const mx = typeof input.moveX === 'number' && Number.isFinite(input.moveX) ? input.moveX : 0;
      const my = typeof input.moveY === 'number' && Number.isFinite(input.moveY) ? input.moveY : 0;
      const mag = Math.hypot(mx, my);
      if (Number.isFinite(mag) && mag > 0.05) {
        dirX = mx / Math.max(1, mag);
        dirY = my / Math.max(1, mag);
      }
    }
  }

  if (dirX !== 0 || dirY !== 0) {
    const len = Math.hypot(dirX, dirY) || 1;
    striker.facingX = dirX / len;
    striker.facingY = dirY / len;
  }

  if (input?.dash && striker.dashCooldown <= 0 && striker.dashTimer <= 0) {
    striker.dashTimer = DASH_DURATION_SEC;
    striker.dashCooldown = DASH_COOLDOWN_SEC;
    triggeredDash = true;
  }

  const boostMult = striker.speedBoostTimer > 0 ? BOOSTED_SPEED_MULT : 1;
  if (striker.dashTimer > 0) {
    striker.dashTimer = Math.max(0, striker.dashTimer - subDt);
    const dashSpeed = DASH_SPEED * boostMult * speedScale;
    striker.vx = striker.facingX * dashSpeed;
    striker.vy = striker.facingY * dashSpeed;
  } else if (dirX !== 0 || dirY !== 0) {
    const maxSpeed = BASE_PLAYER_SPEED * boostMult * speedScale;
    const desiredSpeed =
      distToTarget < 48 ? maxSpeed * clamp(distToTarget / 48, 0.2, 1) : maxSpeed;
    const targetVx = dirX * desiredSpeed;
    const targetVy = dirY * desiredSpeed;
    const blend = Math.min(1, subDt * 18);
    striker.vx += (targetVx - striker.vx) * blend;
    striker.vy += (targetVy - striker.vy) * blend;
  } else {
    const damping = Math.pow(0.82, subDt * 60);
    striker.vx *= damping;
    striker.vy *= damping;
  }

  striker.x = clamp(striker.x + striker.vx * subDt, striker.radius + 8, width - striker.radius - 8);
  striker.y = clamp(striker.y + striker.vy * subDt, striker.radius + 8, height - striker.radius - 8);

  return triggeredDash;
}

function resolveStrikerSeparation(a: MiniSoccerStriker, b: MiniSoccerStriker): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.radius + b.radius;
  if (dist >= minDist) return;

  const nx = dist > 0.001 ? dx / dist : 1;
  const ny = dist > 0.001 ? dy / dist : 0;
  const overlap = (minDist - dist) * 0.5;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;

  const relVn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relVn < 0) {
    const imp = -relVn * 0.55;
    a.vx -= nx * imp;
    a.vy -= ny * imp;
    b.vx += nx * imp;
    b.vy += ny * imp;
  }
}

function resolveStrikerBallCollision(
  striker: MiniSoccerStriker,
  ball: MiniSoccerFrame['ball'],
  justDashed: boolean
): { x: number; y: number; speed: number } | null {
  const dx = ball.x - striker.x;
  const dy = ball.y - striker.y;
  const dist = Math.hypot(dx, dy);
  const minDist = striker.radius + ball.radius;
  const kickReach = justDashed || striker.dashTimer > 0 ? minDist + 22 : minDist;

  if (dist >= kickReach) return null;

  const nx = dist > 0.001 ? dx / dist : striker.facingX;
  const ny = dist > 0.001 ? dy / dist : striker.facingY;

  if (dist < minDist) {
    ball.x = striker.x + nx * (minDist + 1);
    ball.y = striker.y + ny * (minDist + 1);
  }

  const isPowerKick = justDashed || striker.dashTimer > 0;
  if (isPowerKick) {
    const kickDirX = nx * 0.72 + striker.facingX * 0.28;
    const kickDirY = ny * 0.72 + striker.facingY * 0.28;
    const kLen = Math.hypot(kickDirX, kickDirY) || 1;
    const speed = Math.min(MAX_BALL_SPEED, DASH_KICK_SPEED);
    ball.vx = (kickDirX / kLen) * speed;
    ball.vy = (kickDirY / kLen) * speed;
    ball.spin = clamp((striker.vy * nx - striker.vx * ny) / 360, -4, 4);
    return { x: striker.x + nx * striker.radius, y: striker.y + ny * striker.radius, speed };
  }

  const relVx = ball.vx - striker.vx;
  const relVy = ball.vy - striker.vy;
  const relVn = relVx * nx + relVy * ny;

  if (relVn < 0) {
    const restitution = 0.88;
    const j = -(1 + restitution) * relVn;
    ball.vx += nx * j + striker.vx * 0.42;
    ball.vy += ny * j + striker.vy * 0.42;
  } else {
    ball.vx += nx * 165 + striker.vx * 0.35;
    ball.vy += ny * 165 + striker.vy * 0.35;
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_BALL_SPEED) {
    const s = MAX_BALL_SPEED / speed;
    ball.vx *= s;
    ball.vy *= s;
  }
  ball.spin = clamp((striker.vy * nx - striker.vx * ny) / 420, -3.5, 3.5);
  return {
    x: striker.x + nx * striker.radius,
    y: striker.y + ny * striker.radius,
    speed: Math.min(MAX_BALL_SPEED, speed),
  };
}

function resolveGoalPostBounce(
  ball: MiniSoccerFrame['ball'],
  postX: number,
  postY: number,
  postRadius = 10
): { x: number; y: number; speed: number } | null {
  const dx = ball.x - postX;
  const dy = ball.y - postY;
  const dist = Math.hypot(dx, dy);
  const minDist = ball.radius + postRadius;
  if (dist >= minDist) return null;

  const nx = dist > 0.001 ? dx / dist : 1;
  const ny = dist > 0.001 ? dy / dist : 0;
  ball.x = postX + nx * (minDist + 1);
  ball.y = postY + ny * (minDist + 1);

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= 1.85 * vn * nx;
    ball.vy -= 1.85 * vn * ny;
  }
  return { x: postX, y: postY, speed: Math.hypot(ball.vx, ball.vy) };
}

export interface MiniSoccerPhysicsOptions {
  leftSpeedScale?: number;
  rightSpeedScale?: number;
  enablePowerups?: boolean;
}

/**
 * Pure deterministic sub-stepped 60fps physics step for Mini Soccer:
 * handles striker movement, dash power-kicks, heart-speed powerups, goal posts, wall bounces, and goals.
 */
export function stepMiniSoccerPhysics(
  prevFrame: MiniSoccerFrame,
  rawDt: number,
  leftInput: MiniSoccerInput | null,
  rightInput: MiniSoccerInput | null,
  options: MiniSoccerPhysicsOptions = {}
): MiniSoccerStepResult {
  const dt = clamp(rawDt, 0, 0.05);
  const leftSpeedScale = options.leftSpeedScale ?? 1;
  const rightSpeedScale = options.rightSpeedScale ?? 1;
  const enablePowerups = options.enablePowerups !== false;

  const frame: MiniSoccerFrame = {
    ...prevFrame,
    ball: { ...prevFrame.ball },
    leftPlayer: { ...prevFrame.leftPlayer },
    rightPlayer: { ...prevFrame.rightPlayer },
    powerup: prevFrame.powerup ? { ...prevFrame.powerup } : null,
  };

  if (dt <= 0) {
    return {
      frame,
      scoredBy: null,
      wallHit: false,
      postHit: false,
      kickHit: null,
      dashTriggered: null,
      powerupCollectedBy: null,
      impactPoint: null,
    };
  }

  if (frame.kickoffCountdownSec > 0) {
    frame.kickoffCountdownSec = Math.max(0, frame.kickoffCountdownSec - dt);
    return {
      frame,
      scoredBy: null,
      wallHit: false,
      postHit: false,
      kickHit: null,
      dashTriggered: null,
      powerupCollectedBy: null,
      impactPoint: null,
    };
  }

  frame.matchTimeLeftSec = Math.max(0, frame.matchTimeLeftSec - dt);

  // Heart speedup powerup spawning near midfield
  if (enablePowerups && !frame.powerup) {
    frame.powerupSpawnTimer -= dt;
    if (frame.powerupSpawnTimer <= 0) {
      const slot = miniSoccerPowerupId % 3;
      const offsetY = slot === 0 ? -125 : slot === 1 ? 125 : 0;
      const offsetX = slot === 2 ? 0 : slot === 0 ? -55 : 55;
      frame.powerup = {
        id: miniSoccerPowerupId++,
        x: MINI_SOCCER_CENTER_X + offsetX,
        y: MINI_SOCCER_CENTER_Y + offsetY,
        radius: MINI_SOCCER_POWERUP_RADIUS,
        kind: 'heart_speed',
      };
      frame.powerupSpawnTimer = POWERUP_RESPAWN_SEC;
    }
  }

  const speed = Math.hypot(frame.ball.vx, frame.ball.vy);
  const subSteps = speed > 560 || dt > 0.018 ? 3 : 2;
  const subDt = dt / subSteps;

  const goalTop = MINI_SOCCER_CENTER_Y - frame.goalHalfHeight;
  const goalBottom = MINI_SOCCER_CENTER_Y + frame.goalHalfHeight;

  let wallHit = false;
  let postHit = false;
  let kickHit: MiniSoccerSide | null = null;
  let dashTriggered: MiniSoccerSide | null = null;
  let powerupCollectedBy: MiniSoccerSide | null = null;
  let impactPoint: { x: number; y: number; speed: number } | null = null;

  for (let s = 0; s < subSteps; s++) {
    const leftDashNow = updateStriker(
      frame.leftPlayer,
      s === 0 ? leftInput : leftInput ? { ...leftInput, dash: false } : null,
      subDt,
      frame.width,
      frame.height,
      leftSpeedScale
    );
    const rightDashNow = updateStriker(
      frame.rightPlayer,
      s === 0 ? rightInput : rightInput ? { ...rightInput, dash: false } : null,
      subDt,
      frame.width,
      frame.height,
      rightSpeedScale
    );

    if (leftDashNow) dashTriggered = 'left';
    if (rightDashNow) dashTriggered = 'right';

    resolveStrikerSeparation(frame.leftPlayer, frame.rightPlayer);

    // Collect heart speedup powerup
    if (frame.powerup) {
      for (const striker of [frame.leftPlayer, frame.rightPlayer] as const) {
        const d = Math.hypot(striker.x - frame.powerup.x, striker.y - frame.powerup.y);
        if (d < striker.radius + frame.powerup.radius) {
          striker.speedBoostTimer = POWERUP_DURATION_SEC;
          powerupCollectedBy = striker.side;
          impactPoint = { x: frame.powerup.x, y: frame.powerup.y, speed: 520 };
          frame.powerup = null;
          frame.powerupSpawnTimer = POWERUP_RESPAWN_SEC;
          break;
        }
      }
    }

    // Move ball with turf friction & subtle spin
    frame.ball.x += frame.ball.vx * subDt;
    frame.ball.y += frame.ball.vy * subDt;
    const friction = Math.pow(BALL_FRICTION_PER_60FPS, subDt * 60);
    frame.ball.vx *= friction;
    frame.ball.vy *= friction;
    frame.ball.spin *= Math.pow(0.97, subDt * 60);
    const curBallSpeed = Math.hypot(frame.ball.vx, frame.ball.vy);
    frame.ball.angle += (curBallSpeed * subDt) / Math.max(10, frame.ball.radius);

    // Striker <-> Ball collisions
    const leftHit = resolveStrikerBallCollision(frame.leftPlayer, frame.ball, leftDashNow);
    if (leftHit) {
      kickHit = 'left';
      impactPoint = leftHit;
    }
    const rightHit = resolveStrikerBallCollision(frame.rightPlayer, frame.ball, rightDashNow);
    if (rightHit) {
      kickHit = 'right';
      impactPoint = rightHit;
    }

    // Goal-post collisions
    for (const [px, py] of [
      [6, goalTop],
      [6, goalBottom],
      [frame.width - 6, goalTop],
      [frame.width - 6, goalBottom],
    ] as const) {
      const pHit = resolveGoalPostBounce(frame.ball, px, py);
      if (pHit) {
        postHit = true;
        impactPoint = pHit;
      }
    }

    // Top & bottom stadium wall bounces
    if (frame.ball.y < frame.ball.radius + 6) {
      frame.ball.y = frame.ball.radius + 6;
      frame.ball.vy = Math.abs(frame.ball.vy) * 0.86;
      wallHit = true;
    } else if (frame.ball.y > frame.height - frame.ball.radius - 6) {
      frame.ball.y = frame.height - frame.ball.radius - 6;
      frame.ball.vy = -Math.abs(frame.ball.vy) * 0.86;
      wallHit = true;
    }

    const insideGoalMouth =
      frame.ball.y > goalTop + frame.ball.radius * 0.35 &&
      frame.ball.y < goalBottom - frame.ball.radius * 0.35;

    // Left endline / goal check
    if (frame.ball.x < frame.ball.radius + 6) {
      if (insideGoalMouth) {
        if (frame.ball.x < -frame.ball.radius * 0.45) {
          return {
            frame,
            scoredBy: 'right',
            wallHit,
            postHit,
            kickHit,
            dashTriggered,
            powerupCollectedBy,
            impactPoint: { x: 6, y: frame.ball.y, speed: Math.hypot(frame.ball.vx, frame.ball.vy) },
          };
        }
      } else {
        frame.ball.x = frame.ball.radius + 6;
        frame.ball.vx = Math.abs(frame.ball.vx) * 0.84;
        wallHit = true;
      }
    }

    // Right endline / goal check
    if (frame.ball.x > frame.width - frame.ball.radius - 6) {
      if (insideGoalMouth) {
        if (frame.ball.x > frame.width + frame.ball.radius * 0.45) {
          return {
            frame,
            scoredBy: 'left',
            wallHit,
            postHit,
            kickHit,
            dashTriggered,
            powerupCollectedBy,
            impactPoint: {
              x: frame.width - 6,
              y: frame.ball.y,
              speed: Math.hypot(frame.ball.vx, frame.ball.vy),
            },
          };
        }
      } else {
        frame.ball.x = frame.width - frame.ball.radius - 6;
        frame.ball.vx = -Math.abs(frame.ball.vx) * 0.84;
        wallHit = true;
      }
    }
  }

  return {
    frame,
    scoredBy: null,
    wallHit,
    postHit,
    kickHit,
    dashTriggered,
    powerupCollectedBy,
    impactPoint,
  };
}
