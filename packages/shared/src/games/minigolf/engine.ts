import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import { GOLF_COURSES, GOLF_TOTAL_PAR, getGolfHoleSpec, getMovingGateRect } from './courses.js';
import {
  DEFAULT_MINI_GOLF_SETTINGS,
  GOLF_ARENA_H,
  GOLF_ARENA_W,
  GOLF_BALL_RADIUS,
  GOLF_CUP_RADIUS,
  GOLF_MARGIN,
  GOLF_MAX_SHOT_SPEED,
  GOLF_MAX_STROKES_PER_HOLE,
  GOLF_MIN_SHOT_SPEED,
  GOLF_STOP_SPEED,
  GOLF_TOTAL_HOLES,
  type GolfCalloutTone,
  type GolfHoleFrame,
  type MiniGolfAction,
  type MiniGolfActionResult,
  type MiniGolfPlayer,
  type MiniGolfSettings,
  type MiniGolfState,
} from './types.js';

let golfLogCounter = 1;

const WALL_RESTITUTION = 0.82;
const TURF_EXP_DRAG = 1.55;
const TURF_LINEAR_DRAG = 26;
const SAND_EXP_DRAG = 5.4;
const SAND_LINEAR_DRAG = 115;
const PLAYER_COLORS = ['#FB7185', '#38BDF8', '#34D399', '#FACC15'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<MiniGolfSettings>): MiniGolfSettings {
  const totalHoles = clamp(
    typeof partial?.totalHoles === 'number' && Number.isFinite(partial.totalHoles)
      ? Math.round(partial.totalHoles)
      : DEFAULT_MINI_GOLF_SETTINGS.totalHoles,
    1,
    GOLF_TOTAL_HOLES
  );
  const maxStrokesPerHole = clamp(
    typeof partial?.maxStrokesPerHole === 'number' && Number.isFinite(partial.maxStrokesPerHole)
      ? Math.round(partial.maxStrokesPerHole)
      : DEFAULT_MINI_GOLF_SETTINGS.maxStrokesPerHole,
    4,
    12
  );
  return { totalHoles, maxStrokesPerHole };
}

export function getGolfHoleResultMeta(
  strokes: number,
  par: number
): { label: string; tone: GolfCalloutTone } {
  if (strokes === 1) return { label: '🦅 HOLE-IN-ONE!', tone: 'gold' };
  const diff = strokes - par;
  if (diff <= -2) return { label: '🦅 EAGLE!', tone: 'gold' };
  if (diff === -1) return { label: '🐦 BIRDIE!', tone: 'emerald' };
  if (diff === 0) return { label: '⛳ PAR!', tone: 'sky' };
  if (diff === 1) return { label: '😅 BOGEY (+1)', tone: 'rose' };
  return { label: `💦 +${diff} GẬY`, tone: 'rose' };
}

export function cloneGolfHoleFrame(frame: GolfHoleFrame): GolfHoleFrame {
  return {
    ...frame,
    trail: frame.trail.map((pt) => ({ ...pt })),
    events: frame.events.map((ev) => ({ ...ev })),
  };
}

export function createGolfHoleFrame(
  holeIndex = 0,
  maxStrokes = GOLF_MAX_STROKES_PER_HOLE
): GolfHoleFrame {
  const hole = getGolfHoleSpec(holeIndex);
  return {
    holeIndex: hole.index,
    width: GOLF_ARENA_W,
    height: GOLF_ARENA_H,
    ballX: hole.tee.x,
    ballY: hole.tee.y,
    ballVx: 0,
    ballVy: 0,
    moving: false,
    strokes: 0,
    maxStrokes: clamp(Math.round(maxStrokes), 4, 12),
    sunk: false,
    finished: false,
    elapsedSec: 0,
    lastShotSpeed: 0,
    trail: [],
    events: [],
    resultLabel: null,
    resultTone: null,
  };
}

/**
 * Launches the stationary golf ball with velocity (vx, vy) clamped to safe arcade bounds.
 */
export function shootGolfBall(
  prevFrame: GolfHoleFrame,
  vx: number,
  vy: number
): GolfHoleFrame {
  if (prevFrame.finished || prevFrame.moving) {
    return { ...cloneGolfHoleFrame(prevFrame), events: [] };
  }

  const rawSpeed = Math.hypot(vx, vy);
  if (!Number.isFinite(rawSpeed) || rawSpeed < 1) {
    return { ...cloneGolfHoleFrame(prevFrame), events: [] };
  }

  const clampedSpeed = clamp(rawSpeed, GOLF_MIN_SHOT_SPEED, GOLF_MAX_SHOT_SPEED);
  const scale = clampedSpeed / rawSpeed;

  const next = cloneGolfHoleFrame(prevFrame);
  next.ballVx = vx * scale;
  next.ballVy = vy * scale;
  next.moving = true;
  next.strokes += 1;
  next.lastShotSpeed = clampedSpeed;
  next.trail = [{ x: next.ballX, y: next.ballY }];
  next.events = [{ kind: 'putt', x: next.ballX, y: next.ballY }];
  return next;
}

function resolveCircleVsRect(
  frame: GolfHoleFrame,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  gateVx = 0,
  gateVy = 0
): boolean {
  const closestX = clamp(frame.ballX, rx, rx + rw);
  const closestY = clamp(frame.ballY, ry, ry + rh);
  let dx = frame.ballX - closestX;
  let dy = frame.ballY - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= GOLF_BALL_RADIUS * GOLF_BALL_RADIUS) {
    return false;
  }

  let nx = 0;
  let ny = 0;
  let pen = 0;

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
    pen = GOLF_BALL_RADIUS - dist + 0.12;
  } else {
    // Ball center penetrated inside rect: push out along shallowest edge
    const penLeft = frame.ballX - rx;
    const penRight = rx + rw - frame.ballX;
    const penTop = frame.ballY - ry;
    const penBottom = ry + rh - frame.ballY;
    const minPen = Math.min(penLeft, penRight, penTop, penBottom);
    if (minPen === penLeft) {
      nx = -1;
      pen = penLeft + GOLF_BALL_RADIUS + 0.12;
    } else if (minPen === penRight) {
      nx = 1;
      pen = penRight + GOLF_BALL_RADIUS + 0.12;
    } else if (minPen === penTop) {
      ny = -1;
      pen = penTop + GOLF_BALL_RADIUS + 0.12;
    } else {
      ny = 1;
      pen = penBottom + GOLF_BALL_RADIUS + 0.12;
    }
  }

  frame.ballX += nx * pen;
  frame.ballY += ny * pen;

  const relVx = frame.ballVx - gateVx;
  const relVy = frame.ballVy - gateVy;
  const relDot = relVx * nx + relVy * ny;
  if (relDot < 0) {
    frame.ballVx -= (1 + WALL_RESTITUTION) * relDot * nx;
    frame.ballVy -= (1 + WALL_RESTITUTION) * relDot * ny;
    return true;
  }
  return false;
}

/**
 * Steps sub-stepped 60fps Mini-Golf 2D physics forward by `dtSec` seconds.
 */
export function stepGolfHoleFrame(
  prevFrame: GolfHoleFrame,
  dtSec = 1 / 60
): GolfHoleFrame {
  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;
  const next = cloneGolfHoleFrame(prevFrame);
  next.events = [];
  next.elapsedSec += dt;

  if (next.finished || !next.moving) {
    return next;
  }

  const hole = getGolfHoleSpec(next.holeIndex);
  const subSteps = 4;
  const subDt = dt / subSteps;
  const minX = GOLF_MARGIN + GOLF_BALL_RADIUS;
  const maxX = next.width - GOLF_MARGIN - GOLF_BALL_RADIUS;
  const minY = GOLF_MARGIN + GOLF_BALL_RADIUS;
  const maxY = next.height - GOLF_MARGIN - GOLF_BALL_RADIUS;

  let bouncedThisStep = false;
  let boostedThisStep = false;
  let sandedThisStep = false;

  for (let s = 0; s < subSteps; s++) {
    const subElapsed = prevFrame.elapsedSec + subDt * (s + 1);
    next.ballX += next.ballVx * subDt;
    next.ballY += next.ballVy * subDt;

    // 1. Outer wooden rail reflections
    if (next.ballX < minX) {
      next.ballX = minX;
      if (next.ballVx < 0) {
        next.ballVx = -next.ballVx * WALL_RESTITUTION;
        bouncedThisStep = true;
      }
    } else if (next.ballX > maxX) {
      next.ballX = maxX;
      if (next.ballVx > 0) {
        next.ballVx = -next.ballVx * WALL_RESTITUTION;
        bouncedThisStep = true;
      }
    }

    if (next.ballY < minY) {
      next.ballY = minY;
      if (next.ballVy < 0) {
        next.ballVy = -next.ballVy * WALL_RESTITUTION;
        bouncedThisStep = true;
      }
    } else if (next.ballY > maxY) {
      next.ballY = maxY;
      if (next.ballVy > 0) {
        next.ballVy = -next.ballVy * WALL_RESTITUTION;
        bouncedThisStep = true;
      }
    }

    // 2. Static obstacle reflections
    for (const obs of hole.obstacles) {
      if (resolveCircleVsRect(next, obs.x, obs.y, obs.w, obs.h)) {
        bouncedThisStep = true;
      }
    }

    // 3. Moving windmill / sentinel gate reflections
    for (const gate of hole.movingGates) {
      const rect = getMovingGateRect(gate, subElapsed);
      if (resolveCircleVsRect(next, rect.x, rect.y, rect.w, rect.h, rect.vx, rect.vy)) {
        bouncedThisStep = true;
      }
    }

    // 4. Boost pads
    for (const pad of hole.boostPads) {
      if (
        next.ballX >= pad.x &&
        next.ballX <= pad.x + pad.w &&
        next.ballY >= pad.y &&
        next.ballY <= pad.y + pad.h
      ) {
        next.ballVx += pad.vx * subDt * 3.1;
        next.ballVy += pad.vy * subDt * 3.1;
        const spd = Math.hypot(next.ballVx, next.ballVy);
        const cap = GOLF_MAX_SHOT_SPEED * 1.12;
        if (spd > cap) {
          next.ballVx = (next.ballVx / spd) * cap;
          next.ballVy = (next.ballVy / spd) * cap;
        }
        boostedThisStep = true;
      }
    }

    // 5. Sand trap check + turf/sand friction
    let inSand = false;
    for (const trap of hole.sandTraps) {
      const nx = (next.ballX - trap.x) / trap.rx;
      const ny = (next.ballY - trap.y) / trap.ry;
      if (nx * nx + ny * ny <= 1) {
        inSand = true;
        break;
      }
    }

    const expDrag = inSand ? SAND_EXP_DRAG : TURF_EXP_DRAG;
    const linDrag = inSand ? SAND_LINEAR_DRAG : TURF_LINEAR_DRAG;
    const factor = Math.exp(-expDrag * subDt);
    next.ballVx *= factor;
    next.ballVy *= factor;

    const spdAfterExp = Math.hypot(next.ballVx, next.ballVy);
    if (spdAfterExp > 0.001) {
      const reduced = Math.max(0, spdAfterExp - linDrag * subDt);
      const ratio = reduced / spdAfterExp;
      next.ballVx *= ratio;
      next.ballVy *= ratio;
    }
    if (inSand && spdAfterExp > 48) {
      sandedThisStep = true;
    }

    // 6. Realistic cup capture (gentle rim gravity + crisp sink!)
    const toCupX = hole.cup.x - next.ballX;
    const toCupY = hole.cup.y - next.ballY;
    const cupDist = Math.hypot(toCupX, toCupY);
    const curSpd = Math.hypot(next.ballVx, next.ballVy);

    if (cupDist < GOLF_CUP_RADIUS + 4 && curSpd < 300 && cupDist > 0.5) {
      const pull = (1 - cupDist / (GOLF_CUP_RADIUS + 4)) * 220 * subDt;
      next.ballVx += (toCupX / cupDist) * pull;
      next.ballVy += (toCupY / cupDist) * pull;
    }

    const sankDirect = cupDist <= GOLF_CUP_RADIUS - 1.5 && curSpd <= 440;
    const sankCenter = cupDist <= GOLF_CUP_RADIUS * 0.65 && curSpd <= 560;
    if (sankDirect || sankCenter) {
      next.ballX = hole.cup.x;
      next.ballY = hole.cup.y;
      next.ballVx = 0;
      next.ballVy = 0;
      next.moving = false;
      next.sunk = true;
      next.finished = true;
      const meta = getGolfHoleResultMeta(next.strokes, hole.par);
      next.resultLabel = meta.label;
      next.resultTone = meta.tone;
      next.events.push({
        kind: 'sink',
        x: hole.cup.x,
        y: hole.cup.y,
        label: meta.label,
        tone: meta.tone,
        strokes: next.strokes,
        par: hole.par,
      });
      return next;
    }

    // 7. Stop cleanly when speed drops below stop threshold
    if (curSpd < GOLF_STOP_SPEED) {
      next.ballVx = 0;
      next.ballVy = 0;
      next.moving = false;
      if (next.strokes >= next.maxStrokes) {
        next.finished = true;
        const over = next.maxStrokes - hole.par;
        next.resultLabel = `💦 TỐI ĐA ${next.maxStrokes} GẬY (+${over})`;
        next.resultTone = 'rose';
        next.events.push({
          kind: 'max_strokes',
          x: next.ballX,
          y: next.ballY,
          label: next.resultLabel,
          tone: 'rose',
          strokes: next.strokes,
          par: hole.par,
        });
      }
      break;
    }
  }

  if (bouncedThisStep) {
    next.events.push({ kind: 'bounce', x: next.ballX, y: next.ballY });
  }
  if (boostedThisStep) {
    next.events.push({ kind: 'boost', x: next.ballX, y: next.ballY });
  }
  if (sandedThisStep) {
    next.events.push({ kind: 'sand', x: next.ballX, y: next.ballY });
  }

  // Record dotted motion trail
  const lastTrail = next.trail[next.trail.length - 1];
  if (!lastTrail || Math.hypot(next.ballX - lastTrail.x, next.ballY - lastTrail.y) >= 10) {
    next.trail.push({ x: next.ballX, y: next.ballY });
    if (next.trail.length > 20) next.trail.shift();
  }

  return next;
}

// ============================================================================
// Match State Machine (6-Hole Scorecard, Lowest Strokes Wins, Rematch)
// ============================================================================

function addGolfLog(
  state: MiniGolfState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `golf_${rng.now()}_${golfLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneMiniGolfState(state: MiniGolfState): MiniGolfState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      holeStrokes: [...p.holeStrokes],
    })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getMiniGolfPlayer(
  state: MiniGolfState,
  playerId: string
): MiniGolfPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function recomputePlayerGolfTotals(
  player: MiniGolfPlayer,
  scoresMap: Record<string, number>,
  totalHoles: number
): void {
  let total = 0;
  let relPar = 0;
  let hio = 0;
  let birdies = 0;
  let firstUnplayed = totalHoles;

  for (let i = 0; i < totalHoles; i++) {
    const st = player.holeStrokes[i];
    if (typeof st === 'number' && Number.isFinite(st)) {
      const hole = getGolfHoleSpec(i);
      total += st;
      relPar += st - hole.par;
      if (st === 1) hio += 1;
      if (st <= hole.par - 1) birdies += 1;
    } else if (firstUnplayed === totalHoles) {
      firstUnplayed = i;
    }
  }

  player.totalStrokes = total;
  player.relativeToPar = relPar;
  player.holesInOne = hio;
  player.birdiesOrBetter = birdies;
  player.currentHoleIndex = firstUnplayed;
  player.finished = firstUnplayed >= totalHoles;
  scoresMap[player.id] = total;
}

function maybeFinalizeMiniGolfMatch(state: MiniGolfState, rng: RngProvider): void {
  if (!state.players.every((p) => p.finished)) return;

  const sorted = [...state.players].sort((a, b) => {
    if (a.totalStrokes !== b.totalStrokes) return a.totalStrokes - b.totalStrokes;
    if (b.holesInOne !== a.holesInOne) return b.holesInOne - a.holesInOne;
    if (b.birdiesOrBetter !== a.birdiesOrBetter) return b.birdiesOrBetter - a.birdiesOrBetter;
    const aLast = a.holeStrokes[state.totalHoles - 1] ?? 99;
    const bLast = b.holeStrokes[state.totalHoles - 1] ?? 99;
    return aLast - bLast;
  });

  const champ = sorted[0];
  const parStr =
    champ.relativeToPar === 0
      ? 'Par'
      : champ.relativeToPar < 0
      ? `${champ.relativeToPar}`
      : `+${champ.relativeToPar}`;

  state.phase = 'game_over';
  state.winnerId = champ.id;
  state.lastBanner = `🏆 ${champ.name} VÔ ĐỊCH SÂN GÔN (${champ.totalStrokes} gậy · ${parStr})!`;
  state.statusText = `${champ.name} chiến thắng 6 hố với chỉ ${champ.totalStrokes} gậy (${parStr})!`;
  addGolfLog(state, '🏆', state.statusText, rng, champ.id);
}

export function createInitialMiniGolfState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<MiniGolfSettings>,
  rng: RngProvider = defaultRng
): MiniGolfState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Đánh Gôn Mini 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const totalPar = GOLF_COURSES.slice(0, settings.totalHoles).reduce((s, h) => s + h.par, 0);

  const players: MiniGolfPlayer[] = playerInputs.slice(0, 4).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    holeStrokes: Array.from({ length: settings.totalHoles }, () => null),
    currentHoleIndex: 0,
    totalStrokes: 0,
    relativeToPar: 0,
    holesInOne: 0,
    birdiesOrBetter: 0,
    finished: false,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const statusText = `Chinh phục ${settings.totalHoles} hố gôn (Par ${totalPar}) — tổng ít gậy nhất chiến thắng!`;

  const state: MiniGolfState = {
    phase: 'playing',
    settings,
    totalHoles: settings.totalHoles,
    totalPar,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '⛳ KHAI GẬY 6 HỐ GÔN MINI!',
    logs: [],
    updatedAt: rng.now(),
  };

  addGolfLog(state, '⛳', statusText, rng);
  return state;
}

export function applyMiniGolfAction(
  prevState: MiniGolfState,
  action: MiniGolfAction,
  rng: RngProvider = defaultRng
): MiniGolfActionResult {
  const actor = getMiniGolfPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Tay gôn không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_HOLE': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const holeIdx = Math.floor(action.holeIndex);
      if (holeIdx < 0 || holeIdx >= prevState.totalHoles) {
        return { state: prevState, ok: false, error: 'Số thứ tự hố không hợp lệ.' };
      }

      const next = cloneMiniGolfState(prevState);
      const nextActor = getMiniGolfPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      const strokes = clamp(
        Math.round(action.strokes),
        1,
        next.settings.maxStrokesPerHole
      );
      nextActor.holeStrokes[holeIdx] = strokes;
      recomputePlayerGolfTotals(nextActor, next.scores, next.totalHoles);

      const hole = getGolfHoleSpec(holeIdx);
      const meta = getGolfHoleResultMeta(strokes, hole.par);
      next.lastBanner = `${nextActor.name}: Hố ${holeIdx + 1} — ${meta.label}`;
      next.statusText = nextActor.finished
        ? `${nextActor.name} hoàn thành cả ${next.totalHoles} hố với ${nextActor.totalStrokes} gậy!`
        : `${nextActor.name} chốt Hố ${holeIdx + 1} (${strokes} gậy · ${meta.label})!`;
      addGolfLog(
        next,
        strokes === 1 ? '🦅' : strokes < hole.par ? '🐦' : '⛳',
        `${nextActor.name} hoàn tất Hố ${holeIdx + 1} (${hole.name}): ${strokes} gậy — ${meta.label}`,
        rng,
        nextActor.id
      );

      maybeFinalizeMiniGolfMatch(next, rng);
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_COURSE': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneMiniGolfState(prevState);
      const nextActor = getMiniGolfPlayer(next, actor.id)!;

      for (let i = 0; i < next.totalHoles; i++) {
        const provided = action.holeStrokes?.[i];
        if (typeof provided === 'number' && Number.isFinite(provided)) {
          nextActor.holeStrokes[i] = clamp(
            Math.round(provided),
            1,
            next.settings.maxStrokesPerHole
          );
        } else if (nextActor.holeStrokes[i] === null) {
          const hole = getGolfHoleSpec(i);
          nextActor.holeStrokes[i] = clamp(hole.par + 1, 1, next.settings.maxStrokesPerHole);
        }
      }

      recomputePlayerGolfTotals(nextActor, next.scores, next.totalHoles);
      nextActor.finished = true;
      next.updatedAt = rng.now();

      addGolfLog(
        next,
        '⛳',
        `${nextActor.name} hoàn thành đủ ${next.totalHoles} hố với tổng ${nextActor.totalStrokes} gậy!`,
        rng,
        nextActor.id
      );

      maybeFinalizeMiniGolfMatch(next, rng);
      if (next.phase === 'playing') {
        next.statusText = `${nextActor.name} chốt ${nextActor.totalStrokes} gậy — đang chờ đối thủ hoàn tất...`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneMiniGolfState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      for (const p of next.players) {
        p.holeStrokes = Array.from({ length: next.totalHoles }, () => null);
        p.currentHoleIndex = 0;
        p.totalStrokes = 0;
        p.relativeToPar = 0;
        p.holesInOne = 0;
        p.birdiesOrBetter = 0;
        p.finished = false;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 VÒNG ĐẤU GÔN #${next.roundNumber} BẮT ĐẦU!`;
      next.statusText = `${actor.name} mở giải Đánh Gôn Mini #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addGolfLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
