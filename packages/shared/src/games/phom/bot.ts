import type { PhomAction, PhomCard, PhomState } from './types.js';
import {
  canEatCard,
  findBestMelds,
  findSendableTargets,
  getCardPoints,
  getDiscardableCards,
} from './rules.js';

/**
 * Computes how valuable a deadwood card is to KEEP (protects "cạ" near-melds while dumping high isolated cards).
 */
function scoreKeepValue(card: PhomCard, deadwood: readonly PhomCard[]): number {
  let keep = 0;

  for (const other of deadwood) {
    if (other.id === card.id) continue;
    // Pair of same rank (cạ sáp)
    if (other.rank === card.rank) {
      keep += 19;
    }
    // Same suit adjacent or 1-gap (cạ sảnh)
    if (other.suit === card.suit) {
      const diff = Math.abs(other.rank - card.rank);
      if (diff === 1) {
        keep += 17;
      } else if (diff === 2) {
        keep += 10;
      }
    }
  }

  // Penalize holding high-point deadwood (K, Q, J, 10)
  keep -= getCardPoints(card) * 1.65;
  return keep;
}

function chooseBestDiscardCard(
  hand: readonly PhomCard[],
  eatenCardIds: readonly string[],
  hasLaidMelds: boolean
): PhomCard | null {
  const effectiveEaten = hasLaidMelds ? [] : eatenCardIds;
  const legal = getDiscardableCards(hand, effectiveEaten);
  if (legal.length === 0) return hand[hand.length - 1] ?? null;

  // 1. If discarding a specific card yields instant Ù (0 deadwood), immediately pick it!
  if (!hasLaidMelds && hand.length >= 10) {
    for (const candidate of legal) {
      const rem = hand.filter((c) => c.id !== candidate.id);
      const bestRem = findBestMelds(rem, effectiveEaten);
      if (bestRem.valid && bestRem.deadwood.length === 0 && bestRem.melds.length > 0) {
        return candidate;
      }
    }
  }

  // 2. If melds are already laid (turn 4), simply discard the highest deadwood card
  if (hasLaidMelds) {
    return [...legal].sort((a, b) => getCardPoints(b) - getCardPoints(a))[0];
  }

  // 3. Protect optimal melds and cạ (near-melds), discard lowest keep-value deadwood card
  const best = findBestMelds(hand, effectiveEaten);
  const meldedIds = new Set<string>();
  for (const m of best.melds) {
    for (const c of m.cards) meldedIds.add(c.id);
  }

  const legalDeadwood = legal.filter((c) => !meldedIds.has(c.id));
  const pool = legalDeadwood.length > 0 ? legalDeadwood : legal;

  let chosen = pool[0];
  let lowestKeep = scoreKeepValue(chosen, best.deadwood);

  for (let i = 1; i < pool.length; i++) {
    const val = scoreKeepValue(pool[i], best.deadwood);
    if (
      val < lowestKeep ||
      (val === lowestKeep && getCardPoints(pool[i]) > getCardPoints(chosen))
    ) {
      lowestKeep = val;
      chosen = pool[i];
    }
  }

  return chosen;
}

/**
 * Smart, deterministic, stall-free Bot AI for Vietnamese Phỏm (Tá Lả).
 */
export function getNextPhomBotAction(state: PhomState): PhomAction | null {
  if (state.phase === 'round_over') return null;

  const current = state.players[state.currentPlayerIndex];
  if (!current || !current.isBot) return null;

  if (state.phase === 'draw_or_eat') {
    if (
      state.lastDiscard &&
      canEatCard(current.hand, state.lastDiscard.card, current.eatenCardIds)
    ) {
      return { type: 'EAT_CARD', playerId: current.id };
    }
    return { type: 'DRAW_CARD', playerId: current.id };
  }

  if (state.phase === 'melding') {
    if (!current.hasLaidMelds) {
      return { type: 'LAY_MELDS', playerId: current.id };
    }

    if (current.melds.length > 0) {
      const targets = findSendableTargets(current.hand, state.players, current.id);
      if (targets.length > 0) {
        targets.sort((a, b) => getCardPoints(b.card) - getCardPoints(a.card));
        const bestTarget = targets[0];
        return {
          type: 'SEND_CARD',
          playerId: current.id,
          cardId: bestTarget.card.id,
          targetPlayerId: bestTarget.targetPlayerId,
          meldId: bestTarget.meldId,
        };
      }
    }

    const discard = chooseBestDiscardCard(current.hand, current.eatenCardIds, current.hasLaidMelds);
    if (!discard) return null;
    return { type: 'DISCARD_CARD', playerId: current.id, cardId: discard.id };
  }

  if (state.phase === 'discarding') {
    const discard = chooseBestDiscardCard(current.hand, current.eatenCardIds, current.hasLaidMelds);
    if (!discard) return null;
    return { type: 'DISCARD_CARD', playerId: current.id, cardId: discard.id };
  }

  return null;
}
