import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_DOODLE_JUMP_SETTINGS,
  DOODLE_ARENA_H,
  DOODLE_ARENA_W,
  DOODLE_BOUNCE_VY,
  DOODLE_CAMERA_LEAD_Y,
  DOODLE_DURATION_SEC,
  DOODLE_GRAVITY,
  DOODLE_JUMPER_FOOT_HALF_W,
  DOODLE_JUMPER_RADIUS,
  DOODLE_MAX_VX,
  DOODLE_PIXELS_PER_METER,
  DOODLE_POINTS_PER_METER,
  DOODLE_SPRING_VY,
  DOODLE_STAR_BONUS,
  DOODLE_START_Y,
  type DoodleJumpAction,
  type DoodleJumpActionResult,
  type DoodleJumpFrame,
  type DoodleJumpInput,
  type DoodleJumpPlayer,
  type DoodleJumpSettings,
  type DoodleJumpState,
  type DoodlePlatform,
  type DoodlePlatformKind,
} from './types.js';

const PLAYER_COLORS = ['#F43F5E', '#38BDF8', '#F59E0B', '#A855F7'];
let doodleLogCounter = 1;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function nextFrameRand(frame: DoodleJumpFrame): number {
  frame.rngSeed = (Math.imul(frame.rngSeed, 1664525) + 1013904223) >>> 0;
  return frame.rngSeed / 4294967296;
}

export function wrapHorizontalX(x: number, width = DOODLE_ARENA_W): number {
  let out = x % width;
  if (out < 0) out += width;
  return out;
}

/**
 * Shortest signed horizontal delta from `fromX` to `toX` across the left↔right wrap seam.
 */
export function wrappedDeltaX(
  fromX: number,
  toX: number,
  width = DOODLE_ARENA_W
): number {
  let dx = toX - fromX;
  if (dx > width * 0.5) dx -= width;
  if (dx < -width * 0.5) dx += width;
  return dx;
}

function sanitizeSettings(partial?: Partial<DoodleJumpSettings>): DoodleJumpSettings {
  const rawDur = partial?.durationSec ?? DEFAULT_DOODLE_JUMP_SETTINGS.durationSec;
  const durationSec = clamp(Math.round(rawDur), 20, 120);
  return { durationSec };
}

export function cloneDoodleJumpFrame(frame: DoodleJumpFrame): DoodleJumpFrame {
  return {
    ...frame,
    platforms: frame.platforms.map((p) => ({ ...p })),
    stars: frame.stars.map((s) => ({ ...s })),
    trail: frame.trail.map((pt) => ({ ...pt })),
    events: frame.events.map((e) => ({ ...e })),
  };
}

function spawnNextPlatform(frame: DoodleJumpFrame): void {
  const altitudeM = Math.max(
    0,
    Math.floor((DOODLE_START_Y - frame.highestPlatformY) / DOODLE_PIXELS_PER_METER)
  );
  const diff = clamp(altitudeM / 460, 0, 1);

  const prevWasFragile = frame.lastGeneratedKind === 'fragile';
  const minGap = prevWasFragile ? 48 : 50 + diff * 12;
  const maxGap = prevWasFragile ? 66 : 74 + diff * 14;
  const gap = minGap + nextFrameRand(frame) * (maxGap - minGap);
  const y = frame.highestPlatformY - gap;

  const platWidth = Math.round(88 - diff * 18); // 88px early -> 70px high altitude
  const margin = platWidth * 0.5 + 14;
  const usableW = Math.max(40, frame.width - margin * 2);

  // Pick a horizontal spot that keeps rhythmic zig-zag spread
  const prevPlat = frame.platforms[frame.platforms.length - 1];
  let x = margin + nextFrameRand(frame) * usableW;
  if (prevPlat) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const dist = Math.abs(wrappedDeltaX(prevPlat.x, x, frame.width));
      if (dist >= 42 && dist <= 185) break;
      x = margin + nextFrameRand(frame) * usableW;
    }
  }

  let kind: DoodlePlatformKind = 'solid';
  const roll = nextFrameRand(frame);
  if (altitudeM < 18) {
    // Welcoming opening clouds with an early golden spring pad!
    kind = roll < 0.16 ? 'spring' : 'solid';
  } else {
    const springChance = 0.13;
    const movingChance = 0.15 + diff * 0.15; // 15% -> 30%
    const fragileChance = prevWasFragile ? 0 : 0.11 + diff * 0.07; // 11% -> 18%, never back-to-back

    if (roll < springChance) {
      kind = 'spring';
    } else if (roll < springChance + movingChance) {
      kind = 'moving';
    } else if (roll < springChance + movingChance + fragileChance) {
      kind = 'fragile';
    } else {
      kind = 'solid';
    }
  }

  let vx = 0;
  if (kind === 'moving') {
    const speed = 72 + diff * 54 + nextFrameRand(frame) * 28;
    vx = nextFrameRand(frame) < 0.5 ? -speed : speed;
  }

  const platform: DoodlePlatform = {
    id: frame.nextEntityId++,
    x,
    y,
    width: platWidth,
    height: 15,
    kind,
    vx,
    broken: false,
    springTriggered: false,
  };

  frame.platforms.push(platform);
  frame.highestPlatformY = y;
  frame.lastGeneratedKind = kind;

  // Floating Heart Stars (+30đ) above ~28% of non-fragile clouds
  if (kind !== 'fragile' && altitudeM >= 8 && nextFrameRand(frame) < 0.28) {
    frame.stars.push({
      id: frame.nextEntityId++,
      x: clamp(x + (nextFrameRand(frame) * 2 - 1) * 26, 26, frame.width - 26),
      y: y - (36 + nextFrameRand(frame) * 20),
      radius: 12,
      collected: false,
      phase: nextFrameRand(frame) * Math.PI * 2,
    });
  }
}

/**
 * Creates a fresh deterministic 60fps Doodle Jump climbing shaft.
 */
export function createDoodleJumpFrame(
  durationSec = DOODLE_DURATION_SEC,
  seed = 952026
): DoodleJumpFrame {
  const safeDuration = clamp(Math.round(durationSec), 20, 120);
  const starterY = DOODLE_START_Y + DOODLE_JUMPER_RADIUS + 8; // 472

  const starterPlatform: DoodlePlatform = {
    id: 1,
    x: DOODLE_ARENA_W * 0.5,
    y: starterY,
    width: 164,
    height: 16,
    kind: 'solid',
    vx: 0,
    broken: false,
    springTriggered: false,
  };

  const frame: DoodleJumpFrame = {
    width: DOODLE_ARENA_W,
    height: DOODLE_ARENA_H,
    durationSec: safeDuration,
    timeLeftSec: safeDuration,
    elapsedSec: 0,
    rngSeed: (seed >>> 0) || 952026,
    nextEntityId: 2,
    cameraY: 0,
    highestPlatformY: starterY,
    lastGeneratedKind: 'solid',
    playerX: DOODLE_ARENA_W * 0.5,
    playerY: DOODLE_START_Y,
    playerVx: 0,
    playerVy: DOODLE_BOUNCE_VY,
    facing: 1,
    squashSec: 0.16,
    springBoostSec: 0,
    platforms: [starterPlatform],
    stars: [],
    trail: [],
    altitudeMeters: 0,
    maxAltitudeMeters: 0,
    coinBonus: 0,
    starsCollected: 0,
    springsHit: 0,
    bounces: 1,
    score: 0,
    finished: false,
    endReason: null,
    events: [],
  };

  // Pre-populate clouds comfortably above the initial viewport
  while (frame.highestPlatformY > -240) {
    spawnNextPlatform(frame);
  }

  return frame;
}

/**
 * Steps 60fps Cloud-Hopper endless climber physics forward by `dtSec` seconds.
 * 4× sub-stepped to prevent platform tunneling even during fast descents.
 */
export function stepDoodleJumpFrame(
  prevFrame: DoodleJumpFrame,
  input: DoodleJumpInput = {},
  dtSec = 1 / 60
): DoodleJumpFrame {
  if (prevFrame.finished) {
    return { ...cloneDoodleJumpFrame(prevFrame), events: [] };
  }

  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;
  const next = cloneDoodleJumpFrame(prevFrame);
  next.events = [];

  next.elapsedSec += dt;
  next.timeLeftSec = Math.max(0, next.timeLeftSec - dt);
  next.squashSec = Math.max(0, next.squashSec - dt);
  next.springBoostSec = Math.max(0, next.springBoostSec - dt);

  // Resolve desired steering (-1..1) from explicit steer or direct canvas drag targetX
  let steer = 0;
  if (typeof input.targetX === 'number' && Number.isFinite(input.targetX)) {
    const dx = input.targetX - next.playerX;
    if (Math.abs(dx) > 4) {
      steer = clamp(dx / 54, -1, 1);
    }
  } else if (typeof input.steer === 'number' && Number.isFinite(input.steer)) {
    steer = clamp(input.steer, -1, 1);
  }

  if (steer > 0.05) next.facing = 1;
  else if (steer < -0.05) next.facing = -1;

  const targetVx = steer * DOODLE_MAX_VX;
  const accel = Math.abs(steer) > 0.02 ? 2350 : 1550;
  const maxDv = accel * dt;
  const dv = targetVx - next.playerVx;
  if (Math.abs(dv) <= maxDv) {
    next.playerVx = targetVx;
  } else {
    next.playerVx += Math.sign(dv) * maxDv;
  }

  // 4× sub-stepped movement, platform glide, landing & star pickup
  const subSteps = 4;
  const subDt = dt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    // 1. Update gliding moving platforms
    for (const plat of next.platforms) {
      if (plat.broken || plat.kind !== 'moving' || plat.vx === 0) continue;
      plat.x += plat.vx * subDt;
      const minX = plat.width * 0.5 + 10;
      const maxX = next.width - plat.width * 0.5 - 10;
      if (plat.x < minX) {
        plat.x = minX;
        plat.vx = Math.abs(plat.vx);
      } else if (plat.x > maxX) {
        plat.x = maxX;
        plat.vx = -Math.abs(plat.vx);
      }
    }

    // 2. Integrate jumper gravity & wrap left↔right seamlessly
    const prevY = next.playerY;
    next.playerVy += DOODLE_GRAVITY * subDt;
    next.playerX = wrapHorizontalX(next.playerX + next.playerVx * subDt, next.width);
    next.playerY += next.playerVy * subDt;

    // 3. Downward landing check against all active clouds (toroidal X distance!)
    if (next.playerVy > 0) {
      const prevFootY = prevY + DOODLE_JUMPER_RADIUS;
      const nextFootY = next.playerY + DOODLE_JUMPER_RADIUS;

      for (const plat of next.platforms) {
        if (plat.broken) continue;
        const platTop = plat.y - plat.height * 0.5;
        if (prevFootY <= platTop + 8 && nextFootY >= platTop - 2) {
          const dx = Math.abs(wrappedDeltaX(next.playerX, plat.x, next.width));
          if (dx <= plat.width * 0.5 + DOODLE_JUMPER_FOOT_HALF_W) {
            next.playerY = platTop - DOODLE_JUMPER_RADIUS;
            next.bounces += 1;

            if (plat.kind === 'spring') {
              next.playerVy = DOODLE_SPRING_VY;
              plat.springTriggered = true;
              next.springsHit += 1;
              next.squashSec = 0.24;
              next.springBoostSec = 0.65;
              next.events.push({ kind: 'spring', x: next.playerX, y: platTop });
            } else {
              next.playerVy = DOODLE_BOUNCE_VY;
              next.squashSec = 0.18;
              if (plat.kind === 'fragile') {
                plat.broken = true;
                next.events.push({ kind: 'crack', x: plat.x, y: platTop });
              } else {
                next.events.push({ kind: 'bounce', x: next.playerX, y: platTop });
              }
            }
            break;
          }
        }
      }
    }

    // 4. Collect floating Heart Stars (+30đ)
    for (const star of next.stars) {
      if (star.collected) continue;
      const dx = wrappedDeltaX(next.playerX, star.x, next.width);
      const dy = star.y - next.playerY;
      const hitR = DOODLE_JUMPER_RADIUS + star.radius + 6;
      if (dx * dx + dy * dy <= hitR * hitR) {
        star.collected = true;
        next.starsCollected += 1;
        next.coinBonus += DOODLE_STAR_BONUS;
        next.events.push({
          kind: 'star',
          x: star.x,
          y: star.y,
          points: DOODLE_STAR_BONUS,
        });
      }
    }

    // 5. Camera rises smoothly as jumper climbs higher (never scrolls downward!)
    const targetCamY = next.playerY - DOODLE_CAMERA_LEAD_Y;
    if (targetCamY < next.cameraY) {
      next.cameraY = targetCamY;
    }
  }

  // Record crisp upward boost trail points
  if (next.springBoostSec > 0 || next.playerVy < -420) {
    const lastPt = next.trail[next.trail.length - 1];
    if (!lastPt || Math.hypot(next.playerX - lastPt.x, next.playerY - lastPt.y) >= 14) {
      next.trail.push({ x: next.playerX, y: next.playerY });
      if (next.trail.length > 14) next.trail.shift();
    }
  } else if (next.trail.length > 0) {
    next.trail.shift();
  }

  // Procedurally spawn new platforms ahead of camera & prune ones far below
  while (next.highestPlatformY > next.cameraY - 240) {
    spawnNextPlatform(next);
  }
  const pruneY = next.cameraY + next.height + 90;
  if (next.platforms.length > 26) {
    next.platforms = next.platforms.filter((p) => !p.broken && p.y <= pruneY);
  } else {
    next.platforms = next.platforms.filter((p) => p.y <= pruneY);
  }
  if (next.stars.length > 0) {
    next.stars = next.stars.filter((s) => !s.collected && s.y <= pruneY);
  }

  // Update altitude & total score (`maxAltitudeMeters × 5 + coinBonus`)
  const currentAltM = Math.max(
    0,
    Math.floor((DOODLE_START_Y - next.playerY) / DOODLE_PIXELS_PER_METER)
  );
  next.altitudeMeters = currentAltM;
  if (currentAltM > next.maxAltitudeMeters) {
    next.maxAltitudeMeters = currentAltM;
  }
  next.score = next.maxAltitudeMeters * DOODLE_POINTS_PER_METER + next.coinBonus;

  // End conditions: fell below camera bottom OR 45s clock expired
  if (next.playerY - DOODLE_JUMPER_RADIUS > next.cameraY + next.height + 18) {
    next.finished = true;
    next.endReason = 'fell';
    next.events.push({
      kind: 'fell',
      x: next.playerX,
      y: next.cameraY + next.height,
    });
  } else if (next.timeLeftSec <= 0) {
    next.finished = true;
    next.endReason = 'timeout';
  }

  return next;
}

// ============================================================================
// Match State Machine (Score Sync, Finish Climb, Winner Crown, Rematch)
// ============================================================================

function addDoodleLog(
  state: DoodleJumpState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `doodle_${rng.now()}_${doodleLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneDoodleJumpState(state: DoodleJumpState): DoodleJumpState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getDoodleJumpPlayer(
  state: DoodleJumpState,
  playerId: string
): DoodleJumpPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function applyDoodleStats(
  target: DoodleJumpPlayer,
  scoresMap: Record<string, number>,
  patch: {
    score?: number;
    maxAltitudeMeters?: number;
    starsCollected?: number;
    springsHit?: number;
    endReason?: 'timeout' | 'fell';
  }
): void {
  if (typeof patch.score === 'number' && Number.isFinite(patch.score)) {
    target.score = Math.max(0, Math.floor(patch.score));
    scoresMap[target.id] = target.score;
  }
  if (
    typeof patch.maxAltitudeMeters === 'number' &&
    Number.isFinite(patch.maxAltitudeMeters)
  ) {
    target.maxAltitudeMeters = Math.max(
      target.maxAltitudeMeters,
      Math.floor(patch.maxAltitudeMeters)
    );
  }
  if (
    typeof patch.starsCollected === 'number' &&
    Number.isFinite(patch.starsCollected)
  ) {
    target.starsCollected = Math.max(0, Math.floor(patch.starsCollected));
  }
  if (typeof patch.springsHit === 'number' && Number.isFinite(patch.springsHit)) {
    target.springsHit = Math.max(0, Math.floor(patch.springsHit));
  }
  if (patch.endReason === 'timeout' || patch.endReason === 'fell') {
    target.endReason = patch.endReason;
  }
}

export function createInitialDoodleJumpState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<DoodleJumpSettings>,
  rng: RngProvider = defaultRng
): DoodleJumpState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Nhảy Mây Đôi 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: DoodleJumpPlayer[] = playerInputs.slice(0, 4).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    maxAltitudeMeters: 0,
    starsCollected: 0,
    springsHit: 0,
    finished: false,
    endReason: null,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const seed = Math.max(1, Math.floor(rng.nextFloat() * 2147483640));
  const statusText = `Đua leo mây ${settings.durationSec} giây! Bật lò xo vàng 🚀 & ăn Sao Tim ⭐ +30đ!`;

  const state: DoodleJumpState = {
    phase: 'playing',
    settings,
    durationSec: settings.durationSec,
    seed,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '🚀 NHẢY MÂY ĐÔI — LEO CAO HẾT NẤC!',
    logs: [],
    updatedAt: rng.now(),
  };

  addDoodleLog(state, '🚀', statusText, rng);
  return state;
}

export function applyDoodleJumpAction(
  prevState: DoodleJumpState,
  action: DoodleJumpAction,
  rng: RngProvider = defaultRng
): DoodleJumpActionResult {
  const actor = getDoodleJumpPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_SCORE': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneDoodleJumpState(prevState);
      const nextActor = getDoodleJumpPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      applyDoodleStats(nextActor, next.scores, action);
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_CLIMB': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneDoodleJumpState(prevState);
      const nextActor = getDoodleJumpPlayer(next, actor.id)!;

      applyDoodleStats(nextActor, next.scores, action);
      nextActor.finished = true;
      if (!nextActor.endReason) nextActor.endReason = 'timeout';
      next.updatedAt = rng.now();

      addDoodleLog(
        next,
        '🚀',
        `${nextActor.name} chốt đỉnh ${nextActor.maxAltitudeMeters}m · ${nextActor.score} điểm (⭐${nextActor.starsCollected})!`,
        rng,
        nextActor.id
      );

      if (next.players.every((p) => p.finished)) {
        const sorted = [...next.players].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.maxAltitudeMeters !== a.maxAltitudeMeters) {
            return b.maxAltitudeMeters - a.maxAltitudeMeters;
          }
          if (b.starsCollected !== a.starsCollected) {
            return b.starsCollected - a.starsCollected;
          }
          return b.springsHit - a.springsHit;
        });
        const champ = sorted[0];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.lastBanner = `🏆 ${champ.name} VUA NHẢY MÂY (${champ.score} điểm · ${champ.maxAltitudeMeters}m)!`;
        next.statusText = `${champ.name} chiến thắng với ${champ.score} điểm (đỉnh ${champ.maxAltitudeMeters}m)!`;
        addDoodleLog(next, '🏆', next.statusText, rng, champ.id);
      } else {
        next.statusText = `${nextActor.name} chốt ${nextActor.score}đ (${nextActor.maxAltitudeMeters}m) — đang chờ đối thủ...`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneDoodleJumpState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      next.seed = Math.max(1, Math.floor(rng.nextFloat() * 2147483640));
      for (const p of next.players) {
        p.score = 0;
        p.maxAltitudeMeters = 0;
        p.starsCollected = 0;
        p.springsHit = 0;
        p.finished = false;
        p.endReason = null;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 CHẶNG NHẢY MÂY #${next.roundNumber} BẮT ĐẦU!`;
      next.statusText = `${actor.name} mở chặng Nhảy Mây Đôi #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addDoodleLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
