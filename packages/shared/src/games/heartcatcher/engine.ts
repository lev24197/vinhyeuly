import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  CATCHER_ARENA_H,
  CATCHER_ARENA_W,
  CATCHER_BASKET_H,
  CATCHER_BASKET_W,
  CATCHER_BASKET_Y,
  CATCHER_FEVER_THRESHOLD_SEC,
  DEFAULT_HEART_CATCHER_SETTINGS,
  type CatchFallingItem,
  type CatchItemKind,
  type CatcherArenaFrame,
  type CatcherStepInput,
  type HeartCatcherAction,
  type HeartCatcherActionResult,
  type HeartCatcherPlayer,
  type HeartCatcherSettings,
  type HeartCatcherState,
} from './types.js';

let catcherLogCounter = 1;

export const CATCHER_STRAWBERRY_PTS = 10;
export const CATCHER_CUPCAKE_PTS = 20;
export const CATCHER_GOLDEN_HEART_PTS = 35;
export const CATCHER_BOMB_PENALTY = 25;
export const CATCHER_KEY_SPEED = 560;

const PLAYER_COLORS = ['#F43F5E', '#0EA5E9', '#10B981', '#F59E0B'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<HeartCatcherSettings>): HeartCatcherSettings {
  const durationSec = clamp(
    typeof partial?.durationSec === 'number' && Number.isFinite(partial.durationSec)
      ? Math.round(partial.durationSec)
      : DEFAULT_HEART_CATCHER_SETTINGS.durationSec,
    15,
    90
  );
  return { durationSec };
}

/**
 * Exact item scoring:
 * - Strawberry: +10 (×2 in final 12s Fever!)
 * - Cupcake: +20 (×2 in Fever!)
 * - Golden Heart: +35 (×2 in Fever!)
 * - Bomb: -25 & resets combo
 */
export function computeCatchItemPoints(kind: CatchItemKind, feverActive: boolean): number {
  if (kind === 'bomb') return -CATCHER_BOMB_PENALTY;
  const base =
    kind === 'golden_heart'
      ? CATCHER_GOLDEN_HEART_PTS
      : kind === 'cupcake'
        ? CATCHER_CUPCAKE_PTS
        : CATCHER_STRAWBERRY_PTS;
  return feverActive ? base * 2 : base;
}

export function cloneCatcherArenaFrame(frame: CatcherArenaFrame): CatcherArenaFrame {
  return {
    ...frame,
    items: frame.items.map((it) => ({ ...it })),
    events: frame.events.map((ev) => ({ ...ev })),
  };
}

export function createCatcherArenaFrame(
  durationSec = DEFAULT_HEART_CATCHER_SETTINGS.durationSec
): CatcherArenaFrame {
  const safeDur = clamp(Math.round(durationSec), 15, 90);
  return {
    width: CATCHER_ARENA_W,
    height: CATCHER_ARENA_H,
    durationSec: safeDur,
    timeLeftSec: safeDur,
    feverActive: safeDur <= CATCHER_FEVER_THRESHOLD_SEC,
    basketX: CATCHER_ARENA_W * 0.5,
    basketY: CATCHER_BASKET_Y,
    basketWidth: CATCHER_BASKET_W,
    basketHeight: CATCHER_BASKET_H,
    items: [],
    nextItemId: 1,
    spawnCooldownSec: 0.18,
    score: 0,
    caught: 0,
    goldenHearts: 0,
    bombsHit: 0,
    combo: 0,
    maxCombo: 0,
    finished: false,
    events: [],
  };
}

function rollCatchItemKind(feverActive: boolean, rng: RngProvider): CatchItemKind {
  const r = rng.nextFloat();
  if (feverActive) {
    if (r < 0.28) return 'golden_heart';
    if (r < 0.58) return 'cupcake';
    if (r < 0.86) return 'strawberry';
    return 'bomb';
  }
  if (r < 0.14) return 'golden_heart';
  if (r < 0.40) return 'cupcake';
  if (r < 0.84) return 'strawberry';
  return 'bomb';
}

/**
 * Steps the 60fps falling-treats & picnic-basket physics simulation forward by `dtSec` seconds.
 */
export function stepCatcherArenaFrame(
  prevFrame: CatcherArenaFrame,
  input: CatcherStepInput = {},
  dtSec = 1 / 60,
  rng: RngProvider = defaultRng
): CatcherArenaFrame {
  if (prevFrame.finished) {
    return { ...cloneCatcherArenaFrame(prevFrame), events: [] };
  }

  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;
  const next = cloneCatcherArenaFrame(prevFrame);
  next.events = [];

  next.timeLeftSec = Math.max(0, next.timeLeftSec - dt);
  next.feverActive = next.timeLeftSec > 0 && next.timeLeftSec <= CATCHER_FEVER_THRESHOLD_SEC;

  // 1. Move picnic basket smoothly within meadow bounds
  const halfW = next.basketWidth * 0.5;
  const minX = halfW + 10;
  const maxX = next.width - halfW - 10;
  if (typeof input.targetBasketX === 'number' && Number.isFinite(input.targetBasketX)) {
    next.basketX = clamp(input.targetBasketX, minX, maxX);
  } else if (typeof input.moveDir === 'number' && Number.isFinite(input.moveDir) && input.moveDir !== 0) {
    const safeDir = clamp(input.moveDir, -1, 1);
    next.basketX = clamp(next.basketX + safeDir * CATCHER_KEY_SPEED * dt, minX, maxX);
  } else {
    next.basketX = clamp(next.basketX, minX, maxX);
  }

  // 2. Spawn falling treats & bombs (accelerated Golden Heart rain during Fever ×2!)
  const progressRatio = clamp(1 - next.timeLeftSec / Math.max(1, next.durationSec), 0, 1);
  next.spawnCooldownSec -= dt;
  if (next.spawnCooldownSec <= 0 && next.timeLeftSec > 0.25) {
    const kind = rollCatchItemKind(next.feverActive, rng);
    const radius = kind === 'cupcake' ? 21 : kind === 'golden_heart' ? 20 : 18;
    const baseVy = next.feverActive ? 255 : 185 + progressRatio * 75;
    const kindSpeedBonus = kind === 'golden_heart' ? 42 : kind === 'bomb' ? 22 : 0;

    const item: CatchFallingItem = {
      id: next.nextItemId++,
      kind,
      x: 34 + rng.nextFloat() * (next.width - 68),
      y: -radius - 6,
      vy: baseVy + kindSpeedBonus + (rng.nextFloat() - 0.5) * 44,
      radius,
      wobblePhase: rng.nextFloat() * Math.PI * 2,
    };
    next.items.push(item);

    const baseInterval = next.feverActive ? 0.24 : 0.56 - progressRatio * 0.16;
    next.spawnCooldownSec = clamp(baseInterval + (rng.nextFloat() - 0.5) * 0.14, 0.16, 0.72);
  }

  // 3. Advance falling items & resolve basket catches
  const basketTop = next.basketY - next.basketHeight * 0.5;
  const basketBottom = next.basketY + next.basketHeight * 0.5;
  const catchHalfW = halfW + 10;

  for (let i = next.items.length - 1; i >= 0; i--) {
    const it = next.items[i];
    it.y += it.vy * dt;
    it.wobblePhase += dt * 4.2;

    const inY = it.y + it.radius >= basketTop && it.y - it.radius <= basketBottom - 4;
    const inX = Math.abs(it.x - next.basketX) <= catchHalfW + it.radius * 0.45;

    if (inY && inX) {
      next.items.splice(i, 1);
      const pts = computeCatchItemPoints(it.kind, next.feverActive);

      if (it.kind === 'bomb') {
        next.bombsHit += 1;
        next.combo = 0;
        next.score = Math.max(0, next.score + pts);
        next.events.push({
          kind: 'catch_bomb',
          x: it.x,
          y: basketTop,
          itemKind: 'bomb',
          points: pts,
        });
      } else {
        next.caught += 1;
        if (it.kind === 'golden_heart') next.goldenHearts += 1;
        next.combo += 1;
        if (next.combo > next.maxCombo) next.maxCombo = next.combo;
        next.score += pts;
        next.events.push({
          kind: it.kind === 'golden_heart' ? 'catch_golden' : 'catch_treat',
          x: it.x,
          y: basketTop,
          itemKind: it.kind,
          points: pts,
        });
      }
      continue;
    }

    if (it.y - it.radius > next.height + 16) {
      next.items.splice(i, 1);
    }
  }

  // 4. Finish round cleanly when countdown hits 0
  if (next.timeLeftSec <= 0) {
    next.finished = true;
    next.feverActive = false;
  }

  return next;
}

// ============================================================================
// Match State Machine (Score Sync, Winner Crown, Rematch)
// ============================================================================

function addCatcherLog(
  state: HeartCatcherState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `catcher_${rng.now()}_${catcherLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneHeartCatcherState(state: HeartCatcherState): HeartCatcherState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getHeartCatcherPlayer(
  state: HeartCatcherState,
  playerId: string
): HeartCatcherPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function createInitialHeartCatcherState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<HeartCatcherSettings>,
  rng: RngProvider = defaultRng
): HeartCatcherState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Hứng Bánh & Tim Rơi 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: HeartCatcherPlayer[] = playerInputs.slice(0, 4).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    caught: 0,
    goldenHearts: 0,
    bombsHit: 0,
    maxCombo: 0,
    finished: false,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const statusText = `Hứng bánh & tim vàng trong ${settings.durationSec} giây! Né bom 💣 -25đ, bùng nổ Mưa Tim ×2 cuối trận!`;

  const state: HeartCatcherState = {
    phase: 'playing',
    settings,
    durationSec: settings.durationSec,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '🍰 MỞ GIỎ HỨNG BÁNH & TIM!',
    logs: [],
    updatedAt: rng.now(),
  };

  addCatcherLog(state, '🍰', statusText, rng);
  return state;
}

function applyCatcherStats(
  target: HeartCatcherPlayer,
  scoresMap: Record<string, number>,
  patch: {
    score?: number;
    caught?: number;
    goldenHearts?: number;
    bombsHit?: number;
    maxCombo?: number;
  }
): void {
  if (typeof patch.score === 'number' && Number.isFinite(patch.score)) {
    target.score = Math.max(0, Math.floor(patch.score));
    scoresMap[target.id] = target.score;
  }
  if (typeof patch.caught === 'number' && Number.isFinite(patch.caught)) {
    target.caught = Math.max(0, Math.floor(patch.caught));
  }
  if (typeof patch.goldenHearts === 'number' && Number.isFinite(patch.goldenHearts)) {
    target.goldenHearts = Math.max(0, Math.floor(patch.goldenHearts));
  }
  if (typeof patch.bombsHit === 'number' && Number.isFinite(patch.bombsHit)) {
    target.bombsHit = Math.max(0, Math.floor(patch.bombsHit));
  }
  if (typeof patch.maxCombo === 'number' && Number.isFinite(patch.maxCombo)) {
    target.maxCombo = Math.max(target.maxCombo, Math.floor(patch.maxCombo));
  }
}

export function applyHeartCatcherAction(
  prevState: HeartCatcherState,
  action: HeartCatcherAction,
  rng: RngProvider = defaultRng
): HeartCatcherActionResult {
  const actor = getHeartCatcherPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_SCORE': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: true };
      }
      const next = cloneHeartCatcherState(prevState);
      const nextActor = getHeartCatcherPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      applyCatcherStats(nextActor, next.scores, action);
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_ROUND': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: true };
      }
      const next = cloneHeartCatcherState(prevState);
      const nextActor = getHeartCatcherPlayer(next, actor.id)!;

      applyCatcherStats(nextActor, next.scores, action);
      nextActor.finished = true;
      next.updatedAt = rng.now();

      addCatcherLog(
        next,
        '🍰',
        `${nextActor.name} chốt ${nextActor.score} điểm (${nextActor.caught} món ngọt, ${nextActor.goldenHearts} tim vàng)!`,
        rng,
        nextActor.id
      );

      if (next.players.every((p) => p.finished)) {
        const sorted = [...next.players].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.goldenHearts !== a.goldenHearts) return b.goldenHearts - a.goldenHearts;
          if (b.caught !== a.caught) return b.caught - a.caught;
          return b.maxCombo - a.maxCombo;
        });
        const champ = sorted[0];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.lastBanner = `🏆 ${champ.name} VÔ ĐỊCH HỨNG TIM (${champ.score} điểm)!`;
        next.statusText = `${champ.name} chiến thắng với ${champ.score} điểm · ${champ.goldenHearts} Tim Vàng!`;
        addCatcherLog(next, '🏆', next.statusText, rng, champ.id);
      } else {
        next.statusText = `${nextActor.name} đạt ${nextActor.score} điểm — chờ đối thủ hoàn thành...`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneHeartCatcherState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      for (const p of next.players) {
        p.score = 0;
        p.caught = 0;
        p.goldenHearts = 0;
        p.bombsHit = 0;
        p.maxCombo = 0;
        p.finished = false;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 VÁN #${next.roundNumber} KHỞI TRANH!`;
      next.statusText = `${actor.name} mở ván Hứng Bánh & Tim #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addCatcherLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
