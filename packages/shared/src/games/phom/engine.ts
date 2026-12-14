import {
  DEFAULT_PHOM_SETTINGS,
  type PhomAction,
  type PhomActionResult,
  type PhomCard,
  type PhomMeld,
  type PhomPlayer,
  type PhomPlayerInput,
  type PhomRng,
  type PhomRoundRanking,
  type PhomSettings,
  type PhomState,
} from './types.js';
import {
  canDiscardCard,
  canEatCard,
  canSendCardToMeld,
  classifyMeld,
  createPhomDeck,
  findBestMelds,
  findSendableTargets,
  getCardLabel,
  getCardPoints,
  sortPhomCards,
  sumCardPoints,
} from './rules.js';

export const PHOM_TURNS_PER_ROUND = 4;

export const defaultPhomRng: PhomRng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function shuffleCards(cards: readonly PhomCard[], rng: PhomRng): PhomCard[] {
  const arr = cards.map((c) => ({ ...c }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(clamp(rng.nextFloat(), 0, 0.9999999) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cloneMeld(meld: PhomMeld): PhomMeld {
  return {
    ...meld,
    cards: meld.cards.map((c) => ({ ...c })),
  };
}

function cloneState(state: PhomState): PhomState {
  return {
    ...state,
    settings: { ...state.settings },
    deck: state.deck.map((c) => ({ ...c })),
    lastDiscard: state.lastDiscard
      ? { playerId: state.lastDiscard.playerId, card: { ...state.lastDiscard.card } }
      : null,
    roundRankings: state.roundRankings.map((r) => ({ ...r })),
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.map((c) => ({ ...c })),
      discards: p.discards.map((c) => ({ ...c })),
      eatenCardIds: [...p.eatenCardIds],
      melds: p.melds.map(cloneMeld),
    })),
  };
}

function dealNewRound(
  basePlayers: Array<{
    id: string;
    name: string;
    avatarId: string;
    color: string;
    isBot: boolean;
    score: number;
  }>,
  dealerIndex: number,
  round: number,
  settings: PhomSettings,
  rng: PhomRng
): PhomState {
  const deck = shuffleCards(createPhomDeck(), rng);
  const safeDealer = ((dealerIndex % basePlayers.length) + basePlayers.length) % basePlayers.length;

  const players: PhomPlayer[] = basePlayers.map((p, idx) => {
    const dealCount = idx === safeDealer ? 10 : 9;
    const hand = sortPhomCards(deck.splice(0, dealCount), 'rank');
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
      hand,
      discards: [],
      eatenCardIds: [],
      melds: [],
      turnsCompleted: 0,
      hasLaidMelds: false,
      laidOrder: null,
      isMom: false,
      deadwoodPoints: 0,
      roundDelta: 0,
      score: p.score,
    };
  });

  return {
    phase: 'discarding',
    settings: { ...settings },
    players,
    deck,
    dealerIndex: safeDealer,
    currentPlayerIndex: safeDealer,
    round,
    lastDiscard: null,
    lastEvent: `🃏 Ván #${round} bắt đầu! ${players[safeDealer].name} đi đầu (10 lá).`,
    nextLaidOrder: 1,
    winnerId: null,
    winType: null,
    winReason: null,
    roundRankings: [],
  };
}

export function createInitialPhomState(
  playerInputs: PhomPlayerInput[],
  partialSettings?: Partial<PhomSettings>,
  rng: PhomRng = defaultPhomRng
): PhomState {
  if (!Array.isArray(playerInputs) || playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Phỏm.');
  }

  const settings: PhomSettings = {
    maxRounds: Math.max(
      0,
      Math.round(partialSettings?.maxRounds ?? DEFAULT_PHOM_SETTINGS.maxRounds)
    ),
  };

  const basePlayers = playerInputs.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    score: 0,
  }));

  return dealNewRound(basePlayers, 0, 1, settings, rng);
}

function layOptimalMeldsForPlayer(state: PhomState, player: PhomPlayer): void {
  if (player.hasLaidMelds) return;
  const best = findBestMelds(player.hand, player.eatenCardIds);
  const laidMelds: PhomMeld[] = best.melds.map((m, idx) => ({
    id: `${player.id}_m${idx}_${m.cards.map((c) => c.id).join('-')}`,
    kind: m.kind,
    cards: m.cards.map((c) => ({ ...c })),
  }));
  player.melds = laidMelds;
  player.hand = best.deadwood.map((c) => ({ ...c }));
  player.hasLaidMelds = true;
  player.laidOrder = state.nextLaidOrder++;
  player.isMom = player.melds.length === 0;
}

function finishRoundWithU(state: PhomState, winner: PhomPlayer): void {
  if (!winner.hasLaidMelds) {
    layOptimalMeldsForPlayer(state, winner);
  }
  winner.isMom = false;
  winner.deadwoodPoints = 0;

  // Reveal other players' optimal melds/deadwood for summary transparency
  for (const p of state.players) {
    if (p.id === winner.id) continue;
    if (!p.hasLaidMelds) {
      layOptimalMeldsForPlayer(state, p);
    }
    p.deadwoodPoints = sumCardPoints(p.hand);
    p.isMom = p.melds.length === 0;
  }

  const uReward = 50 * (state.players.length - 1);
  const others = state.players
    .filter((p) => p.id !== winner.id)
    .sort((a, b) => {
      if (a.isMom !== b.isMom) return a.isMom ? 1 : -1;
      return a.deadwoodPoints - b.deadwoodPoints;
    });

  const ordered = [winner, ...others];
  const rankings: PhomRoundRanking[] = ordered.map((p, idx) => {
    const isU = p.id === winner.id;
    const delta = isU ? uReward : 0;
    p.roundDelta = delta;
    p.score += delta;
    return {
      playerId: p.id,
      rank: idx + 1,
      isMom: p.isMom,
      isU,
      deadwoodPoints: p.deadwoodPoints,
      roundDelta: delta,
      totalScore: p.score,
    };
  });

  state.phase = 'round_over';
  state.winnerId = winner.id;
  state.winType = 'u';
  state.winReason = `👑 ${winner.name} Ù TRÒN! (0 điểm rác)`;
  state.lastEvent = `👑 ${winner.name} Ù TRÒN!`;
  state.roundRankings = rankings;
}

function finishRoundByScoring(state: PhomState): void {
  for (const p of state.players) {
    if (!p.hasLaidMelds) {
      layOptimalMeldsForPlayer(state, p);
    }
    p.deadwoodPoints = sumCardPoints(p.hand);
    p.isMom = p.melds.length === 0;
  }

  // Ranking rules:
  // 1. Players with >= 1 Phỏm ALWAYS rank ahead of Móm (0 Phỏm)
  // 2. Lowest deadwood points wins
  // 3. Tie-break: player who laid down earlier wins
  const ranked = [...state.players].sort((a, b) => {
    if (a.isMom !== b.isMom) return a.isMom ? 1 : -1;
    if (a.deadwoodPoints !== b.deadwoodPoints) return a.deadwoodPoints - b.deadwoodPoints;
    const orderA = a.laidOrder ?? 99;
    const orderB = b.laidOrder ?? 99;
    return orderA - orderB;
  });

  const momCount = ranked.filter((p) => p.isMom).length;
  const rankBaseRewards = [40, 20, 10, 0];

  const rankings: PhomRoundRanking[] = ranked.map((p, idx) => {
    let delta = 0;
    if (!p.isMom) {
      delta = rankBaseRewards[idx] ?? 0;
      if (idx === 0) {
        delta += momCount * 15;
      }
    } else if (idx === 0 && momCount === ranked.length) {
      // Everyone Móm — lowest deadwood still wins small consolation bonus
      delta = 10;
    }

    p.roundDelta = delta;
    p.score += delta;

    return {
      playerId: p.id,
      rank: idx + 1,
      isMom: p.isMom,
      isU: false,
      deadwoodPoints: p.deadwoodPoints,
      roundDelta: delta,
      totalScore: p.score,
    };
  });

  const winner = ranked[0];
  state.phase = 'round_over';
  state.winnerId = winner.id;
  state.winType = 'points';
  state.winReason = winner.isMom
    ? `Cả bàn cùng Móm! ${winner.name} ít điểm rác nhất (${winner.deadwoodPoints} điểm).`
    : `🏆 ${winner.name} Nhất ván #${state.round} với ${winner.deadwoodPoints} điểm rác!`;
  state.lastEvent = state.winReason;
  state.roundRankings = rankings;
}

function checkZeroDeadwoodHandU(state: PhomState, player: PhomPlayer): boolean {
  if (player.hand.length === 0 && player.melds.length > 0) {
    finishRoundWithU(state, player);
    return true;
  }
  if (!player.hasLaidMelds && player.hand.length >= 9) {
    const best = findBestMelds(player.hand, player.eatenCardIds);
    if (best.valid && best.deadwood.length === 0 && best.melds.length > 0) {
      finishRoundWithU(state, player);
      return true;
    }
  }
  return false;
}

function sendAllPossibleCards(state: PhomState, player: PhomPlayer): number {
  if (!player.hasLaidMelds || player.melds.length === 0) return 0;

  let sentCount = 0;
  // Loop until no more cards can be sent (supports cascading extensions like 7♥ -> 8♥)
  while (player.hand.length > 0) {
    const targets = findSendableTargets(player.hand, state.players, player.id);
    if (targets.length === 0) break;

    // Prioritize sending the highest deadwood point card first
    targets.sort((a, b) => getCardPoints(b.card) - getCardPoints(a.card));
    const chosen = targets[0];
    const targetPlayer = state.players.find((p) => p.id === chosen.targetPlayerId);
    const targetMeld = targetPlayer?.melds.find((m) => m.id === chosen.meldId);
    if (!targetPlayer || !targetMeld || !canSendCardToMeld(chosen.card, targetMeld)) {
      break;
    }

    targetMeld.cards =
      targetMeld.kind === 'run'
        ? sortPhomCards([...targetMeld.cards, chosen.card], 'rank')
        : sortPhomCards([...targetMeld.cards, chosen.card], 'suit');
    player.hand = player.hand.filter((c) => c.id !== chosen.card.id);
    sentCount++;
  }

  return sentCount;
}

function fail(state: PhomState, error: string): PhomActionResult {
  return { state, ok: false, error };
}

export function applyPhomAction(
  state: PhomState,
  action: PhomAction,
  rng: PhomRng = defaultPhomRng
): PhomActionResult {
  const actor = state.players.find((p) => p.id === action.playerId);
  if (!actor) {
    return fail(state, 'Không tìm thấy người chơi trong bàn Phỏm.');
  }

  if (action.type === 'NEXT_ROUND') {
    if (state.phase !== 'round_over') {
      return fail(state, 'Ván hiện tại chưa kết thúc.');
    }
    const winnerIdx = state.winnerId
      ? state.players.findIndex((p) => p.id === state.winnerId)
      : -1;
    const nextDealer =
      winnerIdx >= 0 ? winnerIdx : (state.dealerIndex + 1) % state.players.length;
    const nextState = dealNewRound(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
        score: p.score,
      })),
      nextDealer,
      state.round + 1,
      state.settings,
      rng
    );
    return { state: nextState, ok: true };
  }

  if (action.type === 'REMATCH') {
    const nextState = dealNewRound(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
        score: 0,
      })),
      0,
      1,
      state.settings,
      rng
    );
    return { state: nextState, ok: true };
  }

  if (state.phase === 'round_over') {
    return fail(state, 'Ván bài đã kết thúc.');
  }

  const current = state.players[state.currentPlayerIndex];
  if (!current || current.id !== action.playerId) {
    return fail(state, 'Chưa đến lượt của bạn.');
  }

  switch (action.type) {
    case 'DRAW_CARD': {
      if (state.phase !== 'draw_or_eat') {
        return fail(state, 'Hiện không phải lúc bốc bài.');
      }

      const next = cloneState(state);
      const nextPlayer = next.players[next.currentPlayerIndex];

      if (next.deck.length === 0) {
        finishRoundByScoring(next);
        return { state: next, ok: true };
      }

      const drawn = next.deck.shift()!;
      nextPlayer.hand = sortPhomCards([...nextPlayer.hand, drawn], 'rank');
      next.lastEvent = `🃏 ${nextPlayer.name} bốc 1 lá từ Nọc.`;

      if (checkZeroDeadwoodHandU(next, nextPlayer)) {
        return { state: next, ok: true };
      }

      next.phase = nextPlayer.turnsCompleted >= PHOM_TURNS_PER_ROUND - 1 ? 'melding' : 'discarding';
      return { state: next, ok: true };
    }

    case 'EAT_CARD': {
      if (state.phase !== 'draw_or_eat') {
        return fail(state, 'Hiện không phải lúc ăn bài.');
      }
      if (!state.lastDiscard) {
        return fail(state, 'Chưa có lá bài rác nào để ăn.');
      }
      if (!canEatCard(current.hand, state.lastDiscard.card, current.eatenCardIds)) {
        return fail(state, 'Lá rác này không tạo thành Phỏm hợp lệ với bài trên tay bạn.');
      }

      const next = cloneState(state);
      const nextPlayer = next.players[next.currentPlayerIndex];
      const eatenCard = next.lastDiscard!.card;
      const prevOwner = next.players.find((p) => p.id === next.lastDiscard!.playerId);

      // Remove eaten card from previous player's discard pile (their turnsCompleted remains intact)
      if (prevOwner) {
        const cardIdx = prevOwner.discards.findIndex((c) => c.id === eatenCard.id);
        if (cardIdx >= 0) {
          prevOwner.discards.splice(cardIdx, 1);
        }
      }

      nextPlayer.hand = sortPhomCards([...nextPlayer.hand, eatenCard], 'rank');
      nextPlayer.eatenCardIds = [...nextPlayer.eatenCardIds, eatenCard.id];
      next.lastDiscard = null;
      next.lastEvent = `🔥 ${nextPlayer.name} ĂN BÀI (${getCardLabel(eatenCard)})!`;

      if (checkZeroDeadwoodHandU(next, nextPlayer)) {
        return { state: next, ok: true };
      }

      next.phase = nextPlayer.turnsCompleted >= PHOM_TURNS_PER_ROUND - 1 ? 'melding' : 'discarding';
      return { state: next, ok: true };
    }

    case 'LAY_MELDS': {
      if (state.phase !== 'melding') {
        return fail(state, 'Chỉ có thể hạ Phỏm vào lượt thứ 4.');
      }
      if (current.hasLaidMelds) {
        return fail(state, 'Bạn đã hạ Phỏm trong lượt này rồi.');
      }

      const next = cloneState(state);
      const nextPlayer = next.players[next.currentPlayerIndex];

      if (Array.isArray(action.melds)) {
        const handById = new Map(nextPlayer.hand.map((c) => [c.id, c]));
        const usedIds = new Set<string>();
        const builtMelds: PhomMeld[] = [];

        for (let i = 0; i < action.melds.length; i++) {
          const idGroup = action.melds[i];
          const cards: PhomCard[] = [];
          for (const cid of idGroup) {
            const found = handById.get(cid);
            if (!found || usedIds.has(cid)) {
              return fail(state, 'Danh sách lá bài hạ Phỏm không hợp lệ hoặc bị trùng.');
            }
            usedIds.add(cid);
            cards.push(found);
          }
          const kind = classifyMeld(cards);
          if (!kind) {
            return fail(state, 'Có nhóm bài không phải là Phỏm hợp lệ.');
          }
          builtMelds.push({
            id: `${nextPlayer.id}_m${i}_${cards.map((c) => c.id).join('-')}`,
            kind,
            cards: kind === 'run' ? sortPhomCards(cards, 'rank') : sortPhomCards(cards, 'suit'),
          });
        }

        // Verify all eaten cards in hand are covered by the laid melds
        for (const eatenId of nextPlayer.eatenCardIds) {
          if (handById.has(eatenId) && !usedIds.has(eatenId)) {
            return fail(state, 'Mọi lá bài đã ăn bắt buộc phải nằm trong Phỏm khi hạ!');
          }
        }

        nextPlayer.melds = builtMelds;
        nextPlayer.hand = sortPhomCards(
          nextPlayer.hand.filter((c) => !usedIds.has(c.id)),
          'rank'
        );
        nextPlayer.hasLaidMelds = true;
        nextPlayer.laidOrder = next.nextLaidOrder++;
        nextPlayer.isMom = nextPlayer.melds.length === 0;
      } else {
        layOptimalMeldsForPlayer(next, nextPlayer);
      }

      next.lastEvent =
        nextPlayer.melds.length > 0
          ? `✨ ${nextPlayer.name} hạ ${nextPlayer.melds.length} Phỏm!`
          : `😅 ${nextPlayer.name} không có Phỏm (Móm)!`;

      if (nextPlayer.hand.length === 0 && nextPlayer.melds.length > 0) {
        finishRoundWithU(next, nextPlayer);
        return { state: next, ok: true };
      }

      const sendTargets =
        nextPlayer.melds.length > 0
          ? findSendableTargets(nextPlayer.hand, next.players, nextPlayer.id)
          : [];
      next.phase = sendTargets.length > 0 ? 'melding' : 'discarding';
      return { state: next, ok: true };
    }

    case 'SEND_CARD': {
      if (state.phase !== 'melding' && state.phase !== 'discarding') {
        return fail(state, 'Hiện không thể gửi bài.');
      }
      if (!current.hasLaidMelds) {
        return fail(state, 'Bạn cần hạ Phỏm trước khi gửi bài.');
      }
      if (current.melds.length === 0) {
        return fail(state, 'Người bị Móm không thể gửi bài vào Phỏm của người khác.');
      }

      const card = current.hand.find((c) => c.id === action.cardId);
      if (!card) {
        return fail(state, 'Không tìm thấy lá bài này trên tay bạn.');
      }
      if (action.targetPlayerId === current.id) {
        return fail(state, 'Hãy chọn Phỏm đã hạ của người chơi khác để gửi bài.');
      }

      const next = cloneState(state);
      const nextPlayer = next.players[next.currentPlayerIndex];
      const targetPlayer = next.players.find((p) => p.id === action.targetPlayerId);
      const targetMeld = targetPlayer?.melds.find((m) => m.id === action.meldId);
      if (!targetPlayer || !targetMeld) {
        return fail(state, 'Không tìm thấy Phỏm mục tiêu.');
      }
      if (!canSendCardToMeld(card, targetMeld)) {
        return fail(state, `Lá ${getCardLabel(card)} không thể gửi vào Phỏm này.`);
      }

      targetMeld.cards =
        targetMeld.kind === 'run'
          ? sortPhomCards([...targetMeld.cards, card], 'rank')
          : sortPhomCards([...targetMeld.cards, card], 'suit');
      nextPlayer.hand = nextPlayer.hand.filter((c) => c.id !== card.id);
      next.lastEvent = `📤 ${nextPlayer.name} gửi ${getCardLabel(card)} vào Phỏm của ${targetPlayer.name}!`;

      if (nextPlayer.hand.length === 0) {
        finishRoundWithU(next, nextPlayer);
        return { state: next, ok: true };
      }

      const remainingTargets = findSendableTargets(nextPlayer.hand, next.players, nextPlayer.id);
      if (remainingTargets.length === 0) {
        next.phase = 'discarding';
      }
      return { state: next, ok: true };
    }

    case 'AUTO_LAY_MELDS': {
      if (state.phase !== 'melding') {
        return fail(state, 'Hiện không ở bước hạ Phỏm.');
      }

      const next = cloneState(state);
      const nextPlayer = next.players[next.currentPlayerIndex];

      if (!nextPlayer.hasLaidMelds) {
        layOptimalMeldsForPlayer(next, nextPlayer);
      }

      if (nextPlayer.hand.length === 0 && nextPlayer.melds.length > 0) {
        finishRoundWithU(next, nextPlayer);
        return { state: next, ok: true };
      }

      const sentCount = sendAllPossibleCards(next, nextPlayer);

      if (nextPlayer.hand.length === 0 && nextPlayer.melds.length > 0) {
        finishRoundWithU(next, nextPlayer);
        return { state: next, ok: true };
      }

      if (nextPlayer.melds.length > 0) {
        next.lastEvent =
          sentCount > 0
            ? `✨ ${nextPlayer.name} hạ ${nextPlayer.melds.length} Phỏm & gửi ${sentCount} lá!`
            : `✨ ${nextPlayer.name} hạ ${nextPlayer.melds.length} Phỏm!`;
      } else {
        next.lastEvent = `😅 ${nextPlayer.name} không có Phỏm (Móm)!`;
      }

      next.phase = 'discarding';
      return { state: next, ok: true };
    }

    case 'DISCARD_CARD': {
      if (state.phase !== 'discarding' && state.phase !== 'melding') {
        return fail(state, 'Hiện không phải lúc đánh bài.');
      }

      const next = cloneState(state);
      const nextPlayer = next.players[next.currentPlayerIndex];

      // On turn 4, auto-lay optimal melds if player directly discards so they never accidentally Móm
      if (next.phase === 'melding' && !nextPlayer.hasLaidMelds) {
        layOptimalMeldsForPlayer(next, nextPlayer);
        if (nextPlayer.hand.length === 0 && nextPlayer.melds.length > 0) {
          finishRoundWithU(next, nextPlayer);
          return { state: next, ok: true };
        }
      }

      const activeEatenIds = nextPlayer.hasLaidMelds ? [] : nextPlayer.eatenCardIds;
      const card = nextPlayer.hand.find((c) => c.id === action.cardId);
      if (!card) {
        return fail(state, 'Lá bài đã chọn không còn trên tay (có thể vừa được hạ thành Phỏm).');
      }
      if (!canDiscardCard(nextPlayer.hand, card.id, activeEatenIds)) {
        return fail(
          state,
          'Không thể đánh lá bài đã ăn hoặc lá đang giữ Phỏm cho lá đã ăn!'
        );
      }

      nextPlayer.hand = nextPlayer.hand.filter((c) => c.id !== card.id);
      nextPlayer.discards.push(card);
      nextPlayer.turnsCompleted += 1;
      next.lastDiscard = { playerId: nextPlayer.id, card };
      next.lastEvent = `${nextPlayer.name} đánh ${getCardLabel(card)}.`;

      // Instant Ù check after discarding (0 deadwood remaining!)
      if (checkZeroDeadwoodHandU(next, nextPlayer)) {
        return { state: next, ok: true };
      }

      // Check if all players completed 4 turns
      if (next.players.every((p) => p.turnsCompleted >= PHOM_TURNS_PER_ROUND)) {
        finishRoundByScoring(next);
        return { state: next, ok: true };
      }

      // Advance to next player
      const nextIdx = (next.currentPlayerIndex + 1) % next.players.length;
      next.currentPlayerIndex = nextIdx;
      const upcomingPlayer = next.players[nextIdx];

      // Safety check: if deck is empty and upcoming player cannot eat, score round cleanly
      const upcomingCanEat =
        next.lastDiscard !== null &&
        canEatCard(upcomingPlayer.hand, next.lastDiscard.card, upcomingPlayer.eatenCardIds);

      if (next.deck.length === 0 && !upcomingCanEat) {
        finishRoundByScoring(next);
        return { state: next, ok: true };
      }

      next.phase = 'draw_or_eat';
      return { state: next, ok: true };
    }

    default:
      return fail(state, 'Hành động Phỏm không được hỗ trợ.');
  }
}
