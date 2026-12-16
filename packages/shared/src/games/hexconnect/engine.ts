import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_HEX_CONNECT_SETTINGS,
  HEX_BOARD_SIZE,
  type HexCellOwner,
  type HexConnectAction,
  type HexConnectActionResult,
  type HexConnectPlayer,
  type HexConnectSettings,
  type HexConnectState,
  type HexSide,
} from './types.js';

/** Exact 6-neighbor offsets in axial/rhombus Hex coordinates. */
export const HEX_NEIGHBOR_OFFSETS: readonly [number, number][] = [
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
] as const;

export function hexCoordToIndex(row: number, col: number, size: number = HEX_BOARD_SIZE): number {
  return row * size + col;
}

export function hexIndexToCoord(
  index: number,
  size: number = HEX_BOARD_SIZE,
): { row: number; col: number } {
  return {
    row: Math.floor(index / size),
    col: index % size,
  };
}

export function getHexNeighbors(index: number, size: number = HEX_BOARD_SIZE): number[] {
  const { row, col } = hexIndexToCoord(index, size);
  const neighbors: number[] = [];
  for (const [dr, dc] of HEX_NEIGHBOR_OFFSETS) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      neighbors.push(nr * size + nc);
    }
  }
  return neighbors;
}

/**
 * BFS shortest winning bridge finder:
 * - `side === 0` (Red): connects Top edge (`row === 0`) to Bottom edge (`row === size - 1`)
 * - `side === 1` (Blue): connects Left edge (`col === 0`) to Right edge (`col === size - 1`)
 * Returns the exact glowing chain of cell indices, or `[]` if not yet connected.
 */
export function findHexWinningPath(
  board: readonly HexCellOwner[],
  size: number,
  side: HexSide,
): number[] {
  const total = size * size;
  const visited = new Uint8Array(total);
  const parent = new Int16Array(total).fill(-1);
  const queue: number[] = [];

  for (let i = 0; i < size; i += 1) {
    const startIdx = side === 0 ? i : i * size;
    if (board[startIdx] === side) {
      visited[startIdx] = 1;
      queue.push(startIdx);
    }
  }

  let head = 0;
  let goalIdx = -1;

  while (head < queue.length) {
    const cur = queue[head++];
    const row = Math.floor(cur / size);
    const col = cur % size;

    if ((side === 0 && row === size - 1) || (side === 1 && col === size - 1)) {
      goalIdx = cur;
      break;
    }

    for (const [dr, dc] of HEX_NEIGHBOR_OFFSETS) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const ni = nr * size + nc;
      if (!visited[ni] && board[ni] === side) {
        visited[ni] = 1;
        parent[ni] = cur;
        queue.push(ni);
      }
    }
  }

  if (goalIdx === -1) return [];

  const path: number[] = [];
  let trace = goalIdx;
  while (trace !== -1) {
    path.push(trace);
    trace = parent[trace];
  }
  path.reverse();
  return path;
}

export function getLegalHexIndices(board: readonly HexCellOwner[]): number[] {
  const res: number[] = [];
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === null) res.push(i);
  }
  return res;
}

export function getHexConnectPlayer(
  state: HexConnectState,
  playerId: string,
): HexConnectPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getHexConnectCurrentPlayer(state: HexConnectState): HexConnectPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

function makeScoresRecord(players: readonly HexConnectPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.wins * 100 + p.stonesPlaced;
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
    id: `hex-${now}-${logs.length}`,
    timestamp: now,
    emoji,
    message,
    playerId,
  };
  return [entry, ...logs].slice(0, 40);
}

function normalizeSize(raw?: number): number {
  const val = Math.floor(raw ?? DEFAULT_HEX_CONNECT_SETTINGS.boardSize);
  return Math.max(5, Math.min(11, val));
}

export function createInitialHexConnectState(
  playersInput: CreatePlayerInput[],
  settingsInput?: Partial<HexConnectSettings>,
  rng: RngProvider = defaultRng,
): HexConnectState {
  const size = normalizeSize(settingsInput?.boardSize);
  const settings: HexConnectSettings = { boardSize: size };
  const colors = ['#fb7185', '#38bdf8'];

  const players: HexConnectPlayer[] = playersInput.slice(0, 2).map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? colors[idx % 2],
    isBot: Boolean(p.isBot),
    side: (idx % 2) as HexSide,
    stonesPlaced: 0,
    wins: 0,
  }));

  const first = players[0];

  return {
    phase: 'playing',
    settings,
    size,
    board: Array<HexCellOwner>(size * size).fill(null),
    currentPlayerIndex: 0,
    players,
    lastMoveIndex: null,
    winningPath: [],
    moveCount: 0,
    scores: makeScoresRecord(players),
    lastBanner: null,
    winnerId: null,
    statusText: first
      ? `Lượt ${first.name} (Đỏ — Nối Trên ↔ Dưới)`
      : 'Bắt đầu Cờ Nối Đảo Hex 7×7!',
    logs: appendLog(
      [],
      '🔷',
      `Khai chiến Cờ Nối Đảo Hex ${size}×${size}! Đỏ nối Trên↔Dưới, Xanh nối Trái↔Phải.`,
      rng,
    ),
    updatedAt: rng.now(),
  };
}

export function applyHexConnectAction(
  state: HexConnectState,
  action: HexConnectAction,
  rng: RngProvider = defaultRng,
): HexConnectActionResult {
  const actor = getHexConnectPlayer(state, action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  if (action.type === 'REMATCH') {
    const resetPlayers = state.players.map((p) => ({
      ...p,
      stonesPlaced: 0,
    }));
    const first = resetPlayers[0];
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        board: Array<HexCellOwner>(state.size * state.size).fill(null),
        currentPlayerIndex: 0,
        players: resetPlayers,
        lastMoveIndex: null,
        winningPath: [],
        moveCount: 0,
        scores: makeScoresRecord(resetPlayers),
        lastBanner: '🔥 KHAI CHIẾN VÁN MỚI!',
        winnerId: null,
        statusText: first
          ? `Ván mới! Lượt ${first.name} (Đỏ — Nối Trên ↔ Dưới).`
          : 'Ván mới bắt đầu!',
        logs: appendLog(state.logs, '🔥', `${actor.name} bắt đầu ván Hex mới!`, rng, actor.id),
        updatedAt: rng.now(),
      },
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Ván cờ đã kết thúc.' };
  }

  const active = getHexConnectCurrentPlayer(state);
  if (!active || active.id !== actor.id) {
    return { state, ok: false, error: 'Chưa tới lượt của bạn.' };
  }

  const { index } = action;
  if (!Number.isInteger(index) || index < 0 || index >= state.board.length) {
    return { state, ok: false, error: 'Ô tổ ong không hợp lệ.' };
  }
  if (state.board[index] !== null) {
    return { state, ok: false, error: 'Ô tổ ong này đã có quân rồi.' };
  }

  const nextBoard = [...state.board];
  nextBoard[index] = active.side;

  const winningPath = findHexWinningPath(nextBoard, state.size, active.side);
  const won = winningPath.length > 0;
  const nextMoveCount = state.moveCount + 1;
  const nextPlayerIndex =
    state.players.length > 1 ? (state.currentPlayerIndex + 1) % state.players.length : 0;
  const opponent = state.players[nextPlayerIndex];

  const nextPlayers: HexConnectPlayer[] = state.players.map((p) => ({
    ...p,
    stonesPlaced: p.id === active.id ? p.stonesPlaced + 1 : p.stonesPlaced,
    wins: won && p.id === active.id ? p.wins + 1 : p.wins,
  }));

  const { row, col } = hexIndexToCoord(index, state.size);
  const colLetter = String.fromCharCode(65 + col);
  const coordLabel = `${colLetter}${row + 1}`;
  const sideText = active.side === 0 ? 'Đỏ (Trên↔Dưới)' : 'Xanh (Trái↔Phải)';
  const oppSideText = opponent?.side === 0 ? 'Đỏ — Trên ↔ Dưới' : 'Xanh — Trái ↔ Phải';

  const statusText = won
    ? `🏆 ${active.name} nối liền cầu ${sideText} và Vô Địch!`
    : opponent
      ? `Lượt ${opponent.name} (${oppSideText})`
      : 'Tiếp tục!';

  const banner = won ? '🏆 NỐI CẦU CHIẾN THẮNG!' : null;

  return {
    ok: true,
    state: {
      ...state,
      phase: won ? 'game_over' : 'playing',
      board: nextBoard,
      currentPlayerIndex: won ? state.currentPlayerIndex : nextPlayerIndex,
      players: nextPlayers,
      lastMoveIndex: index,
      winningPath,
      moveCount: nextMoveCount,
      scores: makeScoresRecord(nextPlayers),
      lastBanner: banner,
      winnerId: won ? active.id : null,
      statusText,
      logs: appendLog(
        state.logs,
        won ? '🏆' : active.side === 0 ? '🔴' : '🔵',
        won
          ? `${active.name} đặt ô ${coordLabel} — Nối cầu chiến thắng!`
          : `${active.name} đặt quân tại ${coordLabel}.`,
        rng,
        active.id,
      ),
      updatedAt: rng.now(),
    },
  };
}
