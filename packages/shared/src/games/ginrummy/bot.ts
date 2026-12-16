import {
  evaluateGinHand,
  formatGinCardLabel,
  getGinDeadwoodValue,
} from './engine.js';
import type {
  GinCard,
  GinRummyAction,
  GinRummyState,
} from './types.js';

export interface GinBotAdvice {
  action: GinRummyAction;
  reason: string;
  highlightTarget: 'stock' | 'discard_pile' | 'card';
  highlightCardId?: string;
}

/**
 * Exact O(1) pending bot helper for dispatch.ts (`getPendingBotPlayerId`).
 */
export function getPendingGinRummyBotPlayerId(state: GinRummyState): string | null {
  if (state.phase !== 'playing') return null;
  const active = state.players[state.currentPlayerIndex];
  return active && active.isBot ? active.id : null;
}

/**
 * Evaluates near-meld cohesion among remaining deadwood cards so the Bot / Hint
 * keeps pairs & suited connectors while shedding isolated high-value cards.
 */
function computeDeadwoodCohesion(deadwood: readonly GinCard[]): number {
  let cohesion = 0;
  for (let i = 0; i < deadwood.length; i += 1) {
    for (let j = i + 1; j < deadwood.length; j += 1) {
      const a = deadwood[i];
      const b = deadwood[j];
      if (a.rank === b.rank) {
        cohesion += 5; // Pair -> 1 card away from Set
      } else if (a.suit === b.suit) {
        const gap = Math.abs(a.rank - b.rank);
        if (gap === 1) cohesion += 5; // Adjacent suited connector
        else if (gap === 2) cohesion += 2.5; // Gutshot suited connector
      }
    }
  }
  return cohesion;
}

function scoreTenCardHand(hand10: readonly GinCard[], knockThreshold: number): {
  score: number;
  deadwoodPoints: number;
  meldCount: number;
} {
  const ev = evaluateGinHand(hand10, knockThreshold);
  const cohesion = computeDeadwoodCohesion(ev.deadwood);
  // Minimizing deadwood is dominant; melds & cohesion break ties smartly
  const score =
    -ev.deadwoodPoints * 12 +
    ev.melds.length * 14 +
    cohesion +
    (ev.isGin ? 500 : 0);
  return {
    score,
    deadwoodPoints: ev.deadwoodPoints,
    meldCount: ev.melds.length,
  };
}

/**
 * Fast (<2ms) tactical Gin Rummy advisor shared by Bot AI and On-Demand 💡 Gợi ý.
 */
export function findBestGinRummyAction(state: GinRummyState): GinBotAdvice | null {
  if (state.phase !== 'playing') return null;
  const active = state.players[state.currentPlayerIndex];
  if (!active) return null;

  const threshold = state.settings.knockThreshold;

  if (state.turnStage === 'draw') {
    const topDiscard =
      state.discardPile.length > 0
        ? state.discardPile[state.discardPile.length - 1]
        : null;

    if (topDiscard) {
      const currentEval = evaluateGinHand(active.hand, threshold);
      const hand11 = [...active.hand, topDiscard];

      let bestAfterTakeDeadwood = 999;
      let bestAfterTakeMelds = 0;
      for (let i = 0; i < hand11.length; i += 1) {
        if (hand11[i].id === topDiscard.id) continue;
        const next10 = hand11.filter((_, idx) => idx !== i);
        const ev = evaluateGinHand(next10, threshold);
        if (
          ev.deadwoodPoints < bestAfterTakeDeadwood ||
          (ev.deadwoodPoints === bestAfterTakeDeadwood && ev.melds.length > bestAfterTakeMelds)
        ) {
          bestAfterTakeDeadwood = ev.deadwoodPoints;
          bestAfterTakeMelds = ev.melds.length;
        }
      }

      const formsNewMeld = bestAfterTakeMelds > currentEval.melds.length;
      const dropsDeadwoodBig = bestAfterTakeDeadwood <= currentEval.deadwoodPoints - 4;
      const triggersGin = bestAfterTakeDeadwood === 0;
      const triggersKnock = bestAfterTakeDeadwood <= Math.min(8, threshold) &&
        bestAfterTakeDeadwood < currentEval.deadwoodPoints;

      if (triggersGin || formsNewMeld || dropsDeadwoodBig || triggersKnock) {
        return {
          action: { type: 'DRAW_DISCARD', playerId: active.id },
          highlightTarget: 'discard_pile',
          reason: triggersGin
            ? `Nhặt ngay ${formatGinCardLabel(topDiscard)} để Ù GIN!`
            : formsNewMeld
              ? `Nhặt ${formatGinCardLabel(topDiscard)} ghép thêm bộ phỏm (rác còn ${bestAfterTakeDeadwood}đ)!`
              : `Nhặt ${formatGinCardLabel(topDiscard)} giảm điểm rác còn ${bestAfterTakeDeadwood}đ!`,
        };
      }
    }

    return {
      action: { type: 'DRAW_STOCK', playerId: active.id },
      highlightTarget: 'stock',
      reason: 'Bốc 1 lá mới từ Bộ Bài!',
    };
  }

  // turnStage === 'discard': inspect every legal discard from 11-card hand
  let bestCard: GinCard | null = null;
  let bestScore = -999_999;
  let bestDeadwood = 999;

  for (let i = 0; i < active.hand.length; i += 1) {
    const candidate = active.hand[i];
    if (state.drewFromDiscardId && candidate.id === state.drewFromDiscardId) continue;

    const remaining10 = active.hand.filter((_, idx) => idx !== i);
    const evalScore = scoreTenCardHand(remaining10, threshold);
    // Slight preference to shed higher-value isolated cards on score tie
    const total = evalScore.score + getGinDeadwoodValue(candidate.rank) * 0.15;

    if (total > bestScore) {
      bestScore = total;
      bestCard = candidate;
      bestDeadwood = evalScore.deadwoodPoints;
    }
  }

  if (!bestCard) {
    bestCard = active.hand[active.hand.length - 1];
    bestDeadwood = evaluateGinHand(
      active.hand.filter((c) => c.id !== bestCard!.id),
      threshold
    ).deadwoodPoints;
  }

  // Knock immediately on Gin (0) or strong low deadwood (<= 8, or <= threshold when stock runs low)
  const knockLimit = state.stock.length <= 10 ? threshold : Math.min(8, threshold);
  if (bestDeadwood === 0) {
    return {
      action: { type: 'KNOCK', playerId: active.id, discardCardId: bestCard.id },
      highlightTarget: 'card',
      highlightCardId: bestCard.id,
      reason: `Bỏ ${formatGinCardLabel(bestCard)} và bấm 🏆 Ù GIN (+25 thưởng)!`,
    };
  }

  if (bestDeadwood <= knockLimit) {
    return {
      action: { type: 'KNOCK', playerId: active.id, discardCardId: bestCard.id },
      highlightTarget: 'card',
      highlightCardId: bestCard.id,
      reason: `Bỏ ${formatGinCardLabel(bestCard)} và Gõ Bài (chỉ còn ${bestDeadwood}đ rác)!`,
    };
  }

  return {
    action: { type: 'DISCARD_CARD', playerId: active.id, cardId: bestCard.id },
    highlightTarget: 'card',
    highlightCardId: bestCard.id,
    reason: `Bỏ lá ${formatGinCardLabel(bestCard)} (còn ${bestDeadwood}đ rác)!`,
  };
}

export function getNextGinRummyBotAction(state: GinRummyState): GinRummyAction | null {
  const pendingBotId = getPendingGinRummyBotPlayerId(state);
  if (!pendingBotId) return null;

  const advice = findBestGinRummyAction(state);
  return advice ? advice.action : null;
}
