import type { GameLogEntry } from '../monopoly/types.js';

export const WHACK_BURROW_COUNT = 9;
export const WHACK_FEVER_THRESHOLD_SEC = 12;
export const WHACK_MAX_COMBO_MULT = 5;

export type MoleKind = 'normal' | 'golden' | 'bomb';
export type WhackAMolePhase = 'playing' | 'game_over';
export type WhackBotDifficulty = 'easy' | 'normal' | 'hard';
export type WhackBurrowPhase = 'empty' | 'rising' | 'up' | 'whacked' | 'hiding';

export interface WhackBurrowSlot {
  index: number;
  mole: MoleKind | null;
  phase: WhackBurrowPhase;
  /** 0 = hidden underground, 1 = fully popped up. */
  progress: number;
  elapsedMs: number;
  stayMs: number;
  hitKind: MoleKind | null;
  hitPoints: number;
}

export interface WhackArenaFrame {
  durationSec: number;
  timeLeftSec: number;
  feverActive: boolean;
  score: number;
  hits: number;
  goldenHits: number;
  bombsHit: number;
  misses: number;
  combo: number;
  maxCombo: number;
  burrows: WhackBurrowSlot[];
  spawnCooldownMs: number;
  finished: boolean;
}

export interface WhackHitResult {
  frame: WhackArenaFrame;
  hit: boolean;
  moleKind: MoleKind | null;
  pointsDelta: number;
  combo: number;
  feverActive: boolean;
}

export interface WhackAMoleSettings {
  durationSec: number;
}

export const DEFAULT_WHACK_A_MOLE_SETTINGS: WhackAMoleSettings = {
  durationSec: 45,
};

export interface WhackAMolePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  hits: number;
  goldenHits: number;
  bombsHit: number;
  maxCombo: number;
  finished: boolean;
}

export interface WhackAMoleState {
  phase: WhackAMolePhase;
  settings: WhackAMoleSettings;
  durationSec: number;
  players: WhackAMolePlayer[];
  /** Mirrors player scores keyed by playerId for uniform Hub & Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type WhackAMoleAction =
  | {
      type: 'REPORT_SCORE';
      playerId: string;
      score: number;
      hits?: number;
      goldenHits?: number;
      bombsHit?: number;
      maxCombo?: number;
    }
  | {
      type: 'FINISH_ROUND';
      playerId: string;
      score?: number;
      hits?: number;
      goldenHits?: number;
      bombsHit?: number;
      maxCombo?: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface WhackAMoleActionResult {
  state: WhackAMoleState;
  ok: boolean;
  error?: string;
}
