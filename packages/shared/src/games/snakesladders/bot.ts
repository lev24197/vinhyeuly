import { getCurrentSnakesLaddersPlayer } from './engine.js';
import type { SnakesLaddersAction, SnakesLaddersState } from './types.js';

export function getNextSnakesLaddersBotAction(
  state: SnakesLaddersState
): SnakesLaddersAction | null {
  if (state.phase !== 'playing') {
    return null;
  }
  const current = getCurrentSnakesLaddersPlayer(state);
  if (!current || !current.isBot) {
    return null;
  }
  return {
    type: 'roll_dice',
    playerId: current.id,
  };
}
