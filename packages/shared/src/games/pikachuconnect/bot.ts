import {
  findConnectablePikachuPair,
  type ConnectablePikachuPair,
} from './engine.js';
import type { PikachuConnectAction, PikachuConnectState } from './types.js';

export { findConnectablePikachuPair, type ConnectablePikachuPair };

/**
 * Exact O(1) pending bot helper for dispatch.ts (`getPendingBotPlayerId`).
 */
export function getPendingPikachuConnectBotPlayerId(
  state: PikachuConnectState
): string | null {
  if (state.phase !== 'playing') return null;
  const active = state.players[state.currentPlayerIndex];
  return active && active.isBot ? active.id : null;
}

export function getNextPikachuConnectBotAction(
  state: PikachuConnectState
): PikachuConnectAction | null {
  const pendingBotId = getPendingPikachuConnectBotPlayerId(state);
  if (!pendingBotId) return null;

  const pair = findConnectablePikachuPair(state.board, state.rows, state.cols);
  if (pair) {
    return {
      type: 'CONNECT_PAIR',
      playerId: pendingBotId,
      indexA: pair.indexA,
      indexB: pair.indexB,
    };
  }

  return {
    type: 'SHUFFLE_BOARD',
    playerId: pendingBotId,
  };
}
