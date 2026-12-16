import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DARTS_RINGS,
  DARTS_SECTOR_ORDER,
  DEFAULT_DARTS_SETTINGS,
  type DartCheckoutTarget,
  type DartScoreResult,
  type DartThrowRecord,
  type DartsAction,
  type DartsActionResult,
  type DartsPlayer,
  type DartsSettings,
  type DartsState,
} from './types.js';

let dartsLogCounter = 1;
let dartsThrowCounter = 1;

const SECTOR_ANGLE = (Math.PI * 2) / 20;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function addDartsLog(
  state: DartsState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `darts_log_${rng.now()}_${dartsLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 60);
}

function cloneDartsState(state: DartsState): DartsState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    turnThrows: state.turnThrows.map((t) => ({ ...t })),
    lastThrow: state.lastThrow ? { ...state.lastThrow } : null,
    logs: [...state.logs],
  };
}

export function getDartsPlayer(state: DartsState, playerId: string): DartsPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getDartsCurrentPlayer(state: DartsState): DartsPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

/**
 * Pure official dartboard hit evaluator.
 * Coordinates `(x, y)` are normalized with `(0, 0)` at Bullseye, `+x` right, `+y` down,
 * and outer double ring radius = `1.0`.
 */
export function scoreDartCoordinates(x: number, y: number): DartScoreResult {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return { sector: 0, multiplier: 0, points: 0, label: 'MISS', isBullseye: false };
  }

  const dist = Math.hypot(x, y);
  if (dist > DARTS_RINGS.doubleOuter) {
    return { sector: 0, multiplier: 0, points: 0, label: 'MISS', isBullseye: false };
  }

  if (dist <= DARTS_RINGS.innerBull) {
    return { sector: 25, multiplier: 2, points: 50, label: 'BULL 50', isBullseye: true };
  }

  if (dist <= DARTS_RINGS.outerBull) {
    return { sector: 25, multiplier: 1, points: 25, label: 'BULL 25', isBullseye: true };
  }

  // Convert Canvas2D angle (+x right, +y down) into clockwise angle from 12 o'clock (0..2π)
  const clockAngle = (Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
  const sectorIdx =
    Math.floor(((clockAngle + SECTOR_ANGLE / 2) % (Math.PI * 2)) / SECTOR_ANGLE) % 20;
  const sector = DARTS_SECTOR_ORDER[sectorIdx];

  if (dist >= DARTS_RINGS.tripleInner && dist <= DARTS_RINGS.tripleOuter) {
    return {
      sector,
      multiplier: 3,
      points: sector * 3,
      label: `T${sector}`,
      isBullseye: false,
    };
  }

  if (dist >= DARTS_RINGS.doubleInner && dist <= DARTS_RINGS.doubleOuter) {
    return {
      sector,
      multiplier: 2,
      points: sector * 2,
      label: `D${sector}`,
      isBullseye: false,
    };
  }

  return {
    sector,
    multiplier: 1,
    points: sector,
    label: `S${sector}`,
    isBullseye: false,
  };
}

/**
 * Computes canonical center `(x, y)` coordinates for any valid dartboard target.
 * Use `sector: 25, multiplier: 2` for Inner Bull (50) and `sector: 25, multiplier: 1` for Outer Bull (25).
 */
export function getDartTargetCoordinates(
  sector: number,
  multiplier: 1 | 2 | 3
): { x: number; y: number } {
  if (sector === 25 || sector === 50) {
    if (multiplier >= 2 || sector === 50) {
      return { x: 0, y: 0 };
    }
    return { x: 0, y: -((DARTS_RINGS.innerBull + DARTS_RINGS.outerBull) / 2) };
  }

  const idx = DARTS_SECTOR_ORDER.indexOf(sector as (typeof DARTS_SECTOR_ORDER)[number]);
  const safeIdx = idx >= 0 ? idx : 0;
  const angle = safeIdx * SECTOR_ANGLE - Math.PI / 2;

  const radius =
    multiplier === 3
      ? (DARTS_RINGS.tripleInner + DARTS_RINGS.tripleOuter) / 2
      : multiplier === 2
        ? (DARTS_RINGS.doubleInner + DARTS_RINGS.doubleOuter) / 2
        : (DARTS_RINGS.tripleOuter + DARTS_RINGS.doubleInner) / 2;

  return {
    x: Number((Math.cos(angle) * radius).toFixed(4)),
    y: Number((Math.sin(angle) * radius).toFixed(4)),
  };
}

function makeTarget(sector: number, multiplier: 1 | 2 | 3): DartCheckoutTarget {
  const coords = getDartTargetCoordinates(sector, multiplier);
  if (sector === 25) {
    const isInner = multiplier >= 2;
    return {
      label: isInner ? 'BULL 50' : 'BULL 25',
      sector: 25,
      multiplier: isInner ? 2 : 1,
      points: isInner ? 50 : 25,
      x: coords.x,
      y: coords.y,
    };
  }
  const prefix = multiplier === 3 ? 'T' : multiplier === 2 ? 'D' : 'S';
  return {
    label: `${prefix}${sector}`,
    sector,
    multiplier,
    points: sector * multiplier,
    x: coords.x,
    y: coords.y,
  };
}

// Single-dart checkout table ordered by practical human friendliness (wide singles > bulls > doubles > triples)
const ALL_SCORING_TARGETS: DartCheckoutTarget[] = (() => {
  const list: DartCheckoutTarget[] = [];
  for (let s = 20; s >= 1; s--) list.push(makeTarget(s, 1));
  list.push(makeTarget(25, 1)); // Outer Bull 25
  list.push(makeTarget(25, 2)); // Inner Bull 50
  for (let s = 20; s >= 1; s--) list.push(makeTarget(s, 2));
  for (let s = 20; s >= 1; s--) list.push(makeTarget(s, 3));
  return list;
})();

const TARGET_BY_POINTS: Map<number, DartCheckoutTarget> = (() => {
  const map = new Map<number, DartCheckoutTarget>();
  for (const t of ALL_SCORING_TARGETS) {
    if (!map.has(t.points)) {
      map.set(t.points, t);
    }
  }
  return map;
})();

const POWER_SETUP_TARGETS: DartCheckoutTarget[] = [
  makeTarget(20, 3), // T20 (60)
  makeTarget(19, 3), // T19 (57)
  makeTarget(18, 3), // T18 (54)
  makeTarget(17, 3), // T17 (51)
  makeTarget(25, 2), // BULL 50
  makeTarget(16, 3), // T16 (48)
  makeTarget(15, 3), // T15 (45)
  makeTarget(14, 3), // T14 (42)
  makeTarget(20, 2), // D20 (40)
  makeTarget(19, 2), // D19 (38)
  makeTarget(18, 2), // D18 (36)
  makeTarget(16, 2), // D16 (32)
  makeTarget(25, 1), // BULL 25
  makeTarget(20, 1), // S20 (20)
  makeTarget(19, 1), // S19 (19)
  makeTarget(18, 1), // S18 (18)
  makeTarget(15, 1), // S15 (15)
  makeTarget(10, 1), // S10 (10)
];

/**
 * Returns the recommended 1..3 dart target sequence for a remaining score (straight-out 301/501).
 * For scores > 180 or unfinishable in `dartsLeft`, recommends safe high-scoring setup targets (`T20` etc.).
 */
export function getCheckoutTargets(score: number, dartsLeft = 3): DartCheckoutTarget[] {
  const remaining = Math.floor(score);
  const maxDarts = clamp(Math.floor(dartsLeft), 1, 3);
  if (remaining <= 0) return [];

  // 1-dart direct finish
  const oneDart = TARGET_BY_POINTS.get(remaining);
  if (oneDart) return [oneDart];

  // 2-dart exact finish
  if (maxDarts >= 2 && remaining <= 120) {
    for (const first of POWER_SETUP_TARGETS) {
      const rem = remaining - first.points;
      if (rem <= 0) continue;
      const second = TARGET_BY_POINTS.get(rem);
      if (second) return [first, second];
    }
  }

  // 3-dart exact finish (up to 180: e.g. 170 -> T20 -> T20 -> BULL 50)
  if (maxDarts >= 3 && remaining <= 180) {
    for (const first of POWER_SETUP_TARGETS) {
      const rem1 = remaining - first.points;
      if (rem1 <= 0 || rem1 > 120) continue;
      for (const second of POWER_SETUP_TARGETS) {
        const rem2 = rem1 - second.points;
        if (rem2 <= 0) continue;
        const third = TARGET_BY_POINTS.get(rem2);
        if (third) return [first, second, third];
      }
    }
  }

  // Setup mode: suggest safe high-value darts without busting
  const plan: DartCheckoutTarget[] = [];
  let left = remaining;
  for (let i = 0; i < maxDarts && left > 0; i++) {
    const exact = TARGET_BY_POINTS.get(left);
    if (exact) {
      plan.push(exact);
      break;
    }
    const safeSetup =
      POWER_SETUP_TARGETS.find((t) => left - t.points >= 20) ??
      POWER_SETUP_TARGETS.find((t) => left - t.points > 0) ??
      makeTarget(20, 1);
    plan.push(safeSetup);
    left -= safeSetup.points;
  }
  return plan;
}

/**
 * Formats an easy-to-read Vietnamese-friendly checkout suggestion (e.g. `'T20 → T20 → BULL 50'`).
 */
export function getCheckoutSuggestion(score: number, dartsLeft = 3): string | null {
  const targets = getCheckoutTargets(score, dartsLeft);
  if (targets.length === 0) return null;
  return targets.map((t) => t.label).join(' → ');
}

export function createInitialDartsState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<DartsSettings>,
  rng: RngProvider = defaultRng
): DartsState {
  if (playerInputs.length < 2 || playerInputs.length > 4) {
    throw new Error('Phi Tiêu hỗ trợ từ 2 đến 4 người chơi.');
  }

  const rawStart = partialSettings?.startScore ?? DEFAULT_DARTS_SETTINGS.startScore;
  const startScore = rawStart === 501 ? 501 : rawStart >= 101 && rawStart <= 1001 ? Math.floor(rawStart) : 301;
  const dartsPerTurn = clamp(
    Math.floor(partialSettings?.dartsPerTurn ?? DEFAULT_DARTS_SETTINGS.dartsPerTurn),
    1,
    6
  );

  const settings: DartsSettings = { startScore, dartsPerTurn };

  const players: DartsPlayer[] = playerInputs.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    score: startScore,
    dartsThrown: 0,
    highTurn: 0,
    bullseyes: 0,
    wins: 0,
    lastTurnPoints: 0,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const first = players[0];
  const state: DartsState = {
    phase: 'playing',
    settings,
    players,
    scores,
    currentPlayerIndex: 0,
    turnNumber: 1,
    dartsLeftInTurn: dartsPerTurn,
    turnStartScore: startScore,
    turnPointsScored: 0,
    turnThrows: [],
    lastThrow: null,
    lastBanner: null,
    winnerId: null,
    statusText: `🎯 Lượt ${first.name} (${startScore}đ · còn ${dartsPerTurn} phi tiêu)`,
    logs: [],
    updatedAt: rng.now(),
  };

  addDartsLog(
    state,
    '🎯',
    `Bắt đầu trận Phi Tiêu ${startScore}! Ai về đúng 0 điểm trước sẽ thắng.`,
    rng
  );

  return state;
}

function buildHitBanner(hit: DartScoreResult): string | null {
  if (hit.points === 50) return '🎯 BULLSEYE! +50';
  if (hit.points === 25) return '🎯 OUTER BULL! +25';
  if (hit.multiplier === 3 && hit.sector === 20) return '🔥 TRIPLE 20! +60';
  if (hit.multiplier === 3) return `🔥 TRIPLE ${hit.sector}! +${hit.points}`;
  if (hit.multiplier === 2) return `✨ DOUBLE ${hit.sector}! +${hit.points}`;
  if (hit.points === 0) return '💨 TRƯỢT BẢNG!';
  return null;
}

export function applyDartsAction(
  prevState: DartsState,
  action: DartsAction,
  rng: RngProvider = defaultRng
): DartsActionResult {
  if (action.type === 'REMATCH') {
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }

    const nextStart =
      action.startScore === 501
        ? 501
        : action.startScore === 301
          ? 301
          : prevState.settings.startScore;

    const state = cloneDartsState(prevState);
    state.settings.startScore = nextStart;
    state.phase = 'playing';
    state.winnerId = null;
    state.currentPlayerIndex = 0;
    state.turnNumber = 1;
    state.dartsLeftInTurn = state.settings.dartsPerTurn;
    state.turnStartScore = nextStart;
    state.turnPointsScored = 0;
    state.turnThrows = [];
    state.lastThrow = null;
    state.lastBanner = null;
    state.updatedAt = rng.now();

    for (const p of state.players) {
      p.score = nextStart;
      p.dartsThrown = 0;
      p.highTurn = 0;
      p.bullseyes = 0;
      p.lastTurnPoints = 0;
    }

    const starter = state.players[0];
    state.statusText = `🎯 Ván mới ${nextStart}! Lượt ${starter.name} (${state.settings.dartsPerTurn} phi tiêu)`;
    addDartsLog(state, '🔄', `${requester.name} mở ván Phi Tiêu ${nextStart} mới!`, rng, requester.id);
    return { state, ok: true };
  }

  if (prevState.phase !== 'playing') {
    return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc — hãy bấm Chơi lại!' };
  }

  const actor = prevState.players[prevState.currentPlayerIndex];
  if (!actor || actor.id !== action.playerId) {
    return { state: prevState, ok: false, error: 'Chưa tới lượt ném của bạn!' };
  }

  if (!Number.isFinite(action.x) || !Number.isFinite(action.y)) {
    return { state: prevState, ok: false, error: 'Tọa độ ném không hợp lệ.' };
  }

  const state = cloneDartsState(prevState);
  const player = state.players[state.currentPlayerIndex];
  const clampedX = clamp(action.x, -1.35, 1.35);
  const clampedY = clamp(action.y, -1.35, 1.35);
  const hit = scoreDartCoordinates(clampedX, clampedY);

  const dartIndex = state.settings.dartsPerTurn - state.dartsLeftInTurn + 1;
  const nextScore = player.score - hit.points;
  const busted = nextScore < 0;

  player.dartsThrown += 1;

  const record: DartThrowRecord = {
    id: `dart_${rng.now()}_${dartsThrowCounter++}`,
    playerId: player.id,
    x: Number(clampedX.toFixed(4)),
    y: Number(clampedY.toFixed(4)),
    sector: hit.sector,
    multiplier: hit.multiplier,
    points: hit.points,
    label: hit.label,
    busted,
    turnNumber: state.turnNumber,
    dartIndex,
  };

  state.lastThrow = record;
  state.updatedAt = rng.now();

  // Case 1: BUST (score dropped below 0) -> restore turnStartScore & pass turn immediately
  if (busted) {
    player.score = state.turnStartScore;
    player.lastTurnPoints = 0;
    state.lastBanner = `💥 BUST! Hoàn lại ${state.turnStartScore}đ`;

    addDartsLog(
      state,
      '💥',
      `${player.name} ném ${hit.label} (+${hit.points}) bị BUST — hoàn điểm về ${state.turnStartScore}!`,
      rng,
      player.id
    );

    const nextIdx = (state.currentPlayerIndex + 1) % state.players.length;
    const nextPlayer = state.players[nextIdx];
    state.currentPlayerIndex = nextIdx;
    state.turnNumber += 1;
    state.dartsLeftInTurn = state.settings.dartsPerTurn;
    state.turnStartScore = nextPlayer.score;
    state.turnPointsScored = 0;
    state.turnThrows = [];
    state.statusText = `💥 ${player.name} bị BUST! Đến lượt ${nextPlayer.name} (${nextPlayer.score}đ)`;
    return { state, ok: true };
  }

  // Valid scoring dart (nextScore >= 0)
  player.score = nextScore;
  state.turnPointsScored += hit.points;
  if (hit.isBullseye) {
    player.bullseyes += 1;
  }
  state.turnThrows.push(record);

  // Case 2: Exact 0 -> Immediate Checkout Win!
  if (nextScore === 0) {
    player.lastTurnPoints = state.turnPointsScored;
    if (state.turnPointsScored > player.highTurn) {
      player.highTurn = state.turnPointsScored;
    }
    player.wins += 1;
    state.scores[player.id] = player.wins;
    state.phase = 'game_over';
    state.winnerId = player.id;
    state.dartsLeftInTurn = 0;
    state.lastBanner = `👑 CHECKOUT ${hit.label}! ${player.name} THẮNG!`;
    state.statusText = `👑 ${player.name} về đích chuẩn xác với ${hit.label} sau ${player.dartsThrown} phi tiêu!`;

    addDartsLog(
      state,
      '👑',
      `${player.name} ném ${hit.label} (+${hit.points}) về đúng 0 điểm và thắng trận!`,
      rng,
      player.id
    );
    return { state, ok: true };
  }

  // Case 3: Normal progression within turn or finish 3-dart visit
  state.dartsLeftInTurn -= 1;
  state.lastBanner = buildHitBanner(hit);

  addDartsLog(
    state,
    hit.isBullseye ? '🎯' : hit.multiplier === 3 ? '🔥' : '✨',
    `${player.name} ném ${hit.label} (+${hit.points}đ) → còn ${player.score}đ`,
    rng,
    player.id
  );

  if (state.dartsLeftInTurn <= 0) {
    const visitTotal = state.turnPointsScored;
    player.lastTurnPoints = visitTotal;
    if (visitTotal > player.highTurn) {
      player.highTurn = visitTotal;
    }
    if (visitTotal === 180) {
      state.lastBanner = '👑 ONE HUNDRED & EIGHTY! +180!';
    }

    const nextIdx = (state.currentPlayerIndex + 1) % state.players.length;
    const nextPlayer = state.players[nextIdx];
    state.currentPlayerIndex = nextIdx;
    state.turnNumber += 1;
    state.dartsLeftInTurn = state.settings.dartsPerTurn;
    state.turnStartScore = nextPlayer.score;
    state.turnPointsScored = 0;
    state.turnThrows = [];
    state.statusText = `🎯 Lượt ${nextPlayer.name} (${nextPlayer.score}đ · còn ${state.dartsLeftInTurn} phi tiêu)`;
  } else {
    state.statusText = `🎯 ${player.name} vừa ghi ${hit.label} (+${hit.points}) · còn ${player.score}đ (${state.dartsLeftInTurn} tiêu)`;
  }

  return { state, ok: true };
}
