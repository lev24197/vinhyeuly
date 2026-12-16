import type { GameLogEntry } from '../monopoly/types.js';

export type { GameLogEntry };

export const MANCALA_PITS_PER_SIDE = 6;
export const MANCALA_TOTAL_SLOTS = 14;
export const MANCALA_P0_STORE = 6;
export const MANCALA_P1_STORE = 13;

export type MancalaSide = 0 | 1;
export type MancalaPhase = 'playing' | 'game_over';
export type MancalaLastEvent = 'normal' | 'extra_turn' | 'capture' | null;

export interface MancalaCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface MancalaSettings {
  seedsPerPit: number;
}

export const DEFAULT_MANCALA_SETTINGS: MancalaSettings = {
  seedsPerPit: 4,
};

export interface MancalaPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: MancalaSide;
  score: number;
  extraTurns: number;
  captures: number;
}

export interface MancalaMovePreview {
  pitIndex: number;
  stones: number;
  landingIndex: number;
  path: number[];
  isExtraTurn: boolean;
  isCapture: boolean;
  captureAmount: number;
  oppositeIndex: number | null;
}

export interface MancalaState {
  phase: MancalaPhase;
  settings: MancalaSettings;
  pits: number[];
  currentPlayerIndex: MancalaSide;
  players: MancalaPlayer[];
  scores: Record<string, number>;
  matchWins: Record<string, number>;
  roundNumber: number;
  lastPitIndex: number | null;
  lastLandingIndex: number | null;
  lastActorId: string | null;
  lastEvent: MancalaLastEvent;
  lastCapturedCount: number;
  lastEventSeq: number;
  turnCount: number;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type MancalaAction =
  | {
      type: 'SOW_PIT';
      playerId: string;
      pitIndex: number;
    }
  | {
      type: 'REMATCH';
      playerId?: string;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface MancalaActionResult {
  ok: boolean;
  state: MancalaState;
  error?: string;
}
