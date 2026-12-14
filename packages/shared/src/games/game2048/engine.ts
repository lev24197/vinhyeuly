import {
  DEFAULT_GAME2048_SETTINGS,
  type Game2048Action,
  type Game2048ActionResult,
  type Game2048Board,
  type Game2048Direction,
  type Game2048Player,
  type Game2048PlayerInput,
  type Game2048Rng,
  type Game2048Settings,
  type Game2048SpawnedTile,
  type Game2048State,
} from './types.js';

const GRID_SIZE = 4;

const defaultGame2048Rng: Game2048Rng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

export function createEmpty2048Board(): Game2048Board {
  return Array.from({ length: GRID_SIZE }, () => Array<number>(GRID_SIZE).fill(0));
}

export function clone2048Board(board: Game2048Board): Game2048Board {
  return board.map((row) => [...row]);
}

export function get2048BoardMaxTile(board: Game2048Board): number {
  let max = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (board[r][c] > max) max = board[r][c];
    }
  }
  return max;
}

export function get2048EmptyCells(board: Game2048Board): Array<{ row: number; col: number }> {
  const cells: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (board[r][c] === 0) cells.push({ row: r, col: c });
    }
  }
  return cells;
}

function slideLineLeft(line: readonly number[]): {
  result: number[];
  gainedScore: number;
  changed: boolean;
} {
  const nonZero = line.filter((v) => v !== 0);
  const merged: number[] = [];
  let gainedScore = 0;

  let i = 0;
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gainedScore += val;
      i += 2;
    } else {
      merged.push(nonZero[i]);
      i += 1;
    }
  }

  while (merged.length < GRID_SIZE) {
    merged.push(0);
  }

  let changed = false;
  for (let k = 0; k < GRID_SIZE; k++) {
    if (merged[k] !== line[k]) {
      changed = true;
      break;
    }
  }

  return { result: merged, gainedScore, changed };
}

export function slide2048Board(
  board: Game2048Board,
  direction: Game2048Direction
): {
  board: Game2048Board;
  gainedScore: number;
  moved: boolean;
} {
  const next = createEmpty2048Board();
  let totalScore = 0;
  let moved = false;

  if (direction === 'left' || direction === 'right') {
    for (let r = 0; r < GRID_SIZE; r++) {
      const source = direction === 'left' ? board[r] : [...board[r]].reverse();
      const { result, gainedScore, changed } = slideLineLeft(source);
      const finalRow = direction === 'left' ? result : [...result].reverse();
      next[r] = finalRow;
      totalScore += gainedScore;
      if (changed) moved = true;
    }
  } else {
    for (let c = 0; c < GRID_SIZE; c++) {
      const col: number[] = [];
      for (let r = 0; r < GRID_SIZE; r++) {
        col.push(board[r][c]);
      }
      const source = direction === 'up' ? col : [...col].reverse();
      const { result, gainedScore, changed } = slideLineLeft(source);
      const finalCol = direction === 'up' ? result : [...result].reverse();
      for (let r = 0; r < GRID_SIZE; r++) {
        next[r][c] = finalCol[r];
      }
      totalScore += gainedScore;
      if (changed) moved = true;
    }
  }

  return { board: next, gainedScore: totalScore, moved };
}

export function has2048LegalMoves(board: Game2048Board): boolean {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const v = board[r][c];
      if (v === 0) return true;
      if (c + 1 < GRID_SIZE && board[r][c + 1] === v) return true;
      if (r + 1 < GRID_SIZE && board[r + 1][c] === v) return true;
    }
  }
  return false;
}

export function spawn2048Tile(board: Game2048Board, rng: Game2048Rng): Game2048SpawnedTile | null {
  const empty = get2048EmptyCells(board);
  if (empty.length === 0) return null;
  const pickIdx = Math.floor(rng.nextFloat() * empty.length) % empty.length;
  const cell = empty[pickIdx];
  const value = rng.nextFloat() < 0.9 ? 2 : 4;
  board[cell.row][cell.col] = value;
  return { row: cell.row, col: cell.col, value };
}

function normalizeSettings(partial?: Partial<Game2048Settings>): Game2048Settings {
  return {
    targetMoves: Math.max(
      10,
      Math.min(200, Math.floor(partial?.targetMoves ?? DEFAULT_GAME2048_SETTINGS.targetMoves))
    ),
    targetTile: Math.max(
      16,
      Math.min(8192, Math.floor(partial?.targetTile ?? DEFAULT_GAME2048_SETTINGS.targetTile))
    ),
  };
}

function isValidDirection(dir: unknown): dir is Game2048Direction {
  return dir === 'up' || dir === 'down' || dir === 'left' || dir === 'right';
}

function buildRoundState(
  inputs: Game2048PlayerInput[],
  settings: Game2048Settings,
  roundNumber: number,
  roundWins: Record<string, number>,
  rng: Game2048Rng
): Game2048State {
  const clamped = inputs.slice(0, 4);

  // Fair synchronized starting board so every competitor begins with identical tiles
  const seedBoard = createEmpty2048Board();
  spawn2048Tile(seedBoard, rng);
  spawn2048Tile(seedBoard, rng);
  const startMaxTile = get2048BoardMaxTile(seedBoard);

  const boards: Record<string, Game2048Board> = {};
  const scores: Record<string, number> = {};
  const maxTiles: Record<string, number> = {};
  const movesLeft: Record<string, number> = {};
  const finishedPlayers: Record<string, boolean> = {};

  const players: Game2048Player[] = clamped.map((p) => {
    boards[p.id] = clone2048Board(seedBoard);
    scores[p.id] = 0;
    maxTiles[p.id] = startMaxTile;
    movesLeft[p.id] = settings.targetMoves;
    finishedPlayers[p.id] = false;
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: Boolean(p.isBot),
      score: 0,
      maxTile: startMaxTile,
      movesLeft: settings.targetMoves,
      movesUsed: 0,
      finished: false,
      stuck: false,
      reachedTarget: false,
      lastMove: null,
    };
  });

  return {
    phase: 'playing',
    settings,
    players,
    boards,
    scores,
    maxTiles,
    movesLeft,
    finishedPlayers,
    roundNumber,
    totalMoves: 0,
    lastEvent: `Đấu trường 2048 ván ${roundNumber} bắt đầu! Ai chạm ô ${settings.targetTile} trước hoặc ghi điểm cao nhất sau ${settings.targetMoves} bước sẽ thắng!`,
    winnerId: null,
    winReason: null,
    roundWins: { ...roundWins },
  };
}

export function createInitialGame2048State(
  players: Game2048PlayerInput[],
  settings?: Partial<Game2048Settings>,
  rng: Game2048Rng = defaultGame2048Rng
): Game2048State {
  const resolved = normalizeSettings(settings);
  const roundWins: Record<string, number> = {};
  for (const p of players.slice(0, 4)) {
    roundWins[p.id] = 0;
  }
  return buildRoundState(players, resolved, 1, roundWins, rng);
}

function resolveFinalWinner(
  players: readonly Game2048Player[],
  roundWins: Record<string, number>
): { winnerId: string | null; winReason: string; updatedWins: Record<string, number> } {
  const ranked = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.maxTile - a.maxTile;
  });

  const updatedWins = { ...roundWins };
  const first = ranked[0];
  const second = ranked[1];

  if (!first) {
    return { winnerId: null, winReason: 'Kết thúc đấu trường 2048!', updatedWins };
  }

  if (second && first.score === second.score && first.maxTile === second.maxTile) {
    return {
      winnerId: null,
      winReason: `Hòa nhau ngoạn mục với ${first.score} điểm (ô lớn nhất ${first.maxTile})!`,
      updatedWins,
    };
  }

  updatedWins[first.id] = (updatedWins[first.id] ?? 0) + 1;
  return {
    winnerId: first.id,
    winReason: `${first.name} vô địch 2048 với ${first.score} điểm (ô cao nhất ${first.maxTile})!`,
    updatedWins,
  };
}

export function applyGame2048Action(
  state: Game2048State,
  action: Game2048Action,
  rng: Game2048Rng = defaultGame2048Rng
): Game2048ActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (actorIdx === -1) {
    return { state, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'reset_game': {
      const inputs: Game2048PlayerInput[] = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      }));
      return { state: createInitialGame2048State(inputs, state.settings, rng), ok: true };
    }

    case 'next_round': {
      if (state.phase !== 'game_over') {
        return { state, ok: false, error: 'Ván hiện tại chưa kết thúc.' };
      }
      const inputs: Game2048PlayerInput[] = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      }));
      return {
        state: buildRoundState(inputs, state.settings, state.roundNumber + 1, state.roundWins, rng),
        ok: true,
      };
    }

    case 'slide': {
      if (state.phase !== 'playing') {
        return { state, ok: false, error: 'Trận đấu đã kết thúc.' };
      }
      if (!isValidDirection(action.direction)) {
        return { state, ok: false, error: 'Hướng trượt không hợp lệ.' };
      }

      const actorId = action.playerId;
      if (state.finishedPlayers[actorId]) {
        return { state, ok: false, error: 'Bạn đã hoàn tất lượt đi của mình.' };
      }

      const currentBoard = state.boards[actorId];
      if (!currentBoard) {
        return { state, ok: false, error: 'Không tìm thấy bảng 2048 của người chơi.' };
      }

      const { board: slidBoard, gainedScore, moved } = slide2048Board(currentBoard, action.direction);
      if (!moved) {
        return { state, ok: false, error: 'Không có ô nào dịch chuyển theo hướng này.' };
      }

      const spawnedTile = spawn2048Tile(slidBoard, rng);
      const nextMaxTile = get2048BoardMaxTile(slidBoard);
      const nextScore = (state.scores[actorId] ?? 0) + gainedScore;
      const nextMovesLeft = Math.max(0, (state.movesLeft[actorId] ?? 0) - 1);
      const reachedTarget = nextMaxTile >= state.settings.targetTile;
      const stuck = !has2048LegalMoves(slidBoard);
      const playerFinished = reachedTarget || nextMovesLeft <= 0 || stuck;

      const boards: Record<string, Game2048Board> = {
        ...state.boards,
        [actorId]: slidBoard,
      };
      const scores: Record<string, number> = {
        ...state.scores,
        [actorId]: nextScore,
      };
      const maxTiles: Record<string, number> = {
        ...state.maxTiles,
        [actorId]: nextMaxTile,
      };
      const movesLeft: Record<string, number> = {
        ...state.movesLeft,
        [actorId]: nextMovesLeft,
      };
      const finishedPlayers: Record<string, boolean> = {
        ...state.finishedPlayers,
        [actorId]: playerFinished,
      };

      const players: Game2048Player[] = state.players.map((p, idx) =>
        idx === actorIdx
          ? {
              ...p,
              score: nextScore,
              maxTile: nextMaxTile,
              movesLeft: nextMovesLeft,
              movesUsed: p.movesUsed + 1,
              finished: playerFinished,
              stuck,
              reachedTarget,
              lastMove: {
                direction: action.direction,
                gainedScore,
                spawnedTile,
              },
            }
          : { ...p }
      );

      const updatedActor = players[actorIdx];
      const nextTotalMoves = state.totalMoves + 1;

      // Instant victory on reaching target tile (e.g. 2048)
      if (reachedTarget) {
        const updatedWins = {
          ...state.roundWins,
          [actorId]: (state.roundWins[actorId] ?? 0) + 1,
        };
        const winReason = `${updatedActor.name} ghép thành công ô ${state.settings.targetTile} (${nextScore} điểm) và giành chiến thắng tuyệt đối!`;
        return {
          state: {
            ...state,
            phase: 'game_over',
            players,
            boards,
            scores,
            maxTiles,
            movesLeft,
            finishedPlayers,
            totalMoves: nextTotalMoves,
            winnerId: actorId,
            winReason,
            lastEvent: winReason,
            roundWins: updatedWins,
          },
          ok: true,
        };
      }

      // Check if every player has finished (out of moves or stuck)
      const allDone = players.every((p) => finishedPlayers[p.id]);
      if (allDone) {
        const fin = resolveFinalWinner(players, state.roundWins);
        return {
          state: {
            ...state,
            phase: 'game_over',
            players,
            boards,
            scores,
            maxTiles,
            movesLeft,
            finishedPlayers,
            totalMoves: nextTotalMoves,
            winnerId: fin.winnerId,
            winReason: fin.winReason,
            lastEvent: fin.winReason,
            roundWins: fin.updatedWins,
          },
          ok: true,
        };
      }

      let lastEvent = `${updatedActor.name} gộp được +${gainedScore}đ (tổng ${nextScore}đ, còn ${nextMovesLeft} bước).`;
      if (gainedScore === 0) {
        lastEvent = `${updatedActor.name} di chuyển bàn cờ (còn ${nextMovesLeft} bước).`;
      }
      if (stuck) {
        lastEvent = `${updatedActor.name} hết nước đi với ${nextScore}đ (ô lớn nhất ${nextMaxTile})!`;
      } else if (nextMovesLeft === 0) {
        lastEvent = `${updatedActor.name} hoàn tất ${state.settings.targetMoves} bước với ${nextScore}đ!`;
      }

      return {
        state: {
          ...state,
          players,
          boards,
          scores,
          maxTiles,
          movesLeft,
          finishedPlayers,
          totalMoves: nextTotalMoves,
          lastEvent,
        },
        ok: true,
      };
    }

    default:
      return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
