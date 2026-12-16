import type { GameLogEntry } from '../monopoly/types.js';

export const CROSSY_ARENA_W = 520;
export const CROSSY_ARENA_H = 420;
export const CROSSY_COLS = 11;
export const CROSSY_TILE_W = CROSSY_ARENA_W / CROSSY_COLS;
export const CROSSY_LANE_H = 42;
export const CROSSY_HOP_DURATION_SEC = 0.13;
export const CROSSY_DURATION_SEC = 45;
export const CROSSY_POINTS_PER_ROW = 10;
export const CROSSY_STAR_BONUS = 20;

export type CrossyRoadPhase = 'playing' | 'game_over';
export type CrossyBotDifficulty = 'easy' | 'normal' | 'hard';
export type CrossyLaneKind = 'grass' | 'road' | 'river';
export type CrossyDirection = 'up' | 'down' | 'left' | 'right';
export type CrossyEndReason = 'timeout' | 'crash' | 'water' | 'offscreen';
export type CrossyVehicleStyle = 'taxi' | 'sedan' | 'van' | 'sport';

export interface CrossyVehicle {
  id: number;
  x: number;
  width: number;
  style: CrossyVehicleStyle;
  color: string;
}

export interface CrossyLog {
  id: number;
  x: number;
  width: number;
}

export interface CrossyLane {
  row: number;
  kind: CrossyLaneKind;
  /** Horizontal speed in px/s (+ = moving right, - = moving left, 0 = static grass). */
  speed: number;
  /** Periodic loop width so traffic/logs recycle with guaranteed safe gaps. */
  loopSpan: number;
  treeCols: number[];
  vehicles: CrossyVehicle[];
  logs: CrossyLog[];
}

export interface CrossyStar {
  id: number;
  row: number;
  col: number;
  x: number;
  collected: boolean;
  phase: number;
}

export interface CrossyEvent {
  kind: 'hop' | 'star' | 'crash' | 'splash' | 'advance';
  x: number;
  row: number;
  points?: number;
}

export interface CrossyFrame {
  width: number;
  height: number;
  cols: number;
  durationSec: number;
  timeLeftSec: number;
  elapsedSec: number;
  rngSeed: number;
  nextEntityId: number;
  highestRowGenerated: number;
  laneClusterKind: CrossyLaneKind;
  laneClusterRemaining: number;
  lastRiverDir: -1 | 1;
  cameraRow: number;
  playerX: number;
  playerRow: number;
  facing: CrossyDirection;
  hopping: boolean;
  hopProgress: number;
  hopStartX: number;
  hopStartRow: number;
  hopTargetX: number;
  hopTargetRow: number;
  queuedDir: CrossyDirection | null;
  squashSec: number;
  idleSec: number;
  lanes: CrossyLane[];
  stars: CrossyStar[];
  maxForwardRow: number;
  starsCollected: number;
  hopsCount: number;
  score: number;
  finished: boolean;
  endReason: CrossyEndReason | null;
  events: CrossyEvent[];
}

export interface CrossyRoadSettings {
  durationSec: number;
}

export const DEFAULT_CROSSY_ROAD_SETTINGS: CrossyRoadSettings = {
  durationSec: CROSSY_DURATION_SEC,
};

export interface CrossyRoadPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  maxRow: number;
  starsCollected: number;
  finished: boolean;
  endReason: CrossyEndReason | null;
}

export interface CrossyRoadState {
  phase: CrossyRoadPhase;
  settings: CrossyRoadSettings;
  durationSec: number;
  seed: number;
  players: CrossyRoadPlayer[];
  /** Mirrors player scores keyed by playerId for uniform Hub & Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type CrossyRoadAction =
  | {
      type: 'REPORT_SCORE';
      playerId: string;
      score: number;
      maxRow?: number;
      starsCollected?: number;
    }
  | {
      type: 'FINISH_CROSSING';
      playerId: string;
      score?: number;
      maxRow?: number;
      starsCollected?: number;
      endReason?: CrossyEndReason;
    }
  | { type: 'REMATCH'; playerId: string };

export interface CrossyRoadActionResult {
  state: CrossyRoadState;
  ok: boolean;
  error?: string;
}
