import type { GameLogEntry } from '../monopoly/types.js';
import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  DEFAULT_CONNECT4_SETTINGS,
  type Connect4Action,
  type Connect4ActionResult,
  type Connect4Cell,
  type Connect4Player,
  type Connect4PlayerInput,
  type Connect4RngProvider,
  type Connect4Settings,
  type Connect4State,
} from './types.js';

const defaultConnect4Rng: Connect4RngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let connect4LogCounter = 1;

function addLog(
  state: Connect4State,
  emoji: string,
  message: string,
  rng: Connect4RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `c4_log_${rng.now()}_${connect4LogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneState(state: Connect4State): Connect4State {
  return {
    ...state,
    settings: { ...state.settings },
    board: [...state.board],
    players: state.players.map((p) => ({ ...p })),
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    winningCells: state.winningCells
      ? state.winningCells.map(([r, c]) => [r, c] as [number, number])
      : null,
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

export function getConnect4Cell(
  board: readonly Connect4Cell[],
  row: number,
  col: number,
  cols = CONNECT4_COLS
): Connect4Cell {
  if (row < 0 || col < 0 || col >= cols) return 0;
  const idx = row * cols + col;
  return board[idx] ?? 0;
}

/**
 * Returns the lowest empty row index (0..rows-1) where a disc lands in `col`,
 * or -1 if the column is full or out of bounds.
 */
export function findConnect4DropRow(
  board: readonly Connect4Cell[],
  col: number,
  cols = CONNECT4_COLS,
  rows = CONNECT4_ROWS
): number {
  if (!Number.isInteger(col) || col < 0 || col >= cols) return -1;
  for (let row = rows - 1; row >= 0; row--) {
    if (board[row * cols + col] === 0) {
      return row;
    }
  }
  return -1;
}

export function getConnect4ValidColumns(
  board: readonly Connect4Cell[],
  cols = CONNECT4_COLS
): number[] {
  const valid: number[] = [];
  for (let c = 0; c < cols; c++) {
    if (board[c] === 0) valid.push(c);
  }
  return valid;
}

const AXES: ReadonlyArray<[number, number]> = [
  [0, 1], // horizontal
  [1, 0], // vertical
  [1, 1], // diagonal down-right
  [1, -1], // diagonal down-left
];

/**
 * Checks if placing `mark` at `(row, col)` completes 4-or-more in a row
 * along any of the 4 axes. Returns winning coordinates or null.
 */
export function checkConnect4WinAt(
  board: readonly Connect4Cell[],
  row: number,
  col: number,
  mark: 1 | 2,
  cols = CONNECT4_COLS,
  rows = CONNECT4_ROWS
): Array<[number, number]> | null {
  for (const [dr, dc] of AXES) {
    const line: Array<[number, number]> = [[row, col]];

    // Forward direction
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < rows && c >= 0 && c < cols && board[r * cols + c] === mark) {
      line.push([r, c]);
      r += dr;
      c += dc;
    }

    // Backward direction
    r = row - dr;
    c = col - dc;
    while (r >= 0 && r < rows && c >= 0 && c < cols && board[r * cols + c] === mark) {
      line.unshift([r, c]);
      r -= dr;
      c -= dc;
    }

    if (line.length >= 4) {
      return line;
    }
  }
  return null;
}

export function getConnect4Player(
  state: Connect4State,
  playerId: string
): Connect4Player | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getConnect4CurrentPlayer(state: Connect4State): Connect4Player {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

function buildRoundState(
  players: Connect4Player[],
  settings: Connect4Settings,
  round: number,
  startingPlayerIndex: number,
  scores: Record<string, number>,
  existingLogs: GameLogEntry[],
  rng: Connect4RngProvider
): Connect4State {
  const cols = settings.cols;
  const rows = settings.rows;
  const startIdx = startingPlayerIndex % players.length;

  const state: Connect4State = {
    phase: 'playing',
    settings: { ...settings },
    cols,
    rows,
    board: new Array<Connect4Cell>(cols * rows).fill(0),
    players: players.map((p) => ({ ...p })),
    currentPlayerIndex: startIdx,
    startingPlayerIndex: startIdx,
    round,
    turnCount: 1,
    moveCount: 0,
    lastMove: null,
    winningCells: null,
    winnerId: null,
    winReason: null,
    isDraw: false,
    scores: { ...scores },
    logs: [...existingLogs],
  };

  const starter = players[startIdx];
  addLog(
    state,
    starter.mark === 1 ? '🔴' : '🟡',
    `Ván ${round} bắt đầu! ${starter.name} thả xu trước.`,
    rng,
    starter.id
  );
  return state;
}

export function createInitialConnect4State(
  playerInputs: Connect4PlayerInput[],
  partialSettings?: Partial<Connect4Settings>,
  rng: Connect4RngProvider = defaultConnect4Rng
): Connect4State {
  if (playerInputs.length < 2) {
    throw new Error('Thả Xu 4 Hàng cần 2 người chơi.');
  }

  const settings: Connect4Settings = {
    ...DEFAULT_CONNECT4_SETTINGS,
    ...partialSettings,
  };

  const twoPlayers = playerInputs.slice(0, 2);
  const players: Connect4Player[] = twoPlayers.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    mark: idx === 0 ? 1 : 2,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = 0;
  }

  return buildRoundState(players, settings, 1, 0, scores, [], rng);
}

export function applyConnect4Action(
  prevState: Connect4State,
  action: Connect4Action,
  rng: Connect4RngProvider = defaultConnect4Rng
): Connect4ActionResult {
  if (action.type === 'REMATCH') {
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }
    const nextStart = (prevState.startingPlayerIndex + 1) % prevState.players.length;
    const nextState = buildRoundState(
      prevState.players,
      prevState.settings,
      prevState.round + 1,
      nextStart,
      prevState.scores,
      prevState.logs,
      rng
    );
    return { state: nextState, ok: true };
  }

  if (action.type === 'DROP_DISC') {
    if (prevState.phase !== 'playing') {
      return {
        state: prevState,
        ok: false,
        error: 'Ván đấu đã kết thúc — hãy bấm Chơi Ván Mới!',
      };
    }

    const currentPlayer = prevState.players[prevState.currentPlayerIndex];
    if (!currentPlayer || currentPlayer.id !== action.playerId) {
      return {
        state: prevState,
        ok: false,
        error: 'Chưa tới lượt thả xu của bạn.',
      };
    }

    const { col } = action;
    if (!Number.isInteger(col) || col < 0 || col >= prevState.cols) {
      return { state: prevState, ok: false, error: 'Cột thả xu không hợp lệ.' };
    }

    const dropRow = findConnect4DropRow(
      prevState.board,
      col,
      prevState.cols,
      prevState.rows
    );
    if (dropRow < 0) {
      return { state: prevState, ok: false, error: `Cột ${col + 1} đã đầy!` };
    }

    const state = cloneState(prevState);
    const actor = state.players[state.currentPlayerIndex];
    state.board[dropRow * state.cols + col] = actor.mark;
    state.moveCount += 1;
    state.turnCount += 1;
    state.lastMove = {
      row: dropRow,
      col,
      playerId: actor.id,
      mark: actor.mark,
    };

    const discEmoji = actor.mark === 1 ? '❤️' : '💛';
    addLog(
      state,
      discEmoji,
      `${actor.name} thả xu vào cột ${col + 1}.`,
      rng,
      actor.id
    );

    const winLine = checkConnect4WinAt(
      state.board,
      dropRow,
      col,
      actor.mark,
      state.cols,
      state.rows
    );
    if (winLine) {
      state.phase = 'game_over';
      state.winningCells = winLine;
      state.winnerId = actor.id;
      state.isDraw = false;
      state.scores[actor.id] = (state.scores[actor.id] ?? 0) + 1;
      state.winReason = `${actor.name} nối 4 xu liên tiếp đầy ngoạn mục!`;
      addLog(
        state,
        '🏆',
        `${actor.name} giành chiến thắng Ván ${state.round}!`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    // Check draw (board completely full)
    if (state.moveCount >= state.cols * state.rows) {
      state.phase = 'game_over';
      state.isDraw = true;
      state.winnerId = null;
      state.winReason = '🤝 Bàn đầy — Hòa nhau cực kỳ cân tài!';
      addLog(state, '🤝', `Ván ${state.round} kết thúc hòa!`, rng);
      return { state, ok: true };
    }

    // Advance turn
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    return { state, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không được hỗ trợ.' };
}
