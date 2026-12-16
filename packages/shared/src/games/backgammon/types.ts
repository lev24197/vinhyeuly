import type { GameLogEntry } from '../monopoly/types.js';

export const BACKGAMMON_POINTS = 24;
export const BACKGAMMON_CHECKERS_PER_SIDE = 10;

export type BackgammonSide = 0 | 1; // 0 = Rose (23 -> 0, home 0..5), 1 = Cyan (0 -> 23, home 18..23)
export type BackgammonPhase = 'playing' | 'game_over';
export type BackgammonTurnStage = 'rolling' | 'moving';
export type BackgammonFrom = number | 'bar';
export type BackgammonTo = number | 'off';

export interface BackgammonMove {
  from: BackgammonFrom;
  to: BackgammonTo;
  dieValue: number;
  isHit: boolean;
  isBearOff: boolean;
}

export interface BackgammonLastMove extends BackgammonMove {
  playerId: string;
  side: BackgammonSide;
}

export interface BackgammonSettings {
  checkersPerSide?: number;
}

export const DEFAULT_BACKGAMMON_SETTINGS: BackgammonSettings = {};

export interface BackgammonPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: BackgammonSide;
  borneOff: number;
  hitsScored: number;
  wins: number;
}

export interface BackgammonState {
  phase: BackgammonPhase;
  settings: BackgammonSettings;
  checkersPerSide: number;
  /** Length 24: positive count = Side 0 (Rose) checkers, negative count = Side 1 (Cyan) checkers. */
  points: number[];
  /** Captured checkers sitting on the Bar: [side0Count, side1Count]. */
  bar: [number, number];
  /** Borne-off checkers: [side0Count, side1Count]. */
  borneOff: [number, number];
  players: BackgammonPlayer[];
  currentPlayerIndex: number;
  turnStage: BackgammonTurnStage;
  /** Original 2 rolled dice values for visual display (null before rolling). */
  rolledDice: [number, number] | null;
  /** Unused die values remaining this turn (2 entries normally, 4 entries on Doubles!). */
  remainingDice: number[];
  turnCount: number;
  moveCount: number;
  lastMove: BackgammonLastMove | null;
  /** Mirrors borneOff progress keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type BackgammonAction =
  | { type: 'ROLL_DICE'; playerId: string }
  | { type: 'MOVE_CHECKER'; playerId: string; from: BackgammonFrom; dieValue: number }
  | { type: 'REMATCH'; playerId: string };

export interface BackgammonActionResult {
  state: BackgammonState;
  ok: boolean;
  error?: string;
}
