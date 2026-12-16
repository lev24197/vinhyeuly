import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type SlidingSize = 3 | 4;
export type SlidingPuzzlePhase = 'playing' | 'game_over';

export const SLIDING_SOLVE_BONUS = 200;
export const SLIDING_TILE_POINTS = 15;
export const SLIDING_MAX_HINTS = 5;

export interface SlidingCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface SlidingPuzzleSettings {
  size: SlidingSize;
}

export const DEFAULT_SLIDING_PUZZLE_SETTINGS: SlidingPuzzleSettings = {
  size: 3,
};

export interface SlidingPuzzlePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  tiles: number[];
  moves: number;
  correctCount: number;
  hintsUsed: number;
  score: number;
  finished: boolean;
}

export interface SlidingPuzzleEvent {
  type: 'slide' | 'hint' | 'size' | 'rematch';
  actorId: string;
  tileIndex?: number;
  tileValue?: number;
  timestamp: number;
}

export interface SlidingPuzzleState {
  phase: SlidingPuzzlePhase;
  settings: SlidingPuzzleSettings;
  size: SlidingSize;
  initialTiles: number[];
  players: SlidingPuzzlePlayer[];
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: SlidingPuzzleEvent | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type SlidingPuzzleAction =
  | {
      type: 'SLIDE_TILE';
      playerId: string;
      tileIndex: number;
    }
  | {
      type: 'USE_HINT';
      playerId: string;
    }
  | {
      type: 'CHANGE_SIZE';
      playerId: string;
      size: SlidingSize;
    }
  | {
      type: 'REMATCH';
      playerId: string;
      size?: SlidingSize;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface SlidingPuzzleActionResult {
  ok: boolean;
  state: SlidingPuzzleState;
  error?: string;
}
