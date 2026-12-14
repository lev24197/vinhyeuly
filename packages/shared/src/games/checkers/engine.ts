import type { GameLogEntry } from '../monopoly/types.js';
import {
  CHECKERS_SIZE,
  DEFAULT_CHECKERS_SETTINGS,
  type CheckersAction,
  type CheckersActionResult,
  type CheckersCell,
  type CheckersCoord,
  type CheckersMove,
  type CheckersPlayer,
  type CheckersPlayerInput,
  type CheckersRngProvider,
  type CheckersSettings,
  type CheckersState,
} from './types.js';

const defaultCheckersRng: CheckersRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let checkersLogCounter = 1;

function addLog(
  state: CheckersState,
  emoji: string,
  message: string,
  rng: CheckersRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `chk_log_${rng.now()}_${checkersLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
  state.lastEvent = message;
}

export function isCheckersDarkSquare(r: number, c: number): boolean {
  return (r + c) % 2 === 1;
}

export function getCheckersOwner(cell: CheckersCell): 0 | 1 | null {
  if (cell === 1 || cell === 3) return 0;
  if (cell === 2 || cell === 4) return 1;
  return null;
}

export function isCheckersKing(cell: CheckersCell): boolean {
  return cell === 3 || cell === 4;
}

function getMoveDirections(cell: CheckersCell): ReadonlyArray<[number, number]> {
  if (cell === 1) {
    return [
      [-1, -1],
      [-1, 1],
    ];
  }
  if (cell === 2) {
    return [
      [1, -1],
      [1, 1],
    ];
  }
  if (cell === 3 || cell === 4) {
    return [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
  }
  return [];
}

export function getCheckersCapturesForPiece(
  board: readonly CheckersCell[],
  r: number,
  c: number,
  size = CHECKERS_SIZE
): CheckersMove[] {
  const cell = board[r * size + c];
  const owner = getCheckersOwner(cell);
  if (owner === null) return [];

  const opp: 0 | 1 = owner === 0 ? 1 : 0;
  const moves: CheckersMove[] = [];

  for (const [dr, dc] of getMoveDirections(cell)) {
    const midR = r + dr;
    const midC = c + dc;
    const toR = r + dr * 2;
    const toC = c + dc * 2;
    if (toR < 0 || toR >= size || toC < 0 || toC >= size) continue;
    const midCell = board[midR * size + midC];
    const destCell = board[toR * size + toC];
    if (getCheckersOwner(midCell) === opp && destCell === 0) {
      moves.push({
        fromR: r,
        fromC: c,
        toR,
        toC,
        captured: { r: midR, c: midC },
      });
    }
  }
  return moves;
}

export function getCheckersSimpleMovesForPiece(
  board: readonly CheckersCell[],
  r: number,
  c: number,
  size = CHECKERS_SIZE
): CheckersMove[] {
  const cell = board[r * size + c];
  if (cell === 0) return [];

  const moves: CheckersMove[] = [];
  for (const [dr, dc] of getMoveDirections(cell)) {
    const toR = r + dr;
    const toC = c + dc;
    if (toR < 0 || toR >= size || toC < 0 || toC >= size) continue;
    if (board[toR * size + toC] === 0) {
      moves.push({
        fromR: r,
        fromC: c,
        toR,
        toC,
        captured: null,
      });
    }
  }
  return moves;
}

export function getCheckersValidMoves(
  board: readonly CheckersCell[],
  side: 0 | 1,
  mustContinueFrom: CheckersCoord | null = null,
  size = CHECKERS_SIZE
): { moves: CheckersMove[]; mustCapture: boolean } {
  if (mustContinueFrom) {
    const cell = board[mustContinueFrom.r * size + mustContinueFrom.c];
    if (getCheckersOwner(cell) !== side) {
      return { moves: [], mustCapture: false };
    }
    const chainCaptures = getCheckersCapturesForPiece(board, mustContinueFrom.r, mustContinueFrom.c, size);
    return { moves: chainCaptures, mustCapture: chainCaptures.length > 0 };
  }

  const captures: CheckersMove[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (getCheckersOwner(board[r * size + c]) === side) {
        captures.push(...getCheckersCapturesForPiece(board, r, c, size));
      }
    }
  }

  if (captures.length > 0) {
    return { moves: captures, mustCapture: true };
  }

  const simples: CheckersMove[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (getCheckersOwner(board[r * size + c]) === side) {
        simples.push(...getCheckersSimpleMovesForPiece(board, r, c, size));
      }
    }
  }
  return { moves: simples, mustCapture: false };
}

export function countCheckersPieces(board: readonly CheckersCell[]): {
  pieceCounts: [number, number];
  kingCounts: [number, number];
} {
  let p0 = 0;
  let p1 = 0;
  let k0 = 0;
  let k1 = 0;
  for (let i = 0; i < board.length; i++) {
    const cell = board[i];
    if (cell === 1) p0++;
    else if (cell === 2) p1++;
    else if (cell === 3) {
      p0++;
      k0++;
    } else if (cell === 4) {
      p1++;
      k1++;
    }
  }
  return {
    pieceCounts: [p0, p1],
    kingCounts: [k0, k1],
  };
}

function createStartingBoard(size = CHECKERS_SIZE): CheckersCell[] {
  const board: CheckersCell[] = new Array<CheckersCell>(size * size).fill(0);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isCheckersDarkSquare(r, c)) continue;
      if (r <= 2) {
        board[r * size + c] = 2; // Player 1 (top, moves down)
      } else if (r >= size - 3) {
        board[r * size + c] = 1; // Player 0 (bottom, moves up)
      }
    }
  }
  return board;
}

function buildRoundState(
  players: CheckersPlayer[],
  settings: CheckersSettings,
  roundNumber: number,
  scores: Record<string, number>,
  startingPlayerIndex: number,
  rng: CheckersRngProvider
): CheckersState {
  const size = CHECKERS_SIZE;
  const board = createStartingBoard(size);
  const startIdx = startingPlayerIndex % players.length;
  const startSide = players[startIdx].side;
  const { moves, mustCapture } = getCheckersValidMoves(board, startSide, null, size);
  const { pieceCounts, kingCounts } = countCheckersPieces(board);

  const state: CheckersState = {
    phase: 'playing',
    settings: { ...settings, boardSize: size },
    size,
    board,
    players,
    currentPlayerIndex: startIdx,
    roundNumber,
    turnCount: 0,
    quietMoves: 0,
    mustCapture,
    mustContinueFrom: null,
    validMoves: moves,
    lastMove: null,
    pieceCounts,
    kingCounts,
    winnerId: null,
    isDraw: false,
    lastEvent: '',
    scores: { ...scores },
    logs: [],
  };

  addLog(
    state,
    '👑',
    `Ván ${roundNumber} Cờ Đam bắt đầu! ${players[startIdx].name} đi trước.`,
    rng,
    players[startIdx].id
  );
  return state;
}

export function createInitialCheckersState(
  playerInputs: CheckersPlayerInput[],
  settings?: Partial<CheckersSettings>,
  rng: CheckersRngProvider = defaultCheckersRng
): CheckersState {
  const mergedSettings: CheckersSettings = {
    ...DEFAULT_CHECKERS_SETTINGS,
    ...settings,
    boardSize: CHECKERS_SIZE,
  };

  const baseInputs: CheckersPlayerInput[] =
    playerInputs.length >= 2
      ? playerInputs.slice(0, 2)
      : [
          playerInputs[0] ?? {
            id: 'p1',
            name: 'Người chơi 1',
            avatarId: 'cat',
            color: '#ef4444',
            isBot: false,
          },
          {
            id: 'bot_checkers',
            name: 'Bot Cờ Đam',
            avatarId: 'robot',
            color: '#f8fafc',
            isBot: true,
          },
        ];

  const players: CheckersPlayer[] = baseInputs.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    side: idx === 0 ? 0 : 1,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = 0;
  }

  return buildRoundState(players, mergedSettings, 1, scores, 0, rng);
}

function cloneState(prev: CheckersState): CheckersState {
  return {
    ...prev,
    settings: { ...prev.settings },
    board: [...prev.board],
    players: prev.players.map((p) => ({ ...p })),
    mustContinueFrom: prev.mustContinueFrom ? { ...prev.mustContinueFrom } : null,
    validMoves: prev.validMoves.map((m) => ({
      ...m,
      captured: m.captured ? { ...m.captured } : null,
    })),
    lastMove: prev.lastMove
      ? {
          ...prev.lastMove,
          captured: prev.lastMove.captured ? { ...prev.lastMove.captured } : null,
        }
      : null,
    pieceCounts: [prev.pieceCounts[0], prev.pieceCounts[1]],
    kingCounts: [prev.kingCounts[0], prev.kingCounts[1]],
    scores: { ...prev.scores },
    logs: [...prev.logs],
  };
}

function formatCoord(r: number, c: number): string {
  return `${String.fromCharCode(65 + c)}${CHECKERS_SIZE - r}`;
}

export function applyCheckersAction(
  prevState: CheckersState,
  action: CheckersAction,
  rng: CheckersRngProvider = defaultCheckersRng
): CheckersActionResult {
  switch (action.type) {
    case 'reset_game': {
      const zeroScores: Record<string, number> = {};
      for (const p of prevState.players) {
        zeroScores[p.id] = 0;
      }
      const next = buildRoundState(
        prevState.players.map((p) => ({ ...p })),
        prevState.settings,
        1,
        zeroScores,
        0,
        rng
      );
      return { state: next, ok: true };
    }

    case 'next_round': {
      const nextRound = prevState.roundNumber + 1;
      const startIdx = (nextRound - 1) % prevState.players.length;
      const next = buildRoundState(
        prevState.players.map((p) => ({ ...p })),
        prevState.settings,
        nextRound,
        prevState.scores,
        startIdx,
        rng
      );
      return { state: next, ok: true };
    }

    case 'move_piece': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc.' };
      }

      const activePlayer = prevState.players[prevState.currentPlayerIndex];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn.' };
      }

      const matched = prevState.validMoves.find(
        (m) =>
          m.fromR === action.fromR &&
          m.fromC === action.fromC &&
          m.toR === action.toR &&
          m.toC === action.toC
      );

      if (!matched) {
        const msg = prevState.mustContinueFrom
          ? 'Bạn phải tiếp tục ăn quân liên hoàn từ quân đang nhảy!'
          : prevState.mustCapture
            ? 'Bắt buộc phải ăn quân đối thủ khi có cơ hội!'
            : 'Nước đi không hợp lệ.';
        return { state: prevState, ok: false, error: msg };
      }

      const state = cloneState(prevState);
      const size = state.size;
      const movingCell = state.board[matched.fromR * size + matched.fromC];
      state.board[matched.fromR * size + matched.fromC] = 0;

      if (matched.captured) {
        state.board[matched.captured.r * size + matched.captured.c] = 0;
      }

      let finalCell: CheckersCell = movingCell;
      let promoted = false;
      if (movingCell === 1 && matched.toR === 0) {
        finalCell = 3;
        promoted = true;
      } else if (movingCell === 2 && matched.toR === size - 1) {
        finalCell = 4;
        promoted = true;
      }

      state.board[matched.toR * size + matched.toC] = finalCell;
      state.turnCount += 1;

      if (matched.captured || promoted) {
        state.quietMoves = 0;
      } else {
        state.quietMoves += 1;
      }

      const counts = countCheckersPieces(state.board);
      state.pieceCounts = counts.pieceCounts;
      state.kingCounts = counts.kingCounts;
      state.lastMove = {
        ...matched,
        playerId: activePlayer.id,
        promoted,
      };

      const fromStr = formatCoord(matched.fromR, matched.fromC);
      const toStr = formatCoord(matched.toR, matched.toC);

      // Check for chained multi-jump if captured and did not just promote
      if (matched.captured && !promoted) {
        const followUps = getCheckersCapturesForPiece(state.board, matched.toR, matched.toC, size);
        if (followUps.length > 0) {
          state.mustContinueFrom = { r: matched.toR, c: matched.toC };
          state.mustCapture = true;
          state.validMoves = followUps;
          addLog(
            state,
            '⚡',
            `${activePlayer.name} ăn quân (${fromStr} → ${toStr}) và tiếp tục nhảy liên hoàn!`,
            rng,
            activePlayer.id
          );
          return { state, ok: true };
        }
      }

      // Turn finishes: clear chain and inspect next player's state
      state.mustContinueFrom = null;
      const nextIdx = (state.currentPlayerIndex + 1) % state.players.length;
      const nextPlayer = state.players[nextIdx];
      const nextLegal = getCheckersValidMoves(state.board, nextPlayer.side, null, size);

      if (promoted) {
        addLog(
          state,
          '👑',
          `${activePlayer.name} phong Vua tại ${toStr}${matched.captured ? ' sau cú ăn quân' : ''}!`,
          rng,
          activePlayer.id
        );
      } else if (matched.captured) {
        addLog(
          state,
          '⚔️',
          `${activePlayer.name} ăn quân (${fromStr} → ${toStr}).`,
          rng,
          activePlayer.id
        );
      } else {
        addLog(
          state,
          '♟️',
          `${activePlayer.name} đi ${fromStr} → ${toStr}.`,
          rng,
          activePlayer.id
        );
      }

      const oppPieces = state.pieceCounts[nextPlayer.side];
      if (oppPieces === 0 || nextLegal.moves.length === 0) {
        state.phase = 'game_over';
        state.winnerId = activePlayer.id;
        state.isDraw = false;
        state.validMoves = [];
        state.mustCapture = false;
        state.scores[activePlayer.id] = (state.scores[activePlayer.id] ?? 0) + 1;
        const reason = oppPieces === 0 ? 'ăn sạch quân đối thủ' : 'khóa chặt hết nước đi của đối thủ';
        addLog(
          state,
          '🏆',
          `${activePlayer.name} chiến thắng (${reason})!`,
          rng,
          activePlayer.id
        );
        return { state, ok: true };
      }

      if (
        state.quietMoves >= state.settings.maxQuietMoves ||
        state.turnCount >= state.settings.maxMoves
      ) {
        state.phase = 'game_over';
        state.winnerId = null;
        state.isDraw = true;
        state.validMoves = [];
        state.mustCapture = false;
        addLog(
          state,
          '🤝',
          `Ván đấu hòa do đạt giới hạn nước đi không ăn quân/tổng nước đi (${state.turnCount} lượt)!`,
          rng
        );
        return { state, ok: true };
      }

      state.currentPlayerIndex = nextIdx;
      state.validMoves = nextLegal.moves;
      state.mustCapture = nextLegal.mustCapture;
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
