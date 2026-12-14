import type { GameLogEntry } from '../monopoly/types.js';

export type MemoryDifficulty = 'normal' | 'hard';

export interface MemorySettings {
  difficulty: MemoryDifficulty; // 'normal' = 24 cards (6x4, 12 pairs), 'hard' = 30 cards (6x5, 15 pairs)
}

export const DEFAULT_MEMORY_SETTINGS: MemorySettings = {
  difficulty: 'normal',
};

export interface MemorySymbolDef {
  pairId: number;
  emoji: string;
  label: string;
  bgColor: string;
}

export const MEMORY_CARD_SYMBOLS: readonly MemorySymbolDef[] = [
  { pairId: 0, emoji: '🌸', label: 'Hoa Đào', bgColor: '#FFF1F2' },
  { pairId: 1, emoji: '🏮', label: 'Hội An', bgColor: '#FEF3C7' },
  { pairId: 2, emoji: '🥥', label: 'Dừa Xiêm', bgColor: '#ECFCCB' },
  { pairId: 3, emoji: '🏖️', label: 'Biển Xanh', bgColor: '#E0F2FE' },
  { pairId: 4, emoji: '🏔️', label: 'Đỉnh Núi', bgColor: '#E0E7FF' },
  { pairId: 5, emoji: '🛳️', label: 'Hạ Long', bgColor: '#CFFAFE' },
  { pairId: 6, emoji: '🍓', label: 'Dâu Tây', bgColor: '#FFE4E6' },
  { pairId: 7, emoji: '🍰', label: 'Bánh Ngọt', bgColor: '#FCE7F3' },
  { pairId: 8, emoji: '🐱', label: 'Mèo Mướp', bgColor: '#DBEAFE' },
  { pairId: 9, emoji: '🐰', label: 'Thỏ Trắng', bgColor: '#FFEDD5' },
  { pairId: 10, emoji: '🐻', label: 'Gấu Bông', bgColor: '#FEF3C7' },
  { pairId: 11, emoji: '🦊', label: 'Cáo Nhỏ', bgColor: '#FFEDD5' },
  { pairId: 12, emoji: '💍', label: 'Nhẫn Đôi', bgColor: '#F3E8FF' },
  { pairId: 13, emoji: '🎁', label: 'Quà Tặng', bgColor: '#FCE7F3' },
  { pairId: 14, emoji: '🌈', label: 'Cầu Vồng', bgColor: '#DCFCE7' },
] as const;

export interface MemoryPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface MemoryPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  pairsMatched: number;
  combo: number;
  maxCombo: number;
}

export interface MemoryCard {
  index: number;
  pairId: number;
  emoji: string;
  label: string;
  bgColor: string;
  matchedBy: string | null;
}

export interface MemorySeenEntry {
  cardIndex: number;
  pairId: number;
  turn: number;
}

export type MemoryPhase =
  | 'picking_first'
  | 'picking_second'
  | 'resolving_mismatch'
  | 'game_over';

export interface MemoryState {
  phase: MemoryPhase;
  settings: MemorySettings;
  cols: number;
  rows: number;
  players: MemoryPlayer[];
  currentPlayerIndex: number;
  cards: MemoryCard[];
  flippedIndices: number[];
  seenHistory: MemorySeenEntry[];
  round: number;
  turnCount: number;
  lastBanner: string | null;
  lastMatchedIndices: number[];
  winnerId: string | null;
  winReason: string | null;
  isDraw: boolean;
  roundWins: Record<string, number>;
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type MemoryAction =
  | { type: 'FLIP_CARD'; playerId: string; cardIndex: number }
  | { type: 'RESOLVE_MISMATCH'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface MemoryActionResult {
  state: MemoryState;
  ok: boolean;
  error?: string;
}

export interface MemoryRngProvider {
  rollDie?: () => number;
  nextFloat: () => number; // [0, 1)
  now: () => number;
}
