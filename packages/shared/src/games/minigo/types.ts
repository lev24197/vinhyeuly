import type { GameLogEntry } from '../monopoly/types.js';

export type { GameLogEntry };

export const MINIGO_BOARD_SIZE = 9;
export const MINIGO_TOTAL_CELLS = 81;
export const MINIGO_KOMI = 5.5;
export const MINIGO_MAX_MOVES = 160;
export const MINIGO_HOSHI_INDICES: readonly number[] = [20, 24, 40, 56, 60];

export type MiniGoSide = 0 | 1; // 0 = Black (moves first), 1 = White (gets 5.5 Komi)
export type MiniGoStone = MiniGoSide | null;
export type MiniGoPhase = 'playing' | 'game_over';
export type MiniGoMoveType = 'place' | 'pass' | 'resign' | null;

export interface MiniGoCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface MiniGoSettings {
  boardSize: number;
  komi: number;
}

export const DEFAULT_MINIGO_SETTINGS: MiniGoSettings = {
  boardSize: MINIGO_BOARD_SIZE,
  komi: MINIGO_KOMI,
};

export interface MiniGoPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: MiniGoSide;
  captures: number;
  score: number;
}

export interface MiniGoGroup {
  color: MiniGoSide;
  stones: number[];
  liberties: number[];
}

export interface MiniGoScoringSummary {
  blackStones: number;
  whiteStones: number;
  blackTerritory: number;
  whiteTerritory: number;
  komi: number;
  blackTotal: number;
  whiteTotal: number;
  winnerSide: MiniGoSide;
  territoryOwner: MiniGoStone[];
}

export interface MiniGoState {
  phase: MiniGoPhase;
  settings: MiniGoSettings;
  size: number;
  komi: number;
  board: MiniGoStone[];
  previousBoardHash: string | null;
  currentPlayerIndex: MiniGoSide;
  players: MiniGoPlayer[];
  scores: Record<string, number>;
  matchWins: Record<string, number>;
  roundNumber: number;
  moveCount: number;
  consecutivePasses: number;
  lastMoveIndex: number | null;
  lastMoveType: MiniGoMoveType;
  lastCapturedIndices: number[];
  lastActorId: string | null;
  lastEventSeq: number;
  finalScoring: MiniGoScoringSummary | null;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type MiniGoAction =
  | {
      type: 'PLACE_STONE';
      playerId: string;
      index: number;
    }
  | {
      type: 'PASS';
      playerId: string;
    }
  | {
      type: 'RESIGN';
      playerId: string;
    }
  | {
      type: 'REMATCH';
      playerId?: string;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface MiniGoActionResult {
  ok: boolean;
  state: MiniGoState;
  error?: string;
}
