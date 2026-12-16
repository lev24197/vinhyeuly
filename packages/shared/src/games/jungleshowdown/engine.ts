import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_JUNGLE_SETTINGS,
  JUNGLE_ANIMALS,
  JUNGLE_COLS,
  JUNGLE_MAX_TURNS,
  JUNGLE_ROWS,
  type JungleAction,
  type JungleActionResult,
  type JungleMove,
  type JunglePiece,
  type JunglePlayer,
  type JungleRank,
  type JungleSettings,
  type JungleSide,
  type JungleState,
  type JungleTerrain,
  type JungleWinReason,
} from './types.js';

const ORTHOGONAL_DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

export function isInJungleBounds(row: number, col: number): boolean {
  return row >= 0 && row < JUNGLE_ROWS && col >= 0 && col < JUNGLE_COLS;
}

/**
 * Exact 9×7 Vietnamese Cờ Thú (Đấu Thú Kỳ) terrain map:
 * - Blue Den: (0, 3); Blue Traps: (0, 2), (0, 4), (1, 3)
 * - Red Den: (8, 3); Red Traps: (8, 2), (8, 4), (7, 3)
 * - Rivers: rows 3..5, cols 1..2 and cols 4..5
 */
export function getJungleTerrain(row: number, col: number): JungleTerrain {
  if (row === 0 && col === 3) return 'den_blue';
  if (row === 8 && col === 3) return 'den_red';

  if ((row === 0 && (col === 2 || col === 4)) || (row === 1 && col === 3)) {
    return 'trap_blue';
  }
  if ((row === 8 && (col === 2 || col === 4)) || (row === 7 && col === 3)) {
    return 'trap_red';
  }

  if (row >= 3 && row <= 5 && ((col >= 1 && col <= 2) || (col >= 4 && col <= 5))) {
    return 'river';
  }

  return 'land';
}

export function isJungleRiver(row: number, col: number): boolean {
  return getJungleTerrain(row, col) === 'river';
}

export function isOwnDenForSide(side: JungleSide, row: number, col: number): boolean {
  const terrain = getJungleTerrain(row, col);
  return (side === 'red' && terrain === 'den_red') || (side === 'blue' && terrain === 'den_blue');
}

export function isEnemyDenForSide(side: JungleSide, row: number, col: number): boolean {
  const terrain = getJungleTerrain(row, col);
  return (side === 'red' && terrain === 'den_blue') || (side === 'blue' && terrain === 'den_red');
}

/** True when a piece of `pieceSide` is sitting inside the OPPONENT's trap (rank drops to 0!). */
export function isPieceTrapped(pieceSide: JungleSide, row: number, col: number): boolean {
  const terrain = getJungleTerrain(row, col);
  return (
    (pieceSide === 'red' && terrain === 'trap_blue') ||
    (pieceSide === 'blue' && terrain === 'trap_red')
  );
}

/**
 * Authentic capture rules for Vietnamese Cờ Thú:
 * 1. Cannot capture friendly pieces.
 * 2. Water-Land separation: Rat in water cannot attack land pieces (incl. Elephant!),
 *    and land Rat cannot attack water Rat — captures happen land-to-land or water-to-water.
 * 3. Trap weakness: an enemy inside YOUR trap has effective rank 0 -> ANY of your pieces captures it!
 * 4. Rat (1) captures Elephant (8) land-to-land; Elephant (8) CANNOT capture Rat (1)!
 * 5. Otherwise attacker.rank >= defender.rank captures.
 */
export function canJunglePieceCapture(
  attacker: JunglePiece,
  fromRow: number,
  fromCol: number,
  defender: JunglePiece,
  toRow: number,
  toCol: number,
): boolean {
  if (attacker.side === defender.side) return false;

  const fromRiver = isJungleRiver(fromRow, fromCol);
  const toRiver = isJungleRiver(toRow, toCol);
  if (fromRiver !== toRiver) {
    return false;
  }

  // Defender standing in attacker's trap drops to effective rank 0!
  if (isPieceTrapped(defender.side, toRow, toCol)) {
    return true;
  }

  if (attacker.rank === 1 && defender.rank === 8) {
    return true;
  }
  if (attacker.rank === 8 && defender.rank === 1) {
    return false;
  }

  return attacker.rank >= defender.rank;
}

/**
 * Generates every legal move for the piece at `(row, col)`.
 */
export function getLegalJungleMoves(
  board: readonly (readonly (JunglePiece | null)[])[],
  row: number,
  col: number,
): JungleMove[] {
  if (!isInJungleBounds(row, col)) return [];
  const piece = board[row]?.[col];
  if (!piece) return [];

  const meta = JUNGLE_ANIMALS[piece.rank];
  const moves: JungleMove[] = [];

  for (const [dr, dc] of ORTHOGONAL_DIRS) {
    const nr = row + dr;
    const nc = col + dc;
    if (!isInJungleBounds(nr, nc)) continue;

    // Never enter own Den
    if (isOwnDenForSide(piece.side, nr, nc)) continue;

    const targetTerrain = getJungleTerrain(nr, nc);

    if (targetTerrain === 'river') {
      if (meta.canSwim) {
        // Rat swims step-by-step into river
        const occ = board[nr][nc];
        if (!occ) {
          moves.push({
            fromRow: row,
            fromCol: col,
            toRow: nr,
            toCol: nc,
            isCapture: false,
            isRiverJump: false,
            capturedPiece: null,
          });
        } else if (canJunglePieceCapture(piece, row, col, occ, nr, nc)) {
          moves.push({
            fromRow: row,
            fromCol: col,
            toRow: nr,
            toCol: nc,
            isCapture: true,
            isRiverJump: false,
            capturedPiece: occ,
          });
        }
      } else if (meta.canJumpRiver) {
        // Lion & Tiger leap across river unless ANY Rat occupies a water square in between!
        let jr = nr;
        let jc = nc;
        let blocked = false;
        while (isInJungleBounds(jr, jc) && isJungleRiver(jr, jc)) {
          if (board[jr][jc] !== null) {
            blocked = true;
            break;
          }
          jr += dr;
          jc += dc;
        }

        if (!blocked && isInJungleBounds(jr, jc) && !isOwnDenForSide(piece.side, jr, jc)) {
          const landing = board[jr][jc];
          if (!landing) {
            moves.push({
              fromRow: row,
              fromCol: col,
              toRow: jr,
              toCol: jc,
              isCapture: false,
              isRiverJump: true,
              capturedPiece: null,
            });
          } else if (canJunglePieceCapture(piece, row, col, landing, jr, jc)) {
            moves.push({
              fromRow: row,
              fromCol: col,
              toRow: jr,
              toCol: jc,
              isCapture: true,
              isRiverJump: true,
              capturedPiece: landing,
            });
          }
        }
      }
      continue;
    }

    // Normal adjacent non-river square (land, trap, enemy den)
    const occ = board[nr][nc];
    if (!occ) {
      moves.push({
        fromRow: row,
        fromCol: col,
        toRow: nr,
        toCol: nc,
        isCapture: false,
        isRiverJump: false,
        capturedPiece: null,
      });
    } else if (canJunglePieceCapture(piece, row, col, occ, nr, nc)) {
      moves.push({
        fromRow: row,
        fromCol: col,
        toRow: nr,
        toCol: nc,
        isCapture: true,
        isRiverJump: false,
        capturedPiece: occ,
      });
    }
  }

  return moves;
}

export function getAllLegalJungleMovesForSide(
  board: readonly (readonly (JunglePiece | null)[])[],
  side: JungleSide,
): JungleMove[] {
  const all: JungleMove[] = [];
  for (let r = 0; r < JUNGLE_ROWS; r += 1) {
    for (let c = 0; c < JUNGLE_COLS; c += 1) {
      const piece = board[r][c];
      if (piece && piece.side === side) {
        all.push(...getLegalJungleMoves(board, r, c));
      }
    }
  }
  return all;
}

/** Creates the canonical symmetric 9×7 starting board. */
export function createInitialJungleBoard(): (JunglePiece | null)[][] {
  const board: (JunglePiece | null)[][] = Array.from({ length: JUNGLE_ROWS }, () =>
    Array.from({ length: JUNGLE_COLS }, () => null),
  );

  const blueLayout: Array<[number, number, JungleRank]> = [
    [0, 0, 7], // Lion
    [0, 6, 6], // Tiger
    [1, 1, 3], // Dog
    [1, 5, 2], // Cat
    [2, 0, 1], // Rat
    [2, 2, 5], // Leopard
    [2, 4, 4], // Wolf
    [2, 6, 8], // Elephant
  ];

  for (const [r, c, rank] of blueLayout) {
    board[r][c] = { id: `blue_${rank}`, side: 'blue', rank };
    const rr = JUNGLE_ROWS - 1 - r;
    const rc = JUNGLE_COLS - 1 - c;
    board[rr][rc] = { id: `red_${rank}`, side: 'red', rank };
  }

  return board;
}

export function cloneJungleBoard(
  board: readonly (readonly (JunglePiece | null)[])[],
): (JunglePiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function countJunglePieces(
  board: readonly (readonly (JunglePiece | null)[])[],
  side: JungleSide,
): number {
  let count = 0;
  for (let r = 0; r < JUNGLE_ROWS; r += 1) {
    for (let c = 0; c < JUNGLE_COLS; c += 1) {
      if (board[r][c]?.side === side) count += 1;
    }
  }
  return count;
}

function sumMaterialScore(
  board: readonly (readonly (JunglePiece | null)[])[],
  side: JungleSide,
): number {
  const targetDenRow = side === 'red' ? 0 : 8;
  let total = 0;
  for (let r = 0; r < JUNGLE_ROWS; r += 1) {
    for (let c = 0; c < JUNGLE_COLS; c += 1) {
      const p = board[r][c];
      if (p && p.side === side) {
        const dist = Math.abs(r - targetDenRow) + Math.abs(c - 3);
        total += p.rank * 100 + (14 - dist) * 4;
      }
    }
  }
  return total;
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
    id: `jungle-${now}-${logs.length}`,
    timestamp: now,
    emoji,
    message,
    playerId,
  };
  return [entry, ...logs].slice(0, 50);
}

function makeScoresRecord(players: readonly JunglePlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.captures * 10 + p.wins * 50;
  }
  return scores;
}

export function getJunglePlayer(
  state: JungleState,
  playerId: string,
): JunglePlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getJungleCurrentPlayer(state: JungleState): JunglePlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function createInitialJungleState(
  playersInput: CreatePlayerInput[],
  settingsInput?: Partial<JungleSettings>,
  rng: RngProvider = defaultRng,
): JungleState {
  const settings: JungleSettings = {
    ...DEFAULT_JUNGLE_SETTINGS,
    ...settingsInput,
  };
  const board = createInitialJungleBoard();
  const sides: JungleSide[] = ['red', 'blue'];
  const colors = ['#e11d48', '#0284c7'];

  const players: JunglePlayer[] = playersInput.slice(0, 2).map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? colors[idx % 2],
    isBot: Boolean(p.isBot),
    side: sides[idx % 2],
    captures: 0,
    piecesLeft: 8,
    wins: 0,
  }));

  const first = players[0];

  return {
    phase: 'playing',
    settings,
    board,
    players,
    currentPlayerIndex: 0,
    turnCount: 0,
    lastMove: null,
    capturedByRed: [],
    capturedByBlue: [],
    scores: makeScoresRecord(players),
    lastBanner: null,
    winnerId: null,
    winReason: null,
    statusText: first
      ? `Lượt ${first.name} (Quân Đỏ) — Chọn thú ra trận!`
      : 'Bắt đầu Cờ Thú Việt Nam!',
    logs: appendLog([], '🦁', 'Khai chiến Cờ Thú Việt Nam (Đấu Thú Kỳ 9×7)!', rng),
    updatedAt: rng.now(),
  };
}

export function applyJungleAction(
  state: JungleState,
  action: JungleAction,
  rng: RngProvider = defaultRng,
): JungleActionResult {
  const actor = getJunglePlayer(state, action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  if (action.type === 'REMATCH') {
    const board = createInitialJungleBoard();
    const resetPlayers = state.players.map((p) => ({
      ...p,
      captures: 0,
      piecesLeft: 8,
    }));
    const first = resetPlayers[0];
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        board,
        players: resetPlayers,
        currentPlayerIndex: 0,
        turnCount: 0,
        lastMove: null,
        capturedByRed: [],
        capturedByBlue: [],
        scores: makeScoresRecord(resetPlayers),
        lastBanner: '🔥 KHAI CHIẾN VÁN MỚI!',
        winnerId: null,
        winReason: null,
        statusText: first
          ? `Ván mới! Lượt ${first.name} (Quân Đỏ).`
          : 'Ván mới bắt đầu!',
        logs: appendLog(state.logs, '🔥', `${actor.name} bắt đầu ván Cờ Thú mới!`, rng, actor.id),
        updatedAt: rng.now(),
      },
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Trận đấu đã kết thúc.' };
  }

  const active = getJungleCurrentPlayer(state);
  if (!active || active.id !== actor.id) {
    return { state, ok: false, error: 'Chưa tới lượt của bạn.' };
  }

  const { fromRow, fromCol, toRow, toCol } = action;
  if (!isInJungleBounds(fromRow, fromCol) || !isInJungleBounds(toRow, toCol)) {
    return { state, ok: false, error: 'Tọa độ bàn cờ không hợp lệ.' };
  }

  const movingPiece = state.board[fromRow][fromCol];
  if (!movingPiece || movingPiece.side !== active.side) {
    return { state, ok: false, error: 'Ô này không có thú của bạn.' };
  }

  const legalMoves = getLegalJungleMoves(state.board, fromRow, fromCol);
  const matched = legalMoves.find((m) => m.toRow === toRow && m.toCol === toCol);
  if (!matched) {
    return { state, ok: false, error: 'Nước đi không hợp lệ theo luật Cờ Thú.' };
  }

  const nextBoard = cloneJungleBoard(state.board);
  nextBoard[fromRow][fromCol] = null;
  nextBoard[toRow][toCol] = { ...movingPiece };

  const capturedPiece = matched.capturedPiece ? { ...matched.capturedPiece } : null;
  const nextCapturedByRed =
    capturedPiece && active.side === 'red'
      ? [...state.capturedByRed, capturedPiece]
      : state.capturedByRed;
  const nextCapturedByBlue =
    capturedPiece && active.side === 'blue'
      ? [...state.capturedByBlue, capturedPiece]
      : state.capturedByBlue;

  const nextTurnCount = state.turnCount + 1;
  const nextPlayerIndex = state.players.length > 1 ? (state.currentPlayerIndex + 1) % state.players.length : 0;
  const opponent = state.players[nextPlayerIndex];

  const redLeft = countJunglePieces(nextBoard, 'red');
  const blueLeft = countJunglePieces(nextBoard, 'blue');
  const opponentLeft = opponent ? (opponent.side === 'red' ? redLeft : blueLeft) : 0;
  const opponentLegalMoves = opponent
    ? getAllLegalJungleMovesForSide(nextBoard, opponent.side)
    : [];

  let winnerId: string | null = null;
  let winReason: JungleWinReason | null = null;
  const maxTurns = state.settings.maxTurns ?? JUNGLE_MAX_TURNS;

  if (isEnemyDenForSide(active.side, toRow, toCol)) {
    winnerId = active.id;
    winReason = 'den';
  } else if (opponentLeft === 0) {
    winnerId = active.id;
    winReason = 'eliminate';
  } else if (opponent && opponentLegalMoves.length === 0) {
    winnerId = active.id;
    winReason = 'no_moves';
  } else if (nextTurnCount >= maxTurns) {
    const redMat = sumMaterialScore(nextBoard, 'red');
    const blueMat = sumMaterialScore(nextBoard, 'blue');
    const redPlayer = state.players.find((p) => p.side === 'red') ?? active;
    const bluePlayer = state.players.find((p) => p.side === 'blue') ?? opponent ?? active;
    winnerId = blueMat > redMat ? bluePlayer.id : redPlayer.id;
    winReason = 'material_limit';
  }

  const nextPlayers: JunglePlayer[] = state.players.map((p) => {
    const piecesLeft = p.side === 'red' ? redLeft : blueLeft;
    const captures = p.id === active.id && capturedPiece ? p.captures + 1 : p.captures;
    const wins = winnerId === p.id ? p.wins + 1 : p.wins;
    return {
      ...p,
      captures,
      piecesLeft,
      wins,
    };
  });

  const movingMeta = JUNGLE_ANIMALS[movingPiece.rank];
  const capturedMeta = capturedPiece ? JUNGLE_ANIMALS[capturedPiece.rank] : null;
  const capturedWasTrapped = capturedPiece
    ? isPieceTrapped(capturedPiece.side, toRow, toCol)
    : false;

  let banner: string | null = null;
  if (winReason === 'den') {
    banner = '👑 CHIẾM HANG ĐỊCH!';
  } else if (winReason === 'eliminate' || winReason === 'no_moves') {
    banner = `👑 ${active.name.toUpperCase()} TOÀN THẮNG!`;
  } else if (capturedPiece && movingPiece.rank === 1 && capturedPiece.rank === 8) {
    banner = '🐭 CHUỘT HẠ GỤC VOI!';
  } else if (capturedPiece && capturedWasTrapped) {
    banner = `⚠️ SẬP BẪY! HẠ ${capturedMeta?.name.toUpperCase() ?? ''}!`;
  } else if (matched.isRiverJump && capturedPiece) {
    banner = `${movingMeta.emoji} NHẢY SÔNG VỒ ${capturedMeta?.name.toUpperCase() ?? ''}!`;
  } else if (matched.isRiverJump) {
    banner = `${movingMeta.emoji} NHẢY QUA SÔNG!`;
  } else if (capturedPiece && capturedPiece.rank >= 6) {
    banner = `🔥 HẠ GỤC ${capturedMeta?.name.toUpperCase() ?? ''}!`;
  }

  let logEmoji = movingMeta.emoji;
  let logMsg = `${active.name} đi ${movingMeta.name}`;
  if (winReason === 'den') {
    logEmoji = '👑';
    logMsg = `${active.name} đưa ${movingMeta.name} chiếm thẳng Hang đối thủ — Chiến thắng!`;
  } else if (capturedMeta) {
    logEmoji = '⚔️';
    logMsg = `${active.name}: ${movingMeta.name} (${movingPiece.rank}) hạ gục ${capturedMeta.name} (${capturedPiece!.rank})${capturedWasTrapped ? ' trong bẫy' : ''}!`;
  } else if (matched.isRiverJump) {
    logEmoji = '🌊';
    logMsg = `${active.name}: ${movingMeta.name} nhảy vọt qua sông!`;
  }

  const winnerPlayer = winnerId ? nextPlayers.find((p) => p.id === winnerId) ?? null : null;
  const statusText = winnerPlayer
    ? winReason === 'den'
      ? `👑 ${winnerPlayer.name} chiếm Hang đối thủ và vô địch!`
      : `👑 ${winnerPlayer.name} chiến thắng Cờ Thú!`
    : opponent
      ? `Lượt ${opponent.name} (${opponent.side === 'red' ? 'Quân Đỏ' : 'Quân Xanh'})`
      : 'Tiếp tục trận đấu!';

  return {
    ok: true,
    state: {
      ...state,
      phase: winnerId ? 'game_over' : 'playing',
      board: nextBoard,
      players: nextPlayers,
      currentPlayerIndex: winnerId ? state.currentPlayerIndex : nextPlayerIndex,
      turnCount: nextTurnCount,
      lastMove: {
        ...matched,
        piece: { ...movingPiece },
        playerId: active.id,
      },
      capturedByRed: nextCapturedByRed,
      capturedByBlue: nextCapturedByBlue,
      scores: makeScoresRecord(nextPlayers),
      lastBanner: banner,
      winnerId,
      winReason,
      statusText,
      logs: appendLog(state.logs, logEmoji, logMsg, rng, active.id),
      updatedAt: rng.now(),
    },
  };
}
