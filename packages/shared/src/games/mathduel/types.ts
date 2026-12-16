import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type MathDuelDifficulty = 'easy' | 'normal' | 'hard';
export type MathDuelPhase = 'playing' | 'game_over';

export const MATH_DUEL_QUESTION_COUNT = 40;
export const MATH_DUEL_BASE_POINTS = 10;
export const MATH_DUEL_MAX_COMBO = 5;
export const MATH_DUEL_SPEED_FINISH_BONUS = 50;

export interface MathCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface MathDuelSettings {
  durationSec: number;
  difficulty: MathDuelDifficulty;
}

export const DEFAULT_MATH_DUEL_SETTINGS: MathDuelSettings = {
  durationSec: 45,
  difficulty: 'normal',
};

export interface MathQuestion {
  id: number;
  expression: string;
  answer: number;
  choices: [number, number, number, number];
}

export interface MathDuelPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  maxStreak: number;
  currentIndex: number;
  finished: boolean;
}

export interface MathDuelEvent {
  type: 'answer' | 'finish' | 'difficulty' | 'rematch';
  actorId: string;
  correct?: boolean;
  points?: number;
  streak?: number;
  timestamp: number;
}

export interface MathDuelState {
  phase: MathDuelPhase;
  settings: MathDuelSettings;
  durationSec: number;
  difficulty: MathDuelDifficulty;
  questions: MathQuestion[];
  players: MathDuelPlayer[];
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  isDraw: boolean;
  winReason: string | null;
  statusText: string;
  lastEvent: MathDuelEvent | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type MathDuelAction =
  | {
      type: 'SUBMIT_ANSWER';
      playerId: string;
      choice: number;
      questionIndex?: number;
    }
  | {
      type: 'FINISH_SPRINT';
      playerId: string;
      remainingSec?: number;
    }
  | {
      type: 'CHANGE_DIFFICULTY';
      playerId: string;
      difficulty: MathDuelDifficulty;
    }
  | {
      type: 'REMATCH';
      playerId: string;
      difficulty?: MathDuelDifficulty;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface MathDuelActionResult {
  ok: boolean;
  state: MathDuelState;
  error?: string;
}
