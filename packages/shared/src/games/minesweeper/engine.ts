import type { GameLogEntry } from '../monopoly/types.js';
import {
  DEFAULT_MINESWEEPER_SETTINGS,
  type MinesweeperAction,
  type MinesweeperActionResult,
  type MinesweeperCell,
  type MinesweeperCoord,
  type MinesweeperPlayer,
  type MinesweeperPlayerInput,
  type MinesweeperRngProvider,
  type MinesweeperSettings,
  type MinesweeperState,
} from './types.js';

const defaultMinesweeperRng: MinesweeperRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

const NEIGHBORS_8: ReadonlyArray<[number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

let minesweeperLogCounter = 1;

function addLog(
  state: MinesweeperState,
  emoji: string,
  message: string,
  rng: MinesweeperRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `ms_log_${rng.now()}_${minesweeperLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
  state.lastEvent = message;
}

export function getMinesweeperNeighbors(
  r: number,
  c: number,
  rows: number,
  cols: number
): MinesweeperCoord[] {
  const out: MinesweeperCoord[] = [];
  for (const [dr, dc] of NEIGHBORS_8) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
      out.push({ r: nr, c: nc });
    }
  }
  return out;
}

export function placeMinesweeperMines(
  board: MinesweeperCell[],
  rows: number,
  cols: number,
  mineCount: number,
  safeR: number,
  safeC: number,
  rng: MinesweeperRngProvider
): void {
  const total = rows * cols;
  const targetMines = Math.max(1, Math.min(mineCount, total - 1));

  // Prefer keeping the entire 3x3 zone around the first click mine-free so it opens nicely
  const safeZone = new Set<number>([safeR * cols + safeC]);
  const neighbors = getMinesweeperNeighbors(safeR, safeC, rows, cols);
  if (total - (1 + neighbors.length) >= targetMines) {
    for (const n of neighbors) {
      safeZone.add(n.r * cols + n.c);
    }
  }

  const candidates: number[] = [];
  for (let i = 0; i < total; i++) {
    if (!safeZone.has(i)) {
      candidates.push(i);
    }
  }

  // Fisher-Yates shuffle candidates
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  for (let i = 0; i < total; i++) {
    board[i].hasMine = false;
    board[i].adjacentMines = 0;
  }

  for (let m = 0; m < targetMines && m < candidates.length; m++) {
    board[candidates[m]].hasMine = true;
  }

  // Compute adjacent mine counts for every cell
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      let count = 0;
      for (const n of getMinesweeperNeighbors(r, c, rows, cols)) {
        if (board[n.r * cols + n.c].hasMine) count++;
      }
      board[idx].adjacentMines = count;
    }
  }
}

function createEmptyBoard(rows: number, cols: number): MinesweeperCell[] {
  const board: MinesweeperCell[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      board.push({
        r,
        c,
        hasMine: false,
        adjacentMines: 0,
        revealed: false,
        revealedBy: null,
        flaggedBy: null,
        exploded: false,
      });
    }
  }
  return board;
}

function buildRoundState(
  basePlayers: Array<Pick<MinesweeperPlayer, 'id' | 'name' | 'avatarId' | 'color' | 'isBot'>>,
  settings: MinesweeperSettings,
  roundNumber: number,
  scores: Record<string, number>,
  startingPlayerIndex: number,
  rng: MinesweeperRngProvider
): MinesweeperState {
  const rows = settings.rows;
  const cols = settings.cols;
  const mineCount = Math.max(1, Math.min(settings.mineCount, rows * cols - 1));
  const startIdx = startingPlayerIndex % basePlayers.length;

  const players: MinesweeperPlayer[] = basePlayers.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    matchPoints: 0,
    safeRevealed: 0,
    minesHit: 0,
    flagsPlaced: 0,
    correctFlags: 0,
    wrongFlags: 0,
    flagBonus: 0,
  }));

  const state: MinesweeperState = {
    phase: 'playing',
    settings: { ...settings, mineCount },
    cols,
    rows,
    mineCount,
    minesPlaced: false,
    board: createEmptyBoard(rows, cols),
    players,
    currentPlayerIndex: startIdx,
    roundNumber,
    turnCount: 0,
    totalSafeCells: rows * cols - mineCount,
    revealedSafeCount: 0,
    revealedMineCount: 0,
    lastAction: null,
    winnerId: null,
    isDraw: false,
    lastEvent: '',
    scores: { ...scores },
    logs: [],
  };

  addLog(
    state,
    '💣',
    `Ván ${roundNumber} Dò Mìn Đối Kháng (${cols}×${rows}, ${mineCount} mìn) bắt đầu! Lượt đầu tiên của ${players[startIdx].name} luôn an toàn.`,
    rng,
    players[startIdx].id
  );
  return state;
}

export function createInitialMinesweeperState(
  playerInputs: MinesweeperPlayerInput[],
  settings?: Partial<MinesweeperSettings>,
  rng: MinesweeperRngProvider = defaultMinesweeperRng
): MinesweeperState {
  const merged: MinesweeperSettings = {
    ...DEFAULT_MINESWEEPER_SETTINGS,
    ...settings,
  };
  merged.cols = Math.max(4, Math.min(20, Math.floor(merged.cols)));
  merged.rows = Math.max(4, Math.min(16, Math.floor(merged.rows)));
  merged.mineCount = Math.max(1, Math.min(merged.cols * merged.rows - 1, Math.floor(merged.mineCount)));
  merged.maxTurns = Math.max(4, Math.floor(merged.maxTurns));

  let normalized: MinesweeperPlayerInput[];
  if (playerInputs.length >= 2) {
    normalized = playerInputs.slice(0, 4);
  } else {
    normalized = [
      playerInputs[0] ?? {
        id: 'p1',
        name: 'Người chơi 1',
        avatarId: 'cat',
        color: '#ef4444',
        isBot: false,
      },
      {
        id: 'bot_mine',
        name: 'Bot Dò Mìn',
        avatarId: 'robot',
        color: '#3b82f6',
        isBot: true,
      },
    ];
  }

  const scores: Record<string, number> = {};
  for (const p of normalized) {
    scores[p.id] = 0;
  }

  return buildRoundState(
    normalized.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: Boolean(p.isBot),
    })),
    merged,
    1,
    scores,
    0,
    rng
  );
}

function cloneState(prev: MinesweeperState): MinesweeperState {
  return {
    ...prev,
    settings: { ...prev.settings },
    board: prev.board.map((cell) => ({ ...cell })),
    players: prev.players.map((p) => ({ ...p })),
    lastAction: prev.lastAction
      ? {
          ...prev.lastAction,
          revealedCells: prev.lastAction.revealedCells.map((c) => ({ ...c })),
        }
      : null,
    scores: { ...prev.scores },
    logs: [...prev.logs],
  };
}

function settleAndFinish(state: MinesweeperState, reason: string, rng: MinesweeperRngProvider): void {
  if (!state.minesPlaced) {
    placeMinesweeperMines(state.board, state.rows, state.cols, state.mineCount, 0, 0, rng);
    state.minesPlaced = true;
  }

  // Score all placed flags at end of game (+3 correct / -2 wrong)
  for (const cell of state.board) {
    if (cell.flaggedBy && !cell.revealed) {
      const owner = state.players.find((p) => p.id === cell.flaggedBy);
      if (!owner) continue;
      if (cell.hasMine) {
        owner.correctFlags += 1;
        owner.flagBonus += state.settings.correctFlagBonus;
        owner.matchPoints += state.settings.correctFlagBonus;
      } else {
        owner.wrongFlags += 1;
        owner.flagBonus -= state.settings.wrongFlagPenalty;
        owner.matchPoints -= state.settings.wrongFlagPenalty;
      }
    }
  }

  const ranked = [...state.players].sort((a, b) => {
    if (b.matchPoints !== a.matchPoints) return b.matchPoints - a.matchPoints;
    if (b.safeRevealed !== a.safeRevealed) return b.safeRevealed - a.safeRevealed;
    return b.correctFlags - a.correctFlags;
  });

  const isTie =
    ranked.length >= 2 &&
    ranked[0].matchPoints === ranked[1].matchPoints &&
    ranked[0].safeRevealed === ranked[1].safeRevealed &&
    ranked[0].correctFlags === ranked[1].correctFlags;

  state.phase = 'game_over';
  if (isTie) {
    state.winnerId = null;
    state.isDraw = true;
    addLog(
      state,
      '🤝',
      `Kết thúc (${reason})! Trận Dò Mìn hòa ${ranked[0].matchPoints} điểm!`,
      rng
    );
  } else {
    const winner = ranked[0];
    state.winnerId = winner.id;
    state.isDraw = false;
    state.scores[winner.id] = (state.scores[winner.id] ?? 0) + 1;
    addLog(
      state,
      '🏆',
      `Kết thúc (${reason})! ${winner.name} chiến thắng với ${winner.matchPoints} điểm (cờ: ${winner.flagBonus >= 0 ? '+' : ''}${winner.flagBonus})!`,
      rng,
      winner.id
    );
  }
}

function checkGameEnd(state: MinesweeperState, rng: MinesweeperRngProvider): boolean {
  if (state.revealedSafeCount >= state.totalSafeCells) {
    settleAndFinish(state, 'đã mở hết ô an toàn', rng);
    return true;
  }

  const remainingUnflaggedHidden = state.board.filter((c) => !c.revealed && !c.flaggedBy).length;
  if (remainingUnflaggedHidden === 0) {
    settleAndFinish(state, 'toàn bộ bàn cờ đã được mở hoặc cắm cờ', rng);
    return true;
  }

  if (state.turnCount >= state.settings.maxTurns) {
    settleAndFinish(state, `hết ${state.settings.maxTurns} lượt đấu`, rng);
    return true;
  }

  return false;
}

export function applyMinesweeperAction(
  prevState: MinesweeperState,
  action: MinesweeperAction,
  rng: MinesweeperRngProvider = defaultMinesweeperRng
): MinesweeperActionResult {
  switch (action.type) {
    case 'reset_game': {
      const zeroScores: Record<string, number> = {};
      for (const p of prevState.players) {
        zeroScores[p.id] = 0;
      }
      const next = buildRoundState(prevState.players, prevState.settings, 1, zeroScores, 0, rng);
      return { state: next, ok: true };
    }

    case 'next_round': {
      const nextRound = prevState.roundNumber + 1;
      const startIdx = (nextRound - 1) % prevState.players.length;
      const next = buildRoundState(
        prevState.players,
        prevState.settings,
        nextRound,
        prevState.scores,
        startIdx,
        rng
      );
      return { state: next, ok: true };
    }

    case 'toggle_flag': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc.' };
      }

      const activePlayer = prevState.players[prevState.currentPlayerIndex];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn.' };
      }

      if (
        !Number.isInteger(action.r) ||
        !Number.isInteger(action.c) ||
        action.r < 0 ||
        action.r >= prevState.rows ||
        action.c < 0 ||
        action.c >= prevState.cols
      ) {
        return { state: prevState, ok: false, error: 'Tọa độ ô không hợp lệ.' };
      }

      const target = prevState.board[action.r * prevState.cols + action.c];
      if (target.revealed) {
        return { state: prevState, ok: false, error: 'Không thể cắm cờ lên ô đã mở.' };
      }
      if (target.flaggedBy && target.flaggedBy !== activePlayer.id) {
        return { state: prevState, ok: false, error: 'Ô này đã được đối thủ cắm cờ.' };
      }

      const state = cloneState(prevState);
      const player = state.players[state.currentPlayerIndex];
      const cell = state.board[action.r * state.cols + action.c];

      if (cell.flaggedBy === player.id) {
        cell.flaggedBy = null;
        player.flagsPlaced = Math.max(0, player.flagsPlaced - 1);
        state.lastAction = {
          type: 'remove_flag',
          playerId: player.id,
          r: action.r,
          c: action.c,
          revealedCells: [],
          pointsDelta: 0,
        };
        addLog(
          state,
          '🚩',
          `${player.name} gỡ cờ tại (${action.r + 1}, ${action.c + 1}).`,
          rng,
          player.id
        );
      } else {
        cell.flaggedBy = player.id;
        player.flagsPlaced += 1;
        state.lastAction = {
          type: 'place_flag',
          playerId: player.id,
          r: action.r,
          c: action.c,
          revealedCells: [],
          pointsDelta: 0,
        };
        addLog(
          state,
          '🚩',
          `${player.name} cắm cờ nghi ngờ mìn tại (${action.r + 1}, ${action.c + 1}).`,
          rng,
          player.id
        );
      }

      state.turnCount += 1;
      if (!checkGameEnd(state, rng)) {
        state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
      }
      return { state, ok: true };
    }

    case 'reveal_cell': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc.' };
      }

      const activePlayer = prevState.players[prevState.currentPlayerIndex];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn.' };
      }

      if (
        !Number.isInteger(action.r) ||
        !Number.isInteger(action.c) ||
        action.r < 0 ||
        action.r >= prevState.rows ||
        action.c < 0 ||
        action.c >= prevState.cols
      ) {
        return { state: prevState, ok: false, error: 'Tọa độ ô không hợp lệ.' };
      }

      const target = prevState.board[action.r * prevState.cols + action.c];
      if (target.revealed) {
        return { state: prevState, ok: false, error: 'Ô này đã được mở rồi.' };
      }
      if (target.flaggedBy) {
        return { state: prevState, ok: false, error: 'Ô này đang có cờ, hãy gỡ cờ trước khi mở.' };
      }

      const state = cloneState(prevState);
      const player = state.players[state.currentPlayerIndex];

      // Guarantee first click is ALWAYS safe
      if (!state.minesPlaced) {
        placeMinesweeperMines(
          state.board,
          state.rows,
          state.cols,
          state.mineCount,
          action.r,
          action.c,
          rng
        );
        state.minesPlaced = true;
      }

      const startCell = state.board[action.r * state.cols + action.c];
      state.turnCount += 1;

      if (startCell.hasMine) {
        startCell.revealed = true;
        startCell.revealedBy = player.id;
        startCell.exploded = true;
        player.minesHit += 1;
        player.matchPoints -= state.settings.mineHitPenalty;
        state.revealedMineCount += 1;
        state.lastAction = {
          type: 'reveal_mine',
          playerId: player.id,
          r: action.r,
          c: action.c,
          revealedCells: [{ r: action.r, c: action.c }],
          pointsDelta: -state.settings.mineHitPenalty,
        };
        addLog(
          state,
          '💥',
          `${player.name} giẫm trúng mìn tại (${action.r + 1}, ${action.c + 1})! (-${state.settings.mineHitPenalty} điểm)`,
          rng,
          player.id
        );
      } else {
        // BFS flood-fill on 0-adjacent safe cells
        const queue: MinesweeperCoord[] = [{ r: action.r, c: action.c }];
        const visited = new Set<number>([action.r * state.cols + action.c]);
        const newlyRevealed: MinesweeperCoord[] = [];

        while (queue.length > 0) {
          const cur = queue.shift()!;
          const cell = state.board[cur.r * state.cols + cur.c];
          if (cell.revealed || cell.hasMine || cell.flaggedBy) continue;

          cell.revealed = true;
          cell.revealedBy = player.id;
          newlyRevealed.push({ r: cur.r, c: cur.c });

          if (cell.adjacentMines === 0) {
            for (const n of getMinesweeperNeighbors(cur.r, cur.c, state.rows, state.cols)) {
              const nIdx = n.r * state.cols + n.c;
              const nCell = state.board[nIdx];
              if (!visited.has(nIdx) && !nCell.revealed && !nCell.hasMine && !nCell.flaggedBy) {
                visited.add(nIdx);
                queue.push(n);
              }
            }
          }
        }

        const gained = newlyRevealed.length * state.settings.safeRevealPoints;
        player.safeRevealed += newlyRevealed.length;
        player.matchPoints += gained;
        state.revealedSafeCount += newlyRevealed.length;
        state.lastAction = {
          type: 'reveal_safe',
          playerId: player.id,
          r: action.r,
          c: action.c,
          revealedCells: newlyRevealed,
          pointsDelta: gained,
        };
        addLog(
          state,
          newlyRevealed.length > 1 ? '✨' : '🧭',
          `${player.name} mở ${newlyRevealed.length} ô an toàn (+${gained} điểm).`,
          rng,
          player.id
        );
      }

      if (!checkGameEnd(state, rng)) {
        state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
      }
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
