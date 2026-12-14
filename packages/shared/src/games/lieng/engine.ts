import { LIENG_DECK, compareLiengHands, evaluateLiengHand } from './rules.js';
import {
  DEFAULT_LIENG_SETTINGS,
  type GameLogEntry,
  type LiengAction,
  type LiengActionResult,
  type LiengHandEvaluation,
  type LiengPlayer,
  type LiengPlayerInput,
  type LiengSettings,
  type LiengState,
  type RngProvider,
} from './types.js';

export const defaultLiengRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let liengLogCounter = 1;

function addLog(
  state: LiengState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `lieng_log_${rng.now()}_${liengLogCounter++}`,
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

function cloneLiengState(state: LiengState): LiengState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      cards: [...p.cards],
    })),
    winnerIds: [...state.winnerIds],
    payouts: { ...state.payouts },
    handEvaluations: { ...state.handEvaluations },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getLiengCurrentPlayer(state: LiengState): LiengPlayer {
  return state.players[state.currentPlayerIndex];
}

export function getLiengPlayer(state: LiengState, playerId: string): LiengPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getLiengCallAmount(state: LiengState, playerId: string): number {
  const player = getLiengPlayer(state, playerId);
  if (!player) return 0;
  return Math.max(0, state.currentBet - player.currentBet);
}

function normalizeSettings(partial?: Partial<LiengSettings>): LiengSettings {
  const merged: LiengSettings = {
    ...DEFAULT_LIENG_SETTINGS,
    ...partial,
  };
  const startingChips = Number.isFinite(merged.startingChips)
    ? Math.max(100, Math.floor(merged.startingChips))
    : DEFAULT_LIENG_SETTINGS.startingChips;
  const ante = Number.isFinite(merged.ante)
    ? Math.max(5, Math.min(startingChips, Math.floor(merged.ante)))
    : DEFAULT_LIENG_SETTINGS.ante;
  const minRaise = Number.isFinite(merged.minRaise)
    ? Math.max(5, Math.floor(merged.minRaise))
    : DEFAULT_LIENG_SETTINGS.minRaise;
  const maxRaisesPerHand = Number.isFinite(merged.maxRaisesPerHand)
    ? Math.max(1, Math.min(10, Math.floor(merged.maxRaisesPerHand)))
    : DEFAULT_LIENG_SETTINGS.maxRaisesPerHand;

  return { startingChips, ante, minRaise, maxRaisesPerHand };
}

function findNextActivePlayerIndex(
  players: ReadonlyArray<LiengPlayer>,
  fromIndex: number,
  currentBet: number
): number {
  const count = players.length;
  for (let offset = 1; offset <= count; offset++) {
    const idx = (fromIndex + offset) % count;
    const p = players[idx];
    if (!p.folded && !p.allIn && (!p.hasActed || p.currentBet < currentBet)) {
      return idx;
    }
  }
  return -1;
}

function settleFoldVictory(state: LiengState, survivor: LiengPlayer, rng: RngProvider): void {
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
 * Resolves showdown with exact side-pot slicing so unequal all-ins are always
 * settled fairly and total chip conservation holds strictly.
 */
function settleShowdown(state: LiengState, rng: RngProvider): void {
  const contenders = state.players.filter((p) => !p.folded);
  if (contenders.length === 1) {
    settleFoldVictory(state, contenders[0], rng);
    return;
  }

  const evals: Record<string, LiengHandEvaluation> = {};
  for (const p of contenders) {
    evals[p.id] = evaluateLiengHand(p.cards);
  }

  // Build unique ascending bet levels across all players who put chips into the pot
  const betLevels = Array.from(
    new Set(state.players.filter((p) => p.currentBet > 0).map((p) => p.currentBet))
  ).sort((a, b) => a - b);

  const payouts: Record<string, number> = {};
  let prevLevel = 0;

  for (const level of betLevels) {
    const slice = level - prevLevel;
    const contributorsCount = state.players.filter((p) => p.currentBet >= level).length;
    const slicePot = slice * contributorsCount;
    prevLevel = level;

    if (slicePot <= 0) continue;

    const eligible = contenders.filter((p) => p.currentBet >= level);
    const pool = eligible.length > 0 ? eligible : contenders;

    if (pool.length === 1) {
      // Uncalled excess bet refunded directly to that player
      payouts[pool[0].id] = (payouts[pool[0].id] ?? 0) + slicePot;
      continue;
    }

    // Find best hand(s) among eligible contenders for this pot slice
    let bestPlayers: LiengPlayer[] = [pool[0]];
    for (let i = 1; i < pool.length; i++) {
      const cmp = compareLiengHands(evals[pool[i].id], evals[bestPlayers[0].id]);
      if (cmp > 0) {
        bestPlayers = [pool[i]];
      } else if (cmp === 0) {
        bestPlayers.push(pool[i]);
      }
    }

    const baseShare = Math.floor(slicePot / bestPlayers.length);
    let remainder = slicePot - baseShare * bestPlayers.length;

    // Order tie winners clockwise from dealer for deterministic odd-chip distribution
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

  // Credit payouts to player chip stacks
  for (const p of state.players) {
    const won = payouts[p.id] ?? 0;
    if (won > 0) {
      p.chips += won;
    }
  }

  // Identify main hand winner(s): best hand overall among all non-folded contenders
  let topPlayers: LiengPlayer[] = [contenders[0]];
  for (let i = 1; i < contenders.length; i++) {
    const cmp = compareLiengHands(evals[contenders[i].id], evals[topPlayers[0].id]);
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

  addLog(state, '🃏', state.winReason, rng, state.winnerId ?? undefined);
}

function advanceBettingOrShowdown(state: LiengState, rng: RngProvider): void {
  const contenders = state.players.filter((p) => !p.folded);
  if (contenders.length <= 1) {
    settleFoldVictory(state, contenders[0], rng);
    return;
  }

  const canAct = contenders.filter((p) => !p.allIn);
  if (canAct.length === 0) {
    settleShowdown(state, rng);
    return;
  }

  // If only 1 player still has chips left and they have already matched the highest bet, go straight to showdown
  if (canAct.length === 1 && canAct[0].currentBet >= state.currentBet) {
    settleShowdown(state, rng);
    return;
  }

  const allSettled = canAct.every((p) => p.hasActed && p.currentBet === state.currentBet);
  if (allSettled) {
    settleShowdown(state, rng);
    return;
  }

  const nextIdx = findNextActivePlayerIndex(
    state.players,
    state.currentPlayerIndex,
    state.currentBet
  );
  if (nextIdx === -1) {
    settleShowdown(state, rng);
    return;
  }

  state.currentPlayerIndex = nextIdx;
}

function dealHandIntoState(state: LiengState, rng: RngProvider): void {
  const { startingChips, ante } = state.settings;

  // Auto-rebuy any busted player so couples can keep playing continuously
  for (const p of state.players) {
    if (p.chips < ante) {
      p.chips = startingChips;
      p.rebuys += 1;
      addLog(
        state,
        '💖',
        `${p.name} hết xu — được tiếp sức ${startingChips.toLocaleString('vi-VN')} xu để chơi tiếp!`,
        rng,
        p.id
      );
    }
  }

  const deck = shuffle(LIENG_DECK, rng);
  let pot = 0;
  let maxAntePaid = 0;

  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    p.cards = deck.slice(i * 3, i * 3 + 3);
    const paid = Math.min(p.chips, ante);
    p.chips -= paid;
    p.currentBet = paid;
    pot += paid;
    if (paid > maxAntePaid) maxAntePaid = paid;
    p.folded = false;
    p.allIn = p.chips === 0;
    p.hasActed = false;
    p.lastActionLabel = `Gà ${paid}`;
  }

  state.phase = 'betting';
  state.pot = pot;
  state.currentBet = maxAntePaid;
  state.raisesCount = 0;
  state.turnCount = 0;
  state.showdownByFold = false;
  state.winnerIds = [];
  state.winnerId = null;
  state.payouts = {};
  state.handEvaluations = {};
  state.winReason = null;

  const firstIdx = findNextActivePlayerIndex(state.players, state.dealerIndex, state.currentBet);
  if (firstIdx === -1) {
    settleShowdown(state, rng);
    return;
  }

  state.currentPlayerIndex = firstIdx;
  addLog(
    state,
    '🃏',
    `Ván ${state.handNumber} bắt đầu (Gà ${ante} xu). ${state.players[firstIdx].name} hành động trước!`,
    rng,
    state.players[firstIdx].id
  );
}

export function createInitialLiengState(
  playerInputs: LiengPlayerInput[],
  partialSettings?: Partial<LiengSettings>,
  rng: RngProvider = defaultLiengRng
): LiengState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Liêng.');
  }

  const settings = normalizeSettings(partialSettings);
  const selected = playerInputs.slice(0, 4);

  const players: LiengPlayer[] = selected.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    chips: settings.startingChips,
    cards: [],
    currentBet: 0,
    folded: false,
    allIn: false,
    hasActed: false,
    lastActionLabel: null,
    handsWon: 0,
    rebuys: 0,
  }));

  const state: LiengState = {
    phase: 'betting',
    settings,
    players,
    dealerIndex: 0,
    currentPlayerIndex: 0,
    handNumber: 1,
    turnCount: 0,
    pot: 0,
    currentBet: 0,
    raisesCount: 0,
    showdownByFold: false,
    winnerIds: [],
    payouts: {},
    handEvaluations: {},
    winnerId: null,
    winReason: null,
    logs: [],
  };

  dealHandIntoState(state, rng);
  return state;
}

export function applyLiengAction(
  prevState: LiengState,
  action: LiengAction,
  rng: RngProvider = defaultLiengRng
): LiengActionResult {
  const actorIndex = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIndex === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc bàn Liêng này.' };
  }

  const state = cloneLiengState(prevState);
  const actor = state.players[actorIndex];

  switch (action.type) {
    case 'FOLD': {
      if (state.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Ván bài đã kết thúc, hãy chia ván tiếp theo.' };
      }
      if (state.currentPlayerIndex !== actorIndex || actor.folded || actor.allIn) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }

      actor.folded = true;
      actor.hasActed = true;
      actor.lastActionLabel = 'Úp bài';
      state.turnCount += 1;
      addLog(state, '🙈', `${actor.name} đã úp bài.`, rng, actor.id);

      advanceBettingOrShowdown(state, rng);
      return { state, ok: true };
    }

    case 'CALL': {
      if (state.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Ván bài đã kết thúc, hãy chia ván tiếp theo.' };
      }
      if (state.currentPlayerIndex !== actorIndex || actor.folded || actor.allIn) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }

      const toCall = Math.max(0, state.currentBet - actor.currentBet);
      const paid = Math.min(actor.chips, toCall);
      actor.chips -= paid;
      actor.currentBet += paid;
      state.pot += paid;
      actor.hasActed = true;
      state.turnCount += 1;

      if (actor.chips === 0 && paid > 0) {
        actor.allIn = true;
        actor.lastActionLabel = `Tất tay (${actor.currentBet})`;
        addLog(state, '🔥', `${actor.name} theo tất tay ${paid} xu!`, rng, actor.id);
      } else if (paid === 0) {
        actor.lastActionLabel = 'Xem bài';
        addLog(state, '👀', `${actor.name} xem bài (không tố thêm).`, rng, actor.id);
      } else {
        actor.lastActionLabel = `Theo ${paid}`;
        addLog(state, '🪙', `${actor.name} theo ${paid} xu.`, rng, actor.id);
      }

      advanceBettingOrShowdown(state, rng);
      return { state, ok: true };
    }

    case 'RAISE': {
      if (state.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Ván bài đã kết thúc, hãy chia ván tiếp theo.' };
      }
      if (state.currentPlayerIndex !== actorIndex || actor.folded || actor.allIn) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }
      if (state.raisesCount >= state.settings.maxRaisesPerHand) {
        return {
          state: prevState,
          ok: false,
          error: 'Đã hết lượt tố trong ván này — hãy Theo hoặc Tất tay!',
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

      const toCall = Math.max(0, state.currentBet - actor.currentBet);
      const totalNeeded = toCall + raiseAmount;
      if (actor.chips < totalNeeded) {
        return {
          state: prevState,
          ok: false,
          error: 'Bạn không đủ xu để tố mức này — hãy giảm mức tố hoặc chọn Tất tay!',
        };
      }

      actor.chips -= totalNeeded;
      actor.currentBet += totalNeeded;
      state.pot += totalNeeded;
      state.currentBet = actor.currentBet;
      state.raisesCount += 1;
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
        ? `Tất tay (${actor.currentBet})`
        : `Tố +${raiseAmount}`;

      addLog(
        state,
        '💸',
        `${actor.name} tố thêm +${raiseAmount} xu (tổng cược ${state.currentBet} xu)!`,
        rng,
        actor.id
      );

      advanceBettingOrShowdown(state, rng);
      return { state, ok: true };
    }

    case 'ALL_IN': {
      if (state.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Ván bài đã kết thúc, hãy chia ván tiếp theo.' };
      }
      if (state.currentPlayerIndex !== actorIndex || actor.folded || actor.allIn) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }
      if (actor.chips <= 0) {
        return { state: prevState, ok: false, error: 'Bạn đã hết xu để tất tay.' };
      }

      const shove = actor.chips;
      actor.chips = 0;
      actor.currentBet += shove;
      state.pot += shove;
      actor.allIn = true;
      actor.hasActed = true;
      state.turnCount += 1;

      if (actor.currentBet > state.currentBet) {
        state.currentBet = actor.currentBet;
        for (const p of state.players) {
          if (p.id !== actor.id && !p.folded && !p.allIn) {
            p.hasActed = false;
          }
        }
      }

      actor.lastActionLabel = `Tất tay ${actor.currentBet}!`;
      addLog(
        state,
        '🔥',
        `${actor.name} TẤT TAY toàn bộ ${shove.toLocaleString('vi-VN')} xu!`,
        rng,
        actor.id
      );

      advanceBettingOrShowdown(state, rng);
      return { state, ok: true };
    }

    case 'NEXT_HAND': {
      if (state.phase !== 'showdown') {
        return { state: prevState, ok: false, error: 'Ván hiện tại chưa kết thúc!' };
      }

      state.handNumber += 1;
      state.dealerIndex = (state.dealerIndex + 1) % state.players.length;
      dealHandIntoState(state, rng);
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
      addLog(state, '🔄', `${actor.name} đã mở bàn Liêng mới (làm mới xu & tỉ số)!`, rng, actor.id);
      dealHandIntoState(state, rng);
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
