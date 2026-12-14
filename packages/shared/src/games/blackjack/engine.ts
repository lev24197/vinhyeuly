import {
  canDoubleBlackjackHand,
  canSplitBlackjackHand,
  createShuffledShoe,
  evaluateBlackjackHand,
  parseBlackjackCard,
} from './rules.js';
import {
  DEFAULT_BLACKJACK_SETTINGS,
  type BlackjackAction,
  type BlackjackActionResult,
  type BlackjackHand,
  type BlackjackPlayer,
  type BlackjackPlayerInput,
  type BlackjackSettings,
  type BlackjackState,
  type GameLogEntry,
  type RngProvider,
} from './types.js';

export const defaultBlackjackRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let bjLogCounter = 1;

function addLog(
  state: BlackjackState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `bj_log_${rng.now()}_${bjLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneBlackjackState(state: BlackjackState): BlackjackState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      hands: p.hands.map((h) => ({ ...h, cards: [...h.cards] })),
    })),
    shoe: [...state.shoe],
    dealerCards: [...state.dealerCards],
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

function drawFromShoe(state: BlackjackState, rng: RngProvider): string {
  if (state.shoe.length === 0) {
    state.shoe = createShuffledShoe(state.settings.deckCount, rng);
  }
  return state.shoe.pop()!;
}

function normalizeSettings(partial?: Partial<BlackjackSettings>): BlackjackSettings {
  const merged = { ...DEFAULT_BLACKJACK_SETTINGS, ...partial };
  const startingChips = Number.isFinite(merged.startingChips)
    ? Math.max(100, Math.floor(merged.startingChips))
    : DEFAULT_BLACKJACK_SETTINGS.startingChips;
  const minBet = Number.isFinite(merged.minBet)
    ? Math.max(10, Math.min(startingChips, Math.floor(merged.minBet)))
    : DEFAULT_BLACKJACK_SETTINGS.minBet;
  const maxBet = Number.isFinite(merged.maxBet)
    ? Math.max(minBet, Math.floor(merged.maxBet))
    : DEFAULT_BLACKJACK_SETTINGS.maxBet;
  const deckCount = Number.isFinite(merged.deckCount)
    ? Math.max(1, Math.min(8, Math.floor(merged.deckCount)))
    : DEFAULT_BLACKJACK_SETTINGS.deckCount;
  return { startingChips, minBet, maxBet, deckCount };
}

function findNextPlayableHand(
  players: ReadonlyArray<BlackjackPlayer>,
  startPlayerIdx: number,
  startHandIdx: number
): { playerIdx: number; handIdx: number } | null {
  for (let pi = startPlayerIdx; pi < players.length; pi++) {
    const hStart = pi === startPlayerIdx ? startHandIdx : 0;
    for (let hi = hStart; hi < players[pi].hands.length; hi++) {
      const h = players[pi].hands[hi];
      const ev = evaluateBlackjackHand(h.cards, h.fromSplit);
      if (!h.stood && !ev.isBust && ev.total < 21) {
        return { playerIdx: pi, handIdx: hi };
      }
    }
  }
  return null;
}

function settleDealerAndHands(state: BlackjackState, rng: RngProvider): void {
  state.dealerRevealed = true;
  const initialDealerEval = evaluateBlackjackHand(state.dealerCards, false);

  // Check if any non-busted, non-natural-blackjack hand needs dealer to draw
  const anyLiveNonBjHand = state.players.some((p) =>
    p.hands.some((h) => {
      const ev = evaluateBlackjackHand(h.cards, h.fromSplit);
      return !ev.isBust && !ev.isBlackjack;
    })
  );

  // Dealer stands on all 17s (soft or hard)
  if (!initialDealerEval.isBlackjack && anyLiveNonBjHand) {
    while (evaluateBlackjackHand(state.dealerCards, false).total < 17) {
      state.dealerCards.push(drawFromShoe(state, rng));
    }
  }

  const dealerEval = evaluateBlackjackHand(state.dealerCards, false);
  let topWinnerId: string | null = null;
  let topNetGain = 0;

  for (const p of state.players) {
    let playerNet = 0;

    // Settle Insurance (pays 2:1 if dealer has natural Blackjack)
    if (p.insuranceBet > 0) {
      if (initialDealerEval.isBlackjack) {
        p.insurancePayout = p.insuranceBet * 3;
        p.chips += p.insurancePayout;
        playerNet += p.insuranceBet * 2;
      } else {
        p.insurancePayout = 0;
        playerNet -= p.insuranceBet;
      }
    }

    let wonAnyHand = false;
    for (const h of p.hands) {
      h.stood = true;
      const ev = evaluateBlackjackHand(h.cards, h.fromSplit);

      if (ev.isBust) {
        h.outcome = 'bust';
        h.payout = 0;
        playerNet -= h.bet;
      } else if (ev.isBlackjack && !initialDealerEval.isBlackjack) {
        // Natural Blackjack pays 3:2!
        h.outcome = 'blackjack';
        h.payout = h.bet + Math.floor(h.bet * 1.5);
        p.chips += h.payout;
        playerNet += Math.floor(h.bet * 1.5);
        wonAnyHand = true;
      } else if (initialDealerEval.isBlackjack && !ev.isBlackjack) {
        h.outcome = 'lose';
        h.payout = 0;
        playerNet -= h.bet;
      } else if (dealerEval.isBust || ev.total > dealerEval.total) {
        h.outcome = 'win';
        h.payout = h.bet * 2;
        p.chips += h.payout;
        playerNet += h.bet;
        wonAnyHand = true;
      } else if (ev.total === dealerEval.total) {
        h.outcome = 'push';
        h.payout = h.bet;
        p.chips += h.payout;
      } else {
        h.outcome = 'lose';
        h.payout = 0;
        playerNet -= h.bet;
      }
    }

    if (wonAnyHand) {
      p.handsWon += 1;
      state.scores[p.id] = p.handsWon;
    }

    if (playerNet > topNetGain) {
      topNetGain = playerNet;
      topWinnerId = p.id;
    }
  }

  state.phase = 'hand_over';
  state.winnerId = topWinnerId;
  const dealerSummary = dealerEval.isBlackjack
    ? 'Nhà Cái có Blackjack 21!'
    : dealerEval.isBust
      ? `Nhà Cái Quắc (${dealerEval.total})!`
      : `Nhà Cái dừng ở ${dealerEval.total} điểm.`;
  const winnerPlayer = topWinnerId ? state.players.find((p) => p.id === topWinnerId) : null;
  state.winReason = winnerPlayer
    ? `${dealerSummary} ${winnerPlayer.name} thắng lớn (+${topNetGain} xu)!`
    : `${dealerSummary} Kết thúc ván ${state.roundNumber}.`;
  state.lastEvent = state.winReason;
  addLog(state, '♠️', state.winReason, rng, topWinnerId ?? undefined);
}

function startDealAfterBets(state: BlackjackState, rng: RngProvider): void {
  if (state.shoe.length < 40) {
    state.shoe = createShuffledShoe(state.settings.deckCount, rng);
  }

  for (const p of state.players) {
    p.hands[0].cards = [drawFromShoe(state, rng), drawFromShoe(state, rng)];
    const ev = evaluateBlackjackHand(p.hands[0].cards, false);
    if (ev.isBlackjack) {
      p.hands[0].stood = true;
    }
    p.insuranceDecision = 'pending';
    p.insuranceBet = 0;
    p.insurancePayout = 0;
  }

  state.dealerCards = [drawFromShoe(state, rng), drawFromShoe(state, rng)];
  state.dealerRevealed = false;

  const upCard = parseBlackjackCard(state.dealerCards[0]);
  if (upCard.rank === 'A') {
    state.phase = 'insurance';
    state.lastEvent = '🛡️ Nhà Cái lộ lá Át! Có muốn mua Bảo hiểm (Insurance) không?';
    addLog(state, '🛡️', state.lastEvent, rng);
    return;
  }

  // If dealer has natural Blackjack on a 10-value upcard -> immediate showdown
  if (evaluateBlackjackHand(state.dealerCards, false).isBlackjack) {
    settleDealerAndHands(state, rng);
    return;
  }

  const first = findNextPlayableHand(state.players, 0, 0);
  if (!first) {
    settleDealerAndHands(state, rng);
    return;
  }

  state.phase = 'player_turns';
  state.activePlayerIndex = first.playerIdx;
  state.activeHandIndex = first.handIdx;
  state.lastEvent = `🃏 Đã chia bài! Tới lượt ${state.players[first.playerIdx].name}.`;
}

function advanceTurnOrSettle(state: BlackjackState, rng: RngProvider): void {
  const next = findNextPlayableHand(state.players, state.activePlayerIndex, state.activeHandIndex);
  if (!next) {
    settleDealerAndHands(state, rng);
    return;
  }
  state.activePlayerIndex = next.playerIdx;
  state.activeHandIndex = next.handIdx;
}

function prepareNewBettingRound(state: BlackjackState, rng: RngProvider): void {
  const { startingChips, minBet, deckCount } = state.settings;
  if (state.shoe.length < 40) {
    state.shoe = createShuffledShoe(deckCount, rng);
  }

  for (const p of state.players) {
    if (p.chips < minBet) {
      p.chips = startingChips;
      p.rebuys += 1;
      addLog(
        state,
        '💖',
        `${p.name} hết xu — được tự động tiếp sức ${startingChips.toLocaleString('vi-VN')} xu!`,
        rng,
        p.id
      );
    }
    p.hasBet = false;
    p.insuranceDecision = 'pending';
    p.insuranceBet = 0;
    p.insurancePayout = 0;
    p.hands = [];
  }

  state.phase = 'betting';
  state.dealerCards = [];
  state.dealerRevealed = false;
  state.activePlayerIndex = 0;
  state.activeHandIndex = 0;
  state.winnerId = null;
  state.winReason = null;
  state.lastEvent = `💰 Ván ${state.roundNumber}: Mời mọi người đặt cược!`;
}

export function createInitialBlackjackState(
  playerInputs: BlackjackPlayerInput[],
  partialSettings?: Partial<BlackjackSettings>,
  rng: RngProvider = defaultBlackjackRng
): BlackjackState {
  if (playerInputs.length < 1) {
    throw new Error('Cần ít nhất 1 người chơi để bắt đầu Blackjack 21.');
  }
  const settings = normalizeSettings(partialSettings);
  const selected = playerInputs.slice(0, 4);

  const players: BlackjackPlayer[] = selected.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    chips: settings.startingChips,
    hasBet: false,
    insuranceDecision: 'pending',
    insuranceBet: 0,
    insurancePayout: 0,
    hands: [],
    handsWon: 0,
    rebuys: 0,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const state: BlackjackState = {
    phase: 'betting',
    settings,
    players,
    shoe: createShuffledShoe(settings.deckCount, rng),
    dealerCards: [],
    dealerRevealed: false,
    activePlayerIndex: 0,
    activeHandIndex: 0,
    roundNumber: 1,
    scores,
    winnerId: null,
    winReason: null,
    lastEvent: '♠️ Chào mừng tới bàn Blackjack 21! Hãy đặt cược để chia bài.',
    logs: [],
  };

  addLog(state, '♠️', state.lastEvent, rng);
  return state;
}

export function applyBlackjackAction(
  prevState: BlackjackState,
  action: BlackjackAction,
  rng: RngProvider = defaultBlackjackRng
): BlackjackActionResult {
  const actorIdx = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIdx === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc bàn Blackjack này.' };
  }

  const state = cloneBlackjackState(prevState);
  const actor = state.players[actorIdx];

  switch (action.type) {
    case 'place_bet': {
      if (state.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Không phải giai đoạn đặt cược!' };
      }
      if (actor.hasBet) {
        return { state: prevState, ok: false, error: 'Bạn đã đặt cược ván này rồi!' };
      }

      const raw = Math.floor(action.amount);
      if (!Number.isFinite(raw) || raw < state.settings.minBet || raw > state.settings.maxBet) {
        return {
          state: prevState,
          ok: false,
          error: `Mức cược phải từ ${state.settings.minBet} đến ${state.settings.maxBet} xu.`,
        };
      }
      const bet = Math.min(actor.chips, raw);
      if (bet <= 0) {
        return { state: prevState, ok: false, error: 'Bạn không đủ xu để đặt cược.' };
      }

      actor.chips -= bet;
      actor.hasBet = true;
      actor.hands = [
        {
          cards: [],
          bet,
          stood: false,
          doubled: false,
          fromSplit: false,
          outcome: 'pending',
          payout: 0,
        },
      ];
      state.lastEvent = `💰 ${actor.name} đặt cược ${bet} xu.`;

      if (state.players.every((p) => p.hasBet)) {
        startDealAfterBets(state, rng);
      }
      return { state, ok: true };
    }

    case 'take_insurance':
    case 'decline_insurance': {
      if (state.phase !== 'insurance') {
        return { state: prevState, ok: false, error: 'Hiện không mở Bảo hiểm!' };
      }
      if (actor.insuranceDecision !== 'pending') {
        return { state: prevState, ok: false, error: 'Bạn đã chọn xong Bảo hiểm rồi!' };
      }

      if (action.type === 'take_insurance') {
        const insCost = Math.floor((actor.hands[0]?.bet ?? 0) / 2);
        if (insCost <= 0 || actor.chips < insCost) {
          return { state: prevState, ok: false, error: 'Không đủ xu mua Bảo hiểm!' };
        }
        actor.chips -= insCost;
        actor.insuranceBet = insCost;
        actor.insuranceDecision = 'taken';
        state.lastEvent = `🛡️ ${actor.name} mua Bảo hiểm (${insCost} xu).`;
      } else {
        actor.insuranceDecision = 'declined';
        state.lastEvent = `${actor.name} bỏ qua Bảo hiểm.`;
      }

      if (state.players.every((p) => p.insuranceDecision !== 'pending')) {
        if (evaluateBlackjackHand(state.dealerCards, false).isBlackjack) {
          settleDealerAndHands(state, rng);
        } else {
          const first = findNextPlayableHand(state.players, 0, 0);
          if (!first) {
            settleDealerAndHands(state, rng);
          } else {
            state.phase = 'player_turns';
            state.activePlayerIndex = first.playerIdx;
            state.activeHandIndex = first.handIdx;
            state.lastEvent = `🃏 Nhà Cái không có Blackjack! Tới lượt ${state.players[first.playerIdx].name}.`;
          }
        }
      }
      return { state, ok: true };
    }

    case 'hit': {
      if (state.phase !== 'player_turns' || state.activePlayerIndex !== actorIdx) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt rút bài của bạn!' };
      }
      const hand = actor.hands[state.activeHandIndex];
      if (!hand || hand.stood) {
        return { state: prevState, ok: false, error: 'Tụ bài này đã dừng!' };
      }

      hand.cards.push(drawFromShoe(state, rng));
      const ev = evaluateBlackjackHand(hand.cards, hand.fromSplit);
      if (ev.isBust) {
        hand.stood = true;
        state.lastEvent = `💥 ${actor.name} Quắc (${ev.total} điểm)!`;
      } else if (ev.total === 21) {
        hand.stood = true;
        state.lastEvent = `✨ ${actor.name} đạt đúng 21 điểm!`;
      } else {
        state.lastEvent = `🃏 ${actor.name} rút thêm bài (${ev.total} điểm).`;
      }

      advanceTurnOrSettle(state, rng);
      return { state, ok: true };
    }

    case 'stand': {
      if (state.phase !== 'player_turns' || state.activePlayerIndex !== actorIdx) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }
      const hand = actor.hands[state.activeHandIndex];
      if (!hand || hand.stood) {
        return { state: prevState, ok: false, error: 'Tụ bài này đã dừng!' };
      }
      hand.stood = true;
      const ev = evaluateBlackjackHand(hand.cards, hand.fromSplit);
      state.lastEvent = `✋ ${actor.name} dừng ở ${ev.total} điểm.`;

      advanceTurnOrSettle(state, rng);
      return { state, ok: true };
    }

    case 'double': {
      if (state.phase !== 'player_turns' || state.activePlayerIndex !== actorIdx) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }
      const hand = actor.hands[state.activeHandIndex];
      if (!hand || !canDoubleBlackjackHand(hand, actor.chips)) {
        return {
          state: prevState,
          ok: false,
          error: 'Chỉ được Gấp đôi (Double Down) khi đang cầm 2 lá và đủ xu!',
        };
      }

      actor.chips -= hand.bet;
      hand.bet *= 2;
      hand.doubled = true;
      hand.cards.push(drawFromShoe(state, rng));
      hand.stood = true;
      const ev = evaluateBlackjackHand(hand.cards, hand.fromSplit);
      state.lastEvent = `🔥 ${actor.name} Gấp đôi (×2) -> ${ev.total} điểm${ev.isBust ? ' (Quắc!)' : ''}!`;

      advanceTurnOrSettle(state, rng);
      return { state, ok: true };
    }

    case 'split': {
      if (state.phase !== 'player_turns' || state.activePlayerIndex !== actorIdx) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }
      if (!canSplitBlackjackHand(actor.hands, state.activeHandIndex, actor.chips)) {
        return {
          state: prevState,
          ok: false,
          error: 'Chỉ được Tách bài (Split) khi 2 lá đầu đồng giá trị và đủ xu!',
        };
      }

      const orig = actor.hands[state.activeHandIndex];
      actor.chips -= orig.bet;
      const hand1: BlackjackHand = {
        cards: [orig.cards[0], drawFromShoe(state, rng)],
        bet: orig.bet,
        stood: false,
        doubled: false,
        fromSplit: true,
        outcome: 'pending',
        payout: 0,
      };
      const hand2: BlackjackHand = {
        cards: [orig.cards[1], drawFromShoe(state, rng)],
        bet: orig.bet,
        stood: false,
        doubled: false,
        fromSplit: true,
        outcome: 'pending',
        payout: 0,
      };
      if (evaluateBlackjackHand(hand1.cards, true).total === 21) hand1.stood = true;
      if (evaluateBlackjackHand(hand2.cards, true).total === 21) hand2.stood = true;

      actor.hands = [hand1, hand2];
      state.activeHandIndex = 0;
      state.lastEvent = `✂️ ${actor.name} Tách đôi thành 2 tụ bài!`;

      advanceTurnOrSettle(state, rng);
      return { state, ok: true };
    }

    case 'next_round': {
      if (state.phase !== 'hand_over') {
        return { state: prevState, ok: false, error: 'Ván hiện tại chưa kết thúc!' };
      }
      state.roundNumber += 1;
      prepareNewBettingRound(state, rng);
      return { state, ok: true };
    }

    case 'reset_game': {
      state.roundNumber = 1;
      state.shoe = createShuffledShoe(state.settings.deckCount, rng);
      state.logs = [];
      for (const p of state.players) {
        p.chips = state.settings.startingChips;
        p.handsWon = 0;
        p.rebuys = 0;
        state.scores[p.id] = 0;
      }
      prepareNewBettingRound(state, rng);
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
