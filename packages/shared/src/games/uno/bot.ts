import { getCurrentUnoPlayer, getUnoTopDiscard } from './engine.js';
import { UNO_COLORS, canPlayUnoCard, getUnoCardPoints } from './rules.js';
import type { UnoAction, UnoCard, UnoColor, UnoState } from './types.js';

/** Picks the color with the highest count (tie-broken by total card points) in `hand`. */
function pickMostAbundantColor(hand: UnoCard[], excludeCardId?: string): UnoColor {
  const counts: Record<UnoColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  const points: Record<UnoColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };

  for (const c of hand) {
    if (c.id === excludeCardId || c.color === 'wild') continue;
    counts[c.color] += 1;
    points[c.color] += getUnoCardPoints(c);
  }

  let bestColor: UnoColor = 'red';
  let bestScore = -1;
  for (const color of UNO_COLORS) {
    const score = counts[color] * 100 + points[color];
    if (score > bestScore) {
      bestScore = score;
      bestColor = color;
    }
  }
  return bestColor;
}

/**
 * Computes the next tactical action for the active Bot player, or null if not a Bot's turn.
 * Strategy:
 * - Catches any opponent who forgot to call UNO before playing.
 * - Immediately plays a playable card just drawn.
 * - Stacks +2 when under pending draw penalty if possible.
 * - Prioritizes action cards & high-point matching cards, saves Wilds for emergencies,
 *   and always picks its most abundant color on Wilds + shouts UNO when at 1 card.
 */
export function getNextUnoBotAction(state: UnoState): UnoAction | null {
  if (state.phase !== 'playing') {
    return null;
  }

  const current = getCurrentUnoPlayer(state);
  if (!current || !current.isBot) {
    return null;
  }

  // Catch any opponent who forgot to call UNO!
  if (state.unoVulnerablePlayerId && state.unoVulnerablePlayerId !== current.id) {
    return {
      type: 'CATCH_UNO',
      playerId: current.id,
      targetPlayerId: state.unoVulnerablePlayerId,
    };
  }

  // If Bot just drew a playable card, play it right away
  if (state.drawnPlayableCardId) {
    const drawnCard = current.hand.find((c) => c.id === state.drawnPlayableCardId);
    if (drawnCard) {
      return {
        type: 'PLAY_CARD',
        playerId: current.id,
        cardId: drawnCard.id,
        chosenColor:
          drawnCard.color === 'wild'
            ? pickMostAbundantColor(current.hand, drawnCard.id)
            : undefined,
        callUno: current.hand.length === 2,
      };
    }
    return { type: 'PASS_AFTER_DRAW', playerId: current.id };
  }

  const topDiscard = getUnoTopDiscard(state);
  const playable = current.hand.filter((c) =>
    canPlayUnoCard(
      c,
      topDiscard,
      state.activeColor,
      state.pendingDrawCount,
      state.settings.stackDrawTwo
    )
  );

  if (playable.length === 0) {
    return { type: 'DRAW_CARD', playerId: current.id };
  }

  // Count how many cards of each color Bot holds to favor keeping color momentum
  const colorCounts: Record<UnoColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of current.hand) {
    if (c.color !== 'wild') colorCounts[c.color] += 1;
  }

  // Check if next player is close to winning (<= 2 cards) -> prioritize offensive cards!
  const nextIdx =
    (((state.currentPlayerIndex + state.direction) % state.players.length) +
      state.players.length) %
    state.players.length;
  const nextOpponentDanger = state.players[nextIdx]?.hand.length <= 2;

  let bestCard = playable[0];
  let bestScore = -Infinity;

  for (const card of playable) {
    let score = 0;

    if (card.color === 'wild') {
      // Save Wilds unless Bot is nearly out or needs to stop a dangerous opponent
      if (current.hand.length <= 2) {
        score = card.value === 'wild4' ? 400 : 380;
      } else if (nextOpponentDanger && card.value === 'wild4') {
        score = 320;
      } else {
        score = card.value === 'wild4' ? -120 : -80;
      }
    } else {
      // Non-wild matching card: prefer action cards & high numeric values + abundant color
      const pts = getUnoCardPoints(card);
      score = 100 + pts * 4 + colorCounts[card.color] * 14;

      if (card.value === 'draw2') {
        score += nextOpponentDanger ? 160 : 75;
      } else if (card.value === 'skip') {
        score += nextOpponentDanger ? 130 : 55;
      } else if (card.value === 'reverse') {
        score += state.players.length === 2 ? 120 : 40;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }

  return {
    type: 'PLAY_CARD',
    playerId: current.id,
    cardId: bestCard.id,
    chosenColor:
      bestCard.color === 'wild'
        ? pickMostAbundantColor(current.hand, bestCard.id)
        : undefined,
    callUno: current.hand.length === 2,
  };
}
