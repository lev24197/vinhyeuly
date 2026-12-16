import {
  formatSpadesCard,
  getLegalSpadesCardIds,
  resolveSpadesTrickWinner,
} from './engine.js';
import type {
  SpadesAction,
  SpadesCard,
  SpadesState,
} from './types.js';

export interface SpadesBidRecommendation {
  bid: number;
  reason: string;
}

export interface SpadesCardRecommendation {
  card: SpadesCard;
  reason: string;
}

/**
 * Exact O(1) pending bot helper for dispatch.ts (`getPendingBotPlayerId`).
 * - In 'bidding' or 'playing': active player if bot, else null
 * - In 'hand_over': players[0].id ONLY when all players are bots (so humans see summary!)
 */
export function getPendingSpadesBotPlayerId(state: SpadesState): string | null {
  if (state.phase === 'bidding' || state.phase === 'playing') {
    const active = state.players[state.currentPlayerIndex];
    return active && active.isBot ? active.id : null;
  }
  if (state.phase === 'hand_over') {
    return state.players.every((p) => p.isBot) ? (state.players[0]?.id ?? null) : null;
  }
  return null;
}

/**
 * Smart bidding estimator shared by Bot AI and On-Demand 💡 Gợi ý during Bidding.
 * Evaluates Spade trump winners, high side-suit honors, and NIL (0) opportunities.
 */
export function computeSpadesRecommendedBid(
  hand: readonly SpadesCard[],
  playerCount = 2
): SpadesBidRecommendation {
  let est = 0;
  let spadesCount = 0;
  let hasHighSpade = false;
  const suitCounts = [0, 0, 0, 0];

  for (let i = 0; i < hand.length; i += 1) {
    const c = hand[i];
    suitCounts[c.suit] += 1;
    if (c.suit === 3) {
      spadesCount += 1;
      if (c.rank === 14) {
        est += 1.0;
        hasHighSpade = true;
      } else if (c.rank === 13) {
        est += 0.85;
        hasHighSpade = true;
      } else if (c.rank === 12) {
        est += 0.65;
      } else if (c.rank === 11) {
        est += 0.4;
      }
    } else if (c.rank === 14) {
      est += playerCount === 2 ? 0.9 : 0.85;
    } else if (c.rank === 13) {
      est += playerCount === 2 ? 0.65 : 0.5;
    } else if (c.rank === 12) {
      est += playerCount === 2 ? 0.35 : 0.2;
    }
  }

  // Extra trump length beyond average
  const avgSpades = playerCount === 2 ? 3 : 3.25;
  if (spadesCount > avgSpades) {
    est += (spadesCount - avgSpades) * 0.55;
  }

  // Short-suit ruffing potential if holding >= 3 Spades
  if (spadesCount >= 3) {
    for (let s = 0; s < 3; s += 1) {
      if (suitCounts[s] === 0) est += 0.7;
      else if (suitCounts[s] === 1) est += 0.35;
    }
  }

  // Consider NIL (0) ONLY when hand is genuinely weak with no A♠/K♠ and minimal spades
  if (est < 0.85 && !hasHighSpade && spadesCount <= 1) {
    return {
      bid: 0,
      reason: 'Bài toàn lá thấp, không có Bích lớn — Thầu 🔥 NIL (0) ăn +50đ!',
    };
  }

  const maxBid = Math.max(1, hand.length);
  const clamped = Math.max(1, Math.min(maxBid, Math.round(est)));
  return {
    bid: clamped,
    reason: `Ước lượng thắng khoảng ${clamped} vòng (${spadesCount} lá Bích ♠)!`,
  };
}

function doesCardBeatCurrentTrick(
  candidate: SpadesCard,
  state: SpadesState,
  playerId: string
): boolean {
  if (state.currentTrick.length === 0) return false;
  const trial = [...state.currentTrick, { playerId, card: candidate }];
  return resolveSpadesTrickWinner(trial).winnerId === playerId;
}

/**
 * Tactical card selector shared by Bot AI and On-Demand 💡 Gợi ý during Playing.
 */
export function findBestSpadesCard(
  state: SpadesState,
  playerId: string
): SpadesCardRecommendation | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.hand.length === 0) return null;

  const legalIds = getLegalSpadesCardIds(
    player.hand,
    state.currentTrick,
    state.spadesBroken
  );
  const legalCards = player.hand.filter((c) => legalIds.includes(c.id));
  if (legalCards.length === 0) return null;
  if (legalCards.length === 1) {
    return {
      card: legalCards[0],
      reason: `Đánh lá hợp lệ duy nhất ${formatSpadesCard(legalCards[0])}!`,
    };
  }

  const bid = player.bid ?? 1;
  const tryingToDuck = bid === 0 || player.tricksWon >= bid;

  // Case 1: Leading the trick
  if (state.currentTrick.length === 0) {
    if (tryingToDuck) {
      // Lead lowest card (preferring non-spades) to avoid winning tricks
      const sorted = [...legalCards].sort(
        (a, b) => (a.suit === 3 ? 1 : 0) - (b.suit === 3 ? 1 : 0) || a.rank - b.rank
      );
      return {
        card: sorted[0],
        reason:
          bid === 0
            ? `Đang thầu NIL — ra lá thấp nhất ${formatSpadesCard(sorted[0])} để né ăn vòng!`
            : `Đã đủ thầu (${player.tricksWon}/${bid}) — ra lá nhỏ ${formatSpadesCard(sorted[0])}!`,
      };
    }

    // Need tricks: cash Ace/King side winner or lead strong Spade if broken
    const highSide = legalCards
      .filter((c) => c.suit !== 3 && c.rank >= 13)
      .sort((a, b) => b.rank - a.rank);
    if (highSide.length > 0) {
      return {
        card: highSide[0],
        reason: `Mở vòng bằng lá mạnh ${formatSpadesCard(highSide[0])} để chắc ăn vòng!`,
      };
    }

    const highSpade = legalCards
      .filter((c) => c.suit === 3 && c.rank >= 13)
      .sort((a, b) => b.rank - a.rank);
    if (highSpade.length > 0) {
      return {
        card: highSpade[0],
        reason: `Bích đã mở — ra ${formatSpadesCard(highSpade[0])} áp đảo vòng này!`,
      };
    }

    // Otherwise lead medium/low non-spade card
    const sorted = [...legalCards].sort(
      (a, b) => (a.suit === 3 ? 1 : 0) - (b.suit === 3 ? 1 : 0) || a.rank - b.rank
    );
    return {
      card: sorted[0],
      reason: `Mở thăm dò bằng ${formatSpadesCard(sorted[0])}!`,
    };
  }

  // Case 2: Following a trick
  const winners = legalCards.filter((c) => doesCardBeatCurrentTrick(c, state, playerId));
  const losers = legalCards.filter((c) => !doesCardBeatCurrentTrick(c, state, playerId));

  if (tryingToDuck) {
    if (losers.length > 0) {
      // Shed highest losing card safely (preferring high Spades if void, else highest safe card!)
      const bestDump = [...losers].sort((a, b) => b.rank - a.rank)[0];
      return {
        card: bestDump,
        reason:
          bid === 0
            ? `Xả lá cao an toàn ${formatSpadesCard(bestDump)} mà không bị ăn vòng NIL!`
            : `Đủ thầu rồi — nhả ${formatSpadesCard(bestDump)} né dư vòng!`,
      };
    }
    // Forced to win: win with lowest possible winning card
    const minWin = [...winners].sort((a, b) => a.rank - b.rank)[0];
    return {
      card: minWin,
      reason: `Bắt buộc ăn vòng — dùng lá nhỏ nhất ${formatSpadesCard(minWin)}!`,
    };
  }

  // Need tricks: win with cheapest winning card (prefer follow-suit over spending Spades; lowest Spade when cutting)
  if (winners.length > 0) {
    const cheapestWin = [...winners].sort((a, b) => {
      const aSpade = a.suit === 3 ? 1 : 0;
      const bSpade = b.suit === 3 ? 1 : 0;
      if (aSpade !== bSpade) return aSpade - bSpade;
      return a.rank - b.rank;
    })[0];
    const isCut = state.currentTrick[0].card.suit !== 3 && cheapestWin.suit === 3;
    return {
      card: cheapestWin,
      reason: isCut
        ? `Chặt Bích ♠ bằng ${formatSpadesCard(cheapestWin)} để giành vòng!`
        : `Đánh ${formatSpadesCard(cheapestWin)} vừa đủ thắng vòng này!`,
    };
  }

  // Cannot win: dump lowest non-spade junk card
  const cheapestDump = [...losers].sort(
    (a, b) => (a.suit === 3 ? 1 : 0) - (b.suit === 3 ? 1 : 0) || a.rank - b.rank
  )[0];
  return {
    card: cheapestDump,
    reason: `Không thắng được vòng — bỏ lá rác ${formatSpadesCard(cheapestDump)}!`,
  };
}

export function getNextSpadesBotAction(state: SpadesState): SpadesAction | null {
  const pendingBotId = getPendingSpadesBotPlayerId(state);
  if (!pendingBotId) return null;

  if (state.phase === 'hand_over') {
    return { type: 'NEXT_HAND', playerId: pendingBotId };
  }

  const bot = state.players.find((p) => p.id === pendingBotId);
  if (!bot) return null;

  if (state.phase === 'bidding') {
    const rec = computeSpadesRecommendedBid(bot.hand, state.players.length);
    return {
      type: 'SUBMIT_BID',
      playerId: pendingBotId,
      bid: rec.bid,
    };
  }

  const cardRec = findBestSpadesCard(state, pendingBotId);
  if (!cardRec) return null;

  return {
    type: 'PLAY_CARD',
    playerId: pendingBotId,
    cardId: cardRec.card.id,
  };
}
