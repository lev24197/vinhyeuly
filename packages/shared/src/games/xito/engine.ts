import {
  XITO_DECK,
  compareXiToHands,
  evaluateVisibleStudHand,
  evaluateXiToHand,
} from './rules.js';
import {
  DEFAULT_XITO_SETTINGS,
  type GameLogEntry,
  type RngProvider,
  type XiToAction,
  type XiToActionResult,
  type XiToHandEvaluation,
  type XiToPlayer,
  type XiToPlayerInput,
  type XiToSettings,
  type XiToState,
} from './types.js';

export const defaultXiToRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let xitoLogCounter = 1;

function addLog(
  state: XiToState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `xito_log_${rng.now()}_${xitoLogCounter++}`,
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

function cloneXiToState(state: XiToState): XiToState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      cards: [...p.cards],
    })),
    deck: [...state.deck],
    winnerIds: [...state.winnerIds],
    payouts: { ...state.payouts },
    handEvaluations: { ...state.handEvaluations },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getXiToCurrentPlayer(state: XiToState): XiToPlayer {
  return state.players[state.currentPlayerIndex];
}

export function getXiToPlayer(state: XiToState, playerId: string): XiToPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getXiToCallAmount(state: XiToState, playerId: string): number {
  const player = getXiToPlayer(state, playerId);
  if (!player) return 0;
  return Math.max(0, state.currentBet - player.streetBet);
}

function normalizeSettings(partial?: Partial<XiToSettings>): XiToSettings {
  const merged: XiToSettings = {
    ...DEFAULT_XITO_SETTINGS,
    ...partial,
  };
  const startingChips = Number.isFinite(merged.startingChips)
    ? Math.max(100, Math.floor(merged.startingChips))
    : DEFAULT_XITO_SETTINGS.startingChips;
  const ante = Number.isFinite(merged.ante)
    ? Math.max(5, Math.min(Math.floor(startingChips / 4), Math.floor(merged.ante)))
    : DEFAULT_XITO_SETTINGS.ante;
  const minRaise = Number.isFinite(merged.minRaise)
    ? Math.max(5, Math.floor(merged.minRaise))
    : DEFAULT_XITO_SETTINGS.minRaise;
  const maxRaisesPerStreet = Number.isFinite(merged.maxRaisesPerStreet)
    ? Math.max(1, Math.min(8, Math.floor(merged.maxRaisesPerStreet)))
    : DEFAULT_XITO_SETTINGS.maxRaisesPerStreet;

  return { startingChips, ante, minRaise, maxRaisesPerStreet };
}

/**
 * Picks the active (non-folded, non-all-in) player holding the strongest visible face-up board
 * (`cards.slice(1)`) to lead the current Stud betting street.
 */
function pickStreetLeaderIndex(players: ReadonlyArray<XiToPlayer>): number {
  let bestIdx = -1;
  let bestEval: XiToHandEvaluation | null = null;

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.folded || p.allIn) continue;
    const visEval = evaluateVisibleStudHand(p.cards.slice(1));
    if (bestIdx === -1 || (bestEval && compareXiToHands(visEval, bestEval) > 0)) {
      bestIdx = i;
      bestEval = visEval;
    }
  }
  return bestIdx;
}

function findNextPlayerToAct(
  players: ReadonlyArray<XiToPlayer>,
  fromIndex: number,
  currentBet: number
): number {
  const count = players.length;
  for (let offset = 1; offset <= count; offset++) {
    const idx = (fromIndex + offset) % count;
    const p = players[idx];
    if (!p.folded && !p.allIn && (!p.hasActed || p.streetBet < currentBet)) {
      return idx;
    }
  }
  return -1;
}

function settleFoldVictory(state: XiToState, survivor: XiToPlayer, rng: RngProvider): void {
  const won = state.pot;
  survivor.chips += won;
  survivor.handsWon += 1;
  state.phase = 'showdown';
  state.showdownByFold = true;
  state.winnerIds = [survivor.id];
  state.winnerId = survivor.id;
  state.payouts = { [survivor.id]: won };
  state.handEvaluations = {};
  state.winReason = `${survivor.name} thắng trọn gà ${won.toLocaleString('vi-VN')} xu (đối thủ đã úp bài)!`;
  addLog(state, '🏆', state.winReason, rng, survivor.id);
}

/**
 * Resolves 5-Card Stud Showdown using exact multi-street side-pot slicing across `totalContributed`.
 * Deals remaining cards up to 5 per active contender when an early All-In triggers runout.
 */
function settleShowdown(state: XiToState, rng: RngProvider): void {
  const contenders = state.players.filter((p) => !p.folded);
  if (contenders.length === 1) {
    settleFoldVictory(state, contenders[0], rng);
    return;
  }

  // Deal any remaining stud cards up to 5 for every contender (All-In runout!)
  for (const p of contenders) {
    while (p.cards.length < 5 && state.deck.length > 0) {
      p.cards.push(state.deck.shift()!);
    }
  }

  const evals: Record<string, XiToHandEvaluation> = {};
  for (const p of contenders) {
    evals[p.id] = evaluateXiToHand(p.cards);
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
      payouts[pool[0].id] = (payouts[pool[0].id] ?? 0) + slicePot;
      continue;
    }

    let bestPlayers: XiToPlayer[] = [pool[0]];
    for (let i = 1; i < pool.length; i++) {
      const cmp = compareXiToHands(evals[pool[i].id], evals[bestPlayers[0].id]);
      if (cmp > 0) {
        bestPlayers = [pool[i]];
      } else if (cmp === 0) {
        bestPlayers.push(pool[i]);
      }
    }

    const baseShare = Math.floor(slicePot / bestPlayers.length);
    let remainder = slicePot - baseShare * bestPlayers.length;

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

  let topPlayers: XiToPlayer[] = [contenders[0]];
  for (let i = 1; i < contenders.length; i++) {
    const cmp = compareXiToHands(evals[contenders[i].id], evals[topPlayers[0].id]);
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
  const mainAward = payouts[topPlayers[0].id] ?? 0;

  state.phase = 'showdown';
  state.showdownByFold = false;
  state.winnerIds = winnerIds;
  state.winnerId = winnerIds[0] ?? null;
  state.payouts = payouts;
  state.handEvaluations = evals;
  state.winReason = `${winnerNames} thắng ${mainAward.toLocaleString('vi-VN')} xu với ${topHand.shortBadge}!`;

  addLog(state, '🏆', state.winReason, rng, state.winnerId ?? undefined);
}

function advanceStreetOrShowdown(state: XiToState, rng: RngProvider): void {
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
      state.currentBet
    );
    if (nextIdx !== -1) {
      state.currentPlayerIndex = nextIdx;
      return;
    }
  }

  // Current street finished!
  if (state.phase === 'street_5') {
    settleShowdown(state, rng);
    return;
  }

  // If <= 1 player has chips remaining, run out all remaining stud cards straight to Showdown!
  if (canAct.length <= 1) {
    settleShowdown(state, rng);
    return;
  }

  // Deal 1 face-up card to every non-folded contender and advance street
  for (const p of contenders) {
    if (state.deck.length > 0) {
      p.cards.push(state.deck.shift()!);
    }
  }

  if (state.phase === 'street_2') {
    state.phase = 'street_3';
    addLog(state, '🃏', 'Chia lá bài ngửa thứ 3!', rng);
  } else if (state.phase === 'street_3') {
    state.phase = 'street_4';
    addLog(state, '🃏', 'Chia lá bài ngửa thứ 4!', rng);
  } else if (state.phase === 'street_4') {
    state.phase = 'street_5';
    addLog(state, '🃏', 'Chia lá bài cuối cùng (lá thứ 5)!', rng);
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

  const leaderIdx = pickStreetLeaderIndex(state.players);
  if (leaderIdx === -1) {
    settleShowdown(state, rng);
    return;
  }
  state.currentPlayerIndex = leaderIdx;
}

function dealNewHandIntoState(state: XiToState, rng: RngProvider): void {
  const { startingChips, ante } = state.settings;

  for (const p of state.players) {
    if (p.chips < ante) {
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

  const deck = shuffle(XITO_DECK, rng);
  let pot = 0;

  for (const p of state.players) {
    // cards[0] = face-down hole card (Tẩy), cards[1] = first face-up stud card
    p.cards = deck.splice(0, 2);
    const paid = Math.min(p.chips, ante);
    p.chips -= paid;
    p.streetBet = 0;
    p.totalContributed = paid;
    pot += paid;
    p.folded = false;
    p.allIn = p.chips === 0;
    p.hasActed = false;
    p.lastActionLabel = `Gà ${paid}`;
  }

  state.phase = 'street_2';
  state.deck = deck;
  state.pot = pot;
  state.currentBet = 0;
  state.raisesThisStreet = 0;
  state.turnCount = 0;
  state.showdownByFold = false;
  state.winnerIds = [];
  state.winnerId = null;
  state.payouts = {};
  state.handEvaluations = {};
  state.winReason = null;

  const leaderIdx = pickStreetLeaderIndex(state.players);
  if (leaderIdx === -1) {
    settleShowdown(state, rng);
    return;
  }

  state.currentPlayerIndex = leaderIdx;
  addLog(
    state,
    '♥️',
    `Ván ${state.handNumber} Xì Tố (Gà ${ante} xu): ${state.players[leaderIdx].name} bài ngửa lớn nhất đi trước!`,
    rng,
    state.players[leaderIdx].id
  );
}

export function createInitialXiToState(
  playerInputs: XiToPlayerInput[],
  partialSettings?: Partial<XiToSettings>,
  rng: RngProvider = defaultXiToRng
): XiToState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu bàn Xì Tố 5 Lá.');
  }

  const settings = normalizeSettings(partialSettings);
  const selected = playerInputs.slice(0, 4);

  const players: XiToPlayer[] = selected.map((p) => ({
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

  const state: XiToState = {
    phase: 'street_2',
    settings,
    players,
    deck: [],
    dealerIndex: 0,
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

export function applyXiToAction(
  prevState: XiToState,
  action: XiToAction,
  rng: RngProvider = defaultXiToRng
): XiToActionResult {
  const actorIndex = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIndex === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc bàn Xì Tố này.' };
  }

  const state = cloneXiToState(prevState);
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
      addLog(state, '👀', `${actor.name} Xem bài.`, rng, actor.id);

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
          error: 'Đã đạt giới hạn tố vòng này — hãy Theo hoặc Tất tay!',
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
      addLog(state, '🙈', `${actor.name} đã Úp bài.`, rng, actor.id);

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
      addLog(state, '🔄', `${actor.name} đã làm mới bàn Xì Tố 5 Lá!`, rng, actor.id);
      dealNewHandIntoState(state, rng);
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
