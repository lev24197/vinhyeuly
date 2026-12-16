import type { GameLogEntry } from '../monopoly/types.js';

/** Official clockwise dartboard sector numbering starting at 12 o'clock (20). */
export const DARTS_SECTOR_ORDER = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
] as const;

/** Normalized scoring radii (outer double ring = 1.00). */
export const DARTS_RINGS = {
  innerBull: 0.065,
  outerBull: 0.15,
  tripleInner: 0.56,
  tripleOuter: 0.64,
  doubleInner: 0.91,
  doubleOuter: 1.0,
} as const;

export type DartsPhase = 'playing' | 'game_over';
export type DartsMultiplier = 0 | 1 | 2 | 3;

export interface DartsSettings {
  startScore: number;
  dartsPerTurn: number;
}

export const DEFAULT_DARTS_SETTINGS: DartsSettings = {
  startScore: 301,
  dartsPerTurn: 3,
};

export interface DartScoreResult {
  sector: number;
  multiplier: DartsMultiplier;
  points: number;
  label: string;
  isBullseye: boolean;
}

export interface DartThrowRecord {
  id: string;
  playerId: string;
  x: number;
  y: number;
  sector: number;
  multiplier: DartsMultiplier;
  points: number;
  label: string;
  busted: boolean;
  turnNumber: number;
  dartIndex: number;
}

export interface DartCheckoutTarget {
  label: string;
  sector: number;
  multiplier: 1 | 2 | 3;
  points: number;
  x: number;
  y: number;
}

export interface DartsPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  dartsThrown: number;
  highTurn: number;
  bullseyes: number;
  wins: number;
  lastTurnPoints: number;
}

export interface DartsState {
  phase: DartsPhase;
  settings: DartsSettings;
  players: DartsPlayer[];
  /** Cumulative round wins keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  currentPlayerIndex: number;
  turnNumber: number;
  dartsLeftInTurn: number;
  turnStartScore: number;
  turnPointsScored: number;
  turnThrows: DartThrowRecord[];
  lastThrow: DartThrowRecord | null;
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type DartsAction =
  | { type: 'THROW_DART'; playerId: string; x: number; y: number }
  | { type: 'REMATCH'; playerId: string; startScore?: number };

export interface DartsActionResult {
  state: DartsState;
  ok: boolean;
  error?: string;
}
