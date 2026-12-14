import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_TAIXIU_SETTINGS,
  TAIXIU_BET_OPTIONS,
  type TaiXiuAction,
  type TaiXiuActionResult,
  type TaiXiuBetOption,
  type TaiXiuOutcomeKind,
  type TaiXiuPlayer,
  type TaiXiuSettings,
  type TaiXiuSettlement,
  type TaiXiuState,
} from './types.js';

let taiXiuLogCounter = 1;

const PAYOUT_BY_OPTION: Record<TaiXiuBetOption, number> = {
  tai: 1,
  xiu: 1,
  chan: 1,
  le: 1,
  triple: 10,
};

function addTaiXiuLog(
  state: TaiXiuState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `taixiu_log_${rng.now()}_${taiXiuLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

export function createEmptyTaiXiuBets(): Record<TaiXiuBetOption, number> {
  return { tai: 0, xiu: 0, chan: 0, le: 0, triple: 0 };
}

export function getTaiXiuTotalBet(bets: Record<TaiXiuBetOption, number>): number {
  return bets.tai + bets.xiu + bets.chan + bets.le + bets.triple;
}

export function isValidTaiXiuOption(value: unknown): value is TaiXiuBetOption {
  return (
    value === 'tai' ||
    value === 'xiu' ||
    value === 'chan' ||
    value === 'le' ||
    value === 'triple'
  );
}

export function evaluateTaiXiuDice(dice: readonly [number, number, number]): {
  sum: number;
  result: TaiXiuOutcomeKind;
  winningOptions: TaiXiuBetOption[];
} {
  const sum = dice[0] + dice[1] + dice[2];
  const isTriple = dice[0] === dice[1] && dice[1] === dice[2];

  if (isTriple) {
    return {
      sum,
      result: 'triple',
      winningOptions: ['triple'],
    };
  }

  const result: TaiXiuOutcomeKind = sum >= 11 ? 'tai' : 'xiu';
  const parity: TaiXiuBetOption = sum % 2 === 0 ? 'chan' : 'le';
  return {
    sum,
    result,
    winningOptions: [result, parity],
  };
}

function cloneTaiXiuState(state: TaiXiuState): TaiXiuState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      bets: { ...p.bets },
    })),
    lastDice: state.lastDice ? ([...state.lastDice] as [number, number, number]) : null,
    winningOptions: [...state.winningOptions],
    settlements: state.settlements.map((s) => ({ ...s })),
    history: state.history.map((h) => ({
      ...h,
      dice: [...h.dice] as [number, number, number],
    })),
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

function normalizeTaiXiuSettings(partial?: Partial<TaiXiuSettings>): TaiXiuSettings {
  const startingChips =
    typeof partial?.startingChips === 'number' && partial.startingChips >= 100
      ? Math.floor(partial.startingChips)
      : DEFAULT_TAIXIU_SETTINGS.startingChips;
  const minBet =
    typeof partial?.minBet === 'number' && partial.minBet >= 5
      ? Math.floor(partial.minBet)
      : DEFAULT_TAIXIU_SETTINGS.minBet;
  const maxBetPerOption =
    typeof partial?.maxBetPerOption === 'number' && partial.maxBetPerOption >= minBet
      ? Math.floor(partial.maxBetPerOption)
      : DEFAULT_TAIXIU_SETTINGS.maxBetPerOption;
  return { startingChips, minBet, maxBetPerOption };
}

export function getTaiXiuPlayer(
  state: TaiXiuState,
  playerId: string
): TaiXiuPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function rollDieClamped(rng: RngProvider): number {
  return Math.min(6, Math.max(1, Math.floor(rng.rollDie())));
}

function resolveTaiXiuRoll(state: TaiXiuState, rng: RngProvider): void {
  const dice: [number, number, number] = [
    rollDieClamped(rng),
    rollDieClamped(rng),
    rollDieClamped(rng),
  ];
  const { sum, result, winningOptions } = evaluateTaiXiuDice(dice);
  const winSet = new Set<TaiXiuBetOption>(winningOptions);

  state.lastDice = dice;
  state.lastSum = sum;
  state.lastResult = result;
  state.winningOptions = winningOptions;
  state.history = [
    { roundNumber: state.roundNumber, dice, sum, result },
    ...state.history,
  ].slice(0, 20);

  const settlements: TaiXiuSettlement[] = [];
  let bestDelta = -Infinity;
  let winnerId: string | null = null;

  for (const player of state.players) {
    let totalStaked = 0;
    let totalReturn = 0;

    for (const opt of ['tai', 'xiu', 'chan', 'le', 'triple'] as TaiXiuBetOption[]) {
      const stake = player.bets[opt] ?? 0;
      if (stake <= 0) continue;
      totalStaked += stake;
      if (winSet.has(opt)) {
        totalReturn += stake * (1 + PAYOUT_BY_OPTION[opt]);
      }
    }

    player.chips += totalReturn;
    const netDelta = totalReturn - totalStaked;
    player.lastDelta = netDelta;

    settlements.push({
      playerId: player.id,
      playerName: player.name,
      totalStaked,
      totalReturn,
      netDelta,
    });

    if (netDelta > bestDelta) {
      bestDelta = netDelta;
      winnerId = player.id;
    }
  }

  if (bestDelta > 0 && winnerId) {
    state.scores[winnerId] = (state.scores[winnerId] ?? 0) + 1;
  } else {
    const richest = [...state.players].sort((a, b) => b.chips - a.chips)[0];
    winnerId = richest?.id ?? null;
  }

  state.settlements = settlements;
  state.winnerId = winnerId;
  state.phase = 'round_over';

  const resultLabel =
    result === 'triple'
      ? `BỘ BA ${dice[0]}-${dice[1]}-${dice[2]} (×10!)`
      : result === 'tai'
      ? `TÀI ${sum} (${sum % 2 === 0 ? 'Chẵn' : 'Lẻ'})`
      : `XỈU ${sum} (${sum % 2 === 0 ? 'Chẵn' : 'Lẻ'})`;

  const winner = winnerId ? getTaiXiuPlayer(state, winnerId) : undefined;
  state.lastBanner =
    result === 'triple'
      ? `👑 ${resultLabel}`
      : bestDelta > 0 && winner
      ? `🎲 ${resultLabel} • ${winner.name} +${bestDelta} Xu!`
      : `🎲 ${resultLabel}`;

  state.lastEvent = `Ván #${state.roundNumber}: [${dice.join('-')}] = ${sum} → ${resultLabel}.`;
  addTaiXiuLog(state, '🎲', state.lastEvent, rng, winnerId ?? undefined);
}

export function createInitialTaiXiuState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<TaiXiuSettings>,
  rng: RngProvider = defaultRng
): TaiXiuState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu bàn Tài Xỉu 3D.');
  }

  const settings = normalizeTaiXiuSettings(partialSettings);
  const trimmed = playerInputs.slice(0, 4);

  const players: TaiXiuPlayer[] = trimmed.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    chips: settings.startingChips,
    bets: createEmptyTaiXiuBets(),
    ready: false,
    lastDelta: 0,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const state: TaiXiuState = {
    phase: 'betting',
    settings,
    players,
    roundNumber: 1,
    lastDice: null,
    lastSum: null,
    lastResult: null,
    winningOptions: [],
    settlements: [],
    history: [],
    scores,
    winnerId: null,
    lastEvent: 'Ván #1 Tài Xỉu 3D Hoàng Gia bắt đầu! Mời chọn cửa Tài / Xỉu / Chẵn / Lẻ / Bộ Ba.',
    lastBanner: null,
    logs: [],
  };

  addTaiXiuLog(state, '🎲', state.lastEvent, rng);
  return state;
}

export function applyTaiXiuAction(
  prevState: TaiXiuState,
  action: TaiXiuAction,
  rng: RngProvider = defaultRng
): TaiXiuActionResult {
  const actor = getTaiXiuPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'place_bet': {
      if (prevState.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Ván đã mở bát — hãy chuyển ván tiếp theo!' };
      }
      if (!isValidTaiXiuOption(action.option)) {
        return { state: prevState, ok: false, error: 'Cửa cược Tài Xỉu không hợp lệ!' };
      }
      if (!Number.isFinite(action.amount) || action.amount <= 0) {
        return { state: prevState, ok: false, error: 'Số Xu cược không hợp lệ!' };
      }
      const amt = Math.floor(action.amount);
      if (amt > actor.chips) {
        return { state: prevState, ok: false, error: 'Không đủ Xu để đặt cược!' };
      }
      const currentOptBet = actor.bets[action.option] ?? 0;
      if (currentOptBet + amt > prevState.settings.maxBetPerOption) {
        return {
          state: prevState,
          ok: false,
          error: `Tối đa ${prevState.settings.maxBetPerOption} Xu cho mỗi cửa!`,
        };
      }

      const next = cloneTaiXiuState(prevState);
      const nextActor = getTaiXiuPlayer(next, actor.id)!;
      nextActor.chips -= amt;
      nextActor.bets[action.option] = currentOptBet + amt;
      nextActor.ready = false;

      const meta = TAIXIU_BET_OPTIONS.find((o) => o.id === action.option);
      next.lastEvent = `${nextActor.name} đặt ${amt} Xu vào cửa ${meta?.name ?? action.option}.`;
      addTaiXiuLog(next, '💰', next.lastEvent, rng, nextActor.id);
      return { state: next, ok: true };
    }

    case 'clear_bets': {
      if (prevState.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Không thể hủy cược sau khi đã mở bát!' };
      }
      const total = getTaiXiuTotalBet(actor.bets);
      const next = cloneTaiXiuState(prevState);
      const nextActor = getTaiXiuPlayer(next, actor.id)!;
      nextActor.chips += total;
      nextActor.bets = createEmptyTaiXiuBets();
      nextActor.ready = false;
      next.lastEvent = `${nextActor.name} đã thu hồi ${total} Xu cược.`;
      return { state: next, ok: true };
    }

    case 'ready_roll': {
      if (prevState.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Bát xúc xắc đã mở rồi!' };
      }
      const total = getTaiXiuTotalBet(actor.bets);
      if (total <= 0 && actor.chips >= prevState.settings.minBet) {
        return { state: prevState, ok: false, error: 'Hãy đặt ít nhất 1 cửa trước khi mở bát!' };
      }

      const next = cloneTaiXiuState(prevState);
      const nextActor = getTaiXiuPlayer(next, actor.id)!;
      nextActor.ready = true;
      next.lastEvent = `${nextActor.name} đã chốt cược sẵn sàng lắc bát!`;

      if (next.players.every((p) => p.ready)) {
        resolveTaiXiuRoll(next, rng);
      }

      return { state: next, ok: true };
    }

    case 'next_round': {
      if (prevState.phase !== 'round_over') {
        return { state: prevState, ok: false, error: 'Hãy hoàn thành ván hiện tại trước!' };
      }

      const next = cloneTaiXiuState(prevState);
      next.phase = 'betting';
      next.roundNumber += 1;
      next.winningOptions = [];
      next.settlements = [];
      next.winnerId = null;
      next.lastBanner = null;

      const refilled: string[] = [];
      for (const p of next.players) {
        if (p.chips < next.settings.minBet) {
          p.chips = next.settings.startingChips;
          refilled.push(p.name);
        }
        p.bets = createEmptyTaiXiuBets();
        p.ready = false;
        p.lastDelta = 0;
      }

      if (refilled.length > 0) {
        addTaiXiuLog(
          next,
          '💰',
          `Tự động nạp lại ${next.settings.startingChips} Xu cho ${refilled.join(', ')}!`,
          rng
        );
      }

      next.lastEvent = `Ván #${next.roundNumber} bắt đầu! Mời đặt cửa Tài Xỉu.`;
      addTaiXiuLog(next, '🎲', next.lastEvent, rng, actor.id);
      return { state: next, ok: true };
    }

    case 'reset_game': {
      const next = cloneTaiXiuState(prevState);
      next.phase = 'betting';
      next.roundNumber = 1;
      next.lastDice = null;
      next.lastSum = null;
      next.lastResult = null;
      next.winningOptions = [];
      next.settlements = [];
      next.history = [];
      next.winnerId = null;
      next.lastBanner = null;
      for (const p of next.players) {
        p.chips = next.settings.startingChips;
        p.bets = createEmptyTaiXiuBets();
        p.ready = false;
        p.lastDelta = 0;
        next.scores[p.id] = 0;
      }
      next.lastEvent = `${actor.name} bắt đầu lại bàn Tài Xỉu 3D mới!`;
      addTaiXiuLog(next, '🔄', next.lastEvent, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
