export {
  DEFAULT_REACTION_DUEL_SETTINGS,
  type ReactionBotDifficulty,
  type ReactionDuelAction,
  type ReactionDuelActionResult,
  type ReactionDuelPhase,
  type ReactionDuelPlayer,
  type ReactionDuelPlayerInput,
  type ReactionDuelRoundRecord,
  type ReactionDuelSettings,
  type ReactionDuelState,
} from './types.js';

export {
  applyReactionDuelAction,
  createInitialReactionDuelState,
  getReactionReflexRating,
} from './engine.js';

export {
  getNextReactionDuelBotAction,
  getPendingReactionDuelBotPlayerId,
  rollCalibratedBotReflexMs,
} from './bot.js';
