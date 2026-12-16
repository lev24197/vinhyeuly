import {
  NONOGRAM_PUZZLES,
  computeGridColClues,
  computeGridRowClues,
} from './puzzles.js';
import {
  DEFAULT_NONOGRAM_SETTINGS,
  NONOGRAM_CELL_COUNT,
  NONOGRAM_GRID_SIZE,
  type GameLogEntry,
  type NonogramAction,
  type NonogramActionResult,
  type NonogramCellState,
  type NonogramPlayer,
  type NonogramPlayerInput,
  type NonogramPuzzleDef,
  type NonogramSettings,
  type NonogramSolvedArtwork,
  type NonogramState,
  type RngProvider,
} from './types.js';

export const NONOGRAM_BASE_REWARD = 150;
export const NONOGRAM_STREAK_STEP = 30;
export const NONOGRAM_HINT_COST = 15;

const defaultNonogramRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function normalizeSettings(partial?: Partial<NonogramSettings>): NonogramSettings {
  const totalPuzzles = Math.max(
    1,
    Math.min(10, Math.floor(partial?.totalPuzzles ?? DEFAULT_NONOGRAM_SETTINGS.totalPuzzles))
  );
  return {
    totalPuzzles,
    gridSize: NONOGRAM_GRID_SIZE,
  };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '🖼️',
  playerId?: string
): GameLogEntry {
  return {
    id: `ng_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly NonogramPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

function cluesEqual(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function getRowClueMatches(
  cells: readonly NonogramCellState[],
  rowClues: readonly number[][],
  size = NONOGRAM_GRID_SIZE
): boolean[] {
  const actual = computeGridRowClues(cells, size);
  return rowClues.map((expected, idx) => cluesEqual(actual[idx] ?? [0], expected));
}

export function getColClueMatches(
  cells: readonly NonogramCellState[],
  colClues: readonly number[][],
  size = NONOGRAM_GRID_SIZE
): boolean[] {
  const actual = computeGridColClues(cells, size);
  return colClues.map((expected, idx) => cluesEqual(actual[idx] ?? [0], expected));
}

/**
 * Authentic Nonogram victory check: returns true as soon as every row AND column
 * satisfies its exact numeric clue signature.
 */
export function isNonogramSolved(
  cells: readonly NonogramCellState[],
  puzzle: NonogramPuzzleDef,
  size = NONOGRAM_GRID_SIZE
): boolean {
  const rowOk = getRowClueMatches(cells, puzzle.rowClues, size).every(Boolean);
  if (!rowOk) return false;
  return getColClueMatches(cells, puzzle.colClues, size).every(Boolean);
}

function clonePuzzle(p: NonogramPuzzleDef): NonogramPuzzleDef {
  return {
    ...p,
    solution: [...p.solution],
    rowClues: p.rowClues.map((r) => [...r]),
    colClues: p.colClues.map((c) => [...c]),
  };
}

function pickNextPuzzle(
  usedPuzzleIds: readonly string[],
  rng: RngProvider
): NonogramPuzzleDef {
  const usedSet = new Set(usedPuzzleIds);
  const fresh = NONOGRAM_PUZZLES.filter((p) => !usedSet.has(p.id));
  const pool = fresh.length > 0 ? fresh : NONOGRAM_PUZZLES;
  const idx = Math.floor(rng.nextFloat() * pool.length) % pool.length;
  return clonePuzzle(pool[idx]);
}

function createEmptyCells(): NonogramCellState[] {
  return new Array<NonogramCellState>(NONOGRAM_CELL_COUNT).fill(0);
}

function buildFreshMatch(
  inputs: readonly NonogramPlayerInput[],
  settings: NonogramSettings,
  roundWins: Record<string, number>,
  rng: RngProvider
): NonogramState {
  const clamped = inputs.slice(0, 4);
  const players: NonogramPlayer[] = clamped.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    score: 0,
    solvedCount: 0,
    skippedCount: 0,
    streak: 0,
    bestStreak: 0,
  }));

  const normalizedRoundWins: Record<string, number> = { ...roundWins };
  for (const p of players) {
    if (typeof normalizedRoundWins[p.id] !== 'number') {
      normalizedRoundWins[p.id] = 0;
    }
  }

  const now = rng.now();
  const firstPuzzle = pickNextPuzzle([], rng);
  const activePlayer = players[0];
  const startMsg = `Bắt đầu ${settings.totalPuzzles} bức tranh Nonogram 5×5! Lượt ${activePlayer?.name ?? 'P1'} giải mật mã số!`;

  return {
    phase: 'playing',
    settings,
    gridSize: settings.gridSize,
    currentRound: 1,
    totalPuzzles: settings.totalPuzzles,
    currentTurnIndex: 0,
    currentPuzzle: firstPuzzle,
    cells: createEmptyCells(),
    hintsUsedThisPuzzle: 0,
    pendingHintDebt: 0,
    usedPuzzleIds: [firstPuzzle.id],
    lastSolvedArtwork: null,
    history: [],
    players,
    scores: buildScoresMap(players),
    roundWins: normalizedRoundWins,
    winnerId: null,
    winReason: null,
    statusText: `Tranh 1/${settings.totalPuzzles} — Lượt ${activePlayer?.name ?? 'P1'} giải mật mã!`,
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0, '🖼️')],
    updatedAt: now,
  };
}

function finishCurrentPuzzle(
  state: NonogramState,
  activePlayer: NonogramPlayer,
  skipped: boolean,
  pendingHintDebtOverride: number,
  playersBeforeAward: NonogramPlayer[],
  now: number,
  rng: RngProvider
): NonogramState {
  let pointsAwarded = 0;
  let nextStreak = 0;

  if (!skipped) {
    nextStreak = activePlayer.streak + 1;
    const streakBonus = nextStreak >= 2 ? (nextStreak - 1) * NONOGRAM_STREAK_STEP : 0;
    pointsAwarded = Math.max(
      50,
      NONOGRAM_BASE_REWARD + streakBonus - pendingHintDebtOverride
    );
  }

  const nextPlayers = playersBeforeAward.map((p, idx) => {
    if (idx !== state.currentTurnIndex) return p;
    if (skipped) {
      return {
        ...p,
        skippedCount: p.skippedCount + 1,
        streak: 0,
      };
    }
    return {
      ...p,
      score: p.score + pointsAwarded,
      solvedCount: p.solvedCount + 1,
      streak: nextStreak,
      bestStreak: Math.max(p.bestStreak, nextStreak),
    };
  });

  const artwork: NonogramSolvedArtwork = {
    roundNumber: state.currentRound,
    puzzleId: state.currentPuzzle.id,
    title: state.currentPuzzle.title,
    emoji: state.currentPuzzle.emoji,
    accentHex: state.currentPuzzle.accentHex,
    solution: [...state.currentPuzzle.solution],
    playerId: activePlayer.id,
    playerName: activePlayer.name,
    pointsAwarded,
    skipped,
  };

  const eventText = skipped
    ? `⏭️ ${activePlayer.name} bỏ qua tranh ${artwork.emoji} ${artwork.title}!`
    : nextStreak >= 2
      ? `✨ ${activePlayer.name} giải ra ${artwork.emoji} ${artwork.title} (+${pointsAwarded}đ · 🔥 x${nextStreak})!`
      : `✨ ${activePlayer.name} giải ra ${artwork.emoji} ${artwork.title} (+${pointsAwarded}đ)!`;

  const nextHistory = [...state.history, artwork];
  const nextLogs = [
    ...state.logs.slice(-24),
    createLog(eventText, now, state.logs.length, skipped ? '⏭️' : artwork.emoji, activePlayer.id),
  ];

  if (state.currentRound >= state.totalPuzzles) {
    const sorted = [...nextPlayers].sort(
      (a, b) => b.score - a.score || b.solvedCount - a.solvedCount
    );
    const top = sorted[0];
    const isTie =
      sorted.length >= 2 &&
      sorted[0].score === sorted[1].score &&
      sorted[0].solvedCount === sorted[1].solvedCount;
    const winnerId = isTie ? null : (top?.id ?? null);
    const nextRoundWins = { ...state.roundWins };
    if (winnerId) {
      nextRoundWins[winnerId] = (nextRoundWins[winnerId] ?? 0) + 1;
    } else if (isTie) {
      for (const p of nextPlayers) {
        if (p.score === top?.score) {
          nextRoundWins[p.id] = (nextRoundWins[p.id] ?? 0) + 1;
        }
      }
    }

    const winReason = isTie
      ? `🤝 Hòa điểm siêu trí tuệ (${top?.score ?? 0}đ)! Hai họa sĩ mật mã ngang tài!`
      : `🏆 ${top?.name ?? 'Người chơi'} chiến thắng với ${top?.score ?? 0}đ (${top?.solvedCount ?? 0} bức tranh)!`;

    return {
      ...state,
      phase: 'game_over',
      cells: state.currentPuzzle.solution.map((v) => (v === 1 ? 1 : 0)),
      lastSolvedArtwork: artwork,
      history: nextHistory,
      players: nextPlayers,
      scores: buildScoresMap(nextPlayers),
      roundWins: nextRoundWins,
      winnerId,
      winReason,
      statusText: winReason,
      lastEvent: eventText,
      logs: [...nextLogs.slice(-24), createLog(winReason, now, state.logs.length + 1, '🏆')],
      updatedAt: now,
    };
  }

  const nextRound = state.currentRound + 1;
  const nextTurnIndex =
    nextPlayers.length > 0 ? (state.currentTurnIndex + 1) % nextPlayers.length : 0;
  const nextPuzzle = pickNextPuzzle(state.usedPuzzleIds, rng);
  const nextActive = nextPlayers[nextTurnIndex];

  return {
    ...state,
    phase: 'playing',
    currentRound: nextRound,
    currentTurnIndex: nextTurnIndex,
    currentPuzzle: nextPuzzle,
    cells: createEmptyCells(),
    hintsUsedThisPuzzle: 0,
    pendingHintDebt: 0,
    usedPuzzleIds: [...state.usedPuzzleIds, nextPuzzle.id],
    lastSolvedArtwork: artwork,
    history: nextHistory,
    players: nextPlayers,
    scores: buildScoresMap(nextPlayers),
    statusText: `Tranh ${nextRound}/${state.totalPuzzles} — Lượt ${nextActive?.name ?? 'P1'} giải mật mã!`,
    lastEvent: eventText,
    logs: nextLogs,
    updatedAt: now,
  };
}

export function createInitialNonogramState(
  playerInputs: readonly NonogramPlayerInput[],
  settings?: Partial<NonogramSettings>,
  rng: RngProvider = defaultNonogramRng
): NonogramState {
  const normalized = normalizeSettings(settings);
  return buildFreshMatch(playerInputs, normalized, {}, rng);
}

export function applyNonogramAction(
  state: NonogramState,
  action: NonogramAction,
  rng: RngProvider = defaultNonogramRng
): NonogramActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    return {
      state: buildFreshMatch(state.players, state.settings, state.roundWins, rng),
      ok: true,
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Ván đấu đã kết thúc.' };
  }

  const activePlayer = state.players[state.currentTurnIndex];
  if (!activePlayer) {
    return { state, ok: false, error: 'Không tìm thấy người chơi hiện tại.' };
  }
  if (action.playerId !== activePlayer.id) {
    return {
      state,
      ok: false,
      error: `Chưa đến lượt của bạn (đang là lượt ${activePlayer.name}).`,
    };
  }

  if (action.type === 'CLEAR_BOARD') {
    return {
      state: {
        ...state,
        cells: createEmptyCells(),
        statusText: `${activePlayer.name} đã xóa bảng — bắt đầu tô lại nhé!`,
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'SKIP_PUZZLE') {
    return {
      state: finishCurrentPuzzle(
        state,
        activePlayer,
        true,
        state.pendingHintDebt,
        state.players,
        now,
        rng
      ),
      ok: true,
    };
  }

  if (action.type === 'COMPLETE_PUZZLE') {
    if (!isNonogramSolved(state.cells, state.currentPuzzle, state.gridSize)) {
      return { state, ok: false, error: 'Các hàng và cột chưa khớp hoàn toàn mật mã số!' };
    }
    return {
      state: finishCurrentPuzzle(
        state,
        activePlayer,
        false,
        state.pendingHintDebt,
        state.players,
        now,
        rng
      ),
      ok: true,
    };
  }

  if (action.type === 'USE_HINT') {
    // Prefer fixing a wrong fill first, otherwise fill the next missing target cell
    let targetIdx = state.cells.findIndex(
      (cell, idx) => state.currentPuzzle.solution[idx] === 0 && cell === 1
    );
    let nextVal: NonogramCellState = 2;

    if (targetIdx < 0) {
      targetIdx = state.cells.findIndex(
        (cell, idx) => state.currentPuzzle.solution[idx] === 1 && cell !== 1
      );
      nextVal = 1;
    }

    if (targetIdx < 0) {
      return { state, ok: false, error: 'Tất cả ô chính xác đã được tô rồi!' };
    }

    const nextCells = [...state.cells];
    nextCells[targetIdx] = nextVal;

    const immediateDeduct = Math.min(activePlayer.score, NONOGRAM_HINT_COST);
    const deferredDebt = NONOGRAM_HINT_COST - immediateDeduct;
    const nextPlayers = state.players.map((p, idx) =>
      idx === state.currentTurnIndex ? { ...p, score: p.score - immediateDeduct } : p
    );
    const nextDebt = state.pendingHintDebt + deferredDebt;

    if (isNonogramSolved(nextCells, state.currentPuzzle, state.gridSize)) {
      const updatedActive = nextPlayers[state.currentTurnIndex];
      return {
        state: finishCurrentPuzzle(
          {
            ...state,
            cells: nextCells,
            hintsUsedThisPuzzle: state.hintsUsedThisPuzzle + 1,
            pendingHintDebt: nextDebt,
          },
          updatedActive,
          false,
          nextDebt,
          nextPlayers,
          now,
          rng
        ),
        ok: true,
      };
    }

    const row = Math.floor(targetIdx / state.gridSize) + 1;
    const col = (targetIdx % state.gridSize) + 1;
    const hintMsg = `💡 Gợi ý hàng ${row}, cột ${col} (-${NONOGRAM_HINT_COST}đ)!`;

    return {
      state: {
        ...state,
        cells: nextCells,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        hintsUsedThisPuzzle: state.hintsUsedThisPuzzle + 1,
        pendingHintDebt: nextDebt,
        statusText: hintMsg,
        lastEvent: hintMsg,
        logs: [
          ...state.logs.slice(-24),
          createLog(hintMsg, now, state.logs.length, '💡', activePlayer.id),
        ],
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'TOGGLE_CELL') {
    const idx = action.index;
    if (!Number.isInteger(idx) || idx < 0 || idx >= NONOGRAM_CELL_COUNT) {
      return { state, ok: false, error: 'Vị trí ô không hợp lệ.' };
    }
    if (action.mode !== 'fill' && action.mode !== 'mark') {
      return { state, ok: false, error: 'Chế độ tô/đánh dấu không hợp lệ.' };
    }

    const nextCells = [...state.cells];
    const currentVal = nextCells[idx];
    if (action.mode === 'fill') {
      nextCells[idx] = currentVal === 1 ? 0 : 1;
    } else {
      nextCells[idx] = currentVal === 2 ? 0 : 2;
    }

    if (isNonogramSolved(nextCells, state.currentPuzzle, state.gridSize)) {
      return {
        state: finishCurrentPuzzle(
          { ...state, cells: nextCells },
          activePlayer,
          false,
          state.pendingHintDebt,
          state.players,
          now,
          rng
        ),
        ok: true,
      };
    }

    return {
      state: {
        ...state,
        cells: nextCells,
        updatedAt: now,
      },
      ok: true,
    };
  }

  return { state, ok: false, error: 'Hành động không được hỗ trợ.' };
}
