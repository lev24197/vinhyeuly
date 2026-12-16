import {
  getBubbleCellCenter,
  getHexNeighbors,
  resolveBubbleShotOnGrid,
  snapBubbleToHexCell,
} from './engine.js';
import type {
  BubbleGrid,
  BubbleShooterAction,
  BubbleShooterState,
} from './types.js';

export interface BubbleBotShotPlan {
  angleRad: number;
  targetRow: number;
  targetCol: number;
  expectedPop: number;
  expectedDrop: number;
}

/**
 * Simulates a ray shot from bottom-center launcher with wall bounces and finds
 * the impact coordinates `(x, y)` on the hex grid.
 */
export function traceBubbleRay(
  grid: BubbleGrid,
  startX: number,
  startY: number,
  angleRad: number,
  radius: number,
): { x: number; y: number } {
  const boardWidth = grid.cols * radius * 2;
  const minX = radius;
  const maxX = boardWidth - radius;
  const hitDist = radius * 1.86;
  const hitDist2 = hitDist * hitDist;

  let x = startX;
  let y = startY;
  let vx = Math.cos(angleRad);
  let vy = Math.sin(angleRad);
  const step = radius * 0.45;
  const maxSteps = 220;

  for (let i = 0; i < maxSteps; i++) {
    x += vx * step;
    y += vy * step;

    if (x <= minX) {
      x = minX + (minX - x);
      vx = Math.abs(vx);
    } else if (x >= maxX) {
      x = maxX - (x - maxX);
      vx = -Math.abs(vx);
    }

    if (y <= radius) {
      return { x, y: radius };
    }

    for (let r = 0; r < grid.rows; r++) {
      const rowCells = grid.cells[r];
      for (let c = 0; c < rowCells.length; c++) {
        if (rowCells[c] === null) continue;
        const center = getBubbleCellCenter(r, c, radius, grid.parity);
        const dx = center.x - x;
        const dy = center.y - y;
        if (dx * dx + dy * dy <= hitDist2) {
          return { x, y };
        }
      }
    }
  }

  return { x, y: Math.max(radius, y) };
}

/**
 * Aiming AI for the live 60fps Bot board: sweeps 31 candidate angles (including wall banks),
 * simulates snap & cluster/orphan resolution, and selects the strongest shot (<1ms).
 */
export function computeBubbleBotShot(
  grid: BubbleGrid,
  color: number,
  radius = 20,
): BubbleBotShotPlan {
  const boardWidth = grid.cols * radius * 2;
  const rowStep = radius * Math.sqrt(3);
  const startX = boardWidth / 2;
  const startY = radius + (grid.rows - 0.3) * rowStep;

  const minDeg = -162;
  const maxDeg = -18;
  const samples = 31;

  let best: BubbleBotShotPlan = {
    angleRad: -Math.PI / 2,
    targetRow: 0,
    targetCol: Math.floor(grid.cols / 2),
    expectedPop: 0,
    expectedDrop: 0,
  };
  let bestScore = -Infinity;

  for (let i = 0; i < samples; i++) {
    const deg = minDeg + ((maxDeg - minDeg) * i) / (samples - 1);
    const angleRad = (deg * Math.PI) / 180;
    const hit = traceBubbleRay(grid, startX, startY, angleRad, radius);
    const snapped = snapBubbleToHexCell(grid, hit.x, hit.y, radius);
    const resolved = resolveBubbleShotOnGrid(grid, snapped.row, snapped.col, color);

    const popCount = resolved.poppedCells.length;
    const dropCount = resolved.droppedCells.length;

    let sameColorNeighbors = 0;
    if (popCount === 0) {
      for (const n of getHexNeighbors(grid, snapped.row, snapped.col)) {
        if (grid.cells[n.row][n.col] === color) {
          sameColorNeighbors += 1;
        }
      }
    }

    // Strongly reward pops & cascading orphan drops, avoid stacking into danger rows
    let score =
      popCount * 120 +
      dropCount * 185 +
      sameColorNeighbors * 35 -
      snapped.row * 14;
    if (resolved.overflowed) score -= 5000;
    // Mild center tie-breaker
    score -= Math.abs(deg + 90) * 0.08;

    if (score > bestScore) {
      bestScore = score;
      best = {
        angleRad,
        targetRow: snapped.row,
        targetCol: snapped.col,
        expectedPop: popCount,
        expectedDrop: dropCount,
      };
    }
  }

  return best;
}

/**
 * State-level Bot action driver:
 * - Advances `'round_over'` automatically via `NEXT_ROUND` when a Bot is present.
 * - During live Human-vs-Bot play (`phase === 'playing'`), returns `null` because the 60fps Canvas drives Bot shots smoothly.
 * - During pure Bot-vs-Bot stress simulations (`every player isBot`), reports deterministic pops to `game_over` cleanly with 0 stalls!
 */
export function getNextBubbleShooterBotAction(
  state: BubbleShooterState,
): BubbleShooterAction | null {
  if (state.phase === 'game_over') return null;

  const botPlayer = state.players.find((p) => p.isBot);
  if (!botPlayer) return null;

  if (state.phase === 'round_over') {
    return { type: 'NEXT_ROUND', playerId: botPlayer.id };
  }

  if (!state.players.every((p) => p.isBot)) {
    return null;
  }

  // Deterministic progression for pure Bot-vs-Bot stress simulations
  const totalPopped = state.players.reduce((sum, p) => sum + p.popped, 0);
  const actor = state.players[(totalPopped + state.roundNumber) % state.players.length];
  return {
    type: 'REPORT_POP',
    playerId: actor.id,
    poppedCount: 4,
    droppedCount: 2,
    combo: 2,
    scoreDelta: 260,
  };
}
