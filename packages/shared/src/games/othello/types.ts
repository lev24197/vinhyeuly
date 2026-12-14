import type { GameLogEntry } from '../monopoly/types.js';

export const OTHELLO_SIZE = 8;

export type OthelloCell = 0 | 1 | 2; // 0 = empty, 1 = Black (player 0), 2 = White (player 1)

export interface OthelloCoord {
  r: number;
  c: number;
}

export interface OthelloSettings {
  boardSize: number; // 8
}

export const DEFAULT_OTHELLO_SETTINGS: OthelloSettings = {
  boardSize: OTHELLO_SIZE,
};

export interface OthelloPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface OthelloPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  disc: 1 | 2;
}

export type OthelloPhase = 'playing' | 'game_over';

export interface OthelloState {
  phase: OthelloPhase;
  settings: OthelloSettings;
  size: number;
  board: OthelloCell[]; // length 64 (r * 8 + c)
  players: OthelloPlayer[];
  currentPlayerIndex: number;
  roundNumber: number;
  turnCount: number;
  validMoves: OthelloCoord[];
  lastMove: { r: number; c: number; playerId: string; disc: 1 | 2 } | null;
  lastFlipped: OthelloCoord[];
  discCounts: [number, number]; // [player0 count, player1 count]
  passedLastTurn: boolean;
  winnerId: string | null;
  isDraw: boolean;
  lastEvent: string;
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type OthelloAction =
  | { type: 'place_disc'; playerId: string; r: number; c: number }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface OthelloActionResult {
  state: OthelloState;
  ok: boolean;
  error?: string;
}

export interface OthelloRngProvider {
  rollDie?: () => number;
  nextFloat: () => number;
  now: () => number;
}
