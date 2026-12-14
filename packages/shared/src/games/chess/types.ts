import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type ChessPromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface ChessPiece {
  type: ChessPieceType;
  color: ChessColor;
}

export interface ChessCoord {
  row: number;
  col: number;
}

export interface ChessCastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessLegalMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  promotion?: ChessPromotionPiece;
  isCastle?: 'K' | 'Q';
  isEnPassant?: boolean;
  captured?: ChessPieceType;
}

export interface ChessMoveRecord extends ChessLegalMove {
  playerId: string;
  piece: ChessPieceType;
  color: ChessColor;
  notation: string;
}

export interface ChessPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface ChessPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: ChessColor;
  captured: ChessPieceType[];
}

export interface ChessSettings {
  turnSeconds: number;
  botDepth: number;
}

export const DEFAULT_CHESS_SETTINGS: ChessSettings = {
  turnSeconds: 0,
  botDepth: 2,
};

export type ChessPhase = 'playing' | 'game_over';
export type ChessDrawReason = 'stalemate' | 'fifty_move' | 'insufficient_material';

export interface ChessState {
  phase: ChessPhase;
  settings: ChessSettings;
  players: ChessPlayer[];
  board: Array<ChessPiece | null>; // 64 squares (row 0 = rank 8 .. row 7 = rank 1)
  currentPlayerIndex: number; // 0 = white, 1 = black
  startingSide: ChessColor;
  castling: ChessCastlingRights;
  enPassantTarget: ChessCoord | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  inCheck: boolean;
  lastMove: ChessMoveRecord | null;
  moveHistory: ChessMoveRecord[];
  drawReason: ChessDrawReason | null;
  scores: Record<string, number>;
  draws: number;
  roundNumber: number;
  winnerId: string | null;
  winReason: string | null;
  lastEvent: string;
  logs: GameLogEntry[];
}

export type ChessAction =
  | {
      type: 'move';
      playerId: string;
      fromRow: number;
      fromCol: number;
      toRow: number;
      toCol: number;
      promotion?: ChessPromotionPiece;
    }
  | { type: 'resign'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface ChessActionResult {
  state: ChessState;
  ok: boolean;
  error?: string;
}
