import { getLegalDominoMoves } from './engine.js';
import type {
  DominoAction,
  DominoChainEnd,
  DominoState,
  DominoTile,
} from './types.js';

export type DominoBotSuggestion =
  | {
      type: 'PLAY_TILE';
      tileId: string;
      tile: DominoTile;
      side: DominoChainEnd;
      reason: string;
    }
  | {
      type: 'DRAW_TILE';
      reason: string;
    }
  | {
      type: 'PASS_TURN';
      reason: string;
    };

/**
 * Exact O(1) pending bot helper for dispatch.ts (`getPendingBotPlayerId`).
 */
export function getPendingDominoBotPlayerId(state: DominoState): string | null {
  if (state.phase !== 'playing') return null;
  const active = state.players[state.currentPlayerIndex];
  return active && active.isBot ? active.id : null;
}

/**
 * Fast (<1ms) tactical Domino move selector shared by Bot AI and On-Demand 💡 Gợi ý.
 * Prefers shedding heavy doubles/high-pip tiles while preserving open-end matches in hand.
 */
export function findBestDominoMove(state: DominoState): DominoBotSuggestion {
  const active = state.players[state.currentPlayerIndex];
  if (!active) {
    return { type: 'PASS_TURN', reason: 'Không tìm thấy người chơi.' };
  }

  const legal = getLegalDominoMoves(active.hand, state.leftEnd, state.rightEnd);
  if (legal.length === 0) {
    if (state.boneyard.length > 0) {
      return {
        type: 'DRAW_TILE',
        reason: 'Chưa có quân khớp — Bấm Bốc Kho để tìm quân phù hợp!',
      };
    }
    return {
      type: 'PASS_TURN',
      reason: 'Hết kho và không có quân khớp — Bấm Bỏ Lượt!',
    };
  }

  let best = legal[0];
  let bestScore = -9999;

  for (let i = 0; i < legal.length; i += 1) {
    const move = legal[i];
    const { tile, nextLeftEnd, nextRightEnd } = move;
    const pipTotal = tile.a + tile.b;
    const isDouble = tile.a === tile.b;

    // 1. Dump heavy tiles & doubles early to minimize risk on blocked boards
    let score = pipTotal * 3.5 + (isDouble ? 14 : 0);

    // 2. Count how many remaining tiles in our hand still match the resulting open ends
    let leftMatches = 0;
    let rightMatches = 0;
    const pipFreq = new Int8Array(7);

    for (let h = 0; h < active.hand.length; h += 1) {
      const other = active.hand[h];
      if (other.id === tile.id) continue;
      if (other.a === nextLeftEnd || other.b === nextLeftEnd) leftMatches += 1;
      if (other.a === nextRightEnd || other.b === nextRightEnd) rightMatches += 1;
      pipFreq[other.a] += 1;
      if (other.b !== other.a) pipFreq[other.b] += 1;
    }

    if (leftMatches > 0) score += 10 + Math.min(3, leftMatches) * 3;
    if (rightMatches > 0) score += 10 + Math.min(3, rightMatches) * 3;

    // 3. Keep diverse open ends unless we strongly dominate a single number
    if (nextLeftEnd !== nextRightEnd) {
      score += 5;
    } else if (pipFreq[nextLeftEnd] >= 2) {
      score += 12; // Lock both ends to a number we hold multiples of!
    }

    // 4. Instant empty-hand win priority
    if (active.hand.length === 1) {
      score += 10_000;
    }

    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }

  const sideLabel =
    state.chain.length === 0
      ? 'mở bàn'
      : best.side === 'left'
        ? `vào đầu Trái (${state.leftEnd})`
        : `vào đầu Phải (${state.rightEnd})`;

  return {
    type: 'PLAY_TILE',
    tileId: best.tile.id,
    tile: best.tile,
    side: best.side,
    reason: `Đánh quân [${best.tile.a}|${best.tile.b}] ${sideLabel}!`,
  };
}

export function getNextDominoBotAction(state: DominoState): DominoAction | null {
  const pendingBotId = getPendingDominoBotPlayerId(state);
  if (!pendingBotId) return null;

  const suggestion = findBestDominoMove(state);
  if (suggestion.type === 'PLAY_TILE') {
    return {
      type: 'PLAY_TILE',
      playerId: pendingBotId,
      tileId: suggestion.tileId,
      side: suggestion.side,
    };
  }
  if (suggestion.type === 'DRAW_TILE') {
    return {
      type: 'DRAW_TILE',
      playerId: pendingBotId,
    };
  }
  return {
    type: 'PASS_TURN',
    playerId: pendingBotId,
  };
}
