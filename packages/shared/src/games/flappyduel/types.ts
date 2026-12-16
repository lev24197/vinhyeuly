import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const FLAPPY_WORLD_WIDTH = 616;
export const FLAPPY_WORLD_HEIGHT = 380;
export const FLAPPY_GROUND_HEIGHT = 48;
export const FLAPPY_GROUND_Y = FLAPPY_WORLD_HEIGHT - FLAPPY_GROUND_HEIGHT; // 332
export const FLAPPY_BIRD_X = 148;
export const FLAPPY_BIRD_RADIUS = 14;
export const FLAPPY_PIPE_WIDTH = 52;
export const FLAPPY_PIPE_GAP = 114;
export const FLAPPY_PIPE_SPACING = 212;
export const FLAPPY_BASE_SCROLL_SPEED = 150;
export const FLAPPY_MAX_SCROLL_SPEED = 196;
export const FLAPPY_GRAVITY = 940;
export const FLAPPY_FLAP_VELOCITY = -318;
export const FLAPPY_HEART_COIN_BONUS = 2;

export type FlappyBotDifficulty = 'easy' | 'medium' | 'hard';
export type FlappyDuelPhase = 'playing' | 'round_over' | 'game_over';

export interface FlappyCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface FlappyDuelSettings {
  targetWins: number;
  targetPipes: number;
}

export const DEFAULT_FLAPPY_DUEL_SETTINGS: FlappyDuelSettings = {
  targetWins: 2,
  targetPipes: 20,
};

export interface FlappyBirdBody {
  id: string;
  y: number;
  vy: number;
  alive: boolean;
  pipesCleared: number;
  coins: number;
  score: number;
  wingPhase: number;
  crashReason: 'pipe' | 'ground' | null;
}

export interface FlappyPipe {
  id: number;
  x: number;
  gapY: number;
  gapHeight: number;
  hasCoin: boolean;
  coinOffsetY: number;
  passedBy: Record<string, boolean>;
  coinCollectedBy: Record<string, boolean>;
}

export interface FlappyArenaFrame {
  seed: number;
  width: number;
  height: number;
  groundY: number;
  scrollSpeed: number;
  distance: number;
  elapsed: number;
  started: boolean;
  birds: [FlappyBirdBody, FlappyBirdBody];
  pipes: FlappyPipe[];
  nextPipeId: number;
  targetPipes: number;
}

export interface FlappyStepEvent {
  type: 'pipe_pass' | 'coin' | 'crash' | 'finish';
  birdIndex: 0 | 1;
  birdId: string;
  x: number;
  y: number;
  points?: number;
}

export interface FlappyStepResult {
  frame: FlappyArenaFrame;
  events: FlappyStepEvent[];
}

export interface FlappyDuelPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  bestScore: number;
  wins: number;
  coins: number;
  pipesCleared: number;
  alive: boolean;
}

export interface FlappyDuelEvent {
  type: 'flight' | 'crash' | 'round_win' | 'rematch';
  actorId: string;
  pipesCleared?: number;
  coins?: number;
  score?: number;
  timestamp: number;
}

export interface FlappyDuelState {
  phase: FlappyDuelPhase;
  settings: FlappyDuelSettings;
  seed: number;
  players: FlappyDuelPlayer[];
  scores: Record<string, number>;
  roundNumber: number;
  roundWinnerId: string | null;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: FlappyDuelEvent | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type FlappyDuelAction =
  | {
      type: 'REPORT_FLIGHT';
      playerId: string;
      pipesCleared: number;
      coins?: number;
      score?: number;
    }
  | {
      type: 'PLAYER_CRASH';
      playerId: string;
      pipesCleared?: number;
      coins?: number;
      score?: number;
    }
  | {
      type: 'NEXT_ROUND';
      playerId: string;
    }
  | {
      type: 'REMATCH';
      playerId: string;
    }
  | {
      type: 'next_round';
      playerId?: string;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface FlappyDuelActionResult {
  ok: boolean;
  state: FlappyDuelState;
  error?: string;
}
