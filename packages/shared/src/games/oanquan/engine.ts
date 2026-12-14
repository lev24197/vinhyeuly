import {
  DEFAULT_OANQUAN_SETTINGS,
  type OanQuanAction,
  type OanQuanActionResult,
  type OanQuanCell,
  type OanQuanDirection,
  type OanQuanMoveSummary,
  type OanQuanPlayer,
  type OanQuanPlayerInput,
  type OanQuanRng,
  type OanQuanSettings,
  type OanQuanState,
} from './types.js';

const BOARD_SIZE = 12;
const QUAN_LEFT = 0;
const QUAN_RIGHT = 6;
const SIDE_0_CELLS = [1, 2, 3, 4, 5] as const;
const SIDE_1_CELLS = [7, 8, 9, 10, 11] as const;
const MAX_SOW_LOOPS = 120;

const defaultOanQuanRng: OanQuanRng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

export function isOanQuanQuanCell(index: number): boolean {
  return index === QUAN_LEFT || index === QUAN_RIGHT;
}

export function getOanQuanSideCells(side: 0 | 1): readonly number[] {
  return side === 0 ? SIDE_0_CELLS : SIDE_1_CELLS;
}

export function isOanQuanCellEmpty(cell: OanQuanCell): boolean {
  return !cell.hasQuan && cell.smallStones === 0;
}

export function getOanQuanCellPoints(cell: OanQuanCell, quanValue = DEFAULT_OANQUAN_SETTINGS.quanValue): number {
  return (cell.hasQuan ? quanValue : 0) + cell.smallStones;
}

function stepCellIndex(index: number, direction: OanQuanDirection): number {
  return direction === 'cw'
    ? (index + 1) % BOARD_SIZE
    : (index + BOARD_SIZE - 1) % BOARD_SIZE;
}

function createInitialCells(stonesPerCell: number): OanQuanCell[] {
  const cells: OanQuanCell[] = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    const isQuan = isOanQuanQuanCell(i);
    cells.push({
      index: i,
      isQuan,
      hasQuan: isQuan,
      smallStones: isQuan ? 0 : stonesPerCell,
    });
  }
  return cells;
}

function cloneCells(cells: OanQuanCell[]): OanQuanCell[] {
  return cells.map((c) => ({ ...c }));
}

function clonePlayers(players: OanQuanPlayer[]): OanQuanPlayer[] {
  return players.map((p) => ({ ...p }));
}

function normalizeSettings(partial?: Partial<OanQuanSettings>): OanQuanSettings {
  const initialStonesPerCell = Math.max(
    1,
    Math.min(10, Math.floor(partial?.initialStonesPerCell ?? DEFAULT_OANQUAN_SETTINGS.initialStonesPerCell))
  );
  const quanValue = Math.max(
    5,
    Math.min(20, Math.floor(partial?.quanValue ?? DEFAULT_OANQUAN_SETTINGS.quanValue))
  );
  const maxTurns = Math.max(
    20,
    Math.min(300, Math.floor(partial?.maxTurns ?? DEFAULT_OANQUAN_SETTINGS.maxTurns))
  );
  return { initialStonesPerCell, quanValue, maxTurns };
}

function buildRoundState(
  inputs: OanQuanPlayerInput[],
  settings: OanQuanSettings,
  roundNumber: number,
  startingPlayerIndex: number,
  roundWins: Record<string, number>
): OanQuanState {
  const clampedPlayers = inputs.slice(0, 2);
  const players: OanQuanPlayer[] = clampedPlayers.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    side: (idx === 0 ? 0 : 1) as 0 | 1,
    score: 0,
    capturedQuan: 0,
    debt: 0,
    movesMade: 0,
  }));

  const normalizedStart = players.length > 0 ? startingPlayerIndex % players.length : 0;
  const starter = players[normalizedStart];

  return {
    phase: 'playing',
    settings,
    players,
    currentPlayerIndex: normalizedStart,
    cells: createInitialCells(settings.initialStonesPerCell),
    roundNumber,
    turnCount: 0,
    lastMove: null,
    lastEvent: starter
      ? `Ván ${roundNumber} bắt đầu! Đến lượt ${starter.name} rải quân.`
      : `Ván ${roundNumber} bắt đầu!`,
    winnerId: null,
    winReason: null,
    roundWins: { ...roundWins },
  };
}

export function createInitialOanQuanState(
  players: OanQuanPlayerInput[],
  settings?: Partial<OanQuanSettings>,
  _rng: OanQuanRng = defaultOanQuanRng
): OanQuanState {
  const resolved = normalizeSettings(settings);
  const wins: Record<string, number> = {};
  for (const p of players.slice(0, 2)) {
    wins[p.id] = 0;
  }
  return buildRoundState(players, resolved, 1, 0, wins);
}

export function getOanQuanLegalMoves(
  state: OanQuanState,
  playerId: string
): Array<{ cellIndex: number; direction: OanQuanDirection }> {
  if (state.phase !== 'playing') return [];
  const active = state.players[state.currentPlayerIndex];
  if (!active || active.id !== playerId) return [];

  const ownCells = getOanQuanSideCells(active.side);
  const moves: Array<{ cellIndex: number; direction: OanQuanDirection }> = [];
  for (const cellIndex of ownCells) {
    if (state.cells[cellIndex] && state.cells[cellIndex].smallStones > 0) {
      moves.push({ cellIndex, direction: 'cw' });
      moves.push({ cellIndex, direction: 'ccw' });
    }
  }
  return moves;
}

function areBothQuanEmpty(cells: OanQuanCell[]): boolean {
  return isOanQuanCellEmpty(cells[QUAN_LEFT]) && isOanQuanCellEmpty(cells[QUAN_RIGHT]);
}

function isSideEmpty(cells: OanQuanCell[], side: 0 | 1): boolean {
  return getOanQuanSideCells(side).every((idx) => cells[idx].smallStones === 0);
}

function ensureSideHasStonesForTurn(
  cells: OanQuanCell[],
  players: OanQuanPlayer[],
  playerIdx: number
): boolean {
  const player = players[playerIdx];
  if (!player) return false;
  if (!isSideEmpty(cells, player.side)) return false;

  // Authentic "rải dân / vay quân": spend up to 5 captured stones, borrow the rest as debt
  const needed = 5;
  const paidFromScore = Math.min(player.score, needed);
  player.score -= paidFromScore;
  const borrowed = needed - paidFromScore;
  player.debt += borrowed;

  for (const idx of getOanQuanSideCells(player.side)) {
    cells[idx].smallStones += 1;
  }
  return true;
}

function finalizeOanQuanGame(
  cells: OanQuanCell[],
  players: OanQuanPlayer[],
  roundWins: Record<string, number>,
  reasonPrefix: string
): {
  winnerId: string | null;
  winReason: string;
  lastEvent: string;
  updatedWins: Record<string, number>;
} {
  // Sweep remaining citizen stones to each side's owner ("Hết quan, tàn dân, thu quân, kéo về")
  for (const player of players) {
    for (const idx of getOanQuanSideCells(player.side)) {
      player.score += cells[idx].smallStones;
      cells[idx].smallStones = 0;
    }
  }

  // Settle any borrowed debt cleanly
  for (const player of players) {
    if (player.debt > 0) {
      player.score -= player.debt;
    }
  }

  const p0 = players[0];
  const p1 = players[1];
  const updatedWins = { ...roundWins };

  if (!p0 || !p1) {
    const sole = p0 ?? p1 ?? null;
    if (sole) updatedWins[sole.id] = (updatedWins[sole.id] ?? 0) + 1;
    return {
      winnerId: sole ? sole.id : null,
      winReason: reasonPrefix,
      lastEvent: reasonPrefix,
      updatedWins,
    };
  }

  if (p0.score > p1.score) {
    updatedWins[p0.id] = (updatedWins[p0.id] ?? 0) + 1;
    const msg = `${reasonPrefix} ${p0.name} thắng ${p0.score} - ${p1.score}!`;
    return { winnerId: p0.id, winReason: msg, lastEvent: msg, updatedWins };
  }
  if (p1.score > p0.score) {
    updatedWins[p1.id] = (updatedWins[p1.id] ?? 0) + 1;
    const msg = `${reasonPrefix} ${p1.name} thắng ${p1.score} - ${p0.score}!`;
    return { winnerId: p1.id, winReason: msg, lastEvent: msg, updatedWins };
  }

  const tieMsg = `${reasonPrefix} Hòa nhau ${p0.score} - ${p1.score}!`;
  return { winnerId: null, winReason: tieMsg, lastEvent: tieMsg, updatedWins };
}

export function applyOanQuanAction(
  state: OanQuanState,
  action: OanQuanAction,
  _rng: OanQuanRng = defaultOanQuanRng
): OanQuanActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (actorIdx === -1) {
    return { state, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'reset_game': {
      const inputs: OanQuanPlayerInput[] = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      }));
      const fresh = createInitialOanQuanState(inputs, state.settings);
      return { state: fresh, ok: true };
    }

    case 'next_round': {
      if (state.phase !== 'game_over') {
        return { state, ok: false, error: 'Ván hiện tại chưa kết thúc.' };
      }
      const inputs: OanQuanPlayerInput[] = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      }));
      const nextRoundNumber = state.roundNumber + 1;
      const nextStarter = nextRoundNumber % Math.max(1, inputs.length);
      const nextState = buildRoundState(
        inputs,
        state.settings,
        nextRoundNumber,
        nextStarter,
        state.roundWins
      );
      return { state: nextState, ok: true };
    }

    case 'sow': {
      if (state.phase !== 'playing') {
        return { state, ok: false, error: 'Ván chơi đã kết thúc.' };
      }
      if (actorIdx !== state.currentPlayerIndex) {
        return { state, ok: false, error: 'Chưa đến lượt của bạn.' };
      }
      if (action.direction !== 'cw' && action.direction !== 'ccw') {
        return { state, ok: false, error: 'Hướng rải quân không hợp lệ.' };
      }

      const actor = state.players[actorIdx];
      const ownCells = getOanQuanSideCells(actor.side);
      if (!ownCells.includes(action.cellIndex)) {
        return { state, ok: false, error: 'Chỉ được chọn ô dân thuộc phía của mình.' };
      }

      const chosenCell = state.cells[action.cellIndex];
      if (!chosenCell || chosenCell.smallStones <= 0) {
        return { state, ok: false, error: 'Ô đã chọn không có quân để rải.' };
      }

      const cells = cloneCells(state.cells);
      const players = clonePlayers(state.players);
      const activePlayer = players[actorIdx];

      const visitedCells: number[] = [action.cellIndex];
      const capturedCells: number[] = [];
      let capturedPoints = 0;
      let capturedQuanCount = 0;
      let sowedSteps = 0;

      let pos = action.cellIndex;
      let hand = cells[pos].smallStones;
      cells[pos].smallStones = 0;

      let loopGuard = 0;
      while (hand > 0 && loopGuard < MAX_SOW_LOOPS) {
        loopGuard++;
        while (hand > 0) {
          pos = stepCellIndex(pos, action.direction);
          cells[pos].smallStones += 1;
          hand -= 1;
          sowedSteps += 1;
          visitedCells.push(pos);
        }

        const nextPos = stepCellIndex(pos, action.direction);
        const nextCell = cells[nextPos];

        // Case A: Next cell is a non-empty citizen cell -> pick up and keep sowing
        if (!nextCell.isQuan && nextCell.smallStones > 0) {
          hand = nextCell.smallStones;
          nextCell.smallStones = 0;
          pos = nextPos;
          visitedCells.push(pos);
          continue;
        }

        // Case B: Next cell is a non-empty Quan cell -> turn stops
        if (nextCell.isQuan && !isOanQuanCellEmpty(nextCell)) {
          break;
        }

        // Case C: Next cell is empty -> attempt chained captures!
        let probeEmptyPos = nextPos;
        let captureGuard = 0;
        while (captureGuard < BOARD_SIZE) {
          captureGuard++;
          if (!isOanQuanCellEmpty(cells[probeEmptyPos])) {
            break;
          }
          const targetPos = stepCellIndex(probeEmptyPos, action.direction);
          const targetCell = cells[targetPos];
          if (isOanQuanCellEmpty(targetCell)) {
            // Two empty cells in a row ("cách đôi") -> stop capturing
            break;
          }

          const pts = getOanQuanCellPoints(targetCell, state.settings.quanValue);
          if (targetCell.hasQuan) {
            capturedQuanCount += 1;
            activePlayer.capturedQuan += 1;
          }
          capturedPoints += pts;
          activePlayer.score += pts;
          targetCell.hasQuan = false;
          targetCell.smallStones = 0;
          capturedCells.push(targetPos);

          // Check if we can chain another empty -> non-empty capture
          probeEmptyPos = stepCellIndex(targetPos, action.direction);
        }
        break;
      }

      activePlayer.movesMade += 1;
      const nextTurnCount = state.turnCount + 1;
      const nextPlayerIndex = (state.currentPlayerIndex + 1) % players.length;

      let redealTriggeredFor: string | null = null;
      let phase: OanQuanState['phase'] = 'playing';
      let winnerId: string | null = null;
      let winReason: string | null = null;
      let updatedWins = { ...state.roundWins };
      let lastEvent: string;

      if (areBothQuanEmpty(cells)) {
        phase = 'game_over';
        const fin = finalizeOanQuanGame(
          cells,
          players,
          state.roundWins,
          'Hết cả hai ô Quan, thu quân tính điểm!'
        );
        winnerId = fin.winnerId;
        winReason = fin.winReason;
        lastEvent = fin.lastEvent;
        updatedWins = fin.updatedWins;
      } else if (nextTurnCount >= state.settings.maxTurns) {
        phase = 'game_over';
        const fin = finalizeOanQuanGame(
          cells,
          players,
          state.roundWins,
          'Đạt giới hạn lượt chơi, thu quân tính điểm!'
        );
        winnerId = fin.winnerId;
        winReason = fin.winReason;
        lastEvent = fin.lastEvent;
        updatedWins = fin.updatedWins;
      } else {
        // Auto-redeal / borrow 5 stones if the upcoming player has 0 citizen stones
        const didRedeal = ensureSideHasStonesForTurn(cells, players, nextPlayerIndex);
        if (didRedeal) {
          redealTriggeredFor = players[nextPlayerIndex].id;
        }

        const dirLabel = action.direction === 'cw' ? 'thuận chiều' : 'ngược chiều';
        const captureLabel =
          capturedPoints > 0
            ? capturedQuanCount > 0
              ? ` ăn Quan (+${capturedPoints} điểm)!`
              : ` ăn được +${capturedPoints} điểm!`
            : '.';
        const redealLabel = redealTriggeredFor
          ? ` ${players[nextPlayerIndex].name} hết dân nên rải lại 5 quân.`
          : '';
        lastEvent = `${activePlayer.name} rải ô #${action.cellIndex} (${dirLabel})${captureLabel}${redealLabel}`;
      }

      const lastMove: OanQuanMoveSummary = {
        playerId: activePlayer.id,
        startCell: action.cellIndex,
        direction: action.direction,
        sowedSteps,
        visitedCells,
        capturedCells,
        capturedPoints,
        capturedQuanCount,
        redealTriggeredFor,
      };

      return {
        state: {
          ...state,
          phase,
          players,
          currentPlayerIndex: phase === 'game_over' ? state.currentPlayerIndex : nextPlayerIndex,
          cells,
          turnCount: nextTurnCount,
          lastMove,
          lastEvent,
          winnerId,
          winReason,
          roundWins: updatedWins,
        },
        ok: true,
      };
    }

    default:
      return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
