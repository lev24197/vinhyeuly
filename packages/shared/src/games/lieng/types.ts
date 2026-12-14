import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type LiengSuit = 'S' | 'C' | 'D' | 'H';
export type LiengRank =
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

export interface ParsedLiengCard {
  id: string;
  rank: LiengRank;
  rankValue: number; // 2..14 (A = 14)
  suit: LiengSuit;
  suitValue: number; // 0=♠, 1=♣, 2=♦, 3=♥
  suitSymbol: '♠' | '♣' | '♦' | '♥';
  isRed: boolean;
  pointValue: number; // A=1, 2..9=2..9, 10/J/Q/K=0
}

export type LiengHandCategory = 'diem' | 'anh' | 'lieng' | 'sap';

export interface LiengHandEvaluation {
  category: LiengHandCategory;
  categoryRank: number; // 0=Điểm, 1=Ảnh, 2=Liêng, 3=Sáp
  primaryRank: number; // Điểm: 0..9, Ảnh: high rank, Liêng: straight high (3 for A-2-3..14 for Q-K-A), Sáp: rank 2..14
  points: number; // (v1+v2+v3) % 10
  tieBreakers: [number, number, number]; // descending card strength (rankValue * 4 + suitValue)
  label: string;
  shortBadge: string;
}

export interface LiengPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface LiengSettings {
  startingChips: number;
  ante: number;
  minRaise: number;
  maxRaisesPerHand: number;
}

export const DEFAULT_LIENG_SETTINGS: LiengSettings = {
  startingChips: 1000,
  ante: 20,
  minRaise: 20,
  maxRaisesPerHand: 4,
};

export interface LiengPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  chips: number;
  cards: string[];
  currentBet: number;
  folded: boolean;
  allIn: boolean;
  hasActed: boolean;
  lastActionLabel: string | null;
  handsWon: number;
  rebuys: number;
}

export type LiengPhase = 'betting' | 'showdown';

export interface LiengState {
  phase: LiengPhase;
  settings: LiengSettings;
  players: LiengPlayer[];
  dealerIndex: number;
  currentPlayerIndex: number;
  handNumber: number;
  turnCount: number;
  pot: number;
  currentBet: number;
  raisesCount: number;
  showdownByFold: boolean;
  winnerIds: string[];
  payouts: Record<string, number>;
  handEvaluations: Record<string, LiengHandEvaluation>;
  winnerId: string | null;
  winReason: string | null;
  logs: GameLogEntry[];
}

export type LiengAction =
  | { type: 'CALL'; playerId: string }
  | { type: 'RAISE'; playerId: string; amount: number }
  | { type: 'ALL_IN'; playerId: string }
  | { type: 'FOLD'; playerId: string }
  | { type: 'NEXT_HAND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface LiengActionResult {
  state: LiengState;
  ok: boolean;
  error?: string;
}
