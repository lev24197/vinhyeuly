import type { GameLogEntry } from '../monopoly/types.js';
import {
  DEFAULT_OTHELLO_SETTINGS,
  OTHELLO_SIZE,
  type OthelloAction,
  type OthelloActionResult,
  type OthelloCell,
  type OthelloCoord,
  type OthelloPlayer,
  type OthelloPlayerInput,
  type OthelloRngProvider,
  type OthelloSettings,
  type OthelloState,
} from './types.js';

const defaultOthelloRng: OthelloRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

const DIRS_8: ReadonlyArray<[number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

let othelloLogCounter = 1;

function addLog(
  state: OthelloState,
  emoji: string,
  message: string,
  rng: OthelloRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `oth_log_${rng.now()}_${othelloLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
  state.lastEvent = message;
}

export function getOthelloFlipsAt(
  board: readonly OthelloCell[],
  r: number,
  c: number,
  disc: 1 | 2,
  size = OTHELLO_SIZE
): OthelloCoord[] {
  if (r < 0 || r >= size || c < 0 || c >= size) return [];
  if (board[r * size + c] !== 0) return [];

  const opp: 1 | 2 = disc === 1 ? 2 : 1;
  const flips: OthelloCoord[] = [];

  for (const [dr, dc] of DIRS_8) {
    const line: OthelloCoord[] = [];
    let cr = r + dr;
    let cc = c + dc;
    while (cr >= 0 && cr < size && cc >= 0 && cc < size && board[cr * size + cc] === opp) {
      line.push({ r: cr, c: cc });
      cr += dr;
      cc += dc;
    }
    if (
      line.length > 0 &&
      cr >= 0 &&
      cr < size &&
      cc >= 0 &&
      cc < size &&
      board[cr * size + cc] === disc
    ) {
      flips.push(...line);
    }
  }

  return flips;
}

export function getOthelloValidMoves(
  board: readonly OthelloCell[],
  disc: 1 | 2,
  size = OTHELLO_SIZE
): OthelloCoord[] {
  const moves: OthelloCoord[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r * size + c] === 0 && getOthelloFlipsAt(board, r, c, disc, size).length > 0) {
        moves.push({ r, c });
      }
    }
  }
  return moves;
}

export function countOthelloDiscs(board: readonly OthelloCell[]): [number, number] {
  let p1 = 0;
  let p2 = 0;
  for (const cell of board) {
    if (cell === 1) p1++;
    else if (cell === 2) p2++;
  }
  return [p1, p2];
}

function buildRoundState(
  players: OthelloPlayer[],
  settings: OthelloSettings,
  roundNumber: number,
  scores: Record<string, number>,
  existingLogs: GameLogEntry[],
  rng: OthelloRngProvider
): OthelloState {
  const size = settings.boardSize;
  const board = new Array<OthelloCell>(size * size).fill(0);
  const mid = Math.floor(size / 2);
  // Classic 4-piece center start: W B / B W
  board[(mid - 1) * size + (mid - 1)] = 2;
  board[(mid - 1) * size + mid] = 1;
  board[mid * size + (mid - 1)] = 1;
  board[mid * size + mid] = 2;

  const startIdx = (roundNumber - 1) % 2;
  const startDisc = players[startIdx].disc;
  const validMoves = getOthelloValidMoves(board, startDisc, size);

  const state: OthelloState = {
    phase: 'playing',
    settings: { ...settings },
    size,
    board,
    players: players.map((p) => ({ ...p })),
    currentPlayerIndex: startIdx,
    roundNumber,
    turnCount: 1,
    validMoves,
    lastMove: null,
    lastFlipped: [],
    discCounts: [2, 2],
    passedLastTurn: false,
    winnerId: null,
    isDraw: false,
    lastEvent: '',
    scores: { ...scores },
    logs: [...existingLogs],
  };

  addLog(
    state,
    '⚫',
    `Ván ${roundNumber} Cờ Lật Othello bắt đầu! ${players[startIdx].name} đi trước.`,
    rng,
    players[startIdx].id
  );
  return state;
}

export function createInitialOthelloState(
  playerInputs: OthelloPlayerInput[],
  partialSettings?: Partial<OthelloSettings>,
  rng: OthelloRngProvider = defaultOthelloRng
): OthelloState {
  if (playerInputs.length < 2) {
    throw new Error('Cờ Lật Othello cần 2 người chơi.');
  }

  const settings: OthelloSettings = {
    ...DEFAULT_OTHELLO_SETTINGS,
    ...partialSettings,
  };

  const two = playerInputs.slice(0, 2);
  const players: OthelloPlayer[] = two.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    disc: idx === 0 ? 1 : 2,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  return buildRoundState(players, settings, 1, scores, [], rng);
}

export function applyOthelloAction(
  prevState: OthelloState,
  action: OthelloAction,
  rng: OthelloRngProvider = defaultOthelloRng
): OthelloActionResult {
  switch (action.type) {
    case 'reset_game': {
      const requester = prevState.players.find((p) => p.id === action.playerId);
      if (!requester) {
        return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
      }
      const resetScores: Record<string, number> = {};
      for (const p of prevState.players) resetScores[p.id] = 0;
      return {
        state: buildRoundState(prevState.players, prevState.settings, 1, resetScores, [], rng),
        ok: true,
      };
    }

    case 'next_round': {
      const requester = prevState.players.find((p) => p.id === action.playerId);
      if (!requester) {
        return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
      }
      return {
        state: buildRoundState(
          prevState.players,
          prevState.settings,
          prevState.roundNumber + 1,
          prevState.scores,
          prevState.logs,
          rng
        ),
        ok: true,
      };
    }

    case 'place_disc': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván cờ đã kết thúc.' };
      }
      const actor = prevState.players[prevState.currentPlayerIndex];
      if (!actor || actor.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn.' };
      }

      const flips = getOthelloFlipsAt(
        prevState.board,
        action.r,
        action.c,
        actor.disc,
        prevState.size
      );
      if (flips.length === 0) {
        return { state: prevState, ok: false, error: 'Ô này không lật được quân đối thủ!' };
      }

      const board = [...prevState.board];
      board[action.r * prevState.size + action.c] = actor.disc;
      for (const f of flips) {
        board[f.r * prevState.size + f.c] = actor.disc;
      }

      const discCounts = countOthelloDiscs(board);
      const nextIdx = 1 - prevState.currentPlayerIndex;
      const nextPlayer = prevState.players[nextIdx];
      const nextMoves = getOthelloValidMoves(board, nextPlayer.disc, prevState.size);

      const state: OthelloState = {
        ...prevState,
        board,
        discCounts,
        turnCount: prevState.turnCount + 1,
        lastMove: { r: action.r, c: action.c, playerId: actor.id, disc: actor.disc },
        lastFlipped: flips,
        passedLastTurn: false,
        scores: { ...prevState.scores },
        logs: [...prevState.logs],
      };

      const colLetter = String.fromCharCode(65 + action.c);
      addLog(
        state,
        actor.disc === 1 ? '⚫' : '⚪',
        `${actor.name} đặt ${colLetter}${action.r + 1}, lật ${flips.length} quân!`,
        rng,
        actor.id
      );

      if (nextMoves.length > 0) {
        state.currentPlayerIndex = nextIdx;
        state.validMoves = nextMoves;
        return { state, ok: true };
      }

      // Next player has NO valid moves -> check if current player can continue!
      const actorMoves = getOthelloValidMoves(board, actor.disc, prevState.size);
      if (actorMoves.length > 0) {
        state.currentPlayerIndex = prevState.currentPlayerIndex;
        state.validMoves = actorMoves;
        state.passedLastTurn = true;
        addLog(
          state,
          '⏭️',
          `${nextPlayer.name} không còn nước hợp lệ — tự động nhường lượt cho ${actor.name}!`,
          rng,
          nextPlayer.id
        );
        return { state, ok: true };
      }

      // Neither player can move (or board full) -> game over!
      state.phase = 'game_over';
      state.validMoves = [];
      if (discCounts[0] > discCounts[1]) {
        const w = state.players[0];
        state.winnerId = w.id;
        state.isDraw = false;
        state.scores[w.id] = (state.scores[w.id] ?? 0) + 1;
        addLog(
          state,
          '🏆',
          `${w.name} thắng Cờ Lật Othello (${discCounts[0]}–${discCounts[1]})!`,
          rng,
          w.id
        );
      } else if (discCounts[1] > discCounts[0]) {
        const w = state.players[1];
        state.winnerId = w.id;
        state.isDraw = false;
        state.scores[w.id] = (state.scores[w.id] ?? 0) + 1;
        addLog(
          state,
          '🏆',
          `${w.name} thắng Cờ Lật Othello (${discCounts[1]}–${discCounts[0]})!`,
          rng,
          w.id
        );
      } else {
        state.winnerId = null;
        state.isDraw = true;
        addLog(
          state,
          '🤝',
          `Ván ${state.roundNumber} hòa hoàn hảo (${discCounts[0]}–${discCounts[1]})!`,
          rng
        );
      }

      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
