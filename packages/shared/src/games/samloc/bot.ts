import {
  SAMLOC_ACE_RANK,
  SAMLOC_PIG_RANK,
  findSamLocBeatingCombos,
  getSamLocCardRank,
  isSamLocChatHeoMove,
} from './rules.js';
import type { SamLocAction, SamLocCombo, SamLocState } from './types.js';

function getRankCounts(hand: readonly number[]): number[] {
  const counts = new Array<number>(13).fill(0);
  for (const cid of hand) {
    counts[getSamLocCardRank(cid)]++;
  }
  return counts;
}

function structureBreakPenalty(combo: SamLocCombo, rankCounts: number[]): number {
  let penalty = 0;
  const usedCounts = new Array<number>(13).fill(0);
  for (const cid of combo.cards) {
    usedCounts[getSamLocCardRank(cid)]++;
  }
  for (let r = 0; r <= SAMLOC_PIG_RANK; r++) {
    const used = usedCounts[r];
    if (used === 0) continue;
    const total = rankCounts[r];
    if (total === 4 && used < 4) penalty += 80;
    else if (total === 3 && used < 3) penalty += 16;
    else if (total === 2 && used === 1) penalty += 8;
  }
  return penalty;
}

/**
 * Checks whether a 10-card hand is overwhelmingly dominant enough to declare Báo Sâm
 * (e.g., >= 3 pigs + strong multi-card combo, or <= 2 turns with Ace/2 control).
 */
function shouldBotDeclareSam(hand: readonly number[]): boolean {
  if (hand.length !== 10) return false;
  const counts = getRankCounts(hand);
  const pigs = counts[SAMLOC_PIG_RANK];
  const aces = counts[SAMLOC_ACE_RANK];
  const highControl = pigs + aces;

  const allCombos = findSamLocBeatingCombos(hand, null, null);
  const longestStraight = allCombos
    .filter((c) => c.type === 'straight')
    .reduce((max, c) => Math.max(max, c.length), 0);

  // Huge 8-9 card straight + a 2/A finisher -> unbeatable 2-turn Báo Sâm!
  if (longestStraight >= 8 && highControl >= 1) {
    return true;
  }

  // 3+ pigs and almost all remaining cards grouped cleanly (<= 2 high turns)
  if (pigs >= 3 && longestStraight >= 5) {
    return true;
  }

  return false;
}

/**
 * Deterministic, smart, stall-free Sâm Lốc Bot AI:
 * - Báo Sâm: only declares with truly dominant <=2-turn hands, otherwise cleanly skips.
 * - Anti-Báo Sâm: plays maximum aggression (strongest beating combo) to trigger Đền Sâm!
 * - Thối 2 avoidance: when down to 2 cards including a 2, leads the 2 first!
 * - Báo 1 Lá guard: blocks 1-card opponents with multi-card combos or highest single!
 * - Tứ quý chopping 2s, smart 2/Tứ quý conservation, never stalls!
 */
export function getNextSamLocBotAction(state: SamLocState): SamLocAction | null {
  if (state.phase === 'round_over') return null;

  const actor = state.players[state.currentPlayerIndex];
  if (!actor || !actor.isBot) return null;

  if (state.phase === 'bao_sam') {
    if (shouldBotDeclareSam(actor.hand)) {
      return { type: 'DECLARE_SAM', playerId: actor.id };
    }
    return { type: 'SKIP_SAM', playerId: actor.id };
  }

  if (actor.hand.length === 0) return null;

  const legalCombos = findSamLocBeatingCombos(
    actor.hand,
    state.tableCombo,
    state.requiredFirstCardId
  );

  if (legalCombos.length === 0) {
    if (state.tableCombo !== null) {
      return { type: 'PASS_TURN', playerId: actor.id };
    }
    const fallbackCard =
      state.requiredFirstCardId !== null && actor.hand.includes(state.requiredFirstCardId)
        ? state.requiredFirstCardId
        : actor.hand[0];
    return { type: 'PLAY_CARDS', playerId: actor.id, cardIds: [fallbackCard] };
  }

  // 1. If an opponent declared Báo Sâm -> block immediately with ANY winning play (instant Đền Sâm win!)
  if (state.samDeclarerId !== null && actor.id !== state.samDeclarerId && state.tableCombo !== null) {
    const sortedStrongest = [...legalCombos].sort(
      (a, b) => b.compareRank - a.compareRank
    );
    return {
      type: 'PLAY_CARDS',
      playerId: actor.id,
      cardIds: sortedStrongest[0].cards,
    };
  }

  // 2. Instant finish: play any legal combo that empties hand (preferring non-Thối-2 if available!)
  const finishingCombos = legalCombos.filter((c) => c.length === actor.hand.length);
  if (finishingCombos.length > 0) {
    const cleanFinish = finishingCombos.find(
      (c) => c.type === 'straight' || c.compareRank !== SAMLOC_PIG_RANK
    );
    const chosen = cleanFinish ?? finishingCombos[0];
    return { type: 'PLAY_CARDS', playerId: actor.id, cardIds: chosen.cards };
  }

  const rankCounts = getRankCounts(actor.hand);
  const otherMinCards = Math.min(
    ...state.players.filter((p) => p.id !== actor.id).map((p) => p.hand.length)
  );
  const opponentAtOneCard = otherMinCards === 1;

  // 3. Leading freely (tableCombo === null)
  if (state.tableCombo === null) {
    // Pro Thối 2 avoidance: with 2 cards left (1 pig + 1 non-pig), lead the pig FIRST!
    if (actor.hand.length === 2 && state.requiredFirstCardId === null) {
      const pigCard = actor.hand.find((c) => getSamLocCardRank(c) === SAMLOC_PIG_RANK);
      const nonPigCard = actor.hand.find((c) => getSamLocCardRank(c) !== SAMLOC_PIG_RANK);
      if (pigCard !== undefined && nonPigCard !== undefined) {
        return { type: 'PLAY_CARDS', playerId: actor.id, cardIds: [pigCard] };
      }
    }

    let bestCombo = legalCombos[0];
    let bestScore = -Infinity;

    for (const combo of legalCombos) {
      let score = 0;
      const isPigCombo = combo.type !== 'straight' && combo.compareRank === SAMLOC_PIG_RANK;

      if (combo.type === 'straight') {
        score += 30 + combo.length * 6;
      } else if (combo.type === 'triple') {
        score += 26;
      } else if (combo.type === 'pair') {
        score += 18;
      } else if (combo.type === 'four_of_kind') {
        score += actor.hand.length <= 5 ? 24 : -50;
      } else {
        score += 6;
      }

      if (opponentAtOneCard && combo.type === 'single') {
        // Guard Báo 1 Lá with highest single!
        score += combo.compareRank * 3 - 10;
      } else {
        score -= combo.compareRank * 3.1;
      }

      if (isPigCombo && actor.hand.length > 3) {
        score -= 45;
      }

      score -= structureBreakPenalty(combo, rankCounts);

      if (score > bestScore) {
        bestScore = score;
        bestCombo = combo;
      }
    }

    return { type: 'PLAY_CARDS', playerId: actor.id, cardIds: bestCombo.cards };
  }

  // 4. Responding to tableCombo
  const tableCombo = state.tableCombo;

  // 4a. Jump on Tứ quý Chặt Heo!
  const chatHeo = legalCombos.find((c) => isSamLocChatHeoMove(c, tableCombo));
  if (chatHeo) {
    return { type: 'PLAY_CARDS', playerId: actor.id, cardIds: chatHeo.cards };
  }

  // 4b. If an opponent is at Báo 1 Lá and table is a single -> block with highest single!
  if (opponentAtOneCard && tableCombo.type === 'single') {
    const strongest = [...legalCombos].sort((a, b) => b.compareRank - a.compareRank)[0];
    return { type: 'PLAY_CARDS', playerId: actor.id, cardIds: strongest.cards };
  }

  // 4c. Cheapest clean beating combo
  let bestCombo = legalCombos[0];
  let bestCost = Infinity;

  for (const combo of legalCombos) {
    let cost = combo.compareRank * 4;
    const isPigCombo = combo.type !== 'straight' && combo.compareRank === SAMLOC_PIG_RANK;
    if (isPigCombo) cost += 26;
    if (combo.type === 'four_of_kind') cost += 50;
    cost += structureBreakPenalty(combo, rankCounts);

    if (cost < bestCost) {
      bestCost = cost;
      bestCombo = combo;
    }
  }

  // 4d. Smart conservation when not desperate
  const isDesperate = otherMinCards <= 3 || actor.hand.length <= 4;
  if (!isDesperate) {
    const usesPig = bestCombo.type !== 'straight' && bestCombo.compareRank === SAMLOC_PIG_RANK;
    if (usesPig && tableCombo.compareRank < 9) {
      return { type: 'PASS_TURN', playerId: actor.id };
    }
    if (structureBreakPenalty(bestCombo, rankCounts) >= 80 && tableCombo.compareRank < 10) {
      return { type: 'PASS_TURN', playerId: actor.id };
    }
  }

  return { type: 'PLAY_CARDS', playerId: actor.id, cardIds: bestCombo.cards };
}
