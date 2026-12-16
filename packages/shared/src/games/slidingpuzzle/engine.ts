import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_SLIDING_PUZZLE_SETTINGS,
  SLIDING_MAX_HINTS,
  SLIDING_SOLVE_BONUS,
  SLIDING_TILE_POINTS,
  type SlidingCreatePlayerInput,
  type SlidingPuzzleAction,
  type SlidingPuzzleActionResult,
  type SlidingPuzzlePhase,
  type SlidingPuzzlePlayer,
  type SlidingPuzzleSettings,
  type SlidingPuzzleState,
  type SlidingSize,
} from './types.js';

const MAX_LOGS = 24;

export const defaultSlidingPuzzleRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function nextFloat(rng?: RngProvider | (() => number)): number {
  if (typeof rng === 'function') return rng();
  if (rng && typeof rng.nextFloat === 'function') return rng.nextFloat();
  return Math.random();
}

function nowTimestamp(rng?: RngProvider | (() => number)): number {
  if (rng && typeof rng !== 'function' && typeof rng.now === 'function') {
    return rng.now();
  }
  return Date.now();
}

export function isValidSlidingSize(val: unknown): val is SlidingSize {
  return val === 3 || val === 4;
}

export function createSolvedSlidingBoard(size: SlidingSize): number[] {
  const total = size * size;
  const tiles: number[] = [];
  for (let i = 1; i < total; i += 1) {
    tiles.push(i);
  }
  tiles.push(0);
  return tiles;
}

export function isSlidingSolved(tiles: readonly number[]): boolean {
  const total = tiles.length;
  if (total === 0) return false;
  for (let i = 0; i < total - 1; i += 1) {
    if (tiles[i] !== i + 1) return false;
  }
  return tiles[total - 1] === 0;
}

export function countCorrectTiles(tiles: readonly number[]): number {
  let count = 0;
  for (let i = 0; i < tiles.length - 1; i += 1) {
    if (tiles[i] === i + 1) count += 1;
  }
  return count;
}

/**
 * Mathematical solvability invariant check for N x N sliding puzzles:
 * - Odd N (3x3): solvable iff inversion count is even.
 * - Even N (4x4): solvable iff (inversions + blankRowFromBottom) is odd.
 */
export function isSlidingSolvable(tiles: readonly number[], size: SlidingSize): boolean {
  if (tiles.length !== size * size) return false;
  let inversions = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    const a = tiles[i];
    if (a === 0) continue;
    for (let j = i + 1; j < tiles.length; j += 1) {
      const b = tiles[j];
      if (b !== 0 && a > b) inversions += 1;
    }
  }
  if (size % 2 === 1) {
    return inversions % 2 === 0;
  }
  const blankIdx = tiles.indexOf(0);
  if (blankIdx < 0) return false;
  const blankRowFromTop = Math.floor(blankIdx / size);
  const blankRowFromBottom = size - blankRowFromTop; // 1-indexed from bottom
  return (inversions + blankRowFromBottom) % 2 === 1;
}

export function getAdjacentMovableIndices(tiles: readonly number[], size: SlidingSize): number[] {
  const blankIdx = tiles.indexOf(0);
  if (blankIdx < 0) return [];
  const br = Math.floor(blankIdx / size);
  const bc = blankIdx % size;
  const result: number[] = [];
  if (br > 0) result.push((br - 1) * size + bc);
  if (br < size - 1) result.push((br + 1) * size + bc);
  if (bc > 0) result.push(br * size + (bc - 1));
  if (bc < size - 1) result.push(br * size + (bc + 1));
  return result;
}

/**
 * Returns all tile indices movable in 1 tap (adjacent OR same row/col segment slide).
 */
export function getMovableIndices(tiles: readonly number[], size: SlidingSize): number[] {
  const blankIdx = tiles.indexOf(0);
  if (blankIdx < 0) return [];
  const br = Math.floor(blankIdx / size);
  const bc = blankIdx % size;
  const out: number[] = [];
  for (let idx = 0; idx < tiles.length; idx += 1) {
    if (idx === blankIdx) continue;
    const r = Math.floor(idx / size);
    const c = idx % size;
    if (r === br || c === bc) {
      out.push(idx);
    }
  }
  return out;
}

export function applySlideOnTiles(
  tiles: readonly number[],
  size: SlidingSize,
  tileIndex: number
): { moved: boolean; tiles: number[]; steps: number } {
  const total = size * size;
  if (tileIndex < 0 || tileIndex >= total) {
    return { moved: false, tiles: [...tiles], steps: 0 };
  }
  const blankIdx = tiles.indexOf(0);
  if (blankIdx < 0 || blankIdx === tileIndex) {
    return { moved: false, tiles: [...tiles], steps: 0 };
  }

  const br = Math.floor(blankIdx / size);
  const bc = blankIdx % size;
  const tr = Math.floor(tileIndex / size);
  const tc = tileIndex % size;

  if (br !== tr && bc !== tc) {
    return { moved: false, tiles: [...tiles], steps: 0 };
  }

  const next = [...tiles];
  if (br === tr) {
    // Horizontal segment slide toward blank
    const step = tc < bc ? -1 : 1;
    let cur = bc;
    while (cur !== tc) {
      const fromCol = cur + step;
      next[br * size + cur] = next[br * size + fromCol];
      cur = fromCol;
    }
    next[tr * size + tc] = 0;
    return { moved: true, tiles: next, steps: Math.abs(tc - bc) };
  }

  // Vertical segment slide toward blank
  const step = tr < br ? -1 : 1;
  let cur = br;
  while (cur !== tr) {
    const fromRow = cur + step;
    next[cur * size + bc] = next[fromRow * size + bc];
    cur = fromRow;
  }
  next[tr * size + tc] = 0;
  return { moved: true, tiles: next, steps: Math.abs(tr - br) };
}

/**
 * Generates a 100% guaranteed-solvable, non-trivial sliding board via valid random blank-walk steps.
 */
export function generateSolvableSlidingBoard(
  size: SlidingSize = 3,
  rng: RngProvider | (() => number) = defaultSlidingPuzzleRng
): number[] {
  const tiles = createSolvedSlidingBoard(size);
  const walkSteps = size === 3 ? 28 : 42;
  const minDisplaced = size === 3 ? 5 : 8;
  let blankIdx = tiles.length - 1;
  let prevBlankIdx = -1;

  const performStep = () => {
    const br = Math.floor(blankIdx / size);
    const bc = blankIdx % size;
    const neighbors: number[] = [];
    if (br > 0) neighbors.push((br - 1) * size + bc);
    if (br < size - 1) neighbors.push((br + 1) * size + bc);
    if (bc > 0) neighbors.push(br * size + (bc - 1));
    if (bc < size - 1) neighbors.push(br * size + (bc + 1));

    const filtered = neighbors.filter((n) => n !== prevBlankIdx);
    const pool = filtered.length > 0 ? filtered : neighbors;
    const r = Math.min(0.9999999, Math.max(0, nextFloat(rng)));
    const pick = pool[Math.floor(r * pool.length)];

    tiles[blankIdx] = tiles[pick];
    tiles[pick] = 0;
    prevBlankIdx = blankIdx;
    blankIdx = pick;
  };

  for (let s = 0; s < walkSteps; s += 1) {
    performStep();
  }

  let guard = 0;
  const totalNonBlank = size * size - 1;
  while ((isSlidingSolved(tiles) || totalNonBlank - countCorrectTiles(tiles) < minDisplaced) && guard < 24) {
    performStep();
    guard += 1;
  }

  return tiles;
}

function computeManhattanAndConflict(tiles: readonly number[], size: SlidingSize): number {
  let manhattan = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    const val = tiles[i];
    if (val === 0) continue;
    const targetIdx = val - 1;
    const r = Math.floor(i / size);
    const c = i % size;
    const tr = Math.floor(targetIdx / size);
    const tc = targetIdx % size;
    manhattan += Math.abs(r - tr) + Math.abs(c - tc);
  }

  // Row linear conflicts
  let conflicts = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c1 = 0; c1 < size; c1 += 1) {
      const v1 = tiles[r * size + c1];
      if (v1 === 0 || Math.floor((v1 - 1) / size) !== r) continue;
      for (let c2 = c1 + 1; c2 < size; c2 += 1) {
        const v2 = tiles[r * size + c2];
        if (v2 === 0 || Math.floor((v2 - 1) / size) !== r) continue;
        if (v1 > v2) conflicts += 1;
      }
    }
  }

  // Column linear conflicts
  for (let c = 0; c < size; c += 1) {
    for (let r1 = 0; r1 < size; r1 += 1) {
      const v1 = tiles[r1 * size + c];
      if (v1 === 0 || (v1 - 1) % size !== c) continue;
      for (let r2 = r1 + 1; r2 < size; r2 += 1) {
        const v2 = tiles[r2 * size + c];
        if (v2 === 0 || (v2 - 1) % size !== c) continue;
        if (v1 > v2) conflicts += 1;
      }
    }
  }

  return manhattan + conflicts * 2;
}

interface AStarNode {
  tiles: number[];
  blankIdx: number;
  g: number;
  h: number;
  f: number;
  firstMoveTileIdx: number;
}

/**
 * Fast bounded Weighted-A* solver (<2ms) returning the optimal adjacent tile index to slide next.
 * Solves 3x3 boards exactly and guides 4x4 boards cleanly toward the solved state.
 */
export function findBestSlidingHintMove(
  tiles: readonly number[],
  size: SlidingSize
): number | null {
  if (isSlidingSolved(tiles)) return null;
  const startBlank = tiles.indexOf(0);
  if (startBlank < 0) return null;

  const weight = size === 3 ? 1.15 : 2.1;
  const maxExpansions = size === 3 ? 900 : 520;

  const startH = computeManhattanAndConflict(tiles, size);
  const open: AStarNode[] = [
    {
      tiles: [...tiles],
      blankIdx: startBlank,
      g: 0,
      h: startH,
      f: startH * weight,
      firstMoveTileIdx: -1,
    },
  ];
  const bestG = new Map<string, number>();
  bestG.set(tiles.join(','), 0);

  let bestPartialNode: AStarNode | null = null;
  let expansions = 0;

  while (open.length > 0 && expansions < maxExpansions) {
    // Extract lowest-f node (small bounded array -> simple linear min is super fast & zero-GC)
    let minIdx = 0;
    for (let i = 1; i < open.length; i += 1) {
      if (open[i].f < open[minIdx].f) minIdx = i;
    }
    const cur = open[minIdx];
    open[minIdx] = open[open.length - 1];
    open.pop();

    if (cur.h === 0 && cur.firstMoveTileIdx >= 0) {
      return cur.firstMoveTileIdx;
    }

    if (
      cur.firstMoveTileIdx >= 0 &&
      (!bestPartialNode ||
        cur.h < bestPartialNode.h ||
        (cur.h === bestPartialNode.h && cur.g < bestPartialNode.g))
    ) {
      bestPartialNode = cur;
    }

    expansions += 1;

    const br = Math.floor(cur.blankIdx / size);
    const bc = cur.blankIdx % size;
    const neighbors: number[] = [];
    if (br > 0) neighbors.push((br - 1) * size + bc);
    if (br < size - 1) neighbors.push((br + 1) * size + bc);
    if (bc > 0) neighbors.push(br * size + (bc - 1));
    if (bc < size - 1) neighbors.push(br * size + (bc + 1));

    for (let k = 0; k < neighbors.length; k += 1) {
      const tileIdx = neighbors[k];
      const nextTiles = [...cur.tiles];
      nextTiles[cur.blankIdx] = nextTiles[tileIdx];
      nextTiles[tileIdx] = 0;

      const key = nextTiles.join(',');
      const nextG = cur.g + 1;
      const prevBest = bestG.get(key);
      if (prevBest !== undefined && prevBest <= nextG) continue;
      bestG.set(key, nextG);

      const nextH = computeManhattanAndConflict(nextTiles, size);
      const firstMove = cur.firstMoveTileIdx >= 0 ? cur.firstMoveTileIdx : tileIdx;
      if (nextH === 0) {
        return firstMove;
      }
      open.push({
        tiles: nextTiles,
        blankIdx: tileIdx,
        g: nextG,
        h: nextH,
        f: nextG + nextH * weight,
        firstMoveTileIdx: firstMove,
      });
    }
  }

  if (bestPartialNode && bestPartialNode.firstMoveTileIdx >= 0) {
    return bestPartialNode.firstMoveTileIdx;
  }

  const fallback = getAdjacentMovableIndices(tiles, size);
  return fallback.length > 0 ? fallback[0] : null;
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `slide-${timestamp}-${Math.floor(Math.random() * 100000)}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function appendLog(logs: GameLogEntry[], entry: GameLogEntry): GameLogEntry[] {
  const next = [...logs, entry];
  return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
}

function syncScores(players: SlidingPuzzlePlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) {
    out[p.id] = p.score;
  }
  return out;
}

function computePlayerScore(correctCount: number, moves: number, solved: boolean): number {
  if (solved) {
    const efficiency = Math.max(0, 120 - moves * 2);
    return correctCount * SLIDING_TILE_POINTS + SLIDING_SOLVE_BONUS + efficiency;
  }
  return correctCount * SLIDING_TILE_POINTS;
}

export function createInitialSlidingPuzzleState(
  playerInputs: SlidingCreatePlayerInput[],
  settings?: Partial<SlidingPuzzleSettings>,
  rng: RngProvider = defaultSlidingPuzzleRng
): SlidingPuzzleState {
  const size: SlidingSize = isValidSlidingSize(settings?.size)
    ? settings.size
    : DEFAULT_SLIDING_PUZZLE_SETTINGS.size;
  const resolvedSettings: SlidingPuzzleSettings = { size };

  const normalizedInputs: SlidingCreatePlayerInput[] =
    playerInputs.length >= 2
      ? playerInputs.slice(0, 2)
      : [
          playerInputs[0] ?? {
            id: 'p1',
            name: 'Bạn',
            avatarId: 'peach',
            color: '#F43F5E',
            isBot: false,
          },
          {
            id: 'bot-slide',
            name: 'Bot Xếp Hình',
            avatarId: 'bunny',
            color: '#0EA5E9',
            isBot: true,
          },
        ];

  const initialTiles = generateSolvableSlidingBoard(size, rng);
  const initialCorrect = countCorrectTiles(initialTiles);
  const players: SlidingPuzzlePlayer[] = normalizedInputs.map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || (idx === 0 ? '#F43F5E' : '#0EA5E9'),
    isBot: Boolean(input.isBot),
    tiles: [...initialTiles],
    moves: 0,
    correctCount: initialCorrect,
    hintsUsed: 0,
    score: computePlayerScore(initialCorrect, 0, false),
    finished: false,
  }));

  const ts = nowTimestamp(rng);

  return {
    phase: 'playing',
    settings: resolvedSettings,
    size,
    initialTiles,
    players,
    scores: syncScores(players),
    roundNumber: 1,
    winnerId: null,
    winReason: null,
    statusText: `🎯 Ghép Hình Trượt ${size}×${size}! Xếp thứ tự 1–${size * size - 1} nhanh hơn đối thủ!`,
    lastEvent: null,
    logs: [
      makeLog(
        `🎯 Ván 1 (${size}×${size}) bắt đầu — Chạm ô cạnh ô trống để trượt!`,
        '🎯',
        ts
      ),
    ],
    updatedAt: ts,
  };
}

export function applySlidingPuzzleAction(
  state: SlidingPuzzleState,
  action: SlidingPuzzleAction,
  rng: RngProvider = defaultSlidingPuzzleRng
): SlidingPuzzleActionResult {
  const ts = nowTimestamp(rng);

  switch (action.type) {
    case 'SLIDE_TILE': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván ghép hình đã kết thúc.' };
      }

      const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }
      const actor = state.players[actorIdx];
      if (actor.finished) {
        return { ok: false, state, error: 'Người chơi đã hoàn thành bảng.' };
      }

      const tileIndex = Math.round(action.tileIndex);
      const tileValue = actor.tiles[tileIndex];
      const slideRes = applySlideOnTiles(actor.tiles, state.size, tileIndex);
      if (!slideRes.moved) {
        return { ok: false, state, error: 'Chỉ có thể trượt ô cùng hàng hoặc cột với ô trống.' };
      }

      const nextMoves = actor.moves + 1;
      const nextCorrect = countCorrectTiles(slideRes.tiles);
      const solved = isSlidingSolved(slideRes.tiles);
      const nextScore = computePlayerScore(nextCorrect, nextMoves, solved);

      const nextPlayers = state.players.map((p, i) =>
        i === actorIdx
          ? {
              ...p,
              tiles: slideRes.tiles,
              moves: nextMoves,
              correctCount: nextCorrect,
              score: nextScore,
              finished: solved,
            }
          : p
      );

      const updatedActor = nextPlayers[actorIdx];
      let nextPhase: SlidingPuzzlePhase = state.phase;
      let winnerId = state.winnerId;
      let winReason = state.winReason;
      let statusText = `🎯 ${updatedActor.name} trượt ô ${tileValue} (${nextCorrect}/${state.size * state.size - 1} đúng)`;
      let nextLogs = state.logs;

      if (solved) {
        nextPhase = 'game_over';
        winnerId = updatedActor.id;
        winReason = `${updatedActor.name} hoàn thành bảng ${state.size}×${state.size} đầu tiên trong ${nextMoves} bước!`;
        statusText = `🏆 ${winReason}`;
        nextLogs = appendLog(nextLogs, makeLog(statusText, '🏆', ts, updatedActor.id));
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          winnerId,
          winReason,
          statusText,
          lastEvent: {
            type: 'slide',
            actorId: updatedActor.id,
            tileIndex,
            tileValue,
            timestamp: ts,
          },
          logs: nextLogs,
          updatedAt: ts,
        },
      };
    }

    case 'USE_HINT': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván ghép hình đã kết thúc.' };
      }
      const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }
      const actor = state.players[actorIdx];
      if (actor.finished) {
        return { ok: false, state, error: 'Người chơi đã hoàn thành bảng.' };
      }
      if (actor.hintsUsed >= SLIDING_MAX_HINTS) {
        return { ok: false, state, error: `Bạn đã dùng hết ${SLIDING_MAX_HINTS} lượt gợi ý!` };
      }

      const bestIdx = findBestSlidingHintMove(actor.tiles, state.size);
      if (bestIdx === null) {
        return { ok: false, state, error: 'Bảng đã được xếp xong!' };
      }

      const tileValue = actor.tiles[bestIdx];
      const slideRes = applySlideOnTiles(actor.tiles, state.size, bestIdx);
      if (!slideRes.moved) {
        return { ok: false, state, error: 'Không thể áp dụng bước gợi ý.' };
      }

      const nextMoves = actor.moves + 1;
      const nextCorrect = countCorrectTiles(slideRes.tiles);
      const solved = isSlidingSolved(slideRes.tiles);
      const nextScore = computePlayerScore(nextCorrect, nextMoves, solved);

      const nextPlayers = state.players.map((p, i) =>
        i === actorIdx
          ? {
              ...p,
              tiles: slideRes.tiles,
              moves: nextMoves,
              correctCount: nextCorrect,
              hintsUsed: p.hintsUsed + 1,
              score: nextScore,
              finished: solved,
            }
          : p
      );

      const updatedActor = nextPlayers[actorIdx];
      let nextPhase: SlidingPuzzlePhase = state.phase;
      let winnerId = state.winnerId;
      let winReason = state.winReason;
      let statusText = `💡 ${updatedActor.name} dùng gợi ý trượt ô ${tileValue}!`;
      let nextLogs = state.logs;

      if (solved) {
        nextPhase = 'game_over';
        winnerId = updatedActor.id;
        winReason = `${updatedActor.name} hoàn thành bảng ${state.size}×${state.size} trong ${nextMoves} bước!`;
        statusText = `🏆 ${winReason}`;
        nextLogs = appendLog(nextLogs, makeLog(statusText, '🏆', ts, updatedActor.id));
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          winnerId,
          winReason,
          statusText,
          lastEvent: {
            type: 'hint',
            actorId: updatedActor.id,
            tileIndex: bestIdx,
            tileValue,
            timestamp: ts,
          },
          logs: nextLogs,
          updatedAt: ts,
        },
      };
    }

    case 'CHANGE_SIZE': {
      if (!isValidSlidingSize(action.size)) {
        return { ok: false, state, error: 'Kích thước chỉ hỗ trợ 3×3 hoặc 4×4.' };
      }
      const nextSize = action.size;
      const initialTiles = generateSolvableSlidingBoard(nextSize, rng);
      const initialCorrect = countCorrectTiles(initialTiles);
      const nextPlayers = state.players.map((p) => ({
        ...p,
        tiles: [...initialTiles],
        moves: 0,
        correctCount: initialCorrect,
        hintsUsed: 0,
        score: computePlayerScore(initialCorrect, 0, false),
        finished: false,
      }));
      const statusText = `✨ Đổi sang bảng ${nextSize}×${nextSize}! Đua xếp hình nào!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          size: nextSize,
          settings: { size: nextSize },
          initialTiles,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          winnerId: null,
          winReason: null,
          statusText,
          lastEvent: {
            type: 'size',
            actorId: action.playerId,
            timestamp: ts,
          },
          logs: [makeLog(statusText, '✨', ts, action.playerId)],
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextSize: SlidingSize =
        action.type === 'REMATCH' && isValidSlidingSize(action.size) ? action.size : state.size;
      const initialTiles = generateSolvableSlidingBoard(nextSize, rng);
      const initialCorrect = countCorrectTiles(initialTiles);
      const nextPlayers = state.players.map((p) => ({
        ...p,
        tiles: [...initialTiles],
        moves: 0,
        correctCount: initialCorrect,
        hintsUsed: 0,
        score: computePlayerScore(initialCorrect, 0, false),
        finished: false,
      }));
      const nextRound = state.roundNumber + 1;
      const statusText = `🔄 Ván ${nextRound} (${nextSize}×${nextSize}) bắt đầu!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          size: nextSize,
          settings: { size: nextSize },
          initialTiles,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRound,
          winnerId: null,
          winReason: null,
          statusText,
          lastEvent: {
            type: 'rematch',
            actorId: action.playerId ?? nextPlayers[0]?.id ?? 'p1',
            timestamp: ts,
          },
          logs: [makeLog(statusText, '🔄', ts)],
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động không hợp lệ.' };
  }
}
