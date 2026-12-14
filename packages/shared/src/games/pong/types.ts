import type { GameLogEntry } from '../monopoly/types.js';

export type PongTargetScore = 5 | 7 | 10;
export type PongBotLevel = 'chill' | 'normal' | 'pro';
export type PongSide = 'left' | 'right';
export type PongPhase = 'ready' | 'playing' | 'game_over';

export interface PongSettings {
  targetScore: PongTargetScore;
  botLevel: PongBotLevel;
}

export const DEFAULT_PONG_SETTINGS: PongSettings = {
  targetScore: 7,
  botLevel: 'normal',
};

export interface PongPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: PongSide;
}

export interface PongBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spin: number;
}

export interface PongPaddle {
  x: number;
  y: number;
  vy: number;
  width: number;
  height: number;
}

export interface PongFrameState {
  width: number;
  height: number;
  ball: PongBall;
  leftPaddle: PongPaddle;
  rightPaddle: PongPaddle;
  rallyCount: number;
  maxRally: number;
  countdownSec: number;
}

export interface PongStepResult {
  frame: PongFrameState;
  scoredBy: PongSide | null;
  wallHit: boolean;
  paddleHit: PongSide | null;
  impactPoint: { x: number; y: number; speed: number } | null;
}

export interface PongState {
  phase: PongPhase;
  settings: PongSettings;
  players: PongPlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  roundNumber: number;
  paddleY: Record<PongSide, number>;
  bestRally: number;
  lastRally: number;
  lastScorerId: string | null;
  serveToSide: PongSide;
  winnerId: string | null;
  lastEvent: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
}

export type PongAction =
  | { type: 'start_match'; playerId: string }
  | { type: 'score_goal'; playerId: string; scorerId: string; rallyCount?: number }
  | { type: 'sync_paddle'; playerId: string; y: number }
  | { type: 'set_bot_level'; playerId: string; botLevel: PongBotLevel }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface PongActionResult {
  state: PongState;
  ok: boolean;
  error?: string;
}
