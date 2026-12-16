import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const MAHJONG_TOTAL_TILES = 36;
export const MAHJONG_TOTAL_PAIRS = 18;
export const MAHJONG_KIND_COUNT = 9;
export const MAHJONG_GRID_ROWS = 4;
export const MAHJONG_GRID_COLS = 6;
export const MAHJONG_PAIR_BASE_POINTS = 25;
export const MAHJONG_COMBO_STEP_POINTS = 5;
export const MAHJONG_MAX_COMBO_BONUS = 25;
export const MAHJONG_CLEAR_BONUS = 120;
export const MAHJONG_DEFAULT_DURATION_SEC = 90;

export type MahjongLayer = 0 | 1;
export type MahjongSolPhase = 'playing' | 'game_over';

export interface MahjongTileDef {
  kindId: number;
  glyph: string;
  cornerTag: string;
  label: string;
  suitGroup: 'wan' | 'tong' | 'suo' | 'dragon' | 'flower';
  accent: 'crimson' | 'sapphire' | 'emerald' | 'jade' | 'magenta';
}

/**
 * 9 iconic Mahjong faces (4 copies each = 36 tiles = 18 pairs).
 * Uses ONLY crisp CJK BMP calligraphy + universal classic Unicode 6.0 🌸 (U+1F338).
 * ZERO characters in 0x1F000..0x1F02F or >= 0x1FA00!
 */
export const MAHJONG_TILE_DEFS: readonly MahjongTileDef[] = [
  { kindId: 0, glyph: '一萬', cornerTag: '1', label: 'Nhất Vạn', suitGroup: 'wan', accent: 'crimson' },
  { kindId: 1, glyph: '五萬', cornerTag: '5', label: 'Ngũ Vạn', suitGroup: 'wan', accent: 'crimson' },
  { kindId: 2, glyph: '九萬', cornerTag: '9', label: 'Cửu Vạn', suitGroup: 'wan', accent: 'crimson' },
  { kindId: 3, glyph: '三筒', cornerTag: '③', label: 'Tam Đồng', suitGroup: 'tong', accent: 'sapphire' },
  { kindId: 4, glyph: '七筒', cornerTag: '⑦', label: 'Thất Đồng', suitGroup: 'tong', accent: 'sapphire' },
  { kindId: 5, glyph: '二索', cornerTag: '2', label: 'Nhị Sách', suitGroup: 'suo', accent: 'emerald' },
  { kindId: 6, glyph: '紅中', cornerTag: '中', label: 'Hồng Trung', suitGroup: 'dragon', accent: 'crimson' },
  { kindId: 7, glyph: '發財', cornerTag: '發', label: 'Phát Tài', suitGroup: 'dragon', accent: 'jade' },
  { kindId: 8, glyph: '🌸', cornerTag: '花', label: 'Hoa Mai', suitGroup: 'flower', accent: 'magenta' },
];

export interface MahjongSlotCoord {
  layer: MahjongLayer;
  row: number; // 0..3
  col: number; // 0..5
}

export interface MahjongTile {
  id: string;
  kindId: number;
  layer: MahjongLayer;
  row: number;
  col: number;
  removed: boolean;
}

export interface MahjongBoard {
  seed: number;
  tiles: MahjongTile[]; // 36 tiles across layer 0 (24) & layer 1 (12)
  remainingTiles: number; // 36 -> 0
  pairsMatched: number; // 0 -> 18
  score: number;
  combo: number;
  maxCombo: number;
  shufflesUsed: number;
  completed: boolean;
}

export interface MahjongFreePair {
  tileIdA: string;
  tileIdB: string;
  kindId: number;
  label: string;
  glyph: string;
  clearsUpperLayer: boolean;
}

export interface MahjongMatchResult {
  ok: boolean;
  board: MahjongBoard;
  error?: string;
  pointsDelta: number;
  combo: number;
  completedNow?: boolean;
  matchedKindId?: number;
}

export interface MahjongShuffleResult {
  ok: boolean;
  board: MahjongBoard;
  error?: string;
  relocatedTiles: number;
}

export interface MahjongSolCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface MahjongSolSettings {
  durationSec: number;
}

export const DEFAULT_MAHJONG_SOL_SETTINGS: MahjongSolSettings = {
  durationSec: MAHJONG_DEFAULT_DURATION_SEC,
};

export interface MahjongSolPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  pairsMatched: number;
  maxCombo: number;
  shufflesUsed: number;
  elapsedMs: number;
  cleared: boolean;
  finished: boolean;
}

export interface MahjongSolState {
  phase: MahjongSolPhase;
  settings: MahjongSolSettings;
  durationSec: number;
  dealSeed: number;
  players: MahjongSolPlayer[];
  scores: Record<string, number>;
  matchWins: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type MahjongSolAction =
  | {
      type: 'REPORT_PROGRESS';
      playerId: string;
      score: number;
      pairsMatched: number;
      maxCombo?: number;
      shufflesUsed?: number;
      elapsedMs?: number;
      cleared?: boolean;
    }
  | {
      type: 'FINISH_MAHJONG';
      playerId: string;
      score: number;
      pairsMatched: number;
      maxCombo?: number;
      shufflesUsed?: number;
      elapsedMs?: number;
      cleared?: boolean;
    }
  | {
      type: 'REMATCH';
      playerId?: string;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface MahjongSolActionResult {
  ok: boolean;
  state: MahjongSolState;
  error?: string;
}
