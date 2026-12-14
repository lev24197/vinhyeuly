import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  BAUCUA_SYMBOLS,
  DEFAULT_BAUCUA_SETTINGS,
  type BauCuaAction,
  type BauCuaActionResult,
  type BauCuaPlayer,
  type BauCuaSettings,
  type BauCuaSettlement,
  type BauCuaState,
  type BauCuaSymbol,
} from './types.js';

let bauCuaLogCounter = 1;

function addBauCuaLog(
  state: BauCuaState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `baucua_log_${rng.now()}_${bauCuaLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

export function createEmptyBauCuaBets(): Record<BauCuaSymbol, number> {
  return { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
}

export function getBauCuaTotalBet(bets: Record<BauCuaSymbol, number>): number {
  return bets[0] + bets[1] + bets[2] + bets[3] + bets[4] + bets[5];
}

export function isValidBauCuaSymbol(value: unknown): value is BauCuaSymbol {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 5;
}

function cloneBauCuaState(state: BauCuaState): BauCuaState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      bets: { ...p.bets },
    })),
    lastDice: state.lastDice ? [...state.lastDice] as [BauCuaSymbol, BauCuaSymbol, BauCuaSymbol] : null,
    settlements: state.settlements.map((s) => ({ ...s })),
    history: state.history.map((h) => ({
      roundNumber: h.roundNumber,
      dice: [...h.dice] as [BauCuaSymbol, BauCuaSymbol, BauCuaSymbol],
    })),
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

function normalizeBauCuaSettings(partial?: Partial<BauCuaSettings>): BauCuaSettings {
  const startingChips =
    typeof partial?.startingChips === 'number' && partial.startingChips >= 100
      ? Math.floor(partial.startingChips)
      : DEFAULT_BAUCUA_SETTINGS.startingChips;
  const minBet =
    typeof partial?.minBet === 'number' && partial.minBet >= 5
      ? Math.floor(partial.minBet)
      : DEFAULT_BAUCUA_SETTINGS.minBet;
  const maxBetPerDoor =
    typeof partial?.maxBetPerDoor === 'number' && partial.maxBetPerDoor >= minBet
      ? Math.floor(partial.maxBetPerDoor)
      : DEFAULT_BAUCUA_SETTINGS.maxBetPerDoor;
  return { startingChips, minBet, maxBetPerDoor };
}

export function getBauCuaPlayer(
  state: BauCuaState,
  playerId: string
): BauCuaPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function rollBauCuaSymbol(rng: RngProvider): BauCuaSymbol {
  const face = Math.min(6, Math.max(1, Math.floor(rng.rollDie())));
  return (face - 1) as BauCuaSymbol;
}

function resolveBauCuaShake(state: BauCuaState, rng: RngProvider): void {
  const dice: [BauCuaSymbol, BauCuaSymbol, BauCuaSymbol] = [
    rollBauCuaSymbol(rng),
    rollBauCuaSymbol(rng),
    rollBauCuaSymbol(rng),
  ];
  state.lastDice = dice;
  state.history = [{ roundNumber: state.roundNumber, dice }, ...state.history].slice(0, 12);

  const counts: Record<BauCuaSymbol, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const sym of dice) {
    counts[sym] += 1;
  }

  const settlements: BauCuaSettlement[] = [];
  let bestDelta = -Infinity;
  let winnerId: string | null = null;

  for (const player of state.players) {
    let totalStaked = 0;
    let totalReturn = 0;
    let matchedHits = 0;

    for (const sym of [0, 1, 2, 3, 4, 5] as BauCuaSymbol[]) {
      const stake = player.bets[sym] ?? 0;
      if (stake <= 0) continue;
      totalStaked += stake;
      const hitCount = counts[sym];
      if (hitCount > 0) {
        // Return original stake + 1x/2x/3x matching payout
        totalReturn += stake * (1 + hitCount);
        matchedHits += hitCount;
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
      matchedHits,
    });

    if (netDelta > bestDelta) {
      bestDelta = netDelta;
      winnerId = player.id;
    }
  }

  if (bestDelta > 0 && winnerId) {
    state.scores[winnerId] = (state.scores[winnerId] ?? 0) + 1;
  } else {
    // Fallback to richest player if nobody profited this round
    const richest = [...state.players].sort((a, b) => b.chips - a.chips)[0];
    winnerId = richest?.id ?? null;
  }

  state.settlements = settlements;
  state.winnerId = winnerId;
  state.phase = 'round_over';

  const diceLabel = dice.map((s) => `${BAUCUA_SYMBOLS[s].emoji} ${BAUCUA_SYMBOLS[s].name}`).join(' • ');
  const isTriple = dice[0] === dice[1] && dice[1] === dice[2];
  const winner = winnerId ? getBauCuaPlayer(state, winnerId) : undefined;

  if (isTriple) {
    state.lastBanner = `🔥 TAM CÙNG ${BAUCUA_SYMBOLS[dice[0]].name.toUpperCase()} x3!`;
  } else if (bestDelta > 0 && winner) {
    state.lastBanner = `🎉 ${winner.name} thắng lớn +${bestDelta} Xu!`;
  } else {
    state.lastBanner = `🎲 Kết quả: ${diceLabel}`;
  }

  state.lastEvent = `Ván #${state.roundNumber}: ${diceLabel}${
    bestDelta > 0 && winner ? ` — ${winner.name} +${bestDelta} Xu!` : ''
  }`;
  addBauCuaLog(state, '🎲', state.lastEvent, rng, winnerId ?? undefined);
}

export function createInitialBauCuaState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<BauCuaSettings>,
  rng: RngProvider = defaultRng
): BauCuaState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Bầu Cua Tôm Cá.');
  }

  const settings = normalizeBauCuaSettings(partialSettings);
  const trimmed = playerInputs.slice(0, 4);

  const players: BauCuaPlayer[] = trimmed.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    chips: settings.startingChips,
    bets: createEmptyBauCuaBets(),
    ready: false,
    lastDelta: 0,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const state: BauCuaState = {
    phase: 'betting',
    settings,
    players,
    roundNumber: 1,
    lastDice: null,
    settlements: [],
    history: [],
    scores,
    winnerId: null,
    lastEvent: 'Ván #1 Bầu Cua Tôm Cá 3D bắt đầu! Mời mọi người đặt cửa và sẵn sàng lắc đĩa.',
    lastBanner: null,
    logs: [],
  };

  addBauCuaLog(state, '🦀', state.lastEvent, rng);
  return state;
}

export function applyBauCuaAction(
  prevState: BauCuaState,
  action: BauCuaAction,
  rng: RngProvider = defaultRng
): BauCuaActionResult {
  const actor = getBauCuaPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'place_bet': {
      if (prevState.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Ván đã lắc xong — hãy chuyển sang ván mới!' };
      }
      if (!isValidBauCuaSymbol(action.symbol)) {
        return { state: prevState, ok: false, error: 'Cửa đặt Bầu Cua không hợp lệ!' };
      }
      if (!Number.isFinite(action.amount) || action.amount <= 0) {
        return { state: prevState, ok: false, error: 'Số Xu cược không hợp lệ!' };
      }
      const amt = Math.floor(action.amount);
      if (amt > actor.chips) {
        return { state: prevState, ok: false, error: 'Không đủ Xu để đặt thêm cửa này!' };
      }
      const currentDoorBet = actor.bets[action.symbol] ?? 0;
      if (currentDoorBet + amt > prevState.settings.maxBetPerDoor) {
        return {
          state: prevState,
          ok: false,
          error: `Tối đa ${prevState.settings.maxBetPerDoor} Xu cho mỗi cửa!`,
        };
      }

      const next = cloneBauCuaState(prevState);
      const nextActor = getBauCuaPlayer(next, actor.id)!;
      nextActor.chips -= amt;
      nextActor.bets[action.symbol] = currentDoorBet + amt;
      nextActor.ready = false;

      const symMeta = BAUCUA_SYMBOLS[action.symbol];
      next.lastEvent = `${nextActor.name} đặt ${amt} Xu vào cửa ${symMeta.emoji} ${symMeta.name}.`;
      addBauCuaLog(next, symMeta.emoji, next.lastEvent, rng, nextActor.id);
      return { state: next, ok: true };
    }

    case 'clear_bets': {
      if (prevState.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Không thể hủy cược sau khi đã lắc!' };
      }
      const total = getBauCuaTotalBet(actor.bets);
      const next = cloneBauCuaState(prevState);
      const nextActor = getBauCuaPlayer(next, actor.id)!;
      nextActor.chips += total;
      nextActor.bets = createEmptyBauCuaBets();
      nextActor.ready = false;
      next.lastEvent = `${nextActor.name} đã thu hồi ${total} Xu cược.`;
      return { state: next, ok: true };
    }

    case 'ready_roll': {
      if (prevState.phase !== 'betting') {
        return { state: prevState, ok: false, error: 'Đĩa Bầu Cua đã mở rồi!' };
      }
      const totalBet = getBauCuaTotalBet(actor.bets);
      if (totalBet <= 0 && actor.chips >= prevState.settings.minBet) {
        return { state: prevState, ok: false, error: 'Hãy đặt ít nhất 1 cửa trước khi lắc đĩa!' };
      }

      const next = cloneBauCuaState(prevState);
      const nextActor = getBauCuaPlayer(next, actor.id)!;
      nextActor.ready = true;
      next.lastEvent = `${nextActor.name} đã chốt cược và sẵn sàng lắc đĩa!`;

      if (next.players.every((p) => p.ready)) {
        resolveBauCuaShake(next, rng);
      }

      return { state: next, ok: true };
    }

    case 'next_round': {
      if (prevState.phase !== 'round_over') {
        return { state: prevState, ok: false, error: 'Hãy hoàn thành ván hiện tại trước!' };
      }

      const next = cloneBauCuaState(prevState);
      next.phase = 'betting';
      next.roundNumber += 1;
      next.settlements = [];
      next.winnerId = null;
      next.lastBanner = null;

      const refilled: string[] = [];
      for (const p of next.players) {
        if (p.chips < next.settings.minBet) {
          p.chips = next.settings.startingChips;
          refilled.push(p.name);
        }
        p.bets = createEmptyBauCuaBets();
        p.ready = false;
        p.lastDelta = 0;
      }

      if (refilled.length > 0) {
        addBauCuaLog(
          next,
          '💰',
          `Tự động nạp lại ${next.settings.startingChips} Xu cho ${refilled.join(', ')}!`,
          rng
        );
      }

      next.lastEvent = `Ván #${next.roundNumber} bắt đầu! Mời đặt cửa Bầu Cua.`;
      addBauCuaLog(next, '🦀', next.lastEvent, rng, actor.id);
      return { state: next, ok: true };
    }

    case 'reset_game': {
      const next = cloneBauCuaState(prevState);
      next.phase = 'betting';
      next.roundNumber = 1;
      next.lastDice = null;
      next.settlements = [];
      next.history = [];
      next.winnerId = null;
      next.lastBanner = null;
      for (const p of next.players) {
        p.chips = next.settings.startingChips;
        p.bets = createEmptyBauCuaBets();
        p.ready = false;
        p.lastDelta = 0;
        next.scores[p.id] = 0;
      }
      next.lastEvent = `${actor.name} bắt đầu lại bàn Bầu Cua mới!`;
      addBauCuaLog(next, '🔄', next.lastEvent, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
