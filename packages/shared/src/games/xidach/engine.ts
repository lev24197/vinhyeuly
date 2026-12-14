import type { GameLogEntry } from '../monopoly/types.js';
import {
  XIDACH_DEALER_MIN_STAND,
  XIDACH_MAX_CARDS,
  XIDACH_PLAYER_MIN_STAND,
  canXiDachPlayerStand,
  compareXiDachHands,
  evaluateXiDachHand,
  formatXiDachCardLabel,
} from './rules.js';
import {
  DEFAULT_XIDACH_SETTINGS,
  type XiDachAction,
  type XiDachActionResult,
  type XiDachPlayer,
  type XiDachPlayerInput,
  type XiDachRngProvider,
  type XiDachSettings,
  type XiDachSettlement,
  type XiDachState,
} from './types.js';

const defaultXiDachRng: XiDachRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let xiDachLogCounter = 1;

function addLog(
  state: XiDachState,
  emoji: string,
  message: string,
  rng: XiDachRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `xd_log_${rng.now()}_${xiDachLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffleDeck(rng: XiDachRngProvider): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cloneState(state: XiDachState): XiDachState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p, hand: [...p.hand] })),
    deck: [...state.deck],
    settlements: state.settlements.map((s) => ({ ...s })),
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

export function getXiDachPlayer(
  state: XiDachState,
  playerId: string
): XiDachPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getXiDachCurrentPlayer(state: XiDachState): XiDachPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function getXiDachDealer(state: XiDachState): XiDachPlayer {
  return state.players[state.dealerIndex] ?? state.players[0];
}

function findNextUnfinishedNonDealer(
  state: XiDachState,
  afterIndex: number
): number {
  const n = state.players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (afterIndex + step) % n;
    if (idx === state.dealerIndex) continue;
    const p = state.players[idx];
    if (!p.stood && !p.busted) return idx;
  }
  return -1;
}

function findNextUnconfirmedBetter(
  state: XiDachState,
  afterIndex: number
): number {
  const n = state.players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (afterIndex + step) % n;
    if (idx === state.dealerIndex) continue;
    if (!state.players[idx].betConfirmed) return idx;
  }
  return -1;
}

function syncScores(state: XiDachState): void {
  const scores: Record<string, number> = {};
  for (const p of state.players) {
    scores[p.id] = p.chips;
  }
  state.scores = scores;
}

function settleRound(state: XiDachState, rng: XiDachRngProvider): void {
  state.dealerRevealed = true;
  state.phase = 'round_over';

  const dealer = state.players[state.dealerIndex];
  const dealerEval = evaluateXiDachHand(dealer.hand);
  const settlements: XiDachSettlement[] = [];
  let dealerNet = 0;

  const n = state.players.length;
  for (let step = 1; step < n; step++) {
    const idx = (state.dealerIndex + step) % n;
    const player = state.players[idx];
    const pEval = evaluateXiDachHand(player.hand);
    const cmp = compareXiDachHands(pEval, dealerEval);

    let chipDelta = 0;
    let label = 'Hòa';

    if (cmp.outcome === 'win') {
      const payout = player.bet * cmp.multiplier;
      chipDelta = payout;
      player.chips += payout;
      dealerNet -= payout;

      if (pEval.rank === 'xi_bang') {
        label = `Xì Bàng +${payout}`;
      } else if (pEval.rank === 'xi_dach') {
        label = `Xì Dách +${payout}`;
      } else if (pEval.rank === 'ngu_linh') {
        label = `Ngũ Linh +${payout}`;
      } else {
        label = `Thắng +${payout}`;
      }
    } else if (cmp.outcome === 'lose') {
      const loss = Math.min(player.chips, player.bet * cmp.multiplier);
      chipDelta = -loss;
      player.chips -= loss;
      dealerNet += loss;

      if (pEval.rank === 'bust') {
        label = `Quắc -${loss}`;
      } else if (dealerEval.rank === 'xi_bang') {
        label = `Thua Xì Bàng -${loss}`;
      } else if (dealerEval.rank === 'xi_dach') {
        label = `Thua Xì Dách -${loss}`;
      } else if (dealerEval.rank === 'ngu_linh') {
        label = `Thua Ngũ Linh -${loss}`;
      } else {
        label = `Thua -${loss}`;
      }
    } else {
      chipDelta = 0;
      label = pEval.rank === 'bust' && dealerEval.rank === 'bust' ? 'Cùng Quắc (Hòa)' : 'Hòa';
    }

    settlements.push({
      playerId: player.id,
      handRank: pEval.rank,
      score: pEval.score,
      outcome: cmp.outcome,
      multiplier: cmp.multiplier,
      chipDelta,
      label,
    });
  }

  dealer.chips = Math.max(0, dealer.chips + dealerNet);
  state.dealerNetChipDelta = dealerNet;
  state.settlements = settlements;
  syncScores(state);

  // Determine top earner of the round for banner/winner display
  let topPlayerId: string | null = null;
  let topDelta = 0;
  for (const s of settlements) {
    if (s.chipDelta > topDelta) {
      topDelta = s.chipDelta;
      topPlayerId = s.playerId;
    }
  }
  if (dealerNet > topDelta) {
    topDelta = dealerNet;
    topPlayerId = dealer.id;
  }

  state.winnerId = topPlayerId;
  if (topPlayerId) {
    const winner = state.players.find((p) => p.id === topPlayerId)!;
    state.winReason =
      topPlayerId === dealer.id
        ? `👑 Nhà Cái ${dealer.name} hốt bàn (+${dealerNet} Xu)!`
        : `🎉 ${winner.name} thắng lớn (+${topDelta} Xu)!`;
  } else {
    state.winReason = `🤝 Ván ${state.round} kết thúc hòa!`;
  }

  addLog(
    state,
    '🏁',
    `Xét bài Ván ${state.round}: Nhà Cái ${dealer.name} (${dealerEval.label}) ${
      dealerNet > 0 ? `+${dealerNet}` : dealerNet < 0 ? `${dealerNet}` : '±0'
    } Xu.`,
    rng,
    dealer.id
  );
}

function advanceAfterPlayerTurn(state: XiDachState, fromIdx: number, rng: XiDachRngProvider): void {
  const nextIdx = findNextUnfinishedNonDealer(state, fromIdx);
  if (nextIdx >= 0) {
    state.currentPlayerIndex = nextIdx;
    return;
  }

  // All Nhà Con finished -> Nhà Cái's turn!
  state.phase = 'dealer_turn';
  state.dealerRevealed = true;
  state.currentPlayerIndex = state.dealerIndex;
  const dealer = state.players[state.dealerIndex];
  const dealerEval = evaluateXiDachHand(dealer.hand);
  addLog(
    state,
    '👑',
    `Tới lượt Nhà Cái ${dealer.name} mở bài (${dealerEval.label})!`,
    rng,
    dealer.id
  );
}

function dealAndStartRound(state: XiDachState, rng: XiDachRngProvider): void {
  const deck = shuffleDeck(rng);
  const n = state.players.length;

  // Deal 2 cards to each player (clockwise starting from first Nhà Con, Dealer last)
  for (let cardRound = 0; cardRound < 2; cardRound++) {
    for (let step = 1; step <= n; step++) {
      const idx = (state.dealerIndex + step) % n;
      const drawn = deck.pop();
      if (drawn !== undefined) {
        state.players[idx].hand.push(drawn);
      }
    }
  }
  state.deck = deck;

  const dealer = state.players[state.dealerIndex];
  const dealerEval = evaluateXiDachHand(dealer.hand);

  // Instant check: if Nhà Cái has Xì Bàng or Xì Dách -> immediate showdown!
  if (dealerEval.rank === 'xi_bang' || dealerEval.rank === 'xi_dach') {
    dealer.hasInstantHand = true;
    dealer.stood = true;
    state.lastBanner =
      dealerEval.rank === 'xi_bang' ? '🔥 NHÀ CÁI XÌ BÀNG!' : '⚡ NHÀ CÁI XÌ DÁCH!';
    addLog(
      state,
      dealerEval.rank === 'xi_bang' ? '🔥' : '⚡',
      `Nhà Cái ${dealer.name} có ${dealerEval.label} — xét bài ngay!`,
      rng,
      dealer.id
    );
    settleRound(state, rng);
    return;
  }

  // Check each Nhà Con for instant Xì Bàng / Xì Dách (auto-stand to celebrate!)
  for (let step = 1; step < n; step++) {
    const idx = (state.dealerIndex + step) % n;
    const p = state.players[idx];
    const pEval = evaluateXiDachHand(p.hand);
    if (pEval.rank === 'xi_bang' || pEval.rank === 'xi_dach') {
      p.hasInstantHand = true;
      p.stood = true;
      state.lastBanner =
        pEval.rank === 'xi_bang' ? '🔥 XÌ BÀNG!' : '⚡ XÌ DÁCH!';
      addLog(
        state,
        pEval.rank === 'xi_bang' ? '🔥' : '⚡',
        `${p.name} trúng ${pEval.label} ngay từ 2 lá đầu!`,
        rng,
        p.id
      );
    }
  }

  const firstPlayerIdx = findNextUnfinishedNonDealer(state, state.dealerIndex);
  if (firstPlayerIdx >= 0) {
    state.phase = 'player_turns';
    state.currentPlayerIndex = firstPlayerIdx;
  } else {
    // Every Nhà Con got an instant Xì Bàng / Xì Dách -> go straight to Dealer's turn
    state.phase = 'dealer_turn';
    state.dealerRevealed = true;
    state.currentPlayerIndex = state.dealerIndex;
  }
}

function buildFreshHandState(
  players: XiDachPlayer[],
  settings: XiDachSettings,
  dealerIndex: number,
  round: number,
  existingLogs: GameLogEntry[],
  rng: XiDachRngProvider
): XiDachState {
  const preparedPlayers: XiDachPlayer[] = players.map((p, idx) => {
    let chips = p.chips;
    const rebought = chips < settings.minBet;
    if (rebought) {
      chips = settings.startingChips;
    }
    const isDealer = idx === dealerIndex;
    return {
      ...p,
      chips,
      bet: isDealer ? 0 : Math.min(settings.defaultBet, chips),
      betConfirmed: isDealer,
      hand: [],
      stood: false,
      busted: false,
      hasInstantHand: false,
    };
  });

  const firstNonDealerIdx = (dealerIndex + 1) % preparedPlayers.length;
  const state: XiDachState = {
    phase: 'betting',
    settings: { ...settings },
    players: preparedPlayers,
    dealerIndex,
    currentPlayerIndex: firstNonDealerIdx,
    deck: [],
    round,
    turnCount: 1,
    dealerRevealed: false,
    lastBanner: null,
    settlements: [],
    dealerNetChipDelta: 0,
    winnerId: null,
    winReason: null,
    scores: {},
    logs: [...existingLogs],
  };

  syncScores(state);

  for (let i = 0; i < players.length; i++) {
    if (players[i].chips < settings.minBet) {
      addLog(
        state,
        '💰',
        `${preparedPlayers[i].name} hết xu — được cấp lại ${settings.startingChips.toLocaleString('vi-VN')} Xu!`,
        rng,
        preparedPlayers[i].id
      );
    }
  }

  const dealer = preparedPlayers[dealerIndex];
  addLog(
    state,
    '♠️',
    `Ván ${round} bắt đầu! ${dealer.name} làm Nhà Cái — mời Nhà Con đặt cược!`,
    rng,
    dealer.id
  );

  return state;
}

export function createInitialXiDachState(
  playerInputs: XiDachPlayerInput[],
  partialSettings?: Partial<XiDachSettings>,
  rng: XiDachRngProvider = defaultXiDachRng
): XiDachState {
  if (playerInputs.length < 2 || playerInputs.length > 4) {
    throw new Error('Xì Dách hỗ trợ từ 2 đến 4 người chơi.');
  }

  const settings: XiDachSettings = {
    ...DEFAULT_XIDACH_SETTINGS,
    ...partialSettings,
  };

  const players: XiDachPlayer[] = playerInputs.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    chips: settings.startingChips,
    bet: 0,
    betConfirmed: false,
    hand: [],
    stood: false,
    busted: false,
    hasInstantHand: false,
  }));

  return buildFreshHandState(players, settings, 0, 1, [], rng);
}

export function applyXiDachAction(
  prevState: XiDachState,
  action: XiDachAction,
  rng: XiDachRngProvider = defaultXiDachRng
): XiDachActionResult {
  if (action.type === 'REMATCH') {
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }
    const resetPlayers = prevState.players.map((p) => ({
      ...p,
      chips: prevState.settings.startingChips,
    }));
    const nextState = buildFreshHandState(
      resetPlayers,
      prevState.settings,
      0,
      1,
      [],
      rng
    );
    return { state: nextState, ok: true };
  }

  if (action.type === 'NEXT_HAND') {
    if (prevState.phase !== 'round_over') {
      return {
        state: prevState,
        ok: false,
        error: 'Ván bài hiện tại chưa xét xong.',
      };
    }
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }

    const nextDealerIdx = (prevState.dealerIndex + 1) % prevState.players.length;
    const nextState = buildFreshHandState(
      prevState.players,
      prevState.settings,
      nextDealerIdx,
      prevState.round + 1,
      prevState.logs,
      rng
    );
    return { state: nextState, ok: true };
  }

  // Betting phase
  if (action.type === 'PLACE_BET') {
    if (prevState.phase !== 'betting') {
      return {
        state: prevState,
        ok: false,
        error: 'Đã qua giai đoạn đặt cược.',
      };
    }

    const playerIdx = prevState.players.findIndex((p) => p.id === action.playerId);
    if (playerIdx < 0) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }
    if (playerIdx === prevState.dealerIndex) {
      return { state: prevState, ok: false, error: 'Nhà Cái không cần đặt cược.' };
    }

    const target = prevState.players[playerIdx];
    if (target.betConfirmed) {
      return { state: prevState, ok: false, error: 'Bạn đã đặt cược rồi.' };
    }

    const amount = Math.floor(action.amount);
    const maxAllowed = Math.min(prevState.settings.maxBet, target.chips);
    const minAllowed = Math.min(prevState.settings.minBet, target.chips);

    if (!Number.isFinite(amount) || amount < minAllowed || amount > maxAllowed) {
      return {
        state: prevState,
        ok: false,
        error: `Mức cược phải từ ${minAllowed} đến ${maxAllowed} Xu.`,
      };
    }

    const state = cloneState(prevState);
    const player = state.players[playerIdx];
    player.bet = amount;
    player.betConfirmed = true;
    state.turnCount += 1;

    addLog(state, '🪙', `${player.name} đặt cược ${amount} Xu.`, rng, player.id);

    const nextBetter = findNextUnconfirmedBetter(state, playerIdx);
    if (nextBetter >= 0) {
      state.currentPlayerIndex = nextBetter;
    } else {
      // Everyone confirmed bets -> deal 2 cards each!
      dealAndStartRound(state, rng);
    }

    return { state, ok: true };
  }

  // Player turns phase (Nhà Con draws / stands)
  if (prevState.phase === 'player_turns') {
    const actorIdx = prevState.currentPlayerIndex;
    const actor = prevState.players[actorIdx];
    if (!actor || actor.id !== action.playerId) {
      return { state: prevState, ok: false, error: 'Chưa tới lượt rút bài của bạn.' };
    }
    if (actorIdx === prevState.dealerIndex) {
      return { state: prevState, ok: false, error: 'Đang là lượt Nhà Con.' };
    }
    if (actor.stood || actor.busted) {
      return { state: prevState, ok: false, error: 'Bạn đã kết thúc lượt rút bài.' };
    }

    if (action.type === 'HIT') {
      if (actor.hand.length >= XIDACH_MAX_CARDS) {
        return { state: prevState, ok: false, error: 'Tối đa chỉ được rút 5 lá bài!' };
      }
      if (prevState.deck.length === 0) {
        return { state: prevState, ok: false, error: 'Nọc bài đã hết.' };
      }

      const state = cloneState(prevState);
      const p = state.players[actorIdx];
      const drawn = state.deck.pop()!;
      p.hand.push(drawn);
      state.turnCount += 1;

      const ev = evaluateXiDachHand(p.hand);
      if (ev.rank === 'bust') {
        p.busted = true;
        state.lastBanner = '💥 QUẮC!';
        addLog(
          state,
          '💥',
          `${p.name} rút thêm bài và bị QUẮC (${ev.score} điểm)!`,
          rng,
          p.id
        );
        advanceAfterPlayerTurn(state, actorIdx, rng);
      } else if (ev.rank === 'ngu_linh') {
        p.stood = true;
        state.lastBanner = '🌟 NGŨ LINH!';
        addLog(
          state,
          '🌟',
          `${p.name} rút đủ 5 lá đạt NGŨ LINH (${ev.score} điểm)!`,
          rng,
          p.id
        );
        advanceAfterPlayerTurn(state, actorIdx, rng);
      } else {
        state.lastBanner = null;
        addLog(
          state,
          '🃏',
          `${p.name} rút thêm 1 lá (hiện có ${p.hand.length} lá).`,
          rng,
          p.id
        );
      }

      return { state, ok: true };
    }

    if (action.type === 'STAND') {
      if (!canXiDachPlayerStand(actor.hand, false)) {
        return {
          state: prevState,
          ok: false,
          error: `Nhà Con cần ít nhất ${XIDACH_PLAYER_MIN_STAND} điểm mới đủ tuổi dằn bài!`,
        };
      }

      const state = cloneState(prevState);
      const p = state.players[actorIdx];
      p.stood = true;
      state.turnCount += 1;
      state.lastBanner = null;
      addLog(state, '✋', `${p.name} dằn bài (${p.hand.length} lá).`, rng, p.id);
      advanceAfterPlayerTurn(state, actorIdx, rng);
      return { state, ok: true };
    }

    return { state: prevState, ok: false, error: 'Hành động không hợp lệ ở lượt Nhà Con.' };
  }

  // Dealer turn phase (Nhà Cái draws / stands / reveals all)
  if (prevState.phase === 'dealer_turn') {
    const dealerIdx = prevState.dealerIndex;
    const dealer = prevState.players[dealerIdx];
    if (!dealer || dealer.id !== action.playerId) {
      return { state: prevState, ok: false, error: 'Đang là lượt của Nhà Cái.' };
    }

    if (action.type === 'HIT') {
      if (dealer.hand.length >= XIDACH_MAX_CARDS) {
        return { state: prevState, ok: false, error: 'Nhà Cái tối đa chỉ rút 5 lá!' };
      }
      if (prevState.deck.length === 0) {
        return { state: prevState, ok: false, error: 'Nọc bài đã hết.' };
      }

      const state = cloneState(prevState);
      const d = state.players[dealerIdx];
      const drawn = state.deck.pop()!;
      d.hand.push(drawn);
      state.turnCount += 1;

      const ev = evaluateXiDachHand(d.hand);
      if (ev.rank === 'bust') {
        d.busted = true;
        state.lastBanner = '💥 NHÀ CÁI QUẮC!';
        addLog(
          state,
          '💥',
          `Nhà Cái ${d.name} rút ${formatXiDachCardLabel(drawn)} và bị QUẮC (${ev.score} điểm)!`,
          rng,
          d.id
        );
        settleRound(state, rng);
      } else if (ev.rank === 'ngu_linh') {
        d.stood = true;
        state.lastBanner = '🌟 NHÀ CÁI NGŨ LINH!';
        addLog(
          state,
          '🌟',
          `Nhà Cái ${d.name} rút ${formatXiDachCardLabel(drawn)} đạt NGŨ LINH (${ev.score} điểm)!`,
          rng,
          d.id
        );
        settleRound(state, rng);
      } else {
        state.lastBanner = null;
        addLog(
          state,
          '🃏',
          `Nhà Cái ${d.name} rút ${formatXiDachCardLabel(drawn)} (${ev.label}).`,
          rng,
          d.id
        );
      }

      return { state, ok: true };
    }

    if (action.type === 'STAND' || action.type === 'REVEAL_ALL') {
      if (!canXiDachPlayerStand(dealer.hand, true)) {
        return {
          state: prevState,
          ok: false,
          error: `Nhà Cái cần ít nhất ${XIDACH_DEALER_MIN_STAND} điểm mới được dằn / xét bài!`,
        };
      }

      const state = cloneState(prevState);
      const d = state.players[dealerIdx];
      d.stood = true;
      state.turnCount += 1;
      settleRound(state, rng);
      return { state, ok: true };
    }

    return { state: prevState, ok: false, error: 'Hành động không hợp lệ ở lượt Nhà Cái.' };
  }

  return {
    state: prevState,
    ok: false,
    error: 'Ván bài đã kết thúc — hãy bấm Ván tiếp theo!',
  };
}
