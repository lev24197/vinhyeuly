import type { GameLogEntry } from '../monopoly/types.js';

export const TETRIS_COLS = 10;
export const TETRIS_ROWS = 20;

export type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

/** 0 = empty, 1..7 = I/O/T/S/Z/J/L pastel-neon gems, 8 = rose-heart garbage block */
export type TetrisCellValue = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type TetrisBoard = TetrisCellValue[][];

export type TetrisDuelPhase = 'playing' | 'round_over' | 'game_over';
export type TetrisBotDifficulty = 'easy' | 'normal' | 'hard';

export const TETROMINO_TYPES: readonly TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as const;

export const TETROMINO_TYPE_TO_CELL: Record<TetrominoType, TetrisCellValue> = {
  I: 1,
  O: 2,
  T: 3,
  S: 4,
  Z: 5,
  J: 6,
  L: 7,
};

export interface TetrisGemPalette {
  fill: string;
  light: string;
  dark: string;
}

export const TETROMINO_COLORS: Record<TetrisCellValue, TetrisGemPalette> = {
  0: { fill: 'transparent', light: 'transparent', dark: 'transparent' },
  1: { fill: '#22D3EE', light: '#A5F3FC', dark: '#0891B2' }, // I - Neon Cyan
  2: { fill: '#FACC15', light: '#FEF08A', dark: '#CA8A04' }, // O - Sunny Gold
  3: { fill: '#C084FC', light: '#E9D5FF', dark: '#7E22CE' }, // T - Orchid Purple
  4: { fill: '#34D399', light: '#A7F3D0', dark: '#059669' }, // S - Mint Emerald
  5: { fill: '#FB7185', light: '#FECDD3', dark: '#E11D48' }, // Z - Coral Rose
  6: { fill: '#60A5FA', light: '#BFDBFE', dark: '#2563EB' }, // J - Sky Blue
  7: { fill: '#FB923C', light: '#FED7AA', dark: '#EA580C' }, // L - Peach Tangerine
  8: { fill: '#F43F5E', light: '#FDA4AF', dark: '#9F1239' }, // Heart Garbage
};

export interface TetrisDuelSettings {
  targetWins: number;
  startLevel: number;
}

export const DEFAULT_TETRIS_DUEL_SETTINGS: TetrisDuelSettings = {
  targetWins: 2,
  startLevel: 1,
};

export interface TetrisDuelPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  lines: number;
  wins: number;
  pendingGarbage: number;
  /** Monotonic total garbage rows ever received this round so UI absorbs cleanly with 0 duplicates. */
  totalGarbageReceived: number;
  alive: boolean;
  combo: number;
  maxCombo: number;
}

export interface TetrisDuelAttackEvent {
  fromId: string;
  toId: string;
  linesCleared: number;
  garbageSent: number;
  combo: number;
  timestamp: number;
}

export interface TetrisDuelState {
  phase: TetrisDuelPhase;
  settings: TetrisDuelSettings;
  players: TetrisDuelPlayer[];
  /** Mirrors round wins keyed by playerId for uniform scoreboard/hub consumption. */
  scores: Record<string, number>;
  roundNumber: number;
  roundWinnerId: string | null;
  winnerId: string | null;
  lastAttack: TetrisDuelAttackEvent | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type TetrisDuelAction =
  | {
      type: 'REPORT_LINES';
      playerId: string;
      linesCleared: number;
      combo?: number;
      scoreDelta?: number;
    }
  | { type: 'PLAYER_TOPPED_OUT'; playerId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface TetrisDuelActionResult {
  state: TetrisDuelState;
  ok: boolean;
  error?: string;
}

export interface TetrisPlacement {
  rotation: number;
  col: number;
  row: number;
  score: number;
}
