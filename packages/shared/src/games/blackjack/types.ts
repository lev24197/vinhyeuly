import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type BlackjackSuit = 'S' | 'C' | 'D' | 'H';
export type BlackjackRank =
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

export interface ParsedBlackjackCard {
  id: string;
  rank: BlackjackRank;
  suit: BlackjackSuit;
  suitSymbol: '♠' | '♣' | '♦' | '♥';
  isRed: boolean;
  baseValue: number; // 2..10, J/Q/K=10, A=11
}

export interface BlackjackHandEval {
  total: number;
  isSoft: boolean;
  isBust: boolean;
  isBlackjack: boolean;
}

export type BlackjackHandOutcome = 'pending' | 'blackjack' | 'win' | 'push' | 'lose' | 'bust';

export interface BlackjackHand {
  cards: string[];
  bet: number;
  stood: boolean;
  doubled: boolean;
  fromSplit: boolean;
  outcome: BlackjackHandOutcome;
  payout: number; // total returned to player's chips
}

export interface BlackjackPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface BlackjackPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  chips: number;
  hasBet: boolean;
  insuranceDecision: 'pending' | 'taken' | 'declined';
  insuranceBet: number;
  insurancePayout: number;
  hands: BlackjackHand[];
  handsWon: number;
  rebuys: number;
}

export interface BlackjackSettings {
  startingChips: number;
  minBet: number;
  maxBet: number;
  deckCount: number;
}

export const DEFAULT_BLACKJACK_SETTINGS: BlackjackSettings = {
  startingChips: 1000,
  minBet: 20,
  maxBet: 500,
  deckCount: 4,
};

export type BlackjackPhase = 'betting' | 'insurance' | 'player_turns' | 'hand_over';

export interface BlackjackState {
  phase: BlackjackPhase;
  settings: BlackjackSettings;
  players: BlackjackPlayer[];
  shoe: string[];
  dealerCards: string[];
  dealerRevealed: boolean;
  activePlayerIndex: number;
  activeHandIndex: number;
  roundNumber: number;
  scores: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  lastEvent: string;
  logs: GameLogEntry[];
}

export type BlackjackAction =
  | { type: 'place_bet'; playerId: string; amount: number }
  | { type: 'take_insurance'; playerId: string }
  | { type: 'decline_insurance'; playerId: string }
  | { type: 'hit'; playerId: string }
  | { type: 'stand'; playerId: string }
  | { type: 'double'; playerId: string }
  | { type: 'split'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface BlackjackActionResult {
  state: BlackjackState;
  ok: boolean;
  error?: string;
}
