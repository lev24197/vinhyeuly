import {
  DEFAULT_PIKACHU_CONNECT_SETTINGS,
  PIKACHU_COLS,
  PIKACHU_KIND_COUNT,
  PIKACHU_MAX_MANUAL_SHUFFLES,
  PIKACHU_ROWS,
  PIKACHU_TILE_DEFS,
  type GameLogEntry,
  type PikachuConnectAction,
  type PikachuConnectActionResult,
  type PikachuConnectPlayer,
  type PikachuConnectSettings,
  type PikachuConnectState,
  type PikachuCreatePlayerInput,
  type PikachuGridPoint,
  type PikachuMatchRecord,
  type PikachuPhase,
  type PikachuSide,
  type RngProvider,
} from './types.js';

const MAX_LOGS = 40;
const PLAYER_COLORS: readonly [string, string] = ['#F472B6', '#38BDF8'];

export type PikachuRng = RngProvider | (() => number);

export const defaultPikachuRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function nextFloat(rng?: PikachuRng): number {
  if (typeof rng === 'function') return rng();
  if (rng && typeof rng.nextFloat === 'function') return rng.nextFloat();
  return Math.random();
}

export function pikachuCoordToIndex(row: number, col: number, cols = PIKACHU_COLS): number {
  return row * cols + col;
}

export function pikachuIndexToCoord(
  index: number,
  cols = PIKACHU_COLS
): { row: number; col: number } {
  return {
    row: Math.floor(index / cols),
    col: index % cols,
  };
}

function isPaddedCellEmpty(
  board: ReadonlyArray<number | null>,
  pr: number,
  pc: number,
  rows: number,
  cols: number
): boolean {
  if (pr <= 0 || pr > rows || pc <= 0 || pc > cols) {
    return true; // Outer border ring is ALWAYS passable!
  }
  return board[(pr - 1) * cols + (pc - 1)] === null;
}

export interface PikachuPathResult {
  path: PikachuGridPoint[]; // Minimal corner vertices (length 2, 3, or 4) in padded coords
  turns: number; // 0, 1, or 2
}

/**
 * Exact Onet / Pikachu max-2-turns (<= 3 straight segments) shortest-path router
 * over the (rows + 2) x (cols + 2) outer-border-padded grid.
 * Returns minimal polyline vertices `[A, ...corners, B]` or `null` if >= 3 turns needed.
 */
export function findPikachuPath(
  board: ReadonlyArray<number | null>,
  indexA: number,
  indexB: number,
  rows = PIKACHU_ROWS,
  cols = PIKACHU_COLS
): PikachuPathResult | null {
  const total = rows * cols;
  if (
    !Number.isInteger(indexA) ||
    !Number.isInteger(indexB) ||
    indexA === indexB ||
    indexA < 0 ||
    indexB < 0 ||
    indexA >= total ||
    indexB >= total
  ) {
    return null;
  }

  const kindA = board[indexA];
  const kindB = board[indexB];
  if (kindA === null || kindB === null || kindA !== kindB) {
    return null;
  }

  const pRows = rows + 2;
  const pCols = cols + 2;
  const startR = Math.floor(indexA / cols) + 1;
  const startC = (indexA % cols) + 1;
  const targetR = Math.floor(indexB / cols) + 1;
  const targetC = (indexB % cols) + 1;

  const startPt: PikachuGridPoint = { r: startR, c: startC };
  const targetPt: PikachuGridPoint = { r: targetR, c: targetC };

  // Wave 0: rays in all 4 cardinal directions from A (0 turns)
  // axis: 0 = moved horizontally (next turn vertical), 1 = moved vertically (next turn horizontal)
  interface Wave0Node {
    r: number;
    c: number;
    axis: 0 | 1;
  }
  const wave0: Wave0Node[] = [];
  const seen0 = new Uint8Array(pRows * pCols * 2);

  const dirs: ReadonlyArray<readonly [number, number, 0 | 1]> = [
    [0, 1, 0],
    [0, -1, 0],
    [1, 0, 1],
    [-1, 0, 1],
  ];

  for (let d = 0; d < dirs.length; d += 1) {
    const [dr, dc, axis] = dirs[d];
    let nr = startR + dr;
    let nc = startC + dc;
    while (nr >= 0 && nr < pRows && nc >= 0 && nc < pCols) {
      if (nr === targetR && nc === targetC) {
        return { path: [startPt, targetPt], turns: 0 };
      }
      if (!isPaddedCellEmpty(board, nr, nc, rows, cols)) break;
      const key = (nr * pCols + nc) * 2 + axis;
      if (!seen0[key]) {
        seen0[key] = 1;
        wave0.push({ r: nr, c: nc, axis });
      }
      nr += dr;
      nc += dc;
    }
  }

  // Wave 1: perpendicular rays from every cell in Wave 0 (1 turn)
  interface Wave1Node {
    r: number;
    c: number;
    axis: 0 | 1;
    corner1: PikachuGridPoint;
  }
  const wave1: Wave1Node[] = [];
  const seen1 = new Uint8Array(pRows * pCols * 2);

  for (let i = 0; i < wave0.length; i += 1) {
    const node = wave0[i];
    const nextAxis: 0 | 1 = node.axis === 0 ? 1 : 0;
    const stepDirs: ReadonlyArray<readonly [number, number]> =
      nextAxis === 0
        ? [
            [0, 1],
            [0, -1],
          ]
        : [
            [1, 0],
            [-1, 0],
          ];
    const c1: PikachuGridPoint = { r: node.r, c: node.c };

    for (let d = 0; d < stepDirs.length; d += 1) {
      const [dr, dc] = stepDirs[d];
      let nr = node.r + dr;
      let nc = node.c + dc;
      while (nr >= 0 && nr < pRows && nc >= 0 && nc < pCols) {
        if (nr === targetR && nc === targetC) {
          return { path: [startPt, c1, targetPt], turns: 1 };
        }
        if (!isPaddedCellEmpty(board, nr, nc, rows, cols)) break;
        const key = (nr * pCols + nc) * 2 + nextAxis;
        if (!seen1[key]) {
          seen1[key] = 1;
          wave1.push({ r: nr, c: nc, axis: nextAxis, corner1: c1 });
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  // Wave 2: perpendicular rays from every cell in Wave 1 (2 turns — maximum allowed!)
  for (let i = 0; i < wave1.length; i += 1) {
    const node = wave1[i];
    const nextAxis: 0 | 1 = node.axis === 0 ? 1 : 0;
    const stepDirs: ReadonlyArray<readonly [number, number]> =
      nextAxis === 0
        ? [
            [0, 1],
            [0, -1],
          ]
        : [
            [1, 0],
            [-1, 0],
          ];

    for (let d = 0; d < stepDirs.length; d += 1) {
      const [dr, dc] = stepDirs[d];
      let nr = node.r + dr;
      let nc = node.c + dc;
      while (nr >= 0 && nr < pRows && nc >= 0 && nc < pCols) {
        if (nr === targetR && nc === targetC) {
          return {
            path: [startPt, node.corner1, { r: node.r, c: node.c }, targetPt],
            turns: 2,
          };
        }
        if (!isPaddedCellEmpty(board, nr, nc, rows, cols)) break;
        nr += dr;
        nc += dc;
      }
    }
  }

  return null;
}

export interface ConnectablePikachuPair {
  indexA: number;
  indexB: number;
  kindId: number;
  path: PikachuGridPoint[];
  turns: number;
}

/**
 * Finds a connectable pair on the board in <0.5ms (preferring lowest turn count).
 * Shared by deadlock auto-shuffle, Bot AI, and On-Demand 💡 Gợi ý.
 */
export function findConnectablePikachuPair(
  board: ReadonlyArray<number | null>,
  rows = PIKACHU_ROWS,
  cols = PIKACHU_COLS
): ConnectablePikachuPair | null {
  const byKind = new Map<number, number[]>();
  for (let i = 0; i < board.length; i += 1) {
    const k = board[i];
    if (k === null) continue;
    const list = byKind.get(k);
    if (list) list.push(i);
    else byKind.set(k, [i]);
  }

  let best: ConnectablePikachuPair | null = null;

  for (const [kindId, indices] of byKind.entries()) {
    for (let i = 0; i < indices.length; i += 1) {
      for (let j = i + 1; j < indices.length; j += 1) {
        const res = findPikachuPath(board, indices[i], indices[j], rows, cols);
        if (!res) continue;
        if (res.turns === 0) {
          return {
            indexA: indices[i],
            indexB: indices[j],
            kindId,
            path: res.path,
            turns: 0,
          };
        }
        if (!best || res.turns < best.turns) {
          best = {
            indexA: indices[i],
            indexB: indices[j],
            kindId,
            path: res.path,
            turns: res.turns,
          };
        }
      }
    }
  }

  return best;
}

function shuffleInPlace<T>(arr: T[], rng: PikachuRng): void {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const r = Math.min(0.999999, Math.max(0, nextFloat(rng)));
    const j = Math.floor(r * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

/**
 * Shuffles remaining non-null tiles across their existing occupied slots,
 * guaranteeing at least one connectable pair whenever >= 2 tiles remain.
 */
export function shuffleRemainingPikachuBoard(
  board: ReadonlyArray<number | null>,
  rows = PIKACHU_ROWS,
  cols = PIKACHU_COLS,
  rng: PikachuRng = defaultPikachuRng
): Array<number | null> {
  const occupiedIndices: number[] = [];
  const kinds: number[] = [];
  for (let i = 0; i < board.length; i += 1) {
    const k = board[i];
    if (k !== null) {
      occupiedIndices.push(i);
      kinds.push(k);
    }
  }

  if (occupiedIndices.length < 2) {
    return [...board];
  }

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const shuffled = [...kinds];
    shuffleInPlace(shuffled, rng);
    const candidate = new Array<number | null>(board.length).fill(null);
    for (let i = 0; i < occupiedIndices.length; i += 1) {
      candidate[occupiedIndices[i]] = shuffled[i];
    }
    if (findConnectablePikachuPair(candidate, rows, cols) !== null) {
      return candidate;
    }
  }

  // Deterministic guaranteed fallback: place two identical kinds in the first two occupied slots
  const fallbackKinds = [...kinds];
  const targetKind = fallbackKinds[0];
  const matchIdx = fallbackKinds.findIndex((k, idx) => idx > 0 && k === targetKind);
  if (matchIdx > 1) {
    const tmp = fallbackKinds[1];
    fallbackKinds[1] = fallbackKinds[matchIdx];
    fallbackKinds[matchIdx] = tmp;
  }
  const fallback = new Array<number | null>(board.length).fill(null);
  for (let i = 0; i < occupiedIndices.length; i += 1) {
    fallback[occupiedIndices[i]] = fallbackKinds[i];
  }
  return fallback;
}

export function generatePikachuBoard(
  rows = PIKACHU_ROWS,
  cols = PIKACHU_COLS,
  rng: PikachuRng = defaultPikachuRng
): Array<number | null> {
  const total = rows * cols;
  const pairCount = Math.floor(total / 2);
  const tiles: number[] = [];
  for (let p = 0; p < pairCount; p += 1) {
    const kind = p % PIKACHU_KIND_COUNT;
    tiles.push(kind, kind);
  }
  const initialBoard: Array<number | null> = tiles;
  return shuffleRemainingPikachuBoard(initialBoard, rows, cols, rng);
}

export function countRemainingPikachuPairs(board: ReadonlyArray<number | null>): number {
  let occupied = 0;
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] !== null) occupied += 1;
  }
  return Math.floor(occupied / 2);
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `pika-${timestamp}-${Math.floor(Math.random() * 100000)}`,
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

function syncScores(players: PikachuConnectPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) out[p.id] = p.score;
  return out;
}

function normalizePlayers(inputs: PikachuCreatePlayerInput[]): PikachuConnectPlayer[] {
  const trimmed = inputs.slice(0, 2);
  while (trimmed.length < 2) {
    const idx = trimmed.length;
    trimmed.push({
      id: `pikachu-bot-${idx + 1}`,
      name: idx === 0 ? 'Bé Gấu' : 'Bot Pikachu',
      avatarId: idx === 0 ? 'peach' : 'bunny',
      isBot: idx === 1,
    });
  }

  return trimmed.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx],
    isBot: Boolean(p.isBot),
    side: (idx === 0 ? 0 : 1) as PikachuSide,
    score: 0,
    pairsMatched: 0,
    streak: 0,
    shufflesLeft: PIKACHU_MAX_MANUAL_SHUFFLES,
  }));
}

export function createInitialPikachuConnectState(
  playerInputs: PikachuCreatePlayerInput[],
  settings?: Partial<PikachuConnectSettings>,
  rng: PikachuRng = defaultPikachuRng
): PikachuConnectState {
  const rows =
    typeof settings?.rows === 'number' && settings.rows === PIKACHU_ROWS
      ? settings.rows
      : DEFAULT_PIKACHU_CONNECT_SETTINGS.rows;
  const cols =
    typeof settings?.cols === 'number' && settings.cols === PIKACHU_COLS
      ? settings.cols
      : DEFAULT_PIKACHU_CONNECT_SETTINGS.cols;

  const players = normalizePlayers(playerInputs);
  const board = generatePikachuBoard(rows, cols, rng);
  const matchWins: Record<string, number> = {};
  for (const p of players) matchWins[p.id] = 0;

  const ts = Date.now();
  const statusText = `🔗 Lượt ${players[0].name} — Chọn 2 ô giống nhau (tối đa 2 góc gập)!`;

  return {
    phase: 'playing',
    settings: { rows, cols },
    rows,
    cols,
    board,
    remainingPairs: countRemainingPikachuPairs(board),
    currentPlayerIndex: 0,
    players,
    scores: syncScores(players),
    matchWins,
    roundNumber: 1,
    turnCount: 0,
    shuffleCount: 0,
    autoShuffledLastMove: false,
    lastMatch: null,
    lastEventSeq: 0,
    winnerId: null,
    winReason: null,
    statusText,
    logs: [makeLog(statusText, '🔗', ts, players[0].id)],
    updatedAt: ts,
  };
}

export function applyPikachuConnectAction(
  state: PikachuConnectState,
  action: PikachuConnectAction,
  rng: PikachuRng = defaultPikachuRng
): PikachuConnectActionResult {
  const ts = Date.now();

  switch (action.type) {
    case 'CONNECT_PAIR': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Nối Hình đã kết thúc!' };
      }

      const activeSide = state.currentPlayerIndex;
      const activePlayer = state.players[activeSide];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }

      const kindId = state.board[action.indexA];
      if (kindId === null || kindId === undefined) {
        return { ok: false, state, error: 'Ô đầu tiên đang trống!' };
      }

      const pathRes = findPikachuPath(
        state.board,
        action.indexA,
        action.indexB,
        state.rows,
        state.cols
      );
      if (!pathRes) {
        return {
          ok: false,
          state,
          error: 'Hai ô này không thể nối bằng tối đa 2 góc gập!',
        };
      }

      let nextBoard = [...state.board];
      nextBoard[action.indexA] = null;
      nextBoard[action.indexB] = null;

      const remainingPairs = countRemainingPikachuPairs(nextBoard);
      const nextStreak = activePlayer.streak + 1;
      // Base +20đ + turn style bonus (+5đ for clever 2-turn connect) + streak bonus
      const turnBonus = pathRes.turns === 2 ? 5 : 0;
      const streakBonus = Math.min(20, (nextStreak - 1) * 5);
      const points = 20 + turnBonus + streakBonus;

      const nextPlayers: PikachuConnectPlayer[] = state.players.map((p, idx) =>
        idx === activeSide
          ? {
              ...p,
              score: p.score + points,
              pairsMatched: p.pairsMatched + 1,
              streak: nextStreak,
            }
          : p
      );

      const updatedActor = nextPlayers[activeSide];
      const matchRec: PikachuMatchRecord = {
        playerId: updatedActor.id,
        kindId,
        indexA: action.indexA,
        indexB: action.indexB,
        path: pathRes.path,
        turns: pathRes.turns,
        points,
        timestamp: ts,
      };

      const emoji = PIKACHU_TILE_DEFS[kindId]?.emoji ?? '🔗';
      let nextPhase: PikachuPhase = 'playing';
      const nextSide: PikachuSide = activeSide === 0 ? 1 : 0;
      let autoShuffled = false;
      let shuffleCount = state.shuffleCount;
      let winnerId: string | null = null;
      let winReason: string | null = null;
      const nextMatchWins = { ...state.matchWins };
      let statusText = '';
      let logEmoji = '🔗';

      if (remainingPairs === 0) {
        nextPhase = 'game_over';
        const [p0, p1] = nextPlayers;
        if (p0.score > p1.score) {
          winnerId = p0.id;
          nextMatchWins[p0.id] = (nextMatchWins[p0.id] ?? 0) + 1;
          winReason = `${p0.name} dọn sạch 30 cặp thắng ${p0.score}–${p1.score}đ!`;
          statusText = `🏆 ${winReason}`;
          logEmoji = '🏆';
        } else if (p1.score > p0.score) {
          winnerId = p1.id;
          nextMatchWins[p1.id] = (nextMatchWins[p1.id] ?? 0) + 1;
          winReason = `${p1.name} dọn sạch 30 cặp thắng ${p1.score}–${p0.score}đ!`;
          statusText = `🏆 ${winReason}`;
          logEmoji = '🏆';
        } else {
          winnerId = null;
          winReason = `Dọn sạch cả 30 cặp — Hòa xuất sắc ${p0.score}–${p1.score}đ!`;
          statusText = `🤝 ${winReason}`;
          logEmoji = '🤝';
        }
      } else {
        // Automatic deadlock check & deterministic reshuffle when 0 pairs connectable!
        if (findConnectablePikachuPair(nextBoard, state.rows, state.cols) === null) {
          nextBoard = shuffleRemainingPikachuBoard(nextBoard, state.rows, state.cols, rng);
          autoShuffled = true;
          shuffleCount += 1;
        }
        const nextP = nextPlayers[nextSide];
        statusText = autoShuffled
          ? `🔀 ${updatedActor.name} nối ${emoji} (+${points}đ) · Tự động xáo bảng! Lượt ${nextP.name}`
          : `⚡ ${updatedActor.name} nối ${emoji} (+${points}đ) · Lượt ${nextP.name}`;
        logEmoji = autoShuffled ? '🔀' : '⚡';
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          board: nextBoard,
          remainingPairs,
          currentPlayerIndex: nextSide,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          matchWins: nextMatchWins,
          turnCount: state.turnCount + 1,
          shuffleCount,
          autoShuffledLastMove: autoShuffled,
          lastMatch: matchRec,
          lastEventSeq: state.lastEventSeq + 1,
          winnerId,
          winReason,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, logEmoji, ts, updatedActor.id)),
          updatedAt: ts,
        },
      };
    }

    case 'SHUFFLE_BOARD': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Nối Hình đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const activePlayer = state.players[activeSide];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }
      if (activePlayer.shufflesLeft <= 0) {
        return { ok: false, state, error: 'Bạn đã dùng hết lượt xáo bảng!' };
      }

      const nextBoard = shuffleRemainingPikachuBoard(state.board, state.rows, state.cols, rng);
      const nextPlayers = state.players.map((p, idx) =>
        idx === activeSide ? { ...p, shufflesLeft: p.shufflesLeft - 1 } : p
      );
      const statusText = `🔀 ${activePlayer.name} xáo lại bảng! Tiếp tục chọn cặp nối nhé!`;

      return {
        ok: true,
        state: {
          ...state,
          board: nextBoard,
          players: nextPlayers,
          shuffleCount: state.shuffleCount + 1,
          autoShuffledLastMove: false,
          lastMatch: null,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '🔀', ts, activePlayer.id)),
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextRound = state.roundNumber + 1;
      const starter: PikachuSide = (nextRound % 2 === 1 ? 0 : 1) as PikachuSide;
      const nextBoard = generatePikachuBoard(state.rows, state.cols, rng);
      const nextPlayers: PikachuConnectPlayer[] = state.players.map((p) => ({
        ...p,
        score: 0,
        pairsMatched: 0,
        streak: 0,
        shufflesLeft: PIKACHU_MAX_MANUAL_SHUFFLES,
      }));
      const starterP = nextPlayers[starter];
      const statusText = `🔗 Ván ${nextRound} — Lượt ${starterP.name} nối cặp đầu tiên!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          board: nextBoard,
          remainingPairs: countRemainingPikachuPairs(nextBoard),
          currentPlayerIndex: starter,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRound,
          turnCount: 0,
          shuffleCount: 0,
          autoShuffledLastMove: false,
          lastMatch: null,
          lastEventSeq: state.lastEventSeq + 1,
          winnerId: null,
          winReason: null,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '🔗', ts, starterP.id)),
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động Nối Hình không hợp lệ.' };
  }
}
