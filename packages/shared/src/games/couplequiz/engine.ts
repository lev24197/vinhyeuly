import {
  DEFAULT_COUPLE_QUIZ_SETTINGS,
  type CoupleQuizAction,
  type CoupleQuizActionResult,
  type CoupleQuizOptionIndex,
  type CoupleQuizPlayer,
  type CoupleQuizPlayerInput,
  type CoupleQuizQuestion,
  type CoupleQuizRng,
  type CoupleQuizSettings,
  type CoupleQuizState,
} from './types.js';
import { COUPLE_QUIZ_QUESTIONS, getCoupleSyncRank } from './questions.js';

export const COUPLE_QUIZ_BASE_MATCH_POINTS = 100;
export const COUPLE_QUIZ_STREAK_BONUS = 25;

export const defaultCoupleQuizRng: CoupleQuizRng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let customQuestionCounter = 1;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function shuffle<T>(items: readonly T[], rng: CoupleQuizRng): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(clamp(rng.nextFloat(), 0, 0.9999999) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cloneQuestion(q: CoupleQuizQuestion): CoupleQuizQuestion {
  return {
    ...q,
    options: [q.options[0], q.options[1], q.options[2], q.options[3]],
  };
}

function cloneState(state: CoupleQuizState): CoupleQuizState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    questions: state.questions.map(cloneQuestion),
    answers: { ...state.answers },
    lockedPlayerIds: [...state.lockedPlayerIds],
    history: state.history.map((h) => ({
      ...h,
      options: [h.options[0], h.options[1], h.options[2], h.options[3]],
      answers: { ...h.answers },
    })),
    usedQuestionIds: [...state.usedQuestionIds],
  };
}

function pickQuestions(
  count: number,
  category: string,
  excludeIds: readonly string[],
  rng: CoupleQuizRng
): { picked: CoupleQuizQuestion[]; nextUsedIds: string[] } {
  const categoryPool =
    category && category !== 'all'
      ? COUPLE_QUIZ_QUESTIONS.filter((q) => q.category === category)
      : COUPLE_QUIZ_QUESTIONS;

  const basePool = categoryPool.length >= count ? categoryPool : COUPLE_QUIZ_QUESTIONS;
  const excludeSet = new Set(excludeIds);
  const freshPool = basePool.filter((q) => !excludeSet.has(q.id));

  let picked: CoupleQuizQuestion[];
  let nextUsedIds: string[];

  if (freshPool.length >= count) {
    picked = shuffle(freshPool, rng).slice(0, count).map(cloneQuestion);
    nextUsedIds = [...excludeIds, ...picked.map((q) => q.id)];
  } else {
    // Take remaining fresh questions first, then top up from reshuffled base pool
    const freshShuffled = shuffle(freshPool, rng).map(cloneQuestion);
    const pickedIds = new Set(freshShuffled.map((q) => q.id));
    const refill = shuffle(
      basePool.filter((q) => !pickedIds.has(q.id)),
      rng
    )
      .slice(0, Math.max(0, count - freshShuffled.length))
      .map(cloneQuestion);
    picked = [...freshShuffled, ...refill];
    nextUsedIds = picked.map((q) => q.id);
  }

  return { picked, nextUsedIds };
}

export function createInitialCoupleQuizState(
  playerInputs: CoupleQuizPlayerInput[],
  partialSettings?: Partial<CoupleQuizSettings>,
  rng: CoupleQuizRng = defaultCoupleQuizRng
): CoupleQuizState {
  if (!Array.isArray(playerInputs) || playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Hiểu Nhau Bao Nhiêu %.');
  }

  const settings: CoupleQuizSettings = {
    totalQuestions: Math.round(
      clamp(
        partialSettings?.totalQuestions ?? DEFAULT_COUPLE_QUIZ_SETTINGS.totalQuestions,
        3,
        25
      )
    ),
    category:
      typeof partialSettings?.category === 'string' && partialSettings.category.trim().length > 0
        ? partialSettings.category.trim()
        : DEFAULT_COUPLE_QUIZ_SETTINGS.category,
  };

  const players: CoupleQuizPlayer[] = playerInputs.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    score: 0,
  }));

  const { picked, nextUsedIds } = pickQuestions(
    settings.totalQuestions,
    settings.category,
    [],
    rng
  );

  return {
    phase: 'answering',
    settings: { ...settings, totalQuestions: picked.length },
    players,
    questions: picked,
    currentIndex: 0,
    answers: {},
    lockedPlayerIds: [],
    matchedCount: 0,
    answeredCount: 0,
    syncStreak: 0,
    bestStreak: 0,
    teamSyncScore: 0,
    lastMatched: null,
    lastPointsEarned: 0,
    lastVerdict: null,
    syncPercent: 0,
    rankTitle: null,
    rankSubtitle: null,
    history: [],
    usedQuestionIds: nextUsedIds,
    winnerId: null,
    winReason: null,
  };
}

function fail(state: CoupleQuizState, error: string): CoupleQuizActionResult {
  return { state, ok: false, error };
}

export function applyCoupleQuizAction(
  state: CoupleQuizState,
  action: CoupleQuizAction,
  rng: CoupleQuizRng = defaultCoupleQuizRng
): CoupleQuizActionResult {
  const actor = state.players.find((p) => p.id === action.playerId);
  if (!actor) {
    return fail(state, 'Không tìm thấy người chơi trong phòng.');
  }

  switch (action.type) {
    case 'SUBMIT_ANSWER': {
      if (state.phase !== 'answering') {
        return fail(state, 'Hiện không ở bước chọn đáp án.');
      }
      if (state.lockedPlayerIds.includes(action.playerId)) {
        return fail(state, 'Bạn đã chốt đáp án cho câu hỏi này rồi.');
      }
      if (
        action.optionIndex !== 0 &&
        action.optionIndex !== 1 &&
        action.optionIndex !== 2 &&
        action.optionIndex !== 3
      ) {
        return fail(state, 'Đáp án không hợp lệ.');
      }

      const currentQuestion = state.questions[state.currentIndex];
      if (!currentQuestion) {
        return fail(state, 'Không tìm thấy câu hỏi hiện tại.');
      }

      const next = cloneState(state);
      next.answers[action.playerId] = action.optionIndex;
      next.lockedPlayerIds.push(action.playerId);

      // Once ALL players submit, automatically transition to 'reveal'!
      if (next.lockedPlayerIds.length >= next.players.length) {
        const chosenValues = next.players.map((p) => next.answers[p.id]);
        const matched = new Set(chosenValues).size === 1;

        let pointsEarned = 0;
        let verdict: string;

        if (matched) {
          next.matchedCount += 1;
          next.syncStreak += 1;
          next.bestStreak = Math.max(next.bestStreak, next.syncStreak);
          pointsEarned =
            COUPLE_QUIZ_BASE_MATCH_POINTS +
            (next.syncStreak - 1) * COUPLE_QUIZ_STREAK_BONUS;
          next.teamSyncScore += pointsEarned;
          for (const p of next.players) {
            p.score += pointsEarned;
          }
          verdict =
            next.syncStreak >= 3
              ? `🔥💞 TÂM ĐẦU Ý HỢP! (Chuỗi ${next.syncStreak} liên tiếp!)`
              : '💞 TÂM ĐẦU Ý HỢP!';
        } else {
          next.syncStreak = 0;
          pointsEarned = 0;
          verdict = '😂 LỆCH PHA XÍU RỒI!';
        }

        next.answeredCount += 1;
        next.syncPercent = Math.round((next.matchedCount / next.answeredCount) * 100);
        next.lastMatched = matched;
        next.lastPointsEarned = pointsEarned;
        next.lastVerdict = verdict;
        next.phase = 'reveal';

        next.history.push({
          questionId: currentQuestion.id,
          prompt: currentQuestion.prompt,
          emoji: currentQuestion.emoji,
          options: [
            currentQuestion.options[0],
            currentQuestion.options[1],
            currentQuestion.options[2],
            currentQuestion.options[3],
          ],
          answers: { ...next.answers },
          matched,
          pointsEarned,
          verdict,
        });
      }

      return { state: next, ok: true };
    }

    case 'NEXT_QUESTION': {
      if (state.phase !== 'reveal') {
        return fail(state, 'Chưa thể chuyển sang câu tiếp theo.');
      }

      const next = cloneState(state);
      if (next.currentIndex + 1 >= next.questions.length) {
        const finalPercent = Math.round(
          (next.matchedCount / Math.max(1, next.questions.length)) * 100
        );
        const rank = getCoupleSyncRank(finalPercent);

        next.phase = 'game_over';
        next.syncPercent = finalPercent;
        next.rankTitle = rank.title;
        next.rankSubtitle = rank.subtitle;
        next.winnerId = next.players[0]?.id ?? null;
        next.winReason = `${rank.title} — Đồng điệu ${finalPercent}% (${next.matchedCount}/${next.questions.length} câu trùng khớp)!`;
        return { state: next, ok: true };
      }

      next.currentIndex += 1;
      next.phase = 'answering';
      next.answers = {};
      next.lockedPlayerIds = [];
      next.lastMatched = null;
      next.lastPointsEarned = 0;
      next.lastVerdict = null;
      return { state: next, ok: true };
    }

    case 'ADD_CUSTOM_QUESTION': {
      if (state.phase === 'game_over') {
        return fail(state, 'Ván đã kết thúc — hãy bấm chơi lại để thêm câu hỏi mới!');
      }

      const prompt = typeof action.prompt === 'string' ? action.prompt.trim() : '';
      if (!prompt) {
        return fail(state, 'Vui lòng nhập nội dung câu hỏi.');
      }
      if (!Array.isArray(action.options) || action.options.length !== 4) {
        return fail(state, 'Cần đúng 4 lựa chọn đáp án.');
      }

      const cleanedOptions = action.options.map((opt) =>
        typeof opt === 'string' ? opt.trim() : ''
      );
      if (cleanedOptions.some((opt) => opt.length === 0)) {
        return fail(state, 'Vui lòng điền đầy đủ cả 4 phương án trả lời.');
      }

      const customQuestion: CoupleQuizQuestion = {
        id: `custom_${rng.now()}_${customQuestionCounter++}`,
        category: 'Câu hỏi tự tạo',
        emoji: '💌',
        prompt: prompt.slice(0, 140),
        options: [
          cleanedOptions[0].slice(0, 60),
          cleanedOptions[1].slice(0, 60),
          cleanedOptions[2].slice(0, 60),
          cleanedOptions[3].slice(0, 60),
        ],
        customBy: actor.name,
      };

      const next = cloneState(state);
      // Insert right after the current question so the couple plays it next!
      next.questions.splice(next.currentIndex + 1, 0, customQuestion);
      next.settings.totalQuestions = next.questions.length;
      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneState(state);
      const targetCount = Math.round(
        clamp(DEFAULT_COUPLE_QUIZ_SETTINGS.totalQuestions, 3, COUPLE_QUIZ_QUESTIONS.length)
      );
      const desiredCount = Math.min(
        Math.max(3, state.settings.totalQuestions > 15 ? targetCount : state.settings.totalQuestions),
        COUPLE_QUIZ_QUESTIONS.length
      );

      const { picked, nextUsedIds } = pickQuestions(
        desiredCount,
        next.settings.category,
        next.usedQuestionIds,
        rng
      );

      next.phase = 'answering';
      next.settings.totalQuestions = picked.length;
      next.players = next.players.map((p) => ({ ...p, score: 0 }));
      next.questions = picked;
      next.currentIndex = 0;
      next.answers = {};
      next.lockedPlayerIds = [];
      next.matchedCount = 0;
      next.answeredCount = 0;
      next.syncStreak = 0;
      next.bestStreak = 0;
      next.teamSyncScore = 0;
      next.lastMatched = null;
      next.lastPointsEarned = 0;
      next.lastVerdict = null;
      next.syncPercent = 0;
      next.rankTitle = null;
      next.rankSubtitle = null;
      next.history = [];
      next.usedQuestionIds = nextUsedIds;
      next.winnerId = null;
      next.winReason = null;
      return { state: next, ok: true };
    }

    default:
      return fail(state, 'Hành động không được hỗ trợ.');
  }
}

function deterministicHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Automatically submits an answer for any Bot player that has not locked in yet.
 * Uses a deterministic affinity so solo tests against a Bot naturally experience both matches & mismatches!
 */
export function getNextCoupleQuizBotAction(state: CoupleQuizState): CoupleQuizAction | null {
  if (state.phase !== 'answering') return null;

  const pendingBot = state.players.find(
    (p) => p.isBot && !state.lockedPlayerIds.includes(p.id)
  );
  if (!pendingBot) return null;

  const currentQuestion = state.questions[state.currentIndex];
  const hash = deterministicHash(`${currentQuestion?.id ?? 'q'}_${pendingBot.id}_${state.currentIndex}`);

  // If a human already locked in, align ~55% of the time for fun sync variety
  const humanAnsweredId = state.lockedPlayerIds.find((pid) => {
    const pl = state.players.find((p) => p.id === pid);
    return pl && !pl.isBot;
  });

  let optionIndex: CoupleQuizOptionIndex;
  if (humanAnsweredId !== undefined && state.answers[humanAnsweredId] !== undefined) {
    const humanChoice = state.answers[humanAnsweredId];
    if (hash % 100 < 55) {
      optionIndex = humanChoice;
    } else {
      optionIndex = (((humanChoice + 1 + (hash % 3)) % 4) as CoupleQuizOptionIndex);
    }
  } else {
    optionIndex = ((hash % 4) as CoupleQuizOptionIndex);
  }

  return {
    type: 'SUBMIT_ANSWER',
    playerId: pendingBot.id,
    optionIndex,
  };
}
