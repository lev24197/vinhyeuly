import { getXiToCallAmount } from './engine.js';
import {
  compareXiToHands,
  evaluateVisibleStudHand,
  parseXiToCard,
} from './rules.js';
import type { XiToAction, XiToState } from './types.js';

function deterministicRoll(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10_000) / 10_000;
}

function estimateStudStrength(cards: ReadonlyArray<string>): number {
  const evalHand = evaluateVisibleStudHand(cards);
  const parsed = cards.map(parseXiToCard);

  switch (evalHand.categoryRank) {
    case 8:
    case 7:
      return 0.99;
    case 6:
      return 0.96;
    case 5:
      return 0.92;
    case 4:
      return 0.88;
    case 3:
      return 0.84;
    case 2:
      return 0.76 + (evalHand.tieBreakers[0] / 7) * 0.06;
    case 1:
      return 0.56 + (evalHand.tieBreakers[0] / 7) * 0.16;
    default: {
      const highVal = Math.max(...parsed.map((c) => c.rankValue));
      let s = 0.24 + (highVal / 7) * 0.18;

      // Flush-draw / Straight-draw equity on earlier streets (2–4 cards)
      if (parsed.length >= 3 && parsed.length <= 4) {
        const allSameSuit = parsed.every((c) => c.suit === parsed[0].suit);
        if (allSameSuit) s += 0.2;
        const uniqueRanks = Array.from(new Set(parsed.map((c) => c.rankValue))).sort(
          (a, b) => a - b
        );
        if (
          uniqueRanks.length === parsed.length &&
          uniqueRanks[uniqueRanks.length - 1] - uniqueRanks[0] <= 4
        ) {
          s += 0.14;
        }
      }
      return Math.min(0.62, s);
    }
  }
}

function safeRaiseOrCall(
  state: XiToState,
  playerId: string,
  chips: number,
  toCall: number,
  desiredRaise: number,
  allowAllIn: boolean
): XiToAction {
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

export function getNextXiToBotAction(state: XiToState): XiToAction | null {
  if (state.phase === 'showdown') return null;

  const bot = state.players[state.currentPlayerIndex];
  if (!bot?.isBot || bot.folded || bot.allIn) return null;

  const toCall = getXiToCallAmount(state, bot.id);
  const minRaise = state.settings.minRaise;
  const roll = deterministicRoll(
    `${state.handNumber}|${state.phase}|${state.turnCount}|${bot.id}|${bot.cards.join(',')}`
  );

  let strength = estimateStudStrength(bot.cards);

  // Stud awareness: compare our full hand against opponents' visible face-up boards!
  const myFullEval = evaluateVisibleStudHand(bot.cards);
  for (const opp of state.players) {
    if (opp.id === bot.id || opp.folded) continue;
    const oppVis = evaluateVisibleStudHand(opp.cards.slice(1));
    if (compareXiToHands(oppVis, myFullEval) > 0) {
      // An opponent's VISIBLE cards alone already beat our entire hand! Tighten up!
      strength = Math.max(0.1, strength - 0.22);
    }
  }

  const potOdds = toCall > 0 ? toCall / Math.max(1, state.pot + toCall) : 0;

  // Monster hand (>= 0.84)
  if (strength >= 0.84) {
    if (state.phase === 'street_5' && (roll > 0.6 || bot.chips <= toCall + minRaise * 3)) {
      return { type: 'ALL_IN', playerId: bot.id };
    }
    const desired = Math.max(minRaise * 2, Math.floor(state.pot * 0.6));
    return safeRaiseOrCall(state, bot.id, bot.chips, toCall, desired, strength >= 0.92);
  }

  // Strong hand (0.62 .. 0.83)
  if (strength >= 0.62) {
    if (toCall === 0) {
      if (roll < 0.72) {
        const desired = Math.max(minRaise, Math.floor(state.pot * 0.45));
        return safeRaiseOrCall(state, bot.id, bot.chips, toCall, desired, false);
      }
      return { type: 'CHECK', playerId: bot.id };
    }

    if (toCall <= bot.chips * 0.32 && roll < 0.38) {
      return safeRaiseOrCall(state, bot.id, bot.chips, toCall, minRaise * 2, false);
    }
    if (strength >= potOdds * 1.05 || toCall <= minRaise * 3) {
      return { type: 'CALL', playerId: bot.id };
    }
    return { type: 'FOLD', playerId: bot.id };
  }

  // Medium hand (0.42 .. 0.61)
  if (strength >= 0.42) {
    if (toCall === 0) {
      if (roll < 0.2 && state.raisesThisStreet === 0) {
        return safeRaiseOrCall(state, bot.id, bot.chips, toCall, minRaise, false);
      }
      return { type: 'CHECK', playerId: bot.id };
    }

    if (toCall <= minRaise * 2 || (strength >= potOdds * 1.25 && toCall <= bot.chips * 0.2)) {
      return { type: 'CALL', playerId: bot.id };
    }
    return { type: 'FOLD', playerId: bot.id };
  }

  // Weak hand (< 0.42)
  if (toCall === 0) {
    if (state.raisesThisStreet === 0 && roll < 0.08 && bot.chips >= minRaise * 10) {
      return safeRaiseOrCall(state, bot.id, bot.chips, toCall, minRaise, false);
    }
    return { type: 'CHECK', playerId: bot.id };
  }

  return { type: 'FOLD', playerId: bot.id };
}
