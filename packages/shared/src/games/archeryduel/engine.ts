import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  ARCHERY_BOW_X,
  ARCHERY_BOW_Y,
  ARCHERY_GRAVITY,
  ARCHERY_GROUND_Y,
  ARCHERY_MAX_ANGLE,
  ARCHERY_MAX_POWER,
  ARCHERY_MIN_ANGLE,
  ARCHERY_MIN_POWER,
  ARCHERY_TARGET_BASE_Y,
  ARCHERY_TARGET_RADIUS,
  ARCHERY_TARGET_X,
  ARCHERY_WIND_ACCEL,
  ARCHERY_WORLD_W,
  DEFAULT_ARCHERY_DUEL_SETTINGS,
  type ArcheryDuelAction,
  type ArcheryDuelActionResult,
  type ArcheryDuelPlayer,
  type ArcheryDuelSettings,
  type ArcheryDuelState,
  type ArcheryPoint,
  type ArcheryShotRecord,
  type ArcheryTrajectoryResult,
} from './types.js';

let archeryLogCounter = 1;
let archeryShotCounter = 1;

const PLAYER_COLORS = ['#FB7185', '#22D3EE'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<ArcheryDuelSettings>): ArcheryDuelSettings {
  const arrowsPerPlayer = clamp(
    typeof partial?.arrowsPerPlayer === 'number' && Number.isFinite(partial.arrowsPerPlayer)
      ? Math.round(partial.arrowsPerPlayer)
      : DEFAULT_ARCHERY_DUEL_SETTINGS.arrowsPerPlayer,
    3,
    10
  );
  return { arrowsPerPlayer };
}

function rollWindX(rng: RngProvider): number {
  const raw = (rng.nextFloat() * 2 - 1) * 3.5;
  return Math.round(raw * 10) / 10;
}

function rollTargetYOffset(rng: RngProvider): number {
  return Math.round((rng.nextFloat() * 2 - 1) * 26);
}

/**
 * Scores vertical offset from target center across 10 concentric Olympic rings:
 * - |offsetY| <= 8px -> 10 (Gold Bullseye!)
 * - 8..72px -> 9..1
 * - > 72px -> 0 (Miss)
 */
export function scoreArcheryOffsetY(offsetY: number): number {
  const dist = Math.abs(offsetY);
  if (dist > ARCHERY_TARGET_RADIUS) return 0;
  if (dist <= 8) return 10;
  const ringStep = (ARCHERY_TARGET_RADIUS - 8) / 9;
  const ringIndex = Math.floor((dist - 8) / ringStep);
  return clamp(9 - ringIndex, 1, 9);
}

/**
 * Pure ballistic trajectory simulator from Cupid's bow `(95, 280)` to target face `(865, 260 + targetYOffset)`.
 * Positive `aimAngleDeg` shoots upward; positive `windX` acts as tailwind (+X), negative as headwind (-X).
 */
export function simulateArrowTrajectory(
  rawAngleDeg: number,
  rawPower: number,
  windX: number,
  targetYOffset = 0
): ArcheryTrajectoryResult {
  const aimAngleDeg = clamp(
    Number.isFinite(rawAngleDeg) ? rawAngleDeg : 14,
    ARCHERY_MIN_ANGLE,
    ARCHERY_MAX_ANGLE
  );
  const power = clamp(
    Number.isFinite(rawPower) ? rawPower : 0.8,
    ARCHERY_MIN_POWER,
    ARCHERY_MAX_POWER
  );
  const speed = 460 + power * 520;
  const rad = (aimAngleDeg * Math.PI) / 180;

  let vx = Math.cos(rad) * speed;
  let vy = -Math.sin(rad) * speed;
  let x = ARCHERY_BOW_X;
  let y = ARCHERY_BOW_Y;
  let t = 0;

  const ax = clamp(windX, -3.5, 3.5) * ARCHERY_WIND_ACCEL;
  const targetCenterY = ARCHERY_TARGET_BASE_Y + targetYOffset;
  const dt = 0.012;

  const points: ArcheryPoint[] = [{ x, y, angleRad: Math.atan2(vy, vx), t: 0 }];

  for (let step = 0; step < 260; step++) {
    const prevX = x;
    const prevY = y;
    const prevVx = vx;
    const prevVy = vy;
    const prevT = t;

    vx = Math.max(85, vx + ax * dt);
    vy += ARCHERY_GRAVITY * dt;
    x += ((prevVx + vx) * 0.5) * dt;
    y += ((prevVy + vy) * 0.5) * dt;
    t += dt;

    // Exact linear intersection when crossing target plane x = ARCHERY_TARGET_X
    if (prevX < ARCHERY_TARGET_X && x >= ARCHERY_TARGET_X) {
      const frac = (ARCHERY_TARGET_X - prevX) / Math.max(0.0001, x - prevX);
      const hitY = prevY + (y - prevY) * frac;
      const hitT = prevT + dt * frac;
      const hitVx = prevVx + (vx - prevVx) * frac;
      const hitVy = prevVy + (vy - prevVy) * frac;
      const hitAngle = Math.atan2(hitVy, hitVx);
      const offsetY = hitY - targetCenterY;
      const pts = scoreArcheryOffsetY(offsetY);

      if (pts > 0) {
        points.push({ x: ARCHERY_TARGET_X, y: hitY, angleRad: hitAngle, t: hitT });
        return {
          points,
          hitTarget: true,
          landX: ARCHERY_TARGET_X,
          landY: hitY,
          landAngleRad: hitAngle,
          hitOffsetY: Math.round(offsetY * 10) / 10,
          pointsScored: pts,
          isBullseye: pts === 10,
          flightTimeSec: hitT,
        };
      }
    }

    points.push({ x, y, angleRad: Math.atan2(vy, vx), t });

    if (y >= ARCHERY_GROUND_Y) {
      const frac = (ARCHERY_GROUND_Y - prevY) / Math.max(0.0001, y - prevY);
      const groundX = prevX + (x - prevX) * frac;
      const groundT = prevT + dt * frac;
      const angle = Math.atan2(vy, vx);
      points[points.length - 1] = { x: groundX, y: ARCHERY_GROUND_Y, angleRad: angle, t: groundT };
      return {
        points,
        hitTarget: false,
        landX: groundX,
        landY: ARCHERY_GROUND_Y,
        landAngleRad: angle,
        hitOffsetY: Math.round((ARCHERY_GROUND_Y - targetCenterY) * 10) / 10,
        pointsScored: 0,
        isBullseye: false,
        flightTimeSec: groundT,
      };
    }

    if (x > ARCHERY_WORLD_W + 24 || y < -260) {
      return {
        points,
        hitTarget: false,
        landX: x,
        landY: y,
        landAngleRad: Math.atan2(vy, vx),
        hitOffsetY: Math.round((y - targetCenterY) * 10) / 10,
        pointsScored: 0,
        isBullseye: false,
        flightTimeSec: t,
      };
    }
  }

  return {
    points,
    hitTarget: false,
    landX: x,
    landY: y,
    landAngleRad: Math.atan2(vy, vx),
    hitOffsetY: Math.round((y - targetCenterY) * 10) / 10,
    pointsScored: 0,
    isBullseye: false,
    flightTimeSec: t,
  };
}

/**
 * Solves the exact wind-compensated bullseye aim angle for a given power via binary search.
 */
export function solveOptimalArcheryShot(
  windX: number,
  targetYOffset = 0,
  preferredPower = 0.8
): { aimAngleDeg: number; power: number } {
  const power = clamp(preferredPower, 0.55, 0.95);
  const targetCenterY = ARCHERY_TARGET_BASE_Y + targetYOffset;
  let lo = -5;
  let hi = 36;
  let bestAngle = 14;
  let bestAbsErr = Infinity;

  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) * 0.5;
    const sim = simulateArrowTrajectory(mid, power, windX, targetYOffset);
    // Find Y when crossing target X (or fallback if fell short)
    const err = sim.hitTarget
      ? sim.hitOffsetY
      : sim.landX < ARCHERY_TARGET_X
        ? 220 // fell short -> aim higher!
        : sim.landY - targetCenterY;

    if (Math.abs(err) < bestAbsErr) {
      bestAbsErr = Math.abs(err);
      bestAngle = mid;
    }

    if (err > 0) {
      // Hit too low (larger Y) -> increase upward angle
      lo = mid;
    } else {
      // Hit too high (smaller Y) -> decrease upward angle
      hi = mid;
    }
  }

  return { aimAngleDeg: Math.round(bestAngle * 10) / 10, power };
}

// ============================================================================
// Match State Machine (Alternating 5-Arrow Turn Showdown, Wind, Rematch)
// ============================================================================

function addArcheryLog(
  state: ArcheryDuelState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `archery_${rng.now()}_${archeryLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneArcheryDuelState(state: ArcheryDuelState): ArcheryDuelState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      shots: p.shots.map((s) => ({ ...s })),
    })),
    scores: { ...state.scores },
    lastShot: state.lastShot ? { ...state.lastShot } : null,
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getArcheryDuelPlayer(
  state: ArcheryDuelState,
  playerId: string
): ArcheryDuelPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getCurrentArcheryDuelPlayer(state: ArcheryDuelState): ArcheryDuelPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function createInitialArcheryDuelState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<ArcheryDuelSettings>,
  rng: RngProvider = defaultRng
): ArcheryDuelState {
  if (playerInputs.length < 2) {
    throw new Error('Cần 2 người chơi để bắt đầu Bắn Cung Tình Yêu 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: ArcheryDuelPlayer[] = playerInputs.slice(0, 2).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    arrowsShot: 0,
    bullseyes: 0,
    shots: [],
  }));

  const scores: Record<string, number> = {
    [players[0].id]: 0,
    [players[1].id]: 0,
  };

  const windX = rollWindX(rng);
  const statusText = `Mỗi cung thủ bắn ${settings.arrowsPerPlayer} mũi tên! Lượt của ${players[0].name}.`;

  const state: ArcheryDuelState = {
    phase: 'playing',
    settings,
    arrowsPerPlayer: settings.arrowsPerPlayer,
    currentPlayerIndex: 0,
    windX,
    targetYOffset: 0,
    players,
    scores,
    roundNumber: 1,
    lastShot: null,
    winnerId: null,
    statusText,
    lastBanner: '🏹 KÉO DÂY CUNG TÌNH YÊU!',
    logs: [],
    updatedAt: rng.now(),
  };

  addArcheryLog(state, '🏹', statusText, rng);
  return state;
}

export function applyArcheryDuelAction(
  prevState: ArcheryDuelState,
  action: ArcheryDuelAction,
  rng: RngProvider = defaultRng
): ArcheryDuelActionResult {
  const actor = getArcheryDuelPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Cung thủ không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'FIRE_ARROW': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc.' };
      }
      const active = getCurrentArcheryDuelPlayer(prevState);
      if (active.id !== actor.id) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt bắn của bạn.' };
      }

      const next = cloneArcheryDuelState(prevState);
      const shooter = next.players[next.currentPlayerIndex];
      const aimAngleDeg = clamp(
        Number.isFinite(action.aimAngleDeg) ? action.aimAngleDeg : 14,
        ARCHERY_MIN_ANGLE,
        ARCHERY_MAX_ANGLE
      );
      const power = clamp(
        Number.isFinite(action.power) ? action.power : 0.8,
        ARCHERY_MIN_POWER,
        ARCHERY_MAX_POWER
      );

      const traj = simulateArrowTrajectory(aimAngleDeg, power, next.windX, next.targetYOffset);
      const shot: ArcheryShotRecord = {
        id: archeryShotCounter++,
        round: shooter.arrowsShot + 1,
        playerId: shooter.id,
        aimAngleDeg: Math.round(aimAngleDeg * 10) / 10,
        power: Math.round(power * 100) / 100,
        windX: next.windX,
        targetYOffset: next.targetYOffset,
        hitOffsetY: traj.hitOffsetY,
        landX: Math.round(traj.landX * 10) / 10,
        landY: Math.round(traj.landY * 10) / 10,
        landAngleRad: traj.landAngleRad,
        points: traj.pointsScored,
        isBullseye: traj.isBullseye,
      };

      shooter.arrowsShot += 1;
      shooter.score += shot.points;
      if (shot.isBullseye) shooter.bullseyes += 1;
      shooter.shots.push(shot);
      next.scores[shooter.id] = shooter.score;
      next.lastShot = shot;
      next.updatedAt = rng.now();

      const banner = shot.isBullseye
        ? `🎯 HỒNG TÂM 10 ĐIỂM! ${shooter.name} bắn cực đỉnh!`
        : shot.points >= 8
          ? `🔥 XẠ THỦ ${shot.points} ĐIỂM! ${shooter.name}`
          : shot.points > 0
            ? `✨ ${shooter.name} ghi +${shot.points} điểm!`
            : `💨 ${shooter.name} bắn hụt bia rồi!`;
      next.lastBanner = banner;
      addArcheryLog(next, shot.isBullseye ? '🎯' : shot.points > 0 ? '🏹' : '💨', banner, rng, shooter.id);

      const allDone = next.players.every((p) => p.arrowsShot >= next.arrowsPerPlayer);
      if (allDone) {
        const sorted = [...next.players].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.bullseyes !== a.bullseyes) return b.bullseyes - a.bullseyes;
          const maxA = Math.max(0, ...a.shots.map((s) => s.points));
          const maxB = Math.max(0, ...b.shots.map((s) => s.points));
          return maxB - maxA;
        });
        const champ = sorted[0];
        const runner = sorted[1];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.lastBanner = `🏆 ${champ.name} VÔ ĐỊCH BẮN CUNG (${champ.score} – ${runner.score})!`;
        next.statusText = `${champ.name} vô địch với ${champ.score} điểm (${champ.bullseyes} hồng tâm 🎯)!`;
        addArcheryLog(next, '🏆', next.statusText, rng, champ.id);
      } else {
        next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
        const nextShooter = next.players[next.currentPlayerIndex];
        next.windX = rollWindX(rng);
        next.targetYOffset = rollTargetYOffset(rng);
        next.statusText = `Lượt mũi #${nextShooter.arrowsShot + 1} của ${nextShooter.name} · Gió ${
          next.windX >= 0 ? `+${next.windX.toFixed(1)}` : next.windX.toFixed(1)
        }`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneArcheryDuelState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.currentPlayerIndex = 0;
      next.winnerId = null;
      next.lastShot = null;
      next.windX = rollWindX(rng);
      next.targetYOffset = 0;
      for (const p of next.players) {
        p.score = 0;
        p.arrowsShot = 0;
        p.bullseyes = 0;
        p.shots = [];
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 VÁN BẮN CUNG #${next.roundNumber} BẮT ĐẦU!`;
      next.statusText = `${actor.name} mở trận mới! Lượt của ${next.players[0].name}.`;
      next.updatedAt = rng.now();
      addArcheryLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
