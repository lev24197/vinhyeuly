import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type XiangqiSide = 'r' | 'b'; // 'r' = Đỏ (Red, bottom rows 5..9, moves first), 'b' = Đen (Black, top rows 0..4)
export type XiangqiPieceType =
  | 'general'
  | 'advisor'
  | 'elephant'
  | 'horse'
  | 'chariot'
  | 'cannon'
  | 'soldier';

export interface XiangqiPiece {
  type: XiangqiPieceType;
  side: XiangqiSide;
}

export interface XiangqiMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  captured?: XiangqiPieceType;
}

export interface XiangqiMoveRecord extends XiangqiMove {
  playerId: string;
  piece: XiangqiPieceType;
  side: XiangqiSide;
}

export interface XiangqiPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface XiangqiPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: XiangqiSide;
  captured: XiangqiPieceType[];
}

export interface XiangqiSettings {
  turnSeconds: number;
  botDepth: number;
}

export const DEFAULT_XIANGQI_SETTINGS: XiangqiSettings = {
  turnSeconds: 0,
  botDepth: 2,
};

export type XiangqiPhase = 'playing' | 'game_over';

export interface XiangqiState {
  phase: XiangqiPhase;
  settings: XiangqiSettings;
  players: XiangqiPlayer[];
  board: Array<XiangqiPiece | null>; // 90 cells (10 rows x 9 cols)
  currentPlayerIndex: number;
  inCheck: boolean;
  halfMoveClock: number;
  lastMove: XiangqiMoveRecord | null;
  moveHistory: XiangqiMoveRecord[];
  scores: Record<string, number>;
  draws: number;
  roundNumber: number;
  winnerId: string | null;
  winReason: string | null;
  lastEvent: string;
  logs: GameLogEntry[];
}

export type XiangqiAction =
  | {
      type: 'move';
      playerId: string;
      fromRow: number;
      fromCol: number;
      toRow: number;
      toCol: number;
    }
  | { type: 'resign'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface XiangqiActionResult {
  state: XiangqiState;
  ok: boolean;
  error?: string;
}
