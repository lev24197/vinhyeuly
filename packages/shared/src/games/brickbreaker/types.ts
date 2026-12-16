import type { GameLogEntry } from '../monopoly/types.js';

export const BRICK_ARENA_W = 640;
export const BRICK_ARENA_H = 480;
export const BRICK_ROWS = 6;
export const BRICK_COLS = 8;
export const BRICK_INITIAL_LIVES = 3;
export const BRICK_WAVE_CLEAR_BONUS = 200;
export const BRICK_HEART_BONUS_POINTS = 50;

export type BrickPowerupKind = 'multiball' | 'wide' | 'heart_bonus';
export type BrickBotDifficulty = 'easy' | 'normal' | 'hard';
export type BrickBreakerPhase = 'playing' | 'round_over' | 'game_over';

export interface BrickCell {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
  light: string;
  dark: string;
  points: number;
  heartBrick: boolean;
}

export interface BrickBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  stuckToPaddle: boolean;
}

export interface BrickPowerup {
  id: number;
  kind: BrickPowerupKind;
  x: number;
  y: number;
  vy: number;
}

export interface BrickArenaEvent {
  kind:
    | 'brick_hit'
    | 'brick_break'
    | 'paddle_bounce'
    | 'powerup_catch'
    | 'life_lost'
    | 'wave_clear';
  x: number;
  y: number;
  color?: string;
  points?: number;
  powerup?: BrickPowerupKind;
}

export interface BrickArenaFrame {
  width: number;
  height: number;
  wave: number;
  paddleX: number;
  paddleY: number;
  paddleWidth: number;
  paddleHeight: number;
  wideTimerSec: number;
  balls: BrickBall[];
  bricks: BrickCell[];
  powerups: BrickPowerup[];
  nextEntityId: number;
  score: number;
  bricksBroken: number;
  combo: number;
  lives: number;
  alive: boolean;
  events: BrickArenaEvent[];
}

export interface BrickArenaStepInput {
  targetPaddleX?: number;
  moveDir?: -1 | 0 | 1;
  launch?: boolean;
}

export interface BrickBreakerSettings {
  targetWins: number;
  targetScore: number;
}

export const DEFAULT_BRICK_BREAKER_SETTINGS: BrickBreakerSettings = {
  targetWins: 2,
  targetScore: 1200,
};

export interface BrickBreakerPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  bricksBroken: number;
  wins: number;
  lives: number;
  alive: boolean;
}

export interface BrickBreakerState {
  phase: BrickBreakerPhase;
  settings: BrickBreakerSettings;
  players: BrickBreakerPlayer[];
  /** Mirrors round wins keyed by playerId for uniform Hub & Scoreboard compatibility. */
  scores: Record<string, number>;
  roundNumber: number;
  roundWinnerId: string | null;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type BrickBreakerAction =
  | {
      type: 'REPORT_PROGRESS';
      playerId: string;
      score: number;
      bricksBroken?: number;
      lives?: number;
    }
  | {
      type: 'PLAYER_LOST_LIVES';
      playerId: string;
      score?: number;
      bricksBroken?: number;
    }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface BrickBreakerActionResult {
  state: BrickBreakerState;
  ok: boolean;
  error?: string;
}
