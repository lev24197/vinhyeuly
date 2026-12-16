import {
  WORD_SCRAMBLE_PACK_META,
  WORD_SCRAMBLE_WORDS,
  isValidWordScramblePack,
  normalizeVietnameseWord,
} from './words.js';
import {
  DEFAULT_WORD_SCRAMBLE_SETTINGS,
  type GameLogEntry,
  type RngProvider,
  type WordScrambleAction,
  type WordScrambleActionResult,
  type WordScramblePack,
  type WordScramblePlayer,
  type WordScramblePlayerInput,
  type WordScrambleRoundRecord,
  type WordScrambleSettings,
  type WordScrambleState,
  type WordScrambleWordEntry,
} from './types.js';

const defaultWordScrambleRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

export const WORD_SCRAMBLE_HINT_COST = 15;
export const WORD_SCRAMBLE_BASE_REWARD = 100;

function normalizeSettings(partial?: Partial<WordScrambleSettings>): WordScrambleSettings {
  const totalRounds = Math.max(
    3,
    Math.min(20, Math.floor(partial?.totalRounds ?? DEFAULT_WORD_SCRAMBLE_SETTINGS.totalRounds))
  );
  const pack: WordScramblePack = isValidWordScramblePack(partial?.pack)
    ? partial.pack
    : DEFAULT_WORD_SCRAMBLE_SETTINGS.pack;
  return { totalRounds, pack };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '🔀',
  playerId?: string
): GameLogEntry {
  return {
    id: `ws_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly WordScramblePlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

/**
 * Deterministically scrambles `letters` using `rng`, guaranteed never to equal
 * the original sequence whenever at least 2 distinct characters exist.
 */
export function scrambleLetters(
  letters: readonly string[],
  rng: RngProvider = defaultWordScrambleRng
): string[] {
  const originalKey = letters.join('');
  if (letters.length <= 1 || new Set(letters).size <= 1) {
    return [...letters];
  }

  let candidate = [...letters];
  for (let attempt = 0; attempt < 12; attempt += 1) {
    candidate = [...letters];
    for (let i = candidate.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng.nextFloat() * (i + 1)) % (i + 1);
      const tmp = candidate[i];
      candidate[i] = candidate[j];
      candidate[j] = tmp;
    }
    if (candidate.join('') !== originalKey) {
      return candidate;
    }
  }

  // Deterministic fallback swap guaranteeing candidate !== original
  candidate = [...letters];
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

function pickNextWord(
  pack: WordScramblePack,
  usedWordIds: readonly string[],
  rng: RngProvider
): WordScrambleWordEntry {
  const pool =
    pack === 'mix'
      ? WORD_SCRAMBLE_WORDS
      : WORD_SCRAMBLE_WORDS.filter((w) => w.pack === pack);
  const safePool = pool.length > 0 ? pool : WORD_SCRAMBLE_WORDS;
  const usedSet = new Set(usedWordIds);
  const fresh = safePool.filter((w) => !usedSet.has(w.id));
  const candidates = fresh.length > 0 ? fresh : safePool;
  const idx = Math.floor(rng.nextFloat() * candidates.length) % candidates.length;
  const picked = candidates[idx];
  return {
    ...picked,
    letters: [...picked.letters],
    syllableLengths: [...picked.syllableLengths],
  };
}

export function isMatchingVietnameseGuess(
  guess: string,
  target: WordScrambleWordEntry
): boolean {
  const cleanGuess = guess.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleanGuess) return false;
  const exactTarget = target.letters.join('').toUpperCase();
  if (cleanGuess === exactTarget) return true;
  return normalizeVietnameseWord(cleanGuess) === normalizeVietnameseWord(target.display);
}

function buildFreshMatch(
  inputs: readonly WordScramblePlayerInput[],
  settings: WordScrambleSettings,
  roundWins: Record<string, number>,
  rng: RngProvider
): WordScrambleState {
  const clamped = inputs.slice(0, 4);
  const players: WordScramblePlayer[] = clamped.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#0284C7'),
    isBot: Boolean(p.isBot),
    score: 0,
    solvedCount: 0,
    skippedCount: 0,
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
  const firstWord = pickNextWord(settings.pack, [], rng);
  const scrambled = scrambleLetters(firstWord.letters, rng);
  const packMeta = WORD_SCRAMBLE_PACK_META[settings.pack];
  const activePlayer = players[0];
  const startMsg = `Bắt đầu gói ${packMeta.emoji} ${packMeta.label} (${settings.totalRounds} vòng)! Lượt ${activePlayer?.name ?? 'P1'} ghép chữ!`;

  return {
    phase: 'playing',
    settings,
    pack: settings.pack,
    currentRound: 1,
    totalRounds: settings.totalRounds,
    currentTurnIndex: 0,
    currentWord: firstWord,
    scrambledLetters: scrambled,
    revealedIndices: [],
    hintsUsedThisRound: 0,
    pendingHintDebt: 0,
    wrongAttemptsThisRound: 0,
    usedWordIds: [firstWord.id],
    history: [],
    players,
    scores: buildScoresMap(players),
    roundWins: normalizedRoundWins,
    winnerId: null,
    winReason: null,
    statusText: `Vòng 1/${settings.totalRounds} — Lượt ${activePlayer?.name ?? 'P1'} xếp lại từ khóa!`,
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0, '🔀')],
    updatedAt: now,
  };
}

function advanceRoundOrFinish(
  state: WordScrambleState,
  nextPlayers: WordScramblePlayer[],
  record: WordScrambleRoundRecord,
  eventText: string,
  eventEmoji: string,
  now: number,
  rng: RngProvider
): WordScrambleState {
  const nextHistory = [...state.history, record];
  const nextLogs = [
    ...state.logs.slice(-24),
    createLog(eventText, now, state.logs.length, eventEmoji, record.playerId),
  ];

  if (state.currentRound >= state.totalRounds) {
    const sorted = [...nextPlayers].sort(
      (a, b) => b.score - a.score || b.solvedCount - a.solvedCount
    );
    const top = sorted[0];
    const isTie =
      sorted.length >= 2 &&
      sorted[0].score === sorted[1].score &&
      sorted[0].solvedCount === sorted[1].solvedCount;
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
      ? `🤝 Hòa điểm siêu kịch tính (${top?.score ?? 0}đ)! Cả hai đều là bậc thầy đảo chữ!`
      : `🏆 ${top?.name ?? 'Người chơi'} chiến thắng với ${top?.score ?? 0}đ (${top?.solvedCount ?? 0} từ chính xác)!`;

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
  const nextWord = pickNextWord(state.pack, state.usedWordIds, rng);
  const nextScrambled = scrambleLetters(nextWord.letters, rng);
  const nextActive = nextPlayers[nextTurnIndex];

  return {
    ...state,
    phase: 'playing',
    currentRound: nextRound,
    currentTurnIndex: nextTurnIndex,
    currentWord: nextWord,
    scrambledLetters: nextScrambled,
    revealedIndices: [],
    hintsUsedThisRound: 0,
    pendingHintDebt: 0,
    wrongAttemptsThisRound: 0,
    usedWordIds: [...state.usedWordIds, nextWord.id],
    history: nextHistory,
    players: nextPlayers,
    scores: buildScoresMap(nextPlayers),
    statusText: `Vòng ${nextRound}/${state.totalRounds} — Lượt ${nextActive?.name ?? 'P1'} ghép chữ!`,
    lastEvent: eventText,
    logs: nextLogs,
    updatedAt: now,
  };
}

export function createInitialWordScrambleState(
  playerInputs: readonly WordScramblePlayerInput[],
  settings?: Partial<WordScrambleSettings>,
  rng: RngProvider = defaultWordScrambleRng
): WordScrambleState {
  const normalized = normalizeSettings(settings);
  return buildFreshMatch(playerInputs, normalized, {}, rng);
}

export function applyWordScrambleAction(
  state: WordScrambleState,
  action: WordScrambleAction,
  rng: RngProvider = defaultWordScrambleRng
): WordScrambleActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'CHANGE_PACK') {
    if (!isValidWordScramblePack(action.pack)) {
      return { state, ok: false, error: 'Gói chủ đề không hợp lệ.' };
    }
    const nextSettings: WordScrambleSettings = {
      ...state.settings,
      pack: action.pack,
    };
    const nextState = buildFreshMatch(state.players, nextSettings, state.roundWins, rng);
    const meta = WORD_SCRAMBLE_PACK_META[action.pack];
    const msg = `Đổi sang gói ${meta.emoji} ${meta.label} — ván mới bắt đầu!`;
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
      action.type === 'REMATCH' && isValidWordScramblePack(action.pack)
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
    return { state, ok: false, error: `Chưa đến lượt của bạn (đang là lượt ${activePlayer.name}).` };
  }

  if (action.type === 'USE_HINT') {
    const maxHints = Math.max(0, state.currentWord.letters.length - 1);
    if (state.revealedIndices.length >= maxHints) {
      return { state, ok: false, error: 'Đã mở tối đa gợi ý cho từ này!' };
    }

    let nextRevealIdx = -1;
    for (let i = 0; i < state.currentWord.letters.length; i += 1) {
      if (!state.revealedIndices.includes(i)) {
        nextRevealIdx = i;
        break;
      }
    }
    if (nextRevealIdx < 0) {
      return { state, ok: false, error: 'Không còn chữ nào để mở gợi ý.' };
    }

    const immediateDeduct = Math.min(activePlayer.score, WORD_SCRAMBLE_HINT_COST);
    const deferredDebt = WORD_SCRAMBLE_HINT_COST - immediateDeduct;
    const nextPlayers = state.players.map((p, idx) =>
      idx === state.currentTurnIndex ? { ...p, score: p.score - immediateDeduct } : p
    );
    const revealedLetter = state.currentWord.letters[nextRevealIdx];
    const hintMsg = `💡 ${activePlayer.name} mở chữ thứ ${nextRevealIdx + 1}: "${revealedLetter}" (-${WORD_SCRAMBLE_HINT_COST}đ)!`;

    return {
      state: {
        ...state,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        revealedIndices: [...state.revealedIndices, nextRevealIdx],
        hintsUsedThisRound: state.hintsUsedThisRound + 1,
        pendingHintDebt: state.pendingHintDebt + deferredDebt,
        statusText: hintMsg,
        lastEvent: hintMsg,
        logs: [
          ...state.logs.slice(-24),
          createLog(hintMsg, now, state.logs.length, '💡', activePlayer.id),
        ],
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'SKIP_WORD') {
    const nextPlayers = state.players.map((p, idx) =>
      idx === state.currentTurnIndex
        ? { ...p, skippedCount: p.skippedCount + 1, streak: 0 }
        : p
    );
    const record: WordScrambleRoundRecord = {
      roundNumber: state.currentRound,
      wordId: state.currentWord.id,
      pack: state.currentWord.pack,
      display: state.currentWord.display,
      emoji: state.currentWord.emoji,
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      solved: false,
      skipped: true,
      hintsUsed: state.hintsUsedThisRound,
      pointsAwarded: 0,
    };
    const skipMsg = `⏭️ ${activePlayer.name} bỏ qua — đáp án là ${state.currentWord.emoji} ${state.currentWord.display}!`;
    return {
      state: advanceRoundOrFinish(state, nextPlayers, record, skipMsg, '⏭️', now, rng),
      ok: true,
    };
  }

  if (action.type === 'SUBMIT_GUESS') {
    const rawGuess = typeof action.guess === 'string' ? action.guess.trim() : '';
    if (!rawGuess) {
      return { state, ok: false, error: 'Hãy ghép chữ trước khi gửi đáp án!' };
    }

    if (!isMatchingVietnameseGuess(rawGuess, state.currentWord)) {
      const nextWrong = state.wrongAttemptsThisRound + 1;
      const wrongMsg = `Chưa chính xác! Thử đổi vị trí các ô chữ hoặc bấm 💡 Gợi ý nhé!`;
      return {
        state: {
          ...state,
          wrongAttemptsThisRound: nextWrong,
          statusText: wrongMsg,
          lastEvent: `❌ ${activePlayer.name} đoán chưa đúng (lần ${nextWrong})`,
          updatedAt: now,
        },
        ok: true,
      };
    }

    const nextStreak = activePlayer.streak + 1;
    const streakBonus = nextStreak >= 2 ? (nextStreak - 1) * 20 : 0;
    const pointsAwarded = Math.max(
      25,
      WORD_SCRAMBLE_BASE_REWARD + streakBonus - state.pendingHintDebt
    );

    const nextPlayers = state.players.map((p, idx) =>
      idx === state.currentTurnIndex
        ? {
            ...p,
            score: p.score + pointsAwarded,
            solvedCount: p.solvedCount + 1,
            streak: nextStreak,
            bestStreak: Math.max(p.bestStreak, nextStreak),
          }
        : p
    );

    const record: WordScrambleRoundRecord = {
      roundNumber: state.currentRound,
      wordId: state.currentWord.id,
      pack: state.currentWord.pack,
      display: state.currentWord.display,
      emoji: state.currentWord.emoji,
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      solved: true,
      skipped: false,
      hintsUsed: state.hintsUsedThisRound,
      pointsAwarded,
    };

    const winMsg =
      nextStreak >= 2
        ? `🎉 ${activePlayer.name} giải chuẩn ${state.currentWord.emoji} ${state.currentWord.display} (+${pointsAwarded}đ · 🔥 Chuỗi ${nextStreak})!`
        : `🎉 ${activePlayer.name} giải chuẩn ${state.currentWord.emoji} ${state.currentWord.display} (+${pointsAwarded}đ)!`;

    return {
      state: advanceRoundOrFinish(state, nextPlayers, record, winMsg, '🎉', now, rng),
      ok: true,
    };
  }

  return { state, ok: false, error: 'Hành động không được hỗ trợ.' };
}
