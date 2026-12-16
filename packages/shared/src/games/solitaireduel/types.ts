import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const SOLITAIRE_DECK_SIZE = 28;
export const SOLITAIRE_MAX_RANK = 7;
export const SOLITAIRE_TABLEAU_COLS = 5;
export const SOLITAIRE_FOUNDATION_POINTS = 15;
export const SOLITAIRE_FLIP_POINTS = 10;
export const SOLITAIRE_CLEAR_BONUS = 100;
export const SOLITAIRE_DEFAULT_DURATION_SEC = 90;

// 0 = clubs (black), 1 = diamonds (red), 2 = hearts (red), 3 = spades (black)
export type SolitaireSuit = 0 | 1 | 2 | 3;
export type SolitaireRank = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type SolitaireColor = 'black' | 'red';
export type SolitaireDuelPhase = 'playing' | 'game_over';

export const SOLITAIRE_SUIT_SYMBOLS: Readonly<Record<SolitaireSuit, string>> = {
  0: '♣',
  1: '♦',
  2: '♥',
  3: '♠',
};

export const SOLITAIRE_SUIT_ORDER_DISPLAY: readonly SolitaireSuit[] = [3, 2, 1, 0];

export const SOLITAIRE_RANK_LABELS: Readonly<Record<SolitaireRank, string>> = {
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
};

export interface SolitaireCard {
  id: string; // e.g. "3-1" (A♠)
  suit: SolitaireSuit;
  rank: SolitaireRank;
  faceUp: boolean;
}

export interface SolitaireBoard {
  seed: number;
  tableau: SolitaireCard[][]; // 5 columns: initial sizes 1, 2, 3, 4, 5 = 15 cards
  stock: SolitaireCard[]; // initial 13 cards faceDown; top is stock[stock.length - 1]
  waste: SolitaireCard[]; // faceUp cards drawn from stock; top is waste[waste.length - 1]
  foundations: [SolitaireCard[], SolitaireCard[], SolitaireCard[], SolitaireCard[]]; // indexed by SolitaireSuit 0..3
  score: number;
  foundationCount: number; // 0..28
  moves: number;
  stockRecycles: number;
  passesSinceProgress: number;
  completed: boolean;
}

export type SolitaireFoundationSource =
  | { kind: 'waste' }
  | { kind: 'tableau'; col: number };

export type SolitaireTableauSource =
  | { kind: 'waste' }
  | { kind: 'tableau'; col: number; cardIndex: number };

export interface SolitaireBoardMoveResult {
  ok: boolean;
  board: SolitaireBoard;
  error?: string;
  pointsDelta: number;
  flippedCard?: boolean;
  movedToFoundation?: boolean;
  completedNow?: boolean;
  movedCard?: SolitaireCard;
}

export type SolitaireHint =
  | {
      kind: 'to_foundation';
      source: SolitaireFoundationSource;
      targetSuit: SolitaireSuit;
      card: SolitaireCard;
      reason: string;
    }
  | {
      kind: 'to_tableau';
      source: SolitaireTableauSource;
      targetCol: number;
      card: SolitaireCard;
      reason: string;
    }
  | {
      kind: 'draw_stock';
      isRecycle: boolean;
      reason: string;
    };

export interface SolitaireDuelCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface SolitaireDuelSettings {
  durationSec: number;
}

export const DEFAULT_SOLITAIRE_DUEL_SETTINGS: SolitaireDuelSettings = {
  durationSec: SOLITAIRE_DEFAULT_DURATION_SEC,
};

export interface SolitaireDuelPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  foundationCount: number;
  moves: number;
  elapsedMs: number;
  cleared: boolean;
  finished: boolean;
}

export interface SolitaireDuelState {
  phase: SolitaireDuelPhase;
  settings: SolitaireDuelSettings;
  durationSec: number;
  dealSeed: number;
  players: SolitaireDuelPlayer[];
  scores: Record<string, number>;
  matchWins: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type SolitaireDuelAction =
  | {
      type: 'REPORT_PROGRESS';
      playerId: string;
      score: number;
      foundationCount: number;
      moves: number;
      elapsedMs?: number;
      cleared?: boolean;
    }
  | {
      type: 'FINISH_SOLITAIRE';
      playerId: string;
      score: number;
      foundationCount: number;
      moves: number;
      elapsedMs?: number;
      cleared?: boolean;
    }
  | {
      type: 'REMATCH';
      playerId?: string;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface SolitaireDuelActionResult {
  ok: boolean;
  state: SolitaireDuelState;
  error?: string;
}
