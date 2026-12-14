import type { GameLogEntry } from '../monopoly/types.js';
import {
  TIENLEN_PIG_RANK,
  canBeatCombo,
  checkTienLenInstantWin,
  classifyCombo,
  formatCardLabel,
  formatTienLenInstantWinLabel,
  getCardRank,
  isTienLenChatHeoMove,
  sortCardsByValue,
} from './rules.js';
import {
  DEFAULT_TIENLEN_SETTINGS,
  type TienLenAction,
  type TienLenActionResult,
  type TienLenPlayer,
  type TienLenPlayerInput,
  type TienLenRngProvider,
  type TienLenRoundResult,
  type TienLenSettings,
  type TienLenState,
} from './types.js';

const defaultTienLenRng: TienLenRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let tienLenLogCounter = 1;

function addLog(
  state: TienLenState,
  emoji: string,
  message: string,
  rng: TienLenRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `tl_log_${rng.now()}_${tienLenLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffleDeck(rng: TienLenRngProvider): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cloneState(state: TienLenState): TienLenState {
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
  players: TienLenPlayer[],
  fromIndex: number,
  predicate: (p: TienLenPlayer) => boolean
): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIndex + step) % n;
    if (predicate(players[idx])) return idx;
  }
  return fromIndex;
}

function getVietnameseRankName(rank: number): string {
  switch (rank) {
    case 1:
      return 'Nhất';
    case 2:
      return 'Nhì';
    case 3:
      return 'Ba';
    default:
      return 'Bét';
  }
}

export function getTienLenPlayer(
  state: TienLenState,
  playerId: string
): TienLenPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getTienLenCurrentPlayer(state: TienLenState): TienLenPlayer {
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
  settings: TienLenSettings,
  round: number,
  previousWinnerId: string | null,
  existingScores: Record<string, number>,
  existingLogs: GameLogEntry[],
  rng: TienLenRngProvider
): TienLenState {
  const deck = shuffleDeck(rng);
  const scores: Record<string, number> = { ...existingScores };

  const players: TienLenPlayer[] = basePlayers.map((p, idx) => {
    if (scores[p.id] === undefined) {
      scores[p.id] = 0;
    }
    const hand = sortCardsByValue(deck.slice(idx * 13, (idx + 1) * 13));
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

  // Determine first player to lead
  let firstPlayerIndex = 0;
  let requiredFirstCardId: number | null = null;

  if (round === 1) {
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

  const state: TienLenState = {
    phase: 'playing',
    settings: { ...settings },
    players,
    currentPlayerIndex: firstPlayerIndex,
    round,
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
    scores,
    lastRoundResults: [],
    logs: [...existingLogs],
  };

  // Check Tới Trắng (Instant Win on deal) starting from the first player clockwise
  if (settings.instantWinEnabled) {
    for (let offset = 0; offset < players.length; offset++) {
      const idx = (firstPlayerIndex + offset) % players.length;
      const candidate = players[idx];
      const instantType = checkTienLenInstantWin(candidate.hand);
      if (instantType) {
        const instantLabel = formatTienLenInstantWinLabel(instantType);
        candidate.finished = true;
        candidate.finishRank = 1;

        const finishOrder: string[] = [candidate.id];
        for (let k = 1; k < players.length; k++) {
          const other = players[(idx + k) % players.length];
          other.finishRank = k + 1;
          finishOrder.push(other.id);
        }

        const results: TienLenRoundResult[] = finishOrder.map((pid, rIdx) => {
          const p = players.find((pl) => pl.id === pid)!;
          const deltaScore = rIdx === 0 ? 5 : 0;
          state.scores[pid] = (state.scores[pid] ?? 0) + deltaScore;
          return {
            playerId: pid,
            rank: rIdx + 1,
            cardsLeft: rIdx === 0 ? 0 : p.hand.length,
            deltaScore,
            hadThoiHeo:
              rIdx > 0 && p.hand.some((c) => getCardRank(c) === TIENLEN_PIG_RANK),
          };
        });

        state.phase = 'round_over';
        state.currentPlayerIndex = idx;
        state.requiredFirstCardId = null;
        state.finishOrder = finishOrder;
        state.winnerId = candidate.id;
        state.previousWinnerId = candidate.id;
        state.instantWin = {
          playerId: candidate.id,
          type: instantType,
          label: instantLabel,
        };
        state.lastBanner = '👑 TỚI TRẮNG!';
        state.winReason = `${candidate.name} Tới Trắng với ${instantLabel}!`;
        state.lastRoundResults = results;

        addLog(
          state,
          '👑',
          `${candidate.name} TỚI TRẮNG (${instantLabel}) ngay khi chia bài! (+5 điểm)`,
          rng,
          candidate.id
        );
        return state;
      }
    }
  }

  const starter = players[firstPlayerIndex];
  if (requiredFirstCardId !== null) {
    addLog(
      state,
      '🎴',
      `Vòng ${round} bắt đầu! ${starter.name} đi trước (phải kèm ${formatCardLabel(requiredFirstCardId)}).`,
      rng,
      starter.id
    );
  } else {
    addLog(
      state,
      '🎴',
      `Vòng ${round} bắt đầu! ${starter.name} đánh tự do trước.`,
      rng,
      starter.id
    );
  }

  return state;
}

export function createInitialTienLenState(
  playerInputs: TienLenPlayerInput[],
  partialSettings?: Partial<TienLenSettings>,
  rng: TienLenRngProvider = defaultTienLenRng
): TienLenState {
  if (playerInputs.length < 2 || playerInputs.length > 4) {
    throw new Error('Tiến Lên Miền Nam hỗ trợ từ 2 đến 4 người chơi.');
  }

  const settings: TienLenSettings = {
    ...DEFAULT_TIENLEN_SETTINGS,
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
  for (const p of basePlayers) {
    scores[p.id] = 0;
  }

  return dealFreshRound(basePlayers, settings, 1, null, scores, [], rng);
}

function advanceAfterPlayOrPass(
  state: TienLenState,
  actorIndex: number,
  rng: TienLenRngProvider
): void {
  const unfinished = state.players.filter((p) => !p.finished);

  // Round completes when <= 1 unfinished player remains
  if (unfinished.length <= 1) {
    if (unfinished.length === 1) {
      const lastPlayer = unfinished[0];
      state.finishOrder.push(lastPlayer.id);
      lastPlayer.finishRank = state.finishOrder.length;
    }

    const numPlayers = state.players.length;
    const rankPoints =
      numPlayers === 4 ? [3, 2, 1, 0] : numPlayers === 3 ? [3, 1, 0] : [3, 0];

    const results: TienLenRoundResult[] = state.finishOrder.map((pid, idx) => {
      const p = state.players.find((pl) => pl.id === pid)!;
      const deltaScore = rankPoints[idx] ?? 0;
      state.scores[pid] = (state.scores[pid] ?? 0) + deltaScore;
      const hadThoiHeo =
        p.hand.length > 0 && p.hand.some((c) => getCardRank(c) === TIENLEN_PIG_RANK);
      return {
        playerId: pid,
        rank: idx + 1,
        cardsLeft: p.hand.length,
        deltaScore,
        hadThoiHeo,
      };
    });

    const winnerId = state.finishOrder[0] ?? state.players[0].id;
    const winner = state.players.find((p) => p.id === winnerId)!;

    state.phase = 'round_over';
    state.winnerId = winnerId;
    state.previousWinnerId = winnerId;
    state.winReason = `${winner.name} về nhất Vòng ${state.round}!`;
    state.lastRoundResults = results;

    addLog(
      state,
      '🎉',
      `Kết thúc Vòng ${state.round}! ${winner.name} về Nhất!`,
      rng,
      winnerId
    );
    return;
  }

  const unpassedUnfinished = unfinished.filter(
    (p) => !state.passedPlayerIds.includes(p.id)
  );
  const lastPlayerObj = state.lastPlayedBy
    ? state.players.find((p) => p.id === state.lastPlayedBy) ?? null
    : null;

  // Case 1: lastPlayedBy is still active and is the only unpassed unfinished player -> wins trick
  if (
    lastPlayerObj &&
    !lastPlayerObj.finished &&
    unpassedUnfinished.length === 1 &&
    unpassedUnfinished[0].id === lastPlayerObj.id
  ) {
    state.tableCards = [];
    state.tableCombo = null;
    state.lastPlayedBy = null;
    state.passedPlayerIds = [];
    state.lastBanner = null;
    state.currentPlayerIndex = state.players.findIndex(
      (p) => p.id === lastPlayerObj.id
    );
    addLog(
      state,
      '✨',
      `Mọi người bỏ lượt — ${lastPlayerObj.name} mở vòng mới!`,
      rng,
      lastPlayerObj.id
    );
    return;
  }

  // Case 2: lastPlayedBy already finished and all remaining unfinished players passed ("hưởng sái")
  if ((!lastPlayerObj || lastPlayerObj.finished) && unpassedUnfinished.length === 0) {
    const baseIdx = lastPlayerObj
      ? state.players.findIndex((p) => p.id === lastPlayerObj.id)
      : actorIndex;
    const nextLeadIdx = findNextIndex(state.players, baseIdx, (p) => !p.finished);
    state.tableCards = [];
    state.tableCombo = null;
    state.lastPlayedBy = null;
    state.passedPlayerIds = [];
    state.lastBanner = null;
    state.currentPlayerIndex = nextLeadIdx;
    const nextLead = state.players[nextLeadIdx];
    addLog(
      state,
      '✨',
      `${nextLead.name} hưởng sái — mở vòng mới!`,
      rng,
      nextLead.id
    );
    return;
  }

  // Case 3: Advance clockwise to next unfinished, unpassed player
  const nextIdx = findNextIndex(
    state.players,
    actorIndex,
    (p) => !p.finished && !state.passedPlayerIds.includes(p.id)
  );
  state.currentPlayerIndex = nextIdx;
}

export function applyTienLenAction(
  prevState: TienLenState,
  action: TienLenAction,
  rng: TienLenRngProvider = defaultTienLenRng
): TienLenActionResult {
  if (action.type === 'NEXT_ROUND') {
    if (prevState.phase !== 'round_over') {
      return {
        state: prevState,
        ok: false,
        error: 'Vòng chơi hiện tại chưa kết thúc.',
      };
    }
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return {
        state: prevState,
        ok: false,
        error: 'Người chơi không hợp lệ.',
      };
    }

    const basePlayers = prevState.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
    }));

    const nextState = dealFreshRound(
      basePlayers,
      prevState.settings,
      prevState.round + 1,
      prevState.winnerId ?? prevState.previousWinnerId,
      prevState.scores,
      prevState.logs,
      rng
    );
    return { state: nextState, ok: true };
  }

  if (prevState.phase !== 'playing') {
    return {
      state: prevState,
      ok: false,
      error: 'Vòng chơi đã kết thúc. Hãy bắt đầu ván tiếp theo!',
    };
  }

  const currentIdx = prevState.currentPlayerIndex;
  const currentPlayer = prevState.players[currentIdx];
  if (!currentPlayer || currentPlayer.id !== action.playerId) {
    return {
      state: prevState,
      ok: false,
      error: 'Chưa tới lượt đánh của bạn.',
    };
  }

  if (currentPlayer.finished) {
    return {
      state: prevState,
      ok: false,
      error: 'Bạn đã hết bài trong vòng này.',
    };
  }

  if (prevState.passedPlayerIds.includes(currentPlayer.id)) {
    return {
      state: prevState,
      ok: false,
      error: 'Bạn đã bỏ lượt trong vòng đánh này.',
    };
  }

  if (action.type === 'PASS_TURN') {
    if (!prevState.tableCombo) {
      return {
        state: prevState,
        ok: false,
        error: 'Bàn đang trống — bạn phải đánh ít nhất 1 lá bài!',
      };
    }

    const state = cloneState(prevState);
    state.passedPlayerIds.push(currentPlayer.id);
    state.turnCount += 1;
    addLog(state, '⏭️', `${currentPlayer.name} bỏ lượt.`, rng, currentPlayer.id);
    advanceAfterPlayOrPass(state, currentIdx, rng);
    return { state, ok: true };
  }

  if (action.type === 'PLAY_CARDS') {
    if (!Array.isArray(action.cardIds) || action.cardIds.length === 0) {
      return {
        state: prevState,
        ok: false,
        error: 'Hãy chọn ít nhất 1 lá bài để đánh.',
      };
    }

    // Verify no duplicate cards and all belong to current player's hand
    const uniqueSet = new Set(action.cardIds);
    if (uniqueSet.size !== action.cardIds.length) {
      return {
        state: prevState,
        ok: false,
        error: 'Danh sách lá bài chứa lá bị trùng.',
      };
    }

    const handSet = new Set(currentPlayer.hand);
    for (const cid of action.cardIds) {
      if (!handSet.has(cid)) {
        return {
          state: prevState,
          ok: false,
          error: 'Bạn không sở hữu lá bài đã chọn.',
        };
      }
    }

    const combo = classifyCombo(action.cardIds);
    if (!combo) {
      return {
        state: prevState,
        ok: false,
        error: 'Bộ bài chưa hợp lệ theo luật Tiến Lên Miền Nam!',
      };
    }

    if (
      prevState.requiredFirstCardId !== null &&
      !combo.cards.includes(prevState.requiredFirstCardId)
    ) {
      return {
        state: prevState,
        ok: false,
        error: `Lượt đầu ván 1 phải đánh kèm ${formatCardLabel(prevState.requiredFirstCardId)}!`,
      };
    }

    if (prevState.tableCombo && !canBeatCombo(combo, prevState.tableCombo)) {
      return {
        state: prevState,
        ok: false,
        error: `${combo.label} chưa chặn được ${prevState.tableCombo.label}!`,
      };
    }

    const state = cloneState(prevState);
    const actor = state.players[currentIdx];
    const prevCombo = state.tableCombo;
    const chatHeo = isTienLenChatHeoMove(combo, prevCombo);

    // Remove played cards from actor's hand
    actor.hand = actor.hand.filter((cid) => !uniqueSet.has(cid));
    state.requiredFirstCardId = null;
    state.tableCards = [...combo.cards];
    state.tableCombo = combo;
    state.lastPlayedBy = actor.id;
    state.turnCount += 1;

    if (chatHeo) {
      state.lastBanner = '🔥 CHẶT HEO!';
      state.scores[actor.id] = (state.scores[actor.id] ?? 0) + 1;
      addLog(
        state,
        '🔥',
        `${actor.name} CHẶT HEO ngoạn mục bằng ${combo.label}! (+1 điểm)`,
        rng,
        actor.id
      );
    } else if (combo.type === 'four_of_kind') {
      state.lastBanner = '⚡ TỨ QUÝ!';
      addLog(state, '⚡', `${actor.name} tung ${combo.label}!`, rng, actor.id);
    } else if (combo.type === 'double_seq') {
      state.lastBanner =
        combo.length >= 8 ? '⚡ 4 ĐÔI THÔNG!' : '🔥 3 ĐÔI THÔNG!';
      addLog(state, '🔥', `${actor.name} đánh ${combo.label}!`, rng, actor.id);
    } else {
      state.lastBanner = null;
      addLog(state, '🃏', `${actor.name} đánh ${combo.label}.`, rng, actor.id);
    }

    if (actor.hand.length === 0) {
      actor.finished = true;
      state.finishOrder.push(actor.id);
      actor.finishRank = state.finishOrder.length;
      addLog(
        state,
        '🏆',
        `${actor.name} hết bài — Về ${getVietnameseRankName(actor.finishRank)}!`,
        rng,
        actor.id
      );
    }

    advanceAfterPlayOrPass(state, currentIdx, rng);
    return { state, ok: true };
  }

  return {
    state: prevState,
    ok: false,
    error: 'Hành động không được hỗ trợ.',
  };
}
