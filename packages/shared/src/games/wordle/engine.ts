import { WORDLE_WORD_BANK, normalizeWordleInput } from './words.js';
import {
  DEFAULT_WORDLE_SETTINGS,
  WORDLE_WORD_LENGTH,
  type GameLogEntry,
  type RngProvider,
  type WordleAction,
  type WordleActionResult,
  type WordleLetterState,
  type WordlePlayer,
  type WordlePlayerInput,
  type WordleSettings,
  type WordleState,
  type WordleWordEntry,
} from './types.js';

const defaultWordleRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function normalizeSettings(partial?: Partial<WordleSettings>): WordleSettings {
  const maxGuesses = Math.max(
    4,
    Math.min(8, Math.floor(partial?.maxGuesses ?? DEFAULT_WORDLE_SETTINGS.maxGuesses))
  );
  const targetWins = Math.max(
    1,
    Math.min(5, Math.floor(partial?.targetWins ?? DEFAULT_WORDLE_SETTINGS.targetWins))
  );
  return { maxGuesses, targetWins };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '🔤',
  playerId?: string
): GameLogEntry {
  return {
    id: `wdl_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly WordlePlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.wins;
  }
  return scores;
}

function pickSecretWord(
  usedWords: readonly string[],
  rng: RngProvider
): WordleWordEntry {
  const usedSet = new Set(usedWords);
  const pool = WORDLE_WORD_BANK.filter((w) => !usedSet.has(w.word));
  const activePool = pool.length > 0 ? pool : WORDLE_WORD_BANK;
  const r = Math.min(0.9999999, Math.max(0, Number.isFinite(rng.nextFloat()) ? rng.nextFloat() : 0));
  const idx = Math.floor(r * activePool.length);
  return activePool[idx];
}

/**
 * Exact standard Wordle duplicate-letter evaluation algorithm:
 * 1) Mark exact position matches as 'correct' first and decrement remaining secret counts.
 * 2) Mark remaining letters as 'present' only while remaining count in secret > 0, else 'absent'.
 */
export function evaluateWordleGuess(guessRaw: string, secretRaw: string): WordleLetterState[] {
  const guess = normalizeWordleInput(guessRaw).slice(0, WORDLE_WORD_LENGTH);
  const secret = normalizeWordleInput(secretRaw).slice(0, WORDLE_WORD_LENGTH);

  const states: WordleLetterState[] = new Array<WordleLetterState>(WORDLE_WORD_LENGTH).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < WORDLE_WORD_LENGTH; i++) {
    const g = guess[i] ?? '';
    const s = secret[i] ?? '';
    if (g && g === s) {
      states[i] = 'correct';
    } else if (s) {
      remaining[s] = (remaining[s] ?? 0) + 1;
    }
  }

  for (let i = 0; i < WORDLE_WORD_LENGTH; i++) {
    if (states[i] === 'correct') continue;
    const g = guess[i] ?? '';
    if (g && (remaining[g] ?? 0) > 0) {
      states[i] = 'present';
      remaining[g] -= 1;
    }
  }

  return states;
}

function buildFreshPlayers(inputs: readonly WordlePlayerInput[]): WordlePlayer[] {
  return inputs.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    guesses: [],
    solved: false,
    failed: false,
    wins: 0,
    score: 0,
    usedHint: false,
  }));
}

export function createInitialWordleState(
  playerInputs: readonly WordlePlayerInput[],
  partialSettings?: Partial<WordleSettings>,
  rng: RngProvider = defaultWordleRng
): WordleState {
  const settings = normalizeSettings(partialSettings);
  const now = rng.now();

  const safeInputs: WordlePlayerInput[] =
    playerInputs.length >= 1
      ? [...playerInputs]
      : [
          { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48', isBot: false },
          { id: 'bot_1', name: 'Bé Thỏ AI', avatarId: 'bunny', color: '#2563EB', isBot: true },
        ];

  const players = buildFreshPlayers(safeInputs);
  const secretEntry = pickSecretWord([], rng);
  const msg = `🔤 Ván 1 bắt đầu! Hãy đoán từ tiếng Việt 5 chữ bí mật (${secretEntry.category})!`;

  return {
    phase: 'playing',
    settings,
    secretEntry,
    usedWords: [secretEntry.word],
    roundNumber: 1,
    roundWinnerId: null,
    players,
    scores: buildScoresMap(players),
    winnerId: null,
    winReason: null,
    statusText: msg,
    lastEvent: msg,
    logs: [createLog(msg, now, 0, '🔤')],
    updatedAt: now,
  };
}

export function applyWordleAction(
  state: WordleState,
  action: WordleAction,
  rng: RngProvider = defaultWordleRng
): WordleActionResult {
  if (!action || typeof action !== 'object' || !('type' in action)) {
    return { ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    const fresh = createInitialWordleState(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      })),
      state.settings,
      rng
    );
    return { ok: true, state: fresh };
  }

  if (action.type === 'NEXT_ROUND' || action.type === 'next_round') {
    if (state.phase !== 'round_over') {
      return { ok: false, error: 'Ván hiện tại chưa kết thúc.' };
    }
    const nextSecret = pickSecretWord(state.usedWords, rng);
    const nextRound = state.roundNumber + 1;
    const nextPlayers = state.players.map((p) => ({
      ...p,
      guesses: [],
      solved: false,
      failed: false,
      usedHint: false,
    }));
    const nextMsg = `🔤 Ván ${nextRound} bắt đầu! Chủ đề: ${nextSecret.category}`;

    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        secretEntry: nextSecret,
        usedWords: [...state.usedWords, nextSecret.word],
        roundNumber: nextRound,
        roundWinnerId: null,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: nextMsg,
        lastEvent: nextMsg,
        logs: [...state.logs, createLog(nextMsg, now, state.logs.length, '🔤')].slice(-40),
        updatedAt: now,
      },
    };
  }

  const playerIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (playerIdx === -1) {
    return { ok: false, error: 'Không tìm thấy người chơi trong phòng.' };
  }

  if (state.phase !== 'playing') {
    return { ok: false, error: 'Ván đấu đã kết thúc.' };
  }

  const player = state.players[playerIdx];

  if (action.type === 'USE_HINT') {
    if (player.usedHint) {
      return { ok: true, state };
    }
    const nextPlayers = state.players.map((p, idx) =>
      idx === playerIdx ? { ...p, usedHint: true } : p
    );
    const hintMsg = `💡 ${player.name} đã mở gợi ý tiếng Việt!`;
    return {
      ok: true,
      state: {
        ...state,
        players: nextPlayers,
        lastEvent: hintMsg,
        logs: [...state.logs, createLog(hintMsg, now, state.logs.length, '💡', player.id)].slice(-40),
        updatedAt: now,
      },
    };
  }

  if (action.type === 'SUBMIT_GUESS') {
    if (player.solved || player.failed) {
      return { ok: false, error: 'Bạn đã hoàn thành lượt đoán của ván này rồi.' };
    }

    const normalized = normalizeWordleInput(action.guess);
    if (normalized.length !== WORDLE_WORD_LENGTH) {
      return { ok: false, error: 'Từ đoán phải gồm đúng 5 chữ cái (A–Z)!' };
    }

    const states = evaluateWordleGuess(normalized, state.secretEntry.word);
    const nextGuesses = [...player.guesses, { guess: normalized, states, timestamp: now }];
    const isSolved = states.every((s) => s === 'correct');
    const isFailed = !isSolved && nextGuesses.length >= state.settings.maxGuesses;

    const roundScoreGain = isSolved
      ? Math.max(
          50,
          (state.settings.maxGuesses - nextGuesses.length + 1) * 100 -
            (player.usedHint ? 30 : 0)
        )
      : 0;

    const nextPlayers = state.players.map((p, idx) =>
      idx === playerIdx
        ? {
            ...p,
            guesses: nextGuesses,
            solved: isSolved,
            failed: isFailed,
            wins: isSolved ? p.wins + 1 : p.wins,
            score: p.score + roundScoreGain,
          }
        : p
    );

    const updatedPlayer = nextPlayers[playerIdx];

    if (isSolved) {
      const wonMatch = updatedPlayer.wins >= state.settings.targetWins;
      const roundMsg = `🎉 ${updatedPlayer.name} giải trúng "${state.secretEntry.display.toUpperCase()}" (${state.secretEntry.word}) sau ${nextGuesses.length} lượt (+${roundScoreGain}đ)!`;
      const matchMsg = wonMatch
        ? `👑 ${updatedPlayer.name} thắng chung cuộc ${updatedPlayer.wins} ván Wordle Đôi!`
        : roundMsg;

      return {
        ok: true,
        state: {
          ...state,
          phase: wonMatch ? 'game_over' : 'round_over',
          roundWinnerId: updatedPlayer.id,
          players: nextPlayers,
          scores: buildScoresMap(nextPlayers),
          winnerId: wonMatch ? updatedPlayer.id : null,
          winReason: wonMatch ? matchMsg : null,
          statusText: matchMsg,
          lastEvent: roundMsg,
          logs: [
            ...state.logs,
            createLog(roundMsg, now, state.logs.length, '🎉', updatedPlayer.id),
          ].slice(-40),
          updatedAt: now,
        },
      };
    }

    const allFailed = nextPlayers.every((p) => p.failed);
    if (allFailed) {
      const drawMsg = `😅 Hết lượt! Đáp án bí mật là "${state.secretEntry.display.toUpperCase()}" (${state.secretEntry.word}) — ván này hòa!`;
      return {
        ok: true,
        state: {
          ...state,
          phase: 'round_over',
          roundWinnerId: null,
          players: nextPlayers,
          scores: buildScoresMap(nextPlayers),
          statusText: drawMsg,
          lastEvent: drawMsg,
          logs: [...state.logs, createLog(drawMsg, now, state.logs.length, '😅')].slice(-40),
          updatedAt: now,
        },
      };
    }

    const greens = states.filter((s) => s === 'correct').length;
    const yellows = states.filter((s) => s === 'present').length;
    const stepMsg = isFailed
      ? `😅 ${updatedPlayer.name} đã dùng hết ${state.settings.maxGuesses} lượt đoán!`
      : `🔤 ${updatedPlayer.name} đoán lượt ${nextGuesses.length}: ${greens} xanh · ${yellows} vàng`;

    return {
      ok: true,
      state: {
        ...state,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: stepMsg,
        lastEvent: stepMsg,
        logs: [
          ...state.logs,
          createLog(stepMsg, now, state.logs.length, '🔤', updatedPlayer.id),
        ].slice(-40),
        updatedAt: now,
      },
    };
  }

  return { ok: false, error: 'Loại hành động không được hỗ trợ.' };
}
