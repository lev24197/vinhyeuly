import { getCardWarRank } from './engine.js';
import type { CardWarAction, CardWarState } from './types.js';

export function getNextCardWarBotAction(state: CardWarState): CardWarAction | null {
  if (state.phase === 'game_over') return null;

  if (state.phase === 'round_reveal') {
    // Only auto-advance in all-bot matches so humans can inspect revealed cards before continuing
    if (state.players.length > 0 && state.players.every((p) => p.isBot)) {
      return {
        type: 'advance_round',
        playerId: state.players[0].id,
      };
    }
    return null;
  }

  if (state.phase === 'picking' || state.phase === 'war') {
    for (const contenderId of state.activeContenderIds) {
      if (state.selectedCards[contenderId] !== null) continue;
      const player = state.players.find((p) => p.id === contenderId);
      if (!player || !player.isBot || player.hand.length === 0) continue;

      const sorted = [...player.hand].sort((a, b) => getCardWarRank(a) - getCardWarRank(b));

      let chosenCard: number;
      if (state.phase === 'war') {
        // High-stakes war: deploy strongest card
        chosenCard = sorted[sorted.length - 1];
      } else {
        const oppCloseToWin = state.players.some(
          (p) => p.id !== player.id && p.roundWins >= state.settings.targetWins - 1
        );
        const lateGame = state.battleNumber >= state.settings.maxRounds - 2;
        const strongestRank = getCardWarRank(sorted[sorted.length - 1]);

        if (oppCloseToWin || lateGame || strongestRank >= 10) {
          // Play strong card (Q, K, A or clutch turn)
          chosenCard = sorted[sorted.length - 1];
        } else if (sorted.length >= 3) {
          // Tactical mid-card to conserve strongest card for war
          chosenCard = sorted[1];
        } else {
          chosenCard = sorted[sorted.length - 1];
        }
      }

      return {
        type: 'play_card',
        playerId: player.id,
        cardId: chosenCard,
      };
    }
  }

  return null;
}
