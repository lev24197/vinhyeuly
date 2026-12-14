import {
  DEFAULT_DOTSBOXES_SETTINGS,
  type DotsBoxesAction,
  type DotsBoxesActionResult,
  type DotsBoxesEdge,
  type DotsBoxesOrientation,
  type DotsBoxesPlayer,
  type DotsBoxesPlayerInput,
  type DotsBoxesSettings,
  type DotsBoxesState,
  type GameLogEntry,
  type RngProvider,
} from './types.js';

export const defaultDotsBoxesRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let dbLogCounter = 1;

function addLog(
  state: DotsBoxesState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `db_log_${rng.now()}_${dbLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneDotsBoxesState(state: DotsBoxesState): DotsBoxesState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    hEdges: [...state.hEdges],
    vEdges: [...state.vEdges],
    boxes: [...state.boxes],
    boxCounts: { ...state.boxCounts },
    lastMove: state.lastMove
      ? {
          ...state.lastMove,
          claimedBoxes: state.lastMove.claimedBoxes.map((b) => ({ ...b })),
        }
      : null,
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

function normalizeSettings(partial?: Partial<DotsBoxesSettings>): DotsBoxesSettings {
  const merged = { ...DEFAULT_DOTSBOXES_SETTINGS, ...partial };
  const cols = Number.isFinite(merged.cols)
    ? Math.max(2, Math.min(8, Math.floor(merged.cols)))
    : DEFAULT_DOTSBOXES_SETTINGS.cols;
  const rows = Number.isFinite(merged.rows)
    ? Math.max(2, Math.min(7, Math.floor(merged.rows)))
    : DEFAULT_DOTSBOXES_SETTINGS.rows;
  return { cols, rows };
}

export function countBoxSides(
  hEdges: ReadonlyArray<string | null>,
  vEdges: ReadonlyArray<string | null>,
  rows: number,
  cols: number,
  boxRow: number,
  boxCol: number
): number {
  if (boxRow < 0 || boxRow >= rows || boxCol < 0 || boxCol >= cols) return 0;
  let sides = 0;
  if (hEdges[boxRow * cols + boxCol] !== null) sides++;
  if (hEdges[(boxRow + 1) * cols + boxCol] !== null) sides++;
  if (vEdges[boxRow * (cols + 1) + boxCol] !== null) sides++;
  if (vEdges[boxRow * (cols + 1) + (boxCol + 1)] !== null) sides++;
  return sides;
}

export function getAdjacentBoxesForEdge(
  orientation: DotsBoxesOrientation,
  row: number,
  col: number,
  rows: number,
  cols: number
): Array<{ row: number; col: number }> {
  const adj: Array<{ row: number; col: number }> = [];
  if (orientation === 'h') {
    if (row > 0) adj.push({ row: row - 1, col });
    if (row < rows) adj.push({ row, col });
  } else {
    if (col > 0) adj.push({ row, col: col - 1 });
    if (col < cols) adj.push({ row, col });
  }
  return adj;
}

export function getAvailableDotsBoxesEdges(state: DotsBoxesState): DotsBoxesEdge[] {
  const { rows, cols } = state.settings;
  const edges: DotsBoxesEdge[] = [];

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (state.hEdges[r * cols + c] === null) {
        edges.push({ orientation: 'h', row: r, col: c });
      }
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (state.vEdges[r * (cols + 1) + c] === null) {
        edges.push({ orientation: 'v', row: r, col: c });
      }
    }
  }
  return edges;
}

function createEmptyGrid(rows: number, cols: number) {
  return {
    hEdges: new Array<string | null>((rows + 1) * cols).fill(null),
    vEdges: new Array<string | null>(rows * (cols + 1)).fill(null),
    boxes: new Array<string | null>(rows * cols).fill(null),
  };
}

export function createInitialDotsBoxesState(
  playerInputs: DotsBoxesPlayerInput[],
  partialSettings?: Partial<DotsBoxesSettings>,
  rng: RngProvider = defaultDotsBoxesRng
): DotsBoxesState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Nối Ô Chiếm Đất.');
  }

  const settings = normalizeSettings(partialSettings);
  const selected = playerInputs.slice(0, 4);

  const players: DotsBoxesPlayer[] = selected.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
  }));

  const boxCounts: Record<string, number> = {};
  const scores: Record<string, number> = {};
  for (const p of players) {
    boxCounts[p.id] = 0;
    scores[p.id] = 0;
  }

  const grid = createEmptyGrid(settings.rows, settings.cols);

  const state: DotsBoxesState = {
    phase: 'playing',
    settings,
    players,
    ...grid,
    boxCounts,
    currentPlayerIndex: 0,
    startingPlayerIndex: 0,
    turnCount: 0,
    lastMove: null,
    scores,
    draws: 0,
    roundNumber: 1,
    winnerId: null,
    winReason: null,
    lastEvent: `🟦 Ván 1 (${settings.cols}×${settings.rows} ô) bắt đầu! ${players[0].name} nối nét đầu tiên.`,
    logs: [],
  };

  addLog(state, '🟦', state.lastEvent, rng, players[0].id);
  return state;
}

export function applyDotsBoxesAction(
  prevState: DotsBoxesState,
  action: DotsBoxesAction,
  rng: RngProvider = defaultDotsBoxesRng
): DotsBoxesActionResult {
  const actorIdx = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIdx === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc bàn Nối Ô này.' };
  }

  const state = cloneDotsBoxesState(prevState);
  const actor = state.players[actorIdx];
  const { rows, cols } = state.settings;

  switch (action.type) {
    case 'draw_edge': {
      if (state.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván chơi đã kết thúc!' };
      }
      if (state.currentPlayerIndex !== actorIdx) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }

      const { orientation, row, col } = action;
      if (!Number.isInteger(row) || !Number.isInteger(col)) {
        return { state: prevState, ok: false, error: 'Tọa độ cạnh không hợp lệ.' };
      }

      if (orientation === 'h') {
        if (row < 0 || row > rows || col < 0 || col >= cols) {
          return { state: prevState, ok: false, error: 'Cạnh ngang nằm ngoài lưới!' };
        }
        const idx = row * cols + col;
        if (state.hEdges[idx] !== null) {
          return { state: prevState, ok: false, error: 'Đoạn này đã được nối rồi!' };
        }
        state.hEdges[idx] = actor.id;
      } else if (orientation === 'v') {
        if (row < 0 || row >= rows || col < 0 || col > cols) {
          return { state: prevState, ok: false, error: 'Cạnh dọc nằm ngoài lưới!' };
        }
        const idx = row * (cols + 1) + col;
        if (state.vEdges[idx] !== null) {
          return { state: prevState, ok: false, error: 'Đoạn này đã được nối rồi!' };
        }
        state.vEdges[idx] = actor.id;
      } else {
        return { state: prevState, ok: false, error: 'Hướng cạnh phải là h hoặc v.' };
      }

      const adj = getAdjacentBoxesForEdge(orientation, row, col, rows, cols);
      const claimedBoxes: Array<{ row: number; col: number }> = [];
      for (const box of adj) {
        const bIdx = box.row * cols + box.col;
        if (
          state.boxes[bIdx] === null &&
          countBoxSides(state.hEdges, state.vEdges, rows, cols, box.row, box.col) === 4
        ) {
          state.boxes[bIdx] = actor.id;
          state.boxCounts[actor.id] = (state.boxCounts[actor.id] ?? 0) + 1;
          claimedBoxes.push(box);
        }
      }

      state.turnCount += 1;
      state.lastMove = { orientation, row, col, playerId: actor.id, claimedBoxes };

      // Check completion of all boxes
      const allClaimed = state.boxes.every((b) => b !== null);
      if (allClaimed) {
        state.phase = 'game_over';
        const sorted = [...state.players].sort(
          (a, b) => (state.boxCounts[b.id] ?? 0) - (state.boxCounts[a.id] ?? 0)
        );
        const topScore = state.boxCounts[sorted[0].id] ?? 0;
        const tiedLeaders = sorted.filter((p) => (state.boxCounts[p.id] ?? 0) === topScore);

        if (tiedLeaders.length === 1) {
          const winner = tiedLeaders[0];
          state.winnerId = winner.id;
          state.scores[winner.id] = (state.scores[winner.id] ?? 0) + 1;
          state.winReason = `🏆 ${winner.name} chiếm nhiều đất nhất (${topScore}/${rows * cols} ô) và giành chiến thắng!`;
        } else {
          state.winnerId = null;
          state.draws += 1;
          state.winReason = `🤝 Hòa nhau cực cân sức (${topScore} ô mỗi bên)!`;
        }
        state.lastEvent = state.winReason;
        addLog(state, '🏆', state.winReason, rng, state.winnerId ?? undefined);
        return { state, ok: true };
      }

      if (claimedBoxes.length > 0) {
        // Bonus turn! Player keeps going!
        state.lastEvent = `🔥 ${actor.name} chiếm được ${claimedBoxes.length} ô — được nối tiếp!`;
        addLog(state, '🔥', state.lastEvent, rng, actor.id);
      } else {
        state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
        const nextPlayer = state.players[state.currentPlayerIndex];
        state.lastEvent = `${actor.name} đã nối cạnh — tới lượt ${nextPlayer.name}.`;
      }

      return { state, ok: true };
    }

    case 'next_round': {
      const nextStarter = (state.startingPlayerIndex + 1) % state.players.length;
      const grid = createEmptyGrid(rows, cols);
      state.phase = 'playing';
      state.roundNumber += 1;
      state.startingPlayerIndex = nextStarter;
      state.currentPlayerIndex = nextStarter;
      state.hEdges = grid.hEdges;
      state.vEdges = grid.vEdges;
      state.boxes = grid.boxes;
      state.turnCount = 0;
      state.lastMove = null;
      state.winnerId = null;
      state.winReason = null;
      for (const p of state.players) {
        state.boxCounts[p.id] = 0;
      }
      const starter = state.players[nextStarter];
      state.lastEvent = `🟦 Ván ${state.roundNumber} bắt đầu! ${starter.name} đi trước.`;
      addLog(state, '🔄', state.lastEvent, rng, starter.id);
      return { state, ok: true };
    }

    case 'reset_game': {
      const grid = createEmptyGrid(rows, cols);
      state.phase = 'playing';
      state.roundNumber = 1;
      state.startingPlayerIndex = 0;
      state.currentPlayerIndex = 0;
      state.hEdges = grid.hEdges;
      state.vEdges = grid.vEdges;
      state.boxes = grid.boxes;
      state.turnCount = 0;
      state.lastMove = null;
      state.draws = 0;
      state.winnerId = null;
      state.winReason = null;
      state.logs = [];
      for (const p of state.players) {
        state.boxCounts[p.id] = 0;
        state.scores[p.id] = 0;
      }
      state.lastEvent = `🟦 Làm mới bàn Nối Ô! ${state.players[0].name} đi trước.`;
      addLog(state, '🔄', state.lastEvent, rng, state.players[0].id);
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
