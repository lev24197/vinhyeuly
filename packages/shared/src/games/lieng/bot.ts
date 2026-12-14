import { getLiengCallAmount } from './engine.js';
import { evaluateLiengHand } from './rules.js';
import type { LiengAction, LiengState } from './types.js';

/**
 * Deterministic hash in [0, 1) so Bot behavior has natural variety without nondeterministic Math.random().
 */
function deterministicRoll(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10_000) / 10_000;
}

function safeRaiseOrCall(
  state: LiengState,
  playerId: string,
  chips: number,
  toCall: number,
  desiredRaise: number,
  allowAllInFallback: boolean
): LiengAction {
  const minRaise = state.settings.minRaise;
  const canRaiseMore = state.raisesCount < state.settings.maxRaisesPerHand;
  const availableAfterCall = chips - toCall;

  if (canRaiseMore && availableAfterCall >= minRaise) {
    const capped = Math.min(desiredRaise, availableAfterCall);
    const step = Math.max(minRaise, Math.floor(capped / 10) * 10);
    if (step >= minRaise && toCall + step <= chips) {
      return { type: 'RAISE', playerId, amount: step };
    }
  }

  if (allowAllInFallback && chips > toCall && chips > 0) {
    return { type: 'ALL_IN', playerId };
  }

  return { type: 'CALL', playerId };
}

export function getNextLiengBotAction(state: LiengState): LiengAction | null {
  if (state.phase !== 'betting') return null;

  const bot = state.players[state.currentPlayerIndex];
  if (!bot?.isBot || bot.folded || bot.allIn) return null;

  const evalHand = evaluateLiengHand(bot.cards);
  const toCall = getLiengCallAmount(state, bot.id);
  const roll = deterministicRoll(
    `${state.handNumber}|${state.turnCount}|${bot.id}|${bot.cards.join(',')}|${state.currentBet}`
  );
  const minRaise = state.settings.minRaise;

  // Tier 1: Monster hands — Sáp or Liêng! Bet/raise aggressively or shove All-In
  if (evalHand.category === 'sap' || evalHand.category === 'lieng') {
    const isTopMonster = evalHand.category === 'sap' || evalHand.primaryRank >= 10;
    if (isTopMonster && (roll > 0.65 || bot.chips <= toCall + minRaise * 3)) {
      return { type: 'ALL_IN', playerId: bot.id };
    }
    const desired = isTopMonster ? minRaise * 5 : minRaise * 3;
    return safeRaiseOrCall(state, bot.id, bot.chips, toCall, desired, isTopMonster);
  }

  // Tier 2: Strong hands — Ảnh or 8–9 Điểm
  if (evalHand.category === 'anh' || evalHand.points >= 8) {
    const isNineOrAnh = evalHand.category === 'anh' || evalHand.points === 9;

    if (toCall === 0) {
      if (roll < 0.18) {
        return { type: 'CALL', playerId: bot.id }; // occasional slow-play check
      }
      const desired = isNineOrAnh ? minRaise * 3 : minRaise * 2;
      return safeRaiseOrCall(state, bot.id, bot.chips, toCall, desired, false);
    }

    if (toCall <= bot.chips * 0.35) {
      if (roll < (isNineOrAnh ? 0.52 : 0.32)) {
        const desired = isNineOrAnh ? minRaise * 2 : minRaise;
        return safeRaiseOrCall(state, bot.id, bot.chips, toCall, desired, false);
      }
      return { type: 'CALL', playerId: bot.id };
    }

    // Facing a big shove
    if (isNineOrAnh || roll < 0.72) {
      return { type: 'CALL', playerId: bot.id };
    }
    return { type: 'FOLD', playerId: bot.id };
  }

  // Tier 3: Medium hands — 5–7 Điểm
  if (evalHand.points >= 5) {
    if (toCall === 0) {
      if (evalHand.points === 7 && roll < 0.24 && state.raisesCount === 0) {
        return safeRaiseOrCall(state, bot.id, bot.chips, toCall, minRaise, false);
      }
      return { type: 'CALL', playerId: bot.id };
    }

    const comfortableLimit = evalHand.points >= 7 ? 140 : evalHand.points === 6 ? 90 : 60;
    if (toCall <= comfortableLimit || toCall <= bot.chips * 0.14) {
      return { type: 'CALL', playerId: bot.id };
    }
    if (evalHand.points === 7 && toCall <= bot.chips * 0.28 && roll < 0.45) {
      return { type: 'CALL', playerId: bot.id };
    }
    return { type: 'FOLD', playerId: bot.id };
  }

  // Tier 4: Weak hands — 0–4 Điểm
  if (toCall === 0) {
    // Occasional tiny bluff when checked to and nobody raised yet
    if (state.raisesCount === 0 && roll < 0.12 && bot.chips >= minRaise * 10) {
      return safeRaiseOrCall(state, bot.id, bot.chips, toCall, minRaise, false);
    }
    return { type: 'CALL', playerId: bot.id };
  }

  if (toCall <= minRaise && evalHand.points >= 3 && roll < 0.42) {
    return { type: 'CALL', playerId: bot.id };
  }

  return { type: 'FOLD', playerId: bot.id };
}
