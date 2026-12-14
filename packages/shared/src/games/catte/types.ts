import type { GameLogEntry } from '../monopoly/types.js';

export type CatTePhase = 'tricks_1_4' | 'chung_round' | 'round_over';

export type CatTeInstantWinType = 'four_of_kind' | 'six_same_suit' | 'five_under_six';

export interface CatTeSettings {
  instantWinEnabled: boolean;
}

export const DEFAULT_CATTE_SETTINGS: CatTeSettings = {
  instantWinEnabled: true,
};

export interface CatTeCard {
  id: string;
  /** 0 = 2, 1 = 3, ..., 11 = K, 12 = A */
  rank: number;
  /** 0 = ♠, 1 = ♣, 2 = ♦, 3 = ♥ */
  suit: number;
}

export interface CatTePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: CatTeCard[];
  wonTricks: number;
  hasTon: boolean;
  eliminated: boolean;
  foldedCount: number;
}

export interface CatTeTrickPlay {
  playerId: string;
  playerName: string;
  action: 'play' | 'fold';
  card: CatTeCard;
  beatPrevious: boolean;
}

export interface CatTeFinalReveal {
  playerId: string;
  playerName: string;
  card: CatTeCard;
  isLeader: boolean;
  isWinner: boolean;
  matchesLedSuit: boolean;
}

export interface CatTeInstantWinInfo {
  playerId: string;
  type: CatTeInstantWinType;
  label: string;
}

export interface CatTeState {
  phase: CatTePhase;
  settings: CatTeSettings;
  players: CatTePlayer[];
  round: number;
  trickNumber: number;
  leaderIndex: number;
  currentPlayerIndex: number;
  trickPlays: CatTeTrickPlay[];
  trickWinnerId: string | null;
  trickWinningCard: CatTeCard | null;
  lastTrickSummary: string | null;
  finalReveals: CatTeFinalReveal[];
  instantWin: CatTeInstantWinInfo | null;
  isThangTung: boolean;
  winnerId: string | null;
  winReason: string | null;
  lastBanner: string | null;
  scores: Record<string, number>;
  lastRoundDelta: Record<string, number>;
  logs: GameLogEntry[];
}

export type CatTeAction =
  | { type: 'PLAY_CARD'; playerId: string; cardId: string }
  | { type: 'FOLD_CARD'; playerId: string; cardId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface CatTeActionResult {
  state: CatTeState;
  ok: boolean;
  error?: string;
}
