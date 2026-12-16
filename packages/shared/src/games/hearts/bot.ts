import {
  getHeartsCardPenalty,
  getHeartsCurrentPlayer,
  getLegalHeartsCardIds,
  isHeartsQueenOfSpades,
} from './engine.js';
import type { HeartsAction, HeartsCard, HeartsState } from './types.js';

/**
 * Exact O(1) bot detector for `dispatch.ts` parity:
 * - In `'playing'`: returns active player's id if it is a bot.
 * - In `'hand_over'`: returns `players[0].id` ONLY when all players are bots
 *   (so humans see the hand/Shoot-the-Moon summary before clicking Next Hand!).
 */
export function getPendingHeartsBotPlayerId(state: HeartsState): string | null {
  if (state.players.length === 0) return null;

  if (state.phase === 'playing') {
    const active = getHeartsCurrentPlayer(state);
    return active && active.isBot ? active.id : null;
  }

  if (state.phase === 'hand_over') {
    return state.players.every((p) => p.isBot) ? state.players[0].id : null;
  }

  return null;
}

/**
 * Smart tactical Hearts card selector shared by Bot AI & On-Demand `💡 Gợi ý`:
 * - Void in lead suit: dumps Q♠ immediately, else high ♥ / high ♠ danger cards!
 * - Following suit: ducks cleanly with the highest safe card below current lead high;
 *   if forced to overtake, dumps high only if last & 0 penalty, else plays lowest safe winner!
 * - Leading: leads low non-heart cards safely and avoids leading high Spades while Q♠ lurks.
 */
export function findBestHeartsCard(
  state: HeartsState,
  playerId: string,
): HeartsCard | null {
  const legalIds = getLegalHeartsCardIds(state, playerId);
  if (legalIds.length === 0) return null;

  const player = state.players.find((p) => p.id === playerId);
  if (!player) return null;

  const legalSet = new Set(legalIds);
  const legalCards = player.hand.filter((c) => legalSet.has(c.id));
  if (legalCards.length === 1) return legalCards[0];

  const playerCount = state.players.length;

  // 1. Leading a new trick
  if (state.currentTrick.length === 0) {
    // Prefer lowest non-heart, non-dangerous-spade card
    const sorted = [...legalCards].sort((a, b) => {
      const aDanger =
        (!state.queenOfSpadesPlayed && a.suit === 2 && a.rank >= 12 ? 30 : 0) +
        (a.suit === 3 ? 12 : 0) +
        a.rank;
      const bDanger =
        (!state.queenOfSpadesPlayed && b.suit === 2 && b.rank >= 12 ? 30 : 0) +
        (b.suit === 3 ? 12 : 0) +
        b.rank;
      return aDanger - bDanger;
    });
    return sorted[0];
  }

  // 2. Following a trick
  const leadSuit = state.currentTrick[0].card.suit;
  const followingSuit = legalCards[0].suit === leadSuit;

  if (!followingSuit) {
    // Void in lead suit -> DUMP Q♠ immediately, else high Spades (A♠/K♠), else highest ♥!
    const queenSpades = legalCards.find((c) => isHeartsQueenOfSpades(c));
    if (queenSpades) return queenSpades;

    const sortedDump = [...legalCards].sort((a, b) => {
      const aVal =
        (a.suit === 3 ? 40 + a.rank * 2 : 0) +
        (!state.queenOfSpadesPlayed && a.suit === 2 && a.rank >= 13 ? 45 + a.rank : 0) +
        a.rank;
      const bVal =
        (b.suit === 3 ? 40 + b.rank * 2 : 0) +
        (!state.queenOfSpadesPlayed && b.suit === 2 && b.rank >= 13 ? 45 + b.rank : 0) +
        b.rank;
      return bVal - aVal;
    });
    return sortedDump[0];
  }

  // Must follow lead suit
  let highLeadRank = 0;
  let trickHasPenalty = false;
  for (const play of state.currentTrick) {
    if (play.card.suit === leadSuit && play.card.rank > highLeadRank) {
      highLeadRank = play.card.rank;
    }
    if (getHeartsCardPenalty(play.card, playerCount) > 0) {
      trickHasPenalty = true;
    }
  }

  const isLastToPlay = state.currentTrick.length === playerCount - 1;
  const underCards = legalCards
    .filter((c) => c.rank < highLeadRank)
    .sort((a, b) => b.rank - a.rank);

  // Duck safely with highest card below current winning card (prefer avoiding Q♠ unless ducking under K♠/A♠!)
  if (underCards.length > 0) {
    // Special case: if K♠ or A♠ is already on table, ducking Q♠ forces THEM to eat Q♠!!
    const qsUnder = underCards.find((c) => isHeartsQueenOfSpades(c));
    if (qsUnder) return qsUnder;
    return underCards[0];
  }

  // Forced to overtake!
  const nonQs = legalCards.filter((c) => !isHeartsQueenOfSpades(c));
  const pool = nonQs.length > 0 ? nonQs : legalCards;

  if (isLastToPlay && !trickHasPenalty) {
    // Safe free trick -> shed highest non-Q♠ card!
    return [...pool].sort((a, b) => b.rank - a.rank)[0];
  }

  // Otherwise play lowest overtaking card to minimize risk of capturing future penalties
  return [...pool].sort((a, b) => a.rank - b.rank)[0];
}

export function getNextHeartsBotAction(state: HeartsState): HeartsAction | null {
  const botId = getPendingHeartsBotPlayerId(state);
  if (!botId) return null;

  if (state.phase === 'hand_over') {
    return { type: 'NEXT_HAND', playerId: botId };
  }

  const bestCard = findBestHeartsCard(state, botId);
  if (!bestCard) return null;

  return {
    type: 'PLAY_CARD',
    playerId: botId,
    cardId: bestCard.id,
  };
}
