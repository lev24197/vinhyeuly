import type { RngProvider } from '../monopoly/types.js';
import {
  SUDOKU_CELL_COUNT,
  SUDOKU_SIZE,
  type SudokuDuelAction,
  type SudokuDuelState,
} from './types.js';

/**
 * Picks the next realistic cell placement for a Sudoku bot (preferring the most constrained empty cell).
 */
export function chooseSudokuBotPlacement(
  state: SudokuDuelState,
  botId: string,
  rng?: RngProvider | (() => number)
): { index: number; digit: number } | null {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot || bot.finished || bot.failed) return null;

  // Pick empty cell whose row + col already have the most filled digits (most natural human deduction)
  let bestIdx = -1;
  let bestConstraint = -1;

  for (let idx = 0; idx < SUDOKU_CELL_COUNT; idx += 1) {
    if (bot.board[idx] !== 0) continue;
    const r = Math.floor(idx / SUDOKU_SIZE);
    const c = idx % SUDOKU_SIZE;
    let filledPeers = 0;
    for (let k = 0; k < SUDOKU_SIZE; k += 1) {
      if (bot.board[r * SUDOKU_SIZE + k] !== 0) filledPeers += 1;
      if (bot.board[k * SUDOKU_SIZE + c] !== 0) filledPeers += 1;
    }
    if (filledPeers > bestConstraint) {
      bestConstraint = filledPeers;
      bestIdx = idx;
    }
  }

  if (bestIdx < 0) return null;

  const correctDigit = state.solution[bestIdx];
  const roll =
    typeof rng === 'function'
      ? rng()
      : rng && typeof rng.nextFloat === 'function'
        ? rng.nextFloat()
        : Math.random();

  // High accuracy (94%) with rare realistic slip when bot still has >1 life remaining
  const accuracy = bot.mistakes >= state.settings.maxMistakes - 1 ? 0.99 : 0.94;
  if (roll < accuracy) {
    return { index: bestIdx, digit: correctDigit };
  }

  const wrongDigit = (correctDigit % SUDOKU_SIZE) + 1;
  return { index: bestIdx, digit: wrongDigit };
}

/**
 * Exact O(1) pending bot turn resolver for shared dispatch.ts wiring:
 * - Returns an unfinished bot ONLY when all human players finished/failed
 *   OR when all players are bots (stress tests).
 * - While a human is actively solving, returns null so the UI drives
 *   smooth periodic Bot cell fills in real time!
 */
export function getPendingSudokuDuelBotPlayerId(state: SudokuDuelState): string | null {
  if (state.phase !== 'playing') return null;
  const hasActiveHuman = state.players.some((p) => !p.isBot && !p.finished && !p.failed);
  if (hasActiveHuman) return null;
  return state.players.find((p) => p.isBot && !p.finished && !p.failed)?.id ?? null;
}

export function getNextSudokuDuelBotAction(
  state: SudokuDuelState,
  rng?: RngProvider
): SudokuDuelAction | null {
  const botId = getPendingSudokuDuelBotPlayerId(state);
  if (!botId) return null;

  const move = chooseSudokuBotPlacement(state, botId, rng);
  if (!move) return null;

  return {
    type: 'PLACE_DIGIT',
    playerId: botId,
    index: move.index,
    digit: move.digit,
  };
}
