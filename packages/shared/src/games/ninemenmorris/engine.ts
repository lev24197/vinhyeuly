import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_NINE_MEN_MORRIS_SETTINGS,
  MORRIS_FLYING_THRESHOLD,
  MORRIS_NO_CAPTURE_LIMIT,
  MORRIS_NODE_COUNT,
  MORRIS_PIECES_PER_PLAYER,
  type NineMenMorrisAction,
  type NineMenMorrisActionResult,
  type NineMenMorrisLastMove,
  type NineMenMorrisMovePair,
  type NineMenMorrisNodeCoord,
  type NineMenMorrisPlayer,
  type NineMenMorrisPlayerInput,
  type NineMenMorrisSettings,
  type NineMenMorrisSide,
  type NineMenMorrisState,
} from './types.js';

/**
 * Exact 24-node coordinates on a 7x7 grid (col 0..6, row 0..6):
 * - Outer ring  (0..7): clockwise from top-left (0,0)
 * - Middle ring (8..15): clockwise from top-left (1,1)
 * - Inner ring  (16..23): clockwise from top-left (2,2)
 */
export const MORRIS_NODE_COORDS: readonly NineMenMorrisNodeCoord[] = [
  // Outer ring (0..7)
  { node: 0, gridX: 0, gridY: 0, ring: 'outer', label: 'A7' },
  { node: 1, gridX: 3, gridY: 0, ring: 'outer', label: 'D7' },
  { node: 2, gridX: 6, gridY: 0, ring: 'outer', label: 'G7' },
  { node: 3, gridX: 6, gridY: 3, ring: 'outer', label: 'G4' },
  { node: 4, gridX: 6, gridY: 6, ring: 'outer', label: 'G1' },
  { node: 5, gridX: 3, gridY: 6, ring: 'outer', label: 'D1' },
  { node: 6, gridX: 0, gridY: 6, ring: 'outer', label: 'A1' },
  { node: 7, gridX: 0, gridY: 3, ring: 'outer', label: 'A4' },
  // Middle ring (8..15)
  { node: 8, gridX: 1, gridY: 1, ring: 'middle', label: 'B6' },
  { node: 9, gridX: 3, gridY: 1, ring: 'middle', label: 'D6' },
  { node: 10, gridX: 5, gridY: 1, ring: 'middle', label: 'F6' },
  { node: 11, gridX: 5, gridY: 3, ring: 'middle', label: 'F4' },
  { node: 12, gridX: 5, gridY: 5, ring: 'middle', label: 'F2' },
  { node: 13, gridX: 3, gridY: 5, ring: 'middle', label: 'D2' },
  { node: 14, gridX: 1, gridY: 5, ring: 'middle', label: 'B2' },
  { node: 15, gridX: 1, gridY: 3, ring: 'middle', label: 'B4' },
  // Inner ring (16..23)
  { node: 16, gridX: 2, gridY: 2, ring: 'inner', label: 'C5' },
  { node: 17, gridX: 3, gridY: 2, ring: 'inner', label: 'D5' },
  { node: 18, gridX: 4, gridY: 2, ring: 'inner', label: 'E5' },
  { node: 19, gridX: 4, gridY: 3, ring: 'inner', label: 'E4' },
  { node: 20, gridX: 4, gridY: 4, ring: 'inner', label: 'E3' },
  { node: 21, gridX: 3, gridY: 4, ring: 'inner', label: 'D3' },
  { node: 22, gridX: 2, gridY: 4, ring: 'inner', label: 'C3' },
  { node: 23, gridX: 2, gridY: 3, ring: 'inner', label: 'C4' },
];

/**
 * Exact 24-node adjacency list (32 undirected edges total: 12 corners deg-2, 8 outer/inner mids deg-3, 4 middle mids deg-4).
 */
export const MORRIS_ADJACENCY: readonly (readonly number[])[] = [
  // Outer ring (0..7)
  [1, 7],
  [0, 2, 9],
  [1, 3],
  [2, 4, 11],
  [3, 5],
  [4, 6, 13],
  [5, 7],
  [6, 0, 15],
  // Middle ring (8..15)
  [9, 15],
  [8, 10, 1, 17],
  [9, 11],
  [10, 12, 3, 19],
  [11, 13],
  [12, 14, 5, 21],
  [13, 15],
  [14, 8, 7, 23],
  // Inner ring (16..23)
  [17, 23],
  [16, 18, 9],
  [17, 19],
  [18, 20, 11],
  [19, 21],
  [20, 22, 13],
  [21, 23],
  [22, 16, 15],
];

/**
 * Exact 16 three-node Mill lines (4 outer + 4 middle + 4 inner + 4 cross-spokes).
 */
export const MORRIS_MILLS: readonly (readonly [number, number, number])[] = [
  // Outer ring
  [0, 1, 2],
  [2, 3, 4],
  [4, 5, 6],
  [6, 7, 0],
  // Middle ring
  [8, 9, 10],
  [10, 11, 12],
  [12, 13, 14],
  [14, 15, 8],
  // Inner ring
  [16, 17, 18],
  [18, 19, 20],
  [20, 21, 22],
  [22, 23, 16],
  // Cross-spokes
  [1, 9, 17],
  [3, 11, 19],
  [5, 13, 21],
  [7, 15, 23],
];

const DEFAULT_RNG: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function makeLog(
  rng: RngProvider,
  emoji: string,
  message: string,
  playerId?: string,
): GameLogEntry {
  return {
    id: `morris-${rng.now()}-${Math.floor(rng.nextFloat() * 1_000_000)}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
}

function appendLogs(
  logs: readonly GameLogEntry[],
  entry: GameLogEntry,
): readonly GameLogEntry[] {
  const next = [...logs, entry];
  return next.length > 36 ? next.slice(next.length - 36) : next;
}

export function isValidMorrisNode(node: number): boolean {
  return Number.isInteger(node) && node >= 0 && node < MORRIS_NODE_COUNT;
}

export function getMorrisOpponentSide(side: NineMenMorrisSide): NineMenMorrisSide {
  return side === 0 ? 1 : 0;
}

export function getMorrisNodeLabel(node: number): string {
  return MORRIS_NODE_COORDS[node]?.label ?? `#${node}`;
}

export function getNineMenMorrisPlayer(
  state: NineMenMorrisState,
  playerId: string,
): NineMenMorrisPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getNineMenMorrisCurrentPlayer(
  state: NineMenMorrisState,
): NineMenMorrisPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function countMorrisSideOnBoard(
  board: readonly (NineMenMorrisSide | null)[],
  side: NineMenMorrisSide,
): number {
  let count = 0;
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === side) count += 1;
  }
  return count;
}

export function getMillsContainingNode(
  board: readonly (NineMenMorrisSide | null)[],
  node: number,
  side: NineMenMorrisSide,
): (readonly [number, number, number])[] {
  const formed: (readonly [number, number, number])[] = [];
  for (let i = 0; i < MORRIS_MILLS.length; i += 1) {
    const line = MORRIS_MILLS[i];
    if (line[0] !== node && line[1] !== node && line[2] !== node) continue;
    if (board[line[0]] === side && board[line[1]] === side && board[line[2]] === side) {
      formed.push(line);
    }
  }
  return formed;
}

export function getAllSideMills(
  board: readonly (NineMenMorrisSide | null)[],
  side: NineMenMorrisSide,
): (readonly [number, number, number])[] {
  const formed: (readonly [number, number, number])[] = [];
  for (let i = 0; i < MORRIS_MILLS.length; i += 1) {
    const line = MORRIS_MILLS[i];
    if (board[line[0]] === side && board[line[1]] === side && board[line[2]] === side) {
      formed.push(line);
    }
  }
  return formed;
}

export function isNodeInMorrisMill(
  board: readonly (NineMenMorrisSide | null)[],
  node: number,
  side: NineMenMorrisSide,
): boolean {
  return getMillsContainingNode(board, node, side).length > 0;
}

/**
 * Returns all opponent nodes legally capturable when a mill is formed:
 * - Prefer non-mill opponent pieces strictly.
 * - Only if EVERY opponent piece on board belongs to a completed mill may any opponent piece be captured.
 */
export function getLegalMorrisCaptureNodes(
  board: readonly (NineMenMorrisSide | null)[],
  opponentSide: NineMenMorrisSide,
): number[] {
  const allOpponent: number[] = [];
  const outsideMills: number[] = [];

  for (let i = 0; i < MORRIS_NODE_COUNT; i += 1) {
    if (board[i] !== opponentSide) continue;
    allOpponent.push(i);
    if (!isNodeInMorrisMill(board, i, opponentSide)) {
      outsideMills.push(i);
    }
  }

  return outsideMills.length > 0 ? outsideMills : allOpponent;
}

export function isSideFlying(
  player: Pick<NineMenMorrisPlayer, 'piecesToPlace' | 'piecesOnBoard'>,
  allowFlying = true,
): boolean {
  return (
    allowFlying &&
    player.piecesToPlace === 0 &&
    player.piecesOnBoard === MORRIS_FLYING_THRESHOLD
  );
}

/**
 * Returns all legal destination nodes from a given `from` node during the `'moving'` stage.
 */
export function getLegalMorrisDestinationsFrom(
  board: readonly (NineMenMorrisSide | null)[],
  from: number,
  side: NineMenMorrisSide,
  canFly: boolean,
): number[] {
  if (!isValidMorrisNode(from) || board[from] !== side) return [];

  const destinations: number[] = [];
  if (canFly) {
    for (let to = 0; to < MORRIS_NODE_COUNT; to += 1) {
      if (board[to] === null) destinations.push(to);
    }
    return destinations;
  }

  const neighbors = MORRIS_ADJACENCY[from];
  for (let i = 0; i < neighbors.length; i += 1) {
    const to = neighbors[i];
    if (board[to] === null) destinations.push(to);
  }
  return destinations;
}

/**
 * Returns all legal move pairs for a player in the `'moving'` stage.
 */
export function getLegalMorrisMovePairs(
  board: readonly (NineMenMorrisSide | null)[],
  side: NineMenMorrisSide,
  canFly: boolean,
): NineMenMorrisMovePair[] {
  const moves: NineMenMorrisMovePair[] = [];
  for (let from = 0; from < MORRIS_NODE_COUNT; from += 1) {
    if (board[from] !== side) continue;
    const dests = getLegalMorrisDestinationsFrom(board, from, side, canFly);
    for (let j = 0; j < dests.length; j += 1) {
      moves.push({ from, to: dests[j], isFly: canFly });
    }
  }
  return moves;
}

export function createInitialNineMenMorrisState(
  playerInputs: readonly NineMenMorrisPlayerInput[],
  settings?: Partial<NineMenMorrisSettings>,
  rng: RngProvider = DEFAULT_RNG,
): NineMenMorrisState {
  const safeInputs: NineMenMorrisPlayerInput[] =
    playerInputs.length >= 2
      ? [playerInputs[0], playerInputs[1]]
      : [
          playerInputs[0] ?? {
            id: 'p1',
            name: 'Người chơi 1',
            avatarId: 'bear',
            isBot: false,
          },
          {
            id: 'bot-morris',
            name: 'Bot Cờ Chín Quân',
            avatarId: 'cat',
            isBot: true,
          },
        ];

  const resolvedSettings: Required<NineMenMorrisSettings> = {
    allowFlying: settings?.allowFlying ?? DEFAULT_NINE_MEN_MORRIS_SETTINGS.allowFlying ?? true,
  };

  const players: NineMenMorrisPlayer[] = safeInputs.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    isBot: p.isBot,
    side: (idx === 0 ? 0 : 1) as NineMenMorrisSide,
    piecesToPlace: MORRIS_PIECES_PER_PLAYER,
    piecesOnBoard: 0,
    capturesScored: 0,
    millsFormed: 0,
  }));

  const starter = players[0];

  return {
    phase: 'playing',
    turnStage: 'placing',
    players,
    currentPlayerIndex: 0,
    board: Array<NineMenMorrisSide | null>(MORRIS_NODE_COUNT).fill(null),
    settings: resolvedSettings,
    turnCount: 0,
    movesWithoutCapture: 0,
    activeMillLines: [],
    lastMove: null,
    lastBanner: null,
    statusText: `${starter.name} đặt viên ngọc đầu tiên (còn 9 quân)!`,
    winnerId: null,
    winReason: null,
    logs: [
      makeLog(
        rng,
        '🔷',
        `Trận Cờ Chín Quân bắt đầu! ${starter.name} (Hồng) đi trước.`,
        starter.id,
      ),
    ],
  };
}

function finalizeTurnAdvance(
  state: NineMenMorrisState,
  nextBoard: readonly (NineMenMorrisSide | null)[],
  nextPlayers: readonly NineMenMorrisPlayer[],
  nextMovesWithoutCapture: number,
  lastMove: NineMenMorrisLastMove,
  banner: string | null,
  activeMillLines: readonly (readonly [number, number, number])[],
  nextLogs: readonly GameLogEntry[],
  rng: RngProvider,
): NineMenMorrisState {
  const actorIndex = state.currentPlayerIndex;
  const nextIndex = actorIndex === 0 ? 1 : 0;
  const actor = nextPlayers[actorIndex];
  const opponent = nextPlayers[nextIndex];
  const nextTurnCount = state.turnCount + 1;

  // Victory Check 1: Opponent has finished placing and dropped to <= 2 pieces
  if (opponent.piecesToPlace === 0 && opponent.piecesOnBoard <= 2) {
    const winMsg = `👑 ${actor.name} thắng tuyệt đối! ${opponent.name} chỉ còn ${opponent.piecesOnBoard} quân!`;
    return {
      ...state,
      phase: 'game_over',
      turnStage: 'moving',
      players: nextPlayers,
      currentPlayerIndex: actorIndex,
      board: nextBoard,
      turnCount: nextTurnCount,
      movesWithoutCapture: nextMovesWithoutCapture,
      activeMillLines,
      lastMove,
      lastBanner: `👑 ${actor.name.toUpperCase()} CHIẾN THẮNG!`,
      statusText: winMsg,
      winnerId: actor.id,
      winReason: 'reduced_to_two',
      logs: appendLogs(nextLogs, makeLog(rng, '👑', winMsg, actor.id)),
    };
  }

  // Victory Check 2: Opponent has finished placing and is completely trapped (0 legal moves)
  if (opponent.piecesToPlace === 0) {
    const oppCanFly = isSideFlying(opponent, state.settings.allowFlying);
    const oppMoves = getLegalMorrisMovePairs(nextBoard, opponent.side, oppCanFly);
    if (oppMoves.length === 0) {
      const winMsg = `👑 ${actor.name} thắng bằng thế KHÓA QUÂN! ${opponent.name} hết nước đi!`;
      return {
        ...state,
        phase: 'game_over',
        turnStage: 'moving',
        players: nextPlayers,
        currentPlayerIndex: actorIndex,
        board: nextBoard,
        turnCount: nextTurnCount,
        movesWithoutCapture: nextMovesWithoutCapture,
        activeMillLines,
        lastMove,
        lastBanner: '🔒 KHÓA QUÂN TUYỆT ĐỐI!',
        statusText: winMsg,
        winnerId: actor.id,
        winReason: 'no_legal_moves',
        logs: appendLogs(nextLogs, makeLog(rng, '👑', winMsg, actor.id)),
      };
    }
  }

  // Anti-stall 50-ply no-capture tournament tiebreak (after placing ends)
  if (
    actor.piecesToPlace === 0 &&
    opponent.piecesToPlace === 0 &&
    nextMovesWithoutCapture >= MORRIS_NO_CAPTURE_LIMIT
  ) {
    const p0 = nextPlayers[0];
    const p1 = nextPlayers[1];
    const p0Mobility = getLegalMorrisMovePairs(
      nextBoard,
      p0.side,
      isSideFlying(p0, state.settings.allowFlying),
    ).length;
    const p1Mobility = getLegalMorrisMovePairs(
      nextBoard,
      p1.side,
      isSideFlying(p1, state.settings.allowFlying),
    ).length;

    const p0Score =
      p0.piecesOnBoard * 1000 +
      p0.capturesScored * 100 +
      p0.millsFormed * 25 +
      p0Mobility;
    const p1Score =
      p1.piecesOnBoard * 1000 +
      p1.capturesScored * 100 +
      p1.millsFormed * 25 +
      p1Mobility;

    const winner = p0Score >= p1Score ? p0 : p1;
    const winMsg = `👑 Hết ${MORRIS_NO_CAPTURE_LIMIT} nước không bắt quân — ${winner.name} thắng điểm ưu thế (${winner.piecesOnBoard} quân)!`;
    return {
      ...state,
      phase: 'game_over',
      turnStage: 'moving',
      players: nextPlayers,
      currentPlayerIndex: winner.side,
      board: nextBoard,
      turnCount: nextTurnCount,
      movesWithoutCapture: nextMovesWithoutCapture,
      activeMillLines: [],
      lastMove,
      lastBanner: `👑 ${winner.name.toUpperCase()} THẮNG ƯU THẾ!`,
      statusText: winMsg,
      winnerId: winner.id,
      winReason: 'turn_limit_tiebreak',
      logs: appendLogs(nextLogs, makeLog(rng, '👑', winMsg, winner.id)),
    };
  }

  const nextStage = opponent.piecesToPlace > 0 ? 'placing' : 'moving';
  const oppFlying = isSideFlying(opponent, state.settings.allowFlying);
  const nextStatus =
    nextStage === 'placing'
      ? `Lượt ${opponent.name}: Đặt ngọc lên bàn (còn ${opponent.piecesToPlace} quân)`
      : oppFlying
        ? `✨ ${opponent.name} BAY TỰ DO (3 quân) — nhảy tới bất kỳ ô trống nào!`
        : `Lượt ${opponent.name}: Di chuyển 1 quân sang ô kề trống`;

  const flyingBanner =
    !banner && nextStage === 'moving' && oppFlying ? '✨ BAY TỰ DO (3 QUÂN)!' : banner;

  return {
    ...state,
    phase: 'playing',
    turnStage: nextStage,
    players: nextPlayers,
    currentPlayerIndex: nextIndex,
    board: nextBoard,
    turnCount: nextTurnCount,
    movesWithoutCapture: nextMovesWithoutCapture,
    activeMillLines,
    lastMove,
    lastBanner: flyingBanner,
    statusText: nextStatus,
    winnerId: null,
    winReason: null,
    logs: nextLogs,
  };
}

export function applyNineMenMorrisAction(
  state: NineMenMorrisState,
  action: NineMenMorrisAction,
  rng: RngProvider = DEFAULT_RNG,
): NineMenMorrisActionResult {
  if (action.type === 'REMATCH') {
    const fresh = createInitialNineMenMorrisState(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
      })),
      state.settings,
      rng,
    );
    return { state: fresh };
  }

  if (state.phase !== 'playing') {
    return { state, error: 'Trận đấu đã kết thúc.' };
  }

  const currentPlayer = getNineMenMorrisCurrentPlayer(state);
  if (action.playerId !== currentPlayer.id) {
    return { state, error: 'Chưa tới lượt của bạn.' };
  }

  const opponentSide = getMorrisOpponentSide(currentPlayer.side);

  // 1. PLACE_PIECE (Stage 1)
  if (action.type === 'PLACE_PIECE') {
    if (state.turnStage !== 'placing' || currentPlayer.piecesToPlace <= 0) {
      return { state, error: 'Hiện không ở giai đoạn đặt quân.' };
    }
    if (!isValidMorrisNode(action.node)) {
      return { state, error: 'Vị trí nút không hợp lệ.' };
    }
    if (state.board[action.node] !== null) {
      return { state, error: 'Ô này đã có quân cờ.' };
    }

    const nextBoard = [...state.board];
    nextBoard[action.node] = currentPlayer.side;

    const formedMills = getMillsContainingNode(nextBoard, action.node, currentPlayer.side);
    const capturable =
      formedMills.length > 0 ? getLegalMorrisCaptureNodes(nextBoard, opponentSide) : [];
    const triggersCapture = formedMills.length > 0 && capturable.length > 0;

    const nextPlayers = state.players.map((p, idx) =>
      idx === state.currentPlayerIndex
        ? {
            ...p,
            piecesToPlace: p.piecesToPlace - 1,
            piecesOnBoard: p.piecesOnBoard + 1,
            millsFormed: p.millsFormed + formedMills.length,
          }
        : p,
    );

    const nodeLabel = getMorrisNodeLabel(action.node);
    const lastMove: NineMenMorrisLastMove = {
      playerId: currentPlayer.id,
      side: currentPlayer.side,
      kind: 'place',
      to: action.node,
      formedMill: formedMills.length > 0,
    };

    const nextLogs = appendLogs(
      state.logs,
      makeLog(
        rng,
        triggersCapture ? '⚡' : '💎',
        triggersCapture
          ? `${currentPlayer.name} đặt quân vào ${nodeLabel} — LẬP CỐI XAY! Chọn bắt 1 quân địch!`
          : `${currentPlayer.name} đặt quân vào ô ${nodeLabel}.`,
        currentPlayer.id,
      ),
    );

    if (triggersCapture) {
      return {
        state: {
          ...state,
          turnStage: 'capturing',
          players: nextPlayers,
          board: nextBoard,
          movesWithoutCapture: 0,
          activeMillLines: formedMills,
          lastMove,
          lastBanner: '⚡ CỐI XAY! BẮT 1 QUÂN!',
          statusText: `⚡ ${currentPlayer.name} lập Cối Xay! Hãy chọn 1 quân đối thủ để bắt!`,
          logs: nextLogs,
        },
      };
    }

    return {
      state: finalizeTurnAdvance(
        state,
        nextBoard,
        nextPlayers,
        0,
        lastMove,
        null,
        [],
        nextLogs,
        rng,
      ),
    };
  }

  // 2. MOVE_PIECE (Stage 2: Slide or Flying at 3 pieces)
  if (action.type === 'MOVE_PIECE') {
    if (state.turnStage !== 'moving' || currentPlayer.piecesToPlace > 0) {
      return { state, error: 'Hiện không ở giai đoạn di chuyển quân.' };
    }
    if (!isValidMorrisNode(action.from) || !isValidMorrisNode(action.to)) {
      return { state, error: 'Tọa độ di chuyển không hợp lệ.' };
    }
    if (action.from === action.to) {
      return { state, error: 'Phải di chuyển sang một ô khác.' };
    }
    if (state.board[action.from] !== currentPlayer.side) {
      return { state, error: 'Ô xuất phát không có quân của bạn.' };
    }
    if (state.board[action.to] !== null) {
      return { state, error: 'Ô đích đã có quân cờ.' };
    }

    const canFly = isSideFlying(currentPlayer, state.settings.allowFlying);
    if (!canFly && !MORRIS_ADJACENCY[action.from].includes(action.to)) {
      return { state, error: 'Chỉ được đi sang ô nối kề cạnh (còn > 3 quân).' };
    }

    const nextBoard = [...state.board];
    nextBoard[action.from] = null;
    nextBoard[action.to] = currentPlayer.side;

    const formedMills = getMillsContainingNode(nextBoard, action.to, currentPlayer.side);
    const capturable =
      formedMills.length > 0 ? getLegalMorrisCaptureNodes(nextBoard, opponentSide) : [];
    const triggersCapture = formedMills.length > 0 && capturable.length > 0;

    const nextPlayers = state.players.map((p, idx) =>
      idx === state.currentPlayerIndex
        ? {
            ...p,
            millsFormed: p.millsFormed + formedMills.length,
          }
        : p,
    );

    const fromLabel = getMorrisNodeLabel(action.from);
    const toLabel = getMorrisNodeLabel(action.to);
    const lastMove: NineMenMorrisLastMove = {
      playerId: currentPlayer.id,
      side: currentPlayer.side,
      kind: canFly ? 'fly' : 'move',
      from: action.from,
      to: action.to,
      formedMill: formedMills.length > 0,
    };

    const nextLogs = appendLogs(
      state.logs,
      makeLog(
        rng,
        triggersCapture ? '⚡' : canFly ? '✨' : '🔄',
        triggersCapture
          ? `${currentPlayer.name} ${canFly ? 'bay' : 'đi'} ${fromLabel} → ${toLabel} — LẬP CỐI XAY! Bắt 1 quân địch!`
          : `${currentPlayer.name} ${canFly ? 'bay' : 'đi'} ${fromLabel} → ${toLabel}.`,
        currentPlayer.id,
      ),
    );

    if (triggersCapture) {
      return {
        state: {
          ...state,
          turnStage: 'capturing',
          players: nextPlayers,
          board: nextBoard,
          movesWithoutCapture: 0,
          activeMillLines: formedMills,
          lastMove,
          lastBanner: '⚡ CỐI XAY! BẮT 1 QUÂN!',
          statusText: `⚡ ${currentPlayer.name} lập Cối Xay! Chọn 1 quân đối thủ để loại bỏ!`,
          logs: nextLogs,
        },
      };
    }

    return {
      state: finalizeTurnAdvance(
        state,
        nextBoard,
        nextPlayers,
        state.movesWithoutCapture + 1,
        lastMove,
        null,
        [],
        nextLogs,
        rng,
      ),
    };
  }

  // 3. CAPTURE_PIECE (After forming a Mill)
  if (action.type === 'CAPTURE_PIECE') {
    if (state.turnStage !== 'capturing') {
      return { state, error: 'Hiện không có quyền bắt quân.' };
    }
    if (!isValidMorrisNode(action.node)) {
      return { state, error: 'Vị trí bắt quân không hợp lệ.' };
    }
    if (state.board[action.node] !== opponentSide) {
      return { state, error: 'Phải chọn bắt quân của đối thủ.' };
    }

    const legalCaptures = getLegalMorrisCaptureNodes(state.board, opponentSide);
    if (!legalCaptures.includes(action.node)) {
      return {
        state,
        error: 'Không thể bắt quân đang trong Cối Xay khi đối thủ còn quân lẻ ngoài Cối Xay!',
      };
    }

    const nextBoard = [...state.board];
    nextBoard[action.node] = null;

    const nextPlayers = state.players.map((p) => {
      if (p.id === currentPlayer.id) {
        return { ...p, capturesScored: p.capturesScored + 1 };
      }
      return { ...p, piecesOnBoard: Math.max(0, p.piecesOnBoard - 1) };
    });

    const nodeLabel = getMorrisNodeLabel(action.node);
    const lastMove: NineMenMorrisLastMove = {
      playerId: currentPlayer.id,
      side: currentPlayer.side,
      kind: 'capture',
      to: action.node,
      formedMill: false,
    };

    const nextLogs = appendLogs(
      state.logs,
      makeLog(
        rng,
        '💥',
        `${currentPlayer.name} bắt gọn quân đối thủ tại ô ${nodeLabel}!`,
        currentPlayer.id,
      ),
    );

    return {
      state: finalizeTurnAdvance(
        state,
        nextBoard,
        nextPlayers,
        0,
        lastMove,
        '💥 BẮT QUÂN THÀNH CÔNG!',
        state.activeMillLines,
        nextLogs,
        rng,
      ),
    };
  }

  return { state, error: 'Hành động không hợp lệ.' };
}
