import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import { compareBaiCaoHands, createBaiCaoDeck, evaluateBaiCaoHand } from './rules.js';
import {
  DEFAULT_BAICAO_SETTINGS,
  type BaiCaoAction,
  type BaiCaoActionResult,
  type BaiCaoMode,
  type BaiCaoPlayer,
  type BaiCaoSettings,
  type BaiCaoSettlementEntry,
  type BaiCaoState,
} from './types.js';

let baiCaoLogCounter = 1;

function addBaiCaoLog(
  state: BaiCaoState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `bc_log_${rng.now()}_${baiCaoLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffleCards<T>(items: T[], rng: RngProvider): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cloneBaiCaoState(state: BaiCaoState): BaiCaoState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.map((c) => ({ ...c })),
      revealedIndices: [...p.revealedIndices],
      handEval: {
        ...p.handEval,
        tieBreakValues: [...p.handEval.tieBreakValues],
      },
    })),
    settlements: state.settlements.map((s) => ({ ...s })),
    winnerIds: [...state.winnerIds],
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

function normalizeBaiCaoSettings(partial?: Partial<BaiCaoSettings>): BaiCaoSettings {
  const mode: BaiCaoMode = partial?.mode === 'cai' ? 'cai' : 'rua';
  const startingChips =
    typeof partial?.startingChips === 'number' && partial.startingChips >= 100
      ? Math.floor(partial.startingChips)
      : DEFAULT_BAICAO_SETTINGS.startingChips;
  const ante =
    typeof partial?.ante === 'number' && partial.ante >= 10
      ? Math.floor(partial.ante)
      : DEFAULT_BAICAO_SETTINGS.ante;
  return { mode, startingChips, ante };
}

export function getBaiCaoPlayer(
  state: BaiCaoState,
  playerId: string
): BaiCaoPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getBaiCaoDealer(state: BaiCaoState): BaiCaoPlayer {
  return state.players[state.dealerIndex] ?? state.players[0];
}

function dealFreshBaiCaoHand(
  basePlayers: Array<{
    id: string;
    name: string;
    avatarId: string;
    color: string;
    isBot: boolean;
    chips: number;
  }>,
  settings: BaiCaoSettings,
  dealerIndex: number,
  handNumber: number,
  scores: Record<string, number>,
  rng: RngProvider
): BaiCaoState {
  const deck = shuffleCards(createBaiCaoDeck(), rng);
  const safeDealerIndex =
    ((dealerIndex % basePlayers.length) + basePlayers.length) % basePlayers.length;

  let pot = 0;
  const rebuyNotes: string[] = [];

  const players: BaiCaoPlayer[] = basePlayers.map((p, idx) => {
    let chips = p.chips;
    if (chips < 20) {
      chips = settings.startingChips;
      rebuyNotes.push(p.name);
    }

    const hand = deck.splice(0, 3);
    const handEval = evaluateBaiCaoHand(hand);

    if (settings.mode === 'rua') {
      const actualAnte = Math.min(chips, settings.ante);
      chips -= actualAnte;
      pot += actualAnte;
      return {
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
        chips,
        bet: actualAnte,
        hasPlacedBet: true,
        hand,
        revealedIndices: [],
        revealedCount: 0,
        handEval,
      };
    }

    // Cào Cái mode: dealer is Nhà Cái (bet = 0, ready); others place bets in 'betting' phase
    const isDealer = idx === safeDealerIndex;
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
      chips,
      bet: 0,
      hasPlacedBet: isDealer,
      hand,
      revealedIndices: [],
      revealedCount: 0,
      handEval,
    };
  });

  const state: BaiCaoState = {
    phase: settings.mode === 'rua' ? 'peeling' : 'betting',
    settings,
    players,
    dealerIndex: safeDealerIndex,
    handNumber,
    pot,
    settlements: [],
    winnerId: null,
    winnerIds: [],
    winReason: null,
    lastBanner: null,
    scores: { ...scores },
    logs: [],
  };

  if (rebuyNotes.length > 0) {
    addBaiCaoLog(
      state,
      '💰',
      `Tự động nạp lại ${settings.startingChips} Xu cho ${rebuyNotes.join(', ')}!`,
      rng
    );
  }

  const dealer = players[safeDealerIndex];
  if (settings.mode === 'rua') {
    addBaiCaoLog(
      state,
      '🎴',
      `Ván #${handNumber} (Cào Rùa — Gà ${pot} Xu): Bắt đầu nặn 3 lá bài!`,
      rng
    );
  } else {
    addBaiCaoLog(
      state,
      '👑',
      `Ván #${handNumber} (Cào Cái — ${dealer.name} làm Nhà Cái): Mời Nhà Con đặt cược!`,
      rng,
      dealer.id
    );
  }

  return state;
}

function resolveBaiCaoShowdown(state: BaiCaoState, rng: RngProvider): void {
  // Always ensure handEval reflects exact current cards
  for (const p of state.players) {
    p.handEval = evaluateBaiCaoHand(p.hand);
    p.revealedIndices = [0, 1, 2];
    p.revealedCount = 3;
  }

  state.phase = 'showdown';

  if (state.settings.mode === 'rua') {
    // Cào Rùa: highest hand(s) sweep the center pot!
    let bestEval = state.players[0].handEval;
    let winners: BaiCaoPlayer[] = [state.players[0]];

    for (let i = 1; i < state.players.length; i++) {
      const candidate = state.players[i];
      const cmp = compareBaiCaoHands(candidate.handEval, bestEval);
      if (cmp > 0) {
        bestEval = candidate.handEval;
        winners = [candidate];
      } else if (cmp === 0) {
        winners.push(candidate);
      }
    }

    const winnerIdSet = new Set(winners.map((w) => w.id));
    const baseShare = Math.floor(state.pot / winners.length);
    let remainder = state.pot - baseShare * winners.length;

    const payouts: Record<string, number> = {};
    for (const w of winners) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      const winAmt = baseShare + extra;
      w.chips += winAmt;
      payouts[w.id] = winAmt;
      state.scores[w.id] = (state.scores[w.id] ?? 0) + 1;
    }

    const settlements: BaiCaoSettlementEntry[] = state.players.map((p) => {
      const won = winnerIdSet.has(p.id);
      const grossWin = payouts[p.id] ?? 0;
      const netDelta = grossWin - p.bet;
      const outcomeText = won
        ? winners.length > 1
          ? `Chia Gà +${grossWin} Xu`
          : `Hốt Gà +${grossWin} Xu`
        : `-${p.bet} Xu`;
      return {
        playerId: p.id,
        playerName: p.name,
        delta: netDelta,
        handLabel: p.handEval.label,
        outcomeText,
        isWinner: won,
      };
    });

    state.settlements = settlements;
    state.winnerIds = winners.map((w) => w.id);
    state.winnerId = winners[0]?.id ?? null;

    if (winners.length === 1) {
      const w = winners[0];
      state.winReason = `${w.name} hốt trọn Gà ${state.pot} Xu với ${w.handEval.label}!`;
      state.lastBanner =
        w.handEval.tier === 'sap'
          ? `🔥 SÁP! ${w.name} HỐT ${state.pot} XU!`
          : w.handEval.tier === 'ba_tay'
          ? `👑 BA TÂY! ${w.name} HỐT ${state.pot} XU!`
          : `🎉 ${w.name} THẮNG ${state.pot} XU (${w.handEval.label})!`;
    } else {
      const names = winners.map((w) => w.name).join(' & ');
      state.winReason = `${names} hòa điểm và chia đôi Gà ${state.pot} Xu!`;
      state.lastBanner = `🤝 CHIA GÀ ${state.pot} XU!`;
    }

    addBaiCaoLog(state, '🏆', state.winReason, rng, state.winnerId ?? undefined);
    return;
  }

  // Cào Cái: Nhà Cái settles 1v1 against each Nhà Con with x2 Ba Tây / x3 Sáp multipliers!
  const dealer = getBaiCaoDealer(state);
  const deltas: Record<string, number> = {};
  const outcomeTexts: Record<string, string> = {};
  for (const p of state.players) {
    deltas[p.id] = 0;
    outcomeTexts[p.id] = 'Hòa';
  }

  for (const player of state.players) {
    if (player.id === dealer.id) continue;
    const cmp = compareBaiCaoHands(player.handEval, dealer.handEval);

    if (cmp > 0) {
      // Nhà Con beats Nhà Cái
      const mult = player.handEval.multiplier;
      const desired = player.bet * mult;
      const actual = Math.min(dealer.chips, desired);
      dealer.chips -= actual;
      player.chips += actual;
      deltas[player.id] += actual;
      deltas[dealer.id] -= actual;
      const multNote = mult === 3 ? 'Sáp x3 ' : mult === 2 ? 'Ba Tây x2 ' : '';
      outcomeTexts[player.id] = `${multNote}+${actual} Xu`;
    } else if (cmp < 0) {
      // Nhà Cái beats Nhà Con
      const mult = dealer.handEval.multiplier;
      const desired = player.bet * mult;
      const actual = Math.min(player.chips, desired);
      player.chips -= actual;
      dealer.chips += actual;
      deltas[player.id] -= actual;
      deltas[dealer.id] += actual;
      const multNote = mult === 3 ? 'Dính Sáp x3 ' : mult === 2 ? 'Dính Ba Tây x2 ' : '';
      outcomeTexts[player.id] = `${multNote}-${actual} Xu`;
    } else {
      outcomeTexts[player.id] = 'Hòa (0 Xu)';
    }
  }

  const dealerDelta = deltas[dealer.id] ?? 0;
  outcomeTexts[dealer.id] =
    dealerDelta > 0
      ? `Nhà Cái +${dealerDelta} Xu`
      : dealerDelta < 0
      ? `Nhà Cái ${dealerDelta} Xu`
      : 'Nhà Cái Hòa';

  // Identify top gainer(s) for scoreboard & celebration
  let maxDelta = -Infinity;
  for (const p of state.players) {
    if ((deltas[p.id] ?? 0) > maxDelta) {
      maxDelta = deltas[p.id] ?? 0;
    }
  }

  const winners =
    maxDelta > 0
      ? state.players.filter((p) => (deltas[p.id] ?? 0) === maxDelta)
      : [dealer];

  for (const w of winners) {
    if (maxDelta > 0) {
      state.scores[w.id] = (state.scores[w.id] ?? 0) + 1;
    }
  }

  const winnerIdSet = new Set(winners.map((w) => w.id));
  state.settlements = state.players.map((p) => ({
    playerId: p.id,
    playerName: p.name,
    delta: deltas[p.id] ?? 0,
    handLabel: p.handEval.label,
    outcomeText: outcomeTexts[p.id] ?? 'Hòa',
    isWinner: winnerIdSet.has(p.id) && (deltas[p.id] ?? 0) > 0,
  }));

  state.winnerIds = maxDelta > 0 ? winners.map((w) => w.id) : [];
  state.winnerId = maxDelta > 0 ? winners[0].id : dealer.id;

  if (maxDelta > 0) {
    const top = winners[0];
    state.winReason = `${top.name} thắng lớn +${maxDelta} Xu (${top.handEval.label})!`;
    state.lastBanner =
      top.handEval.tier === 'sap'
        ? `🔥 SÁP x3! ${top.name} +${maxDelta} XU!`
        : top.handEval.tier === 'ba_tay'
        ? `👑 BA TÂY x2! ${top.name} +${maxDelta} XU!`
        : `🎉 ${top.name} THẮNG +${maxDelta} XU!`;
  } else {
    state.winReason = `Ván Cào Cái hòa tiền — không ai mất Xu!`;
    state.lastBanner = `🤝 VÁN HÒA TIỀN!`;
  }

  addBaiCaoLog(state, '🏆', state.winReason, rng, state.winnerId ?? undefined);
}

export function createInitialBaiCaoState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<BaiCaoSettings>,
  rng: RngProvider = defaultRng
): BaiCaoState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Bài Cào / Ba Cây.');
  }

  const settings = normalizeBaiCaoSettings(partialSettings);
  const trimmed = playerInputs.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    chips: settings.startingChips,
  }));

  const scores: Record<string, number> = {};
  for (const p of trimmed) {
    scores[p.id] = 0;
  }

  return dealFreshBaiCaoHand(trimmed, settings, 0, 1, scores, rng);
}

export function applyBaiCaoAction(
  prevState: BaiCaoState,
  action: BaiCaoAction,
  rng: RngProvider = defaultRng
): BaiCaoActionResult {
  const actor = getBaiCaoPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  if (action.type === 'NEXT_HAND' || action.type === 'REMATCH') {
    if (action.type === 'NEXT_HAND' && prevState.phase !== 'showdown') {
      return { state: prevState, ok: false, error: 'Chưa kết thúc ván hiện tại để chia ván mới!' };
    }

    const resetAll = action.type === 'REMATCH';
    const basePlayers = prevState.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
      chips: resetAll ? prevState.settings.startingChips : p.chips,
    }));

    const nextScores: Record<string, number> = {};
    for (const p of basePlayers) {
      nextScores[p.id] = resetAll ? 0 : prevState.scores[p.id] ?? 0;
    }

    const nextDealer = resetAll ? 0 : (prevState.dealerIndex + 1) % basePlayers.length;
    const nextHandNo = resetAll ? 1 : prevState.handNumber + 1;

    const next = dealFreshBaiCaoHand(
      basePlayers,
      { ...prevState.settings },
      nextDealer,
      nextHandNo,
      nextScores,
      rng
    );
    return { state: next, ok: true };
  }

  if (action.type === 'PLACE_BET') {
    if (prevState.phase !== 'betting') {
      return { state: prevState, ok: false, error: 'Hiện không phải giai đoạn đặt cược.' };
    }
    const dealer = getBaiCaoDealer(prevState);
    if (actor.id === dealer.id) {
      return { state: prevState, ok: false, error: 'Nhà Cái không cần đặt cược!' };
    }
    if (actor.hasPlacedBet) {
      return { state: prevState, ok: false, error: 'Bạn đã đặt cược ván này rồi!' };
    }
    if (!Number.isFinite(action.amount) || action.amount <= 0) {
      return { state: prevState, ok: false, error: 'Mức cược không hợp lệ!' };
    }

    const next = cloneBaiCaoState(prevState);
    const nextActor = getBaiCaoPlayer(next, actor.id)!;
    const clampedBet = Math.min(nextActor.chips, Math.max(20, Math.floor(action.amount)));
    nextActor.bet = clampedBet;
    nextActor.hasPlacedBet = true;
    next.pot += clampedBet;

    addBaiCaoLog(next, '💰', `${nextActor.name} đặt cược ${clampedBet} Xu.`, rng, nextActor.id);

    // Once all Nhà Con placed bets -> enter peeling phase!
    if (next.players.every((p) => p.hasPlacedBet)) {
      next.phase = 'peeling';
      next.lastBanner = '✨ ĐÃ ĐẶT CƯỢC XONG — NẶN BÀI THÔI!';
      addBaiCaoLog(next, '🎴', 'Tất cả đã đặt cược! Bắt đầu nặn từng lá bài!', rng);
    }

    return { state: next, ok: true };
  }

  if (action.type === 'REVEAL_CARD' || action.type === 'REVEAL_ALL') {
    if (prevState.phase !== 'peeling') {
      return { state: prevState, ok: false, error: 'Hiện không phải giai đoạn nặn bài.' };
    }
    if (actor.revealedCount >= 3) {
      return { state: prevState, ok: false, error: 'Bạn đã lật đủ cả 3 lá bài rồi!' };
    }

    const next = cloneBaiCaoState(prevState);
    const nextActor = getBaiCaoPlayer(next, actor.id)!;

    if (action.type === 'REVEAL_ALL') {
      nextActor.revealedIndices = [0, 1, 2];
      nextActor.revealedCount = 3;
      nextActor.handEval = evaluateBaiCaoHand(nextActor.hand);
      addBaiCaoLog(next, '✨', `${nextActor.name} đã lật mở đủ 3 lá bài!`, rng, nextActor.id);
    } else {
      let idxToReveal: number | undefined;
      if (
        typeof action.cardIndex === 'number' &&
        action.cardIndex >= 0 &&
        action.cardIndex <= 2 &&
        !nextActor.revealedIndices.includes(action.cardIndex)
      ) {
        idxToReveal = action.cardIndex;
      } else {
        idxToReveal = [0, 1, 2].find((i) => !nextActor.revealedIndices.includes(i));
      }

      if (idxToReveal === undefined) {
        return { state: prevState, ok: false, error: 'Tất cả lá bài đã được mở!' };
      }

      nextActor.revealedIndices = [...nextActor.revealedIndices, idxToReveal].sort((a, b) => a - b);
      nextActor.revealedCount = nextActor.revealedIndices.length;
      if (nextActor.revealedCount === 3) {
        nextActor.handEval = evaluateBaiCaoHand(nextActor.hand);
        addBaiCaoLog(next, '✨', `${nextActor.name} đã lật mở đủ 3 lá bài!`, rng, nextActor.id);
      }
    }

    // Once EVERY player has revealed all 3 cards -> settle Showdown!
    if (next.players.every((p) => p.revealedCount >= 3)) {
      resolveBaiCaoShowdown(next, rng);
    }

    return { state: next, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
}
