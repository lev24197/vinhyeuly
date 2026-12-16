import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_STACK_TOWER_SETTINGS,
  STACK_ARENA_W,
  STACK_BASE_SPEED,
  STACK_BASE_WIDTH,
  STACK_BASE_Y,
  STACK_BLOCK_HEIGHT,
  STACK_MAX_SPEED,
  STACK_MIN_SURVIVAL_WIDTH,
  STACK_PERFECT_TOLERANCE_PX,
  STACK_RECOVERY_BONUS_PX,
  type StackTowerAction,
  type StackTowerActionResult,
  type StackTowerActiveBlock,
  type StackTowerArena,
  type StackTowerBlock,
  type StackTowerDebris,
  type StackTowerDropResult,
  type StackTowerPlayer,
  type StackTowerSettings,
  type StackTowerShockwave,
  type StackTowerState,
} from './types.js';

const PLAYER_COLORS = ['#fb7185', '#38bdf8', '#fbbf24', '#a78bfa'];

export function computeStackSlabSpeed(floor: number): number {
  return Math.min(STACK_MAX_SPEED, STACK_BASE_SPEED + Math.max(0, floor - 1) * 7.5);
}

export function getStackSwingBounds(
  topBlock: StackTowerBlock,
  activeWidth: number,
): { minX: number; maxX: number } {
  const margin = Math.max(54, Math.min(115, topBlock.width * 0.72));
  const rawMin = Math.max(14, topBlock.x - margin);
  const rawMax = Math.min(
    STACK_ARENA_W - 14 - activeWidth,
    topBlock.x + topBlock.width + margin - activeWidth,
  );
  if (rawMin >= rawMax) {
    return {
      minX: 14,
      maxX: Math.max(14, STACK_ARENA_W - 14 - activeWidth),
    };
  }
  return { minX: rawMin, maxX: rawMax };
}

export function getStackFloorWorldY(floor: number): number {
  return STACK_BASE_Y - floor * STACK_BLOCK_HEIGHT;
}

export function createStackTowerArena(baseHue = 332): StackTowerArena {
  const foundationX = Math.round((STACK_ARENA_W - STACK_BASE_WIDTH) / 2);
  const foundation: StackTowerBlock = {
    floor: 0,
    x: foundationX,
    width: STACK_BASE_WIDTH,
    hue: baseHue % 360,
    wasPerfect: false,
  };

  const bounds = getStackSwingBounds(foundation, STACK_BASE_WIDTH);
  const active: StackTowerActiveBlock = {
    floor: 1,
    x: bounds.minX,
    width: STACK_BASE_WIDTH,
    vx: computeStackSlabSpeed(1),
    hue: (baseHue + 13) % 360,
  };

  return {
    blocks: [foundation],
    active,
    debris: [],
    shockwaves: [],
    floors: 0,
    score: 0,
    perfectStreak: 0,
    maxStreak: 0,
    perfectCount: 0,
    cameraY: 0,
    targetCameraY: 0,
    finished: false,
    timeSec: 0,
  };
}

export function cloneStackTowerArena(arena: StackTowerArena): StackTowerArena {
  return {
    ...arena,
    blocks: arena.blocks.map((b) => ({ ...b })),
    active: { ...arena.active },
    debris: arena.debris.map((d) => ({ ...d })),
    shockwaves: arena.shockwaves.map((s) => ({ ...s })),
  };
}

/**
 * Steps active oscillating slab, smooth ascending camera pan, falling debris & golden shockwaves.
 */
export function stepStackTowerArena(arena: StackTowerArena, dtSec: number): StackTowerArena {
  const dt = Number.isFinite(dtSec) ? Math.min(0.05, Math.max(0, dtSec)) : 0;
  const next = cloneStackTowerArena(arena);
  next.timeSec += dt;

  const top = next.blocks[next.blocks.length - 1];
  if (!next.finished && top) {
    const bounds = getStackSwingBounds(top, next.active.width);
    next.active.x += next.active.vx * dt;
    if (next.active.x <= bounds.minX) {
      next.active.x = bounds.minX;
      next.active.vx = Math.abs(next.active.vx);
    } else if (next.active.x >= bounds.maxX) {
      next.active.x = bounds.maxX;
      next.active.vx = -Math.abs(next.active.vx);
    }
  }

  // Smooth exponential ascending camera tracking
  const camAlpha = Math.min(1, dt * 8.5);
  next.cameraY += (next.targetCameraY - next.cameraY) * camAlpha;

  // Step falling sliced debris shards
  const liveDebris: StackTowerDebris[] = [];
  for (const d of next.debris) {
    d.vy += 980 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.rot += d.vrot * dt;
    d.alpha -= dt * 1.05;
    if (d.alpha > 0.03) {
      liveDebris.push(d);
    }
  }
  next.debris = liveDebris;

  // Step golden Perfect shockwave rings
  const liveWaves: StackTowerShockwave[] = [];
  for (const w of next.shockwaves) {
    w.progress += dt * 2.2;
    if (w.progress < 1) {
      liveWaves.push(w);
    }
  }
  next.shockwaves = liveWaves;

  return next;
}

/**
 * Drops the active oscillating slab onto the top of the tower:
 * - Within `±6px` center alignment -> `✨ HOÀN HẢO!` (full width preserved, combo +1, at streak >= 3 widens +6px up to base!)
 * - Partial alignment -> slices overhang into falling debris shard, resets streak, continues with trimmed width!
 * - `0` overlap (or < min survival width) -> spawns whole slab as falling debris and ends run!
 */
export function dropStackTowerBlock(arena: StackTowerArena): {
  arena: StackTowerArena;
  result: StackTowerDropResult;
} {
  const next = cloneStackTowerArena(arena);
  if (next.finished) {
    return {
      arena: next,
      result: {
        outcome: 'miss',
        scoreDelta: 0,
        floors: next.floors,
        perfectStreak: next.perfectStreak,
        recoveredWidth: false,
        newWidth: 0,
      },
    };
  }

  const top = next.blocks[next.blocks.length - 1];
  const active = next.active;
  const floorY = getStackFloorWorldY(active.floor);

  const activeCenter = active.x + active.width / 2;
  const topCenter = top.x + top.width / 2;
  const centerDiff = Math.abs(activeCenter - topCenter);

  if (centerDiff <= STACK_PERFECT_TOLERANCE_PX) {
    const nextStreak = next.perfectStreak + 1;
    let newWidth = top.width;
    let newX = top.x;
    let recoveredWidth = false;

    if (nextStreak >= 3 && top.width < STACK_BASE_WIDTH) {
      newWidth = Math.min(STACK_BASE_WIDTH, top.width + STACK_RECOVERY_BONUS_PX);
      const delta = newWidth - top.width;
      newX = Math.max(14, Math.min(STACK_ARENA_W - 14 - newWidth, top.x - delta / 2));
      recoveredWidth = delta > 0;
    }

    const placed: StackTowerBlock = {
      floor: active.floor,
      x: newX,
      width: newWidth,
      hue: active.hue,
      wasPerfect: true,
    };

    const scoreDelta = 20 + Math.min(50, nextStreak * 10);
    next.blocks.push(placed);
    next.floors += 1;
    next.score += scoreDelta;
    next.perfectStreak = nextStreak;
    next.maxStreak = Math.max(next.maxStreak, nextStreak);
    next.perfectCount += 1;
    next.shockwaves.push({
      cx: newX + newWidth / 2,
      floor: active.floor,
      width: newWidth,
      progress: 0,
      combo: nextStreak,
    });

    spawnNextActiveSlab(next, placed);

    return {
      arena: next,
      result: {
        outcome: 'perfect',
        scoreDelta,
        floors: next.floors,
        perfectStreak: next.perfectStreak,
        recoveredWidth,
        newWidth,
      },
    };
  }

  // Partial overlap or complete miss
  const overlapLeft = Math.max(active.x, top.x);
  const overlapRight = Math.min(active.x + active.width, top.x + top.width);
  const overlapWidth = overlapRight - overlapLeft;

  if (overlapWidth < STACK_MIN_SURVIVAL_WIDTH) {
    // Miss! Whole slab tumbles down
    next.debris.push({
      x: active.x,
      y: floorY,
      width: active.width,
      height: STACK_BLOCK_HEIGHT,
      vx: active.vx * 0.25,
      vy: 40,
      rot: 0,
      vrot: active.vx >= 0 ? 1.8 : -1.8,
      hue: active.hue,
      alpha: 1,
    });
    next.perfectStreak = 0;
    next.finished = true;

    return {
      arena: next,
      result: {
        outcome: 'miss',
        scoreDelta: 0,
        floors: next.floors,
        perfectStreak: 0,
        recoveredWidth: false,
        newWidth: 0,
      },
    };
  }

  // Slice overhanging piece into animated debris!
  const cutOnLeft = active.x < top.x;
  const cutWidth = active.width - overlapWidth;
  if (cutWidth > 0.5) {
    const cutX = cutOnLeft ? active.x : overlapRight;
    next.debris.push({
      x: cutX,
      y: floorY,
      width: cutWidth,
      height: STACK_BLOCK_HEIGHT,
      vx: cutOnLeft ? -72 : 72,
      vy: -28,
      rot: 0,
      vrot: cutOnLeft ? -2.6 : 2.6,
      hue: active.hue,
      alpha: 1,
    });
  }

  const placed: StackTowerBlock = {
    floor: active.floor,
    x: overlapLeft,
    width: overlapWidth,
    hue: active.hue,
    wasPerfect: false,
  };

  const scoreDelta = 10;
  next.blocks.push(placed);
  next.floors += 1;
  next.score += scoreDelta;
  next.perfectStreak = 0;

  spawnNextActiveSlab(next, placed);

  return {
    arena: next,
    result: {
      outcome: 'partial',
      scoreDelta,
      floors: next.floors,
      perfectStreak: 0,
      recoveredWidth: false,
      newWidth: overlapWidth,
    },
  };
}

function spawnNextActiveSlab(arena: StackTowerArena, top: StackTowerBlock): void {
  const nextFloor = top.floor + 1;
  const bounds = getStackSwingBounds(top, top.width);
  const startFromLeft = nextFloor % 2 === 1;
  const speed = computeStackSlabSpeed(nextFloor);

  arena.active = {
    floor: nextFloor,
    x: startFromLeft ? bounds.minX : bounds.maxX,
    width: top.width,
    vx: startFromLeft ? speed : -speed,
    hue: (top.hue + 13) % 360,
  };

  // Start panning camera smoothly upward after floor 5 so tower climbs into starry skies!
  arena.targetCameraY = Math.max(0, (nextFloor - 5) * STACK_BLOCK_HEIGHT);
}

// ============================================================
// MULTIPLAYER / ROOM STATE ENGINE
// ============================================================

function makeScoresRecord(players: readonly StackTowerPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

function appendLog(
  logs: readonly GameLogEntry[],
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string,
): GameLogEntry[] {
  const now = rng.now();
  const entry: GameLogEntry = {
    id: `stack-${now}-${logs.length}`,
    timestamp: now,
    emoji,
    message,
    playerId,
  };
  return [entry, ...logs].slice(0, 40);
}

export function getStackTowerPlayer(
  state: StackTowerState,
  playerId: string,
): StackTowerPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function determineStackWinner(players: readonly StackTowerPlayer[]): StackTowerPlayer | null {
  if (players.length === 0) return null;
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.floors !== a.floors) return b.floors - a.floors;
    return b.bestStreak - a.bestStreak;
  });
  return sorted[0] ?? null;
}

export function createInitialStackTowerState(
  playersInput: CreatePlayerInput[],
  settingsInput?: Partial<StackTowerSettings>,
  rng: RngProvider = defaultRng,
): StackTowerState {
  const settings: StackTowerSettings = {
    ...DEFAULT_STACK_TOWER_SETTINGS,
    ...settingsInput,
  };

  const players: StackTowerPlayer[] = playersInput.slice(0, 2).map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(p.isBot),
    score: 0,
    floors: 0,
    bestStreak: 0,
    perfectCount: 0,
    finished: false,
    wins: 0,
  }));

  return {
    phase: 'playing',
    settings,
    players,
    scores: makeScoresRecord(players),
    lastBanner: null,
    winnerId: null,
    statusText: 'Chạm màn hình hoặc nhấn Space để thả khối thật chuẩn tâm!',
    logs: appendLog([], '🏗️', 'Bắt đầu Xếp Tháp Chọc Trời 60fps!', rng),
    updatedAt: rng.now(),
  };
}

export function applyStackTowerAction(
  state: StackTowerState,
  action: StackTowerAction,
  rng: RngProvider = defaultRng,
): StackTowerActionResult {
  const actor = getStackTowerPlayer(state, action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  if (action.type === 'REMATCH') {
    const resetPlayers = state.players.map((p) => ({
      ...p,
      score: 0,
      floors: 0,
      bestStreak: 0,
      perfectCount: 0,
      finished: false,
    }));
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        players: resetPlayers,
        scores: makeScoresRecord(resetPlayers),
        lastBanner: '🏗️ XÂY THÁP MỚI!',
        winnerId: null,
        statusText: 'Tái đấu! Canh chuẩn tâm để tạo chuỗi Hoàn Hảo!',
        logs: appendLog(state.logs, '🔥', `${actor.name} mở màn xếp tháp ván mới!`, rng, actor.id),
        updatedAt: rng.now(),
      },
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Ván xếp tháp đã kết thúc.' };
  }

  if (action.type !== 'REPORT_SCORE' && action.type !== 'FINISH_RUN') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const safeScore =
    typeof action.score === 'number' && Number.isFinite(action.score)
      ? Math.max(0, Math.floor(action.score))
      : actor.score;
  const safeFloors =
    typeof action.floors === 'number' && Number.isFinite(action.floors)
      ? Math.max(0, Math.floor(action.floors))
      : actor.floors;
  const safeStreak =
    typeof action.bestStreak === 'number' && Number.isFinite(action.bestStreak)
      ? Math.max(0, Math.floor(action.bestStreak))
      : actor.bestStreak;
  const safePerfects =
    typeof action.perfectCount === 'number' && Number.isFinite(action.perfectCount)
      ? Math.max(0, Math.floor(action.perfectCount))
      : actor.perfectCount;

  if (action.type === 'REPORT_SCORE') {
    if (actor.finished) {
      return { state, ok: false, error: 'Lượt xếp tháp này đã kết thúc rồi.' };
    }
    const nextPlayers = state.players.map((p) =>
      p.id === actor.id
        ? {
            ...p,
            score: Math.max(p.score, safeScore),
            floors: Math.max(p.floors, safeFloors),
            bestStreak: Math.max(p.bestStreak, safeStreak),
            perfectCount: Math.max(p.perfectCount, safePerfects),
          }
        : p,
    );
    return {
      ok: true,
      state: {
        ...state,
        players: nextPlayers,
        scores: makeScoresRecord(nextPlayers),
        updatedAt: rng.now(),
      },
    };
  }

  // FINISH_RUN
  if (actor.finished) {
    return { state, ok: false, error: 'Người chơi này đã hoàn thành lượt xếp tháp rồi.' };
  }

  const updatedPlayers = state.players.map((p) =>
    p.id === actor.id
      ? {
          ...p,
          score: Math.max(p.score, safeScore),
          floors: Math.max(p.floors, safeFloors),
          bestStreak: Math.max(p.bestStreak, safeStreak),
          perfectCount: Math.max(p.perfectCount, safePerfects),
          finished: true,
        }
      : p,
  );

  const allFinished = updatedPlayers.every((p) => p.finished);
  if (!allFinished) {
    return {
      ok: true,
      state: {
        ...state,
        players: updatedPlayers,
        scores: makeScoresRecord(updatedPlayers),
        statusText: `${actor.name} đạt ${safeFloors} tầng (${safeScore}đ)! Đang chờ đối thủ...`,
        logs: appendLog(
          state.logs,
          '🏗️',
          `${actor.name} hoàn tất tháp ${safeFloors} tầng (${safeScore}đ, max chuỗi ×${safeStreak}).`,
          rng,
          actor.id,
        ),
        updatedAt: rng.now(),
      },
    };
  }

  const winner = determineStackWinner(updatedPlayers);
  const finalPlayers = updatedPlayers.map((p) => ({
    ...p,
    wins: winner && p.id === winner.id ? p.wins + 1 : p.wins,
  }));

  const banner = winner ? `👑 ${winner.name.toUpperCase()} CHỌC TRỜI!` : '🏆 HOÀN TẤT XẾP THÁP!';
  const statusText = winner
    ? `👑 ${winner.name} vô địch với ${winner.floors} tầng (${winner.score}đ)!`
    : 'Trận xếp tháp kết thúc!';

  return {
    ok: true,
    state: {
      ...state,
      phase: 'game_over',
      players: finalPlayers,
      scores: makeScoresRecord(finalPlayers),
      lastBanner: banner,
      winnerId: winner?.id ?? null,
      statusText,
      logs: appendLog(
        state.logs,
        '👑',
        winner
          ? `${winner.name} chiến thắng Xếp Tháp Chọc Trời (${winner.floors} tầng · ${winner.score}đ)!`
          : 'Kết thúc trận Xếp Tháp!',
        rng,
        winner?.id,
      ),
      updatedAt: rng.now(),
    },
  };
}
