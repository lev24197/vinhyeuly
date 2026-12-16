import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_FRUIT_NINJA_SETTINGS,
  FRUIT_ARENA_H,
  FRUIT_ARENA_W,
  FRUIT_BASE_POINTS,
  FRUIT_COMBO_MIN,
  FRUIT_GOLDEN_POINTS,
  FRUIT_GRAVITY,
  FRUIT_KIND_COLORS,
  type EdibleFruitKind,
  type FruitArenaFrame,
  type FruitBody,
  type FruitKind,
  type FruitNinjaAction,
  type FruitNinjaActionResult,
  type FruitNinjaPlayer,
  type FruitNinjaSettings,
  type FruitNinjaState,
} from './types.js';

let fruitLogCounter = 1;

const REGULAR_FRUITS: readonly EdibleFruitKind[] = [
  'watermelon',
  'orange',
  'lemon',
  'strawberry',
  'pineapple',
  'peach',
];

const PLAYER_COLORS = ['#FB7185', '#38BDF8', '#34D399', '#FACC15'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<FruitNinjaSettings>): FruitNinjaSettings {
  const durationSec = clamp(
    typeof partial?.durationSec === 'number' && Number.isFinite(partial.durationSec)
      ? Math.round(partial.durationSec)
      : DEFAULT_FRUIT_NINJA_SETTINGS.durationSec,
    15,
    90
  );
  const lives = clamp(
    typeof partial?.lives === 'number' && Number.isFinite(partial.lives)
      ? Math.round(partial.lives)
      : DEFAULT_FRUIT_NINJA_SETTINGS.lives,
    1,
    5
  );
  return { durationSec, lives };
}

export function getFruitRadiusForKind(kind: FruitKind): number {
  switch (kind) {
    case 'watermelon':
      return 30;
    case 'pineapple':
      return 27;
    case 'orange':
    case 'peach':
      return 24;
    case 'lemon':
    case 'strawberry':
      return 22;
    case 'golden_star':
      return 25;
    case 'bomb':
      return 23;
  }
}

/**
 * Exact line-segment vs circle intersection test for razor-sharp katana swipes.
 */
export function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  radius: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) {
    return Math.hypot(cx - x1, cy - y1) <= radius;
  }
  const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / lenSq, 0, 1);
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  return Math.hypot(cx - px, cy - py) <= radius;
}

export function cloneFruitArenaFrame(frame: FruitArenaFrame): FruitArenaFrame {
  return {
    ...frame,
    fruits: frame.fruits.map((f) => ({ ...f })),
    halves: frame.halves.map((h) => ({ ...h })),
    juice: frame.juice.map((j) => ({ ...j })),
    events: frame.events.map((e) => ({ ...e })),
  };
}

function launchFruitBody(
  id: number,
  kind: FruitKind,
  rng: RngProvider,
  slotX?: number
): FruitBody {
  const x =
    typeof slotX === 'number'
      ? clamp(slotX, 95, FRUIT_ARENA_W - 95)
      : 105 + rng.nextFloat() * (FRUIT_ARENA_W - 210);
  const y = FRUIT_ARENA_H + 24;
  // Aim gently inward toward center so parabolic arcs stay richly inside viewport
  const toCenter = (FRUIT_ARENA_W * 0.5 - x) * (0.36 + rng.nextFloat() * 0.34);
  const vx = clamp(toCenter + (rng.nextFloat() * 90 - 45), -190, 190);
  const vy = -(565 + rng.nextFloat() * 125);
  const radius = getFruitRadiusForKind(kind);

  return {
    id,
    kind,
    x,
    y,
    vx,
    vy,
    radius,
    rotation: rng.nextFloat() * Math.PI * 2,
    vRot: (rng.nextFloat() < 0.5 ? -1 : 1) * (1.5 + rng.nextFloat() * 2.2),
    points: kind === 'golden_star' ? FRUIT_GOLDEN_POINTS : kind === 'bomb' ? 0 : FRUIT_BASE_POINTS,
    sliced: false,
  };
}

export function spawnFruitWave(
  frame: FruitArenaFrame,
  rng: RngProvider = defaultRng
): void {
  frame.waveCount += 1;
  const lateRush = frame.timeLeftSec <= 15;
  const count = lateRush
    ? 3 + Math.floor(rng.nextFloat() * 2) // 3-4 fruits in final rush
    : 2 + Math.floor(rng.nextFloat() * 3); // 2-4 fruits normally

  const span = (FRUIT_ARENA_W - 200) / Math.max(1, count);
  for (let i = 0; i < count; i++) {
    const slotX = 100 + span * (i + 0.5) + (rng.nextFloat() * 44 - 22);
    const isGolden = rng.nextFloat() < (lateRush ? 0.16 : 0.11);
    const kind: FruitKind = isGolden
      ? 'golden_star'
      : REGULAR_FRUITS[Math.floor(rng.nextFloat() * REGULAR_FRUITS.length)];
    frame.fruits.push(launchFruitBody(frame.nextEntityId++, kind, rng, slotX));
  }

  // Occasional sizzling bomb from Wave 2+ positioned cleanly away from center cluster
  if (frame.waveCount >= 2 && rng.nextFloat() < (lateRush ? 0.42 : 0.32)) {
    const sideX = rng.nextFloat() < 0.5 ? 115 + rng.nextFloat() * 85 : FRUIT_ARENA_W - 200 + rng.nextFloat() * 85;
    frame.fruits.push(launchFruitBody(frame.nextEntityId++, 'bomb', rng, sideX));
  }
}

export function createFruitArenaFrame(
  durationSec = DEFAULT_FRUIT_NINJA_SETTINGS.durationSec,
  lives = DEFAULT_FRUIT_NINJA_SETTINGS.lives,
  rng: RngProvider = defaultRng
): FruitArenaFrame {
  const safeDur = clamp(Math.round(durationSec), 15, 90);
  const safeLives = clamp(Math.round(lives), 1, 5);

  const frame: FruitArenaFrame = {
    width: FRUIT_ARENA_W,
    height: FRUIT_ARENA_H,
    durationSec: safeDur,
    timeLeftSec: safeDur,
    fruits: [],
    halves: [],
    juice: [],
    nextEntityId: 1,
    waveCooldownSec: 1.35,
    waveCount: 0,
    score: 0,
    slicedCount: 0,
    goldenCount: 0,
    maxCombo: 0,
    bombsHit: 0,
    lives: safeLives,
    finished: false,
    sweepComboCount: 0,
    sweepWindowSec: 0,
    sweepLastX: FRUIT_ARENA_W * 0.5,
    sweepLastY: FRUIT_ARENA_H * 0.5,
    events: [],
  };

  // Launch immediate opening wave so screen is vibrant on Frame 1!
  spawnFruitWave(frame, rng);
  return frame;
}

/**
 * Sweeps a katana blade segment `(x1, y1) -> (x2, y2)` across active fruits & bombs.
 * Splits hit fruits into 2 spinning halves + juice droplets and awards Combo ×N bonuses!
 */
export function applyFruitBladeSegment(
  prevFrame: FruitArenaFrame,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rng: RngProvider = defaultRng
): FruitArenaFrame {
  if (prevFrame.finished) {
    return { ...cloneFruitArenaFrame(prevFrame), events: [] };
  }

  const next = cloneFruitArenaFrame(prevFrame);
  next.events = [];

  const cutAngle = Math.atan2(y2 - y1, x2 - x1);
  const perpX = -Math.sin(cutAngle);
  const perpY = Math.cos(cutAngle);

  let hitFruitsNow = 0;
  let lastHitX = (x1 + x2) * 0.5;
  let lastHitY = (y1 + y2) * 0.5;

  for (const fruit of next.fruits) {
    if (fruit.sliced) continue;
    if (!segmentIntersectsCircle(x1, y1, x2, y2, fruit.x, fruit.y, fruit.radius + 5)) {
      continue;
    }

    fruit.sliced = true;

    if (fruit.kind === 'bomb') {
      next.bombsHit += 1;
      next.lives = Math.max(0, next.lives - 1);
      next.sweepComboCount = 0;
      next.sweepWindowSec = 0;
      next.events.push({
        kind: 'slice_bomb',
        x: fruit.x,
        y: fruit.y,
        color: '#F43F5E',
        fruitKind: 'bomb',
      });
      if (next.lives <= 0) {
        next.finished = true;
        break;
      }
      continue;
    }

    // Juicy Fruit Split into 2 rotating halves + colorful droplets!
    const edibleKind = fruit.kind;
    const juiceColor = FRUIT_KIND_COLORS[edibleKind];
    hitFruitsNow += 1;
    lastHitX = fruit.x;
    lastHitY = fruit.y;

    next.score += fruit.points;
    next.slicedCount += 1;
    if (edibleKind === 'golden_star') next.goldenCount += 1;

    // 2 rotating flying halves perpendicular to blade angle
    for (const side of [-1, 1] as const) {
      next.halves.push({
        id: next.nextEntityId++,
        kind: edibleKind,
        x: fruit.x + perpX * side * 6,
        y: fruit.y + perpY * side * 6,
        vx: fruit.vx + perpX * side * (95 + rng.nextFloat() * 45),
        vy: Math.min(fruit.vy - 40, -90) + perpY * side * 55,
        radius: fruit.radius,
        rotation: fruit.rotation,
        vRot: side * (3.8 + rng.nextFloat() * 2.5),
        side,
        cutAngle,
        life: 1.4,
      });
    }

    // Colorful juice droplets (capped at 48 total)
    for (let d = 0; d < 8; d++) {
      if (next.juice.length >= 48) break;
      const a = (Math.PI * 2 * d) / 8 + rng.nextFloat() * 0.5;
      const spd = 75 + rng.nextFloat() * 165;
      next.juice.push({
        x: fruit.x,
        y: fruit.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        radius: 3 + rng.nextFloat() * 3.5,
        color: juiceColor,
        life: 0.45 + rng.nextFloat() * 0.25,
        maxLife: 0.7,
      });
    }

    next.events.push({
      kind: edibleKind === 'golden_star' ? 'slice_golden' : 'slice_fruit',
      x: fruit.x,
      y: fruit.y,
      color: juiceColor,
      points: fruit.points,
      fruitKind: edibleKind,
    });
  }

  // Remove sliced fruits
  next.fruits = next.fruits.filter((f) => !f.sliced);

  // Instant single-sweep combo bonus if >= 3 fruits hit at once, else accumulate quick-sweep window
  if (hitFruitsNow > 0 && !next.finished) {
    if (hitFruitsNow >= FRUIT_COMBO_MIN) {
      const totalCombo = next.sweepComboCount + hitFruitsNow;
      const comboBonus = totalCombo * 10;
      next.score += comboBonus;
      if (totalCombo > next.maxCombo) next.maxCombo = totalCombo;
      next.sweepComboCount = 0;
      next.sweepWindowSec = 0;
      next.events.push({
        kind: 'combo',
        x: lastHitX,
        y: lastHitY,
        color: '#FACC15',
        points: comboBonus,
        comboCount: totalCombo,
      });
    } else {
      next.sweepComboCount += hitFruitsNow;
      next.sweepWindowSec = 0.18;
      next.sweepLastX = lastHitX;
      next.sweepLastY = lastHitY;
    }
  }

  return next;
}

/**
 * Steps 60fps parabolic fruit arcs, flying halves, juice droplets, and wave spawning.
 */
export function stepFruitArenaFrame(
  prevFrame: FruitArenaFrame,
  dtSec = 1 / 60,
  rng: RngProvider = defaultRng
): FruitArenaFrame {
  if (prevFrame.finished) {
    return { ...cloneFruitArenaFrame(prevFrame), events: [] };
  }

  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;
  const next = cloneFruitArenaFrame(prevFrame);
  next.events = [];

  next.timeLeftSec = Math.max(0, next.timeLeftSec - dt);

  // Finalize multi-frame quick-sweep combo when sweep window closes
  if (next.sweepWindowSec > 0) {
    next.sweepWindowSec -= dt;
    if (next.sweepWindowSec <= 0) {
      if (next.sweepComboCount >= FRUIT_COMBO_MIN) {
        const comboBonus = next.sweepComboCount * 10;
        next.score += comboBonus;
        if (next.sweepComboCount > next.maxCombo) next.maxCombo = next.sweepComboCount;
        next.events.push({
          kind: 'combo',
          x: next.sweepLastX,
          y: next.sweepLastY,
          color: '#FACC15',
          points: comboBonus,
          comboCount: next.sweepComboCount,
        });
      }
      next.sweepComboCount = 0;
      next.sweepWindowSec = 0;
    }
  }

  // Advance fruits under gravity
  for (let i = next.fruits.length - 1; i >= 0; i--) {
    const f = next.fruits[i];
    f.vy += FRUIT_GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.rotation += f.vRot * dt;
    if (f.y > next.height + 70 && f.vy > 0) {
      next.fruits.splice(i, 1);
    }
  }

  // Advance sliced rotating halves
  for (let i = next.halves.length - 1; i >= 0; i--) {
    const h = next.halves[i];
    h.vy += FRUIT_GRAVITY * dt;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    h.rotation += h.vRot * dt;
    h.life -= dt;
    if (h.life <= 0 || h.y > next.height + 70) {
      next.halves.splice(i, 1);
    }
  }

  // Advance juice droplets
  for (let i = next.juice.length - 1; i >= 0; i--) {
    const j = next.juice[i];
    j.vy += FRUIT_GRAVITY * 0.55 * dt;
    j.x += j.vx * dt;
    j.y += j.vy * dt;
    j.life -= dt;
    if (j.life <= 0) next.juice.splice(i, 1);
  }

  // Spawn rhythmic waves cleanly while time remains
  next.waveCooldownSec -= dt;
  if (next.waveCooldownSec <= 0 && next.timeLeftSec > 1.2) {
    spawnFruitWave(next, rng);
    const lateRush = next.timeLeftSec <= 15;
    next.waveCooldownSec = lateRush
      ? 0.95 + rng.nextFloat() * 0.35
      : 1.25 + rng.nextFloat() * 0.45;
  }

  if (next.timeLeftSec <= 0) {
    next.finished = true;
  }

  return next;
}

// ============================================================================
// Match State Machine (Score Sync, Finish Run, Winner Crown, Rematch)
// ============================================================================

function addFruitLog(
  state: FruitNinjaState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `fruit_${rng.now()}_${fruitLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneFruitNinjaState(state: FruitNinjaState): FruitNinjaState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getFruitNinjaPlayer(
  state: FruitNinjaState,
  playerId: string
): FruitNinjaPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function applyFruitStats(
  target: FruitNinjaPlayer,
  scoresMap: Record<string, number>,
  patch: {
    score?: number;
    slicedCount?: number;
    goldenCount?: number;
    maxCombo?: number;
    bombsHit?: number;
    lives?: number;
  }
): void {
  if (typeof patch.score === 'number' && Number.isFinite(patch.score)) {
    target.score = Math.max(0, Math.floor(patch.score));
    scoresMap[target.id] = target.score;
  }
  if (typeof patch.slicedCount === 'number' && Number.isFinite(patch.slicedCount)) {
    target.slicedCount = Math.max(0, Math.floor(patch.slicedCount));
  }
  if (typeof patch.goldenCount === 'number' && Number.isFinite(patch.goldenCount)) {
    target.goldenCount = Math.max(0, Math.floor(patch.goldenCount));
  }
  if (typeof patch.maxCombo === 'number' && Number.isFinite(patch.maxCombo)) {
    target.maxCombo = Math.max(target.maxCombo, Math.floor(patch.maxCombo));
  }
  if (typeof patch.bombsHit === 'number' && Number.isFinite(patch.bombsHit)) {
    target.bombsHit = Math.max(0, Math.floor(patch.bombsHit));
  }
  if (typeof patch.lives === 'number' && Number.isFinite(patch.lives)) {
    target.lives = clamp(Math.floor(patch.lives), 0, 5);
  }
}

export function createInitialFruitNinjaState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<FruitNinjaSettings>,
  rng: RngProvider = defaultRng
): FruitNinjaState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Chém Hoa Quả Đôi 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: FruitNinjaPlayer[] = playerInputs.slice(0, 4).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    slicedCount: 0,
    goldenCount: 0,
    maxCombo: 0,
    bombsHit: 0,
    lives: settings.lives,
    finished: false,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const statusText = `Chém hoa quả ${settings.durationSec} giây! Vuốt 3+ quả tạo ⚡ COMBO & tránh chém Bom 💣!`;

  const state: FruitNinjaState = {
    phase: 'playing',
    settings,
    durationSec: settings.durationSec,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '🍉 RÚT KIẾM — CHÉM HOA QUẢ!',
    logs: [],
    updatedAt: rng.now(),
  };

  addFruitLog(state, '🍉', statusText, rng);
  return state;
}

export function applyFruitNinjaAction(
  prevState: FruitNinjaState,
  action: FruitNinjaAction,
  rng: RngProvider = defaultRng
): FruitNinjaActionResult {
  const actor = getFruitNinjaPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Kiếm sĩ không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_SCORE': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneFruitNinjaState(prevState);
      const nextActor = getFruitNinjaPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      applyFruitStats(nextActor, next.scores, action);
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_RUN': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneFruitNinjaState(prevState);
      const nextActor = getFruitNinjaPlayer(next, actor.id)!;

      applyFruitStats(nextActor, next.scores, action);
      nextActor.finished = true;
      next.updatedAt = rng.now();

      addFruitLog(
        next,
        '🍉',
        `${nextActor.name} chốt ${nextActor.score} điểm (${nextActor.slicedCount} quả · Max Combo ×${nextActor.maxCombo})!`,
        rng,
        nextActor.id
      );

      if (next.players.every((p) => p.finished)) {
        const sorted = [...next.players].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.maxCombo !== a.maxCombo) return b.maxCombo - a.maxCombo;
          if (b.goldenCount !== a.goldenCount) return b.goldenCount - a.goldenCount;
          return b.slicedCount - a.slicedCount;
        });
        const champ = sorted[0];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.lastBanner = `🏆 ${champ.name} ĐẠI HIỆP CHÉM HOA QUẢ (${champ.score} điểm)!`;
        next.statusText = `${champ.name} chiến thắng với ${champ.score} điểm · ${champ.slicedCount} quả!`;
        addFruitLog(next, '🏆', next.statusText, rng, champ.id);
      } else {
        next.statusText = `${nextActor.name} chốt ${nextActor.score} điểm — đang chờ đối thủ...`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneFruitNinjaState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      for (const p of next.players) {
        p.score = 0;
        p.slicedCount = 0;
        p.goldenCount = 0;
        p.maxCombo = 0;
        p.bombsHit = 0;
        p.lives = next.settings.lives;
        p.finished = false;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 VÁN CHÉM HOA QUẢ #${next.roundNumber} BẮT ĐẦU!`;
      next.statusText = `${actor.name} mở trận Chém Hoa Quả #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addFruitLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
