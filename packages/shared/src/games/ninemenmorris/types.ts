import type { GameLogEntry } from '../monopoly/types.js';

export const MORRIS_NODE_COUNT = 24;
export const MORRIS_PIECES_PER_PLAYER = 9;
export const MORRIS_FLYING_THRESHOLD = 3;
export const MORRIS_NO_CAPTURE_LIMIT = 50;

export type NineMenMorrisSide = 0 | 1; // 0 = Rose (Hồng), 1 = Cyan (Xanh)
export type NineMenMorrisPhase = 'playing' | 'game_over';
export type NineMenMorrisTurnStage = 'placing' | 'moving' | 'capturing';
export type NineMenMorrisWinReason =
  | 'reduced_to_two'
  | 'no_legal_moves'
  | 'turn_limit_tiebreak';

export interface NineMenMorrisNodeCoord {
  readonly node: number;
  readonly gridX: number; // 0..6
  readonly gridY: number; // 0..6
  readonly ring: 'outer' | 'middle' | 'inner';
  readonly label: string; // e.g. A7, D7, G7...
}

export interface NineMenMorrisSettings {
  readonly allowFlying?: boolean;
}

export const DEFAULT_NINE_MEN_MORRIS_SETTINGS: NineMenMorrisSettings = {
  allowFlying: true,
};

export interface NineMenMorrisPlayerInput {
  readonly id: string;
  readonly name: string;
  readonly avatarId: string;
  readonly isBot: boolean;
}

export interface NineMenMorrisPlayer {
  readonly id: string;
  readonly name: string;
  readonly avatarId: string;
  readonly isBot: boolean;
  readonly side: NineMenMorrisSide;
  readonly piecesToPlace: number;
  readonly piecesOnBoard: number;
  readonly capturesScored: number;
  readonly millsFormed: number;
}

export interface NineMenMorrisLastMove {
  readonly playerId: string;
  readonly side: NineMenMorrisSide;
  readonly kind: 'place' | 'move' | 'fly' | 'capture';
  readonly from?: number;
  readonly to: number;
  readonly formedMill: boolean;
}

export interface NineMenMorrisState {
  readonly phase: NineMenMorrisPhase;
  readonly turnStage: NineMenMorrisTurnStage;
  readonly players: readonly NineMenMorrisPlayer[];
  readonly currentPlayerIndex: number;
  /** 24-node board: null = empty, 0 = Rose, 1 = Cyan */
  readonly board: readonly (NineMenMorrisSide | null)[];
  readonly settings: Required<NineMenMorrisSettings>;
  readonly turnCount: number;
  readonly movesWithoutCapture: number;
  /** Newly formed mill lines from the latest placement/move (highlighted in gold) */
  readonly activeMillLines: readonly (readonly [number, number, number])[];
  readonly lastMove: NineMenMorrisLastMove | null;
  readonly lastBanner: string | null;
  readonly statusText: string;
  readonly winnerId: string | null;
  readonly winReason: NineMenMorrisWinReason | null;
  readonly logs: readonly GameLogEntry[];
}

export type NineMenMorrisAction =
  | { readonly type: 'PLACE_PIECE'; readonly playerId: string; readonly node: number }
  | { readonly type: 'MOVE_PIECE'; readonly playerId: string; readonly from: number; readonly to: number }
  | { readonly type: 'CAPTURE_PIECE'; readonly playerId: string; readonly node: number }
  | { readonly type: 'REMATCH'; readonly playerId: string };

export interface NineMenMorrisActionResult {
  readonly state: NineMenMorrisState;
  readonly error?: string;
}

export interface NineMenMorrisMovePair {
  readonly from: number;
  readonly to: number;
  readonly isFly: boolean;
}
