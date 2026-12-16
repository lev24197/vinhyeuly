import {
  DEFAULT_MINIGO_SETTINGS,
  MINIGO_BOARD_SIZE,
  MINIGO_KOMI,
  MINIGO_MAX_MOVES,
  type GameLogEntry,
  type MiniGoAction,
  type MiniGoActionResult,
  type MiniGoCreatePlayerInput,
  type MiniGoGroup,
  type MiniGoPhase,
  type MiniGoPlayer,
  type MiniGoScoringSummary,
  type MiniGoSettings,
  type MiniGoSide,
  type MiniGoState,
  type MiniGoStone,
} from './types.js';

const MAX_LOGS = 40;
const PLAYER_COLORS: readonly [string, string] = ['#18181B', '#F8FAFC'];
const COL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'] as const;

export function miniGoCoordToIndex(row: number, col: number, size = MINIGO_BOARD_SIZE): number {
  return row * size + col;
}

export function miniGoIndexToCoord(
  index: number,
  size = MINIGO_BOARD_SIZE
): { row: number; col: number } {
  return {
    row: Math.floor(index / size),
    col: index % size,
  };
}

export function formatMiniGoCoord(index: number, size = MINIGO_BOARD_SIZE): string {
  const { row, col } = miniGoIndexToCoord(index, size);
  const letter = COL_LETTERS[col] ?? String.fromCharCode(65 + col);
  return `${letter}${size - row}`;
}

export function getMiniGoNeighbors(index: number, size = MINIGO_BOARD_SIZE): number[] {
  const row = Math.floor(index / size);
  const col = index % size;
  const out: number[] = [];
  if (row > 0) out.push((row - 1) * size + col);
  if (row < size - 1) out.push((row + 1) * size + col);
  if (col > 0) out.push(row * size + (col - 1));
  if (col < size - 1) out.push(row * size + (col + 1));
  return out;
}

export function serializeMiniGoBoard(board: readonly MiniGoStone[]): string {
  let s = '';
  for (let i = 0; i < board.length; i += 1) {
    const v = board[i];
    s += v === 0 ? '0' : v === 1 ? '1' : '.';
  }
  return s;
}

/**
 * Flood-fills the connected stone group at `startIndex` and collects all unique liberties.
 */
export function getMiniGoGroup(
  board: readonly MiniGoStone[],
  startIndex: number,
  size = MINIGO_BOARD_SIZE
): MiniGoGroup | null {
  const color = board[startIndex];
  if (color === null || color === undefined) return null;

  const visited = new Uint8Array(board.length);
  const libertySeen = new Uint8Array(board.length);
  const stones: number[] = [];
  const liberties: number[] = [];
  const queue: number[] = [startIndex];
  visited[startIndex] = 1;

  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    stones.push(cur);
    const neighbors = getMiniGoNeighbors(cur, size);
    for (let k = 0; k < neighbors.length; k += 1) {
      const nb = neighbors[k];
      const nbVal = board[nb];
      if (nbVal === null) {
        if (!libertySeen[nb]) {
          libertySeen[nb] = 1;
          liberties.push(nb);
        }
      } else if (nbVal === color && !visited[nb]) {
        visited[nb] = 1;
        queue.push(nb);
      }
    }
  }

  return { color, stones, liberties };
}

export interface MiniGoPlacementCheck {
  ok: boolean;
  reason?: 'bounds' | 'occupied' | 'suicide' | 'ko';
  error?: string;
  board?: MiniGoStone[];
  boardHash?: string;
  capturedIndices?: number[];
  ownLiberties?: number;
}

/**
 * Simulates placing a stone at `index` with authentic Go captures,
 * strict suicide prevention, and Simple Ko repetition ban.
 */
export function simulateMiniGoPlacement(
  board: readonly MiniGoStone[],
  index: number,
  side: MiniGoSide,
  previousBoardHash: string | null,
  size = MINIGO_BOARD_SIZE
): MiniGoPlacementCheck {
  const total = size * size;
  if (!Number.isInteger(index) || index < 0 || index >= total) {
    return { ok: false, reason: 'bounds', error: 'Giao điểm nằm ngoài bàn cờ 9×9!' };
  }
  if (board[index] !== null) {
    return { ok: false, reason: 'occupied', error: 'Giao điểm này đã có quân!' };
  }

  const next = [...board];
  next[index] = side;

  const oppSide: MiniGoSide = side === 0 ? 1 : 0;
  const capturedSet = new Set<number>();
  const neighbors = getMiniGoNeighbors(index, size);

  // 1. Check orthogonal enemy groups for zero liberties -> capture!
  for (let k = 0; k < neighbors.length; k += 1) {
    const nb = neighbors[k];
    if (next[nb] !== oppSide || capturedSet.has(nb)) continue;
    const oppGroup = getMiniGoGroup(next, nb, size);
    if (oppGroup && oppGroup.liberties.length === 0) {
      for (let i = 0; i < oppGroup.stones.length; i += 1) {
        const sIdx = oppGroup.stones[i];
        capturedSet.add(sIdx);
        next[sIdx] = null;
      }
    }
  }

  // 2. Strict suicide prevention (unless enemy stones were captured)
  const ownGroup = getMiniGoGroup(next, index, size);
  const ownLiberties = ownGroup ? ownGroup.liberties.length : 0;
  if (ownLiberties === 0) {
    return {
      ok: false,
      reason: 'suicide',
      error: 'Không được đi nước tự sát (0 khí)!',
    };
  }

  // 3. Simple Ko rule: cannot immediately recreate the previous board position
  const nextHash = serializeMiniGoBoard(next);
  if (previousBoardHash !== null && nextHash === previousBoardHash) {
    return {
      ok: false,
      reason: 'ko',
      error: 'Vi phạm luật Cướp Cờ (Ko) — Hãy đi chỗ khác trước!',
    };
  }

  return {
    ok: true,
    board: next,
    boardHash: nextHash,
    capturedIndices: Array.from(capturedSet),
    ownLiberties,
  };
}

export function getLegalMiniGoMoves(
  board: readonly MiniGoStone[],
  side: MiniGoSide,
  previousBoardHash: string | null,
  size = MINIGO_BOARD_SIZE
): number[] {
  const legal: number[] = [];
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] !== null) continue;
    if (simulateMiniGoPlacement(board, i, side, previousBoardHash, size).ok) {
      legal.push(i);
    }
  }
  return legal;
}

/**
 * Exact Chinese Area Scoring:
 *   Total = (stones of color on board) + (strictly-enclosed empty intersections)
 *   White receives `komi` (default 5.5) -> fractional .5 makes ties impossible!
 */
export function computeMiniGoAreaScore(
  board: readonly MiniGoStone[],
  komi = MINIGO_KOMI,
  size = MINIGO_BOARD_SIZE
): MiniGoScoringSummary {
  const total = size * size;
  let blackStones = 0;
  let whiteStones = 0;
  let blackTerritory = 0;
  let whiteTerritory = 0;
  const territoryOwner: MiniGoStone[] = new Array<MiniGoStone>(total).fill(null);
  const visited = new Uint8Array(total);

  for (let i = 0; i < total; i += 1) {
    if (board[i] === 0) blackStones += 1;
    else if (board[i] === 1) whiteStones += 1;
  }

  for (let i = 0; i < total; i += 1) {
    if (board[i] !== null || visited[i]) continue;

    const region: number[] = [];
    const queue: number[] = [i];
    visited[i] = 1;
    let touchesBlack = false;
    let touchesWhite = false;

    for (let head = 0; head < queue.length; head += 1) {
      const cur = queue[head];
      region.push(cur);
      const nbs = getMiniGoNeighbors(cur, size);
      for (let k = 0; k < nbs.length; k += 1) {
        const nb = nbs[k];
        const v = board[nb];
        if (v === 0) {
          touchesBlack = true;
        } else if (v === 1) {
          touchesWhite = true;
        } else if (!visited[nb]) {
          visited[nb] = 1;
          queue.push(nb);
        }
      }
    }

    if (touchesBlack && !touchesWhite) {
      blackTerritory += region.length;
      for (let r = 0; r < region.length; r += 1) {
        territoryOwner[region[r]] = 0;
      }
    } else if (touchesWhite && !touchesBlack) {
      whiteTerritory += region.length;
      for (let r = 0; r < region.length; r += 1) {
        territoryOwner[region[r]] = 1;
      }
    }
  }

  const blackTotal = blackStones + blackTerritory;
  const whiteTotal = whiteStones + whiteTerritory + komi;
  const winnerSide: MiniGoSide = blackTotal > whiteTotal ? 0 : 1;

  return {
    blackStones,
    whiteStones,
    blackTerritory,
    whiteTerritory,
    komi,
    blackTotal,
    whiteTotal,
    winnerSide,
    territoryOwner,
  };
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `minigo-${timestamp}-${Math.floor(Math.random() * 100000)}`,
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

function normalizePlayers(inputs: MiniGoCreatePlayerInput[]): MiniGoPlayer[] {
  const trimmed = inputs.slice(0, 2);
  while (trimmed.length < 2) {
    const idx = trimmed.length;
    trimmed.push({
      id: `minigo-bot-${idx + 1}`,
      name: idx === 0 ? 'Bé Gấu' : 'Bot Kỳ Thủ',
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
    side: (idx === 0 ? 0 : 1) as MiniGoSide,
    captures: 0,
    score: 0,
  }));
}

function syncScores(players: MiniGoPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) out[p.id] = p.score;
  return out;
}

export function createInitialMiniGoState(
  playerInputs: MiniGoCreatePlayerInput[],
  settings?: Partial<MiniGoSettings>
): MiniGoState {
  const size =
    typeof settings?.boardSize === 'number' && settings.boardSize === MINIGO_BOARD_SIZE
      ? settings.boardSize
      : DEFAULT_MINIGO_SETTINGS.boardSize;
  const komi =
    typeof settings?.komi === 'number' && Number.isFinite(settings.komi)
      ? settings.komi
      : DEFAULT_MINIGO_SETTINGS.komi;

  const players = normalizePlayers(playerInputs);
  const matchWins: Record<string, number> = {};
  for (const p of players) matchWins[p.id] = 0;

  const ts = Date.now();
  const statusText = `⚫ Lượt ${players[0].name} (Quân Đen đi trước · Komi Trắng +${komi})`;

  return {
    phase: 'playing',
    settings: { boardSize: size, komi },
    size,
    komi,
    board: new Array<MiniGoStone>(size * size).fill(null),
    previousBoardHash: null,
    currentPlayerIndex: 0,
    players,
    scores: syncScores(players),
    matchWins,
    roundNumber: 1,
    moveCount: 0,
    consecutivePasses: 0,
    lastMoveIndex: null,
    lastMoveType: null,
    lastCapturedIndices: [],
    lastActorId: null,
    lastEventSeq: 0,
    finalScoring: null,
    winnerId: null,
    winReason: null,
    statusText,
    logs: [makeLog(statusText, '⚫', ts, players[0].id)],
    updatedAt: ts,
  };
}

function finalizeWithAreaScoring(
  state: MiniGoState,
  board: MiniGoStone[],
  players: MiniGoPlayer[],
  moveCount: number,
  consecutivePasses: number,
  lastMoveIndex: number | null,
  lastMoveType: 'place' | 'pass',
  lastCapturedIndices: number[],
  actorId: string,
  reasonPrefix: string,
  ts: number
): MiniGoState {
  const scoring = computeMiniGoAreaScore(board, state.komi, state.size);
  const scoredPlayers: MiniGoPlayer[] = players.map((p, idx) => ({
    ...p,
    score: idx === 0 ? scoring.blackTotal : scoring.whiteTotal,
  }));
  const winner = scoredPlayers[scoring.winnerSide];
  const nextMatchWins = { ...state.matchWins };
  nextMatchWins[winner.id] = (nextMatchWins[winner.id] ?? 0) + 1;

  const margin = Math.abs(scoring.blackTotal - scoring.whiteTotal);
  const winReason = `${reasonPrefix} ${winner.name} thắng ${scoring.blackTotal}–${scoring.whiteTotal} (hơn ${margin} đất)!`;
  const statusText = `🏆 ${winReason}`;

  return {
    ...state,
    phase: 'game_over',
    board,
    previousBoardHash: null,
    players: scoredPlayers,
    scores: syncScores(scoredPlayers),
    matchWins: nextMatchWins,
    moveCount,
    consecutivePasses,
    lastMoveIndex,
    lastMoveType,
    lastCapturedIndices,
    lastActorId: actorId,
    lastEventSeq: state.lastEventSeq + 1,
    finalScoring: scoring,
    winnerId: winner.id,
    winReason,
    statusText,
    logs: appendLog(state.logs, makeLog(statusText, '🏆', ts, winner.id)),
    updatedAt: ts,
  };
}

export function applyMiniGoAction(
  state: MiniGoState,
  action: MiniGoAction
): MiniGoActionResult {
  const ts = Date.now();

  switch (action.type) {
    case 'PLACE_STONE': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Cờ Vây đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const activePlayer = state.players[activeSide];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }

      const check = simulateMiniGoPlacement(
        state.board,
        action.index,
        activeSide,
        state.previousBoardHash,
        state.size
      );
      if (!check.ok || !check.board) {
        return { ok: false, state, error: check.error ?? 'Nước đi không hợp lệ!' };
      }

      const captured = check.capturedIndices ?? [];
      const nextMoveCount = state.moveCount + 1;
      const nextPlayers: MiniGoPlayer[] = state.players.map((p, idx) => ({
        ...p,
        captures: idx === activeSide ? p.captures + captured.length : p.captures,
      }));

      // Safety cap to guarantee finite termination in extreme scenarios
      if (nextMoveCount >= MINIGO_MAX_MOVES) {
        return {
          ok: true,
          state: finalizeWithAreaScoring(
            state,
            check.board,
            nextPlayers,
            nextMoveCount,
            0,
            action.index,
            'place',
            captured,
            activePlayer.id,
            `Đủ ${MINIGO_MAX_MOVES} nước — Tính đất:`,
            ts
          ),
        };
      }

      const nextSide: MiniGoSide = activeSide === 0 ? 1 : 0;
      const nextPlayer = nextPlayers[nextSide];
      const coordLabel = formatMiniGoCoord(action.index, state.size);
      const stoneIcon = activeSide === 0 ? '⚫' : '⚪';
      const nextIcon = nextSide === 0 ? '⚫' : '⚪';

      const statusText =
        captured.length > 0
          ? `💥 ${activePlayer.name} đặt ${coordLabel} bắt ${captured.length} quân! Lượt ${nextIcon} ${nextPlayer.name}`
          : `${stoneIcon} ${activePlayer.name} đặt ${coordLabel} · Lượt ${nextIcon} ${nextPlayer.name}`;

      // Record board hash BEFORE this move as the Simple Ko ban for the immediately following ply
      const nextPreviousHash = serializeMiniGoBoard(state.board);
      const nextPhase: MiniGoPhase = 'playing';

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          board: check.board,
          previousBoardHash: nextPreviousHash,
          currentPlayerIndex: nextSide,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          moveCount: nextMoveCount,
          consecutivePasses: 0,
          lastMoveIndex: action.index,
          lastMoveType: 'place',
          lastCapturedIndices: captured,
          lastActorId: activePlayer.id,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(
            state.logs,
            makeLog(statusText, captured.length > 0 ? '💥' : stoneIcon, ts, activePlayer.id)
          ),
          updatedAt: ts,
        },
      };
    }

    case 'PASS': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Cờ Vây đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const activePlayer = state.players[activeSide];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }

      const nextPasses = state.consecutivePasses + 1;
      const nextMoveCount = state.moveCount + 1;

      if (nextPasses >= 2) {
        return {
          ok: true,
          state: finalizeWithAreaScoring(
            state,
            [...state.board],
            state.players,
            nextMoveCount,
            nextPasses,
            null,
            'pass',
            [],
            activePlayer.id,
            'Cả hai bên bỏ lượt — Tính đất:',
            ts
          ),
        };
      }

      const nextSide: MiniGoSide = activeSide === 0 ? 1 : 0;
      const nextPlayer = state.players[nextSide];
      const statusText = `⏭️ ${activePlayer.name} bỏ lượt · Lượt ${nextPlayer.name} (bỏ lượt tiếp sẽ tính đất)`;

      return {
        ok: true,
        state: {
          ...state,
          previousBoardHash: null, // Passing clears Simple Ko prohibition
          currentPlayerIndex: nextSide,
          moveCount: nextMoveCount,
          consecutivePasses: nextPasses,
          lastMoveIndex: null,
          lastMoveType: 'pass',
          lastCapturedIndices: [],
          lastActorId: activePlayer.id,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '⏭️', ts, activePlayer.id)),
          updatedAt: ts,
        },
      };
    }

    case 'RESIGN': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Cờ Vây đã kết thúc!' };
      }
      const resignIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (resignIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi!' };
      }
      const winnerSide: MiniGoSide = resignIdx === 0 ? 1 : 0;
      const resignPlayer = state.players[resignIdx];
      const winner = state.players[winnerSide];
      const scoring = computeMiniGoAreaScore(state.board, state.komi, state.size);

      const nextMatchWins = { ...state.matchWins };
      nextMatchWins[winner.id] = (nextMatchWins[winner.id] ?? 0) + 1;

      const winReason = `${resignPlayer.name} nhận thua — ${winner.name} chiến thắng!`;
      const statusText = `🏳️ ${winReason}`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'game_over',
          previousBoardHash: null,
          matchWins: nextMatchWins,
          lastMoveIndex: null,
          lastMoveType: 'resign',
          lastCapturedIndices: [],
          lastActorId: resignPlayer.id,
          lastEventSeq: state.lastEventSeq + 1,
          finalScoring: scoring,
          winnerId: winner.id,
          winReason,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '🏳️', ts, resignPlayer.id)),
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextRound = state.roundNumber + 1;
      const nextPlayers: MiniGoPlayer[] = state.players.map((p) => ({
        ...p,
        captures: 0,
        score: 0,
      }));
      const statusText = `⚫ Ván ${nextRound} — Lượt ${nextPlayers[0].name} (Quân Đen đi trước · Komi +${state.komi})`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          board: new Array<MiniGoStone>(state.size * state.size).fill(null),
          previousBoardHash: null,
          currentPlayerIndex: 0,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRound,
          moveCount: 0,
          consecutivePasses: 0,
          lastMoveIndex: null,
          lastMoveType: null,
          lastCapturedIndices: [],
          lastActorId: null,
          lastEventSeq: state.lastEventSeq + 1,
          finalScoring: null,
          winnerId: null,
          winReason: null,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '⚫', ts, nextPlayers[0].id)),
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động Cờ Vây không hợp lệ.' };
  }
}
