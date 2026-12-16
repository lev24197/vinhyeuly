import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_BASKETBALL_SETTINGS,
  HOOPS_ARENA_H,
  HOOPS_ARENA_W,
  HOOPS_BACKBOARD_BOTTOM_Y,
  HOOPS_BACKBOARD_TOP_Y,
  HOOPS_BALL_RADIUS,
  HOOPS_BASE_HOOP_X,
  HOOPS_FLOOR_Y,
  HOOPS_GRAVITY,
  HOOPS_HOOP_SWAY_AMP,
  HOOPS_HOOP_SWAY_SPEED,
  HOOPS_HOOP_Y,
  HOOPS_MAX_SHOT_SPEED,
  HOOPS_MIN_SHOT_SPEED,
  HOOPS_RIM_OPENING,
  HOOPS_RIM_RADIUS,
  type BasketballAction,
  type BasketballActionResult,
  type BasketballFrame,
  type BasketballPlayer,
  type BasketballSettings,
  type BasketballShotVector,
  type BasketballState,
} from './types.js';

let hoopsLogCounter = 1;

const SHOOTER_SPOTS: readonly { x: number; y: number }[] = [
  { x: 142, y: 306 },
  { x: 184, y: 294 },
  { x: 118, y: 318 },
  { x: 214, y: 286 },
  { x: 158, y: 312 },
];

const PLAYER_COLORS = ['#FB7185', '#38BDF8', '#34D399', '#FACC15'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<BasketballSettings>): BasketballSettings {
  const durationSec = clamp(
    typeof partial?.durationSec === 'number' && Number.isFinite(partial.durationSec)
      ? Math.round(partial.durationSec)
      : DEFAULT_BASKETBALL_SETTINGS.durationSec,
    15,
    90
  );
  return { durationSec };
}

export function getHoopGeometry(hoopX: number, hoopY = HOOPS_HOOP_Y) {
  const halfOpen = HOOPS_RIM_OPENING * 0.5;
  const frontRimX = hoopX - halfOpen;
  const backRimX = hoopX + halfOpen;
  const backboardX = backRimX + 10;
  return {
    frontRimX,
    backRimX,
    rimY: hoopY,
    backboardX,
    backboardW: 12,
    backboardTop: HOOPS_BACKBOARD_TOP_Y,
    backboardBottom: HOOPS_BACKBOARD_BOTTOM_Y,
  };
}

export function cloneBasketballFrame(frame: BasketballFrame): BasketballFrame {
  return {
    ...frame,
    trail: frame.trail.map((pt) => ({ ...pt })),
    events: frame.events.map((e) => ({ ...e })),
  };
}

export function createBasketballFrame(
  durationSec = DEFAULT_BASKETBALL_SETTINGS.durationSec
): BasketballFrame {
  const safeDur = clamp(Math.round(durationSec), 15, 90);
  const spot = SHOOTER_SPOTS[0];

  return {
    width: HOOPS_ARENA_W,
    height: HOOPS_ARENA_H,
    durationSec: safeDur,
    timeLeftSec: safeDur,
    shooterX: spot.x,
    shooterY: spot.y,
    ballX: spot.x,
    ballY: spot.y,
    ballVx: 0,
    ballVy: 0,
    ballAngle: 0,
    ballSpin: 0,
    inFlight: false,
    touchedRim: false,
    touchedBackboard: false,
    scoredThisShot: false,
    missedThisShot: false,
    shotIndex: 1,
    isMoneyBall: false,
    hoopX: HOOPS_BASE_HOOP_X,
    hoopY: HOOPS_HOOP_Y,
    hoopSwayPhase: 0,
    netWaveSec: 0,
    resetDelaySec: 0,
    trail: [],
    score: 0,
    madeShots: 0,
    swishes: 0,
    streak: 0,
    maxStreak: 0,
    finished: false,
    events: [],
  };
}

/**
 * Closed-form analytical Swish solver from current shooter coordinates to predicted hoop center.
 * Shared by both the 1-tap `🎯 Ném Gợi Ý` helper and the live Rival Bot!
 */
export function computeRecommendedBasketballShot(
  frame: BasketballFrame
): BasketballShotVector {
  const dxApprox = Math.max(120, HOOPS_BASE_HOOP_X - frame.shooterX);
  // Crisp high rainbow arc (~54° steep entry angle) so the ball drops dead-center without touching front rim!
  const flightTime = clamp(1.14 + (dxApprox / 540) * 0.22, 1.1, 1.36);

  // Predict hoop position at exact arrival time when fire-streak sway is active!
  const targetHoopX =
    frame.streak >= 3
      ? HOOPS_BASE_HOOP_X +
        Math.sin(frame.hoopSwayPhase + flightTime * HOOPS_HOOP_SWAY_SPEED) * HOOPS_HOOP_SWAY_AMP
      : frame.hoopX;
  const targetY = frame.hoopY;

  const vx = (targetHoopX - frame.shooterX) / flightTime;
  const vy = (targetY - frame.shooterY - 0.5 * HOOPS_GRAVITY * flightTime * flightTime) / flightTime;
  const speed = Math.hypot(vx, vy);
  return {
    vx,
    vy,
    powerRatio: clamp((speed - HOOPS_MIN_SHOT_SPEED) / (HOOPS_MAX_SHOT_SPEED - HOOPS_MIN_SHOT_SPEED), 0.1, 1),
  };
}

/**
 * Launches the basketball from the shooter's stand with velocity (vx, vy).
 */
export function shootBasketball(
  prevFrame: BasketballFrame,
  vx: number,
  vy: number
): BasketballFrame {
  if (prevFrame.finished || prevFrame.inFlight) {
    return { ...cloneBasketballFrame(prevFrame), events: [] };
  }

  const rawSpeed = Math.hypot(vx, vy);
  if (!Number.isFinite(rawSpeed) || rawSpeed < 1) {
    return { ...cloneBasketballFrame(prevFrame), events: [] };
  }

  const clamped = clamp(rawSpeed, HOOPS_MIN_SHOT_SPEED, HOOPS_MAX_SHOT_SPEED);
  const scale = clamped / rawSpeed;

  const next = cloneBasketballFrame(prevFrame);
  next.ballX = next.shooterX;
  next.ballY = next.shooterY;
  next.ballVx = vx * scale;
  next.ballVy = vy * scale;
  next.ballSpin = -6.8; // authentic shooting backspin!
  next.inFlight = true;
  next.touchedRim = false;
  next.touchedBackboard = false;
  next.scoredThisShot = false;
  next.missedThisShot = false;
  next.resetDelaySec = 0;
  next.trail = [{ x: next.ballX, y: next.ballY }];
  next.events = [{ kind: 'launch', x: next.ballX, y: next.ballY }];
  return next;
}

function loadNextBall(frame: BasketballFrame): void {
  frame.shotIndex += 1;
  frame.isMoneyBall = frame.shotIndex % 5 === 0;
  const spot = SHOOTER_SPOTS[(frame.shotIndex - 1) % SHOOTER_SPOTS.length];
  frame.shooterX = spot.x;
  frame.shooterY = spot.y;
  frame.ballX = spot.x;
  frame.ballY = spot.y;
  frame.ballVx = 0;
  frame.ballVy = 0;
  frame.ballSpin = 0;
  frame.inFlight = false;
  frame.touchedRim = false;
  frame.touchedBackboard = false;
  frame.scoredThisShot = false;
  frame.missedThisShot = false;
  frame.resetDelaySec = 0;
  frame.trail = [];
}

function resolveCircleVsPin(
  frame: BasketballFrame,
  pinX: number,
  pinY: number
): boolean {
  const dx = frame.ballX - pinX;
  const dy = frame.ballY - pinY;
  const distSq = dx * dx + dy * dy;
  const minDist = HOOPS_BALL_RADIUS + HOOPS_RIM_RADIUS;
  if (distSq >= minDist * minDist || distSq < 0.0001) return false;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  frame.ballX = pinX + nx * (minDist + 0.2);
  frame.ballY = pinY + ny * (minDist + 0.2);

  const vn = frame.ballVx * nx + frame.ballVy * ny;
  if (vn < 0) {
    const rest = 0.64;
    frame.ballVx -= (1 + rest) * vn * nx;
    frame.ballVy -= (1 + rest) * vn * ny;
    frame.ballSpin = -frame.ballSpin * 0.6;
    return true;
  }
  return false;
}

function resolveCircleVsBackboard(
  frame: BasketballFrame,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const cx = clamp(frame.ballX, rx, rx + rw);
  const cy = clamp(frame.ballY, ry, ry + rh);
  const dx = frame.ballX - cx;
  const dy = frame.ballY - cy;
  const distSq = dx * dx + dy * dy;
  if (distSq >= HOOPS_BALL_RADIUS * HOOPS_BALL_RADIUS) return false;

  let nx = -1;
  let ny = 0;
  let pen = HOOPS_BALL_RADIUS;
  if (distSq > 0.0001) {
    const d = Math.sqrt(distSq);
    nx = dx / d;
    ny = dy / d;
    pen = HOOPS_BALL_RADIUS - d + 0.2;
  }
  frame.ballX += nx * pen;
  frame.ballY += ny * pen;

  const vn = frame.ballVx * nx + frame.ballVy * ny;
  if (vn < 0) {
    const rest = 0.72;
    frame.ballVx -= (1 + rest) * vn * nx;
    frame.ballVy -= (1 + rest) * vn * ny;
    return true;
  }
  return false;
}

/**
 * Steps sub-stepped 60fps Arcade Hoops physics forward by `dtSec` seconds.
 */
export function stepBasketballFrame(
  prevFrame: BasketballFrame,
  dtSec = 1 / 60
): BasketballFrame {
  if (prevFrame.finished) {
    return { ...cloneBasketballFrame(prevFrame), events: [] };
  }

  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;
  const next = cloneBasketballFrame(prevFrame);
  next.events = [];

  next.timeLeftSec = Math.max(0, next.timeLeftSec - dt);
  next.netWaveSec = Math.max(0, next.netWaveSec - dt);

  // Fire-Streak horizontal hoop sway when streak >= 3 (smooth return to center otherwise)
  if (next.streak >= 3) {
    next.hoopSwayPhase += dt * HOOPS_HOOP_SWAY_SPEED;
    next.hoopX = HOOPS_BASE_HOOP_X + Math.sin(next.hoopSwayPhase) * HOOPS_HOOP_SWAY_AMP;
  } else {
    next.hoopX += (HOOPS_BASE_HOOP_X - next.hoopX) * Math.min(1, dt * 4);
  }

  if (next.inFlight) {
    const subSteps = 4;
    const subDt = dt / subSteps;
    const geo = getHoopGeometry(next.hoopX, next.hoopY);

    let rimEventThisFrame = false;
    let boardEventThisFrame = false;

    for (let s = 0; s < subSteps; s++) {
      const prevY = next.ballY;

      next.ballVy += HOOPS_GRAVITY * subDt;
      next.ballX += next.ballVx * subDt;
      next.ballY += next.ballVy * subDt;
      next.ballAngle += next.ballSpin * subDt;

      // 1. Glass backboard bank rebound
      if (
        resolveCircleVsBackboard(
          next,
          geo.backboardX,
          geo.backboardTop,
          geo.backboardW,
          geo.backboardBottom - geo.backboardTop
        )
      ) {
        next.touchedBackboard = true;
        boardEventThisFrame = true;
      }

      // 2. Front & Back orange steel rim pins
      if (resolveCircleVsPin(next, geo.frontRimX, geo.rimY)) {
        next.touchedRim = true;
        rimEventThisFrame = true;
      }
      if (resolveCircleVsPin(next, geo.backRimX, geo.rimY)) {
        next.touchedRim = true;
        rimEventThisFrame = true;
      }

      // 3. Downward hoop-plane score sensor!
      if (
        !next.scoredThisShot &&
        prevY <= geo.rimY &&
        next.ballY > geo.rimY &&
        next.ballVy > 0 &&
        Math.abs(next.ballX - next.hoopX) <= HOOPS_RIM_OPENING * 0.5 - 5
      ) {
        next.scoredThisShot = true;
        next.netWaveSec = 0.78;
        next.ballVx *= 0.42;
        next.ballVy *= 0.68;

        const isSwish = !next.touchedRim && !next.touchedBackboard;
        const basePts = isSwish ? 3 : 2;
        const pts = next.isMoneyBall ? basePts * 2 : basePts;

        next.score += pts;
        next.madeShots += 1;
        if (isSwish) next.swishes += 1;
        next.streak += 1;
        if (next.streak > next.maxStreak) next.maxStreak = next.streak;
        next.resetDelaySec = 0.44;

        next.events.push({
          kind: isSwish ? 'swish' : 'score',
          x: next.hoopX,
          y: next.hoopY,
          points: pts,
          isMoneyBall: next.isMoneyBall,
          streak: next.streak,
        });
      }

      // 4. Court hardwood floor bounce
      if (next.ballY > HOOPS_FLOOR_Y - HOOPS_BALL_RADIUS) {
        next.ballY = HOOPS_FLOOR_Y - HOOPS_BALL_RADIUS;
        if (next.ballVy > 0) {
          next.ballVy = -next.ballVy * 0.56;
          next.ballVx *= 0.85;
        }
        if (!next.scoredThisShot && !next.missedThisShot) {
          next.missedThisShot = true;
          next.streak = 0;
          next.resetDelaySec = 0.34;
          next.events.push({ kind: 'miss', x: next.ballX, y: next.ballY });
        }
      }

      // Off-screen left/right out-of-bounds miss
      if (next.ballX < -42 || next.ballX > next.width + 42) {
        if (!next.scoredThisShot && !next.missedThisShot) {
          next.missedThisShot = true;
          next.streak = 0;
          next.events.push({ kind: 'miss', x: clamp(next.ballX, 20, next.width - 20), y: next.ballY });
        }
        loadNextBall(next);
        break;
      }
    }

    if (rimEventThisFrame) {
      next.events.push({ kind: 'rim', x: next.ballX, y: next.ballY });
    }
    if (boardEventThisFrame) {
      next.events.push({ kind: 'backboard', x: next.ballX, y: next.ballY });
    }

    // Record dotted flight trail
    if (next.inFlight) {
      const lastPt = next.trail[next.trail.length - 1];
      if (!lastPt || Math.hypot(next.ballX - lastPt.x, next.ballY - lastPt.y) >= 12) {
        next.trail.push({ x: next.ballX, y: next.ballY });
        if (next.trail.length > 16) next.trail.shift();
      }
    }

    // Reload next ball smoothly after net drop or miss bounce
    if (next.inFlight && next.resetDelaySec > 0) {
      next.resetDelaySec -= dt;
      if (next.resetDelaySec <= 0) {
        loadNextBall(next);
      }
    }
  }

  // Finish cleanly when clock hits 0
  if (next.timeLeftSec <= 0) {
    next.finished = true;
  }

  return next;
}

// ============================================================================
// Match State Machine (Score Sync, Finish Shootout, Winner Crown, Rematch)
// ============================================================================

function addHoopsLog(
  state: BasketballState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `hoops_${rng.now()}_${hoopsLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneBasketballState(state: BasketballState): BasketballState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getBasketballPlayer(
  state: BasketballState,
  playerId: string
): BasketballPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function applyBasketballStats(
  target: BasketballPlayer,
  scoresMap: Record<string, number>,
  patch: {
    score?: number;
    madeShots?: number;
    swishes?: number;
    maxStreak?: number;
  }
): void {
  if (typeof patch.score === 'number' && Number.isFinite(patch.score)) {
    target.score = Math.max(0, Math.floor(patch.score));
    scoresMap[target.id] = target.score;
  }
  if (typeof patch.madeShots === 'number' && Number.isFinite(patch.madeShots)) {
    target.madeShots = Math.max(0, Math.floor(patch.madeShots));
  }
  if (typeof patch.swishes === 'number' && Number.isFinite(patch.swishes)) {
    target.swishes = Math.max(0, Math.floor(patch.swishes));
  }
  if (typeof patch.maxStreak === 'number' && Number.isFinite(patch.maxStreak)) {
    target.maxStreak = Math.max(target.maxStreak, Math.floor(patch.maxStreak));
  }
}

export function createInitialBasketballState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<BasketballSettings>,
  rng: RngProvider = defaultRng
): BasketballState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Ném Bóng Rổ Đôi 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: BasketballPlayer[] = playerInputs.slice(0, 4).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    madeShots: 0,
    swishes: 0,
    maxStreak: 0,
    finished: false,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const statusText = `Thi ném rổ ${settings.durationSec} giây! 🔥 Swish +3đ, quả thứ 5 là ⭐ Money Ball nhân đôi!`;

  const state: BasketballState = {
    phase: 'playing',
    settings,
    durationSec: settings.durationSec,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '🏀 VÀO SÂN — NÉM BÓNG RỔ!',
    logs: [],
    updatedAt: rng.now(),
  };

  addHoopsLog(state, '🏀', statusText, rng);
  return state;
}

export function applyBasketballAction(
  prevState: BasketballState,
  action: BasketballAction,
  rng: RngProvider = defaultRng
): BasketballActionResult {
  const actor = getBasketballPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Cầu thủ không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_SCORE': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneBasketballState(prevState);
      const nextActor = getBasketballPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      applyBasketballStats(nextActor, next.scores, action);
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_SHOOTOUT': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneBasketballState(prevState);
      const nextActor = getBasketballPlayer(next, actor.id)!;

      applyBasketballStats(nextActor, next.scores, action);
      nextActor.finished = true;
      next.updatedAt = rng.now();

      addHoopsLog(
        next,
        '🏀',
        `${nextActor.name} kết thúc ${next.durationSec}s với ${nextActor.score} điểm (${nextActor.swishes} Swish · Max 🔥${nextActor.maxStreak})!`,
        rng,
        nextActor.id
      );

      if (next.players.every((p) => p.finished)) {
        const sorted = [...next.players].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.swishes !== a.swishes) return b.swishes - a.swishes;
          if (b.maxStreak !== a.maxStreak) return b.maxStreak - a.maxStreak;
          return b.madeShots - a.madeShots;
        });
        const champ = sorted[0];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.lastBanner = `🏆 ${champ.name} XẠ THỦ BÓNG RỔ (${champ.score} điểm)!`;
        next.statusText = `${champ.name} chiến thắng với ${champ.score} điểm · ${champ.swishes} Swish!`;
        addHoopsLog(next, '🏆', next.statusText, rng, champ.id);
      } else {
        next.statusText = `${nextActor.name} chốt ${nextActor.score} điểm — đang chờ đối thủ...`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneBasketballState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      for (const p of next.players) {
        p.score = 0;
        p.madeShots = 0;
        p.swishes = 0;
        p.maxStreak = 0;
        p.finished = false;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 HIỆP NÉM RỔ #${next.roundNumber} BẮT ĐẦU!`;
      next.statusText = `${actor.name} mở hiệp Ném Bóng Rổ #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addHoopsLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
