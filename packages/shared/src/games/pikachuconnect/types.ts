import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const PIKACHU_ROWS = 6;
export const PIKACHU_COLS = 10;
export const PIKACHU_TOTAL_TILES = 60;
export const PIKACHU_TOTAL_PAIRS = 30;
export const PIKACHU_KIND_COUNT = 15;
export const PIKACHU_MAX_MANUAL_SHUFFLES = 3;

export type PikachuSide = 0 | 1;
export type PikachuPhase = 'playing' | 'game_over';

export interface PikachuTileDef {
  id: number;
  emoji: string;
  label: string;
}

// 15 universal zero-tofu sweet/fruit/love icons (all codepoints < 0x1FA00)
export const PIKACHU_TILE_DEFS: readonly PikachuTileDef[] = [
  { id: 0, emoji: '🍓', label: 'Dâu Tây' },
  { id: 1, emoji: '🍊', label: 'Cam Ngọt' },
  { id: 2, emoji: '🍋', label: 'Chanh Vàng' },
  { id: 3, emoji: '🍉', label: 'Dưa Hấu' },
  { id: 4, emoji: '🍇', label: 'Nho Tím' },
  { id: 5, emoji: '🍒', label: 'Cherry' },
  { id: 6, emoji: '🍑', label: 'Đào Hồng' },
  { id: 7, emoji: '🍍', label: 'Dứa Vàng' },
  { id: 8, emoji: '🍰', label: 'Bánh Kem' },
  { id: 9, emoji: '🍩', label: 'Donut' },
  { id: 10, emoji: '🍪', label: 'Bánh Quy' },
  { id: 11, emoji: '🍦', label: 'Kem Ốc Quế' },
  { id: 12, emoji: '🧁', label: 'Cupcake' },
  { id: 13, emoji: '🍫', label: 'Sô Cô La' },
  { id: 14, emoji: '🎀', label: 'Nơ Hồng' },
];

export interface PikachuGridPoint {
  r: number; // Padded grid row: 0..rows+1 (board row r -> pr = r + 1)
  c: number; // Padded grid col: 0..cols+1 (board col c -> pc = c + 1)
}

export interface PikachuCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface PikachuConnectSettings {
  rows: number;
  cols: number;
}

export const DEFAULT_PIKACHU_CONNECT_SETTINGS: PikachuConnectSettings = {
  rows: PIKACHU_ROWS,
  cols: PIKACHU_COLS,
};

export interface PikachuConnectPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: PikachuSide;
  score: number;
  pairsMatched: number;
  streak: number;
  shufflesLeft: number;
}

export interface PikachuMatchRecord {
  playerId: string;
  kindId: number;
  indexA: number;
  indexB: number;
  path: PikachuGridPoint[];
  turns: number;
  points: number;
  timestamp: number;
}

export interface PikachuConnectState {
  phase: PikachuPhase;
  settings: PikachuConnectSettings;
  rows: number;
  cols: number;
  board: Array<number | null>; // length rows * cols (60)
  remainingPairs: number;
  currentPlayerIndex: PikachuSide;
  players: PikachuConnectPlayer[];
  scores: Record<string, number>;
  matchWins: Record<string, number>;
  roundNumber: number;
  turnCount: number;
  shuffleCount: number;
  autoShuffledLastMove: boolean;
  lastMatch: PikachuMatchRecord | null;
  lastEventSeq: number;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type PikachuConnectAction =
  | {
      type: 'CONNECT_PAIR';
      playerId: string;
      indexA: number;
      indexB: number;
    }
  | {
      type: 'SHUFFLE_BOARD';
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

export interface PikachuConnectActionResult {
  ok: boolean;
  state: PikachuConnectState;
  error?: string;
}
