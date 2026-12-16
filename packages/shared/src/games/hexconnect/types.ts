import type { GameLogEntry } from '../monopoly/types.js';

export const HEX_BOARD_SIZE = 7;

export type HexSide = 0 | 1; // 0 = Red (Top <-> Bottom), 1 = Blue (Left <-> Right)
export type HexCellOwner = HexSide | null;
export type HexConnectPhase = 'playing' | 'game_over';

export interface HexConnectSettings {
  boardSize: number;
}

export const DEFAULT_HEX_CONNECT_SETTINGS: HexConnectSettings = {
  boardSize: HEX_BOARD_SIZE,
};

export interface HexConnectPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: HexSide;
  stonesPlaced: number;
  wins: number;
}

export interface HexConnectState {
  phase: HexConnectPhase;
  settings: HexConnectSettings;
  size: number;
  board: HexCellOwner[];
  currentPlayerIndex: number;
  players: HexConnectPlayer[];
  lastMoveIndex: number | null;
  winningPath: number[];
  moveCount: number;
  /** Mirrors wins/progress keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type HexConnectAction =
  | { type: 'PLACE_HEX'; playerId: string; index: number }
  | { type: 'REMATCH'; playerId: string };

export interface HexConnectActionResult {
  state: HexConnectState;
  ok: boolean;
  error?: string;
}
