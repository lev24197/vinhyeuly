import {
  DEFAULT_CARO_SETTINGS,
  type CaroAction,
  type CaroActionResult,
  type CaroCell,
  type CaroMark,
  type CaroPlayer,
  type CaroPlayerInput,
  type CaroSettings,
  type CaroState,
  type GameLogEntry,
  type RngProvider,
} from './types.js';

export const MAX_BOT_AUTO_UNDOS = 3;

export const CARO_DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], // horizontal
  [1, 0], // vertical
  [1, 1], // main diagonal
  [1, -1], // anti-diagonal
];

export const defaultCaroRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let caroLogCounter = 1;

function addLog(
  state: CaroState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `caro_log_${rng.now()}_${caroLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneCaroState(state: CaroState): CaroState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    board: [...state.board],
    moveHistory: state.moveHistory.map((m) => ({ ...m })),
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    winningLine: state.winningLine ? state.winningLine.map(([r, c]) => [r, c]) : null,
    pendingUndo: state.pendingUndo ? { ...state.pendingUndo } : null,
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getCaroCurrentPlayer(state: CaroState): CaroPlayer {
  return state.players[state.currentPlayerIndex];
}

export function getCaroPlayer(state: CaroState, playerId: string): CaroPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getCaroOpponent(state: CaroState, playerId: string): CaroPlayer | undefined {
  return state.players.find((p) => p.id !== playerId);
}

function isInBounds(row: number, col: number, boardSize: number): boolean {
  return row >= 0 && row < boardSize && col >= 0 && col < boardSize;
}

/**
 * Checks whether placing `mark` at `(row, col)` forms a winning 5-in-a-row line.
 * When `blockTwoEnds` is true, an exact 5-in-a-row blocked on BOTH ends by the
 * opponent's mark is ignored (standard Vietnamese Caro two-ends rule).
 */
export function checkCaroWinAt(
  board: ReadonlyArray<CaroCell>,
  boardSize: number,
  row: number,
  col: number,
  mark: CaroMark,
  blockTwoEnds: boolean
): Array<[number, number]> | null {
  if (!isInBounds(row, col, boardSize)) return null;
  if (board[row * boardSize + col] !== mark) return null;

  const oppMark: CaroMark = mark === 1 ? 2 : 1;

  for (const [dr, dc] of CARO_DIRECTIONS) {
    const beforeCells: Array<[number, number]> = [];
    let r = row - dr;
    let c = col - dc;
    while (isInBounds(r, c, boardSize) && board[r * boardSize + c] === mark) {
      beforeCells.push([r, c]);
      r -= dr;
      c -= dc;
    }
    const beforeEndR = r;
    const beforeEndC = c;

    const afterCells: Array<[number, number]> = [];
    r = row + dr;
    c = col + dc;
    while (isInBounds(r, c, boardSize) && board[r * boardSize + c] === mark) {
      afterCells.push([r, c]);
      r += dr;
      c += dc;
    }
    const afterEndR = r;
    const afterEndC = c;

    beforeCells.reverse();
    const line: Array<[number, number]> = [...beforeCells, [row, col], ...afterCells];

    if (line.length >= 5) {
      if (blockTwoEnds && line.length === 5) {
        const blockedBefore =
          isInBounds(beforeEndR, beforeEndC, boardSize) &&
          board[beforeEndR * boardSize + beforeEndC] === oppMark;
        const blockedAfter =
          isInBounds(afterEndR, afterEndC, boardSize) &&
          board[afterEndR * boardSize + afterEndC] === oppMark;

        if (blockedBefore && blockedAfter) {
          continue;
        }
      }
      return line;
    }
  }

  return null;
}

function normalizeSettings(partial?: Partial<CaroSettings>): CaroSettings {
  const merged: CaroSettings = {
    ...DEFAULT_CARO_SETTINGS,
    ...partial,
  };
  const boardSize = Number.isFinite(merged.boardSize)
    ? Math.max(5, Math.min(25, Math.floor(merged.boardSize)))
    : DEFAULT_CARO_SETTINGS.boardSize;
  const turnSeconds = Number.isFinite(merged.turnSeconds)
    ? Math.max(0, Math.floor(merged.turnSeconds))
    : DEFAULT_CARO_SETTINGS.turnSeconds;

  return {
    boardSize,
    blockTwoEnds: Boolean(merged.blockTwoEnds),
    turnSeconds,
  };
}

export function createInitialCaroState(
  playerInputs: CaroPlayerInput[],
  partialSettings?: Partial<CaroSettings>,
  rng: RngProvider = defaultCaroRng
): CaroState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Cờ Caro.');
  }

  const settings = normalizeSettings(partialSettings);
  const selected = playerInputs.slice(0, 2);

  const players: CaroPlayer[] = selected.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    mark: (idx === 0 ? 1 : 2) as CaroMark,
    undosUsed: 0,
  }));

  const scores: Record<string, number> = {
    [players[0].id]: 0,
    [players[1].id]: 0,
  };

  const state: CaroState = {
    phase: 'playing',
    settings,
    players,
    board: new Array<CaroCell>(settings.boardSize * settings.boardSize).fill(0),
    currentPlayerIndex: 0,
    startingPlayerIndex: 0,
    round: 1,
    turnCount: 0,
    moveHistory: [],
    lastMove: null,
    winningLine: null,
    pendingUndo: null,
    botUndoAcceptedCount: 0,
    scores,
    draws: 0,
    winnerId: null,
    isDraw: false,
    winReason: null,
    turnStartedAt: rng.now(),
    logs: [],
  };

  addLog(
    state,
    '💝',
    `Ván 1 bắt đầu! ${players[0].name} (❤️) đi trước đối đầu ${players[1].name} (💙).`,
    rng,
    players[0].id
  );

  return state;
}

export function applyCaroAction(
  prevState: CaroState,
  action: CaroAction,
  rng: RngProvider = defaultCaroRng
): CaroActionResult {
  const actorIndex = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIndex === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc ván cờ này.' };
  }

  const state = cloneCaroState(prevState);
  const actor = state.players[actorIndex];
  const opponent = state.players[1 - actorIndex];
  const boardSize = state.settings.boardSize;

  switch (action.type) {
    case 'PLACE_MARK': {
      if (state.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván cờ đã kết thúc, hãy bấm Ván mới!' };
      }
      if (state.pendingUndo) {
        return {
          state: prevState,
          ok: false,
          error: 'Đang có yêu cầu xin đi lại, hãy phản hồi trước nhé!',
        };
      }
      if (state.currentPlayerIndex !== actorIndex) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }

      const { row, col } = action;
      if (!Number.isInteger(row) || !Number.isInteger(col) || !isInBounds(row, col, boardSize)) {
        return { state: prevState, ok: false, error: 'Vị trí đánh nằm ngoài bàn cờ.' };
      }

      const idx = row * boardSize + col;
      if (state.board[idx] !== 0) {
        return { state: prevState, ok: false, error: 'Ô này đã có quân cờ rồi!' };
      }

      state.board[idx] = actor.mark;
      state.moveHistory.push({
        row,
        col,
        playerId: actor.id,
        mark: actor.mark,
      });
      state.lastMove = { row, col, playerId: actor.id };
      state.turnCount += 1;

      const winningLine = checkCaroWinAt(
        state.board,
        boardSize,
        row,
        col,
        actor.mark,
        state.settings.blockTwoEnds
      );

      if (winningLine) {
        state.phase = 'game_over';
        state.winningLine = winningLine;
        state.winnerId = actor.id;
        state.isDraw = false;
        state.winReason = `${actor.name} đã nối đủ 5 ${actor.mark === 1 ? '❤️' : '💙'} liên tiếp!`;
        state.scores[actor.id] = (state.scores[actor.id] ?? 0) + 1;
        addLog(state, '🏆', state.winReason, rng, actor.id);
        return { state, ok: true };
      }

      if (state.moveHistory.length >= boardSize * boardSize) {
        state.phase = 'game_over';
        state.winningLine = null;
        state.winnerId = null;
        state.isDraw = true;
        state.draws += 1;
        state.winReason = 'Bàn cờ đã kín — Hai bạn hòa nhau cực kỳ cân sức!';
        addLog(state, '🤝', state.winReason, rng);
        return { state, ok: true };
      }

      state.currentPlayerIndex = 1 - state.currentPlayerIndex;
      state.turnStartedAt = rng.now();
      return { state, ok: true };
    }

    case 'REQUEST_UNDO': {
      if (state.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván cờ đã kết thúc, không thể xin đi lại.' };
      }
      if (state.pendingUndo) {
        return { state: prevState, ok: false, error: 'Đang có yêu cầu xin đi lại chờ phản hồi.' };
      }

      const hasOwnMove = state.moveHistory.some((m) => m.playerId === actor.id);
      if (!hasOwnMove) {
        return { state: prevState, ok: false, error: 'Bạn chưa đi nước nào để xin đi lại!' };
      }

      state.pendingUndo = {
        requesterId: actor.id,
        targetId: opponent.id,
      };
      addLog(state, '🥺', `${actor.name} đang xin đi lại nước vừa rồi...`, rng, actor.id);
      return { state, ok: true };
    }

    case 'ACCEPT_UNDO': {
      if (state.phase !== 'playing' || !state.pendingUndo) {
        return { state: prevState, ok: false, error: 'Không có yêu cầu xin đi lại nào.' };
      }
      if (state.pendingUndo.targetId !== actor.id) {
        return {
          state: prevState,
          ok: false,
          error: 'Chỉ đối phương mới có thể đồng ý yêu cầu đi lại.',
        };
      }

      const requesterId = state.pendingUndo.requesterId;
      const requesterIndex = state.players.findIndex((p) => p.id === requesterId);
      if (requesterIndex === -1) {
        return { state: prevState, ok: false, error: 'Không tìm thấy người xin đi lại.' };
      }

      // Find the requester's latest move and pop back to that point (inclusive)
      let lastOwnMoveIndex = -1;
      for (let i = state.moveHistory.length - 1; i >= 0; i--) {
        if (state.moveHistory[i].playerId === requesterId) {
          lastOwnMoveIndex = i;
          break;
        }
      }

      if (lastOwnMoveIndex === -1) {
        state.pendingUndo = null;
        return { state: prevState, ok: false, error: 'Không còn nước nào để hoàn tác.' };
      }

      const removed = state.moveHistory.splice(lastOwnMoveIndex);
      for (const mv of removed) {
        state.board[mv.row * boardSize + mv.col] = 0;
      }

      const newTail = state.moveHistory[state.moveHistory.length - 1];
      state.lastMove = newTail
        ? { row: newTail.row, col: newTail.col, playerId: newTail.playerId }
        : null;
      state.currentPlayerIndex = requesterIndex;
      state.pendingUndo = null;
      state.players[requesterIndex].undosUsed += 1;
      if (actor.isBot) {
        state.botUndoAcceptedCount += 1;
      }
      state.turnStartedAt = rng.now();

      addLog(
        state,
        '💕',
        `${actor.name} đã chiều lòng cho ${state.players[requesterIndex].name} đi lại (${removed.length} nước)!`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'REJECT_UNDO': {
      if (state.phase !== 'playing' || !state.pendingUndo) {
        return { state: prevState, ok: false, error: 'Không có yêu cầu xin đi lại nào.' };
      }
      if (state.pendingUndo.targetId !== actor.id) {
        return {
          state: prevState,
          ok: false,
          error: 'Chỉ đối phương mới có thể từ chối yêu cầu đi lại.',
        };
      }

      const requester = getCaroPlayer(state, state.pendingUndo.requesterId);
      state.pendingUndo = null;
      addLog(
        state,
        '😜',
        `${actor.name} không cho ${requester?.name ?? 'đối phương'} đi lại đâu — đánh tiếp nào!`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'SURRENDER': {
      if (state.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván cờ đã kết thúc rồi.' };
      }

      state.phase = 'game_over';
      state.pendingUndo = null;
      state.winningLine = null;
      state.winnerId = opponent.id;
      state.isDraw = false;
      state.winReason = `${actor.name} đã nhận thua — ${opponent.name} giành chiến thắng!`;
      state.scores[opponent.id] = (state.scores[opponent.id] ?? 0) + 1;
      addLog(state, '🏳️', state.winReason, rng, actor.id);
      return { state, ok: true };
    }

    case 'REMATCH': {
      const nextStarter = 1 - state.startingPlayerIndex;
      state.phase = 'playing';
      state.startingPlayerIndex = nextStarter;
      state.currentPlayerIndex = nextStarter;
      state.round += 1;
      state.turnCount = 0;
      state.board = new Array<CaroCell>(boardSize * boardSize).fill(0);
      state.moveHistory = [];
      state.lastMove = null;
      state.winningLine = null;
      state.pendingUndo = null;
      state.botUndoAcceptedCount = 0;
      state.winnerId = null;
      state.isDraw = false;
      state.winReason = null;
      state.turnStartedAt = rng.now();
      for (const p of state.players) {
        p.undosUsed = 0;
      }

      const starter = state.players[nextStarter];
      addLog(
        state,
        '🔄',
        `Ván ${state.round} bắt đầu! Lần này ${starter.name} (${starter.mark === 1 ? '❤️' : '💙'}) đi trước.`,
        rng,
        starter.id
      );
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
