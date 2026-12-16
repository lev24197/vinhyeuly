import type { GameLogEntry } from '../monopoly/types.js';

export type HeartsSuit = 0 | 1 | 2 | 3; // 0=♣, 1=♦, 2=♠, 3=♥
export type HeartsRank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
export type HeartsPhase = 'playing' | 'hand_over' | 'game_over';

export const HEARTS_SUIT_SYMBOLS: Record<HeartsSuit, string> = {
  0: '♣',
  1: '♦',
  2: '♠',
  3: '♥',
};

export const HEARTS_RANK_LABELS: Record<HeartsRank, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

export interface HeartsCard {
  id: string; // e.g. "12_2" for Q♠
  suit: HeartsSuit;
  rank: HeartsRank;
}

export interface HeartsTrickPlay {
  playerId: string;
  card: HeartsCard;
}

export interface HeartsCompletedTrick {
  trickNumber: number;
  plays: HeartsTrickPlay[];
  winnerId: string;
  penaltyPoints: number;
  hadQueenOfSpades: boolean;
}

export interface HeartsSettings {
  targetPenalty?: number;
  maxHands?: number;
}

export const DEFAULT_HEARTS_SETTINGS: HeartsSettings = {};

export interface HeartsPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: HeartsCard[];
  handPenalty: number;
  totalPenalty: number;
  tricksWon: number;
  shotMoonCount: number;
  wins: number;
}

export interface HeartsState {
  phase: HeartsPhase;
  settings: HeartsSettings;
  targetPenalty: number;
  maxHands: number;
  handNumber: number;
  tricksPerHand: number;
  tricksPlayed: number;
  heartsBroken: boolean;
  queenOfSpadesPlayed: boolean;
  players: HeartsPlayer[];
  currentPlayerIndex: number;
  currentTrick: HeartsTrickPlay[];
  lastCompletedTrick: HeartsCompletedTrick | null;
  lastMoonShooterId: string | null;
  /** Mirrors totalPenalty keyed by playerId (lowest wins in Hearts!). */
  scores: Record<string, number>;
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type HeartsAction =
  | { type: 'PLAY_CARD'; playerId: string; cardId: string }
  | { type: 'NEXT_HAND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface HeartsActionResult {
  state: HeartsState;
  ok: boolean;
  error?: string;
}
