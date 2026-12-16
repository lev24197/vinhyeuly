import type { GameLogEntry } from '../monopoly/types.js';

export const PINBALL_ARENA_W = 380;
export const PINBALL_ARENA_H = 560;
export const PINBALL_BALL_RADIUS = 10;
export const PINBALL_GRAVITY = 640;
export const PINBALL_MAX_SPEED = 1080;
export const PINBALL_BALLS_PER_GAME = 3;
export const PINBALL_LEFT_WALL = 18;
export const PINBALL_RIGHT_WALL = 362;
export const PINBALL_LANE_DIVIDER_X = 330;
export const PINBALL_LANE_DIVIDER_TOP_Y = 146;
export const PINBALL_ARCH_CX = 190;
export const PINBALL_ARCH_CY = 186;
export const PINBALL_ARCH_RADIUS = 172;
export const PINBALL_PLUNGER_X = 346;
export const PINBALL_PLUNGER_Y = 505;

export type PinballPhase = 'playing' | 'game_over';
export type PinballBotDifficulty = 'easy' | 'normal' | 'hard';

export interface PinballPoint {
  x: number;
  y: number;
}

export interface PinballBumper {
  id: number;
  x: number;
  y: number;
  radius: number;
  points: number;
  color: string;
  litSec: number;
}

export interface PinballDropTarget {
  id: number;
  x: number;
  y: number;
  radius: number;
  points: number;
  hit: boolean;
  flashSec: number;
}

export interface PinballSlingshot {
  id: number;
  side: 'left' | 'right';
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  points: number;
  litSec: number;
}

export interface PinballFlipper {
  side: 'left' | 'right';
  pivotX: number;
  pivotY: number;
  length: number;
  radius: number;
  restAngle: number;
  activeAngle: number;
  angle: number;
  omega: number;
}

export interface PinballEvent {
  kind: 'launch' | 'bumper' | 'slingshot' | 'target' | 'multiplier_up' | 'flipper_hit' | 'ball_drain';
  x: number;
  y: number;
  color: string;
  points?: number;
  multiplier?: number;
}

export interface PinballStepInput {
  leftFlipper?: boolean;
  rightFlipper?: boolean;
  launch?: boolean;
}

export interface PinballFrame {
  width: number;
  height: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  inPlay: boolean;
  gateClosed: boolean;
  stallSec: number;
  trail: PinballPoint[];
  bumpers: PinballBumper[];
  targets: PinballDropTarget[];
  slingshots: PinballSlingshot[];
  leftFlipper: PinballFlipper;
  rightFlipper: PinballFlipper;
  score: number;
  multiplier: number;
  bumperHits: number;
  ballsLeft: number;
  totalBalls: number;
  finished: boolean;
  events: PinballEvent[];
}

export interface PinballSettings {
  totalBalls: number;
}

export const DEFAULT_PINBALL_SETTINGS: PinballSettings = {
  totalBalls: PINBALL_BALLS_PER_GAME,
};

export interface PinballPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  ballsLeft: number;
  maxMultiplier: number;
  bumperHits: number;
  finished: boolean;
}

export interface PinballState {
  phase: PinballPhase;
  settings: PinballSettings;
  totalBalls: number;
  players: PinballPlayer[];
  /** Mirrors player scores keyed by playerId for uniform Hub & Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type PinballAction =
  | {
      type: 'REPORT_SCORE';
      playerId: string;
      score: number;
      ballsLeft?: number;
      maxMultiplier?: number;
      bumperHits?: number;
    }
  | {
      type: 'FINISH_GAME';
      playerId: string;
      score?: number;
      maxMultiplier?: number;
      bumperHits?: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface PinballActionResult {
  state: PinballState;
  ok: boolean;
  error?: string;
}
