import type { GameLogEntry } from '../monopoly/types.js';

export const CHECKERS_SIZE = 8;

/**
 * 0 = empty
 * 1 = Player 0 man (starts rows 5..7, moves up r-1)
 * 2 = Player 1 man (starts rows 0..2, moves down r+1)
 * 3 = Player 0 king (moves & captures all 4 diagonals)
 * 4 = Player 1 king (moves & captures all 4 diagonals)
 */
export type CheckersCell = 0 | 1 | 2 | 3 | 4;

export interface CheckersCoord {
  r: number;
  c: number;
}

export interface CheckersMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  captured: CheckersCoord | null;
}

export interface CheckersSettings {
  boardSize: number;
  maxQuietMoves: number;
  maxMoves: number;
}

export const DEFAULT_CHECKERS_SETTINGS: CheckersSettings = {
  boardSize: CHECKERS_SIZE,
  maxQuietMoves: 40,
  maxMoves: 200,
};

export interface CheckersPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface CheckersPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: 0 | 1; // 0 = bottom (red/dark, moves up), 1 = top (white/cream, moves down)
}

export type CheckersPhase = 'playing' | 'game_over';

export interface CheckersLastMove extends CheckersMove {
  playerId: string;
  promoted: boolean;
}

export interface CheckersState {
  phase: CheckersPhase;
  settings: CheckersSettings;
  size: number;
  board: CheckersCell[]; // length 64 (r * 8 + c)
  players: CheckersPlayer[];
  currentPlayerIndex: number;
  roundNumber: number;
  turnCount: number;
  quietMoves: number;
  mustCapture: boolean;
  mustContinueFrom: CheckersCoord | null;
  validMoves: CheckersMove[];
  lastMove: CheckersLastMove | null;
  pieceCounts: [number, number];
  kingCounts: [number, number];
  winnerId: string | null;
  isDraw: boolean;
  lastEvent: string;
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type CheckersAction =
  | { type: 'move_piece'; playerId: string; fromR: number; fromC: number; toR: number; toC: number }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface CheckersActionResult {
  state: CheckersState;
  ok: boolean;
  error?: string;
}

export interface CheckersRngProvider {
  rollDie?: () => number;
  nextFloat: () => number;
  now: () => number;
}
