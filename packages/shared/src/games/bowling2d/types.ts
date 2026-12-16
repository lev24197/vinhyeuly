import type { GameLogEntry } from '../monopoly/types.js';

export const BOWLING_ARENA_W = 360;
export const BOWLING_ARENA_H = 440;
export const BOWLING_LANE_LEFT = 92;
export const BOWLING_LANE_RIGHT = 268;
export const BOWLING_LANE_CENTER_X = 180;
export const BOWLING_FOUL_LINE_Y = 384;
export const BOWLING_PIT_BACK_Y = 24;
export const BOWLING_BALL_RADIUS = 14.5;
export const BOWLING_PIN_RADIUS = 8.5;
export const BOWLING_TOTAL_FRAMES = 5;
export const BOWLING_LAUNCH_SPEED = 560;

export type Bowling2DPhase = 'playing' | 'game_over';
export type BowlingBotDifficulty = 'easy' | 'normal' | 'hard';

export interface BowlingPin {
  id: number; // 1..10
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  standing: boolean;
  knockedThisRoll: boolean;
}

export interface BowlingBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number; // -1..+1 hook curve
  rollAngle: number;
  rolling: boolean;
  inGutter: boolean;
}

export interface BowlingSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export interface BowlingThrowParams {
  startX: number; // lane x position (clamped inside lane)
  angleDeg: number; // -16..+16 deg from straight up
  spin: number; // -1..+1 hook curve
  power?: number; // 0.65..1.15 optional speed scale
}

export interface BowlingRollEvent {
  kind: 'strike' | 'spare' | 'open' | 'gutter';
  pinsHit: number;
  frameIndex: number;
  rollInFrame: number;
}

export interface BowlingFrameScore {
  frameIndex: number;
  rolls: number[];
  symbols: string[];
  framePoints: number | null;
  cumulative: number | null;
  isComplete: boolean;
}

export interface BowlingScoreboardSummary {
  frames: BowlingFrameScore[];
  totalScore: number;
  strikes: number;
  spares: number;
  currentFrameIndex: number;
  rollInFrame: number;
  isFinished: boolean;
  needsFreshRack: boolean;
}

export interface BowlingLaneFrame {
  pins: BowlingPin[];
  ball: BowlingBall;
  sparks: BowlingSpark[];
  rolls: number[];
  totalFrames: number;
  rollElapsedSec: number;
  settledHoldSec: number;
  lastEvent: BowlingRollEvent | null;
  scoreboard: BowlingScoreboardSummary;
}

export interface Bowling2DSettings {
  totalFrames: number;
}

export const DEFAULT_BOWLING2D_SETTINGS: Bowling2DSettings = {
  totalFrames: BOWLING_TOTAL_FRAMES,
};

export interface Bowling2DPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  rolls: number[];
  score: number;
  strikes: number;
  spares: number;
  framesCompleted: number;
  finished: boolean;
  wins: number;
}

export interface Bowling2DState {
  phase: Bowling2DPhase;
  settings: Bowling2DSettings;
  players: Bowling2DPlayer[];
  /** Mirrors player score keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type Bowling2DAction =
  | {
      type: 'REPORT_FRAME';
      playerId: string;
      rolls: number[];
      score: number;
      strikes: number;
      spares: number;
      framesCompleted: number;
    }
  | {
      type: 'FINISH_MATCH';
      playerId: string;
      rolls: number[];
      score: number;
      strikes: number;
      spares: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface Bowling2DActionResult {
  state: Bowling2DState;
  ok: boolean;
  error?: string;
}
