import type { GameLogEntry } from '../monopoly/types.js';
import {
  autoArrangeMauBinh,
  checkMauBinhNatural,
  evaluateMauBinhArrangement,
  scoreMauBinhPairwise,
} from './rules.js';
import {
  DEFAULT_MAUBINH_SETTINGS,
  type MauBinhAction,
  type MauBinhActionResult,
  type MauBinhPairwiseResult,
  type MauBinhPlayer,
  type MauBinhPlayerInput,
  type MauBinhRngProvider,
  type MauBinhRoundResult,
  type MauBinhSettings,
  type MauBinhState,
} from './types.js';

const defaultMauBinhRng: MauBinhRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let mauBinhLogCounter = 1;

function addLog(
  state: MauBinhState,
  emoji: string,
  message: string,
  rng: MauBinhRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `mb_log_${rng.now()}_${mauBinhLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffleDeck(rng: MauBinhRngProvider): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cloneState(state: MauBinhState): MauBinhState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      cards: [...p.cards],
      natural: p.natural ? { ...p.natural } : null,
    })),
    pairwiseResults: state.pairwiseResults.map((pr) => ({
      ...pr,
      chiComparisons: pr.chiComparisons.map((cc) => ({ ...cc })),
    })),
    roundResults: state.roundResults.map((rr) => ({
      ...rr,
      natural: rr.natural ? { ...rr.natural } : null,
    })),
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

export function getMauBinhPlayer(
  state: MauBinhState,
  playerId: string
): MauBinhPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function dealFreshRound(
  basePlayers: Array<{
    id: string;
    name: string;
    avatarId: string;
    color: string;
    isBot: boolean;
  }>,
  settings: MauBinhSettings,
  round: number,
  existingScores: Record<string, number>,
  existingLogs: GameLogEntry[],
  rng: MauBinhRngProvider
): MauBinhState {
  const deck = shuffleDeck(rng);
  const scores: Record<string, number> = { ...existingScores };

  const players: MauBinhPlayer[] = basePlayers.map((p, idx) => {
    if (scores[p.id] === undefined) scores[p.id] = 0;
    // Sort ascending so [0..2] has lower cards (Chi Đầu) and [8..12] has higher cards (Chi Cuối)
    const cards = deck.slice(idx * 13, (idx + 1) * 13).sort((a, b) => a - b);
    const natural = settings.naturalEnabled ? checkMauBinhNatural(cards) : null;
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
      cards,
      confirmed: false,
      autoArranged: false,
      natural,
    };
  });

  const state: MauBinhState = {
    phase: 'arranging',
    settings: { ...settings },
    players,
    round,
    turnCount: 1,
    lastBanner: null,
    winnerId: null,
    winReason: null,
    pairwiseResults: [],
    roundResults: [],
    scores,
    logs: [...existingLogs],
  };

  addLog(
    state,
    '🀄',
    `Vòng ${round} Mậu Binh bắt đầu! Mỗi người xếp 13 lá thành 3 chi (Đầu 3 • Giữa 5 • Cuối 5).`,
    rng
  );
  return state;
}

export function createInitialMauBinhState(
  playerInputs: MauBinhPlayerInput[],
  partialSettings?: Partial<MauBinhSettings>,
  rng: MauBinhRngProvider = defaultMauBinhRng
): MauBinhState {
  if (playerInputs.length < 2 || playerInputs.length > 4) {
    throw new Error('Mậu Binh hỗ trợ từ 2 đến 4 người chơi.');
  }

  const settings: MauBinhSettings = {
    ...DEFAULT_MAUBINH_SETTINGS,
    ...partialSettings,
  };

  const basePlayers = playerInputs.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
  }));

  const scores: Record<string, number> = {};
  for (const p of basePlayers) scores[p.id] = 0;

  return dealFreshRound(basePlayers, settings, 1, scores, [], rng);
}

function runShowdown(state: MauBinhState, rng: MauBinhRngProvider): void {
  const evals = state.players.map((p) =>
    evaluateMauBinhArrangement(p.cards, state.settings.naturalEnabled)
  );

  const deltaMap: Record<string, number> = {};
  const scoopMap: Record<string, number> = {};
  for (const p of state.players) {
    deltaMap[p.id] = 0;
    scoopMap[p.id] = 0;
  }

  const pairwiseResults: MauBinhPairwiseResult[] = [];
  let anyNatural = false;
  let anyScoop = false;

  for (let i = 0; i < state.players.length; i++) {
    for (let j = i + 1; j < state.players.length; j++) {
      const pA = state.players[i];
      const pB = state.players[j];
      const pr = scoreMauBinhPairwise(pA.id, evals[i], pB.id, evals[j]);
      pairwiseResults.push(pr);

      deltaMap[pA.id] += pr.deltaA;
      deltaMap[pB.id] += pr.deltaB;

      if (pr.naturalWinnerId) anyNatural = true;
      if (pr.scoopedBy) {
        anyScoop = true;
        scoopMap[pr.scoopedBy] = (scoopMap[pr.scoopedBy] ?? 0) + 1;
      }
    }
  }

  const roundResults: MauBinhRoundResult[] = state.players.map((p, idx) => {
    const deltaChi = deltaMap[p.id] ?? 0;
    state.scores[p.id] = (state.scores[p.id] ?? 0) + deltaChi;
    const ev = evals[idx];
    return {
      playerId: p.id,
      deltaChi,
      totalScore: state.scores[p.id],
      isBinhLung: ev.isBinhLung && !ev.natural,
      natural: ev.natural,
      scoopedCount: scoopMap[p.id] ?? 0,
      frontLabel: ev.front.label,
      middleLabel: ev.middle.label,
      backLabel: ev.back.label,
    };
  });

  roundResults.sort((a, b) => b.deltaChi - a.deltaChi);

  const top = roundResults[0];
  const winnerId = top && top.deltaChi > 0 ? top.playerId : null;
  const winner = winnerId ? state.players.find((p) => p.id === winnerId) : undefined;

  state.phase = 'showdown';
  state.pairwiseResults = pairwiseResults;
  state.roundResults = roundResults;
  state.winnerId = winnerId;

  if (anyNatural) {
    state.lastBanner = '👑 MẬU BINH TỚI TRẮNG!';
  } else if (anyScoop) {
    state.lastBanner = '🔥 SẬP 3 CHI!';
  } else {
    state.lastBanner = '⚔️ SO BÀI 3 CHI!';
  }

  if (winner && top) {
    state.winReason = top.natural
      ? `👑 ${winner.name} Mậu Binh (${top.natural.label}) thắng +${top.deltaChi} chi!`
      : top.scoopedCount > 0
      ? `🔥 ${winner.name} Sập 3 Chi ngoạn mục (+${top.deltaChi} chi)!`
      : `🏆 ${winner.name} thắng Vòng ${state.round} (+${top.deltaChi} chi)!`;
  } else {
    state.winReason = `🤝 Vòng ${state.round} so bài hòa chi!`;
  }

  addLog(state, '⚔️', state.winReason, rng, winnerId ?? undefined);
}

export function applyMauBinhAction(
  prevState: MauBinhState,
  action: MauBinhAction,
  rng: MauBinhRngProvider = defaultMauBinhRng
): MauBinhActionResult {
  if (action.type === 'REMATCH') {
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }
    const basePlayers = prevState.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
    }));
    const resetScores: Record<string, number> = {};
    for (const p of basePlayers) resetScores[p.id] = 0;

    return {
      state: dealFreshRound(basePlayers, prevState.settings, 1, resetScores, [], rng),
      ok: true,
    };
  }

  if (action.type === 'NEXT_ROUND') {
    if (prevState.phase !== 'showdown') {
      return { state: prevState, ok: false, error: 'Vòng chơi hiện tại chưa so bài xong.' };
    }
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }

    const basePlayers = prevState.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
    }));

    return {
      state: dealFreshRound(
        basePlayers,
        prevState.settings,
        prevState.round + 1,
        prevState.scores,
        prevState.logs,
        rng
      ),
      ok: true,
    };
  }

  if (prevState.phase !== 'arranging') {
    return {
      state: prevState,
      ok: false,
      error: 'Đã xong bước xếp bài — hãy bấm Chia Ván Mới!',
    };
  }

  const playerIdx = prevState.players.findIndex((p) => p.id === action.playerId);
  if (playerIdx < 0) {
    return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  const target = prevState.players[playerIdx];
  if (target.confirmed) {
    return { state: prevState, ok: false, error: 'Bạn đã chốt xếp bài rồi.' };
  }

  if (action.type === 'SWAP_CARDS') {
    const { fromIndex, toIndex } = action;
    if (
      !Number.isInteger(fromIndex) ||
      !Number.isInteger(toIndex) ||
      fromIndex < 0 ||
      fromIndex >= 13 ||
      toIndex < 0 ||
      toIndex >= 13
    ) {
      return { state: prevState, ok: false, error: 'Vị trí hoán đổi lá bài không hợp lệ.' };
    }

    const state = cloneState(prevState);
    const p = state.players[playerIdx];
    const tmp = p.cards[fromIndex];
    p.cards[fromIndex] = p.cards[toIndex];
    p.cards[toIndex] = tmp;
    state.turnCount += 1;
    return { state, ok: true };
  }

  if (action.type === 'SET_ARRANGEMENT') {
    const { front, middle, back } = action;
    if (front.length !== 3 || middle.length !== 5 || back.length !== 5) {
      return { state: prevState, ok: false, error: 'Phải xếp đủ Chi Đầu 3 lá, Giữa 5 lá, Cuối 5 lá.' };
    }
    const combined = [...front, ...middle, ...back];
    const origSorted = [...target.cards].sort((a, b) => a - b);
    const nextSorted = [...combined].sort((a, b) => a - b);
    for (let i = 0; i < 13; i++) {
      if (origSorted[i] !== nextSorted[i]) {
        return { state: prevState, ok: false, error: 'Bộ 13 lá xếp không khớp với bài trên tay.' };
      }
    }

    const state = cloneState(prevState);
    const p = state.players[playerIdx];
    p.cards = combined;
    p.autoArranged = true;
    state.turnCount += 1;
    return { state, ok: true };
  }

  if (action.type === 'AUTO_ARRANGE') {
    const best = autoArrangeMauBinh(target.cards);
    const state = cloneState(prevState);
    const p = state.players[playerIdx];
    p.cards = [...best.front, ...best.middle, ...best.back];
    p.autoArranged = true;
    state.turnCount += 1;
    return { state, ok: true };
  }

  if (action.type === 'CONFIRM_BINH') {
    const state = cloneState(prevState);
    const p = state.players[playerIdx];
    p.confirmed = true;
    state.turnCount += 1;

    addLog(state, '✅', `${p.name} đã xếp xong bài!`, rng, p.id);

    if (state.players.every((pl) => pl.confirmed)) {
      runShowdown(state, rng);
    }

    return { state, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không được hỗ trợ.' };
}
