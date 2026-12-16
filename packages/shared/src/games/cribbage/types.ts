import type { GameLogEntry } from '../monopoly/types.js';

export const CRIBBAGE_TARGET_SCORE = 61;
export const CRIBBAGE_HAND_SIZE_DEALT = 6;
export const CRIBBAGE_HAND_SIZE_KEPT = 4;
export const CRIBBAGE_DISCARD_COUNT = 2;
export const CRIBBAGE_PEG_LIMIT = 31;

export type CribbageSuit = 'S' | 'H' | 'D' | 'C';
export type CribbageRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface CribbageCard {
  readonly id: string; // e.g. '5H', 'JS', '10D', 'AC'
  readonly rank: CribbageRank;
  readonly suit: CribbageSuit;
}

export type CribbagePhase = 'playing' | 'game_over';
export type CribbageStage = 'discard' | 'pegging' | 'show';

export interface CribbageSettings {
  readonly targetScore?: number;
}

export const DEFAULT_CRIBBAGE_SETTINGS: CribbageSettings = {
  targetScore: CRIBBAGE_TARGET_SCORE,
};

export interface CribbagePlayerInput {
  readonly id: string;
  readonly name: string;
  readonly avatarId: string;
  readonly isBot: boolean;
}

export interface CribbagePlayer {
  readonly id: string;
  readonly name: string;
  readonly avatarId: string;
  readonly isBot: boolean;
  readonly side: 0 | 1; // 0 = Rose, 1 = Cyan
  readonly score: number;
  readonly prevScore: number; // rear peg position on the wooden board
  /** Current 6-card hand in discard, or 4-card hand kept for Show */
  readonly hand: readonly CribbageCard[];
  /** Cards remaining to play during Pegging */
  readonly pegHand: readonly CribbageCard[];
}

export interface CribbageScoreItem {
  readonly label: string;
  readonly points: number;
}

export interface CribbageHandBreakdown {
  readonly total: number;
  readonly fifteensCount: number;
  readonly pairsCount: number;
  readonly runPoints: number;
  readonly flushPoints: number;
  readonly nobsPoints: number;
  readonly items: readonly CribbageScoreItem[];
}

export interface CribbagePegPlay {
  readonly playerId: string;
  readonly side: 0 | 1;
  readonly card: CribbageCard;
  readonly countAfter: number;
  readonly pointsScored: number;
  readonly reason: string | null;
}

export interface CribbageShowSection {
  readonly title: string;
  readonly ownerId: string;
  readonly ownerName: string;
  readonly cards: readonly CribbageCard[];
  readonly breakdown: CribbageHandBreakdown;
  readonly applied: boolean; // false if match already ended before this section counted
}

export interface CribbageShowSummary {
  readonly round: number;
  readonly starter: CribbageCard;
  readonly nonDealer: CribbageShowSection;
  readonly dealer: CribbageShowSection;
  readonly crib: CribbageShowSection;
}

export interface CribbageState {
  readonly phase: CribbagePhase;
  readonly stage: CribbageStage;
  readonly round: number;
  readonly targetScore: number;
  readonly players: readonly CribbagePlayer[];
  readonly dealerIndex: number;
  readonly currentPlayerIndex: number;
  readonly deck: readonly CribbageCard[];
  readonly starter: CribbageCard | null;
  readonly crib: readonly CribbageCard[];
  readonly discardedPlayerIds: readonly string[];
  readonly pegCount: number;
  readonly pegSequence: readonly CribbagePegPlay[];
  readonly pegHistory: readonly CribbagePegPlay[];
  readonly goPassed: readonly [boolean, boolean];
  readonly lastPegPlayerIndex: number | null;
  readonly showSummary: CribbageShowSummary | null;
  readonly turnCount: number;
  readonly lastBanner: string | null;
  readonly statusText: string;
  readonly winnerId: string | null;
  readonly logs: readonly GameLogEntry[];
}

export type CribbageAction =
  | { readonly type: 'DISCARD_TO_CRIB'; readonly playerId: string; readonly cardIds: readonly string[] }
  | { readonly type: 'PLAY_PEG_CARD'; readonly playerId: string; readonly cardId: string }
  | { readonly type: 'CALL_GO'; readonly playerId: string }
  | { readonly type: 'NEXT_ROUND'; readonly playerId: string }
  | { readonly type: 'REMATCH'; readonly playerId: string };

export interface CribbageActionResult {
  readonly state: CribbageState;
  readonly error?: string;
}
