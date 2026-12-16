import type { GameLogEntry } from '../monopoly/types.js';

export type SnakeDirection = 'up' | 'down' | 'left' | 'right';
export type SnakeSide = 'rose' | 'cyan';
export type SnakeFoodKind = 'strawberry' | 'star';
export type SnakeBotDifficulty = 'easy' | 'normal' | 'hard';
export type SnakeBattlePhase = 'playing' | 'round_over' | 'game_over';

export interface SnakePoint {
  x: number;
  y: number;
}

export interface SnakeFoodItem {
  id: number;
  x: number;
  y: number;
  kind: SnakeFoodKind;
  /** Remaining ticks before a golden star despawns (-1 for permanent strawberries). */
  ttlTicks: number;
}

export interface SnakeEntity {
  side: SnakeSide;
  segments: SnakePoint[];
  prevSegments: SnakePoint[];
  dir: SnakeDirection;
  pendingGrowth: number;
  score: number;
  shieldMs: number;
  alive: boolean;
  eliminatedReason: string | null;
}

export interface SnakeArenaEvent {
  kind: 'eat_strawberry' | 'eat_star' | 'shield_save' | 'ko';
  side: SnakeSide;
  x: number;
  y: number;
  points?: number;
}

export interface SnakeArenaFrame {
  cols: number;
  rows: number;
  tick: number;
  elapsedMs: number;
  snakes: Record<SnakeSide, SnakeEntity>;
  foods: SnakeFoodItem[];
  nextFoodId: number;
  starCooldownTicks: number;
  roundOver: boolean;
  winnerSide: SnakeSide | 'draw' | null;
  winReason: string | null;
  events: SnakeArenaEvent[];
}

export interface SnakeBattleSettings {
  targetWins: number;
  gridCols: number;
  gridRows: number;
}

export const DEFAULT_SNAKE_BATTLE_SETTINGS: SnakeBattleSettings = {
  targetWins: 2,
  gridCols: 28,
  gridRows: 18,
};

export interface SnakeBattlePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  side: SnakeSide;
  isBot: boolean;
  score: number;
  wins: number;
  length: number;
  alive: boolean;
}

export interface SnakeBattleState {
  phase: SnakeBattlePhase;
  settings: SnakeBattleSettings;
  players: SnakeBattlePlayer[];
  /** Mirrors round wins keyed by playerId for uniform Hub & Scoreboard tracking. */
  scores: Record<string, number>;
  roundNumber: number;
  roundWinnerId: string | null;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type SnakeBattleAction =
  | {
      type: 'REPORT_ROUND_WIN';
      playerId: string;
      winnerId: string | null;
      roseScore?: number;
      cyanScore?: number;
      roseLength?: number;
      cyanLength?: number;
      reason?: string;
    }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface SnakeBattleActionResult {
  state: SnakeBattleState;
  ok: boolean;
  error?: string;
}
