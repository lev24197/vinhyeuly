import type { GameLogEntry } from '../monopoly/types.js';

export const HOOPS_ARENA_W = 680;
export const HOOPS_ARENA_H = 440;
export const HOOPS_FLOOR_Y = 398;
export const HOOPS_GRAVITY = 780;
export const HOOPS_BALL_RADIUS = 17;
export const HOOPS_RIM_RADIUS = 5;
export const HOOPS_RIM_OPENING = 66;
export const HOOPS_BASE_HOOP_X = 548;
export const HOOPS_HOOP_Y = 186;
export const HOOPS_HOOP_SWAY_AMP = 32;
export const HOOPS_HOOP_SWAY_SPEED = 1.45;
export const HOOPS_BACKBOARD_TOP_Y = 88;
export const HOOPS_BACKBOARD_BOTTOM_Y = 212;
export const HOOPS_DURATION_SEC = 45;
export const HOOPS_MIN_SHOT_SPEED = 240;
export const HOOPS_MAX_SHOT_SPEED = 960;

export type BasketballPhase = 'playing' | 'game_over';
export type BasketballBotDifficulty = 'easy' | 'normal' | 'hard';

export interface BasketballPoint {
  x: number;
  y: number;
}

export interface BasketballShotVector {
  vx: number;
  vy: number;
  powerRatio: number;
}

export interface BasketballEvent {
  kind: 'launch' | 'rim' | 'backboard' | 'swish' | 'score' | 'miss';
  x: number;
  y: number;
  points?: number;
  isMoneyBall?: boolean;
  streak?: number;
}

export interface BasketballFrame {
  width: number;
  height: number;
  durationSec: number;
  timeLeftSec: number;
  shooterX: number;
  shooterY: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  ballAngle: number;
  ballSpin: number;
  inFlight: boolean;
  touchedRim: boolean;
  touchedBackboard: boolean;
  scoredThisShot: boolean;
  missedThisShot: boolean;
  shotIndex: number; // 1-based; every 5th shot is a ⭐ Money Ball (×2 points!)
  isMoneyBall: boolean;
  hoopX: number;
  hoopY: number;
  hoopSwayPhase: number;
  netWaveSec: number;
  resetDelaySec: number;
  trail: BasketballPoint[];
  score: number;
  madeShots: number;
  swishes: number;
  streak: number;
  maxStreak: number;
  finished: boolean;
  events: BasketballEvent[];
}

export interface BasketballSettings {
  durationSec: number;
}

export const DEFAULT_BASKETBALL_SETTINGS: BasketballSettings = {
  durationSec: HOOPS_DURATION_SEC,
};

export interface BasketballPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  madeShots: number;
  swishes: number;
  maxStreak: number;
  finished: boolean;
}

export interface BasketballState {
  phase: BasketballPhase;
  settings: BasketballSettings;
  durationSec: number;
  players: BasketballPlayer[];
  /** Mirrors player scores keyed by playerId for uniform Hub & Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type BasketballAction =
  | {
      type: 'REPORT_SCORE';
      playerId: string;
      score: number;
      madeShots?: number;
      swishes?: number;
      maxStreak?: number;
    }
  | {
      type: 'FINISH_SHOOTOUT';
      playerId: string;
      score?: number;
      madeShots?: number;
      swishes?: number;
      maxStreak?: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface BasketballActionResult {
  state: BasketballState;
  ok: boolean;
  error?: string;
}
