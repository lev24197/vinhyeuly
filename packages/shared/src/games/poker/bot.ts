import { getPokerCallAmount } from './engine.js';
import {
  evaluateHoldemBestFive,
  evaluatePreFlopHoleCards,
  parsePokerCard,
} from './rules.js';
import type { PokerAction, PokerState } from './types.js';

function deterministicRoll(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10_000) / 10_000;
}

function hasFlushDraw(cards: ReadonlyArray<string>): boolean {
  const counts: Record<string, number> = {};
  for (const cid of cards) {
    const suit = parsePokerCard(cid).suit;
    counts[suit] = (counts[suit] ?? 0) + 1;
    if (counts[suit] === 4) return true;
  }
  return false;
}

function evaluatePostFlopStrength(holeCards: string[], communityCards: string[]): number {
  const allCards = [...holeCards, ...communityCards];
  const best = evaluateHoldemBestFive(allCards);
  const boardHigh = Math.max(...communityCards.map((c) => parsePokerCard(c).rankValue));
  const holeHigh = Math.max(...holeCards.map((c) => parsePokerCard(c).rankValue));

  switch (best.categoryRank) {
    case 9:
    case 8:
    case 7:
      return 0.99;
    case 6:
      return 0.95;
    case 5:
      return 0.9;
    case 4:
      return 0.86;
    case 3:
      return 0.82;
    case 2:
      return 0.74 + (best.tieBreakers[0] / 12) * 0.06;
    case 1: {
      const pairRank = best.tieBreakers[0];
      if (pairRank >= boardHigh) return 0.64 + (pairRank / 12) * 0.07; // Top pair / Overpair
      return 0.46 + (pairRank / 12) * 0.09; // Middle/low pair
    }
    default: {
      let s = 0.22 + (holeHigh / 12) * 0.14;
      if (communityCards.length < 5 && hasFlushDraw(allCards)) {
        s += 0.22;
      }
      return Math.min(0.55, s);
    }
  }
}

function safeRaiseOrCall(
  state: PokerState,
  playerId: string,
  chips: number,
  toCall: number,
  desiredRaise: number,
  allowAllIn: boolean
): PokerAction {
  const minRaise = state.settings.minRaise;
  const canRaiseMore = state.raisesThisStreet < state.settings.maxRaisesPerStreet;
  const avail = chips - toCall;

  if (canRaiseMore && avail >= minRaise) {
    const capped = Math.min(desiredRaise, avail);
    const step = Math.max(minRaise, Math.floor(capped / 10) * 10);
    if (step >= minRaise && toCall + step <= chips) {
      return { type: 'RAISE', playerId, amount: step };
    }
  }

  if (allowAllIn && chips > toCall && chips > 0) {
    return { type: 'ALL_IN', playerId };
  }

  return toCall === 0 ? { type: 'CHECK', playerId } : { type: 'CALL', playerId };
}

export function getNextPokerBotAction(state: PokerState): PokerAction | null {
  if (state.phase === 'showdown') return null;

  const bot = state.players[state.currentPlayerIndex];
  if (!bot?.isBot || bot.folded || bot.allIn) return null;

  const toCall = getPokerCallAmount(state, bot.id);
  const bb = state.settings.bigBlind;
  const roll = deterministicRoll(
    `${state.handNumber}|${state.phase}|${state.turnCount}|${bot.id}|${bot.cards.join(',')}`
  );

  const strength =
    state.phase === 'preflop'
      ? evaluatePreFlopHoleCards(bot.cards).strength
      : evaluatePostFlopStrength(bot.cards, state.communityCards);

  const potOdds = toCall > 0 ? toCall / Math.max(1, state.pot + toCall) : 0;

  // Monster hand (>= 0.85): strong value raise / all-in
  if (strength >= 0.85) {
    if (state.phase !== 'preflop' && (roll > 0.68 || bot.chips <= toCall + bb * 3)) {
      return { type: 'ALL_IN', playerId: bot.id };
    }
    const desired = Math.max(bb * 2, Math.floor(state.pot * 0.65));
    return safeRaiseOrCall(state, bot.id, bot.chips, toCall, desired, strength >= 0.92);
  }

  // Strong hand (0.65 .. 0.84): value bet / raise / confident call
  if (strength >= 0.65) {
    if (toCall === 0) {
      if (roll < 0.72) {
        const desired = Math.max(bb, Math.floor(state.pot * 0.5));
        return safeRaiseOrCall(state, bot.id, bot.chips, toCall, desired, false);
      }
      return { type: 'CHECK', playerId: bot.id };
    }

    if (toCall <= bot.chips * 0.35 && roll < 0.38) {
      return safeRaiseOrCall(state, bot.id, bot.chips, toCall, bb * 2, false);
    }
    if (strength >= potOdds * 1.1 || toCall <= bb * 4) {
      return { type: 'CALL', playerId: bot.id };
    }
    return { type: 'FOLD', playerId: bot.id };
  }

  // Medium / playable hand (0.42 .. 0.64): check when free, call reasonable pot odds
  if (strength >= 0.42) {
    if (toCall === 0) {
      if (roll < 0.22 && state.raisesThisStreet === 0) {
        return safeRaiseOrCall(state, bot.id, bot.chips, toCall, bb, false);
      }
      return { type: 'CHECK', playerId: bot.id };
    }

    if (toCall <= bb * 2 || (strength >= potOdds * 1.25 && toCall <= bot.chips * 0.22)) {
      return { type: 'CALL', playerId: bot.id };
    }
    return { type: 'FOLD', playerId: bot.id };
  }

  // Weak hand (< 0.42): free check, rare small bluff, fold to raises
  if (toCall === 0) {
    if (state.raisesThisStreet === 0 && roll < 0.08 && bot.chips >= bb * 10) {
      return safeRaiseOrCall(state, bot.id, bot.chips, toCall, bb, false);
    }
    return { type: 'CHECK', playerId: bot.id };
  }

  // Cheap pre-flop limp completion from SB
  if (state.phase === 'preflop' && toCall <= state.settings.smallBlind && roll < 0.5) {
    return { type: 'CALL', playerId: bot.id };
  }

  return { type: 'FOLD', playerId: bot.id };
}
