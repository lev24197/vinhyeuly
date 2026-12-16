import type { GameLogEntry } from '../monopoly/types.js';

export const FARKLE_DICE_COUNT = 6;
export const FARKLE_DEFAULT_TARGET_SCORE = 3000;

export type FarklePhase = 'playing' | 'game_over';
export type FarkleTurnStage = 'ready_to_roll' | 'selecting';
export type FarkleDieStatus = 'active' | 'selected' | 'locked';

export interface FarkleDie {
  id: number; // 0..5
  value: number; // 1..6
  status: FarkleDieStatus;
}

export interface FarkleEvalResult {
  valid: boolean;
  points: number;
  label: string;
  deadCount: number;
}

export interface FarkleBestSelection {
  indices: number[];
  points: number;
  label: string;
}

export interface FarkleSettings {
  targetScore: number;
}

export const DEFAULT_FARKLE_SETTINGS: FarkleSettings = {
  targetScore: FARKLE_DEFAULT_TARGET_SCORE,
};

export interface FarklePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  bestTurn: number;
  farkles: number;
  hotDiceHits: number;
  wins: number;
}

export interface FarkleState {
  phase: FarklePhase;
  settings: FarkleSettings;
  targetScore: number;
  players: FarklePlayer[];
  currentPlayerIndex: number;
  turnStage: FarkleTurnStage;
  dice: FarkleDie[];
  /** Points safely locked during earlier rolls of the current active turn. */
  turnScore: number;
  /** Points currently highlighted by player's toggled `'selected'` dice. */
  selectedScore: number;
  selectedValid: boolean;
  selectedLabel: string;
  hotDiceCount: number;
  rollNumber: number;
  turnCount: number;
  lastFarkleDice: number[] | null;
  /** Mirrors player score keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type FarkleAction =
  | { type: 'ROLL_DICE'; playerId: string }
  | { type: 'TOGGLE_DIE'; playerId: string; dieIndex: number }
  | { type: 'SELECT_BEST_SCORING'; playerId: string }
  | { type: 'ROLL_AGAIN'; playerId: string }
  | { type: 'BANK_TURN'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface FarkleActionResult {
  state: FarkleState;
  ok: boolean;
  error?: string;
}
