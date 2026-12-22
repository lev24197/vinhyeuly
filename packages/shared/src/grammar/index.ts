export const GRAMMAR_MODULE_VERSION = 1 as const;

export * from './types.js';
export {
  GRAMMAR_LEVELS,
  GRAMMAR_LESSONS,
  getGrammarLessonById,
  getGrammarLessonsByLevel,
  evaluateWordOrder,
  evaluateErrorSpot,
  evaluateFillBlank,
  computeLessonDrillScore,
} from './evaluator.js';
