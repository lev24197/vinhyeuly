import {
  formatCribbageCard,
  getCribbageCardValue,
  getCribbageCurrentPlayer,
  getLegalCribbagePegCards,
  scoreCribbagePegPlay,
} from './engine.js';
import {
  CRIBBAGE_PEG_LIMIT,
  type CribbageAction,
  type CribbageCard,
  type CribbageState,
} from './types.js';

export interface CribbageDiscardHint {
  readonly cardIds: readonly [string, string];
  readonly score: number;
  readonly reason: string;
}

export interface CribbagePegHint {
  readonly action: CribbageAction;
  readonly cardId?: string;
  readonly score: number;
  readonly reason: string;
}

/**
 * Exact O(1) pending-bot detector for dispatch.ts parity:
 * - 'discard': first bot that hasn't discarded yet
 * - 'pegging': active player if bot
 * - 'show': players[0].id ONLY when all players are bots (so humans inspect Show breakdown)
 */
export function getPendingCribbageBotPlayerId(state: CribbageState): string | null {
  if (state.phase !== 'playing') return null;

  if (state.stage === 'discard') {
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      if (p.isBot && !state.discardedPlayerIds.includes(p.id)) {
        return p.id;
      }
    }
    return null;
  }

  if (state.stage === 'pegging') {
    const active = getCribbageCurrentPlayer(state);
    return active.isBot ? active.id : null;
  }

  if (state.stage === 'show') {
    return state.players.every((p) => p.isBot) ? state.players[0].id : null;
  }

  return null;
}

function estimateHandFourValue(hand4: readonly CribbageCard[]): number {
  // Exact baseline with dummy neutral starter? Better: evaluate raw 4-card subsets + runs + pairs + flush directly
  let score = 0;

  // 15s in 4 cards
  for (let mask = 1; mask < 16; mask += 1) {
    let sum = 0;
    for (let i = 0; i < 4; i += 1) {
      if ((mask & (1 << i)) !== 0) sum += getCribbageCardValue(hand4[i].rank);
    }
    if (sum === 15) score += 2;
  }

  // Pairs in 4 cards
  for (let i = 0; i < 4; i += 1) {
    for (let j = i + 1; j < 4; j += 1) {
      if (hand4[i].rank === hand4[j].rank) score += 2;
    }
  }

  // Runs in 4 cards
  const freq = new Array<number>(14).fill(0);
  for (let i = 0; i < 4; i += 1) freq[hand4[i].rank] += 1;
  let r = 1;
  while (r <= 13) {
    if (freq[r] === 0) {
      r += 1;
      continue;
    }
    const start = r;
    let mult = 1;
    while (r <= 13 && freq[r] > 0) {
      mult *= freq[r];
      r += 1;
    }
    const len = r - start;
    if (len >= 3) score += len * mult;
  }

  // 4-card flush
  if (hand4.length === 4 && hand4.every((c) => c.suit === hand4[0].suit)) {
    score += 4;
  }

  // Bonus for keeping 5s (huge cut-card synergy with 10/J/Q/K) & Jacks (Nobs chance)
  for (let i = 0; i < 4; i += 1) {
    if (hand4[i].rank === 5) score += 0.9;
    if (hand4[i].rank === 11) score += 0.25;
  }

  return score;
}

function estimateTwoCardCribSynergy(a: CribbageCard, b: CribbageCard): number {
  let val = 0;
  const sum = getCribbageCardValue(a.rank) + getCribbageCardValue(b.rank);
  if (sum === 15) val += 2.6;
  if (a.rank === b.rank) val += 2.2;
  if (a.rank === 5) val += 1.6;
  if (b.rank === 5) val += 1.6;
  const diff = Math.abs(a.rank - b.rank);
  if (diff === 1) val += 0.9;
  else if (diff === 2) val += 0.4;
  if (a.suit === b.suit) val += 0.35;
  return val;
}

/**
 * Evaluates all C(6,2) = 15 possible 2-card Crib discards in <0.5ms.
 * Shared by Bot AI & On-Demand 💡 Hint!
 */
export function findBestCribbageDiscard(
  hand: readonly CribbageCard[],
  isDealer = false,
): CribbageDiscardHint | null {
  if (hand.length < 2) return null;

  let best: CribbageDiscardHint | null = null;

  for (let i = 0; i < hand.length; i += 1) {
    for (let j = i + 1; j < hand.length; j += 1) {
      const d1 = hand[i];
      const d2 = hand[j];
      const kept = hand.filter((_, idx) => idx !== i && idx !== j);

      const keptVal = estimateHandFourValue(kept);
      const cribVal = estimateTwoCardCribSynergy(d1, d2);
      const total = keptVal + (isDealer ? cribVal * 0.75 : -cribVal * 0.75);

      if (!best || total > best.score) {
        const d1Txt = formatCribbageCard(d1);
        const d2Txt = formatCribbageCard(d2);
        const rawKept = Math.floor(keptVal);
        const reason = isDealer
          ? `Gửi ${d1Txt} & ${d2Txt} vào Crib của bạn (giữ ~${rawKept}đ + Crib đẹp)!`
          : `Bỏ ${d1Txt} & ${d2Txt} (giữ tay mạnh ~${rawKept}đ, hạn chế điểm Crib địch)!`;
        best = {
          cardIds: [d1.id, d2.id],
          score: total,
          reason,
        };
      }
    }
  }

  return best;
}

/**
 * Fast tactical pegging advisor shared by Bot AI & On-Demand 💡 Hint!
 */
export function findBestCribbagePegCard(
  state: CribbageState,
  playerId: string,
): CribbagePegHint | null {
  if (state.phase !== 'playing' || state.stage !== 'pegging') return null;

  const player = state.players.find((p) => p.id === playerId);
  if (!player) return null;

  const legal = getLegalCribbagePegCards(player.pegHand, state.pegCount);
  if (legal.length === 0) {
    return {
      action: { type: 'CALL_GO', playerId },
      score: 0,
      reason: `Không còn lá ≤ ${CRIBBAGE_PEG_LIMIT - state.pegCount} — bấm Tiếp (Go)!`,
    };
  }

  const seqCards = state.pegSequence.map((p) => p.card);
  let best: CribbagePegHint | null = null;

  for (let i = 0; i < legal.length; i += 1) {
    const card = legal[i];
    const nextCount = state.pegCount + getCribbageCardValue(card.rank);
    const { points, reasons } = scoreCribbagePegPlay([...seqCards, card], nextCount);

    let score = points * 120;
    const cardLbl = formatCribbageCard(card);
    let reason = `Đánh ${cardLbl} (tổng ${nextCount}/31)`;

    // Instant peg-out win!
    if (player.score + points >= state.targetScore) {
      score += 50000;
      reason = `Đánh ${cardLbl} ghi ${reasons.join(', ')} để THẮNG 61 ĐIỂM ngay!`;
    } else if (points > 0) {
      reason = `Đánh ${cardLbl} ăn ngay ${reasons.join(' + ')}!`;
    } else {
      // Tactical safety: avoid leaving 5 (easy 15 for opponent) or 21 (easy 31 for opponent)
      if (nextCount === 5) {
        score -= 40;
      } else if (nextCount === 21) {
        score -= 35;
      } else if (state.pegCount === 0 && card.rank <= 4) {
        score += 18;
        reason = `Mở đầu an toàn bằng ${cardLbl} (tránh địch ăn 15)!`;
      } else if (nextCount >= 26 && nextCount < 31) {
        score += 14;
        reason = `Đánh ${cardLbl} đẩy tổng lên ${nextCount} ép đối thủ Go!`;
      }

      // Slight preference to shed medium-high cards while preserving low cards for Go/31
      score += getCribbageCardValue(card.rank) * 1.2;
    }

    if (!best || score > best.score) {
      best = {
        action: { type: 'PLAY_PEG_CARD', playerId, cardId: card.id },
        cardId: card.id,
        score,
        reason,
      };
    }
  }

  return best;
}

/**
 * Unified helper so UI's On-Demand 💡 Hint works across Discard & Pegging stages.
 */
export function findBestCribbageHint(
  state: CribbageState,
  playerId: string,
): { readonly cardIds: readonly string[]; readonly reason: string } | null {
  if (state.phase !== 'playing') return null;

  const idx = state.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return null;

  if (state.stage === 'discard') {
    if (state.discardedPlayerIds.includes(playerId)) return null;
    const disc = findBestCribbageDiscard(state.players[idx].hand, idx === state.dealerIndex);
    return disc ? { cardIds: disc.cardIds, reason: disc.reason } : null;
  }

  if (state.stage === 'pegging') {
    const peg = findBestCribbagePegCard(state, playerId);
    if (!peg) return null;
    return {
      cardIds: peg.cardId ? [peg.cardId] : [],
      reason: peg.reason,
    };
  }

  return null;
}

export function getNextCribbageBotAction(state: CribbageState): CribbageAction | null {
  const botId = getPendingCribbageBotPlayerId(state);
  if (!botId) return null;

  const botIndex = state.players.findIndex((p) => p.id === botId);
  if (botIndex === -1) return null;

  if (state.stage === 'discard') {
    const disc = findBestCribbageDiscard(
      state.players[botIndex].hand,
      botIndex === state.dealerIndex,
    );
    if (!disc) return null;
    return {
      type: 'DISCARD_TO_CRIB',
      playerId: botId,
      cardIds: disc.cardIds,
    };
  }

  if (state.stage === 'pegging') {
    const peg = findBestCribbagePegCard(state, botId);
    return peg ? peg.action : null;
  }

  if (state.stage === 'show') {
    return { type: 'NEXT_ROUND', playerId: botId };
  }

  return null;
}
