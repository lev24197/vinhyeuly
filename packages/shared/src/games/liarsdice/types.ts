import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const LIARS_DICE_STARTING_DICE = 4;

export type LiarsDiceFace = 2 | 3 | 4 | 5 | 6;

export type LiarsDicePhase = 'bidding' | 'reveal' | 'game_over';

export interface LiarsDiceSettings {
  startingDice: number;
}

export const DEFAULT_LIARS_DICE_SETTINGS: LiarsDiceSettings = {
  startingDice: LIARS_DICE_STARTING_DICE,
};

export interface LiarsDiceBid {
  playerId: string;
  playerName: string;
  quantity: number;
  face: LiarsDiceFace;
}

export interface LiarsDicePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface LiarsDicePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  diceCount: number;
  dice: number[];
  eliminated: boolean;
  bluffsCaught: number;
  score: number;
}

export interface LiarsDiceRevealSummary {
  roundNumber: number;
  bid: LiarsDiceBid;
  callerId: string;
  callerName: string;
  bidderId: string;
  bidderName: string;
  actualCount: number;
  wildCount: number;
  liarCaught: boolean;
  loserId: string;
  loserName: string;
  loserEliminated: boolean;
  diceByPlayerId: Record<string, number[]>;
}

export interface LiarsDiceState {
  phase: LiarsDicePhase;
  settings: LiarsDiceSettings;
  roundNumber: number;
  totalDiceOnTable: number;
  currentTurnIndex: number;
  currentBid: LiarsDiceBid | null;
  bidHistory: LiarsDiceBid[];
  lastReveal: LiarsDiceRevealSummary | null;
  history: LiarsDiceRevealSummary[];
  players: LiarsDicePlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type LiarsDiceAction =
  | { type: 'PLACE_BID'; playerId: string; quantity: number; face: LiarsDiceFace }
  | { type: 'CALL_LIAR'; playerId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'REMATCH'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface LiarsDiceActionResult {
  state: LiarsDiceState;
  ok: boolean;
  error?: string;
}
