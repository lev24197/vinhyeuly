import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type PokerSuit = 'S' | 'C' | 'D' | 'H';
export type PokerRank =
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'A';

export interface ParsedPokerCard {
  id: string;
  rank: PokerRank;
  rankValue: number; // 0 = '2' .. 12 = 'A'
  suit: PokerSuit;
  suitSymbol: '♠' | '♣' | '♦' | '♥';
  isRed: boolean;
}

export type PokerHandCategory =
  | 'high_card'
  | 'one_pair'
  | 'two_pair'
  | 'three_of_a_kind'
  | 'straight'
  | 'flush'
  | 'full_house'
  | 'four_of_a_kind'
  | 'straight_flush'
  | 'royal_flush';

export interface PokerHandEvaluation {
  category: PokerHandCategory;
  categoryRank: number; // 0..9 (high_card .. royal_flush)
  tieBreakers: number[]; // descending lexicographical tie-breakers (suits never break ties)
  bestFiveCardIds: string[];
  label: string;
  shortBadge: string;
}

export interface PokerPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface PokerSettings {
  startingChips: number;
  smallBlind: number;
  bigBlind: number;
  minRaise: number;
  maxRaisesPerStreet: number;
}

export const DEFAULT_POKER_SETTINGS: PokerSettings = {
  startingChips: 1000,
  smallBlind: 10,
  bigBlind: 20,
  minRaise: 20,
  maxRaisesPerStreet: 4,
};

export interface PokerPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  chips: number;
  cards: string[]; // 2 hole cards
  streetBet: number; // bet contributed in current street
  totalContributed: number; // cumulative chips put in pot across entire hand
  folded: boolean;
  allIn: boolean;
  hasActed: boolean;
  lastActionLabel: string | null;
  handsWon: number;
  rebuys: number;
}

export type PokerPhase = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

export interface PokerState {
  phase: PokerPhase;
  settings: PokerSettings;
  players: PokerPlayer[];
  deck: string[];
  communityCards: string[];
  dealerIndex: number;
  smallBlindIndex: number;
  bigBlindIndex: number;
  currentPlayerIndex: number;
  handNumber: number;
  turnCount: number;
  pot: number;
  currentBet: number;
  raisesThisStreet: number;
  showdownByFold: boolean;
  winnerIds: string[];
  payouts: Record<string, number>;
  handEvaluations: Record<string, PokerHandEvaluation>;
  winnerId: string | null;
  winReason: string | null;
  logs: GameLogEntry[];
}

export type PokerAction =
  | { type: 'CHECK'; playerId: string }
  | { type: 'CALL'; playerId: string }
  | { type: 'RAISE'; playerId: string; amount: number }
  | { type: 'ALL_IN'; playerId: string }
  | { type: 'FOLD'; playerId: string }
  | { type: 'NEXT_HAND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface PokerActionResult {
  state: PokerState;
  ok: boolean;
  error?: string;
}
