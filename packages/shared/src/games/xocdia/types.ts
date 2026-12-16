import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type XocDiaToken = 'red' | 'white';

export type XocDiaParity = 'chan' | 'le';

export type XocDiaSpotId =
  | 'chan'
  | 'le'
  | 'four_red'
  | 'four_white'
  | 'three_red'
  | 'three_white';

export type XocDiaPhase = 'betting' | 'result' | 'game_over';

export const XOCDIA_STARTING_BALANCE = 1000;
export const XOCDIA_RESCUE_BONUS = 100;
export const XOCDIA_CHIPS: readonly number[] = [50, 100, 250, 500];

export interface XocDiaSpotMeta {
  id: XocDiaSpotId;
  label: string;
  shortLabel: string;
  /** Profit multiplier on top of returned stake (e.g., 1 = 1:1 -> returns 2× stake; 12 -> returns 13× stake). */
  payoutMultiplier: number;
  payoutLabel: string;
  /** Visual red/white dot pattern preview (length 4, or empty for Chẵn/Lẻ). */
  dots: readonly XocDiaToken[];
}

export interface XocDiaSettings {
  totalRounds: number;
  startingBalance: number;
}

export const DEFAULT_XOCDIA_SETTINGS: XocDiaSettings = {
  totalRounds: 8,
  startingBalance: XOCDIA_STARTING_BALANCE,
};

export interface XocDiaPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface XocDiaPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  balance: number;
  score: number;
  bets: Record<XocDiaSpotId, number>;
  lastBets: Record<XocDiaSpotId, number>;
  confirmed: boolean;
  lastWagered: number;
  lastPayout: number;
  lastNetDelta: number;
  winsCount: number;
}

export interface XocDiaRoundRecord {
  roundNumber: number;
  tokens: [XocDiaToken, XocDiaToken, XocDiaToken, XocDiaToken];
  redCount: number;
  whiteCount: number;
  parity: XocDiaParity;
  label: string;
  winningSpots: XocDiaSpotId[];
}

export interface XocDiaState {
  phase: XocDiaPhase;
  settings: XocDiaSettings;
  currentRound: number;
  totalRounds: number;
  currentTokens: [XocDiaToken, XocDiaToken, XocDiaToken, XocDiaToken] | null;
  lastWinningSpots: XocDiaSpotId[];
  lastResultLabel: string | null;
  history: XocDiaRoundRecord[];
  players: XocDiaPlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type XocDiaAction =
  | { type: 'PLACE_BET'; playerId: string; spot: XocDiaSpotId; amount: number }
  | { type: 'REBET_LAST'; playerId: string }
  | { type: 'CLEAR_BETS'; playerId: string }
  | { type: 'CONFIRM_AND_SHAKE'; playerId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'REMATCH'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface XocDiaActionResult {
  state: XocDiaState;
  ok: boolean;
  error?: string;
}
