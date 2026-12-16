import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const DOMINO_MAX_PIP = 6;
export const DOMINO_TOTAL_TILES = 28;
export const DOMINO_HAND_SIZE = 7;

export type DominoSide = 0 | 1;
export type DominoChainEnd = 'left' | 'right';
export type DominoPhase = 'playing' | 'game_over';

export interface DominoTile {
  id: string; // canonical "a-b" with a <= b
  a: number;
  b: number;
}

export interface PlacedDominoTile {
  id: string;
  left: number;
  right: number;
  isDouble: boolean;
  playedBy: string;
}

export interface DominoCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface DominoSettings {
  maxPip: number;
  handSize: number;
}

export const DEFAULT_DOMINO_SETTINGS: DominoSettings = {
  maxPip: DOMINO_MAX_PIP,
  handSize: DOMINO_HAND_SIZE,
};

export interface DominoPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: DominoSide;
  hand: DominoTile[];
  score: number;
  tilesPlayed: number;
  drawsCount: number;
}

export interface DominoLegalMove {
  tile: DominoTile;
  side: DominoChainEnd;
  nextLeftEnd: number;
  nextRightEnd: number;
}

export interface DominoState {
  phase: DominoPhase;
  settings: DominoSettings;
  chain: PlacedDominoTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  boneyard: DominoTile[];
  currentPlayerIndex: DominoSide;
  players: DominoPlayer[];
  scores: Record<string, number>;
  matchWins: Record<string, number>;
  roundNumber: number;
  turnCount: number;
  consecutivePasses: number;
  lastPlayedTileId: string | null;
  lastActionKind: 'play' | 'draw' | 'pass' | null;
  lastActorId: string | null;
  lastEventSeq: number;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type DominoAction =
  | {
      type: 'PLAY_TILE';
      playerId: string;
      tileId: string;
      side: DominoChainEnd;
    }
  | {
      type: 'DRAW_TILE';
      playerId: string;
    }
  | {
      type: 'PASS_TURN';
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

export interface DominoActionResult {
  ok: boolean;
  state: DominoState;
  error?: string;
}
