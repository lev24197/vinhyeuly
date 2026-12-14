import type { GameLogEntry } from '../monopoly/types.js';
import {
  SAMLOC_PIG_RANK,
  canBeatSamLocCombo,
  checkSamLocInstantWin,
  classifySamLocCombo,
  formatSamLocCardLabel,
  formatSamLocInstantWinLabel,
  getSamLocCardRank,
  isSamLocChatHeoMove,
  sortSamLocCardsByValue,
} from './rules.js';
import {
  DEFAULT_SAMLOC_SETTINGS,
  type SamLocAction,
  type SamLocActionResult,
  type SamLocPlayer,
  type SamLocPlayerInput,
  type SamLocRngProvider,
  type SamLocRoundResult,
  type SamLocSettings,
  type SamLocState,
} from './types.js';

const defaultSamLocRng: SamLocRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let samLocLogCounter = 1;

function addLog(
  state: SamLocState,
  emoji: string,
  message: string,
  rng: SamLocRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `sl_log_${rng.now()}_${samLocLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffleDeck(rng: SamLocRngProvider): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cloneState(state: SamLocState): SamLocState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p, hand: [...p.hand] })),
    samDecidedPlayerIds: [...state.samDecidedPlayerIds],
    tableCards: [...state.tableCards],
    tableCombo: state.tableCombo
      ? { ...state.tableCombo, cards: [...state.tableCombo.cards] }
      : null,
    passedPlayerIds: [...state.passedPlayerIds],
    instantWin: state.instantWin ? { ...state.instantWin } : null,
    scores: { ...state.scores },
    lastRoundResults: state.lastRoundResults.map((r) => ({ ...r })),
    logs: [...state.logs],
  };
}

function findLowestDealtCard(players: readonly SamLocPlayer[]): {
  playerIndex: number;
  cardId: number;
} {
  let lowestCard = 52;
  let holderIndex = 0;
  for (let i = 0; i < players.length; i++) {
    const first = players[i].hand[0];
    if (first !== undefined && first < lowestCard) {
      lowestCard = first;
      holderIndex = i;
    }
  }
  return { playerIndex: holderIndex, cardId: lowestCard < 52 ? lowestCard : 0 };
}

function findNextIndex(
  players: readonly SamLocPlayer[],
  fromIndex: number,
  predicate: (p: SamLocPlayer) => boolean
): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIndex + step) % n;
    if (predicate(players[idx])) return idx;
  }
  return fromIndex;
}

export function getSamLocPlayer(
  state: SamLocState,
  playerId: string
): SamLocPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getSamLocCurrentPlayer(state: SamLocState): SamLocPlayer {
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
  settings: SamLocSettings,
  round: number,
  previousWinnerId: string | null,
  existingScores: Record<string, number>,
  existingLogs: GameLogEntry[],
  rng: SamLocRngProvider
): SamLocState {
  const deck = shuffleDeck(rng);
  const scores: Record<string, number> = { ...existingScores };

  const players: SamLocPlayer[] = basePlayers.map((p, idx) => {
    if (scores[p.id] === undefined) scores[p.id] = 0;
    const hand = sortSamLocCardsByValue(deck.slice(idx * 10, (idx + 1) * 10));
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
      hand,
      baoOneCard: false,
    };
  });

  const lowest = findLowestDealtCard(players);
  let starterPlayerIndex = lowest.playerIndex;
  if (round > 1 && previousWinnerId) {
    const prevIdx = players.findIndex((p) => p.id === previousWinnerId);
    if (prevIdx >= 0) starterPlayerIndex = prevIdx;
  }

  const state: SamLocState = {
    phase: 'bao_sam',
    settings: { ...settings },
    players,
    currentPlayerIndex: starterPlayerIndex,
    starterPlayerIndex,
    round,
    turnCount: 1,
    samDecidedPlayerIds: [],
    samDeclarerId: null,
    tableCards: [],
    tableCombo: null,
    lastPlayedBy: null,
    passedPlayerIds: [],
    requiredFirstCardId: null,
    winnerId: null,
    previousWinnerId,
    winReason: null,
    instantWin: null,
    lastBanner: null,
    scores,
    lastRoundResults: [],
    logs: [...existingLogs],
  };

  // Check Tới Trắng on 10-card deal starting clockwise from starterPlayerIndex
  if (settings.instantWinEnabled) {
    for (let offset = 0; offset < players.length; offset++) {
      const idx = (starterPlayerIndex + offset) % players.length;
      const candidate = players[idx];
      const instantType = checkSamLocInstantWin(candidate.hand);
      if (instantType) {
        const instantLabel = formatSamLocInstantWinLabel(instantType);
        const results: SamLocRoundResult[] = players.map((p) => {
          const isWin = p.id === candidate.id;
          const deltaScore = isWin ? 6 : 0;
          state.scores[p.id] = (state.scores[p.id] ?? 0) + deltaScore;
          return {
            playerId: p.id,
            rank: isWin ? 1 : 2,
            cardsLeft: isWin ? 0 : p.hand.length,
            deltaScore,
            hadThoiHeo:
              !isWin && p.hand.some((c) => getSamLocCardRank(c) === SAMLOC_PIG_RANK),
            denSam: false,
          };
        });
        results.sort((a, b) => a.rank - b.rank || a.cardsLeft - b.cardsLeft);

        state.phase = 'round_over';
        state.currentPlayerIndex = idx;
        state.winnerId = candidate.id;
        state.previousWinnerId = candidate.id;
        state.instantWin = {
          playerId: candidate.id,
          type: instantType,
          label: instantLabel,
        };
        state.lastBanner = '👑 TỚI TRẮNG!';
        state.winReason = `${candidate.name} Tới Trắng Sâm Lốc (${instantLabel})!`;
        state.lastRoundResults = results;

        addLog(
          state,
          '👑',
          `${candidate.name} TỚI TRẮNG (${instantLabel}) ngay khi chia bài! (+6 điểm)`,
          rng,
          candidate.id
        );
        return state;
      }
    }
  }

  addLog(
    state,
    '⚡',
    `Vòng ${round} Sâm Lốc bắt đầu! Mời ${players[starterPlayerIndex].name} chọn Báo Sâm hoặc Bỏ Qua.`,
    rng,
    players[starterPlayerIndex].id
  );
  return state;
}

export function createInitialSamLocState(
  playerInputs: SamLocPlayerInput[],
  partialSettings?: Partial<SamLocSettings>,
  rng: SamLocRngProvider = defaultSamLocRng
): SamLocState {
  if (playerInputs.length < 2 || playerInputs.length > 4) {
    throw new Error('Sâm Lốc hỗ trợ từ 2 đến 4 người chơi.');
  }

  const settings: SamLocSettings = {
    ...DEFAULT_SAMLOC_SETTINGS,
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

function finalizeRoundWin(
  state: SamLocState,
  winnerId: string,
  options: {
    bonusPoints: number;
    banner: string;
    reason: string;
    winnerThoiHeo?: boolean;
    denSamPlayerId?: string | null;
  },
  rng: SamLocRngProvider
): void {
  const others = state.players
    .filter((p) => p.id !== winnerId)
    .sort((a, b) => a.hand.length - b.hand.length);

  const results: SamLocRoundResult[] = [];

  // Winner entry
  state.scores[winnerId] = (state.scores[winnerId] ?? 0) + options.bonusPoints;
  results.push({
    playerId: winnerId,
    rank: 1,
    cardsLeft: 0,
    deltaScore: options.bonusPoints,
    hadThoiHeo: Boolean(options.winnerThoiHeo),
    denSam: false,
  });

  // Losers
  others.forEach((p, idx) => {
    const isDenSam = options.denSamPlayerId === p.id;
    const deltaScore = isDenSam ? -3 : 0;
    state.scores[p.id] = (state.scores[p.id] ?? 0) + deltaScore;
    results.push({
      playerId: p.id,
      rank: idx + 2,
      cardsLeft: p.hand.length,
      deltaScore,
      hadThoiHeo: p.hand.some((c) => getSamLocCardRank(c) === SAMLOC_PIG_RANK),
      denSam: isDenSam,
    });
  });

  state.phase = 'round_over';
  state.winnerId = winnerId;
  state.previousWinnerId = winnerId;
  state.lastBanner = options.banner;
  state.winReason = options.reason;
  state.lastRoundResults = results;

  addLog(state, '🏆', options.reason, rng, winnerId);
}

export function applySamLocAction(
  prevState: SamLocState,
  action: SamLocAction,
  rng: SamLocRngProvider = defaultSamLocRng
): SamLocActionResult {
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

    const nextState = dealFreshRound(
      basePlayers,
      prevState.settings,
      1,
      null,
      resetScores,
      [],
      rng
    );
    return { state: nextState, ok: true };
  }

  if (action.type === 'NEXT_ROUND') {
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

  // Báo Sâm opening phase
  if (action.type === 'DECLARE_SAM' || action.type === 'SKIP_SAM') {
    if (prevState.phase !== 'bao_sam') {
      return { state: prevState, ok: false, error: 'Đã qua giai đoạn Báo Sâm.' };
    }

    const currIdx = prevState.currentPlayerIndex;
    const currPlayer = prevState.players[currIdx];
    if (!currPlayer || currPlayer.id !== action.playerId) {
      return { state: prevState, ok: false, error: 'Chưa tới lượt chọn Báo Sâm của bạn.' };
    }

    const state = cloneState(prevState);
    state.turnCount += 1;

    if (action.type === 'DECLARE_SAM') {
      state.samDeclarerId = currPlayer.id;
      state.phase = 'playing';
      state.currentPlayerIndex = currIdx;
      state.requiredFirstCardId = null;
      state.lastBanner = '⚡ BÁO SÂM!';
      addLog(
        state,
        '⚡',
        `${currPlayer.name} HÔ BÁO SÂM! Cược x2 — nếu ai chặn được sẽ Đền Sâm!`,
        rng,
        currPlayer.id
      );
      return { state, ok: true };
    }

    // SKIP_SAM
    state.samDecidedPlayerIds.push(currPlayer.id);
    if (state.samDecidedPlayerIds.length >= state.players.length) {
      // Everyone skipped Báo Sâm -> start normal playing phase!
      state.phase = 'playing';
      state.currentPlayerIndex = state.starterPlayerIndex;
      if (state.round === 1 && state.settings.mustIncludeLowestOnFirstTurn) {
        const lowest = findLowestDealtCard(state.players);
        state.currentPlayerIndex = lowest.playerIndex;
        state.requiredFirstCardId = lowest.cardId;
        addLog(
          state,
          '🎴',
          `Không ai Báo Sâm — ${state.players[lowest.playerIndex].name} mở màn (kèm ${formatSamLocCardLabel(lowest.cardId)}).`,
          rng,
          state.players[lowest.playerIndex].id
        );
      } else {
        state.requiredFirstCardId = null;
        const starter = state.players[state.starterPlayerIndex];
        addLog(
          state,
          '🎴',
          `Không ai Báo Sâm — ${starter.name} đánh tự do mở màn!`,
          rng,
          starter.id
        );
      }
      return { state, ok: true };
    }

    // Advance to next undecided player
    state.currentPlayerIndex = findNextIndex(
      state.players,
      currIdx,
      (p) => !state.samDecidedPlayerIds.includes(p.id)
    );
    return { state, ok: true };
  }

  // Playing phase
  if (prevState.phase !== 'playing') {
    return {
      state: prevState,
      ok: false,
      error:
        prevState.phase === 'bao_sam'
          ? 'Đang ở lượt chọn Báo Sâm!'
          : 'Vòng chơi đã kết thúc. Hãy bắt đầu ván mới!',
    };
  }

  const currentIdx = prevState.currentPlayerIndex;
  const currentPlayer = prevState.players[currentIdx];
  if (!currentPlayer || currentPlayer.id !== action.playerId) {
    return { state: prevState, ok: false, error: 'Chưa tới lượt đánh của bạn.' };
  }

  if (prevState.passedPlayerIds.includes(currentPlayer.id)) {
    return { state: prevState, ok: false, error: 'Bạn đã bỏ lượt trong vòng đánh này.' };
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

    const unpassed = state.players.filter(
      (p) => !state.passedPlayerIds.includes(p.id)
    );

    if (unpassed.length === 1 && unpassed[0].id === state.lastPlayedBy) {
      const leadIdx = state.players.findIndex((p) => p.id === state.lastPlayedBy);
      state.tableCards = [];
      state.tableCombo = null;
      state.lastPlayedBy = null;
      state.passedPlayerIds = [];
      state.lastBanner = state.samDeclarerId ? '⚡ BÁO SÂM!' : null;
      state.currentPlayerIndex = leadIdx >= 0 ? leadIdx : 0;
      addLog(
        state,
        '✨',
        `Mọi người bỏ lượt — ${state.players[state.currentPlayerIndex].name} mở vòng mới!`,
        rng,
        state.players[state.currentPlayerIndex].id
      );
      return { state, ok: true };
    }

    state.currentPlayerIndex = findNextIndex(
      state.players,
      currentIdx,
      (p) => !state.passedPlayerIds.includes(p.id)
    );
    return { state, ok: true };
  }

  if (action.type === 'PLAY_CARDS') {
    if (!Array.isArray(action.cardIds) || action.cardIds.length === 0) {
      return { state: prevState, ok: false, error: 'Hãy chọn ít nhất 1 lá bài để đánh.' };
    }

    const uniqueSet = new Set(action.cardIds);
    if (uniqueSet.size !== action.cardIds.length) {
      return { state: prevState, ok: false, error: 'Danh sách lá bài chứa lá bị trùng.' };
    }

    const handSet = new Set(currentPlayer.hand);
    for (const cid of action.cardIds) {
      if (!handSet.has(cid)) {
        return { state: prevState, ok: false, error: 'Bạn không sở hữu lá bài đã chọn.' };
      }
    }

    const combo = classifySamLocCombo(action.cardIds);
    if (!combo) {
      return {
        state: prevState,
        ok: false,
        error: 'Bộ bài chưa hợp lệ theo luật Sâm Lốc!',
      };
    }

    if (
      prevState.requiredFirstCardId !== null &&
      !combo.cards.includes(prevState.requiredFirstCardId)
    ) {
      return {
        state: prevState,
        ok: false,
        error: `Lượt đầu ván 1 phải đánh kèm ${formatSamLocCardLabel(prevState.requiredFirstCardId)}!`,
      };
    }

    if (prevState.tableCombo && !canBeatSamLocCombo(combo, prevState.tableCombo)) {
      return {
        state: prevState,
        ok: false,
        error: `${combo.label} chưa chặn được ${prevState.tableCombo.label} (Sâm Lốc chỉ so số, không so chất)!`,
      };
    }

    const state = cloneState(prevState);
    const actor = state.players[currentIdx];
    const prevCombo = state.tableCombo;
    const chatHeo = isSamLocChatHeoMove(combo, prevCombo);

    actor.hand = actor.hand.filter((cid) => !uniqueSet.has(cid));
    state.requiredFirstCardId = null;
    state.tableCards = [...combo.cards];
    state.tableCombo = combo;
    state.lastPlayedBy = actor.id;
    state.turnCount += 1;

    // 1. Check Báo Sâm BLOCKED -> immediate Đền Sâm!
    if (state.samDeclarerId !== null && actor.id !== state.samDeclarerId) {
      const declarer = state.players.find((p) => p.id === state.samDeclarerId)!;
      finalizeRoundWin(
        state,
        actor.id,
        {
          bonusPoints: 6,
          banner: '💥 ĐỀN SÂM!',
          reason: `${actor.name} chặn đứng Báo Sâm của ${declarer.name} bằng ${combo.label} — ĐỀN SÂM!`,
          denSamPlayerId: declarer.id,
        },
        rng
      );
      return { state, ok: true };
    }

    // 2. Check Chặt Heo / Tứ quý banners
    if (chatHeo) {
      state.lastBanner = '🔥 TỨ QUÝ CHẶT HEO!';
      state.scores[actor.id] = (state.scores[actor.id] ?? 0) + 1;
      addLog(
        state,
        '🔥',
        `${actor.name} tung ${combo.label} CHẶT HEO! (+1 điểm)`,
        rng,
        actor.id
      );
    } else if (combo.type === 'four_of_kind') {
      state.lastBanner = '⚡ TỨ QUÝ!';
      addLog(state, '⚡', `${actor.name} tung ${combo.label}!`, rng, actor.id);
    } else {
      state.lastBanner = state.samDeclarerId ? '⚡ BÁO SÂM!' : null;
      addLog(state, '🃏', `${actor.name} đánh ${combo.label}.`, rng, actor.id);
    }

    // 3. Check immediate victory (Nhất ăn tất!)
    if (actor.hand.length === 0) {
      const finishedOnPig =
        combo.type !== 'straight' &&
        combo.cards.every((cid) => getSamLocCardRank(cid) === SAMLOC_PIG_RANK);

      if (state.samDeclarerId === actor.id) {
        finalizeRoundWin(
          state,
          actor.id,
          {
            bonusPoints: finishedOnPig ? 4 : 6,
            banner: finishedOnPig ? '⚡ THẮNG SÂM (THỐI 2)!' : '⚡ THẮNG SÂM x2!',
            reason: finishedOnPig
              ? `${actor.name} về Sâm thành công nhưng dính Thối 2 (+4 điểm)!`
              : `${actor.name} về BÁO SÂM trọn vẹn — Jackpot x2 (+6 điểm)!`,
            winnerThoiHeo: finishedOnPig,
          },
          rng
        );
      } else if (finishedOnPig) {
        finalizeRoundWin(
          state,
          actor.id,
          {
            bonusPoints: 1,
            banner: '🐷 THỐI 2!',
            reason: `${actor.name} về nhất nhưng đánh Heo (2) cuối — dính Thối 2 (+1 điểm)!`,
            winnerThoiHeo: true,
          },
          rng
        );
      } else {
        finalizeRoundWin(
          state,
          actor.id,
          {
            bonusPoints: 3,
            banner: '🏆 VỀ NHẤT!',
            reason: `${actor.name} về nhất Vòng ${state.round} ngoạn mục (+3 điểm)!`,
          },
          rng
        );
      }
      return { state, ok: true };
    }

    // 4. Báo 1 Lá warning whenever player drops to 1 card!
    if (actor.hand.length === 1) {
      actor.baoOneCard = true;
      state.lastBanner = '🚨 BÁO 1 LÁ!';
      addLog(state, '🚨', `${actor.name} BÁO 1 LÁ! Chặn ngay kẻo thua!`, rng, actor.id);
    }

    // 5. Advance to next unpassed player (or clear trick if everyone else already passed)
    const unpassed = state.players.filter(
      (p) => !state.passedPlayerIds.includes(p.id)
    );
    if (unpassed.length === 1 && unpassed[0].id === actor.id) {
      state.tableCards = [];
      state.tableCombo = null;
      state.lastPlayedBy = null;
      state.passedPlayerIds = [];
      state.currentPlayerIndex = currentIdx;
    } else {
      state.currentPlayerIndex = findNextIndex(
        state.players,
        currentIdx,
        (p) => !state.passedPlayerIds.includes(p.id)
      );
    }

    return { state, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không được hỗ trợ.' };
}
