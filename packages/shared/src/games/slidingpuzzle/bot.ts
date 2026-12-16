import { findBestSlidingHintMove } from './engine.js';
import type { SlidingPuzzleAction, SlidingPuzzleState } from './types.js';

/**
 * Exact O(1) pending bot turn resolver for shared dispatch.ts wiring:
 * - Returns an unfinished bot ONLY when all human players finished
 *   OR when all players are bots (stress tests).
 * - While a human is actively solving, returns null so the UI drives
 *   smooth periodic Bot tile slides in real time!
 */
export function getPendingSlidingPuzzleBotPlayerId(state: SlidingPuzzleState): string | null {
  if (state.phase !== 'playing') return null;
  const hasActiveHuman = state.players.some((p) => !p.isBot && !p.finished);
  if (hasActiveHuman) return null;
  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextSlidingPuzzleBotAction(
  state: SlidingPuzzleState
): SlidingPuzzleAction | null {
  const botId = getPendingSlidingPuzzleBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot || bot.finished) return null;

  const bestIdx = findBestSlidingHintMove(bot.tiles, state.size);
  if (bestIdx === null) return null;

  return {
    type: 'SLIDE_TILE',
    playerId: bot.id,
    tileIndex: bestIdx,
  };
}
