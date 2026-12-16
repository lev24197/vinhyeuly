import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_MATH_DUEL_SETTINGS,
  MATH_DUEL_BASE_POINTS,
  MATH_DUEL_MAX_COMBO,
  MATH_DUEL_QUESTION_COUNT,
  MATH_DUEL_SPEED_FINISH_BONUS,
  type MathCreatePlayerInput,
  type MathDuelAction,
  type MathDuelActionResult,
  type MathDuelDifficulty,
  type MathDuelPhase,
  type MathDuelPlayer,
  type MathDuelSettings,
  type MathDuelState,
  type MathQuestion,
} from './types.js';

const MAX_LOGS = 24;

export const defaultMathDuelRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function nextFloat(rng?: RngProvider | (() => number)): number {
  if (typeof rng === 'function') return rng();
  if (rng && typeof rng.nextFloat === 'function') return rng.nextFloat();
  return Math.random();
}

function nowTimestamp(rng?: RngProvider | (() => number)): number {
  if (rng && typeof rng !== 'function' && typeof rng.now === 'function') {
    return rng.now();
  }
  return Date.now();
}

function randInt(min: number, max: number, rng?: RngProvider | (() => number)): number {
  const r = Math.min(0.9999999, Math.max(0, nextFloat(rng)));
  return min + Math.floor(r * (max - min + 1));
}

export function isValidMathDifficulty(val: unknown): val is MathDuelDifficulty {
  return val === 'easy' || val === 'normal' || val === 'hard';
}

function buildCloseChoices(
  answer: number,
  stepHint: number,
  rng?: RngProvider | (() => number)
): [number, number, number, number] {
  const chosen = new Set<number>([answer]);
  const offsets =
    stepHint > 1
      ? [
          stepHint,
          -stepHint,
          1,
          -1,
          2,
          -2,
          stepHint * 2,
          -stepHint * 2,
          10,
          -10,
          3,
          -3,
          4,
          -4,
          5,
          -5,
        ]
      : [1, -1, 2, -2, 3, -3, 10, -10, 4, -4, 5, -5, 6, -6, 8, -8, 12, -12];

  // Shuffle offsets deterministically so distractors vary naturally
  const pool = [...offsets];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = randInt(0, i, rng);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  for (const delta of pool) {
    if (chosen.size >= 4) break;
    const candidate = answer + delta;
    if (candidate >= 0 && !chosen.has(candidate)) {
      chosen.add(candidate);
    }
  }

  // Fallback sweep guaranteeing 4 strictly unique non-negative choices
  let fallbackOffset = 1;
  while (chosen.size < 4) {
    const cand = answer + fallbackOffset;
    if (!chosen.has(cand)) chosen.add(cand);
    fallbackOffset += 1;
  }

  const arr = Array.from(chosen);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randInt(0, i, rng);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }

  return [arr[0], arr[1], arr[2], arr[3]];
}

export function generateMathQuestions(
  difficulty: MathDuelDifficulty = 'normal',
  count: number = MATH_DUEL_QUESTION_COUNT,
  rng: RngProvider | (() => number) = defaultMathDuelRng
): MathQuestion[] {
  const total = Math.max(1, Math.min(100, Math.round(count)));
  const questions: MathQuestion[] = [];

  for (let i = 0; i < total; i += 1) {
    const opRoll = i % 4; // Balanced +, -, x, / distribution across every 4-question block
    let expression = '';
    let answer = 0;
    let stepHint = 1;

    if (opRoll === 0) {
      // Addition
      const a =
        difficulty === 'easy'
          ? randInt(3, 24, rng)
          : difficulty === 'normal'
            ? randInt(14, 68, rng)
            : randInt(38, 148, rng);
      const b =
        difficulty === 'easy'
          ? randInt(2, 20, rng)
          : difficulty === 'normal'
            ? randInt(9, 49, rng)
            : randInt(27, 134, rng);
      answer = a + b;
      expression = `${a} + ${b} = ?`;
    } else if (opRoll === 1) {
      // Subtraction (non-negative integer result)
      const b =
        difficulty === 'easy'
          ? randInt(2, 16, rng)
          : difficulty === 'normal'
            ? randInt(11, 48, rng)
            : randInt(26, 114, rng);
      const diff =
        difficulty === 'easy'
          ? randInt(2, 22, rng)
          : difficulty === 'normal'
            ? randInt(9, 54, rng)
            : randInt(18, 118, rng);
      const a = b + diff;
      answer = diff;
      expression = `${a} − ${b} = ?`;
    } else if (opRoll === 2) {
      // Multiplication
      const a =
        difficulty === 'easy'
          ? randInt(2, 9, rng)
          : difficulty === 'normal'
            ? randInt(4, 15, rng)
            : randInt(7, 23, rng);
      const b =
        difficulty === 'easy'
          ? randInt(2, 9, rng)
          : difficulty === 'normal'
            ? randInt(3, 12, rng)
            : randInt(4, 15, rng);
      answer = a * b;
      stepHint = Math.min(a, b);
      expression = `${a} × ${b} = ?`;
    } else {
      // Exact integer Division
      const divisor =
        difficulty === 'easy'
          ? randInt(2, 9, rng)
          : difficulty === 'normal'
            ? randInt(3, 12, rng)
            : randInt(4, 15, rng);
      const quotient =
        difficulty === 'easy'
          ? randInt(2, 9, rng)
          : difficulty === 'normal'
            ? randInt(3, 14, rng)
            : randInt(6, 22, rng);
      const dividend = divisor * quotient;
      answer = quotient;
      expression = `${dividend} ÷ ${divisor} = ?`;
    }

    questions.push({
      id: i + 1,
      expression,
      answer,
      choices: buildCloseChoices(answer, stepHint, rng),
    });
  }

  return questions;
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `math-${timestamp}-${Math.floor(Math.random() * 100000)}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function appendLog(logs: GameLogEntry[], entry: GameLogEntry): GameLogEntry[] {
  const next = [...logs, entry];
  return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
}

function syncScores(players: MathDuelPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) {
    out[p.id] = p.score;
  }
  return out;
}

function resolveMathOutcome(players: MathDuelPlayer[]): {
  winnerId: string | null;
  isDraw: boolean;
  winReason: string;
} {
  if (players.length === 0) {
    return { winnerId: null, isDraw: true, winReason: 'Kết thúc màn tính nhanh' };
  }
  const ranked = [...players].sort(
    (a, b) =>
      b.score - a.score ||
      b.correctCount - a.correctCount ||
      b.maxStreak - a.maxStreak
  );
  const top = ranked[0];
  const second = ranked[1];
  if (
    second &&
    top.score === second.score &&
    top.correctCount === second.correctCount &&
    top.maxStreak === second.maxStreak
  ) {
    return {
      winnerId: null,
      isDraw: true,
      winReason: `Hòa cân não ở mức ${top.score} điểm (${top.correctCount} câu đúng)!`,
    };
  }
  return {
    winnerId: top.id,
    isDraw: false,
    winReason: `${top.name} dẫn đầu với ${top.score} điểm (${top.correctCount} đúng · Combo ×${top.maxStreak})!`,
  };
}

function getDifficultyLabel(difficulty: MathDuelDifficulty): string {
  if (difficulty === 'easy') return 'Dễ';
  if (difficulty === 'hard') return 'Thần Đồng';
  return 'Vừa';
}

export function createInitialMathDuelState(
  playerInputs: MathCreatePlayerInput[],
  settings?: Partial<MathDuelSettings>,
  rng: RngProvider = defaultMathDuelRng
): MathDuelState {
  const durationSec = Math.max(
    15,
    Math.min(120, Math.round(settings?.durationSec ?? DEFAULT_MATH_DUEL_SETTINGS.durationSec))
  );
  const difficulty: MathDuelDifficulty = isValidMathDifficulty(settings?.difficulty)
    ? settings.difficulty
    : DEFAULT_MATH_DUEL_SETTINGS.difficulty;

  const resolvedSettings: MathDuelSettings = { durationSec, difficulty };

  const normalizedInputs: MathCreatePlayerInput[] =
    playerInputs.length >= 2
      ? playerInputs.slice(0, 2)
      : [
          playerInputs[0] ?? {
            id: 'p1',
            name: 'Bạn',
            avatarId: 'peach',
            color: '#F43F5E',
            isBot: false,
          },
          {
            id: 'bot-math',
            name: 'Bot Thần Đồng',
            avatarId: 'bunny',
            color: '#0EA5E9',
            isBot: true,
          },
        ];

  const players: MathDuelPlayer[] = normalizedInputs.map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || (idx === 0 ? '#F43F5E' : '#0EA5E9'),
    isBot: Boolean(input.isBot),
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    maxStreak: 0,
    currentIndex: 0,
    finished: false,
  }));

  const questions = generateMathQuestions(difficulty, MATH_DUEL_QUESTION_COUNT, rng);
  const ts = nowTimestamp(rng);
  const diffLabel = getDifficultyLabel(difficulty);

  return {
    phase: 'playing',
    settings: resolvedSettings,
    durationSec,
    difficulty,
    questions,
    players,
    scores: syncScores(players),
    roundNumber: 1,
    winnerId: null,
    isDraw: false,
    winReason: null,
    statusText: `🔢 Chế độ ${diffLabel} · ${durationSec} giây bứt tốc! Trả lời nhanh để nhân Combo!`,
    lastEvent: null,
    logs: [
      makeLog(
        `🔢 Ván 1 (${diffLabel}) bắt đầu — ${durationSec}s siêu tốc!`,
        '🔢',
        ts
      ),
    ],
    updatedAt: ts,
  };
}

export function applyMathDuelAction(
  state: MathDuelState,
  action: MathDuelAction,
  rng: RngProvider = defaultMathDuelRng
): MathDuelActionResult {
  const ts = nowTimestamp(rng);

  switch (action.type) {
    case 'SUBMIT_ANSWER': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Màn đấu đã kết thúc.' };
      }

      const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }
      const actor = state.players[actorIdx];
      if (actor.finished) {
        return { ok: false, state, error: 'Người chơi đã hoàn thành lượt đua.' };
      }

      if (
        action.questionIndex !== undefined &&
        action.questionIndex !== actor.currentIndex
      ) {
        return { ok: false, state, error: 'Câu hỏi đã chuyển sang câu tiếp theo.' };
      }

      const q = state.questions[actor.currentIndex];
      if (!q) {
        return { ok: false, state, error: 'Đã hết bộ câu hỏi.' };
      }

      const isCorrect = action.choice === q.answer;
      const nextStreak = isCorrect ? actor.streak + 1 : 0;
      const comboMult = Math.min(MATH_DUEL_MAX_COMBO, Math.max(1, nextStreak));
      const baseGained = isCorrect ? MATH_DUEL_BASE_POINTS * comboMult : 0;
      const nextIndex = actor.currentIndex + 1;
      const clearedAll = nextIndex >= state.questions.length;
      const speedBonus = clearedAll ? MATH_DUEL_SPEED_FINISH_BONUS : 0;
      const totalGained = baseGained + speedBonus;

      const nextPlayers = state.players.map((p, idx) => {
        if (idx !== actorIdx) return p;
        return {
          ...p,
          score: p.score + totalGained,
          correctCount: p.correctCount + (isCorrect ? 1 : 0),
          wrongCount: p.wrongCount + (isCorrect ? 0 : 1),
          streak: nextStreak,
          maxStreak: Math.max(p.maxStreak, nextStreak),
          currentIndex: nextIndex,
          finished: clearedAll,
        };
      });

      const updatedActor = nextPlayers[actorIdx];
      const allFinished = nextPlayers.every((p) => p.finished);
      let nextPhase: MathDuelPhase = state.phase;
      let winnerId = state.winnerId;
      let isDraw = state.isDraw;
      let winReason = state.winReason;
      let statusText = isCorrect
        ? nextStreak >= 3
          ? `🔥 ${updatedActor.name} Combo ×${nextStreak} (+${totalGained}đ)!`
          : `✅ ${updatedActor.name} đáp đúng (+${totalGained}đ)!`
        : `❌ ${updatedActor.name} trả lời nhầm (đáp án ${q.answer})`;
      let nextLogs = state.logs;

      if (clearedAll) {
        nextLogs = appendLog(
          nextLogs,
          makeLog(
            `⚡ ${updatedActor.name} cán đích ${state.questions.length} câu (+${speedBonus}đ thưởng tốc độ)!`,
            '⚡',
            ts,
            updatedActor.id
          )
        );
      }

      if (allFinished) {
        const outcome = resolveMathOutcome(nextPlayers);
        nextPhase = 'game_over';
        winnerId = outcome.winnerId;
        isDraw = outcome.isDraw;
        winReason = outcome.winReason;
        statusText = `🏆 ${outcome.winReason}`;
        nextLogs = appendLog(nextLogs, makeLog(statusText, '🏆', ts, outcome.winnerId ?? undefined));
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          winnerId,
          isDraw,
          winReason,
          statusText,
          lastEvent: {
            type: 'answer',
            actorId: updatedActor.id,
            correct: isCorrect,
            points: totalGained,
            streak: nextStreak,
            timestamp: ts,
          },
          logs: nextLogs,
          updatedAt: ts,
        },
      };
    }

    case 'FINISH_SPRINT': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Màn đấu đã kết thúc.' };
      }

      const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }

      const nextPlayers = state.players.map((p, idx) =>
        idx === actorIdx ? { ...p, finished: true } : p
      );
      const updatedActor = nextPlayers[actorIdx];
      const allFinished = nextPlayers.every((p) => p.finished);

      let nextPhase: MathDuelPhase = state.phase;
      let winnerId = state.winnerId;
      let isDraw = state.isDraw;
      let winReason = state.winReason;
      let statusText = `⏱️ ${updatedActor.name} hoàn tất lượt (${updatedActor.score}đ)!`;
      let nextLogs = state.logs;

      if (allFinished) {
        const outcome = resolveMathOutcome(nextPlayers);
        nextPhase = 'game_over';
        winnerId = outcome.winnerId;
        isDraw = outcome.isDraw;
        winReason = outcome.winReason;
        statusText = `🏆 ${outcome.winReason}`;
        nextLogs = appendLog(nextLogs, makeLog(statusText, '🏆', ts, outcome.winnerId ?? undefined));
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          winnerId,
          isDraw,
          winReason,
          statusText,
          lastEvent: {
            type: 'finish',
            actorId: updatedActor.id,
            points: updatedActor.score,
            timestamp: ts,
          },
          logs: nextLogs,
          updatedAt: ts,
        },
      };
    }

    case 'CHANGE_DIFFICULTY': {
      if (!isValidMathDifficulty(action.difficulty)) {
        return { ok: false, state, error: 'Độ khó không hợp lệ.' };
      }
      const nextDifficulty = action.difficulty;
      const questions = generateMathQuestions(nextDifficulty, MATH_DUEL_QUESTION_COUNT, rng);
      const nextPlayers = state.players.map((p) => ({
        ...p,
        score: 0,
        correctCount: 0,
        wrongCount: 0,
        streak: 0,
        maxStreak: 0,
        currentIndex: 0,
        finished: false,
      }));
      const label = getDifficultyLabel(nextDifficulty);
      const statusText = `✨ Đổi sang mức ${label} · Bắt đầu ${state.durationSec}s siêu tốc!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          difficulty: nextDifficulty,
          settings: { ...state.settings, difficulty: nextDifficulty },
          questions,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          winnerId: null,
          isDraw: false,
          winReason: null,
          statusText,
          lastEvent: {
            type: 'difficulty',
            actorId: action.playerId,
            timestamp: ts,
          },
          logs: [makeLog(statusText, '✨', ts, action.playerId)],
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextDifficulty: MathDuelDifficulty =
        action.type === 'REMATCH' && isValidMathDifficulty(action.difficulty)
          ? action.difficulty
          : state.difficulty;
      const questions = generateMathQuestions(nextDifficulty, MATH_DUEL_QUESTION_COUNT, rng);
      const nextPlayers = state.players.map((p) => ({
        ...p,
        score: 0,
        correctCount: 0,
        wrongCount: 0,
        streak: 0,
        maxStreak: 0,
        currentIndex: 0,
        finished: false,
      }));
      const nextRound = state.roundNumber + 1;
      const label = getDifficultyLabel(nextDifficulty);
      const statusText = `🔄 Ván ${nextRound} (${label}) bắt đầu! Tăng tốc nào!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          difficulty: nextDifficulty,
          settings: { ...state.settings, difficulty: nextDifficulty },
          questions,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRound,
          winnerId: null,
          isDraw: false,
          winReason: null,
          statusText,
          lastEvent: {
            type: 'rematch',
            actorId: action.playerId ?? nextPlayers[0]?.id ?? 'p1',
            timestamp: ts,
          },
          logs: [makeLog(statusText, '🔄', ts)],
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động không hợp lệ.' };
  }
}
