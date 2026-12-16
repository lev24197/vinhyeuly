import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_WHACK_A_MOLE_SETTINGS,
  WHACK_BURROW_COUNT,
  WHACK_FEVER_THRESHOLD_SEC,
  WHACK_MAX_COMBO_MULT,
  type MoleKind,
  type WhackAMoleAction,
  type WhackAMoleActionResult,
  type WhackAMolePlayer,
  type WhackAMoleSettings,
  type WhackAMoleState,
  type WhackArenaFrame,
  type WhackBurrowSlot,
  type WhackHitResult,
} from './types.js';

let whackLogCounter = 1;

export const WHACK_NORMAL_BASE_POINTS = 10;
export const WHACK_GOLDEN_BASE_POINTS = 30;
export const WHACK_BOMB_PENALTY = 20;

const RISE_DURATION_MS = 135;
const HIDE_DURATION_MS = 145;
const WHACKED_DURATION_MS = 230;

const PLAYER_COLORS = ['#F43F5E', '#0EA5E9', '#10B981', '#F59E0B'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<WhackAMoleSettings>): WhackAMoleSettings {
  const durationSec = clamp(
    typeof partial?.durationSec === 'number' && Number.isFinite(partial.durationSec)
      ? Math.round(partial.durationSec)
      : DEFAULT_WHACK_A_MOLE_SETTINGS.durationSec,
    15,
    90
  );
  return { durationSec };
}

function createEmptyBurrow(index: number): WhackBurrowSlot {
  return {
    index,
    mole: null,
    phase: 'empty',
    progress: 0,
    elapsedMs: 0,
    stayMs: 0,
    hitKind: null,
    hitPoints: 0,
  };
}

export function cloneWhackArenaFrame(frame: WhackArenaFrame): WhackArenaFrame {
  return {
    ...frame,
    burrows: frame.burrows.map((b) => ({ ...b })),
  };
}

export function createWhackArenaFrame(
  durationSec = DEFAULT_WHACK_A_MOLE_SETTINGS.durationSec
): WhackArenaFrame {
  const safeDur = clamp(Math.round(durationSec), 15, 90);
  return {
    durationSec: safeDur,
    timeLeftSec: safeDur,
    feverActive: safeDur <= WHACK_FEVER_THRESHOLD_SEC,
    score: 0,
    hits: 0,
    goldenHits: 0,
    bombsHit: 0,
    misses: 0,
    combo: 0,
    maxCombo: 0,
    burrows: Array.from({ length: WHACK_BURROW_COUNT }, (_, idx) => createEmptyBurrow(idx)),
    spawnCooldownMs: 220,
    finished: false,
  };
}

/**
 * Computes score delta for whacking a mole:
 * - Normal Mole: +10 × min(5, combo) (×2 in Fever final 12s!)
 * - Golden Crown Mole: +30 × min(5, combo) (×2 in Fever final 12s!)
 * - Bomb Mole: -20 (resets combo)
 */
export function computeWhackHitPoints(
  kind: MoleKind,
  nextCombo: number,
  feverActive: boolean
): number {
  if (kind === 'bomb') {
    return -WHACK_BOMB_PENALTY;
  }
  const base = kind === 'golden' ? WHACK_GOLDEN_BASE_POINTS : WHACK_NORMAL_BASE_POINTS;
  const comboMult = Math.min(WHACK_MAX_COMBO_MULT, Math.max(1, Math.floor(nextCombo)));
  const feverMult = feverActive ? 2 : 1;
  return base * comboMult * feverMult;
}

function rollMoleKind(feverActive: boolean, rng: RngProvider): MoleKind {
  const r = rng.nextFloat();
  const goldenChance = feverActive ? 0.28 : 0.18;
  const bombChance = feverActive ? 0.17 : 0.14;
  if (r < goldenChance) return 'golden';
  if (r < goldenChance + bombChance) return 'bomb';
  return 'normal';
}

/**
 * Steps the 9-burrow Whack-a-Mole arcade arena forward by `dtMs` milliseconds.
 */
export function stepWhackArenaFrame(
  prevFrame: WhackArenaFrame,
  dtMs: number,
  rng: RngProvider = defaultRng
): WhackArenaFrame {
  if (prevFrame.finished) {
    return cloneWhackArenaFrame(prevFrame);
  }

  const dt = Number.isFinite(dtMs) ? Math.max(0, Math.min(100, dtMs)) : 0;
  const next = cloneWhackArenaFrame(prevFrame);
  next.timeLeftSec = Math.max(0, next.timeLeftSec - dt / 1000);
  next.feverActive = next.timeLeftSec > 0 && next.timeLeftSec <= WHACK_FEVER_THRESHOLD_SEC;

  // 1. Advance active burrow animation phases
  let activeCount = 0;
  for (const slot of next.burrows) {
    if (slot.phase === 'empty') continue;

    slot.elapsedMs += dt;
    if (slot.phase === 'rising') {
      slot.progress = clamp(slot.elapsedMs / RISE_DURATION_MS, 0, 1);
      if (slot.elapsedMs >= RISE_DURATION_MS) {
        slot.phase = 'up';
        slot.progress = 1;
        slot.elapsedMs = 0;
      }
      activeCount++;
    } else if (slot.phase === 'up') {
      slot.progress = 1;
      if (slot.elapsedMs >= slot.stayMs) {
        slot.phase = 'hiding';
        slot.elapsedMs = 0;
      }
      activeCount++;
    } else if (slot.phase === 'hiding') {
      slot.progress = clamp(1 - slot.elapsedMs / HIDE_DURATION_MS, 0, 1);
      if (slot.elapsedMs >= HIDE_DURATION_MS) {
        slot.phase = 'empty';
        slot.mole = null;
        slot.progress = 0;
        slot.elapsedMs = 0;
        slot.stayMs = 0;
      } else {
        activeCount++;
      }
    } else if (slot.phase === 'whacked') {
      slot.progress = clamp(1 - (slot.elapsedMs / WHACKED_DURATION_MS) * 0.45, 0.45, 1);
      if (slot.elapsedMs >= WHACKED_DURATION_MS) {
        slot.phase = 'empty';
        slot.mole = null;
        slot.hitKind = null;
        slot.hitPoints = 0;
        slot.progress = 0;
        slot.elapsedMs = 0;
      }
    }
  }

  // 2. Finish round cleanly when clock hits 0
  if (next.timeLeftSec <= 0) {
    next.finished = true;
    next.feverActive = false;
    return next;
  }

  // 3. Spawn new moles into empty burrows (faster & livelier during Fever ×2!)
  const progressRatio = clamp(1 - next.timeLeftSec / Math.max(1, next.durationSec), 0, 1);
  const maxConcurrent = next.feverActive ? 4 : progressRatio > 0.5 ? 3 : 2;

  next.spawnCooldownMs -= dt;
  if (next.spawnCooldownMs <= 0 && activeCount < maxConcurrent) {
    const emptyIndices = next.burrows
      .filter((b) => b.phase === 'empty')
      .map((b) => b.index);

    if (emptyIndices.length > 0) {
      const chosenIdx = emptyIndices[Math.floor(rng.nextFloat() * emptyIndices.length)];
      const kind = rollMoleKind(next.feverActive, rng);
      const slot = next.burrows[chosenIdx];
      const baseStay = next.feverActive ? 740 : Math.round(1220 - progressRatio * 340);
      const kindAdjust = kind === 'golden' ? -150 : kind === 'bomb' ? 120 : 0;

      slot.mole = kind;
      slot.phase = 'rising';
      slot.progress = 0;
      slot.elapsedMs = 0;
      slot.stayMs = clamp(
        baseStay + kindAdjust + Math.round((rng.nextFloat() - 0.5) * 220),
        520,
        1450
      );
      slot.hitKind = null;
      slot.hitPoints = 0;
    }

    const baseInterval = next.feverActive ? 280 : Math.round(560 - progressRatio * 170);
    next.spawnCooldownMs = clamp(
      baseInterval + Math.round((rng.nextFloat() - 0.5) * 160),
      210,
      720
    );
  }

  return next;
}

/**
 * Resolves a player whack on burrow `0..8`.
 */
export function hitWhackBurrow(
  prevFrame: WhackArenaFrame,
  burrowIndex: number
): WhackHitResult {
  const next = cloneWhackArenaFrame(prevFrame);
  if (next.finished || burrowIndex < 0 || burrowIndex >= next.burrows.length) {
    return {
      frame: next,
      hit: false,
      moleKind: null,
      pointsDelta: 0,
      combo: next.combo,
      feverActive: next.feverActive,
    };
  }

  const slot = next.burrows[burrowIndex];
  const hittable =
    slot.mole !== null &&
    (slot.phase === 'rising' ||
      slot.phase === 'up' ||
      (slot.phase === 'hiding' && slot.progress >= 0.28));

  if (!hittable || !slot.mole) {
    next.misses += 1;
    next.combo = 0;
    return {
      frame: next,
      hit: false,
      moleKind: null,
      pointsDelta: 0,
      combo: 0,
      feverActive: next.feverActive,
    };
  }

  const kind = slot.mole;
  slot.mole = null;
  slot.phase = 'whacked';
  slot.elapsedMs = 0;
  slot.hitKind = kind;

  if (kind === 'bomb') {
    const delta = computeWhackHitPoints('bomb', 0, next.feverActive);
    slot.hitPoints = delta;
    next.bombsHit += 1;
    next.combo = 0;
    next.score = Math.max(0, next.score + delta);
    return {
      frame: next,
      hit: true,
      moleKind: 'bomb',
      pointsDelta: delta,
      combo: 0,
      feverActive: next.feverActive,
    };
  }

  const nextCombo = next.combo + 1;
  const delta = computeWhackHitPoints(kind, nextCombo, next.feverActive);
  slot.hitPoints = delta;
  next.hits += 1;
  if (kind === 'golden') next.goldenHits += 1;
  next.combo = nextCombo;
  if (nextCombo > next.maxCombo) next.maxCombo = nextCombo;
  next.score += delta;

  return {
    frame: next,
    hit: true,
    moleKind: kind,
    pointsDelta: delta,
    combo: nextCombo,
    feverActive: next.feverActive,
  };
}

// ============================================================================
// Match State Machine (Score Sync, Final Winner Resolution, Rematch)
// ============================================================================

function addWhackLog(
  state: WhackAMoleState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `whack_${rng.now()}_${whackLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneWhackAMoleState(state: WhackAMoleState): WhackAMoleState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getWhackAMolePlayer(
  state: WhackAMoleState,
  playerId: string
): WhackAMolePlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function createInitialWhackAMoleState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<WhackAMoleSettings>,
  rng: RngProvider = defaultRng
): WhackAMoleState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Đập Chuột Chũi 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: WhackAMolePlayer[] = playerInputs.slice(0, 4).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    hits: 0,
    goldenHits: 0,
    bombsHit: 0,
    maxCombo: 0,
    finished: false,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const statusText = `Đua tốc độ ${settings.durationSec} giây! Đập chuột vàng 👑 +30×, né bom 💥 -20, bứt phá Fever ×2!`;

  const state: WhackAMoleState = {
    phase: 'playing',
    settings,
    durationSec: settings.durationSec,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '🔨 SẴN SÀNG ĐẬP CHUỘT!',
    logs: [],
    updatedAt: rng.now(),
  };

  addWhackLog(state, '🔨', statusText, rng);
  return state;
}

function applyPlayerStats(
  target: WhackAMolePlayer,
  scoresMap: Record<string, number>,
  patch: {
    score?: number;
    hits?: number;
    goldenHits?: number;
    bombsHit?: number;
    maxCombo?: number;
  }
): void {
  if (typeof patch.score === 'number' && Number.isFinite(patch.score)) {
    target.score = Math.max(0, Math.floor(patch.score));
    scoresMap[target.id] = target.score;
  }
  if (typeof patch.hits === 'number' && Number.isFinite(patch.hits)) {
    target.hits = Math.max(0, Math.floor(patch.hits));
  }
  if (typeof patch.goldenHits === 'number' && Number.isFinite(patch.goldenHits)) {
    target.goldenHits = Math.max(0, Math.floor(patch.goldenHits));
  }
  if (typeof patch.bombsHit === 'number' && Number.isFinite(patch.bombsHit)) {
    target.bombsHit = Math.max(0, Math.floor(patch.bombsHit));
  }
  if (typeof patch.maxCombo === 'number' && Number.isFinite(patch.maxCombo)) {
    target.maxCombo = Math.max(target.maxCombo, Math.floor(patch.maxCombo));
  }
}

export function applyWhackAMoleAction(
  prevState: WhackAMoleState,
  action: WhackAMoleAction,
  rng: RngProvider = defaultRng
): WhackAMoleActionResult {
  const actor = getWhackAMolePlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_SCORE': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: true };
      }
      const next = cloneWhackAMoleState(prevState);
      const nextActor = getWhackAMolePlayer(next, actor.id)!;
      if (nextActor.finished) {
        return { state: prevState, ok: true };
      }

      applyPlayerStats(nextActor, next.scores, action);
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_ROUND': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: true };
      }
      const next = cloneWhackAMoleState(prevState);
      const nextActor = getWhackAMolePlayer(next, actor.id)!;

      applyPlayerStats(nextActor, next.scores, action);
      nextActor.finished = true;
      next.updatedAt = rng.now();

      addWhackLog(
        next,
        '⏱️',
        `${nextActor.name} hoàn thành với ${nextActor.score} điểm (${nextActor.hits} cú đập, ${nextActor.goldenHits} chuột vàng)!`,
        rng,
        nextActor.id
      );

      if (next.players.every((p) => p.finished)) {
        const sorted = [...next.players].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.goldenHits !== a.goldenHits) return b.goldenHits - a.goldenHits;
          if (b.hits !== a.hits) return b.hits - a.hits;
          return b.maxCombo - a.maxCombo;
        });
        const champ = sorted[0];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.lastBanner = `🏆 ${champ.name} VÔ ĐỊCH ĐẬP CHUỘT (${champ.score} điểm)!`;
        next.statusText = `${champ.name} chiến thắng với ${champ.score} điểm · Combo tối đa ×${champ.maxCombo}!`;
        addWhackLog(next, '🏆', next.statusText, rng, champ.id);
      } else {
        next.statusText = `${nextActor.name} đã chốt ${nextActor.score} điểm — đang chờ đối thủ hoàn tất...`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneWhackAMoleState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      for (const p of next.players) {
        p.score = 0;
        p.hits = 0;
        p.goldenHits = 0;
        p.bombsHit = 0;
        p.maxCombo = 0;
        p.finished = false;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 VÁN #${next.roundNumber} KHỞI TRANH!`;
      next.statusText = `${actor.name} mở ván Đập Chuột Chũi #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addWhackLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
