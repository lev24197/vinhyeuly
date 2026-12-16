import {
  LIARS_DICE_BID_FACES,
  countLiarsDiceMatches,
  getMinimumNextLiarsBid,
  isValidLiarsBid,
} from './engine.js';
import type {
  LiarsDiceAction,
  LiarsDiceFace,
  LiarsDiceState,
  RngProvider,
} from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

export interface LiarsDiceRecommendation {
  action: LiarsDiceAction;
  reason: string;
  confidencePct: number;
}

/**
 * Computes exact binomial probability P(X >= needed) for `n` unknown dice where each
 * die matches a target face `2..6` (including Wild `1`) with probability `p = 1/3`.
 */
function probAtLeast(n: number, needed: number, p = 1 / 3): number {
  if (needed <= 0) return 1;
  if (needed > n) return 0;
  let sum = 0;
  let comb = 1;
  for (let k = 0; k <= n; k += 1) {
    if (k > 0) {
      comb = (comb * (n - k + 1)) / k;
    }
    if (k >= needed) {
      sum += comb * Math.pow(p, k) * Math.pow(1 - p, n - k);
    }
  }
  return Math.max(0, Math.min(1, sum));
}

/**
 * Exact O(1) pending-bot detector for `dispatch.ts` and `pendingBot.test.ts`.
 * - In `'bidding'`: returns active bot's id iff `active.isBot === true`.
 * - In `'reveal'`: advances automatically ONLY when ALL players are bots so humans
 *   can savor every dramatic lifted-cup reveal!
 */
export function getPendingLiarsDiceBotPlayerId(state: LiarsDiceState): string | null {
  if (!state || state.phase === 'game_over') {
    return null;
  }

  if (state.phase === 'bidding') {
    const active = state.players[state.currentTurnIndex];
    return active && active.isBot ? active.id : null;
  }

  if (state.phase === 'reveal') {
    if (state.players.length > 0 && state.players.every((p) => p.isBot)) {
      return state.players[0].id;
    }
    return null;
  }

  return null;
}

/**
 * Probability-aware Liar's Dice advisor shared by Bot AI and On-Demand `💡 Gợi ý`!
 */
export function computeLiarsDiceRecommendation(
  state: LiarsDiceState,
  playerId: string
): LiarsDiceRecommendation | null {
  if (state.phase !== 'bidding') {
    return null;
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) {
    return null;
  }

  const unknownDice = Math.max(0, state.totalDiceOnTable - player.dice.length);
  const ownCounts: Record<LiarsDiceFace, number> = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const face of LIARS_DICE_BID_FACES) {
    ownCounts[face] = countLiarsDiceMatches(player.dice, face).total;
  }

  // Opening bid: pick strongest face with realistic expected quantity
  if (!state.currentBid) {
    let bestFace: LiarsDiceFace = 6;
    let bestOwn = -1;
    for (const face of LIARS_DICE_BID_FACES) {
      if (ownCounts[face] >= bestOwn) {
        bestOwn = ownCounts[face];
        bestFace = face;
      }
    }
    const openQty = Math.max(
      1,
      Math.min(state.totalDiceOnTable, bestOwn + Math.floor(unknownDice / 3))
    );
    const pOpen = probAtLeast(unknownDice, openQty - bestOwn);
    return {
      action: { type: 'PLACE_BID', playerId, quantity: openQty, face: bestFace },
      reason: `Mở màn an toàn: ${openQty} viên mặt ${bestFace} (bạn có ${bestOwn} viên khớp)!`,
      confidencePct: Math.round(pOpen * 100),
    };
  }

  // Evaluate probability that the opponent's current bid is actually true
  const cur = state.currentBid;
  const pCurrentTrue = probAtLeast(unknownDice, cur.quantity - ownCounts[cur.face]);
  const minNext = getMinimumNextLiarsBid(cur, state.totalDiceOnTable);

  if (!minNext) {
    return {
      action: { type: 'CALL_LIAR', playerId },
      reason: 'Giá đã chạm trần — bắt buộc 🚨 Lật Tẩy!',
      confidencePct: Math.round((1 - pCurrentTrue) * 100),
    };
  }

  // Find the highest-probability legal escalating bid across current quantity & quantity+1
  let bestCandidate: { quantity: number; face: LiarsDiceFace; prob: number } | null = null;
  const candidateQuantities = [cur.quantity, cur.quantity + 1].filter(
    (q) => q >= 1 && q <= state.totalDiceOnTable
  );

  for (const q of candidateQuantities) {
    for (const face of LIARS_DICE_BID_FACES) {
      if (!isValidLiarsBid(q, face, cur, state.totalDiceOnTable)) continue;
      const p = probAtLeast(unknownDice, q - ownCounts[face]);
      if (
        !bestCandidate ||
        p > bestCandidate.prob + 0.02 ||
        (Math.abs(p - bestCandidate.prob) <= 0.02 && q < bestCandidate.quantity)
      ) {
        bestCandidate = { quantity: q, face, prob: p };
      }
    }
  }

  // Call Liar when current bid looks unlikely (<38% truth) OR clearly worse than raising
  if (pCurrentTrue < 0.38 || !bestCandidate || bestCandidate.prob < 0.28) {
    return {
      action: { type: 'CALL_LIAR', playerId },
      reason: `Nghi vấn nói dối! Tỉ lệ giá ${cur.quantity}×[${cur.face}] đúng chỉ ~${Math.round(pCurrentTrue * 100)}% — nên 🚨 Lật Tẩy!`,
      confidencePct: Math.round((1 - pCurrentTrue) * 100),
    };
  }

  return {
    action: {
      type: 'PLACE_BID',
      playerId,
      quantity: bestCandidate.quantity,
      face: bestCandidate.face,
    },
    reason: `Khai an toàn ${bestCandidate.quantity} viên mặt ${bestCandidate.face} (~${Math.round(bestCandidate.prob * 100)}% chắc ăn)!`,
    confidencePct: Math.round(bestCandidate.prob * 100),
  };
}

export function getNextLiarsDiceBotAction(
  state: LiarsDiceState,
  rng: RngProvider = defaultBotRng
): LiarsDiceAction | null {
  const botId = getPendingLiarsDiceBotPlayerId(state);
  if (!botId) {
    return null;
  }

  if (state.phase === 'reveal') {
    return {
      type: 'NEXT_ROUND',
      playerId: botId,
    };
  }

  const rec = computeLiarsDiceRecommendation(state, botId);
  if (!rec) {
    return state.currentBid ? { type: 'CALL_LIAR', playerId: botId } : null;
  }

  // Tiny playful bluff spice (10%) when Bot could otherwise call liar on a borderline bid
  if (rec.action.type === 'CALL_LIAR' && state.currentBid && rng.nextFloat() < 0.1) {
    const minNext = getMinimumNextLiarsBid(state.currentBid, state.totalDiceOnTable);
    if (minNext && state.currentBid.quantity < state.totalDiceOnTable) {
      return {
        type: 'PLACE_BID',
        playerId: botId,
        quantity: minNext.quantity,
        face: minNext.face,
      };
    }
  }

  return rec.action;
}
