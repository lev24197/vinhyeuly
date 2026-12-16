import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const SPADES_NIL_BONUS = 50;
export const SPADES_DEFAULT_TARGET_SCORE = 100;
export const SPADES_DEFAULT_MAX_HANDS = 2;

// 0=clubs, 1=diamonds, 2=hearts, 3=spades (TRUMP!)
export type SpadesSuit = 0 | 1 | 2 | 3;
export type SpadesRank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
export type SpadesPhase = 'bidding' | 'playing' | 'hand_over' | 'game_over';

export const SPADES_SUIT_SYMBOLS: Readonly<Record<SpadesSuit, string>> = {
  0: '♣',
  1: '♦',
  2: '♥',
  3: '♠',
};

export const SPADES_RANK_LABELS: Readonly<Record<SpadesRank, string>> = {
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

export interface SpadesCard {
  id: string; // e.g. "3-14" (A♠)
  suit: SpadesSuit;
  rank: SpadesRank;
}

export interface SpadesTrickPlay {
  playerId: string;
  card: SpadesCard;
}

export interface SpadesCompletedTrick {
  trickNumber: number;
  plays: SpadesTrickPlay[];
  winnerId: string;
  winningCard: SpadesCard;
  wasTrumpCut: boolean;
}

export interface SpadesHandScoreEntry {
  playerId: string;
  bid: number;
  tricksWon: number;
  delta: number;
  newTotal: number;
  outcome: 'nil_success' | 'nil_fail' | 'bid_made' | 'bid_set';
}

export interface SpadesCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface SpadesSettings {
  targetScore: number;
  maxHands: number;
}

export const DEFAULT_SPADES_SETTINGS: SpadesSettings = {
  targetScore: SPADES_DEFAULT_TARGET_SCORE,
  maxHands: SPADES_DEFAULT_MAX_HANDS,
};

export interface SpadesPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: SpadesCard[];
  bid: number | null; // 0 = NIL, 1..tricksPerHand
  tricksWon: number;
  totalTricksWon: number;
  score: number;
}

export interface SpadesState {
  phase: SpadesPhase;
  settings: SpadesSettings;
  players: SpadesPlayer[];
  scores: Record<string, number>;
  matchWins: Record<string, number>;
  roundNumber: number;
  handNumber: number;
  handStarterIndex: number;
  tricksPerHand: number;
  trickNumber: number;
  currentPlayerIndex: number;
  spadesBroken: boolean;
  currentTrick: SpadesTrickPlay[];
  lastCompletedTrick: SpadesCompletedTrick | null;
  lastHandSummary: SpadesHandScoreEntry[] | null;
  lastCallout: 'trump_cut' | 'nil_success' | 'nil_fail' | null;
  lastActorId: string | null;
  lastEventSeq: number;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type SpadesAction =
  | {
      type: 'SUBMIT_BID';
      playerId: string;
      bid: number;
    }
  | {
      type: 'PLAY_CARD';
      playerId: string;
      cardId: string;
    }
  | {
      type: 'NEXT_HAND';
      playerId?: string;
    }
  | {
      type: 'REMATCH';
      playerId?: string;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface SpadesActionResult {
  ok: boolean;
  state: SpadesState;
  error?: string;
}
