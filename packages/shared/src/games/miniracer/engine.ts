import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_MINI_RACER_SETTINGS,
  RACER_ARENA_H,
  RACER_ARENA_W,
  RACER_BASE_TOP_SPEED,
  RACER_BOOST_BONUS,
  RACER_CAR_RADIUS,
  RACER_CHICANE_DIP,
  RACER_HALF_STRAIGHT,
  RACER_INNER_RADIUS,
  RACER_NITRO_BONUS,
  RACER_OUTER_RADIUS,
  RACER_START_X,
  RACER_TOTAL_LAPS,
  RACER_TRACK_CX,
  RACER_TRACK_CY,
  type MiniRacerAction,
  type MiniRacerActionResult,
  type MiniRacerFrame,
  type MiniRacerPlayer,
  type MiniRacerSettings,
  type MiniRacerState,
  type RacerBoostPad,
  type RacerCarState,
  type RacerPoint,
  type RacerStepInput,
} from './types.js';

let racerLogCounter = 1;

const RACER_COLORS: readonly [string, string] = ['#FB7185', '#22D3EE'];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<MiniRacerSettings>): MiniRacerSettings {
  const totalLaps = clamp(
    typeof partial?.totalLaps === 'number' && Number.isFinite(partial.totalLaps)
      ? Math.round(partial.totalLaps)
      : DEFAULT_MINI_RACER_SETTINGS.totalLaps,
    1,
    5
  );
  return { totalLaps };
}

/**
 * Smooth C1-continuous stadium-chicane spine point for any arena x.
 */
export function getTrackSpinePoint(x: number): RacerPoint {
  const leftX = RACER_TRACK_CX - RACER_HALF_STRAIGHT;
  const rightX = RACER_TRACK_CX + RACER_HALF_STRAIGHT;
  const sx = clamp(x, leftX, rightX);
  const u = (sx - leftX) / (rightX - leftX);
  const s = Math.sin(u * Math.PI);
  return {
    x: sx,
    y: RACER_TRACK_CY + RACER_CHICANE_DIP * s * s,
  };
}

/**
 * Computes exact signed radial distance from the stadium-chicane spine curve.
 * Valid road lies cleanly in `dist in [RACER_INNER_RADIUS, RACER_OUTER_RADIUS]`.
 */
export function sampleTrackMetrics(x: number, y: number): {
  spineX: number;
  spineY: number;
  dist: number;
  nx: number;
  ny: number;
} {
  const spine = getTrackSpinePoint(x);
  const dx = x - spine.x;
  const dy = y - spine.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.0001) {
    return { spineX: spine.x, spineY: spine.y, dist: 0.0001, nx: 0, ny: 1 };
  }
  return {
    spineX: spine.x,
    spineY: spine.y,
    dist,
    nx: dx / dist,
    ny: dy / dist,
  };
}

/**
 * 3 glowing golden boost chevron pads positioned cleanly on the asphalt centerline.
 */
export const RACER_BOOST_PADS: readonly RacerBoostPad[] = [
  { id: 1, x: 430, y: 356, heading: -0.06, radius: 24 },
  { id: 2, x: 340, y: 107, heading: Math.PI, radius: 24 },
  { id: 3, x: 176, y: 342, heading: 0.22, radius: 24 },
];

/**
 * 16 ordered CCW centerline waypoints around the circuit (used by Bot steering & progress meter).
 */
export const RACER_CENTERLINE_WAYPOINTS: readonly RacerPoint[] = (() => {
  const midR = (RACER_INNER_RADIUS + RACER_OUTER_RADIUS) * 0.5; // 131
  const leftX = RACER_TRACK_CX - RACER_HALF_STRAIGHT; // 200
  const rightX = RACER_TRACK_CX + RACER_HALF_STRAIGHT; // 480
  const pts: RacerPoint[] = [];

  // Bottom straight (going right)
  for (const x of [340, 415, 480]) {
    const sp = getTrackSpinePoint(x);
    pts.push({ x, y: Math.round(sp.y + midR) });
  }
  // Right hairpin (going up: angle +pi/2 -> -pi/2)
  for (const deg of [60, 20, -20, -60]) {
    const rad = (deg * Math.PI) / 180;
    pts.push({
      x: Math.round(rightX + Math.cos(rad) * midR),
      y: Math.round(RACER_TRACK_CY + Math.sin(rad) * midR),
    });
  }
  // Top chicane straight (going left)
  for (const x of [480, 410, 340, 270, 200]) {
    const sp = getTrackSpinePoint(x);
    pts.push({ x, y: Math.round(sp.y - midR) });
  }
  // Left hairpin (going down: angle -120 -> -240)
  for (const deg of [-120, -160, 160, 120]) {
    const rad = (deg * Math.PI) / 180;
    pts.push({
      x: Math.round(leftX + Math.cos(rad) * midR),
      y: Math.round(RACER_TRACK_CY + Math.sin(rad) * midR),
    });
  }
  return pts;
})();

export function formatRaceTimeMs(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function computeCarRaceProgress(car: RacerCarState): number {
  if (car.finished) {
    return car.lapsCompleted * 10000 + (1000000 - (car.finishMs ?? 999999)) * 0.001;
  }
  // Smooth continuous progress within current lap using checkpoint stage + distance to next gate
  const cpBase = car.nextCheckpoint * 250;
  let sub = 0;
  if (car.nextCheckpoint === 0) {
    sub = clamp((car.x - 310) / 240, 0, 1) * 240;
  } else if (car.nextCheckpoint === 1) {
    sub = clamp((360 - car.y) / 260, 0, 1) * 240;
  } else if (car.nextCheckpoint === 2) {
    sub = clamp((360 - car.x) / 260, 0, 1) * 240;
  } else if (car.nextCheckpoint === 3) {
    sub = clamp((car.y - 100) / 250, 0, 1) * 240;
  } else {
    sub = clamp((car.x - 210) / 135, 0, 1) * 240;
  }
  return car.lapsCompleted * 1000 + cpBase + sub;
}

function createStartingCar(id: string, side: 0 | 1): RacerCarState {
  const startSpine = getTrackSpinePoint(312);
  const laneOffset = side === 0 ? 114 : 148;
  return {
    id,
    side,
    x: 312,
    y: Math.round(startSpine.y + laneOffset),
    vx: 0,
    vy: 0,
    heading: 0,
    steerVisual: 0,
    nitro: 100,
    nitroActive: false,
    boostTimerSec: 0,
    drifting: false,
    speed: 0,
    nextCheckpoint: 0,
    lapsCompleted: 0,
    lapTimesMs: [],
    lastLapStartMs: 0,
    bestLapMs: null,
    finishMs: null,
    finished: false,
    boostPadCooldownSec: 0,
  };
}

export function cloneMiniRacerFrame(frame: MiniRacerFrame): MiniRacerFrame {
  return {
    ...frame,
    cars: [
      { ...frame.cars[0], lapTimesMs: [...frame.cars[0].lapTimesMs] },
      { ...frame.cars[1], lapTimesMs: [...frame.cars[1].lapTimesMs] },
    ],
    events: frame.events.map((e) => ({ ...e })),
  };
}

export function createMiniRacerFrame(
  player0Id = 'p1',
  player1Id = 'p2',
  totalLaps = RACER_TOTAL_LAPS
): MiniRacerFrame {
  return {
    width: RACER_ARENA_W,
    height: RACER_ARENA_H,
    totalLaps: clamp(Math.round(totalLaps), 1, 5),
    elapsedMs: 0,
    cars: [createStartingCar(player0Id, 0), createStartingCar(player1Id, 1)],
    events: [],
  };
}

function stepSingleRacerCar(
  car: RacerCarState,
  input: RacerStepInput,
  dt: number,
  elapsedMs: number,
  totalLaps: number,
  events: MiniRacerFrame['events']
): void {
  if (car.finished) {
    // Gentle Victory coast-down
    car.vx *= Math.exp(-3.5 * dt);
    car.vy *= Math.exp(-3.5 * dt);
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    car.speed = Math.hypot(car.vx, car.vy);
    car.nitroActive = false;
    car.drifting = false;
    return;
  }

  const prevX = car.x;
  const rawSteer =
    typeof input.steer === 'number' && Number.isFinite(input.steer) ? input.steer : 0;
  const rawSpeedScale =
    typeof input.speedScale === 'number' && Number.isFinite(input.speedScale)
      ? input.speedScale
      : 1;
  const steer = clamp(rawSteer, -1, 1);
  const speedScale = clamp(rawSpeedScale, 0.72, 1.15);

  car.steerVisual = steer;
  car.boostTimerSec = Math.max(0, car.boostTimerSec - dt);
  car.boostPadCooldownSec = Math.max(0, car.boostPadCooldownSec - dt);

  // 1. Nitro activation & recharge
  const wantsNitro = Boolean(input.nitro);
  const wasNitro = car.nitroActive;
  if (wantsNitro && (car.nitroActive ? car.nitro > 0 : car.nitro >= 16)) {
    car.nitroActive = true;
    car.nitro = Math.max(0, car.nitro - 60 * dt);
    if (car.nitro <= 0.1) car.nitroActive = false;
    if (!wasNitro) {
      events.push({ kind: 'nitro_start', carId: car.id, x: car.x, y: car.y });
    }
  } else {
    car.nitroActive = false;
    const driftBonus = car.drifting ? 15 : 0;
    car.nitro = Math.min(100, car.nitro + (18 + driftBonus) * dt);
  }

  // 2. Smooth Drift Steering & Auto-Throttle
  const turnRate = 3.25;
  car.heading += steer * turnRate * dt;

  const fwdX = Math.cos(car.heading);
  const fwdY = Math.sin(car.heading);
  const rightX = -fwdY;
  const rightY = fwdX;

  const targetSpeed =
    (RACER_BASE_TOP_SPEED +
      (car.nitroActive ? RACER_NITRO_BONUS : 0) +
      (car.boostTimerSec > 0 ? RACER_BOOST_BONUS : 0)) *
    speedScale;

  let fwdSpeed = car.vx * fwdX + car.vy * fwdY;
  let latSpeed = car.vx * rightX + car.vy * rightY;

  const accel = car.nitroActive || car.boostTimerSec > 0 ? 520 : 340;
  if (fwdSpeed < targetSpeed) {
    fwdSpeed = Math.min(targetSpeed, fwdSpeed + accel * dt);
  } else {
    fwdSpeed = Math.max(targetSpeed, fwdSpeed - 220 * dt);
  }

  // Lateral grip damps sideways slip while giving juicy drift slides in turns!
  const lateralGrip = Math.abs(steer) > 0.1 ? 5.2 : 8.5;
  latSpeed *= Math.exp(-lateralGrip * dt);

  car.drifting = Math.abs(latSpeed) > 26 && fwdSpeed > 140;
  car.vx = fwdX * fwdSpeed + rightX * latSpeed;
  car.vy = fwdY * fwdSpeed + rightY * latSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // 3. Exact Smooth SDF Containment (outer & inner guardrails — NEVER gets stuck!)
  const m = sampleTrackMetrics(car.x, car.y);
  const minR = RACER_INNER_RADIUS + RACER_CAR_RADIUS;
  const maxR = RACER_OUTER_RADIUS - RACER_CAR_RADIUS;
  let hitWall = false;

  if (m.dist < minR) {
    car.x = m.spineX + m.nx * minR;
    car.y = m.spineY + m.ny * minR;
    const vn = car.vx * m.nx + car.vy * m.ny;
    if (vn < 0) {
      car.vx -= vn * m.nx;
      car.vy -= vn * m.ny;
      car.vx *= 0.93;
      car.vy *= 0.93;
      hitWall = true;
    }
  } else if (m.dist > maxR) {
    car.x = m.spineX + m.nx * maxR;
    car.y = m.spineY + m.ny * maxR;
    const vn = car.vx * m.nx + car.vy * m.ny;
    if (vn > 0) {
      car.vx -= vn * m.nx;
      car.vy -= vn * m.ny;
      car.vx *= 0.93;
      car.vy *= 0.93;
      hitWall = true;
    }
  }

  if (hitWall) {
    events.push({ kind: 'wall_scrape', carId: car.id, x: car.x, y: car.y });
  }

  // 4. Boost Chevron Pads
  if (car.boostPadCooldownSec <= 0) {
    for (const pad of RACER_BOOST_PADS) {
      if (Math.hypot(car.x - pad.x, car.y - pad.y) <= pad.radius + RACER_CAR_RADIUS * 0.5) {
        car.boostTimerSec = 0.85;
        car.nitro = Math.min(100, car.nitro + 22);
        car.boostPadCooldownSec = 1.0;
        events.push({ kind: 'boost_pad', carId: car.id, x: pad.x, y: pad.y });
        break;
      }
    }
  }

  car.speed = Math.hypot(car.vx, car.vy);

  // 5. 4-Checkpoint Anti-Cheat Ordered Lap Counter (CCW circuit)
  if (car.nextCheckpoint === 0 && car.x > 525) {
    car.nextCheckpoint = 1;
  } else if (car.nextCheckpoint === 1 && car.y < 168 && car.x >= 245 && car.x <= 435) {
    car.nextCheckpoint = 2;
  } else if (car.nextCheckpoint === 2 && car.x < 155) {
    car.nextCheckpoint = 3;
  } else if (car.nextCheckpoint === 3 && car.y > 295 && car.x >= 200 && car.x < RACER_START_X) {
    car.nextCheckpoint = 4;
  }

  // Cross Start/Finish Line forward (left -> right on bottom straight) after clearing all 4 checkpoints!
  if (
    car.nextCheckpoint === 4 &&
    prevX < RACER_START_X &&
    car.x >= RACER_START_X &&
    car.y > 295
  ) {
    car.nextCheckpoint = 0;
    car.lapsCompleted += 1;
    const lapMs = Math.max(100, Math.round(elapsedMs - car.lastLapStartMs));
    car.lapTimesMs.push(lapMs);
    car.lastLapStartMs = elapsedMs;
    if (car.bestLapMs === null || lapMs < car.bestLapMs) {
      car.bestLapMs = lapMs;
    }

    if (car.lapsCompleted >= totalLaps) {
      car.finished = true;
      car.finishMs = Math.round(elapsedMs);
      events.push({
        kind: 'race_finish',
        carId: car.id,
        x: car.x,
        y: car.y,
        lap: car.lapsCompleted,
        finishMs: car.finishMs,
      });
    } else {
      events.push({
        kind: 'lap_complete',
        carId: car.id,
        x: car.x,
        y: car.y,
        lap: car.lapsCompleted,
      });
    }
  }
}

/**
 * Steps both drift karts simultaneously on the 60fps neon circuit.
 */
export function stepMiniRacerFrame(
  prevFrame: MiniRacerFrame,
  inputs: [RacerStepInput, RacerStepInput],
  dtSec = 1 / 60
): MiniRacerFrame {
  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;
  const next = cloneMiniRacerFrame(prevFrame);
  next.events = [];
  next.elapsedMs += dt * 1000;

  stepSingleRacerCar(next.cars[0], inputs[0], dt, next.elapsedMs, next.totalLaps, next.events);
  stepSingleRacerCar(next.cars[1], inputs[1], dt, next.elapsedMs, next.totalLaps, next.events);

  // Subtle soft kart-to-kart bump separation (never blocks or stalls either kart)
  const c0 = next.cars[0];
  const c1 = next.cars[1];
  if (!c0.finished && !c1.finished) {
    const dx = c1.x - c0.x;
    const dy = c1.y - c0.y;
    const dist = Math.hypot(dx, dy);
    const minSep = RACER_CAR_RADIUS * 1.85;
    if (dist > 0.01 && dist < minSep) {
      const nx = dx / dist;
      const ny = dy / dist;
      const push = (minSep - dist) * 0.45;
      c0.x -= nx * push;
      c0.y -= ny * push;
      c1.x += nx * push;
      c1.y += ny * push;
    }
  }

  return next;
}

// ============================================================================
// Match State Machine (3-Lap Race Time Sync, Lowest finishMs Wins, Rematch)
// ============================================================================

function addRacerLog(
  state: MiniRacerState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `racer_${rng.now()}_${racerLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneMiniRacerState(state: MiniRacerState): MiniRacerState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getMiniRacerPlayer(
  state: MiniRacerState,
  playerId: string
): MiniRacerPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function maybeFinalizeMiniRacerMatch(state: MiniRacerState, rng: RngProvider): void {
  if (!state.players.every((p) => p.finished)) return;

  const sorted = [...state.players].sort((a, b) => {
    const aMs = a.finishMs ?? Number.MAX_SAFE_INTEGER;
    const bMs = b.finishMs ?? Number.MAX_SAFE_INTEGER;
    if (aMs !== bMs) return aMs - bMs;
    const aBest = a.bestLapMs ?? Number.MAX_SAFE_INTEGER;
    const bBest = b.bestLapMs ?? Number.MAX_SAFE_INTEGER;
    return aBest - bBest;
  });

  const champ = sorted[0];
  const timeStr = formatRaceTimeMs(champ.finishMs ?? 0);
  state.phase = 'game_over';
  state.winnerId = champ.id;
  state.lastBanner = `🏆 ${champ.name} VÔ ĐỊCH DRIFT (${timeStr})!`;
  state.statusText = `${champ.name} cán đích 3 vòng nhanh nhất với ${timeStr}!`;
  addRacerLog(state, '🏆', state.statusText, rng, champ.id);
}

export function createInitialMiniRacerState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<MiniRacerSettings>,
  rng: RngProvider = defaultRng
): MiniRacerState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Đua Xe Drift Mini 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: MiniRacerPlayer[] = playerInputs.slice(0, 2).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || RACER_COLORS[idx % RACER_COLORS.length],
    isBot: Boolean(input.isBot),
    lapsCompleted: 0,
    bestLapMs: null,
    finishMs: null,
    finished: false,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const statusText = `Đua ${settings.totalLaps} vòng tốc độ! Ăn thảm vàng + kích hoạt ⚡ NITRO để về đích nhanh nhất!`;

  const state: MiniRacerState = {
    phase: 'playing',
    settings,
    totalLaps: settings.totalLaps,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '🏁 ĐÈN XANH — XUẤT PHÁT!',
    logs: [],
    updatedAt: rng.now(),
  };

  addRacerLog(state, '🏎️', statusText, rng);
  return state;
}

export function applyMiniRacerAction(
  prevState: MiniRacerState,
  action: MiniRacerAction,
  rng: RngProvider = defaultRng
): MiniRacerActionResult {
  const actor = getMiniRacerPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Tay đua không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_LAP': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneMiniRacerState(prevState);
      const nextActor = getMiniRacerPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      const rawLaps =
        typeof action.lapsCompleted === 'number' && Number.isFinite(action.lapsCompleted)
          ? Math.floor(action.lapsCompleted)
          : nextActor.lapsCompleted;
      const laps = clamp(rawLaps, 0, next.totalLaps);
      nextActor.lapsCompleted = Math.max(nextActor.lapsCompleted, laps);
      if (typeof action.bestLapMs === 'number' && Number.isFinite(action.bestLapMs) && action.bestLapMs > 0) {
        const best = Math.round(action.bestLapMs);
        nextActor.bestLapMs =
          nextActor.bestLapMs === null ? best : Math.min(nextActor.bestLapMs, best);
      }
      next.scores[nextActor.id] = nextActor.lapsCompleted;

      if (nextActor.lapsCompleted >= next.totalLaps) {
        nextActor.finished = true;
        const safeElapsed =
          typeof action.elapsedMs === 'number' && Number.isFinite(action.elapsedMs)
            ? Math.round(action.elapsedMs)
            : 1000;
        nextActor.finishMs = Math.max(1000, safeElapsed);
        addRacerLog(
          next,
          '🏁',
          `${nextActor.name} cán đích ${next.totalLaps} vòng trong ${formatRaceTimeMs(nextActor.finishMs)}!`,
          rng,
          nextActor.id
        );
        maybeFinalizeMiniRacerMatch(next, rng);
      } else {
        next.statusText = `${nextActor.name} hoàn thành Vòng ${nextActor.lapsCompleted}/${next.totalLaps}!`;
      }

      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_RACE': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneMiniRacerState(prevState);
      const nextActor = getMiniRacerPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      const rawFinishMs =
        typeof action.finishMs === 'number' && Number.isFinite(action.finishMs)
          ? Math.round(action.finishMs)
          : 1000;
      const finishMs = Math.max(1000, rawFinishMs);
      nextActor.lapsCompleted = next.totalLaps;
      nextActor.finishMs = finishMs;
      if (typeof action.bestLapMs === 'number' && Number.isFinite(action.bestLapMs) && action.bestLapMs > 0) {
        nextActor.bestLapMs = Math.round(action.bestLapMs);
      } else if (nextActor.bestLapMs === null) {
        nextActor.bestLapMs = Math.round(finishMs / next.totalLaps);
      }
      nextActor.finished = true;
      next.scores[nextActor.id] = next.totalLaps;
      next.updatedAt = rng.now();

      addRacerLog(
        next,
        '🏁',
        `${nextActor.name} về đích trong ${formatRaceTimeMs(finishMs)}!`,
        rng,
        nextActor.id
      );

      maybeFinalizeMiniRacerMatch(next, rng);
      if (next.phase === 'playing') {
        next.statusText = `${nextActor.name} về đích (${formatRaceTimeMs(finishMs)}) — đang chờ đối thủ...`;
      }
      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneMiniRacerState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      for (const p of next.players) {
        p.lapsCompleted = 0;
        p.bestLapMs = null;
        p.finishMs = null;
        p.finished = false;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 CHẶNG ĐUA #${next.roundNumber} KHỞI ĐỘNG!`;
      next.statusText = `${actor.name} mở chặng Đua Xe Drift #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addRacerLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
