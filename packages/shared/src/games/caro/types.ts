import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type CaroMark = 1 | 2;
export type CaroCell = 0 | CaroMark;

export interface CaroPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface CaroSettings {
  boardSize: number;
  blockTwoEnds: boolean;
  turnSeconds: number;
}

export const DEFAULT_CARO_SETTINGS: CaroSettings = {
  boardSize: 15,
  blockTwoEnds: false,
  turnSeconds: 30,
};

export interface CaroPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  mark: CaroMark;
  undosUsed: number;
}

export interface CaroMove {
  row: number;
  col: number;
  playerId: string;
  mark: CaroMark;
}

export interface CaroLastMove {
  row: number;
  col: number;
  playerId: string;
}

export interface CaroPendingUndo {
  requesterId: string;
  targetId: string;
}

export type CaroPhase = 'playing' | 'game_over';

export interface CaroState {
  phase: CaroPhase;
  settings: CaroSettings;
  players: CaroPlayer[];
  board: CaroCell[];
  currentPlayerIndex: number;
  startingPlayerIndex: number;
  round: number;
  turnCount: number;
  moveHistory: CaroMove[];
  lastMove: CaroLastMove | null;
  winningLine: Array<[number, number]> | null;
  pendingUndo: CaroPendingUndo | null;
  botUndoAcceptedCount: number;
  scores: Record<string, number>;
  draws: number;
  winnerId: string | null;
  isDraw: boolean;
  winReason: string | null;
  turnStartedAt: number;
  logs: GameLogEntry[];
}

export type CaroAction =
  | { type: 'PLACE_MARK'; playerId: string; row: number; col: number }
  | { type: 'REQUEST_UNDO'; playerId: string }
  | { type: 'ACCEPT_UNDO'; playerId: string }
  | { type: 'REJECT_UNDO'; playerId: string }
  | { type: 'REMATCH'; playerId: string }
  | { type: 'SURRENDER'; playerId: string };

export interface CaroActionResult {
  state: CaroState;
  ok: boolean;
  error?: string;
}
