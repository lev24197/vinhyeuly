import {
  TIENLENMB_PIG_RANK,
  findTienLenMBBeatingCombos,
  getTienLenMBCardRank,
  isTienLenMBChatHeo,
} from './rules.js';
import type { TienLenMBAction, TienLenMBState } from './types.js';

export function getNextTienLenMBBotAction(
  state: TienLenMBState
): TienLenMBAction | null {
  if (state.phase !== 'playing') return null;

  const actor = state.players[state.currentPlayerIndex];
  if (!actor || !actor.isBot || actor.finished || actor.hand.length === 0) {
    return null;
  }

  const legal = findTienLenMBBeatingCombos(
    actor.hand,
    state.tableCombo,
    state.requiredFirstCardId
  );

  if (legal.length === 0) {
    if (state.tableCombo !== null) {
      return { type: 'pass_turn', playerId: actor.id };
    }
    const fallback =
      state.requiredFirstCardId !== null && actor.hand.includes(state.requiredFirstCardId)
        ? state.requiredFirstCardId
        : actor.hand[0];
    return { type: 'play_cards', playerId: actor.id, cardIds: [fallback] };
  }

  // 1. Instant finish (prefer non-2 finish to avoid Thối 2!)
  const finishers = legal.filter((c) => c.length === actor.hand.length);
  if (finishers.length > 0) {
    const clean = finishers.find(
      (c) => !c.cards.every((id) => getTienLenMBCardRank(id) === TIENLENMB_PIG_RANK)
    );
    const chosen = clean ?? finishers[0];
    return { type: 'play_cards', playerId: actor.id, cardIds: chosen.cards };
  }

  // 2. Leading freely
  if (state.tableCombo === null) {
    // Avoid Thối 2 when holding 2 cards (1 pig + 1 normal): lead the pig first!
    if (actor.hand.length === 2 && state.requiredFirstCardId === null) {
      const pig = actor.hand.find((id) => getTienLenMBCardRank(id) === TIENLENMB_PIG_RANK);
      const nonPig = actor.hand.find((id) => getTienLenMBCardRank(id) !== TIENLENMB_PIG_RANK);
      if (pig !== undefined && nonPig !== undefined) {
        return { type: 'play_cards', playerId: actor.id, cardIds: [pig] };
      }
    }

    let best = legal[0];
    let bestScore = -Infinity;
    for (const c of legal) {
      let score = 0;
      if (c.type === 'straight') score += 30 + c.length * 6;
      else if (c.type === 'triple') score += 26;
      else if (c.type === 'pair') score += 18;
      else if (c.type === 'four_of_kind' || c.type === 'double_seq') {
        score += actor.hand.length <= 6 ? 20 : -45;
      } else score += 6;

      score -= c.maxRank * 3;
      if (c.maxRank === TIENLENMB_PIG_RANK && actor.hand.length > 2) score -= 45;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return { type: 'play_cards', playerId: actor.id, cardIds: best.cards };
  }

  // 3. Responding: jump on Chặt Heo!
  const chatHeo = legal.find((c) => isTienLenMBChatHeo(c, state.tableCombo));
  if (chatHeo) {
    return { type: 'play_cards', playerId: actor.id, cardIds: chatHeo.cards };
  }

  // Pick cheapest beating combo
  const sorted = [...legal].sort((a, b) => a.maxCardId - b.maxCardId);
  const cheapest = sorted[0];
  const otherMin = Math.min(
    ...state.players
      .filter((p) => p.id !== actor.id && !p.finished)
      .map((p) => p.hand.length)
  );
  if (
    cheapest.maxRank === TIENLENMB_PIG_RANK &&
    state.tableCombo.maxRank < 8 &&
    otherMin >= 5 &&
    actor.hand.length >= 6
  ) {
    return { type: 'pass_turn', playerId: actor.id };
  }

  return { type: 'play_cards', playerId: actor.id, cardIds: cheapest.cards };
}
