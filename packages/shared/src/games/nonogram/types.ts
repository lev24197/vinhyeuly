import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const NONOGRAM_GRID_SIZE = 5;
export const NONOGRAM_CELL_COUNT = 25;

/** 0 = empty, 1 = filled, 2 = marked X */
export type NonogramCellState = 0 | 1 | 2;

export type NonogramToggleMode = 'fill' | 'mark';

export type NonogramPhase = 'playing' | 'game_over';

export interface NonogramSettings {
  totalPuzzles: number;
  gridSize: number;
}

export const DEFAULT_NONOGRAM_SETTINGS: NonogramSettings = {
  totalPuzzles: 3,
  gridSize: NONOGRAM_GRID_SIZE,
};

export interface NonogramPuzzleDef {
  id: string;
  title: string;
  emoji: string;
  accentHex: string;
  /** Flattened 5x5 binary grid (length 25): 1 = filled pixel, 0 = empty. */
  solution: (0 | 1)[];
  rowClues: number[][];
  colClues: number[][];
}

export interface NonogramPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface NonogramPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  solvedCount: number;
  skippedCount: number;
  streak: number;
  bestStreak: number;
}

export interface NonogramSolvedArtwork {
  roundNumber: number;
  puzzleId: string;
  title: string;
  emoji: string;
  accentHex: string;
  solution: (0 | 1)[];
  playerId: string;
  playerName: string;
  pointsAwarded: number;
  skipped: boolean;
}

export interface NonogramState {
  phase: NonogramPhase;
  settings: NonogramSettings;
  gridSize: number;
  currentRound: number;
  totalPuzzles: number;
  currentTurnIndex: number;
  currentPuzzle: NonogramPuzzleDef;
  cells: NonogramCellState[];
  hintsUsedThisPuzzle: number;
  pendingHintDebt: number;
  usedPuzzleIds: string[];
  lastSolvedArtwork: NonogramSolvedArtwork | null;
  history: NonogramSolvedArtwork[];
  players: NonogramPlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type NonogramAction =
  | { type: 'TOGGLE_CELL'; playerId: string; index: number; mode: NonogramToggleMode }
  | { type: 'USE_HINT'; playerId: string }
  | { type: 'CLEAR_BOARD'; playerId: string }
  | { type: 'COMPLETE_PUZZLE'; playerId: string }
  | { type: 'SKIP_PUZZLE'; playerId: string }
  | { type: 'REMATCH'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface NonogramActionResult {
  state: NonogramState;
  ok: boolean;
  error?: string;
}
