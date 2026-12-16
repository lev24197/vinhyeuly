import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type SudokuDifficulty = 'easy' | 'normal' | 'hard';
export type SudokuDuelPhase = 'playing' | 'game_over';

export const SUDOKU_SIZE = 6;
export const SUDOKU_CELL_COUNT = 36;
export const SUDOKU_BOX_ROWS = 2;
export const SUDOKU_BOX_COLS = 3;
export const SUDOKU_CORRECT_POINTS = 25;
export const SUDOKU_COMPLETE_BONUS = 100;
export const SUDOKU_MAX_HINTS = 3;

export const SUDOKU_BLANK_COUNTS: Record<SudokuDifficulty, number> = {
  easy: 14,
  normal: 18,
  hard: 22,
};

export interface SudokuCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface SudokuDuelSettings {
  difficulty: SudokuDifficulty;
  maxMistakes: number;
}

export const DEFAULT_SUDOKU_DUEL_SETTINGS: SudokuDuelSettings = {
  difficulty: 'normal',
  maxMistakes: 3,
};

export interface SudokuDuelPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  board: number[];
  mistakes: number;
  hintsUsed: number;
  filledCount: number;
  totalBlanks: number;
  score: number;
  finished: boolean;
  failed: boolean;
}

export interface SudokuDuelEvent {
  type: 'place' | 'hint' | 'difficulty' | 'rematch';
  actorId: string;
  index?: number;
  digit?: number;
  correct?: boolean;
  timestamp: number;
}

export interface SudokuDuelState {
  phase: SudokuDuelPhase;
  settings: SudokuDuelSettings;
  difficulty: SudokuDifficulty;
  givens: number[];
  solution: number[];
  players: SudokuDuelPlayer[];
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  isDraw: boolean;
  winReason: string | null;
  statusText: string;
  lastEvent: SudokuDuelEvent | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type SudokuDuelAction =
  | {
      type: 'PLACE_DIGIT';
      playerId: string;
      index: number;
      digit: number;
    }
  | {
      type: 'USE_HINT';
      playerId: string;
      index?: number;
    }
  | {
      type: 'CHANGE_DIFFICULTY';
      playerId: string;
      difficulty: SudokuDifficulty;
    }
  | {
      type: 'REMATCH';
      playerId: string;
      difficulty?: SudokuDifficulty;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface SudokuDuelActionResult {
  ok: boolean;
  state: SudokuDuelState;
  error?: string;
}
