export const PROGRESS_MODULE_VERSION = 1 as const;

export * from './types.js';
export {
  TOTAL_GRAMMAR_LESSONS,
  TOTAL_TONE_PAIRS,
  TOTAL_DIALOGUES,
  ALL_16_TONE_PAIR_KEYS,
  evaluateSkillRoadmap,
} from './roadmap.js';
export {
  getLocalDateKey,
  createEmptyProgressState,
  normalizeProgressState,
  extractUniqueHanzi,
  recordWritingAttempt,
  recordToneAttempt,
  recordGrammarAttempt,
  recordListeningAttempt,
  recordPracticeAttempt,
  updateAnkiQueue,
  appendAnkiChars,
  removeAnkiChar,
  getSkillMasterySummary,
  getTopWeakAreas,
  buildDailyWarmupPlan,
} from './reducers.js';
