import { get2048BoardMaxTile, get2048EmptyCells, slide2048Board } from './engine.js';
import type { Game2048Action, Game2048Board, Game2048Direction, Game2048State } from './types.js';

const ALL_DIRECTIONS: readonly Game2048Direction[] = ['up', 'left', 'right', 'down'] as const;

// Snake-pattern weight matrix favoring top-left corner anchor + smooth gradient
const CORNER_SNAKE_WEIGHTS: readonly (readonly number[])[] = [
  [16, 15, 14, 13],
  [9, 10, 11, 12],
  [8, 7, 6, 5],
  [1, 2, 3, 4],
];

function evaluate2048Board(board: Game2048Board, gainedScore: number): number {
  const emptyCount = get2048EmptyCells(board).length;
  const maxTile = get2048BoardMaxTile(board);

  let weightedPosScore = 0;
  let smoothnessPenalty = 0;
  let mergePotential = 0;
  let monotonicScore = 0;

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const v = board[r][c];
      if (v === 0) continue;

      weightedPosScore += v * CORNER_SNAKE_WEIGHTS[r][c] * 0.35;

      const logV = Math.log2(v);
      if (c + 1 < 4 && board[r][c + 1] > 0) {
        const right = board[r][c + 1];
        if (right === v) mergePotential += v * 0.6;
        smoothnessPenalty += Math.abs(logV - Math.log2(right)) * 4;
        if (r % 2 === 0 ? v >= right : v <= right) {
          monotonicScore += 8;
        }
      }
      if (r + 1 < 4 && board[r + 1][c] > 0) {
        const down = board[r + 1][c];
        if (down === v) mergePotential += v * 0.6;
        smoothnessPenalty += Math.abs(logV - Math.log2(down)) * 4;
        if (v >= down) {
          monotonicScore += 8;
        }
      }
    }
  }

  const cornerAnchorBonus = board[0][0] === maxTile ? maxTile * 2.5 : 0;

  return (
    emptyCount * 160 +
    gainedScore * 1.8 +
    weightedPosScore +
    mergePotential +
    monotonicScore +
    cornerAnchorBonus -
    smoothnessPenalty
  );
}

export function getNextGame2048BotAction(state: Game2048State): Game2048Action | null {
  if (state.phase !== 'playing') return null;

  // Pick unfinished bot with the most remaining moves so bots progress evenly side by side
  const unfinishedBots = state.players.filter(
    (p) => p.isBot && !state.finishedPlayers[p.id] && (state.movesLeft[p.id] ?? 0) > 0
  );
  if (unfinishedBots.length === 0) return null;

  unfinishedBots.sort((a, b) => b.movesLeft - a.movesLeft);
  const bot = unfinishedBots[0];
  const board = state.boards[bot.id];
  if (!board) return null;

  let bestDir: Game2048Direction | null = null;
  let bestScore = -Infinity;

  for (const dir of ALL_DIRECTIONS) {
    const sim = slide2048Board(board, dir);
    if (!sim.moved) continue;
    const score = evaluate2048Board(sim.board, sim.gainedScore);
    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }

  if (!bestDir) return null;

  return {
    type: 'slide',
    playerId: bot.id,
    direction: bestDir,
  };
}
