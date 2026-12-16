import type { GameLogEntry } from '../monopoly/types.js';

export const PLINKO_ARENA_W = 540;
export const PLINKO_ARENA_H = 440;
export const PLINKO_ROWS = 10;
export const PLINKO_PEG_DX = 40;
export const PLINKO_PEG_DY = 32;
export const PLINKO_TOP_PEG_Y = 66;
export const PLINKO_PEG_RADIUS = 5;
export const PLINKO_MARBLE_RADIUS = 8.2;
export const PLINKO_GRAVITY = 720;
export const PLINKO_DROP_Y = 30;
export const PLINKO_DROP_MIN_X = 110;
export const PLINKO_DROP_MAX_X = 430;
export const PLINKO_BUCKET_LEFT = 45;
export const PLINKO_BUCKET_RIGHT = 495;
export const PLINKO_BUCKET_TOP_Y = 382;
export const PLINKO_BUCKET_HEIGHT = 44;
export const PLINKO_BASE_POINTS = 100;
export const PLINKO_MARBLES_PER_PLAYER = 8;

export const PLINKO_MULTIPLIERS: readonly number[] = [
  10, 5, 2, 1, 0.5, 1, 2, 5, 10,
] as const;

export const PLINKO_BUCKET_COUNT = PLINKO_MULTIPLIERS.length; // 9
export const PLINKO_BUCKET_WIDTH =
  (PLINKO_BUCKET_RIGHT - PLINKO_BUCKET_LEFT) / PLINKO_BUCKET_COUNT; // 50

export type PlinkoPhase = 'playing' | 'game_over';
export type PlinkoBotDifficulty = 'easy' | 'normal' | 'hard';

export interface PlinkoPeg {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  glow: number; // 0..1 hit flash
}

export interface PlinkoMarble {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hue: number;
  ageSec: number;
  trail: Array<{ x: number; y: number }>;
}

export interface PlinkoSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export interface PlinkoLandingEvent {
  marbleId: number;
  slotIndex: number;
  multiplier: number;
  points: number;
  x: number;
  isJackpot: boolean;
  isBigHit: boolean;
}

export interface PlinkoBoardFrame {
  pegs: PlinkoPeg[];
  marbles: PlinkoMarble[];
  sparks: PlinkoSpark[];
  bucketGlows: number[]; // length 9
  totalMarbles: number;
  droppedCount: number;
  landedCount: number;
  score: number;
  jackpots: number;
  bigHits: number;
  bestMultiplier: number;
  nextMarbleId: number;
  recentEvents: PlinkoLandingEvent[];
  finished: boolean;
  timeSec: number;
}

export interface PlinkoSettings {
  marblesPerPlayer: number;
}

export const DEFAULT_PLINKO_SETTINGS: PlinkoSettings = {
  marblesPerPlayer: PLINKO_MARBLES_PER_PLAYER,
};

export interface PlinkoPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  droppedCount: number;
  landedCount: number;
  jackpots: number;
  bestMultiplier: number;
  finished: boolean;
  wins: number;
}

export interface PlinkoState {
  phase: PlinkoPhase;
  settings: PlinkoSettings;
  players: PlinkoPlayer[];
  /** Mirrors player score keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type PlinkoAction =
  | {
      type: 'REPORT_DROP';
      playerId: string;
      score: number;
      droppedCount: number;
      landedCount: number;
      jackpots: number;
      bestMultiplier: number;
    }
  | {
      type: 'FINISH_MATCH';
      playerId: string;
      score: number;
      landedCount: number;
      jackpots: number;
      bestMultiplier: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface PlinkoActionResult {
  state: PlinkoState;
  ok: boolean;
  error?: string;
}
