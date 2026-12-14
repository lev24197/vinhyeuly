import type { MemoryAction, MemoryState } from './types.js';

const BOT_MEMORY_WINDOW = 12;

/**
 * Smart, realistic, deterministic Memory Match Bot AI:
 * - Resolves its own mismatch cleanly (never interrupts a human player's mismatch peek window).
 * - Uses a realistic sliding memory window from `seenHistory` (never peeks at hidden cards).
 * - Flips known pairs immediately when remembered, otherwise explores unseen cards smartly.
 */
export function getNextMemoryBotAction(state: MemoryState): MemoryAction | null {
  if (state.phase === 'game_over') return null;

  const actor = state.players[state.currentPlayerIndex];
  if (!actor || !actor.isBot) return null;

  if (state.phase === 'resolving_mismatch') {
    return { type: 'RESOLVE_MISMATCH', playerId: actor.id };
  }

  const recentSeen = state.seenHistory.slice(-BOT_MEMORY_WINDOW);
  const recentIndexSet = new Set(recentSeen.map((e) => e.cardIndex));

  const unmatchedIndices: number[] = [];
  for (const card of state.cards) {
    if (card.matchedBy === null && !state.flippedIndices.includes(card.index)) {
      unmatchedIndices.push(card.index);
    }
  }
  if (unmatchedIndices.length === 0) return null;

  if (state.phase === 'picking_first') {
    // 1. Check if Bot remembers TWO unmatched positions for the same pairId
    const byPair = new Map<number, number[]>();
    for (const entry of recentSeen) {
      const card = state.cards[entry.cardIndex];
      if (!card || card.matchedBy !== null) continue;
      const list = byPair.get(entry.pairId);
      if (list) {
        if (!list.includes(entry.cardIndex)) list.push(entry.cardIndex);
      } else {
        byPair.set(entry.pairId, [entry.cardIndex]);
      }
    }

    for (const indices of byPair.values()) {
      if (indices.length >= 2) {
        return {
          type: 'FLIP_CARD',
          playerId: actor.id,
          cardIndex: indices[0],
        };
      }
    }

    // 2. Otherwise explore an unseen card deterministically
    const unseen = unmatchedIndices.filter((idx) => !recentIndexSet.has(idx));
    const pool = unseen.length > 0 ? unseen : unmatchedIndices;
    const pick =
      pool[(state.turnCount * 5 + state.currentPlayerIndex * 3) % pool.length];

    return { type: 'FLIP_CARD', playerId: actor.id, cardIndex: pick };
  }

  if (state.phase === 'picking_second') {
    const firstIdx = state.flippedIndices[0];
    const firstCard = state.cards[firstIdx];
    if (!firstCard) return null;

    // 1. Check if Bot remembers the matching partner card!
    for (let i = recentSeen.length - 1; i >= 0; i--) {
      const entry = recentSeen[i];
      if (entry.pairId === firstCard.pairId && entry.cardIndex !== firstIdx) {
        const candidate = state.cards[entry.cardIndex];
        if (candidate && candidate.matchedBy === null) {
          return {
            type: 'FLIP_CARD',
            playerId: actor.id,
            cardIndex: entry.cardIndex,
          };
        }
      }
    }

    // 2. Otherwise pick an unseen card to expand memory
    const unseen = unmatchedIndices.filter((idx) => !recentIndexSet.has(idx));
    const pool = unseen.length > 0 ? unseen : unmatchedIndices;
    const pick =
      pool[(state.turnCount * 7 + state.currentPlayerIndex * 2) % pool.length];

    return { type: 'FLIP_CARD', playerId: actor.id, cardIndex: pick };
  }

  return null;
}
