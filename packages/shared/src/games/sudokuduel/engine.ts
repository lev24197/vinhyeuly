import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_SUDOKU_DUEL_SETTINGS,
  SUDOKU_BLANK_COUNTS,
  SUDOKU_BOX_COLS,
  SUDOKU_BOX_ROWS,
  SUDOKU_CELL_COUNT,
  SUDOKU_COMPLETE_BONUS,
  SUDOKU_CORRECT_POINTS,
  SUDOKU_MAX_HINTS,
  SUDOKU_SIZE,
  type SudokuCreatePlayerInput,
  type SudokuDifficulty,
  type SudokuDuelAction,
  type SudokuDuelActionResult,
  type SudokuDuelPhase,
  type SudokuDuelPlayer,
  type SudokuDuelSettings,
  type SudokuDuelState,
} from './types.js';

const MAX_LOGS = 24;

// Canonical valid 6x6 Sudoku (2x3 boxes) seed pattern
const BASE_SUDOKU_6X6: readonly (readonly number[])[] = [
  [1, 2, 3, 4, 5, 6],
  [4, 5, 6, 1, 2, 3],
  [2, 3, 1, 5, 6, 4],
  [5, 6, 4, 2, 3, 1],
  [3, 1, 2, 6, 4, 5],
  [6, 4, 5, 3, 1, 2],
];

export const defaultSudokuDuelRng: RngProvider = {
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

function shuffleArray<T>(arr: T[], rng?: RngProvider | (() => number)): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const r = Math.min(0.9999999, Math.max(0, nextFloat(rng)));
    const j = Math.floor(r * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function isValidSudokuDifficulty(val: unknown): val is SudokuDifficulty {
  return val === 'easy' || val === 'normal' || val === 'hard';
}

export function getSudokuBoxIndex(row: number, col: number): number {
  return Math.floor(row / SUDOKU_BOX_ROWS) * 2 + Math.floor(col / SUDOKU_BOX_COLS);
}

export function validateSudoku6x6Solution(grid: readonly number[]): boolean {
  if (grid.length !== SUDOKU_CELL_COUNT) return false;

  // Validate all 6 rows and 6 columns
  for (let i = 0; i < SUDOKU_SIZE; i += 1) {
    let rowMask = 0;
    let colMask = 0;
    for (let j = 0; j < SUDOKU_SIZE; j += 1) {
      const rv = grid[i * SUDOKU_SIZE + j];
      const cv = grid[j * SUDOKU_SIZE + i];
      if (rv < 1 || rv > SUDOKU_SIZE || !Number.isInteger(rv)) return false;
      if (cv < 1 || cv > SUDOKU_SIZE || !Number.isInteger(cv)) return false;
      rowMask |= 1 << rv;
      colMask |= 1 << cv;
    }
    if (rowMask !== 0b1111110 || colMask !== 0b1111110) return false;
  }

  // Validate all six 2x3 boxes
  for (let boxBand = 0; boxBand < 3; boxBand += 1) {
    for (let boxStack = 0; boxStack < 2; boxStack += 1) {
      let boxMask = 0;
      const r0 = boxBand * SUDOKU_BOX_ROWS;
      const c0 = boxStack * SUDOKU_BOX_COLS;
      for (let dr = 0; dr < SUDOKU_BOX_ROWS; dr += 1) {
        for (let dc = 0; dc < SUDOKU_BOX_COLS; dc += 1) {
          const v = grid[(r0 + dr) * SUDOKU_SIZE + (c0 + dc)];
          boxMask |= 1 << v;
        }
      }
      if (boxMask !== 0b1111110) return false;
    }
  }

  return true;
}

export function countSudoku6x6Solutions(puzzle: readonly number[], limit: number = 2): number {
  const board = [...puzzle];
  let solutions = 0;

  function canPlace(idx: number, digit: number): boolean {
    const r = Math.floor(idx / SUDOKU_SIZE);
    const c = idx % SUDOKU_SIZE;
    const r0 = Math.floor(r / SUDOKU_BOX_ROWS) * SUDOKU_BOX_ROWS;
    const c0 = Math.floor(c / SUDOKU_BOX_COLS) * SUDOKU_BOX_COLS;

    for (let k = 0; k < SUDOKU_SIZE; k += 1) {
      if (board[r * SUDOKU_SIZE + k] === digit) return false;
      if (board[k * SUDOKU_SIZE + c] === digit) return false;
    }
    for (let dr = 0; dr < SUDOKU_BOX_ROWS; dr += 1) {
      for (let dc = 0; dc < SUDOKU_BOX_COLS; dc += 1) {
        if (board[(r0 + dr) * SUDOKU_SIZE + (c0 + dc)] === digit) return false;
      }
    }
    return true;
  }

  function solve(): void {
    if (solutions >= limit) return;

    // Pick empty cell with Minimum Remaining Values (MRV)
    let bestIdx = -1;
    let bestCandidates: number[] | null = null;

    for (let idx = 0; idx < SUDOKU_CELL_COUNT; idx += 1) {
      if (board[idx] !== 0) continue;
      const cands: number[] = [];
      for (let d = 1; d <= SUDOKU_SIZE; d += 1) {
        if (canPlace(idx, d)) cands.push(d);
      }
      if (cands.length === 0) return; // Dead end
      if (bestCandidates === null || cands.length < bestCandidates.length) {
        bestIdx = idx;
        bestCandidates = cands;
        if (cands.length === 1) break;
      }
    }

    if (bestIdx === -1) {
      solutions += 1;
      return;
    }

    for (const d of bestCandidates!) {
      board[bestIdx] = d;
      solve();
      board[bestIdx] = 0;
      if (solutions >= limit) return;
    }
  }

  solve();
  return solutions;
}

export function generateSudoku6x6(
  difficulty: SudokuDifficulty = 'normal',
  rng: RngProvider | (() => number) = defaultSudokuDuelRng
): { givens: number[]; solution: number[]; totalBlanks: number } {
  // 1. Valid Latin symmetry permutations of BASE_SUDOKU_6X6
  const digitPerm = shuffleArray([1, 2, 3, 4, 5, 6], rng);
  const bandOrder = shuffleArray([0, 1, 2], rng);
  const rowOrder: number[] = [];
  for (const b of bandOrder) {
    const pair = nextFloat(rng) < 0.5 ? [b * 2, b * 2 + 1] : [b * 2 + 1, b * 2];
    rowOrder.push(pair[0], pair[1]);
  }

  const stackOrder = nextFloat(rng) < 0.5 ? [0, 1] : [1, 0];
  const colOrder: number[] = [];
  for (const s of stackOrder) {
    const cols = shuffleArray([s * 3, s * 3 + 1, s * 3 + 2], rng);
    colOrder.push(cols[0], cols[1], cols[2]);
  }

  const solution: number[] = new Array(SUDOKU_CELL_COUNT).fill(0);
  for (let r = 0; r < SUDOKU_SIZE; r += 1) {
    for (let c = 0; c < SUDOKU_SIZE; c += 1) {
      const baseDigit = BASE_SUDOKU_6X6[rowOrder[r]][colOrder[c]];
      solution[r * SUDOKU_SIZE + c] = digitPerm[baseDigit - 1];
    }
  }

  // 2. Carve target blanks (preferring uniquely solvable puzzles)
  const targetBlanks = SUDOKU_BLANK_COUNTS[difficulty] ?? SUDOKU_BLANK_COUNTS.normal;
  const givens = [...solution];
  const indices = shuffleArray(
    Array.from({ length: SUDOKU_CELL_COUNT }, (_, i) => i),
    rng
  );

  let carved = 0;
  const skipped: number[] = [];

  for (const idx of indices) {
    if (carved >= targetBlanks) break;
    const saved = givens[idx];
    givens[idx] = 0;
    if (countSudoku6x6Solutions(givens, 2) === 1) {
      carved += 1;
    } else {
      givens[idx] = saved;
      skipped.push(idx);
    }
  }

  // If hard=22 still needs 1-2 extra blanks beyond strict-unique greedy order, carve evenly from skipped
  if (carved < targetBlanks) {
    for (const idx of skipped) {
      if (carved >= targetBlanks) break;
      givens[idx] = 0;
      carved += 1;
    }
  }

  return { givens, solution, totalBlanks: carved };
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `sudoku-${timestamp}-${Math.floor(Math.random() * 100000)}`,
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

function syncScores(players: SudokuDuelPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) {
    out[p.id] = p.score;
  }
  return out;
}

function getDifficultyLabel(d: SudokuDifficulty): string {
  if (d === 'easy') return 'Dễ';
  if (d === 'hard') return 'Khó';
  return 'Vừa';
}

export function createInitialSudokuDuelState(
  playerInputs: SudokuCreatePlayerInput[],
  settings?: Partial<SudokuDuelSettings>,
  rng: RngProvider = defaultSudokuDuelRng
): SudokuDuelState {
  const difficulty: SudokuDifficulty = isValidSudokuDifficulty(settings?.difficulty)
    ? settings.difficulty
    : DEFAULT_SUDOKU_DUEL_SETTINGS.difficulty;
  const maxMistakes = Math.max(
    1,
    Math.min(5, Math.round(settings?.maxMistakes ?? DEFAULT_SUDOKU_DUEL_SETTINGS.maxMistakes))
  );
  const resolvedSettings: SudokuDuelSettings = { difficulty, maxMistakes };

  const normalizedInputs: SudokuCreatePlayerInput[] =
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
            id: 'bot-sudoku',
            name: 'Bot Sudoku',
            avatarId: 'bunny',
            color: '#0EA5E9',
            isBot: true,
          },
        ];

  const { givens, solution, totalBlanks } = generateSudoku6x6(difficulty, rng);
  const players: SudokuDuelPlayer[] = normalizedInputs.map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || (idx === 0 ? '#F43F5E' : '#0EA5E9'),
    isBot: Boolean(input.isBot),
    board: [...givens],
    mistakes: 0,
    hintsUsed: 0,
    filledCount: 0,
    totalBlanks,
    score: 0,
    finished: false,
    failed: false,
  }));

  const ts = nowTimestamp(rng);
  const diffLabel = getDifficultyLabel(difficulty);

  return {
    phase: 'playing',
    settings: resolvedSettings,
    difficulty,
    givens,
    solution,
    players,
    scores: syncScores(players),
    roundNumber: 1,
    winnerId: null,
    isDraw: false,
    winReason: null,
    statusText: `🔢 Sudoku 6×6 (${diffLabel} · ${totalBlanks} ô trống)! Giải nhanh hơn đối thủ để thắng!`,
    lastEvent: null,
    logs: [
      makeLog(
        `🔢 Ván 1 (${diffLabel}) bắt đầu — Điền đủ 1–6 vào hàng, cột và khung 2×3!`,
        '🔢',
        ts
      ),
    ],
    updatedAt: ts,
  };
}

export function applySudokuDuelAction(
  state: SudokuDuelState,
  action: SudokuDuelAction,
  rng: RngProvider = defaultSudokuDuelRng
): SudokuDuelActionResult {
  const ts = nowTimestamp(rng);

  switch (action.type) {
    case 'PLACE_DIGIT': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Sudoku đã kết thúc.' };
      }

      const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }
      const actor = state.players[actorIdx];
      if (actor.finished || actor.failed) {
        return { ok: false, state, error: 'Người chơi đã kết thúc ván này.' };
      }

      const idx = Math.round(action.index);
      const digit = Math.round(action.digit);
      if (idx < 0 || idx >= SUDOKU_CELL_COUNT || digit < 1 || digit > SUDOKU_SIZE) {
        return { ok: false, state, error: 'Ô hoặc chữ số không hợp lệ.' };
      }
      if (state.givens[idx] !== 0 || actor.board[idx] !== 0) {
        return { ok: false, state, error: 'Ô này đã có số chính xác rồi.' };
      }

      const isCorrect = state.solution[idx] === digit;
      let nextPhase: SudokuDuelPhase = state.phase;
      let winnerId = state.winnerId;
      let isDraw = state.isDraw;
      let winReason = state.winReason;
      let statusText = state.statusText;
      let nextLogs = state.logs;

      const nextPlayers = state.players.map((p, i) => {
        if (i !== actorIdx) return p;
        if (isCorrect) {
          const nextBoard = [...p.board];
          nextBoard[idx] = digit;
          const nextFilled = p.filledCount + 1;
          const completed = nextFilled >= p.totalBlanks;
          const gained = SUDOKU_CORRECT_POINTS + (completed ? SUDOKU_COMPLETE_BONUS : 0);
          return {
            ...p,
            board: nextBoard,
            filledCount: nextFilled,
            score: p.score + gained,
            finished: completed,
          };
        }
        const nextMistakes = p.mistakes + 1;
        const busted = nextMistakes >= state.settings.maxMistakes;
        return {
          ...p,
          mistakes: nextMistakes,
          failed: busted,
          finished: busted,
        };
      });

      const updatedActor = nextPlayers[actorIdx];

      if (isCorrect) {
        if (updatedActor.finished) {
          nextPhase = 'game_over';
          winnerId = updatedActor.id;
          isDraw = false;
          winReason = `${updatedActor.name} giải xong toàn bộ bảng Sudoku 6×6 đầu tiên!`;
          statusText = `🏆 ${winReason}`;
          nextLogs = appendLog(nextLogs, makeLog(statusText, '🏆', ts, updatedActor.id));
        } else {
          statusText = `✅ ${updatedActor.name} điền chuẩn số ${digit} (${updatedActor.filledCount}/${updatedActor.totalBlanks})!`;
        }
      } else {
        if (updatedActor.failed) {
          const survivor = nextPlayers.find((p) => p.id !== updatedActor.id && !p.failed);
          nextPhase = 'game_over';
          if (survivor) {
            winnerId = survivor.id;
            isDraw = false;
            winReason = `${updatedActor.name} sai quá ${state.settings.maxMistakes} lần! ${survivor.name} chiến thắng!`;
          } else {
            const ranked = [...nextPlayers].sort(
              (a, b) => b.filledCount - a.filledCount || b.score - a.score
            );
            winnerId = ranked[0]?.id ?? null;
            isDraw = false;
            winReason = `Hết tim! ${ranked[0]?.name ?? 'Người chơi'} thắng theo tiến độ!`;
          }
          statusText = `💥 ${winReason}`;
          nextLogs = appendLog(nextLogs, makeLog(statusText, '💥', ts, updatedActor.id));
        } else {
          const left = state.settings.maxMistakes - updatedActor.mistakes;
          statusText = `❌ ${updatedActor.name} điền nhầm! Còn ${left} tim ❤️`;
        }
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          winnerId,
          isDraw,
          winReason,
          statusText,
          lastEvent: {
            type: 'place',
            actorId: updatedActor.id,
            index: idx,
            digit,
            correct: isCorrect,
            timestamp: ts,
          },
          logs: nextLogs,
          updatedAt: ts,
        },
      };
    }

    case 'USE_HINT': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Sudoku đã kết thúc.' };
      }
      const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }
      const actor = state.players[actorIdx];
      if (actor.finished || actor.failed) {
        return { ok: false, state, error: 'Người chơi đã kết thúc ván này.' };
      }
      if (actor.hintsUsed >= SUDOKU_MAX_HINTS) {
        return { ok: false, state, error: `Bạn đã dùng hết ${SUDOKU_MAX_HINTS} lượt gợi ý!` };
      }

      let targetIdx = -1;
      if (
        action.index !== undefined &&
        action.index >= 0 &&
        action.index < SUDOKU_CELL_COUNT &&
        actor.board[action.index] === 0
      ) {
        targetIdx = action.index;
      } else {
        targetIdx = actor.board.findIndex((v) => v === 0);
      }

      if (targetIdx < 0) {
        return { ok: false, state, error: 'Không còn ô trống để gợi ý.' };
      }

      const revealedDigit = state.solution[targetIdx];
      const nextPlayers = state.players.map((p, i) => {
        if (i !== actorIdx) return p;
        const nextBoard = [...p.board];
        nextBoard[targetIdx] = revealedDigit;
        const nextFilled = p.filledCount + 1;
        const completed = nextFilled >= p.totalBlanks;
        return {
          ...p,
          board: nextBoard,
          hintsUsed: p.hintsUsed + 1,
          filledCount: nextFilled,
          score: p.score + (completed ? SUDOKU_COMPLETE_BONUS : 0),
          finished: completed,
        };
      });

      const updatedActor = nextPlayers[actorIdx];
      let nextPhase: SudokuDuelPhase = state.phase;
      let winnerId = state.winnerId;
      let winReason = state.winReason;
      let statusText = `💡 ${updatedActor.name} dùng gợi ý mở số ${revealedDigit} (${SUDOKU_MAX_HINTS - updatedActor.hintsUsed} lượt còn lại)!`;
      let nextLogs = state.logs;

      if (updatedActor.finished) {
        nextPhase = 'game_over';
        winnerId = updatedActor.id;
        winReason = `${updatedActor.name} hoàn tất bảng Sudoku 6×6 đầu tiên!`;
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
          isDraw: false,
          winReason,
          statusText,
          lastEvent: {
            type: 'hint',
            actorId: updatedActor.id,
            index: targetIdx,
            digit: revealedDigit,
            correct: true,
            timestamp: ts,
          },
          logs: nextLogs,
          updatedAt: ts,
        },
      };
    }

    case 'CHANGE_DIFFICULTY': {
      if (!isValidSudokuDifficulty(action.difficulty)) {
        return { ok: false, state, error: 'Độ khó không hợp lệ.' };
      }
      const nextDiff = action.difficulty;
      const { givens, solution, totalBlanks } = generateSudoku6x6(nextDiff, rng);
      const nextPlayers = state.players.map((p) => ({
        ...p,
        board: [...givens],
        mistakes: 0,
        hintsUsed: 0,
        filledCount: 0,
        totalBlanks,
        score: 0,
        finished: false,
        failed: false,
      }));
      const diffLabel = getDifficultyLabel(nextDiff);
      const statusText = `✨ Đổi sang Sudoku ${diffLabel} (${totalBlanks} ô trống)!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          difficulty: nextDiff,
          settings: { ...state.settings, difficulty: nextDiff },
          givens,
          solution,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          winnerId: null,
          isDraw: false,
          winReason: null,
          statusText,
          lastEvent: {
            type: 'difficulty',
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
      const nextDiff: SudokuDifficulty =
        action.type === 'REMATCH' && isValidSudokuDifficulty(action.difficulty)
          ? action.difficulty
          : state.difficulty;
      const { givens, solution, totalBlanks } = generateSudoku6x6(nextDiff, rng);
      const nextPlayers = state.players.map((p) => ({
        ...p,
        board: [...givens],
        mistakes: 0,
        hintsUsed: 0,
        filledCount: 0,
        totalBlanks,
        score: 0,
        finished: false,
        failed: false,
      }));
      const nextRound = state.roundNumber + 1;
      const diffLabel = getDifficultyLabel(nextDiff);
      const statusText = `🔄 Ván ${nextRound} (${diffLabel}) bắt đầu!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          difficulty: nextDiff,
          settings: { ...state.settings, difficulty: nextDiff },
          givens,
          solution,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRound,
          winnerId: null,
          isDraw: false,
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
