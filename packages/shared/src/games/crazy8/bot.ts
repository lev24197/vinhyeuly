import { CRAZY8_SUITS, getCrazy8CardPoints, getCrazy8PlayableCards } from './engine.js';
import type { Crazy8Action, Crazy8Card, Crazy8State, Crazy8Suit } from './types.js';

function pickBestWildSuit(hand: readonly Crazy8Card[], excludeCardId: string): Crazy8Suit {
  const counts: Record<Crazy8Suit, number> = {
    spades: 0,
    hearts: 0,
    diamonds: 0,
    clubs: 0,
  };

  for (const card of hand) {
    if (card.id === excludeCardId || card.rank === '8') continue;
    counts[card.suit] += 1;
  }

  let bestSuit: Crazy8Suit = 'hearts';
  let bestCount = -1;
  for (const suit of CRAZY8_SUITS) {
    if (counts[suit] > bestCount) {
      bestCount = counts[suit];
      bestSuit = suit;
    }
  }
  return bestSuit;
}

export function getNextCrazy8BotAction(state: Crazy8State): Crazy8Action | null {
  if (state.phase !== 'playing') return null;

  const active = state.players[state.currentPlayerIndex];
  if (!active || !active.isBot) return null;

  const playable = getCrazy8PlayableCards(state, active.id);
  if (playable.length === 0) {
    return { type: 'draw_card', playerId: active.id };
  }

  // Prefer non-8 cards first (save Wild 8s unless it wins or is the only playable card)
  const nonEights = playable.filter((c) => c.rank !== '8');

  if (nonEights.length > 0) {
    const scored = [...nonEights].sort((a, b) => {
      // Prioritize action cards (2, J, Q) then highest point value
      const actionWeight = (c: Crazy8Card) => {
        if (c.rank === '2') return 40;
        if (c.rank === 'J') return 35;
        if (c.rank === 'Q') return 30;
        return getCrazy8CardPoints(c);
      };
      return actionWeight(b) - actionWeight(a);
    });
    return {
      type: 'play_card',
      playerId: active.id,
      cardId: scored[0].id,
    };
  }

  // Only 8(s) playable -> choose the suit the bot holds the most of
  const wild = playable[0];
  return {
    type: 'play_card',
    playerId: active.id,
    cardId: wild.id,
    chosenSuit: pickBestWildSuit(active.hand, wild.id),
  };
}
