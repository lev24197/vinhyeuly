import type { GameId } from '@couple-games/shared';

export const OPEN_GAME_RULES_EVENT = 'gg2d:open-game-rules';

export interface OpenGameRulesEventDetail {
  gameId: GameId;
}

/**
 * Lightweight event-bus trigger to open the lazy-loaded illustrated Rules Guide modal
 * for any of the 100 games without statically importing the guide data or modal chunk.
 */
export function openGameRulesGuide(gameId: GameId): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent<OpenGameRulesEventDetail>(OPEN_GAME_RULES_EVENT, {
        detail: { gameId },
      })
    );
  } catch {
    // Ignore restricted runtimes
  }
}
