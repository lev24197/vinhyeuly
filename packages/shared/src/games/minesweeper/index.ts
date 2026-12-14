export {
  DEFAULT_MINESWEEPER_SETTINGS,
  MINESWEEPER_COLS,
  MINESWEEPER_DEFAULT_MINES,
  MINESWEEPER_ROWS,
  type MinesweeperAction,
  type MinesweeperActionResult,
  type MinesweeperCell,
  type MinesweeperCoord,
  type MinesweeperLastAction,
  type MinesweeperPhase,
  type MinesweeperPlayer,
  type MinesweeperPlayerInput,
  type MinesweeperRngProvider,
  type MinesweeperSettings,
  type MinesweeperState,
} from './types.js';

export {
  applyMinesweeperAction,
  createInitialMinesweeperState,
  getMinesweeperNeighbors,
  placeMinesweeperMines,
} from './engine.js';

export { getNextMinesweeperBotAction } from './bot.js';
