import type { GameLogEntry } from '../monopoly/types.js';

export const JUNGLE_ROWS = 9;
export const JUNGLE_COLS = 7;
export const JUNGLE_MAX_TURNS = 160;

export type JungleSide = 'red' | 'blue';
export type JungleRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type JunglePhase = 'playing' | 'game_over';

export type JungleTerrain =
  | 'land'
  | 'river'
  | 'trap_red'
  | 'trap_blue'
  | 'den_red'
  | 'den_blue';

export interface JungleAnimalMeta {
  rank: JungleRank;
  id: 'rat' | 'cat' | 'dog' | 'wolf' | 'leopard' | 'tiger' | 'lion' | 'elephant';
  name: string;
  emoji: string;
  canSwim: boolean;
  canJumpRiver: boolean;
  shortAbility: string;
}

export const JUNGLE_ANIMALS: Record<JungleRank, JungleAnimalMeta> = {
  1: {
    rank: 1,
    id: 'rat',
    name: 'Chuột',
    emoji: '🐭',
    canSwim: true,
    canJumpRiver: false,
    shortAbility: 'Bơi sông · Ăn được Voi (trên cạn)',
  },
  2: {
    rank: 2,
    id: 'cat',
    name: 'Mèo',
    emoji: '🐱',
    canSwim: false,
    canJumpRiver: false,
    shortAbility: 'Nhanh nhẹn · Chặn Chuột',
  },
  3: {
    rank: 3,
    id: 'dog',
    name: 'Chó',
    emoji: '🐶',
    canSwim: false,
    canJumpRiver: false,
    shortAbility: 'Hộ vệ bẫy & đường biên',
  },
  4: {
    rank: 4,
    id: 'wolf',
    name: 'Sói',
    emoji: '🐺',
    canSwim: false,
    canJumpRiver: false,
    shortAbility: 'Tiên phong giữ cầu giữa',
  },
  5: {
    rank: 5,
    id: 'leopard',
    name: 'Báo',
    emoji: '🐆',
    canSwim: false,
    canJumpRiver: false,
    shortAbility: 'Thợ săn tầm trung mạnh',
  },
  6: {
    rank: 6,
    id: 'tiger',
    name: 'Hổ',
    emoji: '🐯',
    canSwim: false,
    canJumpRiver: true,
    shortAbility: 'Nhảy vọt qua sông (nếu không có Chuột chặn)',
  },
  7: {
    rank: 7,
    id: 'lion',
    name: 'Sư Tử',
    emoji: '🦁',
    canSwim: false,
    canJumpRiver: true,
    shortAbility: 'Chúa sơn lâm · Nhảy qua sông',
  },
  8: {
    rank: 8,
    id: 'elephant',
    name: 'Voi',
    emoji: '🐘',
    canSwim: false,
    canJumpRiver: false,
    shortAbility: 'Mạnh nhất (8) · Không thể ăn Chuột',
  },
};

export const JUNGLE_RANK_ORDER_DESC: readonly JungleRank[] = [8, 7, 6, 5, 4, 3, 2, 1] as const;

export interface JunglePiece {
  id: string;
  side: JungleSide;
  rank: JungleRank;
}

export interface JungleCoord {
  row: number;
  col: number;
}

export interface JungleMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  isCapture: boolean;
  isRiverJump: boolean;
  capturedPiece: JunglePiece | null;
}

export interface JungleLastMove extends JungleMove {
  piece: JunglePiece;
  playerId: string;
}

export interface JungleSettings {
  maxTurns?: number;
}

export const DEFAULT_JUNGLE_SETTINGS: JungleSettings = {};

export interface JunglePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: JungleSide;
  captures: number;
  piecesLeft: number;
  wins: number;
}

export type JungleWinReason = 'den' | 'eliminate' | 'no_moves' | 'material_limit';

export interface JungleState {
  phase: JunglePhase;
  settings: JungleSettings;
  board: (JunglePiece | null)[][];
  players: JunglePlayer[];
  currentPlayerIndex: number;
  turnCount: number;
  lastMove: JungleLastMove | null;
  capturedByRed: JunglePiece[];
  capturedByBlue: JunglePiece[];
  /** Mirrors total capture/victory score keyed by playerId for uniform hub consumption. */
  scores: Record<string, number>;
  lastBanner: string | null;
  winnerId: string | null;
  winReason: JungleWinReason | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type JungleAction =
  | {
      type: 'MOVE_PIECE';
      playerId: string;
      fromRow: number;
      fromCol: number;
      toRow: number;
      toCol: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface JungleActionResult {
  state: JungleState;
  ok: boolean;
  error?: string;
}
