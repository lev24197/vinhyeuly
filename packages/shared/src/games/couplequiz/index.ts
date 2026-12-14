export {
  DEFAULT_COUPLE_QUIZ_SETTINGS,
  type CoupleQuizAction,
  type CoupleQuizActionResult,
  type CoupleQuizCategory,
  type CoupleQuizHistoryEntry,
  type CoupleQuizOptionIndex,
  type CoupleQuizPhase,
  type CoupleQuizPlayer,
  type CoupleQuizPlayerInput,
  type CoupleQuizQuestion,
  type CoupleQuizRankInfo,
  type CoupleQuizRng,
  type CoupleQuizSettings,
  type CoupleQuizState,
} from './types.js';

export {
  COUPLE_QUIZ_CATEGORIES,
  COUPLE_QUIZ_QUESTIONS,
  COUPLE_SYNC_RANKS,
  getCoupleSyncRank,
} from './questions.js';

export {
  COUPLE_QUIZ_BASE_MATCH_POINTS,
  COUPLE_QUIZ_STREAK_BONUS,
  applyCoupleQuizAction,
  createInitialCoupleQuizState,
  defaultCoupleQuizRng,
  getNextCoupleQuizBotAction,
} from './engine.js';
