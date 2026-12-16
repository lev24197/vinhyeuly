import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const BUBBLE_COLS = 8;
export const BUBBLE_ROWS = 12;
export const BUBBLE_DANGER_ROW = 11;
export const BUBBLE_COLOR_COUNT = 6;

export type BubbleCell = number | null; // 0..5 candy-neon color index, or null (empty)

export interface BubbleCoord {
  row: number;
  col: number;
}

export interface BubbleGrid {
  rows: number;
  cols: number;
  /** 0 = even rows have `cols` cells (unshifted); 1 = even rows have `cols - 1` cells (shifted). */
  parity: 0 | 1;
  cells: BubbleCell[][];
}

export interface BubbleShooterPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface BubbleShooterPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  popped: number;
  wins: number;
  pendingPenaltyRows: number;
  alive: boolean;
  combo: number;
}

export interface BubbleShooterSettings {
  targetScore: number;
  targetWins: number;
}

export const DEFAULT_BUBBLE_SHOOTER_SETTINGS: BubbleShooterSettings = {
  targetScore: 1500,
  targetWins: 2,
};

export type BubbleShooterPhase = 'playing' | 'round_over' | 'game_over';

export interface BubbleShooterState {
  phase: BubbleShooterPhase;
  settings: BubbleShooterSettings;
  players: BubbleShooterPlayer[];
  /** Mirrors cumulative round wins keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  roundNumber: number;
  roundWinnerId: string | null;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type BubbleShooterAction =
  | {
      type: 'REPORT_POP';
      playerId: string;
      poppedCount: number;
      droppedCount?: number;
      combo?: number;
      scoreDelta?: number;
    }
  | {
      type: 'CONSUME_PENALTY';
      playerId: string;
      rows?: number;
    }
  | { type: 'PLAYER_OVERFLOW'; playerId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface BubbleShooterActionResult {
  state: BubbleShooterState;
  ok: boolean;
  error?: string;
}

export interface BubbleShotResolution {
  grid: BubbleGrid;
  snappedCell: BubbleCoord;
  poppedCells: BubbleCoord[];
  droppedCells: BubbleCoord[];
  overflowed: boolean;
}
