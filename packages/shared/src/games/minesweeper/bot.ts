import { getMinesweeperNeighbors } from './engine.js';
import type { MinesweeperAction, MinesweeperCoord, MinesweeperState } from './types.js';

export function getNextMinesweeperBotAction(state: MinesweeperState): MinesweeperAction | null {
  if (state.phase !== 'playing') return null;

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || !activePlayer.isBot) return null;

  const { rows, cols, board } = state;

  // First click: open near the center for maximum flood-fill area
  if (!state.minesPlaced) {
    const cr = Math.floor(rows / 2);
    const cc = Math.floor(cols / 2);
    const center = board[cr * cols + cc];
    if (!center.revealed && !center.flaggedBy) {
      return { type: 'reveal_cell', playerId: activePlayer.id, r: cr, c: cc };
    }
  }

  // Logical deduction pass 1: find guaranteed-safe reveals or guaranteed-mine flags
  let guaranteedFlag: MinesweeperCoord | null = null;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = board[r * cols + c];
      if (!cell.revealed || cell.hasMine || cell.adjacentMines === 0) continue;

      const neighbors = getMinesweeperNeighbors(r, c, rows, cols);
      let knownMines = 0;
      const unknowns: MinesweeperCoord[] = [];

      for (const n of neighbors) {
        const nc = board[n.r * cols + n.c];
        if (nc.exploded || nc.flaggedBy !== null) {
          knownMines += 1;
        } else if (!nc.revealed) {
          unknowns.push(n);
        }
      }

      if (unknowns.length === 0) continue;

      // All surrounding mines are accounted for -> every remaining hidden neighbor is 100% safe!
      if (knownMines === cell.adjacentMines) {
        return {
          type: 'reveal_cell',
          playerId: activePlayer.id,
          r: unknowns[0].r,
          c: unknowns[0].c,
        };
      }

      // Every remaining hidden neighbor MUST be a mine -> remember to flag for +3 bonus!
      if (knownMines + unknowns.length === cell.adjacentMines && !guaranteedFlag) {
        guaranteedFlag = unknowns[0];
      }
    }
  }

  if (guaranteedFlag) {
    return {
      type: 'toggle_flag',
      playerId: activePlayer.id,
      r: guaranteedFlag.r,
      c: guaranteedFlag.c,
    };
  }

  // Heuristic pass 2: pick unflagged hidden cell with lowest estimated mine risk
  const hiddenCells: MinesweeperCoord[] = [];
  let totalFlaggedOrExploded = 0;
  for (let i = 0; i < board.length; i++) {
    const cell = board[i];
    if (cell.exploded || cell.flaggedBy !== null) {
      totalFlaggedOrExploded += 1;
    } else if (!cell.revealed) {
      hiddenCells.push({ r: cell.r, c: cell.c });
    }
  }

  if (hiddenCells.length === 0) return null;

  const remainingMinesEst = Math.max(0, state.mineCount - totalFlaggedOrExploded);
  const globalRisk = remainingMinesEst / hiddenCells.length;

  let bestCell = hiddenCells[0];
  let bestRisk = Infinity;

  for (const cand of hiddenCells) {
    const neighbors = getMinesweeperNeighbors(cand.r, cand.c, rows, cols);
    let maxLocalRisk = -1;

    for (const n of neighbors) {
      const nc = board[n.r * cols + n.c];
      if (!nc.revealed || nc.hasMine || nc.adjacentMines === 0) continue;

      const nNeighbors = getMinesweeperNeighbors(nc.r, nc.c, rows, cols);
      let nKnown = 0;
      let nUnknown = 0;
      for (const nn of nNeighbors) {
        const nnc = board[nn.r * cols + nn.c];
        if (nnc.exploded || nnc.flaggedBy !== null) nKnown += 1;
        else if (!nnc.revealed) nUnknown += 1;
      }

      if (nUnknown > 0) {
        const prob = Math.max(0, nc.adjacentMines - nKnown) / nUnknown;
        if (prob > maxLocalRisk) maxLocalRisk = prob;
      }
    }

    const risk = maxLocalRisk >= 0 ? maxLocalRisk : globalRisk;
    if (risk < bestRisk) {
      bestRisk = risk;
      bestCell = cand;
    }
  }

  return {
    type: 'reveal_cell',
    playerId: activePlayer.id,
    r: bestCell.r,
    c: bestCell.c,
  };
}
