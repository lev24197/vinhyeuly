import type { GameLogEntry } from '../monopoly/types.js';
import {
  TIENLENMB_PIG_RANK,
  canBeatTienLenMBCombo,
  checkTienLenMBInstantWin,
  classifyTienLenMBCombo,
  formatTienLenMBCardLabel,
  formatTienLenMBInstantWinLabel,
  getTienLenMBCardRank,
  isTienLenMBChatHeo,
  sortTienLenMBCards,
} from './rules.js';
import {
  DEFAULT_TIENLENMB_SETTINGS,
  type TienLenMBAction,
  type TienLenMBActionResult,
  type TienLenMBPlayer,
  type TienLenMBPlayerInput,
  type TienLenMBRngProvider,
  type TienLenMBRoundResult,
  type TienLenMBSettings,
  type TienLenMBState,
} from './types.js';

const defaultTienLenMBRng: TienLenMBRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let tlmbLogCounter = 1;

function addLog(
  state: TienLenMBState,
  emoji: string,
  message: string,
  rng: TienLenMBRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `tlmb_log_${rng.now()}_${tlmbLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
  state.lastEvent = message;
}

function shuffleDeck(rng: TienLenMBRngProvider): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cloneState(state: TienLenMBState): TienLenMBState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p, hand: [...p.hand] })),
    tableCards: [...state.tableCards],
    tableCombo: state.tableCombo
      ? { ...state.tableCombo, cards: [...state.tableCombo.cards] }
      : null,
    passedPlayerIds: [...state.passedPlayerIds],
    finishOrder: [...state.finishOrder],
    instantWin: state.instantWin ? { ...state.instantWin } : null,
    scores: { ...state.scores },
    lastRoundResults: state.lastRoundResults.map((r) => ({ ...r })),
    logs: [...state.logs],
  };
}

function findNextIndex(
  players: readonly TienLenMBPlayer[],
  fromIndex: number,
  predicate: (p: TienLenMBPlayer) => boolean
): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIndex + step) % n;
    if (predicate(players[idx])) return idx;
  }
  return fromIndex;
}

export function getTienLenMBPlayer(
  state: TienLenMBState,
  playerId: string
): TienLenMBPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getTienLenMBCurrentPlayer(state: TienLenMBState): TienLenMBPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

function dealFreshRound(
  basePlayers: Array<{
    id: string;
    name: string;
    avatarId: string;
    color: string;
    isBot: boolean;
  }>,
  settings: TienLenMBSettings,
  roundNumber: number,
  previousWinnerId: string | null,
  existingScores: Record<string, number>,
  existingLogs: GameLogEntry[],
  rng: TienLenMBRngProvider
): TienLenMBState {
  const deck = shuffleDeck(rng);
  const scores: Record<string, number> = { ...existingScores };

  const players: TienLenMBPlayer[] = basePlayers.map((p, idx) => {
    if (scores[p.id] === undefined) scores[p.id] = 0;
    const hand = sortTienLenMBCards(deck.slice(idx * 13, (idx + 1) * 13));
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
      hand,
      finished: false,
      finishRank: null,
    };
  });

  let firstPlayerIndex = 0;
  let requiredFirstCardId: number | null = null;

  if (roundNumber === 1) {
    let lowestCard = 52;
    for (let i = 0; i < players.length; i++) {
      const minInHand = players[i].hand[0];
      if (minInHand !== undefined && minInHand < lowestCard) {
        lowestCard = minInHand;
        firstPlayerIndex = i;
      }
    }
    if (settings.mustIncludeLowestOnFirstTurn && lowestCard < 52) {
      requiredFirstCardId = lowestCard;
    }
  } else if (previousWinnerId) {
    const prevIdx = players.findIndex((p) => p.id === previousWinnerId);
    firstPlayerIndex = prevIdx >= 0 ? prevIdx : 0;
  }

  const state: TienLenMBState = {
    phase: 'playing',
    settings: { ...settings },
    players,
    currentPlayerIndex: firstPlayerIndex,
    roundNumber,
    turnCount: 1,
    tableCards: [],
    tableCombo: null,
    lastPlayedBy: null,
    passedPlayerIds: [],
    requiredFirstCardId,
    finishOrder: [],
    winnerId: null,
    previousWinnerId,
    winReason: null,
    instantWin: null,
    lastBanner: null,
    lastEvent: '',
    scores,
    lastRoundResults: [],
    logs: [...existingLogs],
  };

  if (settings.instantWinEnabled) {
    for (let offset = 0; offset < players.length; offset++) {
      const idx = (firstPlayerIndex + offset) % players.length;
      const candidate = players[idx];
      const instantType = checkTienLenMBInstantWin(candidate.hand);
      if (instantType) {
        const label = formatTienLenMBInstantWinLabel(instantType);
        candidate.finished = true;
        candidate.finishRank = 1;
        const finishOrder = [candidate.id];
        for (let k = 1; k < players.length; k++) {
          const other = players[(idx + k) % players.length];
          other.finishRank = k + 1;
          finishOrder.push(other.id);
        }
        const results: TienLenMBRoundResult[] = finishOrder.map((pid, rIdx) => {
          const p = players.find((pl) => pl.id === pid)!;
          const deltaScore = rIdx === 0 ? 5 : 0;
          state.scores[pid] = (state.scores[pid] ?? 0) + deltaScore;
          return {
            playerId: pid,
            rank: rIdx + 1,
            cardsLeft: rIdx === 0 ? 0 : p.hand.length,
            deltaScore,
            hadThoiHeo:
              rIdx > 0 && p.hand.some((c) => getTienLenMBCardRank(c) === TIENLENMB_PIG_RANK),
          };
        });
        state.phase = 'round_over';
        state.currentPlayerIndex = idx;
        state.requiredFirstCardId = null;
        state.finishOrder = finishOrder;
        state.winnerId = candidate.id;
        state.previousWinnerId = candidate.id;
        state.instantWin = { playerId: candidate.id, type: instantType, label };
        state.lastBanner = '👑 TỚI TRẮNG!';
        state.winReason = `${candidate.name} Tới Trắng Tiến Lên Miền Bắc (${label})!`;
        state.lastRoundResults = results;
        addLog(state, '👑', state.winReason, rng, candidate.id);
        return state;
      }
    }
  }

  const starter = players[firstPlayerIndex];
  addLog(
    state,
    '🎴',
    requiredFirstCardId !== null
      ? `Vòng ${roundNumber} Tiến Lên Miền Bắc! ${starter.name} đi trước (kèm ${formatTienLenMBCardLabel(requiredFirstCardId)}).`
      : `Vòng ${roundNumber} Tiến Lên Miền Bắc! ${starter.name} đánh tự do trước.`,
    rng,
    starter.id
  );
  return state;
}

export function createInitialTienLenMBState(
  playerInputs: TienLenMBPlayerInput[],
  partialSettings?: Partial<TienLenMBSettings>,
  rng: TienLenMBRngProvider = defaultTienLenMBRng
): TienLenMBState {
  if (playerInputs.length < 2 || playerInputs.length > 4) {
    throw new Error('Tiến Lên Miền Bắc hỗ trợ từ 2 đến 4 người chơi.');
  }

  const settings: TienLenMBSettings = {
    ...DEFAULT_TIENLENMB_SETTINGS,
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

  return dealFreshRound(basePlayers, settings, 1, null, scores, [], rng);
}

function advanceTurn(
  state: TienLenMBState,
  actorIndex: number,
  endedOnPigPlayerId: string | null,
  rng: TienLenMBRngProvider
): void {
  const unfinished = state.players.filter((p) => !p.finished);
  if (unfinished.length <= 1) {
    if (unfinished.length === 1) {
      state.finishOrder.push(unfinished[0].id);
      unfinished[0].finishRank = state.finishOrder.length;
    }

    const n = state.players.length;
    const pts = n === 4 ? [3, 2, 1, 0] : n === 3 ? [3, 1, 0] : [3, 0];
    const results: TienLenMBRoundResult[] = state.finishOrder.map((pid, idx) => {
      const p = state.players.find((pl) => pl.id === pid)!;
      const thoi2 =
        pid === endedOnPigPlayerId ||
        (p.hand.length > 0 &&
          p.hand.some((c) => getTienLenMBCardRank(c) === TIENLENMB_PIG_RANK));
      const deltaScore = idx === 0 && pid === endedOnPigPlayerId ? 1 : pts[idx] ?? 0;
      state.scores[pid] = (state.scores[pid] ?? 0) + deltaScore;
      return {
        playerId: pid,
        rank: idx + 1,
        cardsLeft: p.hand.length,
        deltaScore,
        hadThoiHeo: thoi2,
      };
    });

    const winnerId = state.finishOrder[0] ?? state.players[0].id;
    const winner = state.players.find((p) => p.id === winnerId)!;
    state.phase = 'round_over';
    state.winnerId = winnerId;
    state.previousWinnerId = winnerId;
    state.lastRoundResults = results;
    state.winReason =
      endedOnPigPlayerId === winnerId
        ? `${winner.name} về nhất nhưng đánh Heo (2) cuối — dính Thối 2!`
        : `${winner.name} về nhất Vòng ${state.roundNumber}!`;
    if (endedOnPigPlayerId === winnerId) {
      state.lastBanner = '🐷 THỐI 2!';
    }
    addLog(state, '🏆', state.winReason, rng, winnerId);
    return;
  }

  const unpassed = unfinished.filter((p) => !state.passedPlayerIds.includes(p.id));
  const lastPlayerObj = state.lastPlayedBy
    ? state.players.find((p) => p.id === state.lastPlayedBy) ?? null
    : null;

  if (
    lastPlayerObj &&
    !lastPlayerObj.finished &&
    unpassed.length === 1 &&
    unpassed[0].id === lastPlayerObj.id
  ) {
    state.tableCards = [];
    state.tableCombo = null;
    state.lastPlayedBy = null;
    state.passedPlayerIds = [];
    state.lastBanner = null;
    state.currentPlayerIndex = state.players.findIndex((p) => p.id === lastPlayerObj.id);
    addLog(state, '✨', `Mọi người bỏ lượt — ${lastPlayerObj.name} mở vòng mới!`, rng, lastPlayerObj.id);
    return;
  }

  if ((!lastPlayerObj || lastPlayerObj.finished) && unpassed.length === 0) {
    const baseIdx = lastPlayerObj
      ? state.players.findIndex((p) => p.id === lastPlayerObj.id)
      : actorIndex;
    const nextLead = findNextIndex(state.players, baseIdx, (p) => !p.finished);
    state.tableCards = [];
    state.tableCombo = null;
    state.lastPlayedBy = null;
    state.passedPlayerIds = [];
    state.lastBanner = null;
    state.currentPlayerIndex = nextLead;
    addLog(state, '✨', `${state.players[nextLead].name} hưởng sái — mở vòng mới!`, rng, state.players[nextLead].id);
    return;
  }

  state.currentPlayerIndex = findNextIndex(
    state.players,
    actorIndex,
    (p) => !p.finished && !state.passedPlayerIds.includes(p.id)
  );
}

export function applyTienLenMBAction(
  prevState: TienLenMBState,
  action: TienLenMBAction,
  rng: TienLenMBRngProvider = defaultTienLenMBRng
): TienLenMBActionResult {
  switch (action.type) {
    case 'reset_game': {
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
        state: dealFreshRound(basePlayers, prevState.settings, 1, null, resetScores, [], rng),
        ok: true,
      };
    }

    case 'next_round': {
      if (prevState.phase !== 'round_over') {
        return { state: prevState, ok: false, error: 'Vòng chơi hiện tại chưa kết thúc.' };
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
          prevState.roundNumber + 1,
          prevState.winnerId ?? prevState.previousWinnerId,
          prevState.scores,
          prevState.logs,
          rng
        ),
        ok: true,
      };
    }

    case 'pass_turn': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Vòng chơi đã kết thúc.' };
      }
      const currentIdx = prevState.currentPlayerIndex;
      const currentPlayer = prevState.players[currentIdx];
      if (!currentPlayer || currentPlayer.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt đánh của bạn.' };
      }
      if (!prevState.tableCombo) {
        return { state: prevState, ok: false, error: 'Bàn đang trống — bạn phải đánh bài!' };
      }
      const state = cloneState(prevState);
      state.passedPlayerIds.push(currentPlayer.id);
      state.turnCount += 1;
      addLog(state, '⏭️', `${currentPlayer.name} bỏ lượt.`, rng, currentPlayer.id);
      advanceTurn(state, currentIdx, null, rng);
      return { state, ok: true };
    }

    case 'play_cards': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Vòng chơi đã kết thúc.' };
      }
      const currentIdx = prevState.currentPlayerIndex;
      const currentPlayer = prevState.players[currentIdx];
      if (!currentPlayer || currentPlayer.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt đánh của bạn.' };
      }
      if (!Array.isArray(action.cardIds) || action.cardIds.length === 0) {
        return { state: prevState, ok: false, error: 'Hãy chọn ít nhất 1 lá bài.' };
      }
      const unique = new Set(action.cardIds);
      if (unique.size !== action.cardIds.length) {
        return { state: prevState, ok: false, error: 'Có lá bài bị trùng.' };
      }
      const handSet = new Set(currentPlayer.hand);
      for (const cid of action.cardIds) {
        if (!handSet.has(cid)) {
          return { state: prevState, ok: false, error: 'Bạn không sở hữu lá bài này.' };
        }
      }
      const combo = classifyTienLenMBCombo(action.cardIds);
      if (!combo) {
        return {
          state: prevState,
          ok: false,
          error: 'Bộ bài không hợp lệ theo luật Tiến Lên Miền Bắc (đồng màu / đồng chất)!',
        };
      }
      if (
        prevState.requiredFirstCardId !== null &&
        !combo.cards.includes(prevState.requiredFirstCardId)
      ) {
        return {
          state: prevState,
          ok: false,
          error: `Lượt đầu ván 1 phải đánh kèm ${formatTienLenMBCardLabel(prevState.requiredFirstCardId)}!`,
        };
      }
      if (prevState.tableCombo && !canBeatTienLenMBCombo(combo, prevState.tableCombo)) {
        return {
          state: prevState,
          ok: false,
          error: `${combo.label} chưa chặn được ${prevState.tableCombo.label} (Miền Bắc phải đồng chất/đồng màu)!`,
        };
      }

      // Thối 2 tracking: if ending on 2s, round ends with Thối 2 warning & penalty (avoids deadlock)
      const allPigs = combo.cards.every(
        (cid) => getTienLenMBCardRank(cid) === TIENLENMB_PIG_RANK
      );

      const state = cloneState(prevState);
      const actor = state.players[currentIdx];
      const chatHeo = isTienLenMBChatHeo(combo, state.tableCombo);
      actor.hand = actor.hand.filter((cid) => !unique.has(cid));
      state.requiredFirstCardId = null;
      state.tableCards = [...combo.cards];
      state.tableCombo = combo;
      state.lastPlayedBy = actor.id;
      state.turnCount += 1;

      if (chatHeo) {
        state.lastBanner = '🔥 CHẶT HEO!';
        state.scores[actor.id] = (state.scores[actor.id] ?? 0) + 1;
        addLog(state, '🔥', `${actor.name} CHẶT HEO bằng ${combo.label}! (+1 điểm)`, rng, actor.id);
      } else if (combo.type === 'four_of_kind') {
        state.lastBanner = '⚡ TỨ QUÝ!';
        addLog(state, '⚡', `${actor.name} tung ${combo.label}!`, rng, actor.id);
      } else {
        state.lastBanner = null;
        addLog(state, '🃏', `${actor.name} đánh ${combo.label}.`, rng, actor.id);
      }

      let endedOnPigId: string | null = null;
      if (actor.hand.length === 0) {
        actor.finished = true;
        state.finishOrder.push(actor.id);
        actor.finishRank = state.finishOrder.length;
        if (allPigs) endedOnPigId = actor.id;
      }

      advanceTurn(state, currentIdx, endedOnPigId, rng);
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
