import {
  TIENLEN_PIG_RANK,
  findTienLenBeatingCombos,
  getCardRank,
  isTienLenChatHeoMove,
} from './rules.js';
import type { TienLenAction, TienLenCombo, TienLenState } from './types.js';

function getRankCounts(hand: readonly number[]): number[] {
  const counts = new Array<number>(13).fill(0);
  for (const cid of hand) {
    counts[getCardRank(cid)]++;
  }
  return counts;
}

/**
 * Computes a penalty for breaking strong structural sets (quads, triples, pairs)
 * when playing a combo that only partially uses a rank group.
 */
function structureBreakPenalty(combo: TienLenCombo, rankCounts: number[]): number {
  let penalty = 0;
  const usedCounts = new Array<number>(13).fill(0);
  for (const cid of combo.cards) {
    usedCounts[getCardRank(cid)]++;
  }

  for (let r = 0; r <= TIENLEN_PIG_RANK; r++) {
    const used = usedCounts[r];
    if (used === 0) continue;
    const total = rankCounts[r];
    if (total === 4 && used < 4) {
      // Never casually break a Tứ quý!
      penalty += 80;
    } else if (total === 3 && used < 3) {
      penalty += 16;
    } else if (total === 2 && used === 1) {
      penalty += 8;
    }
  }

  return penalty;
}

/**
 * Deterministic, fast, stall-free Tiến Lên Miền Nam Bot AI.
 * - Always plays immediately if a single combo empties its hand.
 * - On an empty table, prefers low multi-card combos (straights/triples/pairs) before singles,
 *   avoiding wasting 2s or breaking Tứ quý, with endgame protection when an opponent has 1 card.
 * - When responding, always jumps on Chặt Heo opportunities, picks the cheapest valid beating
 *   combo without wasting 2s on low cards early in the round, and cleanly passes when needed.
 */
export function getNextTienLenBotAction(state: TienLenState): TienLenAction | null {
  if (state.phase !== 'playing') return null;

  const actor = state.players[state.currentPlayerIndex];
  if (!actor || !actor.isBot || actor.finished || actor.hand.length === 0) {
    return null;
  }

  const legalCombos = findTienLenBeatingCombos(
    actor.hand,
    state.tableCombo,
    state.requiredFirstCardId
  );

  // If responding to a table combo and nothing beats it -> PASS
  if (legalCombos.length === 0) {
    if (state.tableCombo !== null) {
      return { type: 'PASS_TURN', playerId: actor.id };
    }
    // Safety fallback on empty table (should never be reached since any single is legal)
    const fallbackCard =
      state.requiredFirstCardId !== null && actor.hand.includes(state.requiredFirstCardId)
        ? state.requiredFirstCardId
        : actor.hand[0];
    return { type: 'PLAY_CARDS', playerId: actor.id, cardIds: [fallbackCard] };
  }

  // 1. Instant finish: if any legal combo empties the entire hand, play it!
  const winningCombo = legalCombos.find((c) => c.length === actor.hand.length);
  if (winningCombo) {
    return {
      type: 'PLAY_CARDS',
      playerId: actor.id,
      cardIds: winningCombo.cards,
    };
  }

  const rankCounts = getRankCounts(actor.hand);
  const otherUnfinished = state.players.filter(
    (p) => p.id !== actor.id && !p.finished
  );
  const minOpponentCards =
    otherUnfinished.length > 0
      ? Math.min(...otherUnfinished.map((p) => p.hand.length))
      : 13;

  // 2. Leading freely (tableCombo === null)
  if (state.tableCombo === null) {
    // Endgame guard: if an opponent has only 1 card left, avoid giving away a cheap single!
    const opponentAtOneCard = minOpponentCards === 1;

    let bestCombo = legalCombos[0];
    let bestScore = -Infinity;

    for (const combo of legalCombos) {
      let score = 0;
      const usesPig = combo.maxRank === TIENLEN_PIG_RANK;

      // Prefer shedding multi-card combos (straights, pairs, triples)
      if (combo.type === 'straight') {
        score += 28 + combo.length * 6;
      } else if (combo.type === 'triple') {
        score += 26;
      } else if (combo.type === 'pair') {
        score += 18;
      } else if (combo.type === 'double_seq') {
        // Save đôi thông for chặt heo unless hand is small
        score += actor.hand.length <= 8 ? 24 : -40;
      } else if (combo.type === 'four_of_kind') {
        // Save tứ quý for chặt heo unless hand is small
        score += actor.hand.length <= 6 ? 20 : -55;
      } else {
        // single
        score += 6;
      }

      // Strongly prefer leading lower-ranked cards unless guarding a 1-card opponent with singles
      if (opponentAtOneCard && combo.type === 'single') {
        // Lead high single to block opponent's last card (classic "chặn đít")
        score += combo.maxRank * 2.5 - 12;
      } else {
        score -= combo.maxRank * 3.2;
      }

      // Avoid leading 2s when holding plenty of cards
      if (usesPig && actor.hand.length > 2) {
        score -= 48;
      }

      // Avoid breaking strong combos
      score -= structureBreakPenalty(combo, rankCounts);

      // Subtle tie-breaker: smaller maxCardId first (or larger if blocking 1-card single)
      score -= combo.maxCardId * 0.02;

      if (score > bestScore) {
        bestScore = score;
        bestCombo = combo;
      }
    }

    return {
      type: 'PLAY_CARDS',
      playerId: actor.id,
      cardIds: bestCombo.cards,
    };
  }

  // 3. Responding to an active tableCombo
  const tableCombo = state.tableCombo;

  // 3a. Always take a Chặt Heo opportunity with the smallest special cutter!
  const chatHeoMoves = legalCombos.filter((c) => isTienLenChatHeoMove(c, tableCombo));
  if (chatHeoMoves.length > 0) {
    chatHeoMoves.sort((a, b) => a.length - b.length || a.maxCardId - b.maxCardId);
    return {
      type: 'PLAY_CARDS',
      playerId: actor.id,
      cardIds: chatHeoMoves[0].cards,
    };
  }

  // 3b. Evaluate cheapest clean beating combo
  let bestCombo = legalCombos[0];
  let bestCost = Infinity;

  for (const combo of legalCombos) {
    let cost = combo.maxCardId;
    const usesPig = combo.maxRank === TIENLEN_PIG_RANK;

    // Penalize spending a 2 or breaking sets
    if (usesPig) cost += 26;
    if (combo.type === 'four_of_kind') cost += 50;
    if (combo.type === 'double_seq') cost += 40;
    cost += structureBreakPenalty(combo, rankCounts);

    if (cost < bestCost) {
      bestCost = cost;
      bestCombo = combo;
    }
  }

  // 3c. Smart conservation: don't waste a 2 (or break a Tứ quý) on a tiny card early in the round
  const isDesperate = minOpponentCards <= 4 || actor.hand.length <= 5;
  if (!isDesperate) {
    const usesPig = bestCombo.maxRank === TIENLEN_PIG_RANK;
    const tableIsLow = tableCombo.maxRank < 9; // below Q (3..J)
    if (usesPig && tableIsLow) {
      return { type: 'PASS_TURN', playerId: actor.id };
    }
    if (structureBreakPenalty(bestCombo, rankCounts) >= 80 && tableCombo.maxRank < 10) {
      return { type: 'PASS_TURN', playerId: actor.id };
    }
  }

  return {
    type: 'PLAY_CARDS',
    playerId: actor.id,
    cardIds: bestCombo.cards,
  };
}
