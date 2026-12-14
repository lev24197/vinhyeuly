import type { GameLogEntry } from '../monopoly/types.js';

export type AirHockeyTargetScore = 5 | 7 | 10;
export type AirHockeyBotLevel = 'chill' | 'normal' | 'pro';
export type AirHockeySide = 'left' | 'right';
export type AirHockeyPhase = 'ready' | 'playing' | 'game_over';

export interface AirHockeySettings {
  targetScore: AirHockeyTargetScore;
  botLevel: AirHockeyBotLevel;
}

export const DEFAULT_AIR_HOCKEY_SETTINGS: AirHockeySettings = {
  targetScore: 7,
  botLevel: 'normal',
};

export interface AirHockeyPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: AirHockeySide;
}

export interface AirHockeyPuck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface AirHockeyPaddle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface AirHockeyTargetPoint {
  x: number;
  y: number;
}

export interface AirHockeyRinkState {
  width: number;
  height: number;
  goalHalfHeight: number;
  puck: AirHockeyPuck;
  leftPaddle: AirHockeyPaddle;
  rightPaddle: AirHockeyPaddle;
  countdownSec: number;
}

export interface AirHockeyImpact {
  x: number;
  y: number;
  speed: number;
}

export interface AirHockeyStepResult {
  rink: AirHockeyRinkState;
  scoredBy: AirHockeySide | null;
  wallHit: boolean;
  paddleHit: AirHockeySide | null;
  impactPoint: AirHockeyImpact | null;
}

export interface AirHockeyState {
  phase: AirHockeyPhase;
  settings: AirHockeySettings;
  players: AirHockeyPlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  round: number;
  lastScorerId: string | null;
  lastScoredSide: AirHockeySide | null;
  serveToSide: AirHockeySide | null;
  lastBanner: string | null;
  winnerId: string | null;
  winReason: string | null;
  logs: GameLogEntry[];
}

export type AirHockeyAction =
  | { type: 'START_MATCH'; playerId: string }
  | { type: 'SCORE_GOAL'; playerId: string; scorerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface AirHockeyActionResult {
  state: AirHockeyState;
  ok: boolean;
  error?: string;
}
