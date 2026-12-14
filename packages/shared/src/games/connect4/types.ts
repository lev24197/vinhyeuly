import type { GameLogEntry } from '../monopoly/types.js';

export const CONNECT4_COLS = 7;
export const CONNECT4_ROWS = 6;

export type Connect4Cell = 0 | 1 | 2;

export interface Connect4Settings {
  cols: number;
  rows: number;
}

export const DEFAULT_CONNECT4_SETTINGS: Connect4Settings = {
  cols: CONNECT4_COLS,
  rows: CONNECT4_ROWS,
};

export interface Connect4PlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface Connect4Player {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  mark: 1 | 2; // 1 = Rose-Pink, 2 = Sunny-Gold
}

export interface Connect4LastMove {
  row: number;
  col: number;
  playerId: string;
  mark: 1 | 2;
}

export type Connect4Phase = 'playing' | 'game_over';

export interface Connect4State {
  phase: Connect4Phase;
  settings: Connect4Settings;
  cols: number;
  rows: number;
  board: Connect4Cell[]; // length 42 (row * 7 + col), row 0 = top, row 5 = bottom
  players: Connect4Player[];
  currentPlayerIndex: number;
  startingPlayerIndex: number;
  round: number;
  turnCount: number;
  moveCount: number;
  lastMove: Connect4LastMove | null;
  winningCells: Array<[number, number]> | null;
  winnerId: string | null;
  winReason: string | null;
  isDraw: boolean;
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type Connect4Action =
  | { type: 'DROP_DISC'; playerId: string; col: number }
  | { type: 'REMATCH'; playerId: string };

export interface Connect4ActionResult {
  state: Connect4State;
  ok: boolean;
  error?: string;
}

export interface Connect4RngProvider {
  rollDie?: () => number;
  nextFloat: () => number;
  now: () => number;
}
