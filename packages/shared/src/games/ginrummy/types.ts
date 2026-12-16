import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const GIN_HAND_SIZE = 10;
export const GIN_KNOCK_THRESHOLD = 10;
export const GIN_BONUS_POINTS = 25;
export const GIN_UNDERCUT_BONUS = 25;
export const GIN_MIN_STOCK_CARDS = 2;

export type GinSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type GinRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export type GinSide = 0 | 1;
export type GinPhase = 'playing' | 'game_over';
export type GinTurnStage = 'draw' | 'discard';
export type GinShowdownOutcome = 'gin' | 'knock' | 'undercut' | 'stock_empty';

export interface GinCard {
  id: string; // e.g. "S-1", "H-12"
  suit: GinSuit;
  rank: GinRank;
}

export interface GinMeld {
  id: string;
  kind: 'set' | 'run';
  cards: GinCard[];
}

export interface GinHandEvaluation {
  melds: GinMeld[];
  deadwood: GinCard[];
  deadwoodPoints: number;
  meldCardIds: string[];
  isGin: boolean;
  canKnock: boolean;
}

export interface GinCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface GinRummySettings {
  knockThreshold: number;
  ginBonus: number;
  undercutBonus: number;
}

export const DEFAULT_GIN_RUMMY_SETTINGS: GinRummySettings = {
  knockThreshold: GIN_KNOCK_THRESHOLD,
  ginBonus: GIN_BONUS_POINTS,
  undercutBonus: GIN_UNDERCUT_BONUS,
};

export interface GinRummyPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: GinSide;
  hand: GinCard[];
  deadwoodPoints: number;
  meldCount: number;
  score: number;
}

export interface GinShowdownSummary {
  outcome: GinShowdownOutcome;
  knockerId: string | null;
  winnerId: string | null;
  pointsAwarded: number;
  evaluations: Record<string, GinHandEvaluation>;
}

export interface GinRummyState {
  phase: GinPhase;
  settings: GinRummySettings;
  stock: GinCard[];
  discardPile: GinCard[];
  currentPlayerIndex: GinSide;
  turnStage: GinTurnStage;
  drewFromDiscardId: string | null;
  lastDrawnCardId: string | null;
  lastDiscardedCard: GinCard | null;
  lastActorId: string | null;
  players: GinRummyPlayer[];
  scores: Record<string, number>;
  matchWins: Record<string, number>;
  roundNumber: number;
  turnCount: number;
  lastEventSeq: number;
  showdown: GinShowdownSummary | null;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type GinRummyAction =
  | {
      type: 'DRAW_STOCK';
      playerId: string;
    }
  | {
      type: 'DRAW_DISCARD';
      playerId: string;
    }
  | {
      type: 'DISCARD_CARD';
      playerId: string;
      cardId: string;
    }
  | {
      type: 'KNOCK';
      playerId: string;
      discardCardId?: string;
    }
  | {
      type: 'REMATCH';
      playerId?: string;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface GinRummyActionResult {
  ok: boolean;
  state: GinRummyState;
  error?: string;
}
