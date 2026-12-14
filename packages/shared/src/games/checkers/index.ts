export {
  CHECKERS_SIZE,
  DEFAULT_CHECKERS_SETTINGS,
  type CheckersAction,
  type CheckersActionResult,
  type CheckersCell,
  type CheckersCoord,
  type CheckersLastMove,
  type CheckersMove,
  type CheckersPhase,
  type CheckersPlayer,
  type CheckersPlayerInput,
  type CheckersRngProvider,
  type CheckersSettings,
  type CheckersState,
} from './types.js';

export {
  applyCheckersAction,
  countCheckersPieces,
  createInitialCheckersState,
  getCheckersCapturesForPiece,
  getCheckersOwner,
  getCheckersSimpleMovesForPiece,
  getCheckersValidMoves,
  isCheckersDarkSquare,
  isCheckersKing,
} from './engine.js';

export { getNextCheckersBotAction } from './bot.js';
