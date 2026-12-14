import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type DotsBoxesOrientation = 'h' | 'v';

export interface DotsBoxesEdge {
  orientation: DotsBoxesOrientation;
  row: number;
  col: number;
}

export interface DotsBoxesLastMove extends DotsBoxesEdge {
  playerId: string;
  claimedBoxes: Array<{ row: number; col: number }>;
}

export interface DotsBoxesPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface DotsBoxesPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
}

export interface DotsBoxesSettings {
  cols: number; // box columns (default 5 -> 6 dots wide; supports 4..7)
  rows: number; // box rows (default 4 -> 5 dots tall; supports 3..6)
}

export const DEFAULT_DOTSBOXES_SETTINGS: DotsBoxesSettings = {
  cols: 5,
  rows: 4,
};

export type DotsBoxesPhase = 'playing' | 'game_over';

export interface DotsBoxesState {
  phase: DotsBoxesPhase;
  settings: DotsBoxesSettings;
  players: DotsBoxesPlayer[];
  hEdges: Array<string | null>; // length (rows + 1) * cols
  vEdges: Array<string | null>; // length rows * (cols + 1)
  boxes: Array<string | null>;  // length rows * cols
  boxCounts: Record<string, number>;
  currentPlayerIndex: number;
  startingPlayerIndex: number;
  turnCount: number;
  lastMove: DotsBoxesLastMove | null;
  scores: Record<string, number>; // cumulative round wins
  draws: number;
  roundNumber: number;
  winnerId: string | null;
  winReason: string | null;
  lastEvent: string;
  logs: GameLogEntry[];
}

export type DotsBoxesAction =
  | {
      type: 'draw_edge';
      playerId: string;
      orientation: DotsBoxesOrientation;
      row: number;
      col: number;
    }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface DotsBoxesActionResult {
  state: DotsBoxesState;
  ok: boolean;
  error?: string;
}
