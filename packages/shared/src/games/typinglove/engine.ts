import {
  TYPING_LOVE_PACK_META,
  TYPING_LOVE_QUOTES,
  isValidTypingLovePack,
} from './quotes.js';
import {
  DEFAULT_TYPING_LOVE_SETTINGS,
  type GameLogEntry,
  type RngProvider,
  type TypingLoveAction,
  type TypingLoveActionResult,
  type TypingLovePack,
  type TypingLovePlayer,
  type TypingLovePlayerInput,
  type TypingLoveQuoteEntry,
  type TypingLoveRoundRecord,
  type TypingLoveSettings,
  type TypingLoveState,
} from './types.js';

export const TYPING_LOVE_BASE_REWARD = 120;
export const TYPING_LOVE_STREAK_STEP = 20;

const defaultTypingLoveRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function normalizeSettings(partial?: Partial<TypingLoveSettings>): TypingLoveSettings {
  const totalRounds = Math.max(
    3,
    Math.min(15, Math.floor(partial?.totalRounds ?? DEFAULT_TYPING_LOVE_SETTINGS.totalRounds))
  );
  const pack: TypingLovePack = isValidTypingLovePack(partial?.pack)
    ? partial.pack
    : DEFAULT_TYPING_LOVE_SETTINGS.pack;
  return { totalRounds, pack };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '⌨️',
  playerId?: string
): GameLogEntry {
  return {
    id: `tl_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly TypingLovePlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

/**
 * Deterministically scrambles word chips so the tray order NEVER equals
 * the original sentence order (whenever at least 2 distinct words exist).
 */
export function scrambleWordChips(
  words: readonly string[],
  rng: RngProvider = defaultTypingLoveRng
): string[] {
  const originalKey = words.join('|');
  if (words.length <= 1 || new Set(words).size <= 1) {
    return [...words];
  }

  let candidate = [...words];
  for (let attempt = 0; attempt < 12; attempt += 1) {
    candidate = [...words];
    for (let i = candidate.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng.nextFloat() * (i + 1)) % (i + 1);
      const tmp = candidate[i];
      candidate[i] = candidate[j];
      candidate[j] = tmp;
    }
    if (candidate.join('|') !== originalKey) {
      return candidate;
    }
  }

  // Deterministic fallback swap guaranteeing candidate !== original
  candidate = [...words];
  for (let i = 1; i < candidate.length; i += 1) {
    if (candidate[i] !== candidate[0]) {
      const tmp = candidate[0];
      candidate[0] = candidate[i];
      candidate[i] = tmp;
      break;
    }
  }
  return candidate;
}

export function computeTypingLoveWpm(wordCount: number, elapsedMs: number): number {
  const safeWords = Math.max(1, wordCount);
  const safeSeconds = Math.max(1.2, elapsedMs / 1000);
  return Math.max(12, Math.min(180, Math.round((safeWords / safeSeconds) * 60)));
}

export function computeTypingLoveAccuracy(wordCount: number, mistakes: number): number {
  const safeWords = Math.max(1, wordCount);
  const safeMistakes = Math.max(0, Math.floor(mistakes));
  return Math.max(0, Math.min(100, Math.round((safeWords / (safeWords + safeMistakes)) * 100)));
}

function pickNextQuote(
  pack: TypingLovePack,
  usedQuoteIds: readonly string[],
  rng: RngProvider
): TypingLoveQuoteEntry {
  const pool =
    pack === 'mix'
      ? TYPING_LOVE_QUOTES
      : TYPING_LOVE_QUOTES.filter((q) => q.pack === pack);
  const safePool = pool.length > 0 ? pool : TYPING_LOVE_QUOTES;
  const usedSet = new Set(usedQuoteIds);
  const fresh = safePool.filter((q) => !usedSet.has(q.id));
  const candidates = fresh.length > 0 ? fresh : safePool;
  const idx = Math.floor(rng.nextFloat() * candidates.length) % candidates.length;
  const picked = candidates[idx];
  return {
    ...picked,
    words: [...picked.words],
  };
}

function buildFreshMatch(
  inputs: readonly TypingLovePlayerInput[],
  settings: TypingLoveSettings,
  roundWins: Record<string, number>,
  rng: RngProvider
): TypingLoveState {
  const clamped = inputs.slice(0, 4);
  const players: TypingLovePlayer[] = clamped.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    score: 0,
    completedCount: 0,
    skippedCount: 0,
    totalWpmSum: 0,
    avgWpm: 0,
    bestWpm: 0,
    totalAccuracySum: 0,
    accuracyPct: 100,
    streak: 0,
    bestStreak: 0,
  }));

  const normalizedRoundWins: Record<string, number> = { ...roundWins };
  for (const p of players) {
    if (typeof normalizedRoundWins[p.id] !== 'number') {
      normalizedRoundWins[p.id] = 0;
    }
  }

  const now = rng.now();
  const firstQuote = pickNextQuote(settings.pack, [], rng);
  const scrambledWords = scrambleWordChips(firstQuote.words, rng);
  const packMeta = TYPING_LOVE_PACK_META[settings.pack];
  const activePlayer = players[0];
  const startMsg = `Bắt đầu gói ${packMeta.emoji} ${packMeta.label} (${settings.totalRounds} vòng)! Lượt ${activePlayer?.name ?? 'P1'} ghép thơ tình!`;

  return {
    phase: 'playing',
    settings,
    pack: settings.pack,
    currentRound: 1,
    totalRounds: settings.totalRounds,
    currentTurnIndex: 0,
    currentQuote: firstQuote,
    scrambledWords,
    usedQuoteIds: [firstQuote.id],
    history: [],
    players,
    scores: buildScoresMap(players),
    roundWins: normalizedRoundWins,
    winnerId: null,
    winReason: null,
    statusText: `Vòng 1/${settings.totalRounds} — Lượt ${activePlayer?.name ?? 'P1'} hoàn thành câu thơ!`,
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0, '⌨️')],
    updatedAt: now,
  };
}

function advanceRoundOrFinish(
  state: TypingLoveState,
  nextPlayers: TypingLovePlayer[],
  record: TypingLoveRoundRecord,
  eventText: string,
  eventEmoji: string,
  now: number,
  rng: RngProvider
): TypingLoveState {
  const nextHistory = [...state.history, record];
  const nextLogs = [
    ...state.logs.slice(-24),
    createLog(eventText, now, state.logs.length, eventEmoji, record.playerId),
  ];

  if (state.currentRound >= state.totalRounds) {
    const sorted = [...nextPlayers].sort(
      (a, b) => b.score - a.score || b.avgWpm - a.avgWpm || b.completedCount - a.completedCount
    );
    const top = sorted[0];
    const isTie =
      sorted.length >= 2 &&
      sorted[0].score === sorted[1].score &&
      sorted[0].avgWpm === sorted[1].avgWpm;
    const winnerId = isTie ? null : (top?.id ?? null);
    const nextRoundWins = { ...state.roundWins };
    if (winnerId) {
      nextRoundWins[winnerId] = (nextRoundWins[winnerId] ?? 0) + 1;
    } else if (isTie) {
      for (const p of nextPlayers) {
        if (p.score === top?.score) {
          nextRoundWins[p.id] = (nextRoundWins[p.id] ?? 0) + 1;
        }
      }
    }

    const winReason = isTie
      ? `🤝 Hòa điểm ngọt ngào (${top?.score ?? 0}đ)! Cả hai đều là thi sĩ tốc độ!`
      : `🏆 ${top?.name ?? 'Người chơi'} vô địch với ${top?.score ?? 0}đ (TB ${top?.avgWpm ?? 0} WPM)!`;

    return {
      ...state,
      phase: 'game_over',
      players: nextPlayers,
      scores: buildScoresMap(nextPlayers),
      roundWins: nextRoundWins,
      history: nextHistory,
      winnerId,
      winReason,
      statusText: winReason,
      lastEvent: eventText,
      logs: [...nextLogs.slice(-24), createLog(winReason, now, state.logs.length + 1, '🏆')],
      updatedAt: now,
    };
  }

  const nextRound = state.currentRound + 1;
  const nextTurnIndex =
    nextPlayers.length > 0 ? (state.currentTurnIndex + 1) % nextPlayers.length : 0;
  const nextQuote = pickNextQuote(state.pack, state.usedQuoteIds, rng);
  const nextScrambled = scrambleWordChips(nextQuote.words, rng);
  const nextActive = nextPlayers[nextTurnIndex];

  return {
    ...state,
    phase: 'playing',
    currentRound: nextRound,
    currentTurnIndex: nextTurnIndex,
    currentQuote: nextQuote,
    scrambledWords: nextScrambled,
    usedQuoteIds: [...state.usedQuoteIds, nextQuote.id],
    history: nextHistory,
    players: nextPlayers,
    scores: buildScoresMap(nextPlayers),
    statusText: `Vòng ${nextRound}/${state.totalRounds} — Lượt ${nextActive?.name ?? 'P1'} ghép thơ tình!`,
    lastEvent: eventText,
    logs: nextLogs,
    updatedAt: now,
  };
}

export function createInitialTypingLoveState(
  playerInputs: readonly TypingLovePlayerInput[],
  settings?: Partial<TypingLoveSettings>,
  rng: RngProvider = defaultTypingLoveRng
): TypingLoveState {
  const normalized = normalizeSettings(settings);
  return buildFreshMatch(playerInputs, normalized, {}, rng);
}

export function applyTypingLoveAction(
  state: TypingLoveState,
  action: TypingLoveAction,
  rng: RngProvider = defaultTypingLoveRng
): TypingLoveActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'CHANGE_PACK') {
    if (!isValidTypingLovePack(action.pack)) {
      return { state, ok: false, error: 'Gói tuyển tập không hợp lệ.' };
    }
    const nextSettings: TypingLoveSettings = {
      ...state.settings,
      pack: action.pack,
    };
    const nextState = buildFreshMatch(state.players, nextSettings, state.roundWins, rng);
    const meta = TYPING_LOVE_PACK_META[action.pack];
    const msg = `Đổi sang gói ${meta.emoji} ${meta.label} — ván thơ mới bắt đầu!`;
    return {
      state: {
        ...nextState,
        lastEvent: msg,
        logs: [createLog(msg, now, 0, meta.emoji, action.playerId)],
      },
      ok: true,
    };
  }

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    const nextPack =
      action.type === 'REMATCH' && isValidTypingLovePack(action.pack)
        ? action.pack
        : state.pack;
    return {
      state: buildFreshMatch(
        state.players,
        { ...state.settings, pack: nextPack },
        state.roundWins,
        rng
      ),
      ok: true,
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Ván đấu đã kết thúc.' };
  }

  const activePlayer = state.players[state.currentTurnIndex];
  if (!activePlayer) {
    return { state, ok: false, error: 'Không tìm thấy người chơi hiện tại.' };
  }
  if (action.playerId !== activePlayer.id) {
    return {
      state,
      ok: false,
      error: `Chưa đến lượt của bạn (đang là lượt ${activePlayer.name}).`,
    };
  }

  if (action.type === 'SKIP_QUOTE') {
    const nextPlayers = state.players.map((p, idx) =>
      idx === state.currentTurnIndex
        ? { ...p, skippedCount: p.skippedCount + 1, streak: 0 }
        : p
    );
    const record: TypingLoveRoundRecord = {
      roundNumber: state.currentRound,
      quoteId: state.currentQuote.id,
      pack: state.currentQuote.pack,
      text: state.currentQuote.text,
      emoji: state.currentQuote.emoji,
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      completed: false,
      skipped: true,
      elapsedMs: 0,
      mistakes: 0,
      wpm: 0,
      accuracyPct: 0,
      pointsAwarded: 0,
    };
    const skipMsg = `⏭️ ${activePlayer.name} bỏ qua câu thơ vòng ${state.currentRound}!`;
    return {
      state: advanceRoundOrFinish(state, nextPlayers, record, skipMsg, '⏭️', now, rng),
      ok: true,
    };
  }

  if (action.type === 'COMPLETE_QUOTE') {
    const safeElapsedMs = Math.max(
      1200,
      Math.min(180_000, Number.isFinite(action.elapsedMs) ? Math.round(action.elapsedMs) : 8000)
    );
    const safeMistakes = Math.max(
      0,
      Math.min(50, Number.isFinite(action.mistakes) ? Math.floor(action.mistakes) : 0)
    );

    const wordCount = state.currentQuote.words.length;
    const wpm = computeTypingLoveWpm(wordCount, safeElapsedMs);
    const accuracyPct = computeTypingLoveAccuracy(wordCount, safeMistakes);
    const nextStreak = activePlayer.streak + 1;
    const streakBonus = nextStreak >= 2 ? (nextStreak - 1) * TYPING_LOVE_STREAK_STEP : 0;
    const speedBonus = Math.min(80, Math.max(0, Math.round((wpm - 25) * 1.1)));
    const accuracyPenalty = Math.min(40, safeMistakes * 8);
    const pointsAwarded = Math.max(
      60,
      TYPING_LOVE_BASE_REWARD + speedBonus + streakBonus - accuracyPenalty
    );

    const nextPlayers = state.players.map((p, idx) => {
      if (idx !== state.currentTurnIndex) return p;
      const nextCompleted = p.completedCount + 1;
      const nextTotalWpmSum = p.totalWpmSum + wpm;
      const nextTotalAccSum = p.totalAccuracySum + accuracyPct;
      return {
        ...p,
        score: p.score + pointsAwarded,
        completedCount: nextCompleted,
        totalWpmSum: nextTotalWpmSum,
        avgWpm: Math.round(nextTotalWpmSum / nextCompleted),
        bestWpm: Math.max(p.bestWpm, wpm),
        totalAccuracySum: nextTotalAccSum,
        accuracyPct: Math.round(nextTotalAccSum / nextCompleted),
        streak: nextStreak,
        bestStreak: Math.max(p.bestStreak, nextStreak),
      };
    });

    const record: TypingLoveRoundRecord = {
      roundNumber: state.currentRound,
      quoteId: state.currentQuote.id,
      pack: state.currentQuote.pack,
      text: state.currentQuote.text,
      emoji: state.currentQuote.emoji,
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      completed: true,
      skipped: false,
      elapsedMs: safeElapsedMs,
      mistakes: safeMistakes,
      wpm,
      accuracyPct,
      pointsAwarded,
    };

    const doneMsg =
      nextStreak >= 2
        ? `💕 ${activePlayer.name} ghép chuẩn ${wpm} WPM (+${pointsAwarded}đ · 🔥 x${nextStreak})!`
        : `💕 ${activePlayer.name} ghép chuẩn ${wpm} WPM (+${pointsAwarded}đ · ${accuracyPct}%)!`;

    return {
      state: advanceRoundOrFinish(state, nextPlayers, record, doneMsg, '💕', now, rng),
      ok: true,
    };
  }

  return { state, ok: false, error: 'Hành động không được hỗ trợ.' };
}
