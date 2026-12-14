export {
  DEFAULT_OTHELLO_SETTINGS,
  OTHELLO_SIZE,
  type OthelloAction,
  type OthelloActionResult,
  type OthelloCell,
  type OthelloCoord,
  type OthelloPhase,
  type OthelloPlayer,
  type OthelloPlayerInput,
  type OthelloRngProvider,
  type OthelloSettings,
  type OthelloState,
} from './types.js';

export {
  applyOthelloAction,
  countOthelloDiscs,
  createInitialOthelloState,
  getOthelloFlipsAt,
  getOthelloValidMoves,
} from './engine.js';

export { getNextOthelloBotAction } from './bot.js';
