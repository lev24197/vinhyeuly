import type { GameLogEntry } from '../monopoly/types.js';

export type YahtzeeUpperCategory = 'ones' | 'twos' | 'threes' | 'fours' | 'fives' | 'sixes';

export type YahtzeeLowerCategory =
  | 'three_of_kind'
  | 'four_of_kind'
  | 'full_house'
  | 'small_straight'
  | 'large_straight'
  | 'yahtzee'
  | 'chance';

export type YahtzeeCategory = YahtzeeUpperCategory | YahtzeeLowerCategory;

export interface YahtzeeCategoryMeta {
  id: YahtzeeCategory;
  section: 'upper' | 'lower';
  name: string;
  hint: string;
}

export const YAHTZEE_UPPER_CATEGORIES: readonly YahtzeeUpperCategory[] = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
] as const;

export const YAHTZEE_LOWER_CATEGORIES: readonly YahtzeeLowerCategory[] = [
  'three_of_kind',
  'four_of_kind',
  'full_house',
  'small_straight',
  'large_straight',
  'yahtzee',
  'chance',
] as const;

export const YAHTZEE_ALL_CATEGORIES: readonly YahtzeeCategory[] = [
  ...YAHTZEE_UPPER_CATEGORIES,
  ...YAHTZEE_LOWER_CATEGORIES,
] as const;

export const YAHTZEE_CATEGORY_META: readonly YahtzeeCategoryMeta[] = [
  { id: 'ones', section: 'upper', name: 'Mặt 1', hint: 'Tổng các viên 1' },
  { id: 'twos', section: 'upper', name: 'Mặt 2', hint: 'Tổng các viên 2' },
  { id: 'threes', section: 'upper', name: 'Mặt 3', hint: 'Tổng các viên 3' },
  { id: 'fours', section: 'upper', name: 'Mặt 4', hint: 'Tổng các viên 4' },
  { id: 'fives', section: 'upper', name: 'Mặt 5', hint: 'Tổng các viên 5' },
  { id: 'sixes', section: 'upper', name: 'Mặt 6', hint: 'Tổng các viên 6' },
  { id: 'three_of_kind', section: 'lower', name: 'Bộ Ba', hint: '3 viên giống nhau (tổng 5 viên)' },
  { id: 'four_of_kind', section: 'lower', name: 'Tứ Quý', hint: '4 viên giống nhau (tổng 5 viên)' },
  { id: 'full_house', section: 'lower', name: 'Cù Lũ', hint: 'Bộ ba + Đôi (25đ)' },
  { id: 'small_straight', section: 'lower', name: 'Sảnh Nhỏ', hint: '4 số liên tiếp (30đ)' },
  { id: 'large_straight', section: 'lower', name: 'Sảnh Lớn', hint: '5 số liên tiếp (40đ)' },
  { id: 'yahtzee', section: 'lower', name: 'Yahtzee!', hint: '5 viên giống nhau (50đ)' },
  { id: 'chance', section: 'lower', name: 'Cơ Hội', hint: 'Tổng bất kỳ 5 viên' },
] as const;

export const YAHTZEE_UPPER_BONUS_THRESHOLD = 63;
export const YAHTZEE_UPPER_BONUS_POINTS = 35;

export interface YahtzeeSettings {
  maxRollsPerTurn: number;
}

export const DEFAULT_YAHTZEE_SETTINGS: YahtzeeSettings = {
  maxRollsPerTurn: 3,
};

export type YahtzeePhase = 'playing' | 'game_over';

export type YahtzeeScorecard = Record<YahtzeeCategory, number | null>;

export interface YahtzeePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  scorecard: YahtzeeScorecard;
  upperSubtotal: number;
  upperBonus: number;
  lowerSubtotal: number;
  totalScore: number;
  filledCount: number;
}

export interface YahtzeeState {
  phase: YahtzeePhase;
  settings: YahtzeeSettings;
  players: YahtzeePlayer[];
  currentPlayerIndex: number;
  roundNumber: number;
  turnNumber: number;
  dice: [number, number, number, number, number];
  held: [boolean, boolean, boolean, boolean, boolean];
  rollsLeft: number;
  hasRolledThisTurn: boolean;
  scores: Record<string, number>;
  winnerId: string | null;
  lastEvent: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
}

export type YahtzeeAction =
  | { type: 'roll_dice'; playerId: string }
  | { type: 'toggle_hold'; playerId: string; dieIndex: number }
  | { type: 'score_category'; playerId: string; category: YahtzeeCategory }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface YahtzeeActionResult {
  state: YahtzeeState;
  ok: boolean;
  error?: string;
}
