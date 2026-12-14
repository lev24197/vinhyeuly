export {
  DEFAULT_DRAWGUESS_SETTINGS,
  type DrawCategory,
  type DrawGuessAction,
  type DrawGuessActionResult,
  type DrawGuessPhase,
  type DrawGuessPlayer,
  type DrawGuessPlayerInput,
  type DrawGuessRng,
  type DrawGuessSettings,
  type DrawGuessState,
  type DrawStroke,
  type DrawWordDifficulty,
  type DrawWordEntry,
  type GuessEntry,
  type GuessStatus,
} from './types.js';

export {
  DRAW_CATEGORIES,
  DRAW_WORD_BANK,
  getMaskedWord,
  levenshteinDistance,
  normalizeVietnameseGuess,
} from './words.js';

export {
  DRAWER_GUESS_BONUS,
  HINT_MAX_RATIO,
  MAX_DRAW_STROKES,
  MAX_GUESSER_POINTS,
  MAX_GUESS_LOG,
  MAX_POINTS_PER_STROKE,
  MIN_GUESSER_POINTS,
  applyDrawGuessAction,
  createInitialDrawGuessState,
  defaultDrawGuessRng,
  getNextDrawGuessBotAction,
  pickWordChoices,
} from './engine.js';
