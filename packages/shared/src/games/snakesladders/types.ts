import type { GameLogEntry } from '../monopoly/types.js';

export interface SnakesLaddersJump {
  from: number;
  to: number;
  kind: 'ladder' | 'snake';
  emoji: string;
  message: string;
}

export interface SnakesLaddersSettings {
  /**
   * When true, rolling past 100 bounces backward (`200 - (pos + dice)`).
   * When false, exact 100 is required (overshooting keeps pawn at current tile).
   */
  bounceOnOvershoot: boolean;
}

export const DEFAULT_SNAKES_LADDERS_SETTINGS: SnakesLaddersSettings = {
  bounceOnOvershoot: true,
};

export type SnakesLaddersPhase = 'playing' | 'game_over';

export interface SnakesLaddersPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  /** 0 = off-board start, 1..100 = tile number on the 10x10 board. */
  position: number;
  laddersClimbed: number;
  snakesBitten: number;
}

export interface SnakesLaddersLastMove {
  playerId: string;
  dice: number;
  fromPos: number;
  landedPos: number;
  finalPos: number;
  jumpKind: 'ladder' | 'snake' | null;
  jumpMessage: string | null;
}

export interface SnakesLaddersState {
  phase: SnakesLaddersPhase;
  settings: SnakesLaddersSettings;
  players: SnakesLaddersPlayer[];
  currentPlayerIndex: number;
  roundNumber: number;
  turnCount: number;
  lastDice: number | null;
  consecutiveSixes: number;
  mustRollAgain: boolean;
  lastMove: SnakesLaddersLastMove | null;
  scores: Record<string, number>;
  winnerId: string | null;
  lastEvent: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
}

export type SnakesLaddersAction =
  | { type: 'roll_dice'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface SnakesLaddersActionResult {
  state: SnakesLaddersState;
  ok: boolean;
  error?: string;
}
