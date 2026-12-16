import {
  DEFAULT_DRAWGUESS_SETTINGS,
  type DrawGuessAction,
  type DrawGuessActionResult,
  type DrawGuessPlayer,
  type DrawGuessPlayerInput,
  type DrawGuessRng,
  type DrawGuessSettings,
  type DrawGuessState,
  type DrawStroke,
  type DrawWordEntry,
  type GuessEntry,
} from './types.js';
import {
  DRAW_WORD_BANK,
  levenshteinDistance,
  normalizeVietnameseGuess,
} from './words.js';

export const MAX_DRAW_STROKES = 250;
export const MAX_POINTS_PER_STROKE = 600;
export const MAX_GUESS_LOG = 100;
export const HINT_MAX_RATIO = 0.4;
export const DRAWER_GUESS_BONUS = 80;
export const MIN_GUESSER_POINTS = 100;
export const MAX_GUESSER_POINTS = 250;

export const defaultDrawGuessRng: DrawGuessRng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let idCounter = 1;

function nextId(prefix: string, now: number): string {
  return `${prefix}_${now}_${idCounter++}`;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function round3(value: number): number {
  return Math.round(clamp(value, 0, 1) * 1000) / 1000;
}

function shuffle<T>(items: readonly T[], rng: DrawGuessRng): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(clamp(rng.nextFloat(), 0, 0.9999999) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cloneState(state: DrawGuessState): DrawGuessState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    wordChoices: state.wordChoices.map((w) => ({ ...w })),
    currentWord: state.currentWord ? { ...state.currentWord } : null,
    revealedIndices: [...state.revealedIndices],
    strokes: state.strokes.map((s) => ({
      ...s,
      points: s.points.map(([x, y]) => [x, y] as [number, number]),
    })),
    guessedPlayerIds: [...state.guessedPlayerIds],
    guesses: state.guesses.map((g) => ({ ...g })),
    usedWords: [...state.usedWords],
  };
}

function sanitizeStroke(raw: DrawStroke, now: number): DrawStroke | null {
  if (!raw || !Array.isArray(raw.points) || raw.points.length === 0) {
    return null;
  }

  let rawPoints = raw.points;
  if (rawPoints.length > MAX_POINTS_PER_STROKE) {
    const sampled: Array<[number, number]> = [];
    const step = (rawPoints.length - 1) / (MAX_POINTS_PER_STROKE - 1);
    for (let i = 0; i < MAX_POINTS_PER_STROKE; i++) {
      const idx = Math.min(rawPoints.length - 1, Math.round(i * step));
      sampled.push(rawPoints[idx]);
    }
    rawPoints = sampled;
  }

  const normalizedPoints: Array<[number, number]> = [];
  for (const pt of rawPoints) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    normalizedPoints.push([round3(Number(pt[0])), round3(Number(pt[1]))]);
  }

  if (normalizedPoints.length === 0) {
    return null;
  }

  return {
    id: typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id.trim() : nextId('stroke', now),
    color: typeof raw.color === 'string' && raw.color.trim().length > 0 ? raw.color.trim() : '#1E293B',
    size: clamp(Number(raw.size) || 6, 1, 48),
    isEraser: Boolean(raw.isEraser),
    points: normalizedPoints,
  };
}

export function pickWordChoices(
  category: string,
  usedWords: readonly string[],
  rng: DrawGuessRng = defaultDrawGuessRng
): DrawWordEntry[] {
  const categoryPool =
    category && category !== 'all'
      ? DRAW_WORD_BANK.filter((entry) => entry.category === category)
      : DRAW_WORD_BANK;

  const basePool = categoryPool.length >= 3 ? categoryPool : DRAW_WORD_BANK;
  const usedSet = new Set(usedWords.map((w) => normalizeVietnameseGuess(w)));
  const freshPool = basePool.filter((entry) => !usedSet.has(normalizeVietnameseGuess(entry.word)));

  const source = freshPool.length >= 3 ? freshPool : basePool;
  const shuffled = shuffle(source, rng);

  // Try to provide a pleasant variety of difficulties when possible
  const chosen: DrawWordEntry[] = [];
  const chosenNorms = new Set<string>();

  for (const targetDiff of [1, 2, 3] as const) {
    const found = shuffled.find(
      (entry) =>
        entry.difficulty === targetDiff && !chosenNorms.has(normalizeVietnameseGuess(entry.word))
    );
    if (found) {
      chosen.push({ ...found });
      chosenNorms.add(normalizeVietnameseGuess(found.word));
    }
  }

  for (const entry of shuffled) {
    if (chosen.length >= 3) break;
    const norm = normalizeVietnameseGuess(entry.word);
    if (!chosenNorms.has(norm)) {
      chosen.push({ ...entry });
      chosenNorms.add(norm);
    }
  }

  return chosen.slice(0, 3);
}

function getNonSpaceIndices(word: string): number[] {
  const normalized = word.normalize('NFC');
  const indices: number[] = [];
  for (let i = 0; i < normalized.length; i++) {
    if (normalized[i] !== ' ') {
      indices.push(i);
    }
  }
  return indices;
}

export function createInitialDrawGuessState(
  playerInputs: DrawGuessPlayerInput[],
  partialSettings?: Partial<DrawGuessSettings>,
  rng: DrawGuessRng = defaultDrawGuessRng
): DrawGuessState {
  if (!Array.isArray(playerInputs) || playerInputs.length < 1) {
    throw new Error('Cần ít nhất 1 người chơi để bắt đầu Vẽ & Đoán.');
  }

  const settings: DrawGuessSettings = {
    totalRounds: Math.round(
      clamp(partialSettings?.totalRounds ?? DEFAULT_DRAWGUESS_SETTINGS.totalRounds, 1, 10)
    ),
    drawSeconds: Math.round(
      clamp(partialSettings?.drawSeconds ?? DEFAULT_DRAWGUESS_SETTINGS.drawSeconds, 20, 180)
    ),
    category:
      typeof partialSettings?.category === 'string' && partialSettings.category.trim().length > 0
        ? partialSettings.category.trim()
        : DEFAULT_DRAWGUESS_SETTINGS.category,
  };

  const players: DrawGuessPlayer[] = playerInputs.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    score: 0,
  }));

  const now = rng.now();
  const wordChoices = pickWordChoices(settings.category, [], rng);

  return {
    phase: 'choosing_word',
    settings,
    players,
    drawerIndex: 0,
    round: 1,
    turnInRound: 1,
    wordChoices,
    currentWord: null,
    revealedIndices: [],
    strokes: [],
    guessedPlayerIds: [],
    guesses: [],
    roundStartedAt: now,
    roundEndsAt: now + settings.drawSeconds * 1000,
    winnerId: null,
    winReason: null,
    usedWords: [],
  };
}

function fail(state: DrawGuessState, error: string): DrawGuessActionResult {
  return { state, ok: false, error };
}

export function applyDrawGuessAction(
  state: DrawGuessState,
  action: DrawGuessAction,
  rng: DrawGuessRng = defaultDrawGuessRng
): DrawGuessActionResult {
  const player = state.players.find((p) => p.id === action.playerId);
  if (!player) {
    return fail(state, 'Không tìm thấy người chơi trong phòng.');
  }

  const drawer = state.players[state.drawerIndex];
  const now = rng.now();

  switch (action.type) {
    case 'CHOOSE_WORD': {
      if (state.phase !== 'choosing_word') {
        return fail(state, 'Hiện không phải lúc chọn từ khóa.');
      }
      if (!drawer || drawer.id !== action.playerId) {
        return fail(state, 'Chỉ người vẽ mới có thể chọn từ khóa.');
      }
      if (typeof action.wordIndex !== 'number' || !Number.isFinite(action.wordIndex)) {
        return fail(state, 'Lựa chọn từ khóa không hợp lệ.');
      }
      const wordIndex = Math.trunc(action.wordIndex);
      if (wordIndex < 0 || wordIndex >= state.wordChoices.length) {
        return fail(state, 'Lựa chọn từ khóa không hợp lệ.');
      }

      const next = cloneState(state);
      const chosen = next.wordChoices[wordIndex];
      next.currentWord = { ...chosen };
      next.usedWords = [...next.usedWords, chosen.word];
      next.phase = 'drawing';
      next.revealedIndices = [];
      next.strokes = [];
      next.guessedPlayerIds = [];
      next.guesses = [];
      next.roundStartedAt = now;
      next.roundEndsAt = now + next.settings.drawSeconds * 1000;
      return { state: next, ok: true };
    }

    case 'ADD_STROKE': {
      if (state.phase !== 'drawing') {
        return fail(state, 'Hiện không ở giai đoạn vẽ.');
      }
      if (!drawer || drawer.id !== action.playerId) {
        return fail(state, 'Chỉ người vẽ mới được vẽ lên bảng.');
      }
      const sanitized = sanitizeStroke(action.stroke, now);
      if (!sanitized) {
        return fail(state, 'Nét vẽ không hợp lệ.');
      }

      const next = cloneState(state);
      next.strokes = [...next.strokes, sanitized].slice(-MAX_DRAW_STROKES);
      return { state: next, ok: true };
    }

    case 'UNDO_STROKE': {
      if (state.phase !== 'drawing') {
        return fail(state, 'Hiện không ở giai đoạn vẽ.');
      }
      if (!drawer || drawer.id !== action.playerId) {
        return fail(state, 'Chỉ người vẽ mới có thể hoàn tác nét vẽ.');
      }
      if (state.strokes.length === 0) {
        return { state, ok: true };
      }

      const next = cloneState(state);
      next.strokes = next.strokes.slice(0, -1);
      return { state: next, ok: true };
    }

    case 'CLEAR_CANVAS': {
      if (state.phase !== 'drawing') {
        return fail(state, 'Hiện không ở giai đoạn vẽ.');
      }
      if (!drawer || drawer.id !== action.playerId) {
        return fail(state, 'Chỉ người vẽ mới có thể xóa bảng.');
      }

      const next = cloneState(state);
      next.strokes = [];
      return { state: next, ok: true };
    }

    case 'REVEAL_HINT': {
      if (state.phase !== 'drawing' || !state.currentWord) {
        return fail(state, 'Không thể mở gợi ý lúc này.');
      }
      if (!drawer || drawer.id !== action.playerId) {
        return fail(state, 'Chỉ người vẽ mới có thể mở gợi ý.');
      }

      const nonSpaceIndices = getNonSpaceIndices(state.currentWord.word);
      const maxHints = Math.floor(nonSpaceIndices.length * HINT_MAX_RATIO);

      if (state.revealedIndices.length >= maxHints) {
        return fail(state, 'Đã mở tối đa số gợi ý cho từ này.');
      }

      const revealedSet = new Set(state.revealedIndices);
      const unrevealed = nonSpaceIndices.filter((idx) => !revealedSet.has(idx));
      if (unrevealed.length === 0) {
        return fail(state, 'Không còn ký tự để gợi ý.');
      }

      const pickIdx = Math.floor(clamp(rng.nextFloat(), 0, 0.9999999) * unrevealed.length);
      const chosenCharIndex = unrevealed[pickIdx];

      const next = cloneState(state);
      next.revealedIndices = [...next.revealedIndices, chosenCharIndex].sort((a, b) => a - b);
      return { state: next, ok: true };
    }

    case 'SUBMIT_GUESS': {
      if (state.phase !== 'drawing' || !state.currentWord) {
        return fail(state, 'Hiện chưa thể gửi đáp án.');
      }
      if (drawer && drawer.id === action.playerId) {
        return fail(state, 'Người vẽ không thể tự đoán từ của mình.');
      }
      if (state.guessedPlayerIds.includes(action.playerId)) {
        return fail(state, 'Bạn đã đoán đúng từ này rồi!');
      }

      const trimmedText = typeof action.text === 'string' ? action.text.trim() : '';
      if (!trimmedText) {
        return fail(state, 'Vui lòng nhập đáp án.');
      }

      const guessNorm = normalizeVietnameseGuess(trimmedText);
      const targetNorm = normalizeVietnameseGuess(state.currentWord.word);

      const next = cloneState(state);
      const nextGuesser = next.players.find((p) => p.id === action.playerId)!;
      const nextDrawer = next.players[next.drawerIndex];

      // Exact accent-insensitive match
      if (guessNorm.length > 0 && guessNorm === targetNorm) {
        const durationMs = Math.max(1000, next.roundEndsAt - next.roundStartedAt);
        const remainingMs = clamp(next.roundEndsAt - now, 0, durationMs);
        const speedRatio = remainingMs / durationMs;
        const guesserPoints = Math.round(
          MIN_GUESSER_POINTS + speedRatio * (MAX_GUESSER_POINTS - MIN_GUESSER_POINTS)
        );

        nextGuesser.score += guesserPoints;
        if (nextDrawer) {
          nextDrawer.score += DRAWER_GUESS_BONUS;
        }
        next.guessedPlayerIds = [...next.guessedPlayerIds, nextGuesser.id];

        const entry: GuessEntry = {
          id: nextId('guess', now),
          playerId: nextGuesser.id,
          playerName: nextGuesser.name,
          text: `🎉 ${nextGuesser.name} đã đoán chính xác!`,
          status: 'correct',
          timestamp: now,
        };
        next.guesses = [...next.guesses, entry].slice(-MAX_GUESS_LOG);

        const eligibleHumanGuessers = next.players.filter(
          (p, idx) => idx !== next.drawerIndex && !p.isBot
        );
        if (
          eligibleHumanGuessers.length > 0 &&
          eligibleHumanGuessers.every((p) => next.guessedPlayerIds.includes(p.id))
        ) {
          next.phase = 'round_summary';
        }

        return { state: next, ok: true };
      }

      // Close match detection (Levenshtein <= 2 and normalized length >= 4)
      const dist = levenshteinDistance(guessNorm, targetNorm);
      const isClose = guessNorm.length >= 4 && targetNorm.length >= 4 && dist > 0 && dist <= 2;

      const entry: GuessEntry = {
        id: nextId('guess', now),
        playerId: nextGuesser.id,
        playerName: nextGuesser.name,
        text: trimmedText.slice(0, 80),
        status: isClose ? 'close' : 'wrong',
        timestamp: now,
      };
      next.guesses = [...next.guesses, entry].slice(-MAX_GUESS_LOG);
      return { state: next, ok: true };
    }

    case 'END_DRAW_TURN': {
      if (state.phase !== 'drawing' && state.phase !== 'choosing_word') {
        return fail(state, 'Lượt vẽ đã kết thúc.');
      }

      const isDrawer = drawer?.id === action.playerId;
      const isHost = state.players[0]?.id === action.playerId;
      const isTimedOut = now >= state.roundEndsAt;
      const isBotDrawer = Boolean(drawer?.isBot);

      if (!isDrawer && !isHost && !isTimedOut && !isBotDrawer) {
        return fail(state, 'Chỉ người vẽ hoặc khi hết giờ mới có thể kết thúc lượt.');
      }

      const next = cloneState(state);
      if (!next.currentWord && next.wordChoices.length > 0) {
        next.currentWord = { ...next.wordChoices[0] };
      }
      next.phase = 'round_summary';
      return { state: next, ok: true };
    }

    case 'NEXT_DRAW_TURN': {
      if (state.phase !== 'round_summary') {
        return fail(state, 'Chưa thể chuyển sang lượt tiếp theo.');
      }

      const next = cloneState(state);
      const totalPlayers = next.players.length;
      const nextTurnInRound = next.turnInRound + 1;

      if (nextTurnInRound > totalPlayers) {
        if (next.round >= next.settings.totalRounds) {
          // End of game!
          const sorted = [...next.players].sort((a, b) => b.score - a.score);
          const topScore = sorted[0]?.score ?? 0;
          const tiedWinners = sorted.filter((p) => p.score === topScore);

          next.phase = 'game_over';
          next.winnerId = sorted[0]?.id ?? null;
          if (tiedWinners.length > 1) {
            next.winReason = `Hòa điểm cực kỳ ăn ý (${topScore} điểm)!`;
          } else if (sorted[0]) {
            next.winReason = `${sorted[0].name} xuất sắc dẫn đầu với ${topScore} điểm!`;
          } else {
            next.winReason = 'Hoàn thành tất cả vòng vẽ!';
          }
          return { state: next, ok: true };
        }

        next.round += 1;
        next.turnInRound = 1;
      } else {
        next.turnInRound = nextTurnInRound;
      }

      next.drawerIndex = (next.drawerIndex + 1) % totalPlayers;
      next.phase = 'choosing_word';
      next.wordChoices = pickWordChoices(next.settings.category, next.usedWords, rng);
      next.currentWord = null;
      next.revealedIndices = [];
      next.strokes = [];
      next.guessedPlayerIds = [];
      next.guesses = [];
      next.roundStartedAt = now;
      next.roundEndsAt = now + next.settings.drawSeconds * 1000;
      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneState(state);
      next.players = next.players.map((p) => ({ ...p, score: 0 }));
      next.phase = 'choosing_word';
      next.drawerIndex = 0;
      next.round = 1;
      next.turnInRound = 1;
      next.usedWords = [];
      next.wordChoices = pickWordChoices(next.settings.category, [], rng);
      next.currentWord = null;
      next.revealedIndices = [];
      next.strokes = [];
      next.guessedPlayerIds = [];
      next.guesses = [];
      next.roundStartedAt = now;
      next.roundEndsAt = now + next.settings.drawSeconds * 1000;
      next.winnerId = null;
      next.winReason = null;
      return { state: next, ok: true };
    }

    default:
      return fail(state, 'Hành động không được hỗ trợ.');
  }
}

/**
 * Keeps the match flowing smoothly when a Bot is in the room:
 * - During `choosing_word`, a Bot drawer immediately picks a word.
 * - During `drawing`, a Bot drawer cleanly skips drawing so humans never stall.
 * - During `round_summary`, a Bot drawer advances to the next turn.
 */
export function getNextDrawGuessBotAction(state: DrawGuessState): DrawGuessAction | null {
  if (state.phase === 'game_over') return null;

  const drawer = state.players[state.drawerIndex];
  if (!drawer || !drawer.isBot) return null;

  if (state.phase === 'choosing_word') {
    return { type: 'CHOOSE_WORD', playerId: drawer.id, wordIndex: 0 };
  }

  if (state.phase === 'drawing') {
    return { type: 'END_DRAW_TURN', playerId: drawer.id };
  }

  if (state.phase === 'round_summary') {
    return { type: 'NEXT_DRAW_TURN', playerId: drawer.id };
  }

  return null;
}
