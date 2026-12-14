import {
  canDoubleBlackjackHand,
  canSplitBlackjackHand,
  evaluateBlackjackHand,
  parseBlackjackCard,
} from './rules.js';
import type { BlackjackAction, BlackjackState } from './types.js';

export function getNextBlackjackBotAction(state: BlackjackState): BlackjackAction | null {
  if (state.phase === 'hand_over') return null;

  if (state.phase === 'betting') {
    const bot = state.players.find((p) => p.isBot && !p.hasBet);
    if (!bot) return null;
    const bet = Math.max(
      state.settings.minBet,
      Math.min(state.settings.maxBet, bot.chips, bot.chips >= 400 ? 50 : state.settings.minBet)
    );
    return { type: 'place_bet', playerId: bot.id, amount: bet };
  }

  if (state.phase === 'insurance') {
    const bot = state.players.find((p) => p.isBot && p.insuranceDecision === 'pending');
    if (!bot) return null;
    // Basic strategy declines insurance
    return { type: 'decline_insurance', playerId: bot.id };
  }

  if (state.phase === 'player_turns') {
    const bot = state.players[state.activePlayerIndex];
    if (!bot?.isBot) return null;
    const hand = bot.hands[state.activeHandIndex];
    if (!hand || hand.stood) return null;

    const ev = evaluateBlackjackHand(hand.cards, hand.fromSplit);
    const dealerUp = state.dealerCards[0] ? parseBlackjackCard(state.dealerCards[0]).baseValue : 10;

    // Split Aces or 8s
    if (canSplitBlackjackHand(bot.hands, state.activeHandIndex, bot.chips)) {
      const rank = parseBlackjackCard(hand.cards[0]).rank;
      if (rank === 'A' || rank === '8') {
        return { type: 'split', playerId: bot.id };
      }
    }

    // Double Down on 11 (or 10 vs Dealer 2..9)
    if (canDoubleBlackjackHand(hand, bot.chips)) {
      if (ev.total === 11 || (ev.total === 10 && dealerUp <= 9)) {
        return { type: 'double', playerId: bot.id };
      }
    }

    // Soft totals (Ace counted as 11)
    if (ev.isSoft) {
      if (ev.total >= 19) return { type: 'stand', playerId: bot.id };
      if (ev.total === 18 && dealerUp <= 8) return { type: 'stand', playerId: bot.id };
      return { type: 'hit', playerId: bot.id };
    }

    // Hard totals Basic Strategy
    if (ev.total >= 17) return { type: 'stand', playerId: bot.id };
    if (ev.total >= 13 && dealerUp <= 6) return { type: 'stand', playerId: bot.id };
    if (ev.total === 12 && dealerUp >= 4 && dealerUp <= 6) return { type: 'stand', playerId: bot.id };
    return { type: 'hit', playerId: bot.id };
  }

  return null;
}
