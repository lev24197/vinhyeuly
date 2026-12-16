import type { GameLogEntry } from '../monopoly/types.js';

export const STACK_ARENA_W = 540;
export const STACK_ARENA_H = 420;
export const STACK_BASE_WIDTH = 220;
export const STACK_BLOCK_HEIGHT = 28;
export const STACK_BASE_Y = 366;
export const STACK_PERFECT_TOLERANCE_PX = 6;
export const STACK_RECOVERY_BONUS_PX = 6;
export const STACK_MIN_SURVIVAL_WIDTH = 6;
export const STACK_BASE_SPEED = 165;
export const STACK_MAX_SPEED = 410;

export type StackTowerPhase = 'playing' | 'game_over';
export type StackTowerBotDifficulty = 'easy' | 'normal' | 'hard';

export interface StackTowerBlock {
  floor: number;
  x: number;
  width: number;
  hue: number;
  wasPerfect: boolean;
}

export interface StackTowerActiveBlock {
  floor: number;
  x: number;
  width: number;
  vx: number;
  hue: number;
}

export interface StackTowerDebris {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  hue: number;
  alpha: number;
}

export interface StackTowerShockwave {
  cx: number;
  floor: number;
  width: number;
  progress: number;
  combo: number;
}

export interface StackTowerArena {
  blocks: StackTowerBlock[];
  active: StackTowerActiveBlock;
  debris: StackTowerDebris[];
  shockwaves: StackTowerShockwave[];
  floors: number;
  score: number;
  perfectStreak: number;
  maxStreak: number;
  perfectCount: number;
  cameraY: number;
  targetCameraY: number;
  finished: boolean;
  timeSec: number;
}

export interface StackTowerDropResult {
  outcome: 'perfect' | 'partial' | 'miss';
  scoreDelta: number;
  floors: number;
  perfectStreak: number;
  recoveredWidth: boolean;
  newWidth: number;
}

export interface StackTowerSettings {
  maxFloorsCap?: number;
}

export const DEFAULT_STACK_TOWER_SETTINGS: StackTowerSettings = {};

export interface StackTowerPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  floors: number;
  bestStreak: number;
  perfectCount: number;
  finished: boolean;
  wins: number;
}

export interface StackTowerState {
  phase: StackTowerPhase;
  settings: StackTowerSettings;
  players: StackTowerPlayer[];
  /** Mirrors player score keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type StackTowerAction =
  | {
      type: 'REPORT_SCORE';
      playerId: string;
      score: number;
      floors: number;
      bestStreak: number;
      perfectCount: number;
    }
  | {
      type: 'FINISH_RUN';
      playerId: string;
      score: number;
      floors: number;
      bestStreak: number;
      perfectCount: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface StackTowerActionResult {
  state: StackTowerState;
  ok: boolean;
  error?: string;
}
