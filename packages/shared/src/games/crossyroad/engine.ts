import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  CROSSY_ARENA_H,
  CROSSY_ARENA_W,
  CROSSY_COLS,
  CROSSY_DURATION_SEC,
  CROSSY_HOP_DURATION_SEC,
  CROSSY_POINTS_PER_ROW,
  CROSSY_STAR_BONUS,
  CROSSY_TILE_W,
  DEFAULT_CROSSY_ROAD_SETTINGS,
  type CrossyDirection,
  type CrossyEndReason,
  type CrossyFrame,
  type CrossyLane,
  type CrossyLaneKind,
  type CrossyLog,
  type CrossyRoadAction,
  type CrossyRoadActionResult,
  type CrossyRoadPlayer,
  type CrossyRoadSettings,
  type CrossyRoadState,
  type CrossyVehicle,
  type CrossyVehicleStyle,
} from './types.js';

const PLAYER_COLORS = ['#F43F5E', '#38BDF8', '#F59E0B', '#A855F7'];
const VEHICLE_PALETTE: { style: CrossyVehicleStyle; color: string; width: number }[] = [
  { style: 'taxi', color: '#FACC15', width: 64 },
  { style: 'sedan', color: '#FB7185', width: 62 },
  { style: 'sport', color: '#38BDF8', width: 66 },
  { style: 'van', color: '#A78BFA', width: 78 },
  { style: 'sedan', color: '#34D399', width: 62 },
  { style: 'van', color: '#FB923C', width: 76 },
];

const CROSSY_LOOP_SPAN = 720; // 100px offscreen margin on each side of 520px arena
let crossyLogCounter = 1;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function nextFrameRand(frame: CrossyFrame): number {
  frame.rngSeed = (Math.imul(frame.rngSeed, 1664525) + 1013904223) >>> 0;
  return frame.rngSeed / 4294967296;
}

export function colToCrossyX(col: number): number {
  return (clamp(col, 0, CROSSY_COLS - 1) + 0.5) * CROSSY_TILE_W;
}

export function xToCrossyCol(x: number): number {
  return clamp(Math.floor(x / CROSSY_TILE_W), 0, CROSSY_COLS - 1);
}

export function wrapCrossyEntityX(
  x: number,
  loopSpan = CROSSY_LOOP_SPAN,
  arenaWidth = CROSSY_ARENA_W
): number {
  const margin = (loopSpan - arenaWidth) * 0.5;
  let out = x;
  while (out > arenaWidth + margin) out -= loopSpan;
  while (out < -margin) out += loopSpan;
  return out;
}

export function getCrossyLane(frame: CrossyFrame, row: number): CrossyLane | undefined {
  return frame.lanes.find((l) => l.row === row);
}

function sanitizeSettings(partial?: Partial<CrossyRoadSettings>): CrossyRoadSettings {
  const rawDur = partial?.durationSec ?? DEFAULT_CROSSY_ROAD_SETTINGS.durationSec;
  return { durationSec: clamp(Math.round(rawDur), 20, 120) };
}

export function cloneCrossyFrame(frame: CrossyFrame): CrossyFrame {
  return {
    ...frame,
    lanes: frame.lanes.map((lane) => ({
      ...lane,
      treeCols: [...lane.treeCols],
      vehicles: lane.vehicles.map((v) => ({ ...v })),
      logs: lane.logs.map((lg) => ({ ...lg })),
    })),
    stars: frame.stars.map((s) => ({ ...s })),
    events: frame.events.map((e) => ({ ...e })),
  };
}

function pickNextCluster(frame: CrossyFrame, row: number): void {
  if (row <= 1) {
    frame.laneClusterKind = 'grass';
    frame.laneClusterRemaining = 1;
    return;
  }

  // Always insert a safe grass breather after road or river blocks!
  if (frame.laneClusterKind !== 'grass') {
    frame.laneClusterKind = 'grass';
    frame.laneClusterRemaining = 1;
    return;
  }

  // Row 2 always starts with an exciting road block, then mixes road & river blocks!
  const roll = nextFrameRand(frame);
  if (row <= 4 || roll < 0.58) {
    frame.laneClusterKind = 'road';
    frame.laneClusterRemaining = row < 8 ? 2 : 1 + Math.floor(nextFrameRand(frame) * 3); // 1..3 roads
  } else {
    frame.laneClusterKind = 'river';
    frame.laneClusterRemaining = 1 + Math.floor(nextFrameRand(frame) * 2); // 1..2 rivers
  }
}

function generateLaneAtRow(frame: CrossyFrame, row: number): CrossyLane {
  if (row <= 1) {
    // Safe starting meadow with scenic edge trees only (center cols 3..7 guaranteed open!)
    const treeCols = row < 0 ? [0, 1, 9, 10] : row === 0 ? [0, 10] : [0, 1, 9, 10];
    return {
      row,
      kind: 'grass',
      speed: 0,
      loopSpan: CROSSY_LOOP_SPAN,
      treeCols,
      vehicles: [],
      logs: [],
    };
  }

  if (frame.laneClusterRemaining <= 0) {
    pickNextCluster(frame, row);
  }
  const kind = frame.laneClusterKind;
  frame.laneClusterRemaining -= 1;

  const diff = clamp(row / 38, 0, 1);

  if (kind === 'grass') {
    // 2..3 decorative trees keeping center corridor comfortably open
    const candidates = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10];
    const treeCols: number[] = [];
    const targetTrees = 2 + Math.floor(nextFrameRand(frame) * 2);
    for (let i = 0; i < targetTrees; i++) {
      const idx = Math.floor(nextFrameRand(frame) * candidates.length);
      const col = candidates.splice(idx, 1)[0];
      if (col !== undefined) treeCols.push(col);
    }
    treeCols.sort((a, b) => a - b);

    // Spawn floating golden Heart Star (+20đ) on ~38% of grass lanes
    if (nextFrameRand(frame) < 0.38) {
      const openCols = [2, 3, 4, 5, 6, 7, 8].filter((c) => !treeCols.includes(c));
      if (openCols.length > 0) {
        const starCol = openCols[Math.floor(nextFrameRand(frame) * openCols.length)];
        frame.stars.push({
          id: frame.nextEntityId++,
          row,
          col: starCol,
          x: colToCrossyX(starCol),
          collected: false,
          phase: nextFrameRand(frame) * Math.PI * 2,
        });
      }
    }

    return {
      row,
      kind: 'grass',
      speed: 0,
      loopSpan: CROSSY_LOOP_SPAN,
      treeCols,
      vehicles: [],
      logs: [],
    };
  }

  if (kind === 'road') {
    const dir = nextFrameRand(frame) < 0.5 ? -1 : 1;
    const speedMag = 68 + diff * 46 + nextFrameRand(frame) * 20; // 68..134 px/s
    const speed = dir * speedMag;
    // 2 or 3 evenly spaced vehicles -> guaranteed safe crossing gap >= 160px!
    const count = row < 6 || nextFrameRand(frame) < 0.45 ? 2 : 3;
    const spacing = CROSSY_LOOP_SPAN / count;
    const baseOffset = nextFrameRand(frame) * spacing;
    const preset = VEHICLE_PALETTE[Math.floor(nextFrameRand(frame) * VEHICLE_PALETTE.length)];

    const vehicles: CrossyVehicle[] = [];
    for (let i = 0; i < count; i++) {
      const x = wrapCrossyEntityX(baseOffset + i * spacing - 100, CROSSY_LOOP_SPAN, frame.width);
      vehicles.push({
        id: frame.nextEntityId++,
        x,
        width: preset.width,
        style: preset.style,
        color: preset.color,
      });
    }

    // Occasional high-reward Heart Star right on the asphalt road!
    if (nextFrameRand(frame) < 0.25) {
      const starCol = 2 + Math.floor(nextFrameRand(frame) * 7);
      frame.stars.push({
        id: frame.nextEntityId++,
        row,
        col: starCol,
        x: colToCrossyX(starCol),
        collected: false,
        phase: nextFrameRand(frame) * Math.PI * 2,
      });
    }

    return {
      row,
      kind: 'road',
      speed,
      loopSpan: CROSSY_LOOP_SPAN,
      treeCols: [],
      vehicles,
      logs: [],
    };
  }

  // 'river' lane: 3 generous wooden logs covering >= 54% of lane width, alternating direction!
  const dir: -1 | 1 = frame.lastRiverDir === 1 ? -1 : 1;
  frame.lastRiverDir = dir;
  const speedMag = 48 + diff * 30 + nextFrameRand(frame) * 14; // 48..92 px/s
  const speed = dir * speedMag;
  const count = 3;
  const spacing = CROSSY_LOOP_SPAN / count; // 240px
  const logWidth = Math.round(146 - diff * 16); // 146px early -> 130px high row (max gap <= 110px!)
  const baseOffset = nextFrameRand(frame) * spacing;

  const logs: CrossyLog[] = [];
  for (let i = 0; i < count; i++) {
    const x = wrapCrossyEntityX(baseOffset + i * spacing - 100, CROSSY_LOOP_SPAN, frame.width);
    logs.push({
      id: frame.nextEntityId++,
      x,
      width: logWidth,
    });
  }

  return {
    row,
    kind: 'river',
    speed,
    loopSpan: CROSSY_LOOP_SPAN,
    treeCols: [],
    vehicles: [],
    logs,
  };
}

function ensureForwardLanes(frame: CrossyFrame): void {
  const targetTopRow = Math.ceil(frame.cameraRow) + 16;
  while (frame.highestRowGenerated < targetTopRow) {
    const nextRow = frame.highestRowGenerated + 1;
    frame.lanes.push(generateLaneAtRow(frame, nextRow));
    frame.highestRowGenerated = nextRow;
  }

  const pruneBelow = Math.floor(frame.cameraRow) - 4;
  if (frame.lanes.length > 26) {
    frame.lanes = frame.lanes.filter((l) => l.row >= pruneBelow);
  }
  if (frame.stars.length > 0) {
    frame.stars = frame.stars.filter((s) => !s.collected && s.row >= pruneBelow);
  }
}

/**
 * Creates a fresh deterministic 60fps Crossy Road arena.
 */
export function createCrossyFrame(
  durationSec = CROSSY_DURATION_SEC,
  seed = 992026
): CrossyFrame {
  const safeDuration = clamp(Math.round(durationSec), 20, 120);
  const startX = colToCrossyX(5); // center column (col 5 of 0..10)

  const frame: CrossyFrame = {
    width: CROSSY_ARENA_W,
    height: CROSSY_ARENA_H,
    cols: CROSSY_COLS,
    durationSec: safeDuration,
    timeLeftSec: safeDuration,
    elapsedSec: 0,
    rngSeed: (seed >>> 0) || 992026,
    nextEntityId: 1,
    highestRowGenerated: -2,
    laneClusterKind: 'grass',
    laneClusterRemaining: 0,
    lastRiverDir: 1,
    cameraRow: 0,
    playerX: startX,
    playerRow: 0,
    facing: 'up',
    hopping: false,
    hopProgress: 1,
    hopStartX: startX,
    hopStartRow: 0,
    hopTargetX: startX,
    hopTargetRow: 0,
    queuedDir: null,
    squashSec: 0,
    idleSec: 0,
    lanes: [],
    stars: [],
    maxForwardRow: 0,
    starsCollected: 0,
    hopsCount: 0,
    score: 0,
    finished: false,
    endReason: null,
    events: [],
  };

  ensureForwardLanes(frame);
  return frame;
}

function startHopInPlace(frame: CrossyFrame, dir: CrossyDirection): boolean {
  if (frame.finished) return false;

  const curRow = Math.round(frame.playerRow);
  const curLane = getCrossyLane(frame, curRow);
  const targetRow = curRow + (dir === 'up' ? 1 : dir === 'down' ? -1 : 0);

  if (targetRow < 0 || targetRow < Math.floor(frame.cameraRow) - 1) {
    frame.facing = dir;
    return false;
  }

  const targetLane = getCrossyLane(frame, targetRow);
  if (!targetLane) {
    frame.facing = dir;
    return false;
  }

  let targetX = frame.playerX;

  if (dir === 'left' || dir === 'right') {
    const delta = dir === 'right' ? 1 : -1;
    if (curLane?.kind === 'river') {
      const candidateX = frame.playerX + delta * CROSSY_TILE_W;
      if (candidateX < 18 || candidateX > frame.width - 18) {
        frame.facing = dir;
        return false;
      }
      targetX = candidateX;
    } else {
      const nextCol = xToCrossyCol(frame.playerX) + delta;
      if (nextCol < 0 || nextCol >= frame.cols) {
        frame.facing = dir;
        return false;
      }
      if (targetLane.kind === 'grass' && targetLane.treeCols.includes(nextCol)) {
        frame.facing = dir;
        return false;
      }
      targetX = colToCrossyX(nextCol);
    }
  } else {
    // Moving 'up' or 'down'
    if (targetLane.kind === 'river') {
      targetX = clamp(frame.playerX, CROSSY_TILE_W * 0.5, frame.width - CROSSY_TILE_W * 0.5);
    } else {
      let col = xToCrossyCol(frame.playerX);
      if (targetLane.kind === 'grass' && targetLane.treeCols.includes(col)) {
        // Forgiving river-exit sidestep if adjacent open tile is close
        if (curLane?.kind === 'river') {
          const leftOpen = col > 0 && !targetLane.treeCols.includes(col - 1);
          const rightOpen = col < frame.cols - 1 && !targetLane.treeCols.includes(col + 1);
          const distLeft = leftOpen ? Math.abs(frame.playerX - colToCrossyX(col - 1)) : Infinity;
          const distRight = rightOpen ? Math.abs(frame.playerX - colToCrossyX(col + 1)) : Infinity;
          if (distLeft <= distRight && distLeft <= CROSSY_TILE_W * 0.92) {
            col = col - 1;
          } else if (distRight < distLeft && distRight <= CROSSY_TILE_W * 0.92) {
            col = col + 1;
          } else {
            frame.facing = dir;
            return false;
          }
        } else {
          frame.facing = dir;
          return false;
        }
      }
      targetX = colToCrossyX(col);
    }
  }

  frame.facing = dir;
  frame.hopping = true;
  frame.hopProgress = 0;
  frame.hopStartX = frame.playerX;
  frame.hopStartRow = frame.playerRow;
  frame.hopTargetX = targetX;
  frame.hopTargetRow = targetRow;
  frame.idleSec = 0;
  frame.hopsCount += 1;
  frame.events.push({ kind: 'hop', x: targetX, row: targetRow });
  return true;
}

/**
 * Initiates a crisp 0.13s discrete hop (or buffers 1 queued hop while mid-air!).
 */
export function hopCrossyPlayer(
  prevFrame: CrossyFrame,
  dir: CrossyDirection
): CrossyFrame {
  if (prevFrame.finished) return prevFrame;
  const next = cloneCrossyFrame(prevFrame);
  next.events = [];

  if (next.hopping) {
    if (next.hopProgress >= 0.3) {
      next.queuedDir = dir;
    }
    return next;
  }

  startHopInPlace(next, dir);
  return next;
}

function checkRoadCollision(frame: CrossyFrame, lane: CrossyLane): boolean {
  const playerHalfW = 13;
  for (const veh of lane.vehicles) {
    if (Math.abs(frame.playerX - veh.x) < veh.width * 0.5 - 4 + playerHalfW) {
      frame.finished = true;
      frame.endReason = 'crash';
      frame.events.push({ kind: 'crash', x: frame.playerX, row: lane.row });
      return true;
    }
  }
  return false;
}

function findSupportingLog(x: number, lane: CrossyLane): CrossyLog | null {
  for (const lg of lane.logs) {
    if (Math.abs(x - lg.x) <= lg.width * 0.5 + 11) {
      return lg;
    }
  }
  return null;
}

/**
 * Steps 60fps Crossy Road traffic, drifting logs, hop arc, and hazard checks forward.
 */
export function stepCrossyFrame(
  prevFrame: CrossyFrame,
  dtSec = 1 / 60
): CrossyFrame {
  if (prevFrame.finished) {
    return { ...cloneCrossyFrame(prevFrame), events: [] };
  }

  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;
  const next = cloneCrossyFrame(prevFrame);
  next.events = [];

  next.elapsedSec += dt;
  next.timeLeftSec = Math.max(0, next.timeLeftSec - dt);
  next.squashSec = Math.max(0, next.squashSec - dt);

  const subSteps = 2;
  const subDt = dt / subSteps;

  for (let s = 0; s < subSteps && !next.finished; s++) {
    // 1. Move traffic vehicles & drifting wooden logs smoothly
    for (const lane of next.lanes) {
      if (lane.speed === 0) continue;
      if (lane.kind === 'road') {
        for (const veh of lane.vehicles) {
          veh.x = wrapCrossyEntityX(veh.x + lane.speed * subDt, lane.loopSpan, next.width);
        }
      } else if (lane.kind === 'river') {
        for (const lg of lane.logs) {
          lg.x = wrapCrossyEntityX(lg.x + lane.speed * subDt, lane.loopSpan, next.width);
        }
      }
    }

    // 2. Advance discrete bouncy hop arc OR standing/riding hazard checks
    if (next.hopping) {
      next.hopProgress = Math.min(1, next.hopProgress + subDt / CROSSY_HOP_DURATION_SEC);
      next.playerX = next.hopStartX + (next.hopTargetX - next.hopStartX) * next.hopProgress;
      next.playerRow = next.hopStartRow + (next.hopTargetRow - next.hopStartRow) * next.hopProgress;

      if (next.hopProgress >= 1) {
        next.hopping = false;
        next.playerX = next.hopTargetX;
        next.playerRow = next.hopTargetRow;
        next.squashSec = 0.14;

        const landedLane = getCrossyLane(next, next.hopTargetRow);
        if (landedLane?.kind === 'road') {
          checkRoadCollision(next, landedLane);
        } else if (landedLane?.kind === 'river') {
          const log = findSupportingLog(next.playerX, landedLane);
          if (!log) {
            next.finished = true;
            next.endReason = 'water';
            next.events.push({ kind: 'splash', x: next.playerX, row: landedLane.row });
          } else {
            // Soft magnetic clamp onto log edge so toe landings feel crisp
            const safeMax = Math.max(6, log.width * 0.5 - 8);
            const offset = next.playerX - log.x;
            if (Math.abs(offset) > safeMax) {
              next.playerX = log.x + Math.sign(offset) * safeMax;
            }
          }
        }

        if (!next.finished) {
          if (next.hopTargetRow > next.maxForwardRow) {
            next.maxForwardRow = next.hopTargetRow;
            next.events.push({
              kind: 'advance',
              x: next.playerX,
              row: next.hopTargetRow,
              points: CROSSY_POINTS_PER_ROW,
            });
          }

          // Execute buffered hop immediately on landing
          if (next.queuedDir !== null) {
            const q = next.queuedDir;
            next.queuedDir = null;
            startHopInPlace(next, q);
          }
        }
      }
    } else {
      next.idleSec += subDt;
      const curRow = Math.round(next.playerRow);
      const curLane = getCrossyLane(next, curRow);
      if (curLane?.kind === 'road') {
        checkRoadCollision(next, curLane);
      } else if (curLane?.kind === 'river') {
        const log = findSupportingLog(next.playerX, curLane);
        if (!log) {
          next.finished = true;
          next.endReason = 'water';
          next.events.push({ kind: 'splash', x: next.playerX, row: curLane.row });
        } else {
          next.playerX += curLane.speed * subDt;
          if (next.playerX < 8 || next.playerX > next.width - 8) {
            next.finished = true;
            next.endReason = 'offscreen';
            next.events.push({
              kind: 'splash',
              x: clamp(next.playerX, 12, next.width - 12),
              row: curLane.row,
            });
          }
        }
      }
    }

    // 3. Collect floating golden Heart Stars (+20đ)
    if (!next.finished) {
      for (const star of next.stars) {
        if (star.collected) continue;
        if (
          Math.abs(next.playerRow - star.row) <= 0.45 &&
          Math.abs(next.playerX - star.x) <= 28
        ) {
          star.collected = true;
          next.starsCollected += 1;
          next.events.push({
            kind: 'star',
            x: star.x,
            row: star.row,
            points: CROSSY_STAR_BONUS,
          });
        }
      }
    }
  }

  // Smooth camera forward scroll
  const desiredCam = Math.max(next.cameraRow, next.playerRow - 2.3);
  next.cameraRow += (desiredCam - next.cameraRow) * Math.min(1, dt * 8.5);

  // Keep procedural lanes generated ahead of camera
  ensureForwardLanes(next);

  // Update total score: `maxForwardRow × 10 + stars × 20`
  next.score = next.maxForwardRow * CROSSY_POINTS_PER_ROW + next.starsCollected * CROSSY_STAR_BONUS;

  if (!next.finished && next.timeLeftSec <= 0) {
    next.finished = true;
    next.endReason = 'timeout';
  }

  return next;
}

// ============================================================================
// Match State Machine (Score Sync, Finish Crossing, Winner Crown, Rematch)
// ============================================================================

function addCrossyLog(
  state: CrossyRoadState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `crossy_${rng.now()}_${crossyLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneCrossyState(state: CrossyRoadState): CrossyRoadState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getCrossyRoadPlayer(
  state: CrossyRoadState,
  playerId: string
): CrossyRoadPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function applyCrossyStats(
  target: CrossyRoadPlayer,
  scoresMap: Record<string, number>,
  patch: {
    score?: number;
    maxRow?: number;
    starsCollected?: number;
    endReason?: CrossyEndReason;
  }
): void {
  if (typeof patch.score === 'number' && Number.isFinite(patch.score)) {
    target.score = Math.max(0, Math.floor(patch.score));
    scoresMap[target.id] = target.score;
  }
  if (typeof patch.maxRow === 'number' && Number.isFinite(patch.maxRow)) {
    target.maxRow = Math.max(target.maxRow, Math.floor(patch.maxRow));
  }
  if (typeof patch.starsCollected === 'number' && Number.isFinite(patch.starsCollected)) {
    target.starsCollected = Math.max(0, Math.floor(patch.starsCollected));
  }
  if (
    patch.endReason === 'timeout' ||
    patch.endReason === 'crash' ||
    patch.endReason === 'water' ||
    patch.endReason === 'offscreen'
  ) {
    target.endReason = patch.endReason;
  }
}

export function createInitialCrossyRoadState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<CrossyRoadSettings>,
  rng: RngProvider = defaultRng
): CrossyRoadState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Vượt Đường Đôi 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: CrossyRoadPlayer[] = playerInputs.slice(0, 4).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    maxRow: 0,
    starsCollected: 0,
    finished: false,
    endReason: null,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const seed = Math.max(1, Math.floor(rng.nextFloat() * 2147483640));
  const statusText = `Đua vượt đường ${settings.durationSec} giây! Né xe 🚗, nhảy khúc gỗ qua sông 🌊 & gom Sao ⭐ +20đ!`;

  const state: CrossyRoadState = {
    phase: 'playing',
    settings,
    durationSec: settings.durationSec,
    seed,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '🐥 VƯỢT ĐƯỜNG ĐÔI — TIẾN LÊN PHÍA TRƯỚC!',
    logs: [],
    updatedAt: rng.now(),
  };

  addCrossyLog(state, '🐥', statusText, rng);
  return state;
}

export function applyCrossyRoadAction(
  prevState: CrossyRoadState,
  action: CrossyRoadAction,
  rng: RngProvider = defaultRng
): CrossyRoadActionResult {
  const actor = getCrossyRoadPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_SCORE': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneCrossyState(prevState);
      const nextActor = getCrossyRoadPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      applyCrossyStats(nextActor, next.scores, action);
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_CROSSING': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneCrossyState(prevState);
      const nextActor = getCrossyRoadPlayer(next, actor.id)!;

      applyCrossyStats(nextActor, next.scores, action);
      nextActor.finished = true;
      if (!nextActor.endReason) nextActor.endReason = 'timeout';
      next.updatedAt = rng.now();

      addCrossyLog(
        next,
        '🐥',
        `${nextActor.name} vượt ${nextActor.maxRow} làn đường · ${nextActor.score} điểm (⭐${nextActor.starsCollected})!`,
        rng,
        nextActor.id
      );

      if (next.players.every((p) => p.finished)) {
        const sorted = [...next.players].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.maxRow !== a.maxRow) return b.maxRow - a.maxRow;
          return b.starsCollected - a.starsCollected;
        });
        const champ = sorted[0];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.lastBanner = `🏆 ${champ.name} VUA VƯỢT ĐƯỜNG (${champ.score} điểm · ${champ.maxRow} làn)!`;
        next.statusText = `${champ.name} chiến thắng với ${champ.score} điểm (vượt ${champ.maxRow} làn đường)!`;
        addCrossyLog(next, '🏆', next.statusText, rng, champ.id);
      } else {
        next.statusText = `${nextActor.name} chốt ${nextActor.score}đ (${nextActor.maxRow} làn) — đang chờ đối thủ...`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneCrossyState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      next.seed = Math.max(1, Math.floor(rng.nextFloat() * 2147483640));
      for (const p of next.players) {
        p.score = 0;
        p.maxRow = 0;
        p.starsCollected = 0;
        p.finished = false;
        p.endReason = null;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 CHẶNG VƯỢT ĐƯỜNG #${next.roundNumber} BẮT ĐẦU!`;
      next.statusText = `${actor.name} mở chặng Vượt Đường Đôi #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addCrossyLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
