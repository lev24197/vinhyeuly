import type { GameLogEntry } from '../monopoly/types.js';

export const ARCHERY_WORLD_W = 960;
export const ARCHERY_WORLD_H = 440;
export const ARCHERY_BOW_X = 95;
export const ARCHERY_BOW_Y = 280;
export const ARCHERY_TARGET_X = 865;
export const ARCHERY_TARGET_BASE_Y = 260;
export const ARCHERY_TARGET_RADIUS = 72;
export const ARCHERY_GROUND_Y = 398;
export const ARCHERY_GRAVITY = 420;
export const ARCHERY_WIND_ACCEL = 48;

export const ARCHERY_MIN_ANGLE = -12;
export const ARCHERY_MAX_ANGLE = 55;
export const ARCHERY_MIN_POWER = 0.25;
export const ARCHERY_MAX_POWER = 1.0;

export type ArcheryDuelPhase = 'playing' | 'game_over';

export interface ArcheryDuelSettings {
  arrowsPerPlayer: number;
}

export const DEFAULT_ARCHERY_DUEL_SETTINGS: ArcheryDuelSettings = {
  arrowsPerPlayer: 5,
};

export interface ArcheryPoint {
  x: number;
  y: number;
  angleRad: number;
  t: number;
}

export interface ArcheryTrajectoryResult {
  points: ArcheryPoint[];
  hitTarget: boolean;
  landX: number;
  landY: number;
  landAngleRad: number;
  hitOffsetY: number;
  pointsScored: number;
  isBullseye: boolean;
  flightTimeSec: number;
}

export interface ArcheryShotRecord {
  id: number;
  round: number;
  playerId: string;
  aimAngleDeg: number;
  power: number;
  windX: number;
  targetYOffset: number;
  hitOffsetY: number;
  landX: number;
  landY: number;
  landAngleRad: number;
  points: number;
  isBullseye: boolean;
}

export interface ArcheryDuelPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  arrowsShot: number;
  bullseyes: number;
  shots: ArcheryShotRecord[];
}

export interface ArcheryDuelState {
  phase: ArcheryDuelPhase;
  settings: ArcheryDuelSettings;
  arrowsPerPlayer: number;
  currentPlayerIndex: number;
  windX: number;
  targetYOffset: number;
  players: ArcheryDuelPlayer[];
  /** Mirrors total scores keyed by playerId for uniform Hub & Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  lastShot: ArcheryShotRecord | null;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type ArcheryDuelAction =
  | {
      type: 'FIRE_ARROW';
      playerId: string;
      aimAngleDeg: number;
      power: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface ArcheryDuelActionResult {
  state: ArcheryDuelState;
  ok: boolean;
  error?: string;
}
