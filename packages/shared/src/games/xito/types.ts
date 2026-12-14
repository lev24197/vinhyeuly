import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type XiToSuit = 'S' | 'C' | 'D' | 'H';
export type XiToRank = '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface ParsedXiToCard {
  id: string;
  rank: XiToRank;
  rankValue: number; // 0='7' .. 7='A'
  suit: XiToSuit;
  suitValue: number; // 0=♠, 1=♣, 2=♦, 3=♥
  suitSymbol: '♠' | '♣' | '♦' | '♥';
  isRed: boolean;
}

export type XiToHandCategory =
  | 'high_card'
  | 'one_pair'
  | 'two_pair'
  | 'three_of_a_kind'
  | 'straight'
  | 'flush'
  | 'full_house'
  | 'four_of_a_kind'
  | 'straight_flush';

export interface XiToHandEvaluation {
  category: XiToHandCategory;
  categoryRank: number; // 0..8 (Mậu Thầu .. Thùng Phá Sảnh)
  tieBreakers: number[];
  label: string;
  shortBadge: string;
}

export interface XiToPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface XiToSettings {
  startingChips: number;
  ante: number;
  minRaise: number;
  maxRaisesPerStreet: number;
}

export const DEFAULT_XITO_SETTINGS: XiToSettings = {
  startingChips: 1000,
  ante: 20,
  minRaise: 20,
  maxRaisesPerStreet: 4,
};

export interface XiToPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  chips: number;
  cards: string[]; // cards[0] = face-down hole card (Tẩy); cards[1..] = face-up stud cards
  streetBet: number;
  totalContributed: number;
  folded: boolean;
  allIn: boolean;
  hasActed: boolean;
  lastActionLabel: string | null;
  handsWon: number;
  rebuys: number;
}

export type XiToPhase = 'street_2' | 'street_3' | 'street_4' | 'street_5' | 'showdown';

export interface XiToState {
  phase: XiToPhase;
  settings: XiToSettings;
  players: XiToPlayer[];
  deck: string[];
  dealerIndex: number;
  currentPlayerIndex: number;
  handNumber: number;
  turnCount: number;
  pot: number;
  currentBet: number;
  raisesThisStreet: number;
  showdownByFold: boolean;
  winnerIds: string[];
  payouts: Record<string, number>;
  handEvaluations: Record<string, XiToHandEvaluation>;
  winnerId: string | null;
  winReason: string | null;
  logs: GameLogEntry[];
}

export type XiToAction =
  | { type: 'CHECK'; playerId: string }
  | { type: 'CALL'; playerId: string }
  | { type: 'RAISE'; playerId: string; amount: number }
  | { type: 'ALL_IN'; playerId: string }
  | { type: 'FOLD'; playerId: string }
  | { type: 'NEXT_HAND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface XiToActionResult {
  state: XiToState;
  ok: boolean;
  error?: string;
}
