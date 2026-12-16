import type { GameLogEntry } from '../monopoly/types.js';

export const DOODLE_ARENA_W = 440;
export const DOODLE_ARENA_H = 520;
export const DOODLE_GRAVITY = 1280;
export const DOODLE_BOUNCE_VY = -560;
export const DOODLE_SPRING_VY = -920;
export const DOODLE_MAX_VX = 335;
export const DOODLE_JUMPER_RADIUS = 18;
export const DOODLE_JUMPER_FOOT_HALF_W = 15;
export const DOODLE_CAMERA_LEAD_Y = 215;
export const DOODLE_START_Y = 446;
export const DOODLE_PIXELS_PER_METER = 10;
export const DOODLE_POINTS_PER_METER = 5;
export const DOODLE_STAR_BONUS = 30;
export const DOODLE_DURATION_SEC = 45;

export type DoodleJumpPhase = 'playing' | 'game_over';
export type DoodleJumpBotDifficulty = 'easy' | 'normal' | 'hard';
export type DoodlePlatformKind = 'solid' | 'moving' | 'fragile' | 'spring';
export type DoodleEndReason = 'timeout' | 'fell';

export interface DoodlePoint {
  x: number;
  y: number;
}

export interface DoodlePlatform {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: DoodlePlatformKind;
  vx: number;
  broken: boolean;
  springTriggered: boolean;
}

export interface DoodleStar {
  id: number;
  x: number;
  y: number;
  radius: number;
  collected: boolean;
  phase: number;
}

export interface DoodleJumpEvent {
  kind: 'bounce' | 'spring' | 'crack' | 'star' | 'fell';
  x: number;
  y: number;
  points?: number;
}

export interface DoodleJumpInput {
  /** Horizontal steer in [-1, 1] (-1 = left, +1 = right, 0 = neutral). */
  steer?: number;
  /** Optional direct canvas X target for pointer/touch drag steering. */
  targetX?: number | null;
}

export interface DoodleJumpFrame {
  width: number;
  height: number;
  durationSec: number;
  timeLeftSec: number;
  elapsedSec: number;
  rngSeed: number;
  nextEntityId: number;
  cameraY: number;
  highestPlatformY: number;
  lastGeneratedKind: DoodlePlatformKind;
  playerX: number;
  playerY: number;
  playerVx: number;
  playerVy: number;
  facing: -1 | 1;
  squashSec: number;
  springBoostSec: number;
  platforms: DoodlePlatform[];
  stars: DoodleStar[];
  trail: DoodlePoint[];
  altitudeMeters: number;
  maxAltitudeMeters: number;
  coinBonus: number;
  starsCollected: number;
  springsHit: number;
  bounces: number;
  score: number;
  finished: boolean;
  endReason: DoodleEndReason | null;
  events: DoodleJumpEvent[];
}

export interface DoodleJumpSettings {
  durationSec: number;
}

export const DEFAULT_DOODLE_JUMP_SETTINGS: DoodleJumpSettings = {
  durationSec: DOODLE_DURATION_SEC,
};

export interface DoodleJumpPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  maxAltitudeMeters: number;
  starsCollected: number;
  springsHit: number;
  finished: boolean;
  endReason: DoodleEndReason | null;
}

export interface DoodleJumpState {
  phase: DoodleJumpPhase;
  settings: DoodleJumpSettings;
  durationSec: number;
  seed: number;
  players: DoodleJumpPlayer[];
  /** Mirrors player scores keyed by playerId for uniform Hub & Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type DoodleJumpAction =
  | {
      type: 'REPORT_SCORE';
      playerId: string;
      score: number;
      maxAltitudeMeters?: number;
      starsCollected?: number;
      springsHit?: number;
    }
  | {
      type: 'FINISH_CLIMB';
      playerId: string;
      score?: number;
      maxAltitudeMeters?: number;
      starsCollected?: number;
      springsHit?: number;
      endReason?: DoodleEndReason;
    }
  | { type: 'REMATCH'; playerId: string };

export interface DoodleJumpActionResult {
  state: DoodleJumpState;
  ok: boolean;
  error?: string;
}
