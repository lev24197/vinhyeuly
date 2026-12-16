import type { GameLogEntry } from '../monopoly/types.js';

export const MINI_SOCCER_WIDTH = 1000;
export const MINI_SOCCER_HEIGHT = 560;
export const MINI_SOCCER_CENTER_X = MINI_SOCCER_WIDTH / 2;
export const MINI_SOCCER_CENTER_Y = MINI_SOCCER_HEIGHT / 2;
export const MINI_SOCCER_GOAL_HALF_HEIGHT = 106;
export const MINI_SOCCER_GOAL_DEPTH = 36;
export const MINI_SOCCER_PLAYER_RADIUS = 28;
export const MINI_SOCCER_BALL_RADIUS = 16;
export const MINI_SOCCER_POWERUP_RADIUS = 18;

export type MiniSoccerSide = 'left' | 'right';
export type MiniSoccerPhase = 'playing' | 'goal_pause' | 'game_over';
export type MiniSoccerPace = 'relaxed' | 'normal' | 'fast';
export type MiniSoccerDifficulty = 'easy' | 'normal' | 'hard';

export interface MiniSoccerSettings {
  targetScore: number;
  matchDurationSec: number;
  gamePace?: MiniSoccerPace;
}

export const DEFAULT_MINI_SOCCER_SETTINGS: MiniSoccerSettings = {
  targetScore: 5,
  matchDurationSec: 120,
};

export interface MiniSoccerPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: MiniSoccerSide;
  goals: number;
  dashes: number;
}

export interface MiniSoccerGoalEvent {
  scorerId: string;
  scorerName: string;
  scorerSide: MiniSoccerSide;
  leftGoals: number;
  rightGoals: number;
  timestamp: number;
}

export interface MiniSoccerState {
  phase: MiniSoccerPhase;
  settings: MiniSoccerSettings;
  players: MiniSoccerPlayer[];
  /** Mirrors player goals keyed by playerId for uniform scoreboard/hub consumption. */
  scores: Record<string, number>;
  roundNumber: number;
  kickoffSide: MiniSoccerSide;
  winnerId: string | null;
  lastGoalBy: string | null;
  scoreHistory: MiniSoccerGoalEvent[];
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type MiniSoccerAction =
  | { type: 'SCORE_GOAL'; playerId: string; scorerSide: MiniSoccerSide }
  | { type: 'NEXT_KICKOFF'; playerId: string }
  | { type: 'FINISH_MATCH'; playerId: string; winnerSide: 'left' | 'right' | 'draw' }
  | { type: 'REMATCH'; playerId: string };

export interface MiniSoccerActionResult {
  state: MiniSoccerState;
  ok: boolean;
  error?: string;
}

export interface MiniSoccerBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface MiniSoccerStriker extends MiniSoccerBody {
  side: MiniSoccerSide;
  facingX: number;
  facingY: number;
  dashTimer: number;
  dashCooldown: number;
  speedBoostTimer: number;
}

export interface MiniSoccerPowerup {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: 'heart_speed';
}

export interface MiniSoccerInput {
  targetX?: number | null;
  targetY?: number | null;
  moveX?: number;
  moveY?: number;
  dash?: boolean;
}

export interface MiniSoccerFrame {
  width: number;
  height: number;
  goalHalfHeight: number;
  ball: MiniSoccerBody & { spin: number; angle: number };
  leftPlayer: MiniSoccerStriker;
  rightPlayer: MiniSoccerStriker;
  powerup: MiniSoccerPowerup | null;
  powerupSpawnTimer: number;
  kickoffCountdownSec: number;
  matchTimeLeftSec: number;
}

export interface MiniSoccerStepResult {
  frame: MiniSoccerFrame;
  scoredBy: MiniSoccerSide | null;
  wallHit: boolean;
  postHit: boolean;
  kickHit: MiniSoccerSide | null;
  dashTriggered: MiniSoccerSide | null;
  powerupCollectedBy: MiniSoccerSide | null;
  impactPoint: { x: number; y: number; speed: number } | null;
}
