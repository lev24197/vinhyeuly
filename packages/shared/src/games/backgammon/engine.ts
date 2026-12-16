import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  BACKGAMMON_CHECKERS_PER_SIDE,
  BACKGAMMON_POINTS,
  DEFAULT_BACKGAMMON_SETTINGS,
  type BackgammonAction,
  type BackgammonActionResult,
  type BackgammonFrom,
  type BackgammonMove,
  type BackgammonPlayer,
  type BackgammonSettings,
  type BackgammonSide,
  type BackgammonState,
} from './types.js';

function rollDieValue(rng: RngProvider): number {
  const v = Math.floor(rng.nextFloat() * 6) + 1;
  return Math.max(1, Math.min(6, v));
}

/**
 * Initial symmetric 10-checker-per-side Backgammon setup:
 * - Side 0 (Rose, +): 2@23, 3@12, 3@7, 2@5 (moves 23 -> 0, home 0..5)
 * - Side 1 (Cyan, -): 2@0, 3@11, 3@16, 2@18 (moves 0 -> 23, home 18..23)
 */
export function createInitialBackgammonPoints(): number[] {
  const pts = Array<number>(BACKGAMMON_POINTS).fill(0);
  pts[23] = 2;
  pts[12] = 3;
  pts[7] = 3;
  pts[5] = 2;

  pts[0] = -2;
  pts[11] = -3;
  pts[16] = -3;
  pts[18] = -2;
  return pts;
}

export function getPointOwnerCount(
  points: readonly number[],
  index: number,
  side: BackgammonSide,
): number {
  const raw = points[index] ?? 0;
  return side === 0 ? Math.max(0, raw) : Math.max(0, -raw);
}

export function getOpponentCountAt(
  points: readonly number[],
  index: number,
  side: BackgammonSide,
): number {
  const opp: BackgammonSide = side === 0 ? 1 : 0;
  return getPointOwnerCount(points, index, opp);
}

export function countSideCheckersTotal(
  points: readonly number[],
  bar: readonly [number, number],
  borneOff: readonly [number, number],
  side: BackgammonSide,
): number {
  let onBoard = 0;
  for (let i = 0; i < BACKGAMMON_POINTS; i += 1) {
    onBoard += getPointOwnerCount(points, i, side);
  }
  return onBoard + bar[side] + borneOff[side];
}

/** Total remaining pip distance to bear off all checkers for `side`. */
export function computeBackgammonPipCount(
  points: readonly number[],
  bar: readonly [number, number],
  side: BackgammonSide,
): number {
  let pips = bar[side] * 25;
  for (let i = 0; i < BACKGAMMON_POINTS; i += 1) {
    const count = getPointOwnerCount(points, i, side);
    if (count > 0) {
      const dist = side === 0 ? i + 1 : 24 - i;
      pips += count * dist;
    }
  }
  return pips;
}

/** True when all remaining checkers of `side` are inside its home quadrant (and 0 on bar). */
export function canSideBearOff(
  points: readonly number[],
  bar: readonly [number, number],
  side: BackgammonSide,
): boolean {
  if (bar[side] > 0) return false;
  if (side === 0) {
    for (let i = 6; i < BACKGAMMON_POINTS; i += 1) {
      if (points[i] > 0) return false;
    }
    return true;
  }
  for (let i = 0; i < 18; i += 1) {
    if (points[i] < 0) return false;
  }
  return true;
}

/** Distance (1..6) of the furthest occupied point inside `side`'s home quadrant. */
function getFurthestHomeDistance(points: readonly number[], side: BackgammonSide): number {
  if (side === 0) {
    for (let i = 5; i >= 0; i -= 1) {
      if (points[i] > 0) return i + 1;
    }
    return 0;
  }
  for (let i = 18; i <= 23; i += 1) {
    if (points[i] < 0) return 24 - i;
  }
  return 0;
}

/**
 * Generates all legal Backgammon moves for `side` given `remainingDice`:
 * 1. Mandatory Bar re-entry when `bar[side] > 0`.
 * 2. Blocks any destination occupied by >= 2 opponent checkers.
 * 3. Allows hitting lone opponent blot (`1` checker).
 * 4. Allows bearing off (exact roll OR furthest-point overshoot) when all checkers are home.
 */
export function getLegalBackgammonMoves(
  points: readonly number[],
  bar: readonly [number, number],
  side: BackgammonSide,
  remainingDice: readonly number[],
): BackgammonMove[] {
  if (remainingDice.length === 0) return [];
  const uniqueDice = Array.from(new Set(remainingDice));
  const moves: BackgammonMove[] = [];

  // Mandatory Bar re-entry priority!
  if (bar[side] > 0) {
    for (const dieValue of uniqueDice) {
      const to = side === 0 ? 24 - dieValue : dieValue - 1;
      const oppCount = getOpponentCountAt(points, to, side);
      if (oppCount <= 1) {
        moves.push({
          from: 'bar',
          to,
          dieValue,
          isHit: oppCount === 1,
          isBearOff: false,
        });
      }
    }
    return moves;
  }

  const allowBearOff = canSideBearOff(points, bar, side);
  const furthestDist = allowBearOff ? getFurthestHomeDistance(points, side) : 0;

  for (let from = 0; from < BACKGAMMON_POINTS; from += 1) {
    if (getPointOwnerCount(points, from, side) === 0) continue;

    for (const dieValue of uniqueDice) {
      const target = side === 0 ? from - dieValue : from + dieValue;

      if (target >= 0 && target < BACKGAMMON_POINTS) {
        const oppCount = getOpponentCountAt(points, target, side);
        if (oppCount <= 1) {
          moves.push({
            from,
            to: target,
            dieValue,
            isHit: oppCount === 1,
            isBearOff: false,
          });
        }
      } else if (allowBearOff) {
        const distFromExit = side === 0 ? from + 1 : 24 - from;
        const exact = distFromExit === dieValue;
        const validOvershoot = dieValue > distFromExit && distFromExit === furthestDist;
        if (exact || validOvershoot) {
          moves.push({
            from,
            to: 'off',
            dieValue,
            isHit: false,
            isBearOff: true,
          });
        }
      }
    }
  }

  return moves;
}

export function getBackgammonPlayer(
  state: BackgammonState,
  playerId: string,
): BackgammonPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getBackgammonCurrentPlayer(state: BackgammonState): BackgammonPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

function makeScoresRecord(players: readonly BackgammonPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.borneOff * 10 + p.wins * 100;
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
    id: `bg-${now}-${logs.length}`,
    timestamp: now,
    emoji,
    message,
    playerId,
  };
  return [entry, ...logs].slice(0, 45);
}

export function createInitialBackgammonState(
  playersInput: CreatePlayerInput[],
  settingsInput?: Partial<BackgammonSettings>,
  rng: RngProvider = defaultRng,
): BackgammonState {
  const settings: BackgammonSettings = {
    ...DEFAULT_BACKGAMMON_SETTINGS,
    ...settingsInput,
  };
  const colors = ['#fb7185', '#38bdf8'];

  const players: BackgammonPlayer[] = playersInput.slice(0, 2).map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? colors[idx % 2],
    isBot: Boolean(p.isBot),
    side: (idx % 2) as BackgammonSide,
    borneOff: 0,
    hitsScored: 0,
    wins: 0,
  }));

  const first = players[0];

  return {
    phase: 'playing',
    settings,
    checkersPerSide: BACKGAMMON_CHECKERS_PER_SIDE,
    points: createInitialBackgammonPoints(),
    bar: [0, 0],
    borneOff: [0, 0],
    players,
    currentPlayerIndex: 0,
    turnStage: 'rolling',
    rolledDice: null,
    remainingDice: [],
    turnCount: 0,
    moveCount: 0,
    lastMove: null,
    scores: makeScoresRecord(players),
    lastBanner: null,
    winnerId: null,
    statusText: first
      ? `Lượt ${first.name} (Hồng) — Tung xúc xắc bắt đầu Backgammon!`
      : 'Bắt đầu Cờ Backgammon!',
    logs: appendLog([], '🏛️', 'Khai chiến Cờ Backgammon (10 quân mỗi bên)!', rng),
    updatedAt: rng.now(),
  };
}

export function applyBackgammonAction(
  state: BackgammonState,
  action: BackgammonAction,
  rng: RngProvider = defaultRng,
): BackgammonActionResult {
  const actor = getBackgammonPlayer(state, action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  if (action.type === 'REMATCH') {
    const resetPlayers = state.players.map((p) => ({
      ...p,
      borneOff: 0,
      hitsScored: 0,
    }));
    const first = resetPlayers[0];
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        points: createInitialBackgammonPoints(),
        bar: [0, 0],
        borneOff: [0, 0],
        players: resetPlayers,
        currentPlayerIndex: 0,
        turnStage: 'rolling',
        rolledDice: null,
        remainingDice: [],
        turnCount: 0,
        moveCount: 0,
        lastMove: null,
        scores: makeScoresRecord(resetPlayers),
        lastBanner: '🏛️ VÁN MỚI!',
        winnerId: null,
        statusText: first ? `Ván mới! Lượt ${first.name} tung xúc xắc!` : 'Ván mới bắt đầu!',
        logs: appendLog(state.logs, '🔥', `${actor.name} bắt đầu ván Backgammon mới!`, rng, actor.id),
        updatedAt: rng.now(),
      },
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Ván Backgammon đã kết thúc.' };
  }

  const active = getBackgammonCurrentPlayer(state);
  if (!active || active.id !== actor.id) {
    return { state, ok: false, error: 'Chưa tới lượt của bạn.' };
  }

  if (action.type === 'ROLL_DICE') {
    if (state.turnStage !== 'rolling') {
      return { state, ok: false, error: 'Bạn đã tung xúc xắc lượt này rồi.' };
    }

    const d1 = rollDieValue(rng);
    const d2 = rollDieValue(rng);
    const isDouble = d1 === d2;
    const remaining = isDouble ? [d1, d1, d1, d1] : [d1, d2];
    const legal = getLegalBackgammonMoves(state.points, state.bar, active.side, remaining);

    if (legal.length === 0) {
      // Auto-pass turn cleanly when blocked with 0 legal moves!
      const nextIdx =
        state.players.length > 1 ? (state.currentPlayerIndex + 1) % state.players.length : 0;
      const nextPlayer = state.players[nextIdx] ?? active;
      return {
        ok: true,
        state: {
          ...state,
          currentPlayerIndex: nextIdx,
          turnStage: 'rolling',
          rolledDice: [d1, d2],
          remainingDice: [],
          turnCount: state.turnCount + 1,
          lastBanner: '🔒 BỊ CHẶN — ĐỔI LƯỢT!',
          statusText: `${actor.name} tung [${d1}, ${d2}] nhưng không có nước đi! Lượt ${nextPlayer.name}!`,
          logs: appendLog(
            state.logs,
            '🔒',
            `${actor.name} tung [${d1}, ${d2}] bị chặn — chuyển lượt cho ${nextPlayer.name}.`,
            rng,
            actor.id,
          ),
          updatedAt: rng.now(),
        },
      };
    }

    return {
      ok: true,
      state: {
        ...state,
        turnStage: 'moving',
        rolledDice: [d1, d2],
        remainingDice: remaining,
        lastBanner: isDouble ? `⚡ ĐÔI ${d1}-${d1}! (4 NƯỚC ĐI!)` : null,
        statusText: isDouble
          ? `${actor.name} tung Đôi ${d1}-${d1} (4 nước)! Chọn quân để đi!`
          : `${actor.name} tung [${d1}, ${d2}] — Chọn quân để đi!`,
        logs: isDouble
          ? appendLog(state.logs, '⚡', `${actor.name} tung ĐÔI ${d1}-${d1} (4 nước đi)!`, rng, actor.id)
          : state.logs,
        updatedAt: rng.now(),
      },
    };
  }

  // MOVE_CHECKER
  if (state.turnStage !== 'moving') {
    return { state, ok: false, error: 'Hãy tung xúc xắc trước khi đi quân.' };
  }

  const legalMoves = getLegalBackgammonMoves(
    state.points,
    state.bar,
    active.side,
    state.remainingDice,
  );
  const matched = legalMoves.find(
    (m) => m.from === action.from && m.dieValue === action.dieValue,
  );
  if (!matched) {
    return { state, ok: false, error: 'Nước đi không hợp lệ theo luật Backgammon.' };
  }

  const nextPoints = [...state.points];
  const nextBar: [number, number] = [state.bar[0], state.bar[1]];
  const nextBorneOff: [number, number] = [state.borneOff[0], state.borneOff[1]];
  const side = active.side;
  const oppSide: BackgammonSide = side === 0 ? 1 : 0;
  const sign = side === 0 ? 1 : -1;

  // Remove checker from origin
  if (matched.from === 'bar') {
    nextBar[side] -= 1;
  } else {
    nextPoints[matched.from] -= sign;
  }

  // Place checker at destination (handling Hit or Bear Off!)
  if (matched.to === 'off') {
    nextBorneOff[side] += 1;
  } else {
    if (matched.isHit) {
      nextPoints[matched.to] = sign; // replaces opponent blot
      nextBar[oppSide] += 1;
    } else {
      nextPoints[matched.to] += sign;
    }
  }

  // Consume exactly one copy of `dieValue`
  const nextRemaining = [...state.remainingDice];
  const diePos = nextRemaining.indexOf(matched.dieValue);
  if (diePos !== -1) nextRemaining.splice(diePos, 1);

  const won = nextBorneOff[side] >= state.checkersPerSide;

  const nextPlayers: BackgammonPlayer[] = state.players.map((p) => ({
    ...p,
    borneOff: nextBorneOff[p.side],
    hitsScored: p.id === actor.id && matched.isHit ? p.hitsScored + 1 : p.hitsScored,
    wins: won && p.id === actor.id ? p.wins + 1 : p.wins,
  }));

  const lastMove = { ...matched, playerId: actor.id, side };
  const nextMoveCount = state.moveCount + 1;

  if (won) {
    return {
      ok: true,
      state: {
        ...state,
        phase: 'game_over',
        points: nextPoints,
        bar: nextBar,
        borneOff: nextBorneOff,
        players: nextPlayers,
        turnStage: 'rolling',
        remainingDice: [],
        turnCount: state.turnCount + 1,
        moveCount: nextMoveCount,
        lastMove,
        scores: makeScoresRecord(nextPlayers),
        lastBanner: `👑 ${actor.name.toUpperCase()} VỀ ĐÍCH 10/10!`,
        winnerId: actor.id,
        statusText: `👑 ${actor.name} đưa đủ 10 quân về đích và Vô Địch Backgammon!`,
        logs: appendLog(
          state.logs,
          '👑',
          `${actor.name} về đích trọn 10/10 quân — Vô địch Backgammon!`,
          rng,
          actor.id,
        ),
        updatedAt: rng.now(),
      },
    };
  }

  // Check if active player still has dice AND legal moves remaining
  const moreLegal =
    nextRemaining.length > 0
      ? getLegalBackgammonMoves(nextPoints, nextBar, side, nextRemaining)
      : [];

  let banner: string | null = null;
  if (matched.isHit) {
    banner = '💥 ĐÁ QUÂN LÊN THANH!';
  } else if (matched.isBearOff) {
    banner = `🏁 VỀ ĐÍCH! (${nextBorneOff[side]}/${state.checkersPerSide})`;
  }

  if (moreLegal.length > 0) {
    return {
      ok: true,
      state: {
        ...state,
        points: nextPoints,
        bar: nextBar,
        borneOff: nextBorneOff,
        players: nextPlayers,
        remainingDice: nextRemaining,
        moveCount: nextMoveCount,
        lastMove,
        scores: makeScoresRecord(nextPlayers),
        lastBanner: banner,
        statusText: `${actor.name} còn xúc xắc [${nextRemaining.join(', ')}] — tiếp tục đi!`,
        logs: matched.isHit
          ? appendLog(state.logs, '💥', `${actor.name} đá quân đối thủ lên Thanh Bar!`, rng, actor.id)
          : state.logs,
        updatedAt: rng.now(),
      },
    };
  }

  // Turn finished (all dice used or remaining dice blocked) -> pass turn cleanly!
  const nextIdx =
    state.players.length > 1 ? (state.currentPlayerIndex + 1) % state.players.length : 0;
  const nextPlayer = nextPlayers[nextIdx] ?? active;
  const blockedEarly = nextRemaining.length > 0;

  return {
    ok: true,
    state: {
      ...state,
      points: nextPoints,
      bar: nextBar,
      borneOff: nextBorneOff,
      players: nextPlayers,
      currentPlayerIndex: nextIdx,
      turnStage: 'rolling',
      remainingDice: [],
      turnCount: state.turnCount + 1,
      moveCount: nextMoveCount,
      lastMove,
      scores: makeScoresRecord(nextPlayers),
      lastBanner: banner ?? (blockedEarly ? '🔒 HẾT NƯỚC — ĐỔI LƯỢT!' : null),
      statusText: `Lượt ${nextPlayer.name} (${nextPlayer.side === 0 ? 'Hồng' : 'Xanh'}) — Tung xúc xắc!`,
      logs: matched.isHit
        ? appendLog(state.logs, '💥', `${actor.name} đá quân đối thủ lên Thanh Bar!`, rng, actor.id)
        : state.logs,
      updatedAt: rng.now(),
    },
  };
}
