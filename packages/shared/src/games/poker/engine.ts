import { POKER_DECK, comparePokerHands, evaluateHoldemBestFive } from './rules.js';
import {
  DEFAULT_POKER_SETTINGS,
  type GameLogEntry,
  type PokerAction,
  type PokerActionResult,
  type PokerHandEvaluation,
  type PokerPlayer,
  type PokerPlayerInput,
  type PokerSettings,
  type PokerState,
  type RngProvider,
} from './types.js';

export const defaultPokerRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let pokerLogCounter = 1;

function addLog(
  state: PokerState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `poker_log_${rng.now()}_${pokerLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffle<T>(items: ReadonlyArray<T>, rng: RngProvider): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function clonePokerState(state: PokerState): PokerState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      cards: [...p.cards],
    })),
    deck: [...state.deck],
    communityCards: [...state.communityCards],
    winnerIds: [...state.winnerIds],
    payouts: { ...state.payouts },
    handEvaluations: { ...state.handEvaluations },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getPokerCurrentPlayer(state: PokerState): PokerPlayer {
  return state.players[state.currentPlayerIndex];
}

export function getPokerPlayer(state: PokerState, playerId: string): PokerPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getPokerCallAmount(state: PokerState, playerId: string): number {
  const player = getPokerPlayer(state, playerId);
  if (!player) return 0;
  return Math.max(0, state.currentBet - player.streetBet);
}

function normalizeSettings(partial?: Partial<PokerSettings>): PokerSettings {
  const merged: PokerSettings = {
    ...DEFAULT_POKER_SETTINGS,
    ...partial,
  };
  const startingChips = Number.isFinite(merged.startingChips)
    ? Math.max(100, Math.floor(merged.startingChips))
    : DEFAULT_POKER_SETTINGS.startingChips;
  const smallBlind = Number.isFinite(merged.smallBlind)
    ? Math.max(5, Math.min(Math.floor(startingChips / 4), Math.floor(merged.smallBlind)))
    : DEFAULT_POKER_SETTINGS.smallBlind;
  const bigBlind = Number.isFinite(merged.bigBlind)
    ? Math.max(smallBlind, Math.min(Math.floor(startingChips / 2), Math.floor(merged.bigBlind)))
    : Math.max(smallBlind * 2, DEFAULT_POKER_SETTINGS.bigBlind);
  const minRaise = Number.isFinite(merged.minRaise)
    ? Math.max(bigBlind, Math.floor(merged.minRaise))
    : bigBlind;
  const maxRaisesPerStreet = Number.isFinite(merged.maxRaisesPerStreet)
    ? Math.max(1, Math.min(8, Math.floor(merged.maxRaisesPerStreet)))
    : DEFAULT_POKER_SETTINGS.maxRaisesPerStreet;

  return { startingChips, smallBlind, bigBlind, minRaise, maxRaisesPerStreet };
}

function findNextPlayerToAct(
  players: ReadonlyArray<PokerPlayer>,
  fromIndex: number,
  currentBet: number,
  includeStart = false
): number {
  const count = players.length;
  const startOffset = includeStart ? 0 : 1;
  for (let offset = startOffset; offset < startOffset + count; offset++) {
    const idx = (fromIndex + offset) % count;
    const p = players[idx];
    if (!p.folded && !p.allIn && (!p.hasActed || p.streetBet < currentBet)) {
      return idx;
    }
  }
  return -1;
}

function settleFoldVictory(state: PokerState, survivor: PokerPlayer, rng: RngProvider): void {
  const won = state.pot;
  survivor.chips += won;
  survivor.handsWon += 1;
  state.phase = 'showdown';
  state.showdownByFold = true;
  state.winnerIds = [survivor.id];
  state.winnerId = survivor.id;
  state.payouts = { [survivor.id]: won };
  state.handEvaluations = {};
  state.winReason = `${survivor.name} thắng trọn Pot ${won.toLocaleString('vi-VN')} xu (đối thủ đã úp bài)!`;
  addLog(state, '🏆', state.winReason, rng, survivor.id);
}

/**
 * Resolves Showdown using exact multi-street side-pot slicing across `totalContributed`.
 * Guarantees 100% chip conservation and authentic Texas Hold'em split-pot payouts.
 */
function settleShowdown(state: PokerState, rng: RngProvider): void {
  const contenders = state.players.filter((p) => !p.folded);
  if (contenders.length === 1) {
    settleFoldVictory(state, contenders[0], rng);
    return;
  }

  // Ensure all 5 community cards are dealt (covers all-in runouts)
  while (state.communityCards.length < 5 && state.deck.length > 0) {
    state.communityCards.push(state.deck.shift()!);
  }

  const evals: Record<string, PokerHandEvaluation> = {};
  for (const p of contenders) {
    evals[p.id] = evaluateHoldemBestFive([...p.cards, ...state.communityCards]);
  }

  const levels = Array.from(
    new Set(state.players.filter((p) => p.totalContributed > 0).map((p) => p.totalContributed))
  ).sort((a, b) => a - b);

  const payouts: Record<string, number> = {};
  let prevLevel = 0;

  for (const level of levels) {
    const slice = level - prevLevel;
    const contributorsCount = state.players.filter((p) => p.totalContributed >= level).length;
    const slicePot = slice * contributorsCount;
    prevLevel = level;
    if (slicePot <= 0) continue;

    const eligible = contenders.filter((p) => p.totalContributed >= level);
    const pool = eligible.length > 0 ? eligible : contenders;

    if (pool.length === 1) {
      // Uncalled over-bet refunded directly
      payouts[pool[0].id] = (payouts[pool[0].id] ?? 0) + slicePot;
      continue;
    }

    let bestPlayers: PokerPlayer[] = [pool[0]];
    for (let i = 1; i < pool.length; i++) {
      const cmp = comparePokerHands(evals[pool[i].id], evals[bestPlayers[0].id]);
      if (cmp > 0) {
        bestPlayers = [pool[i]];
      } else if (cmp === 0) {
        bestPlayers.push(pool[i]);
      }
    }

    const baseShare = Math.floor(slicePot / bestPlayers.length);
    let remainder = slicePot - baseShare * bestPlayers.length;

    // Odd chips go clockwise starting from left of Dealer button
    const orderedWinners = [...bestPlayers].sort((a, b) => {
      const ia = state.players.findIndex((p) => p.id === a.id);
      const ib = state.players.findIndex((p) => p.id === b.id);
      const da = (ia - state.dealerIndex - 1 + state.players.length) % state.players.length;
      const db = (ib - state.dealerIndex - 1 + state.players.length) % state.players.length;
      return da - db;
    });

    for (const w of orderedWinners) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder--;
      payouts[w.id] = (payouts[w.id] ?? 0) + baseShare + extra;
    }
  }

  for (const p of state.players) {
    const won = payouts[p.id] ?? 0;
    if (won > 0) {
      p.chips += won;
    }
  }

  // Best hand overall among contenders
  let topPlayers: PokerPlayer[] = [contenders[0]];
  for (let i = 1; i < contenders.length; i++) {
    const cmp = comparePokerHands(evals[contenders[i].id], evals[topPlayers[0].id]);
    if (cmp > 0) {
      topPlayers = [contenders[i]];
    } else if (cmp === 0) {
      topPlayers.push(contenders[i]);
    }
  }

  for (const w of topPlayers) {
    w.handsWon += 1;
  }

  const winnerIds = topPlayers.map((w) => w.id);
  const topHand = evals[topPlayers[0].id];
  const winnerNames = topPlayers.map((w) => w.name).join(' & ');

  state.phase = 'showdown';
  state.showdownByFold = false;
  state.winnerIds = winnerIds;
  state.winnerId = winnerIds[0] ?? null;
  state.payouts = payouts;
  state.handEvaluations = evals;
  state.winReason =
    topPlayers.length > 1
      ? `Chia Pot! ${winnerNames} hòa nhau với ${topHand.shortBadge}!`
      : `${winnerNames} thắng ${(payouts[topPlayers[0].id] ?? 0).toLocaleString('vi-VN')} xu với ${topHand.shortBadge}!`;

  addLog(state, '🏆', state.winReason, rng, state.winnerId ?? undefined);
}

function advanceStreetOrShowdown(state: PokerState, rng: RngProvider): void {
  const contenders = state.players.filter((p) => !p.folded);
  if (contenders.length <= 1) {
    settleFoldVictory(state, contenders[0], rng);
    return;
  }

  const canAct = contenders.filter((p) => !p.allIn);
  const streetComplete =
    canAct.length === 0 ||
    (canAct.length === 1 && canAct[0].streetBet >= state.currentBet) ||
    canAct.every((p) => p.hasActed && p.streetBet === state.currentBet);

  if (!streetComplete) {
    const nextIdx = findNextPlayerToAct(
      state.players,
      state.currentPlayerIndex,
      state.currentBet,
      false
    );
    if (nextIdx !== -1) {
      state.currentPlayerIndex = nextIdx;
      return;
    }
  }

  // Street is complete! Move to next street or Showdown
  if (state.phase === 'river') {
    settleShowdown(state, rng);
    return;
  }

  // If 0 or 1 players have chips left, run out the remaining board immediately to Showdown!
  if (canAct.length <= 1) {
    settleShowdown(state, rng);
    return;
  }

  // Deal next street community card(s)
  if (state.phase === 'preflop') {
    state.phase = 'flop';
    state.communityCards.push(...state.deck.splice(0, 3));
    addLog(state, '🃏', 'Lật 3 lá Flop trên bàn!', rng);
  } else if (state.phase === 'flop') {
    state.phase = 'turn';
    state.communityCards.push(...state.deck.splice(0, 1));
    addLog(state, '🃏', 'Lật lá bài thứ 4 (Turn)!', rng);
  } else if (state.phase === 'turn') {
    state.phase = 'river';
    state.communityCards.push(...state.deck.splice(0, 1));
    addLog(state, '🃏', 'Lật lá bài cuối (River)!', rng);
  }

  state.currentBet = 0;
  state.raisesThisStreet = 0;
  for (const p of state.players) {
    p.streetBet = 0;
    p.hasActed = false;
    if (!p.folded && !p.allIn) {
      p.lastActionLabel = null;
    }
  }

  // Post-flop first to act: clockwise left of Dealer (in 2p heads-up, this is Big Blind, so Dealer acts second!)
  const firstPostFlop = findNextPlayerToAct(
    state.players,
    (state.dealerIndex + 1) % state.players.length,
    0,
    true
  );
  if (firstPostFlop === -1) {
    settleShowdown(state, rng);
    return;
  }
  state.currentPlayerIndex = firstPostFlop;
}

function dealNewHandIntoState(state: PokerState, rng: RngProvider): void {
  const { startingChips, smallBlind, bigBlind } = state.settings;
  const n = state.players.length;

  // Auto-rebuy any busted player so couples can keep playing seamlessly
  for (const p of state.players) {
    if (p.chips < bigBlind) {
      p.chips = startingChips;
      p.rebuys += 1;
      addLog(
        state,
        '💖',
        `${p.name} hết xu — được tiếp sức ${startingChips.toLocaleString('vi-VN')} xu!`,
        rng,
        p.id
      );
    }
  }

  const deck = shuffle(POKER_DECK, rng);

  for (const p of state.players) {
    p.cards = deck.splice(0, 2);
    p.streetBet = 0;
    p.totalContributed = 0;
    p.folded = false;
    p.allIn = false;
    p.hasActed = false;
    p.lastActionLabel = null;
  }

  // Official Heads-Up (2p) vs 3-4p blind positions
  const sbIdx = n === 2 ? state.dealerIndex : (state.dealerIndex + 1) % n;
  const bbIdx = n === 2 ? (state.dealerIndex + 1) % n : (state.dealerIndex + 2) % n;

  const sbPlayer = state.players[sbIdx];
  const bbPlayer = state.players[bbIdx];

  const sbPaid = Math.min(sbPlayer.chips, smallBlind);
  sbPlayer.chips -= sbPaid;
  sbPlayer.streetBet = sbPaid;
  sbPlayer.totalContributed = sbPaid;
  sbPlayer.allIn = sbPlayer.chips === 0;
  sbPlayer.lastActionLabel = `SB ${sbPaid}`;

  const bbPaid = Math.min(bbPlayer.chips, bigBlind);
  bbPlayer.chips -= bbPaid;
  bbPlayer.streetBet = bbPaid;
  bbPlayer.totalContributed = bbPaid;
  bbPlayer.allIn = bbPlayer.chips === 0;
  bbPlayer.lastActionLabel = `BB ${bbPaid}`;

  state.phase = 'preflop';
  state.deck = deck;
  state.communityCards = [];
  state.smallBlindIndex = sbIdx;
  state.bigBlindIndex = bbIdx;
  state.pot = sbPaid + bbPaid;
  state.currentBet = Math.max(sbPaid, bbPaid);
  state.raisesThisStreet = 0;
  state.turnCount = 0;
  state.showdownByFold = false;
  state.winnerIds = [];
  state.winnerId = null;
  state.payouts = {};
  state.handEvaluations = {};
  state.winReason = null;

  // Pre-flop first to act: Heads-up -> SB (Dealer); 3-4p -> UTG ((BB + 1) % n)
  const firstPreFlopStart = n === 2 ? sbIdx : (bbIdx + 1) % n;
  const firstIdx = findNextPlayerToAct(state.players, firstPreFlopStart, state.currentBet, true);

  addLog(
    state,
    '♠️',
    `Ván ${state.handNumber} (SB ${smallBlind} / BB ${bigBlind}): ${sbPlayer.name} SB, ${bbPlayer.name} BB.`,
    rng
  );

  if (firstIdx === -1) {
    settleShowdown(state, rng);
    return;
  }

  state.currentPlayerIndex = firstIdx;
}

export function createInitialPokerState(
  playerInputs: PokerPlayerInput[],
  partialSettings?: Partial<PokerSettings>,
  rng: RngProvider = defaultPokerRng
): PokerState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu bàn Poker Texas Hold\'em.');
  }

  const settings = normalizeSettings(partialSettings);
  const selected = playerInputs.slice(0, 4);

  const players: PokerPlayer[] = selected.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    chips: settings.startingChips,
    cards: [],
    streetBet: 0,
    totalContributed: 0,
    folded: false,
    allIn: false,
    hasActed: false,
    lastActionLabel: null,
    handsWon: 0,
    rebuys: 0,
  }));

  const state: PokerState = {
    phase: 'preflop',
    settings,
    players,
    deck: [],
    communityCards: [],
    dealerIndex: 0,
    smallBlindIndex: 0,
    bigBlindIndex: 1 % players.length,
    currentPlayerIndex: 0,
    handNumber: 1,
    turnCount: 0,
    pot: 0,
    currentBet: 0,
    raisesThisStreet: 0,
    showdownByFold: false,
    winnerIds: [],
    payouts: {},
    handEvaluations: {},
    winnerId: null,
    winReason: null,
    logs: [],
  };

  dealNewHandIntoState(state, rng);
  return state;
}

export function applyPokerAction(
  prevState: PokerState,
  action: PokerAction,
  rng: RngProvider = defaultPokerRng
): PokerActionResult {
  const actorIndex = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIndex === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc bàn Poker này.' };
  }

  const state = clonePokerState(prevState);
  const actor = state.players[actorIndex];

  switch (action.type) {
    case 'CHECK': {
      if (state.phase === 'showdown') {
        return { state: prevState, ok: false, error: 'Ván bài đã kết thúc, hãy chia ván mới.' };
      }
      if (state.currentPlayerIndex !== actorIndex || actor.folded || actor.allIn) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }
      const toCall = Math.max(0, state.currentBet - actor.streetBet);
      if (toCall > 0) {
        return {
          state: prevState,
          ok: false,
          error: `Cần Theo ${toCall} xu, Tố thêm hoặc Úp bài — không thể Xem!`,
        };
      }

      actor.hasActed = true;
      actor.lastActionLabel = 'Xem';
      state.turnCount += 1;
      addLog(state, '👀', `${actor.name} Xem bài (Check).`, rng, actor.id);

      advanceStreetOrShowdown(state, rng);
      return { state, ok: true };
    }

    case 'CALL': {
      if (state.phase === 'showdown') {
        return { state: prevState, ok: false, error: 'Ván bài đã kết thúc, hãy chia ván mới.' };
      }
      if (state.currentPlayerIndex !== actorIndex || actor.folded || actor.allIn) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }

      const toCall = Math.max(0, state.currentBet - actor.streetBet);
      const paid = Math.min(actor.chips, toCall);
      actor.chips -= paid;
      actor.streetBet += paid;
      actor.totalContributed += paid;
      state.pot += paid;
      actor.hasActed = true;
      state.turnCount += 1;

      if (actor.chips === 0 && paid > 0) {
        actor.allIn = true;
        actor.lastActionLabel = `Tất tay (${actor.streetBet})`;
        addLog(state, '🔥', `${actor.name} theo Tất tay ${paid} xu!`, rng, actor.id);
      } else if (paid === 0) {
        actor.lastActionLabel = 'Xem';
        addLog(state, '👀', `${actor.name} Xem bài.`, rng, actor.id);
      } else {
        actor.lastActionLabel = `Theo ${paid}`;
        addLog(state, '💰', `${actor.name} Theo ${paid} xu.`, rng, actor.id);
      }

      advanceStreetOrShowdown(state, rng);
      return { state, ok: true };
    }

    case 'RAISE': {
      if (state.phase === 'showdown') {
        return { state: prevState, ok: false, error: 'Ván bài đã kết thúc, hãy chia ván mới.' };
      }
      if (state.currentPlayerIndex !== actorIndex || actor.folded || actor.allIn) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }
      if (state.raisesThisStreet >= state.settings.maxRaisesPerStreet) {
        return {
          state: prevState,
          ok: false,
          error: 'Đã đạt giới hạn số lần tố vòng này — hãy Theo hoặc Tất tay!',
        };
      }

      const raiseAmount = Math.floor(action.amount);
      if (!Number.isFinite(raiseAmount) || raiseAmount < state.settings.minRaise) {
        return {
          state: prevState,
          ok: false,
          error: `Mức tố tối thiểu là ${state.settings.minRaise} xu.`,
        };
      }

      const toCall = Math.max(0, state.currentBet - actor.streetBet);
      const totalNeeded = toCall + raiseAmount;
      if (actor.chips < totalNeeded) {
        return {
          state: prevState,
          ok: false,
          error: 'Không đủ xu cho mức tố này — hãy giảm mức tố hoặc Tất tay!',
        };
      }

      actor.chips -= totalNeeded;
      actor.streetBet += totalNeeded;
      actor.totalContributed += totalNeeded;
      state.pot += totalNeeded;
      state.currentBet = actor.streetBet;
      state.raisesThisStreet += 1;
      state.turnCount += 1;

      if (actor.chips === 0) {
        actor.allIn = true;
      }

      for (const p of state.players) {
        if (p.id !== actor.id && !p.folded && !p.allIn) {
          p.hasActed = false;
        }
      }
      actor.hasActed = true;
      actor.lastActionLabel = actor.allIn
        ? `Tất tay (${actor.streetBet})`
        : `Tố +${raiseAmount}`;

      addLog(
        state,
        '💸',
        `${actor.name} Tố thêm +${raiseAmount} xu (cược vòng ${state.currentBet} xu)!`,
        rng,
        actor.id
      );

      advanceStreetOrShowdown(state, rng);
      return { state, ok: true };
    }

    case 'ALL_IN': {
      if (state.phase === 'showdown') {
        return { state: prevState, ok: false, error: 'Ván bài đã kết thúc, hãy chia ván mới.' };
      }
      if (state.currentPlayerIndex !== actorIndex || actor.folded || actor.allIn) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }
      if (actor.chips <= 0) {
        return { state: prevState, ok: false, error: 'Bạn đã hết xu để Tất tay.' };
      }

      const shove = actor.chips;
      actor.chips = 0;
      actor.streetBet += shove;
      actor.totalContributed += shove;
      state.pot += shove;
      actor.allIn = true;
      actor.hasActed = true;
      state.turnCount += 1;

      if (actor.streetBet > state.currentBet) {
        state.currentBet = actor.streetBet;
        for (const p of state.players) {
          if (p.id !== actor.id && !p.folded && !p.allIn) {
            p.hasActed = false;
          }
        }
      }

      actor.lastActionLabel = `Tất tay ${actor.streetBet}!`;
      addLog(
        state,
        '🔥',
        `${actor.name} TẤT TAY toàn bộ ${shove.toLocaleString('vi-VN')} xu!`,
        rng,
        actor.id
      );

      advanceStreetOrShowdown(state, rng);
      return { state, ok: true };
    }

    case 'FOLD': {
      if (state.phase === 'showdown') {
        return { state: prevState, ok: false, error: 'Ván bài đã kết thúc, hãy chia ván mới.' };
      }
      if (state.currentPlayerIndex !== actorIndex || actor.folded || actor.allIn) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }

      actor.folded = true;
      actor.hasActed = true;
      actor.lastActionLabel = 'Úp bài';
      state.turnCount += 1;
      addLog(state, '🙈', `${actor.name} đã Úp bài (Fold).`, rng, actor.id);

      advanceStreetOrShowdown(state, rng);
      return { state, ok: true };
    }

    case 'NEXT_HAND': {
      if (state.phase !== 'showdown') {
        return { state: prevState, ok: false, error: 'Ván hiện tại chưa kết thúc!' };
      }

      state.handNumber += 1;
      state.dealerIndex = (state.dealerIndex + 1) % state.players.length;
      dealNewHandIntoState(state, rng);
      return { state, ok: true };
    }

    case 'REMATCH': {
      for (const p of state.players) {
        p.chips = state.settings.startingChips;
        p.handsWon = 0;
        p.rebuys = 0;
      }
      state.handNumber = 1;
      state.dealerIndex = 0;
      state.logs = [];
      addLog(state, '🔄', `${actor.name} đã làm mới bàn Poker!`, rng, actor.id);
      dealNewHandIntoState(state, rng);
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
