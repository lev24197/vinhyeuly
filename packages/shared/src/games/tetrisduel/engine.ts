import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_TETRIS_DUEL_SETTINGS,
  TETRIS_COLS,
  TETRIS_ROWS,
  TETROMINO_TYPES,
  type TetrisBoard,
  type TetrisCellValue,
  type TetrisDuelAction,
  type TetrisDuelActionResult,
  type TetrisDuelPlayer,
  type TetrisDuelSettings,
  type TetrisDuelState,
  type TetrominoType,
} from './types.js';

let tetrisLogCounter = 1;

export const TETROMINO_SHAPES: Record<TetrominoType, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function addTetrisLog(
  state: TetrisDuelState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `tetrisduel_log_${rng.now()}_${tetrisLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 60);
}

function cloneTetrisDuelState(state: TetrisDuelState): TetrisDuelState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    lastAttack: state.lastAttack ? { ...state.lastAttack } : null,
    logs: [...state.logs],
  };
}

function normalizeTetrisSettings(partial?: Partial<TetrisDuelSettings>): TetrisDuelSettings {
  const targetWins = clamp(
    typeof partial?.targetWins === 'number' && Number.isFinite(partial.targetWins)
      ? Math.round(partial.targetWins)
      : DEFAULT_TETRIS_DUEL_SETTINGS.targetWins,
    1,
    5
  );
  const startLevel = clamp(
    typeof partial?.startLevel === 'number' && Number.isFinite(partial.startLevel)
      ? Math.round(partial.startLevel)
      : DEFAULT_TETRIS_DUEL_SETTINGS.startLevel,
    1,
    10
  );
  return { targetWins, startLevel };
}

export function createEmptyTetrisBoard(): TetrisBoard {
  return Array.from({ length: TETRIS_ROWS }, () =>
    Array<TetrisCellValue>(TETRIS_COLS).fill(0)
  );
}

export function cloneTetrisBoard(board: TetrisBoard): TetrisBoard {
  return board.map((row) => [...row]);
}

/**
 * Generates a shuffled 7-bag containing each of the 7 tetrominoes exactly once.
 */
export function generateSevenBag(rng: RngProvider = defaultRng): TetrominoType[] {
  const bag: TetrominoType[] = [...TETROMINO_TYPES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  return bag;
}

/**
 * Rotates a square tetromino matrix clockwise by `times` 90-degree turns.
 */
export function rotateMatrix(matrix: number[][], times = 1): number[][] {
  const turns = ((times % 4) + 4) % 4;
  let current = matrix.map((r) => [...r]);
  for (let t = 0; t < turns; t++) {
    const n = current.length;
    const rotated = Array.from({ length: n }, () => Array<number>(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        rotated[c][n - 1 - r] = current[r][c];
      }
    }
    current = rotated;
  }
  return current;
}

/**
 * Returns true if `shape` can legally occupy `(row, col)` on `board` without hitting walls or filled cells.
 * Cells above the top (`r < 0`) are permitted during spawn as long as columns remain in bounds.
 */
export function canPlacePiece(
  board: TetrisBoard,
  shape: number[][],
  row: number,
  col: number
): boolean {
  const rows = board.length;
  const cols = board[0]?.length ?? TETRIS_COLS;

  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const br = row + r;
      const bc = col + c;
      if (bc < 0 || bc >= cols || br >= rows) return false;
      if (br >= 0 && board[br][bc] !== 0) return false;
    }
  }
  return true;
}

export function computeGhostRow(
  board: TetrisBoard,
  shape: number[][],
  startRow: number,
  col: number
): number {
  let r = startRow;
  while (canPlacePiece(board, shape, r + 1, col)) {
    r++;
  }
  return r;
}

export function lockPieceOntoBoard(
  board: TetrisBoard,
  shape: number[][],
  row: number,
  col: number,
  cellValue: TetrisCellValue
): TetrisBoard {
  const next = cloneTetrisBoard(board);
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const br = row + r;
      const bc = col + c;
      if (br >= 0 && br < next.length && bc >= 0 && bc < TETRIS_COLS) {
        next[br][bc] = cellValue;
      }
    }
  }
  return next;
}

export function clearCompletedRows(board: TetrisBoard): {
  board: TetrisBoard;
  clearedRows: number[];
  clearedCount: number;
} {
  const cols = board[0]?.length ?? TETRIS_COLS;
  const clearedRows: number[] = [];
  const remaining: TetrisBoard = [];

  for (let r = 0; r < board.length; r++) {
    const full = board[r].every((cell) => cell !== 0);
    if (full) {
      clearedRows.push(r);
    } else {
      remaining.push([...board[r]]);
    }
  }

  const clearedCount = clearedRows.length;
  while (remaining.length < board.length) {
    remaining.unshift(Array<TetrisCellValue>(cols).fill(0));
  }

  return { board: remaining, clearedRows, clearedCount };
}

/**
 * Pushes `count` Heart Garbage rows (`cell = 8`) onto the bottom of `board`, leaving 1 gap at `holeCol`.
 * Returns `toppedOut = true` if any occupied blocks are pushed above row 0.
 */
export function addHeartGarbageRows(
  board: TetrisBoard,
  count: number,
  holeCol = 4
): { board: TetrisBoard; toppedOut: boolean } {
  const rowsToAdd = Math.max(0, Math.floor(count));
  if (rowsToAdd === 0) {
    return { board: cloneTetrisBoard(board), toppedOut: false };
  }

  const cols = board[0]?.length ?? TETRIS_COLS;
  const safeHole = ((Math.floor(holeCol) % cols) + cols) % cols;

  let toppedOut = false;
  for (let r = 0; r < Math.min(rowsToAdd, board.length); r++) {
    if (board[r].some((cell) => cell !== 0)) {
      toppedOut = true;
      break;
    }
  }

  const next = board.slice(Math.min(rowsToAdd, board.length)).map((row) => [...row]);
  const garbageToAppend = Math.min(rowsToAdd, board.length);
  for (let i = 0; i < garbageToAppend; i++) {
    const row = Array<TetrisCellValue>(cols).fill(8);
    row[safeHole] = 0;
    next.push(row);
  }

  while (next.length < board.length) {
    next.unshift(Array<TetrisCellValue>(cols).fill(0));
  }

  return { board: next, toppedOut };
}

/**
 * Competitive Heart-Garbage attack table:
 * - 1 line  -> 0 rows (or +1 on combo >= 2)
 * - 2 lines -> 1 row
 * - 3 lines -> 2 rows
 * - 4 lines (Tetris!) -> 4 rows
 * Plus combo bonus (+1 per 2 streak steps starting at combo >= 2, capped at +3)!
 */
export function computeGarbageToSend(linesCleared: number, combo = 0): number {
  const lines = Math.max(0, Math.floor(linesCleared));
  if (lines <= 0) return 0;

  let base = 0;
  if (lines === 2) base = 1;
  else if (lines === 3) base = 2;
  else if (lines >= 4) base = 4;

  const comboBonus = combo >= 2 ? Math.min(3, Math.floor(combo / 2)) : 0;
  return base + comboBonus;
}

export function getTetrisDuelPlayer(
  state: TetrisDuelState,
  playerId: string
): TetrisDuelPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function createInitialTetrisDuelState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<TetrisDuelSettings>,
  rng: RngProvider = defaultRng
): TetrisDuelState {
  if (playerInputs.length < 2) {
    throw new Error('Cần 2 người chơi để bắt đầu trận Xếp Gạch Đối Kháng 60fps.');
  }

  const settings = normalizeTetrisSettings(partialSettings);
  const two = playerInputs.slice(0, 2);

  const players: TetrisDuelPlayer[] = [
    {
      id: two[0].id,
      name: two[0].name,
      avatarId: two[0].avatarId,
      color: two[0].color || '#F43F5E',
      isBot: Boolean(two[0].isBot),
      score: 0,
      lines: 0,
      wins: 0,
      pendingGarbage: 0,
      totalGarbageReceived: 0,
      alive: true,
      combo: 0,
      maxCombo: 0,
    },
    {
      id: two[1].id,
      name: two[1].name,
      avatarId: two[1].avatarId,
      color: two[1].color || '#22D3EE',
      isBot: Boolean(two[1].isBot),
      score: 0,
      lines: 0,
      wins: 0,
      pendingGarbage: 0,
      totalGarbageReceived: 0,
      alive: true,
      combo: 0,
      maxCombo: 0,
    },
  ];

  const scores: Record<string, number> = {
    [players[0].id]: 0,
    [players[1].id]: 0,
  };

  const statusText = `Ván #1 Xếp Gạch Đối Kháng! Chạm ${settings.targetWins} trận thắng để vô địch.`;

  const state: TetrisDuelState = {
    phase: 'playing',
    settings,
    players,
    scores,
    roundNumber: 1,
    roundWinnerId: null,
    winnerId: null,
    lastAttack: null,
    statusText,
    lastBanner: '💠 BẮT ĐẦU XẾP GẠCH!',
    logs: [],
    updatedAt: rng.now(),
  };

  addTetrisLog(state, '💠', statusText, rng);
  return state;
}

export function applyTetrisDuelAction(
  prevState: TetrisDuelState,
  action: TetrisDuelAction,
  rng: RngProvider = defaultRng
): TetrisDuelActionResult {
  const actor = getTetrisDuelPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_LINES': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván hiện tại đã kết thúc.' };
      }
      if (typeof action.linesCleared !== 'number' || !Number.isFinite(action.linesCleared)) {
        return { state: prevState, ok: false, error: 'Số hàng xóa không hợp lệ.' };
      }
      const lines = Math.max(0, Math.min(4, Math.floor(action.linesCleared)));
      const next = cloneTetrisDuelState(prevState);
      const nextActor = getTetrisDuelPlayer(next, actor.id)!;
      const opponent = next.players.find((p) => p.id !== actor.id)!;

      if (lines === 0) {
        nextActor.combo = 0;
        nextActor.pendingGarbage = 0;
        next.updatedAt = rng.now();
        return { state: next, ok: true };
      }

      const nextCombo =
        typeof action.combo === 'number' && Number.isFinite(action.combo) && action.combo >= 0
          ? Math.floor(action.combo)
          : nextActor.combo + 1;
      nextActor.combo = nextCombo;
      if (nextCombo > nextActor.maxCombo) nextActor.maxCombo = nextCombo;
      nextActor.lines += lines;

      const defaultPoints =
        lines === 1 ? 100 : lines === 2 ? 300 : lines === 3 ? 500 : 800;
      const pts =
        typeof action.scoreDelta === 'number' && Number.isFinite(action.scoreDelta) && action.scoreDelta > 0
          ? Math.floor(action.scoreDelta)
          : defaultPoints + Math.max(0, nextCombo - 1) * 50;
      nextActor.score += pts;

      const rawGarbage = computeGarbageToSend(lines, nextCombo);
      let netSent = rawGarbage;
      if (rawGarbage > 0 && nextActor.pendingGarbage > 0) {
        const canceled = Math.min(nextActor.pendingGarbage, rawGarbage);
        nextActor.pendingGarbage -= canceled;
        netSent -= canceled;
      }

      if (netSent > 0) {
        opponent.pendingGarbage += netSent;
        opponent.totalGarbageReceived += netSent;
        next.lastAttack = {
          fromId: nextActor.id,
          toId: opponent.id,
          linesCleared: lines,
          garbageSent: netSent,
          combo: nextCombo,
          timestamp: rng.now(),
        };

        const title =
          lines >= 4
            ? `💥 TETRIS! ${nextActor.name} gửi +${netSent} hàng tim!`
            : nextCombo >= 2
              ? `🔥 COMBO x${nextCombo}! ${nextActor.name} gửi +${netSent} hàng tim!`
              : `💖 ${nextActor.name} xóa ${lines} hàng → gửi +${netSent} hàng tim!`;
        next.lastBanner = title;
        next.statusText = title;
        addTetrisLog(next, lines >= 4 ? '💥' : '💖', title, rng, nextActor.id);
      } else {
        next.statusText = `${nextActor.name} xóa ${lines} hàng (+${pts}đ).`;
      }

      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'PLAYER_TOPPED_OUT': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: true };
      }

      const next = cloneTetrisDuelState(prevState);
      const loser = getTetrisDuelPlayer(next, actor.id)!;
      const winner = next.players.find((p) => p.id !== actor.id)!;

      loser.alive = false;
      winner.wins += 1;
      next.scores[winner.id] = winner.wins;
      next.roundWinnerId = winner.id;
      next.updatedAt = rng.now();

      if (winner.wins >= next.settings.targetWins) {
        next.phase = 'game_over';
        next.winnerId = winner.id;
        next.lastBanner = `🏆 ${winner.name} VÔ ĐỊCH XẾP GẠCH (${winner.wins} – ${loser.wins})!`;
        next.statusText = `${loser.name} chạm trần! ${winner.name} thắng chung cuộc ${winner.wins} – ${loser.wins}!`;
        addTetrisLog(next, '🏆', next.statusText, rng, winner.id);
      } else {
        next.phase = 'round_over';
        next.lastBanner = `✨ ${winner.name} THẮNG VÁN #${next.roundNumber}! (${winner.wins} – ${loser.wins})`;
        next.statusText = `${loser.name} chạm trần! ${winner.name} dẫn ${winner.wins} – ${loser.wins}.`;
        addTetrisLog(next, '💠', next.statusText, rng, winner.id);
      }

      return { state: next, ok: true };
    }

    case 'NEXT_ROUND': {
      if (prevState.phase !== 'round_over') {
        return { state: prevState, ok: false, error: 'Chưa thể chuyển sang ván mới.' };
      }

      const next = cloneTetrisDuelState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.roundWinnerId = null;
      next.lastAttack = null;
      for (const p of next.players) {
        p.alive = true;
        p.pendingGarbage = 0;
        p.totalGarbageReceived = 0;
        p.combo = 0;
      }
      next.lastBanner = `💠 VÁN #${next.roundNumber} BẮT ĐẦU!`;
      next.statusText = `Ván #${next.roundNumber} — ai trụ vững và combo đỉnh hơn?`;
      next.updatedAt = rng.now();
      addTetrisLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneTetrisDuelState(prevState);
      next.phase = 'playing';
      next.roundNumber = 1;
      next.roundWinnerId = null;
      next.winnerId = null;
      next.lastAttack = null;
      for (const p of next.players) {
        p.score = 0;
        p.lines = 0;
        p.wins = 0;
        p.pendingGarbage = 0;
        p.totalGarbageReceived = 0;
        p.alive = true;
        p.combo = 0;
        p.maxCombo = 0;
        next.scores[p.id] = 0;
      }
      next.lastBanner = '🔄 TRẬN ĐẤU MỚI KHỞI TRANH!';
      next.statusText = `${actor.name} mở trận Xếp Gạch Đối Kháng mới!`;
      next.updatedAt = rng.now();
      addTetrisLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
