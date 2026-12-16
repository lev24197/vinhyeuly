import {
  BUBBLE_COLOR_COUNT,
  BUBBLE_COLS,
  BUBBLE_DANGER_ROW,
  BUBBLE_ROWS,
  DEFAULT_BUBBLE_SHOOTER_SETTINGS,
  type BubbleCell,
  type BubbleCoord,
  type BubbleGrid,
  type BubbleShooterAction,
  type BubbleShooterActionResult,
  type BubbleShooterPlayer,
  type BubbleShooterPlayerInput,
  type BubbleShooterSettings,
  type BubbleShooterState,
  type BubbleShotResolution,
  type GameLogEntry,
  type RngProvider,
} from './types.js';

export const defaultBubbleShooterRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

type GridRng = RngProvider | (() => number);

function nextRandomFloat(rng: GridRng): number {
  return typeof rng === 'function' ? rng() : rng.nextFloat();
}

const SQRT3 = Math.sqrt(3);

export function isRowShifted(row: number, parity: 0 | 1): boolean {
  return ((row + parity) & 1) === 1;
}

export function getBubbleRowCols(row: number, cols: number, parity: 0 | 1): number {
  return isRowShifted(row, parity) ? Math.max(1, cols - 1) : cols;
}

export function getBubbleCellCenter(
  row: number,
  col: number,
  radius: number,
  parity: 0 | 1,
): { x: number; y: number } {
  const diam = radius * 2;
  const rowStep = radius * SQRT3;
  const shifted = isRowShifted(row, parity);
  return {
    x: radius + col * diam + (shifted ? radius : 0),
    y: radius + row * rowStep,
  };
}

export function cloneBubbleGrid(grid: BubbleGrid): BubbleGrid {
  return {
    rows: grid.rows,
    cols: grid.cols,
    parity: grid.parity,
    cells: grid.cells.map((r) => [...r]),
  };
}

export function createInitialBubbleGrid(
  rows = BUBBLE_ROWS,
  cols = BUBBLE_COLS,
  filledRows = 4,
  rng: GridRng = defaultBubbleShooterRng,
): BubbleGrid {
  const parity: 0 | 1 = 0;
  const cells: BubbleCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const rowLen = getBubbleRowCols(r, cols, parity);
    const line: BubbleCell[] = new Array<BubbleCell>(rowLen).fill(null);
    if (r < filledRows) {
      for (let c = 0; c < rowLen; c++) {
        // Gentle pair-clustering bias (~30%) makes opening boards crisp & fun to combo!
        if (c > 0 && line[c - 1] !== null && nextRandomFloat(rng) < 0.3) {
          line[c] = line[c - 1];
        } else {
          line[c] = Math.floor(nextRandomFloat(rng) * BUBBLE_COLOR_COUNT) % BUBBLE_COLOR_COUNT;
        }
      }
    }
    cells.push(line);
  }
  return { rows, cols, parity, cells };
}

export function isBubbleCellInBounds(grid: BubbleGrid, row: number, col: number): boolean {
  if (row < 0 || row >= grid.rows) return false;
  const rowCells = grid.cells[row];
  return Boolean(rowCells && col >= 0 && col < rowCells.length);
}

/**
 * Symmetric 6-neighbor hex adjacency accounting for `grid.parity`.
 */
export function getHexNeighbors(grid: BubbleGrid, row: number, col: number): BubbleCoord[] {
  const shifted = isRowShifted(row, grid.parity);
  const deltas: ReadonlyArray<[number, number]> = shifted
    ? [
        [0, -1],
        [0, 1],
        [-1, 0],
        [-1, 1],
        [1, 0],
        [1, 1],
      ]
    : [
        [0, -1],
        [0, 1],
        [-1, -1],
        [-1, 0],
        [1, -1],
        [1, 0],
      ];

  const out: BubbleCoord[] = [];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (isBubbleCellInBounds(grid, nr, nc)) {
      out.push({ row: nr, col: nc });
    }
  }
  return out;
}

export function hasBubbleOverflow(grid: BubbleGrid, dangerRow = BUBBLE_DANGER_ROW): boolean {
  const startRow = Math.max(0, Math.min(dangerRow, grid.rows - 1));
  for (let r = startRow; r < grid.rows; r++) {
    const rowCells = grid.cells[r];
    if (!rowCells) continue;
    for (let c = 0; c < rowCells.length; c++) {
      if (rowCells[c] !== null) return true;
    }
  }
  return false;
}

export function getActiveBubbleColors(grid: BubbleGrid): number[] {
  const present = new Set<number>();
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cells[r].length; c++) {
      const val = grid.cells[r][c];
      if (val !== null) present.add(val);
    }
  }
  if (present.size === 0) {
    return [0, 1, 2, 3, 4, 5];
  }
  return Array.from(present).sort((a, b) => a - b);
}

/**
 * Snaps an incoming bubble position `(x, y)` to the closest valid empty hex cell,
 * prioritizing cells anchored to the ceiling (`row === 0`) or adjacent to an existing bubble.
 */
export function snapBubbleToHexCell(
  grid: BubbleGrid,
  x: number,
  y: number,
  radius: number,
): BubbleCoord {
  let bestAnchored: BubbleCoord | null = null;
  let bestAnchoredDist2 = Infinity;
  let bestAny: BubbleCoord = { row: 0, col: 0 };
  let bestAnyDist2 = Infinity;

  for (let r = 0; r < grid.rows; r++) {
    const rowCells = grid.cells[r];
    for (let c = 0; c < rowCells.length; c++) {
      if (rowCells[c] !== null) continue;
      const center = getBubbleCellCenter(r, c, radius, grid.parity);
      const dx = center.x - x;
      const dy = center.y - y;
      const d2 = dx * dx + dy * dy;

      if (d2 < bestAnyDist2) {
        bestAnyDist2 = d2;
        bestAny = { row: r, col: c };
      }

      const anchored =
        r === 0 ||
        getHexNeighbors(grid, r, c).some((n) => grid.cells[n.row][n.col] !== null);
      if (anchored && d2 < bestAnchoredDist2) {
        bestAnchoredDist2 = d2;
        bestAnchored = { row: r, col: c };
      }
    }
  }

  return bestAnchored ?? bestAny;
}

/**
 * BFS returning all connected cells with the same color as `(startRow, startCol)`.
 */
export function findColorClusterBFS(
  grid: BubbleGrid,
  startRow: number,
  startCol: number,
): BubbleCoord[] {
  if (!isBubbleCellInBounds(grid, startRow, startCol)) return [];
  const targetColor = grid.cells[startRow][startCol];
  if (targetColor === null) return [];

  const visited = new Set<string>();
  const queue: BubbleCoord[] = [{ row: startRow, col: startCol }];
  const cluster: BubbleCoord[] = [];
  visited.add(`${startRow},${startCol}`);

  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    cluster.push(cur);
    for (const n of getHexNeighbors(grid, cur.row, cur.col)) {
      const key = `${n.row},${n.col}`;
      if (visited.has(key)) continue;
      if (grid.cells[n.row][n.col] === targetColor) {
        visited.add(key);
        queue.push(n);
      }
    }
  }

  return cluster;
}

/**
 * BFS from ceiling (`row === 0`) to detect all disconnected floating orphan bubbles.
 */
export function findFloatingOrphans(grid: BubbleGrid): BubbleCoord[] {
  const anchored = new Set<string>();
  const queue: BubbleCoord[] = [];

  if (grid.cells[0]) {
    for (let c = 0; c < grid.cells[0].length; c++) {
      if (grid.cells[0][c] !== null) {
        const key = `0,${c}`;
        anchored.add(key);
        queue.push({ row: 0, col: c });
      }
    }
  }

  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of getHexNeighbors(grid, cur.row, cur.col)) {
      const key = `${n.row},${n.col}`;
      if (anchored.has(key)) continue;
      if (grid.cells[n.row][n.col] !== null) {
        anchored.add(key);
        queue.push(n);
      }
    }
  }

  const orphans: BubbleCoord[] = [];
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cells[r].length; c++) {
      if (grid.cells[r][c] !== null && !anchored.has(`${r},${c}`)) {
        orphans.push({ row: r, col: c });
      }
    }
  }

  return orphans;
}

/**
 * Resolves placing a bubble at `(row, col)`: pops 3+ same-color clusters and drops floating orphans.
 */
export function resolveBubbleShotOnGrid(
  grid: BubbleGrid,
  row: number,
  col: number,
  color: number,
): BubbleShotResolution {
  const next = cloneBubbleGrid(grid);
  const safeRow = Math.max(0, Math.min(next.rows - 1, row));
  const safeCol = Math.max(0, Math.min(next.cells[safeRow].length - 1, col));
  next.cells[safeRow][safeCol] = color;

  const cluster = findColorClusterBFS(next, safeRow, safeCol);
  let poppedCells: BubbleCoord[] = [];
  let droppedCells: BubbleCoord[] = [];

  if (cluster.length >= 3) {
    poppedCells = cluster;
    for (const cell of poppedCells) {
      next.cells[cell.row][cell.col] = null;
    }
    droppedCells = findFloatingOrphans(next);
    for (const orphan of droppedCells) {
      next.cells[orphan.row][orphan.col] = null;
    }
  }

  return {
    grid: next,
    snappedCell: { row: safeRow, col: safeCol },
    poppedCells,
    droppedCells,
    overflowed: hasBubbleOverflow(next),
  };
}

/**
 * Pushes `count` fresh penalty rows onto the top of the hex grid, flipping `parity`
 * each row so existing bubbles shift cleanly without horizontal jumping.
 */
export function pushPenaltyRow(
  grid: BubbleGrid,
  count = 1,
  rng: GridRng = defaultBubbleShooterRng,
): { grid: BubbleGrid; overflowed: boolean } {
  const next = cloneBubbleGrid(grid);
  const safeCount = Math.max(1, Math.min(4, Math.floor(count)));
  let overflowed = false;

  for (let step = 0; step < safeCount; step++) {
    const droppedRow = next.cells[next.rows - 1];
    if (droppedRow?.some((cell) => cell !== null)) {
      overflowed = true;
    }
    next.parity = next.parity === 0 ? 1 : 0;
    const topLen = getBubbleRowCols(0, next.cols, next.parity);
    const freshRow: BubbleCell[] = [];
    for (let c = 0; c < topLen; c++) {
      freshRow.push(Math.floor(nextRandomFloat(rng) * BUBBLE_COLOR_COUNT) % BUBBLE_COLOR_COUNT);
    }
    next.cells.unshift(freshRow);
    next.cells.pop();
  }

  if (hasBubbleOverflow(next)) {
    overflowed = true;
  }

  return { grid: next, overflowed };
}

/**
 * Computes obstacle penalty rows sent to opponent on big pops / orphan drops / combos.
 */
export function computeBubbleAttackRows(
  poppedCount: number,
  droppedCount = 0,
  combo = 1,
): number {
  const totalCleared = Math.max(0, poppedCount) + Math.max(0, droppedCount);
  if (totalCleared < 3) return 0;
  if (totalCleared >= 9 || (totalCleared >= 6 && combo >= 2)) return 2;
  if (totalCleared >= 5 || combo >= 3) return 1;
  return 0;
}

// ============================================================================
// Match State Engine (Multiplayer & Bot Duel Sync)
// ============================================================================

function makeLog(message: string, emoji = '🔮', playerId?: string): GameLogEntry {
  return {
    id: `bs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    emoji,
    message,
    playerId,
  };
}

function appendLog(logs: GameLogEntry[], message: string, emoji = '🔮', playerId?: string): GameLogEntry[] {
  return [...logs.slice(-24), makeLog(message, emoji, playerId)];
}

function sanitizeSettings(
  partial?: Partial<BubbleShooterSettings>,
): BubbleShooterSettings {
  const targetScore =
    typeof partial?.targetScore === 'number' && Number.isFinite(partial.targetScore)
      ? Math.max(500, Math.min(5000, Math.round(partial.targetScore)))
      : DEFAULT_BUBBLE_SHOOTER_SETTINGS.targetScore;
  const targetWins =
    typeof partial?.targetWins === 'number' && Number.isFinite(partial.targetWins)
      ? Math.max(1, Math.min(5, Math.round(partial.targetWins)))
      : DEFAULT_BUBBLE_SHOOTER_SETTINGS.targetWins;
  return { targetScore, targetWins };
}

function syncScoresMap(players: BubbleShooterPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.wins;
  }
  return scores;
}

export function createInitialBubbleShooterState(
  playerInputs: BubbleShooterPlayerInput[],
  settingsPartial?: Partial<BubbleShooterSettings>,
  _rng: RngProvider = defaultBubbleShooterRng,
): BubbleShooterState {
  const settings = sanitizeSettings(settingsPartial);
  const effectiveInputs: BubbleShooterPlayerInput[] =
    playerInputs.length >= 2
      ? playerInputs.slice(0, 2)
      : [
          playerInputs[0] ?? {
            id: 'p1',
            name: 'Bé Gấu',
            avatarId: 'bear',
            color: '#FF4D8D',
          },
          {
            id: 'bot_bubble',
            name: 'Bot Bắn Bóng',
            avatarId: 'cat',
            color: '#00D2FF',
            isBot: true,
          },
        ];

  const players: BubbleShooterPlayer[] = effectiveInputs.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    score: 0,
    popped: 0,
    wins: 0,
    pendingPenaltyRows: 0,
    alive: true,
    combo: 0,
  }));

  const statusText = `Ván 1 · Đạt ${settings.targetScore}đ hoặc làm tràn bảng đối thủ (BO${settings.targetWins * 2 - 1})!`;

  return {
    phase: 'playing',
    settings,
    players,
    scores: syncScoresMap(players),
    roundNumber: 1,
    roundWinnerId: null,
    winnerId: null,
    winReason: null,
    statusText,
    lastEvent: statusText,
    logs: [makeLog('🔮 Bắt đầu Bắn Bóng Đôi 60fps!')],
    updatedAt: Date.now(),
  };
}

function awardRoundWinner(
  prev: BubbleShooterState,
  players: BubbleShooterPlayer[],
  winnerId: string,
  reason: string,
): BubbleShooterState {
  const updatedPlayers = players.map((p) =>
    p.id === winnerId ? { ...p, wins: p.wins + 1 } : p,
  );
  const winner = updatedPlayers.find((p) => p.id === winnerId);
  const matchOver = Boolean(winner && winner.wins >= prev.settings.targetWins);

  const summary = matchOver
    ? `🏆 ${winner?.name ?? 'Người chơi'} vô địch Bắn Bóng Đôi (${winner?.wins}/${prev.settings.targetWins})!`
    : `✨ ${winner?.name ?? 'Người chơi'} thắng Ván #${prev.roundNumber}! (${reason})`;

  return {
    ...prev,
    phase: matchOver ? 'game_over' : 'round_over',
    players: updatedPlayers,
    scores: syncScoresMap(updatedPlayers),
    roundWinnerId: winnerId,
    winnerId: matchOver ? winnerId : null,
    winReason: reason,
    statusText: summary,
    lastEvent: summary,
    logs: appendLog(prev.logs, summary),
    updatedAt: Date.now(),
  };
}

export function applyBubbleShooterAction(
  prevState: BubbleShooterState,
  action: BubbleShooterAction,
  _rng: RngProvider = defaultBubbleShooterRng,
): BubbleShooterActionResult {
  switch (action.type) {
    case 'REPORT_POP': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván đấu chưa hoạt động.' };
      }
      const actorIdx = prevState.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { state: prevState, ok: false, error: 'Không tìm thấy người chơi.' };
      }
      const poppedCount = Math.max(0, Math.min(40, Math.floor(action.poppedCount || 0)));
      const droppedCount = Math.max(0, Math.min(60, Math.floor(action.droppedCount || 0)));
      const combo = Math.max(1, Math.min(20, Math.floor(action.combo || 1)));

      if (poppedCount === 0 && droppedCount === 0) {
        // Missed shot resets combo cleanly
        const resetPlayers = prevState.players.map((p, idx) =>
          idx === actorIdx ? { ...p, combo: 0 } : p,
        );
        return {
          state: { ...prevState, players: resetPlayers, updatedAt: Date.now() },
          ok: true,
        };
      }

      const computedDelta =
        poppedCount * 25 + droppedCount * 45 + (combo > 1 ? (combo - 1) * 30 : 0);
      const scoreDelta =
        typeof action.scoreDelta === 'number' && Number.isFinite(action.scoreDelta)
          ? Math.max(10, Math.min(1000, Math.round(action.scoreDelta)))
          : computedDelta;

      const rawAttack = computeBubbleAttackRows(poppedCount, droppedCount, combo);
      const actor = prevState.players[actorIdx];
      // Counter-defense: cancel own incoming penalty rows before pushing onto opponent!
      const canceled = Math.min(actor.pendingPenaltyRows, rawAttack);
      const netAttack = rawAttack - canceled;

      const nextPlayers = prevState.players.map((p, idx) => {
        if (idx === actorIdx) {
          return {
            ...p,
            score: p.score + scoreDelta,
            popped: p.popped + poppedCount + droppedCount,
            combo,
            pendingPenaltyRows: Math.max(0, p.pendingPenaltyRows - canceled),
          };
        }
        return {
          ...p,
          pendingPenaltyRows: Math.min(6, p.pendingPenaltyRows + netAttack),
        };
      });

      const updatedActor = nextPlayers[actorIdx];
      const attackNote =
        netAttack > 0 ? ` · Đẩy +${netAttack} hàng bóng cản!` : '';
      const eventText = `🔮 ${updatedActor.name} nổ ${poppedCount + droppedCount} bóng (+${scoreDelta}đ${
        combo > 1 ? `, Combo ×${combo}` : ''
      })${attackNote}`;

      if (updatedActor.score >= prevState.settings.targetScore) {
        const wonState = awardRoundWinner(
          prevState,
          nextPlayers,
          updatedActor.id,
          `Chạm mốc ${prevState.settings.targetScore} điểm!`,
        );
        return { state: wonState, ok: true };
      }

      return {
        state: {
          ...prevState,
          players: nextPlayers,
          statusText: eventText,
          lastEvent: eventText,
          logs: appendLog(prevState.logs, eventText),
          updatedAt: Date.now(),
        },
        ok: true,
      };
    }

    case 'CONSUME_PENALTY': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: true };
      }
      const actorIdx = prevState.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { state: prevState, ok: false, error: 'Không tìm thấy người chơi.' };
      }
      const consume = Math.max(
        1,
        Math.min(
          prevState.players[actorIdx].pendingPenaltyRows,
          Math.floor(action.rows ?? prevState.players[actorIdx].pendingPenaltyRows),
        ),
      );
      if (consume <= 0) return { state: prevState, ok: true };

      const nextPlayers = prevState.players.map((p, idx) =>
        idx === actorIdx
          ? { ...p, pendingPenaltyRows: Math.max(0, p.pendingPenaltyRows - consume) }
          : p,
      );
      return {
        state: { ...prevState, players: nextPlayers, updatedAt: Date.now() },
        ok: true,
      };
    }

    case 'PLAYER_OVERFLOW': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc.' };
      }
      const loserIdx = prevState.players.findIndex((p) => p.id === action.playerId);
      if (loserIdx < 0) {
        return { state: prevState, ok: false, error: 'Không tìm thấy người chơi.' };
      }
      const loser = prevState.players[loserIdx];
      const winner = prevState.players.find((p) => p.id !== loser.id) ?? prevState.players[0];
      const nextPlayers = prevState.players.map((p, idx) =>
        idx === loserIdx ? { ...p, alive: false } : p,
      );
      const nextState = awardRoundWinner(
        prevState,
        nextPlayers,
        winner.id,
        `${loser.name} bị tràn vạch nguy hiểm!`,
      );
      return { state: nextState, ok: true };
    }

    case 'NEXT_ROUND':
    case 'next_round': {
      if (prevState.phase === 'game_over') {
        // Convenience: start fresh match if called after game_over
        const resetPlayers = prevState.players.map((p) => ({
          ...p,
          score: 0,
          popped: 0,
          wins: 0,
          pendingPenaltyRows: 0,
          alive: true,
          combo: 0,
        }));
        const msg = `🔮 Trận mới bắt đầu! Đạt ${prevState.settings.targetScore}đ để ghi điểm ván.`;
        return {
          state: {
            ...prevState,
            phase: 'playing',
            players: resetPlayers,
            scores: syncScoresMap(resetPlayers),
            roundNumber: 1,
            roundWinnerId: null,
            winnerId: null,
            winReason: null,
            statusText: msg,
            lastEvent: msg,
            logs: appendLog(prevState.logs, msg),
            updatedAt: Date.now(),
          },
          ok: true,
        };
      }

      const nextRound = prevState.roundNumber + 1;
      const freshPlayers = prevState.players.map((p) => ({
        ...p,
        score: 0,
        popped: 0,
        pendingPenaltyRows: 0,
        alive: true,
        combo: 0,
      }));
      const msg = `🔮 Ván #${nextRound} bắt đầu! Sẵn sàng bắn bóng!`;
      return {
        state: {
          ...prevState,
          phase: 'playing',
          players: freshPlayers,
          scores: syncScoresMap(freshPlayers),
          roundNumber: nextRound,
          roundWinnerId: null,
          winnerId: null,
          winReason: null,
          statusText: msg,
          lastEvent: msg,
          logs: appendLog(prevState.logs, msg),
          updatedAt: Date.now(),
        },
        ok: true,
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const resetPlayers = prevState.players.map((p) => ({
        ...p,
        score: 0,
        popped: 0,
        wins: 0,
        pendingPenaltyRows: 0,
        alive: true,
        combo: 0,
      }));
      const msg = '🔮 Làm mới toàn bộ trận Bắn Bóng Đôi!';
      return {
        state: {
          ...prevState,
          phase: 'playing',
          players: resetPlayers,
          scores: syncScoresMap(resetPlayers),
          roundNumber: 1,
          roundWinnerId: null,
          winnerId: null,
          winReason: null,
          statusText: msg,
          lastEvent: msg,
          logs: appendLog(prevState.logs, msg),
          updatedAt: Date.now(),
        },
        ok: true,
      };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
