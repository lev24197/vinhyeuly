import {
  countBoxSides,
  getAdjacentBoxesForEdge,
  getAvailableDotsBoxesEdges,
} from './engine.js';
import type { DotsBoxesAction, DotsBoxesEdge, DotsBoxesState } from './types.js';

/**
 * Estimates how many boxes the opponent can immediately chain-capture if we draw `edge`.
 */
function simulateChainGiveaway(state: DotsBoxesState, edge: DotsBoxesEdge): number {
  const { rows, cols } = state.settings;
  const h = [...state.hEdges];
  const v = [...state.vEdges];

  if (edge.orientation === 'h') h[edge.row * cols + edge.col] = 'sim';
  else v[edge.row * (cols + 1) + edge.col] = 'sim';

  let given = 0;
  let progress = true;
  while (progress) {
    progress = false;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (countBoxSides(h, v, rows, cols, r, c) === 3) {
          // Fill the missing 4th edge of this 3-sided box
          if (h[r * cols + c] === null) h[r * cols + c] = 'sim';
          else if (h[(r + 1) * cols + c] === null) h[(r + 1) * cols + c] = 'sim';
          else if (v[r * (cols + 1) + c] === null) v[r * (cols + 1) + c] = 'sim';
          else if (v[r * (cols + 1) + (c + 1)] === null) v[r * (cols + 1) + (c + 1)] = 'sim';
          given++;
          progress = true;
        }
      }
    }
  }
  return given;
}

export function getNextDotsBoxesBotAction(state: DotsBoxesState): DotsBoxesAction | null {
  if (state.phase !== 'playing') return null;
  const bot = state.players[state.currentPlayerIndex];
  if (!bot?.isBot) return null;

  const available = getAvailableDotsBoxesEdges(state);
  if (available.length === 0) return null;

  const { rows, cols } = state.settings;

  // Priority 1: Take any edge that completes 1 or 2 boxes (preferring 2-box double completion!)
  let bestCapture: DotsBoxesEdge | null = null;
  let bestCaptureCount = 0;
  const safeMoves: DotsBoxesEdge[] = [];
  const riskyMoves: DotsBoxesEdge[] = [];

  for (const edge of available) {
    const adj = getAdjacentBoxesForEdge(edge.orientation, edge.row, edge.col, rows, cols);
    let completes = 0;
    let createsThirdSide = false;

    for (const box of adj) {
      const sides = countBoxSides(state.hEdges, state.vEdges, rows, cols, box.row, box.col);
      if (sides === 3) completes++;
      else if (sides === 2) createsThirdSide = true;
    }

    if (completes > 0) {
      if (completes > bestCaptureCount) {
        bestCaptureCount = completes;
        bestCapture = edge;
      }
    } else if (!createsThirdSide) {
      safeMoves.push(edge);
    } else {
      riskyMoves.push(edge);
    }
  }

  if (bestCapture) {
    return {
      type: 'draw_edge',
      playerId: bot.id,
      orientation: bestCapture.orientation,
      row: bestCapture.row,
      col: bestCapture.col,
    };
  }

  // Priority 2: Safe edge that doesn't create a 3rd side (deterministic variety via turnCount)
  if (safeMoves.length > 0) {
    const pick = safeMoves[(state.turnCount * 7 + state.roundNumber * 3) % safeMoves.length];
    return {
      type: 'draw_edge',
      playerId: bot.id,
      orientation: pick.orientation,
      row: pick.row,
      col: pick.col,
    };
  }

  // Priority 3: Forced sacrifice — give away the SHORTEST chain!
  let bestSacrifice = riskyMoves[0] ?? available[0];
  let minGiveaway = Infinity;
  for (const edge of riskyMoves) {
    const giveaway = simulateChainGiveaway(state, edge);
    if (giveaway < minGiveaway) {
      minGiveaway = giveaway;
      bestSacrifice = edge;
    }
  }

  return {
    type: 'draw_edge',
    playerId: bot.id,
    orientation: bestSacrifice.orientation,
    row: bestSacrifice.row,
    col: bestSacrifice.col,
  };
}
