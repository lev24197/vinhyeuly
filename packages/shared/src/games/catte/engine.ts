import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  canCatTeCardBeat,
  checkCatTeInstantWin,
  createCatTeDeck,
  formatCatTeCard,
  sortCatTeHand,
} from './rules.js';
import {
  DEFAULT_CATTE_SETTINGS,
  type CatTeAction,
  type CatTeActionResult,
  type CatTeFinalReveal,
  type CatTePlayer,
  type CatTeSettings,
  type CatTeState,
} from './types.js';

let catTeLogCounter = 1;

function addCatTeLog(
  state: CatTeState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `ct_log_${rng.now()}_${catTeLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffleCards<T>(items: T[], rng: RngProvider): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cloneCatTeState(state: CatTeState): CatTeState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.map((c) => ({ ...c })),
    })),
    trickPlays: state.trickPlays.map((tp) => ({
      ...tp,
      card: { ...tp.card },
    })),
    trickWinningCard: state.trickWinningCard ? { ...state.trickWinningCard } : null,
    finalReveals: state.finalReveals.map((r) => ({
      ...r,
      card: { ...r.card },
    })),
    instantWin: state.instantWin ? { ...state.instantWin } : null,
    scores: { ...state.scores },
    lastRoundDelta: { ...state.lastRoundDelta },
    logs: [...state.logs],
  };
}

function normalizeCatTeSettings(partial?: Partial<CatTeSettings>): CatTeSettings {
  return {
    instantWinEnabled:
      typeof partial?.instantWinEnabled === 'boolean'
        ? partial.instantWinEnabled
        : DEFAULT_CATTE_SETTINGS.instantWinEnabled,
  };
}

export function getCurrentCatTePlayer(state: CatTeState): CatTePlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function getCatTePlayer(state: CatTeState, playerId: string): CatTePlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function getNextActivePlayerIndex(players: readonly CatTePlayer[], fromIndex: number): number {
  const n = players.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (fromIndex + offset) % n;
    if (!players[idx].eliminated) return idx;
  }
  return fromIndex;
}

function buildFreshCatTeRound(
  basePlayers: Array<{
    id: string;
    name: string;
    avatarId: string;
    color: string;
    isBot: boolean;
  }>,
  settings: CatTeSettings,
  round: number,
  leaderIndex: number,
  scores: Record<string, number>,
  rng: RngProvider
): CatTeState {
  const deck = shuffleCards(createCatTeDeck(), rng);
  const safeLeaderIdx =
    ((leaderIndex % basePlayers.length) + basePlayers.length) % basePlayers.length;

  const players: CatTePlayer[] = basePlayers.map((p) => ({
    ...p,
    hand: sortCatTeHand(deck.splice(0, 6)),
    wonTricks: 0,
    hasTon: false,
    eliminated: false,
    foldedCount: 0,
  }));

  const zeroDelta: Record<string, number> = {};
  for (const p of players) zeroDelta[p.id] = 0;

  const state: CatTeState = {
    phase: 'tricks_1_4',
    settings,
    players,
    round,
    trickNumber: 1,
    leaderIndex: safeLeaderIdx,
    currentPlayerIndex: safeLeaderIdx,
    trickPlays: [],
    trickWinnerId: null,
    trickWinningCard: null,
    lastTrickSummary: null,
    finalReveals: [],
    instantWin: null,
    isThangTung: false,
    winnerId: null,
    winReason: null,
    lastBanner: null,
    scores: { ...scores },
    lastRoundDelta: zeroDelta,
    logs: [],
  };

  // Check Thắng Trắng on deal (scanning clockwise from round leader)
  if (settings.instantWinEnabled) {
    for (let offset = 0; offset < players.length; offset++) {
      const idx = (safeLeaderIdx + offset) % players.length;
      const p = players[idx];
      const instant = checkCatTeInstantWin(p.hand);
      if (instant) {
        const reward = 2 * (players.length - 1);
        state.phase = 'round_over';
        state.winnerId = p.id;
        state.instantWin = { playerId: p.id, type: instant.type, label: instant.label };
        state.winReason = `${p.name} đạt ${instant.label} (+${reward} điểm)!`;
        state.lastBanner = `👑 ${p.name} — ${instant.label}`;
        state.scores[p.id] = (state.scores[p.id] ?? 0) + reward;
        state.lastRoundDelta[p.id] = reward;
        addCatTeLog(state, '👑', state.winReason, rng, p.id);
        return state;
      }
    }
  }

  addCatTeLog(
    state,
    '🃏',
    `Ván ${round} Cát Tê 6 Lá bắt đầu! ${players[safeLeaderIdx].name} đánh mở màn Vòng 1/6.`,
    rng,
    players[safeLeaderIdx].id
  );

  return state;
}

function finalizeTrickAndAdvance(state: CatTeState, rng: RngProvider): void {
  const winnerIdx = state.players.findIndex((p) => p.id === state.trickWinnerId);
  const trickWinner = state.players[winnerIdx] ?? state.players[state.leaderIndex];
  const resolvedWinnerIdx = winnerIdx >= 0 ? winnerIdx : state.leaderIndex;

  // Tricks 1..4: award Tồn and check Chết Tùng after Trick 4
  if (state.trickNumber <= 4) {
    trickWinner.wonTricks += 1;
    trickWinner.hasTon = true;

    const winningCardLabel = state.trickWinningCard
      ? formatCatTeCard(state.trickWinningCard)
      : '';
    state.lastTrickSummary = `Vòng ${state.trickNumber}: ${trickWinner.name} ăn vòng với ${winningCardLabel}!`;
    addCatTeLog(
      state,
      '🔥',
      `Vòng ${state.trickNumber}/4: ${trickWinner.name} giữ Tồn (${trickWinner.wonTricks}) bằng ${winningCardLabel}!`,
      rng,
      trickWinner.id
    );

    if (state.trickNumber < 4) {
      state.trickNumber += 1;
      state.trickPlays = [];
      state.trickWinnerId = null;
      state.trickWinningCard = null;
      state.leaderIndex = resolvedWinnerIdx;
      state.currentPlayerIndex = resolvedWinnerIdx;
      return;
    }

    // End of Trick 4 -> Eliminate Chết Tùng players (wonTricks === 0)
    const eliminatedNames: string[] = [];
    for (const p of state.players) {
      if (p.wonTricks === 0) {
        p.eliminated = true;
        eliminatedNames.push(p.name);
      }
    }

    const survivors = state.players.filter((p) => !p.eliminated);
    if (survivors.length === 1) {
      // THẮNG TÙNG! Solo survivor sweeps the table!
      const champ = survivors[0];
      const reward = 2 * (state.players.length - 1);
      state.phase = 'round_over';
      state.isThangTung = true;
      state.winnerId = champ.id;
      state.winReason = `${champ.name} THẮNG TÙNG — quét sạch cả 4 vòng Tồn (+${reward} điểm)!`;
      state.lastBanner = `💀 THẮNG TÙNG! ${champ.name} QUÉT SẠCH BÀN!`;
      state.scores[champ.id] = (state.scores[champ.id] ?? 0) + reward;
      state.lastRoundDelta[champ.id] = reward;
      addCatTeLog(state, '🏆', state.winReason, rng, champ.id);
      return;
    }

    // 2+ survivors advance to Trick 5 — Chưng Bài!
    state.phase = 'chung_round';
    state.trickNumber = 5;
    state.trickPlays = [];
    state.trickWinnerId = null;
    state.trickWinningCard = null;
    state.leaderIndex = resolvedWinnerIdx;
    state.currentPlayerIndex = resolvedWinnerIdx;

    if (eliminatedNames.length > 0) {
      state.lastBanner = `💀 CHẾT TÙNG: ${eliminatedNames.join(', ')}! 👑 VÒNG 5 CHƯNG BÀI!`;
      addCatTeLog(
        state,
        '💀',
        `${eliminatedNames.join(', ')} bị Chết Tùng! ${trickWinner.name} dẫn đầu Vòng 5 Chưng Bài.`,
        rng
      );
    } else {
      state.lastBanner = `👑 VÒNG 5 — ${trickWinner.name} CHƯNG BÀI!`;
      addCatTeLog(
        state,
        '👑',
        `Tất cả đều có Tồn! ${trickWinner.name} ra bài Chưng Vòng 5.`,
        rng,
        trickWinner.id
      );
    }
    return;
  }

  // End of Trick 5 (Chưng Bài) -> Auto-resolve Trick 6 (Lật Lá Cuối)!
  const chungWinner = trickWinner;
  const survivors = state.players.filter((p) => !p.eliminated && p.hand.length > 0);
  const ledCard = chungWinner.hand[0];

  let finalWinner = chungWinner;
  let bestCard = ledCard;

  for (const s of survivors) {
    const c = s.hand[0];
    if (c && ledCard && c.suit === ledCard.suit && c.rank > bestCard.rank) {
      finalWinner = s;
      bestCard = c;
    }
  }

  const finalReveals: CatTeFinalReveal[] = survivors.map((s) => {
    const c = s.hand[0];
    return {
      playerId: s.id,
      playerName: s.name,
      card: { ...c },
      isLeader: s.id === chungWinner.id,
      isWinner: s.id === finalWinner.id,
      matchesLedSuit: Boolean(ledCard && c.suit === ledCard.suit),
    };
  });

  // Clear last cards from survivors' hands now that Trick 6 revealed them
  for (const s of survivors) {
    s.hand = [];
  }

  const chetTungCount = state.players.filter((p) => p.eliminated).length;
  const reward = state.players.length - 1 + chetTungCount;

  state.trickNumber = 6;
  state.phase = 'round_over';
  state.finalReveals = finalReveals;
  state.winnerId = finalWinner.id;
  state.scores[finalWinner.id] = (state.scores[finalWinner.id] ?? 0) + reward;
  state.lastRoundDelta[finalWinner.id] = reward;
  state.winReason = `${finalWinner.name} thắng Vòng 6 với lá cuối ${formatCatTeCard(bestCard)} (+${reward} điểm)!`;
  state.lastBanner = `🏆 ${finalWinner.name} THẮNG VÒNG 6 (${formatCatTeCard(bestCard)})!`;

  addCatTeLog(
    state,
    '🏆',
    `Vòng 6 (Lật Lá Cuối — ${chungWinner.name} ra ${formatCatTeCard(ledCard)}): ${finalWinner.name} thắng với ${formatCatTeCard(bestCard)} (+${reward}đ)!`,
    rng,
    finalWinner.id
  );
}

export function createInitialCatTeState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<CatTeSettings>,
  rng: RngProvider = defaultRng
): CatTeState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Cát Tê 6 Lá.');
  }

  const trimmed = playerInputs.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
  }));
  const settings = normalizeCatTeSettings(partialSettings);
  const scores: Record<string, number> = {};
  for (const p of trimmed) scores[p.id] = 0;

  return buildFreshCatTeRound(trimmed, settings, 1, 0, scores, rng);
}

export function applyCatTeAction(
  prevState: CatTeState,
  action: CatTeAction,
  rng: RngProvider = defaultRng
): CatTeActionResult {
  const actor = getCatTePlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  if (action.type === 'NEXT_ROUND' || action.type === 'REMATCH') {
    const basePlayers = prevState.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
    }));

    if (action.type === 'REMATCH') {
      const freshScores: Record<string, number> = {};
      for (const p of basePlayers) freshScores[p.id] = 0;
      const next = buildFreshCatTeRound(
        basePlayers,
        { ...prevState.settings },
        1,
        0,
        freshScores,
        rng
      );
      return { state: next, ok: true };
    }

    const winnerIdx = prevState.winnerId
      ? prevState.players.findIndex((p) => p.id === prevState.winnerId)
      : 0;
    const nextLeader = winnerIdx >= 0 ? winnerIdx : (prevState.leaderIndex + 1) % basePlayers.length;
    const next = buildFreshCatTeRound(
      basePlayers,
      { ...prevState.settings },
      prevState.round + 1,
      nextLeader,
      prevState.scores,
      rng
    );
    return { state: next, ok: true };
  }

  if (prevState.phase === 'round_over') {
    return { state: prevState, ok: false, error: 'Ván bài đã kết thúc.' };
  }

  const current = getCurrentCatTePlayer(prevState);
  if (current.id !== action.playerId) {
    return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn!' };
  }
  if (current.eliminated) {
    return { state: prevState, ok: false, error: 'Bạn đã bị Chết Tùng trong ván này.' };
  }

  const cardIdx = current.hand.findIndex((c) => c.id === action.cardId);
  if (cardIdx === -1) {
    return { state: prevState, ok: false, error: 'Lá bài không có trên tay bạn!' };
  }
  const card = current.hand[cardIdx];

  if (action.type === 'FOLD_CARD') {
    if (prevState.trickWinningCard === null) {
      return {
        state: prevState,
        ok: false,
        error: 'Người đi đầu vòng phải đánh bài ngửa, không được úp!',
      };
    }

    const next = cloneCatTeState(prevState);
    const activePlayer = getCurrentCatTePlayer(next);
    activePlayer.hand.splice(cardIdx, 1);
    activePlayer.foldedCount += 1;

    next.trickPlays.push({
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      action: 'fold',
      card: { ...card },
      beatPrevious: false,
    });
    next.lastBanner = null;

    addCatTeLog(next, '🙈', `${activePlayer.name} úp 1 lá xuống bàn.`, rng, activePlayer.id);

    const activeCount = next.players.filter((p) => !p.eliminated).length;
    if (next.trickPlays.length >= activeCount) {
      finalizeTrickAndAdvance(next, rng);
    } else {
      next.currentPlayerIndex = getNextActivePlayerIndex(next.players, next.currentPlayerIndex);
    }

    return { state: next, ok: true };
  }

  if (action.type === 'PLAY_CARD') {
    if (!canCatTeCardBeat(card, prevState.trickWinningCard)) {
      return {
        state: prevState,
        ok: false,
        error: `Phải đánh lá CÙNG CHẤT và LỚN HƠN ${formatCatTeCard(prevState.trickWinningCard!)} (hoặc chọn Úp Bài)!`,
      };
    }

    const next = cloneCatTeState(prevState);
    const activePlayer = getCurrentCatTePlayer(next);
    const isLeading = next.trickWinningCard === null;

    activePlayer.hand.splice(cardIdx, 1);
    next.trickPlays.push({
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      action: 'play',
      card: { ...card },
      beatPrevious: !isLeading,
    });
    next.trickWinnerId = activePlayer.id;
    next.trickWinningCard = { ...card };

    if (isLeading) {
      next.lastBanner =
        next.phase === 'chung_round'
          ? `👑 ${activePlayer.name} CHƯNG ${formatCatTeCard(card)}!`
          : null;
      addCatTeLog(
        next,
        next.phase === 'chung_round' ? '👑' : '🃏',
        next.phase === 'chung_round'
          ? `${activePlayer.name} chưng ${formatCatTeCard(card)} ở Vòng 5!`
          : `${activePlayer.name} đánh mở vòng ${formatCatTeCard(card)}.`,
        rng,
        activePlayer.id
      );
    } else {
      next.lastBanner =
        next.phase === 'chung_round'
          ? `🔥 ${activePlayer.name} CƯỚP CHƯNG (${formatCatTeCard(card)})!`
          : `🔥 ĂN BÀI! ${activePlayer.name} (${formatCatTeCard(card)})`;
      addCatTeLog(
        next,
        '🔥',
        `${activePlayer.name} ăn bài với ${formatCatTeCard(card)}!`,
        rng,
        activePlayer.id
      );
    }

    const activeCount = next.players.filter((p) => !p.eliminated).length;
    if (next.trickPlays.length >= activeCount) {
      finalizeTrickAndAdvance(next, rng);
    } else {
      next.currentPlayerIndex = getNextActivePlayerIndex(next.players, next.currentPlayerIndex);
    }

    return { state: next, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
}
