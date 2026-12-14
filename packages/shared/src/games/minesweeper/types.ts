import type { GameLogEntry } from '../monopoly/types.js';

export const MINESWEEPER_COLS = 12;
export const MINESWEEPER_ROWS = 8;
export const MINESWEEPER_DEFAULT_MINES = 16;

export interface MinesweeperCoord {
  r: number;
  c: number;
}

export interface MinesweeperCell {
  r: number;
  c: number;
  hasMine: boolean;
  adjacentMines: number;
  revealed: boolean;
  revealedBy: string | null;
  flaggedBy: string | null;
  exploded: boolean;
}

export interface MinesweeperSettings {
  cols: number;
  rows: number;
  mineCount: number;
  maxTurns: number;
  safeRevealPoints: number;
  mineHitPenalty: number;
  correctFlagBonus: number;
  wrongFlagPenalty: number;
}

export const DEFAULT_MINESWEEPER_SETTINGS: MinesweeperSettings = {
  cols: MINESWEEPER_COLS,
  rows: MINESWEEPER_ROWS,
  mineCount: MINESWEEPER_DEFAULT_MINES,
  maxTurns: 80,
  safeRevealPoints: 1,
  mineHitPenalty: 5,
  correctFlagBonus: 3,
  wrongFlagPenalty: 2,
};

export interface MinesweeperPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface MinesweeperPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  matchPoints: number;
  safeRevealed: number;
  minesHit: number;
  flagsPlaced: number;
  correctFlags: number;
  wrongFlags: number;
  flagBonus: number;
}

export type MinesweeperPhase = 'playing' | 'game_over';

export interface MinesweeperLastAction {
  type: 'reveal_safe' | 'reveal_mine' | 'place_flag' | 'remove_flag';
  playerId: string;
  r: number;
  c: number;
  revealedCells: MinesweeperCoord[];
  pointsDelta: number;
}

export interface MinesweeperState {
  phase: MinesweeperPhase;
  settings: MinesweeperSettings;
  cols: number;
  rows: number;
  mineCount: number;
  minesPlaced: boolean;
  board: MinesweeperCell[]; // length cols * rows (r * cols + c)
  players: MinesweeperPlayer[];
  currentPlayerIndex: number;
  roundNumber: number;
  turnCount: number;
  totalSafeCells: number;
  revealedSafeCount: number;
  revealedMineCount: number;
  lastAction: MinesweeperLastAction | null;
  winnerId: string | null;
  isDraw: boolean;
  lastEvent: string;
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type MinesweeperAction =
  | { type: 'reveal_cell'; playerId: string; r: number; c: number }
  | { type: 'toggle_flag'; playerId: string; r: number; c: number }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface MinesweeperActionResult {
  state: MinesweeperState;
  ok: boolean;
  error?: string;
}

export interface MinesweeperRngProvider {
  rollDie?: () => number;
  nextFloat: () => number;
  now: () => number;
}
