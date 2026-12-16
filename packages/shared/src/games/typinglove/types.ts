import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type TypingLovePack = 'mix' | 'sweet' | 'funny' | 'poem' | 'wishes';

export type TypingLovePromptPack = Exclude<TypingLovePack, 'mix'>;

export type TypingLovePhase = 'playing' | 'game_over';

export interface TypingLoveSettings {
  totalRounds: number;
  pack: TypingLovePack;
}

export const DEFAULT_TYPING_LOVE_SETTINGS: TypingLoveSettings = {
  totalRounds: 5,
  pack: 'mix',
};

export interface TypingLoveQuoteEntry {
  id: string;
  pack: TypingLovePromptPack;
  text: string;
  words: string[];
  emoji: string;
}

export interface TypingLovePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface TypingLovePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  completedCount: number;
  skippedCount: number;
  totalWpmSum: number;
  avgWpm: number;
  bestWpm: number;
  totalAccuracySum: number;
  accuracyPct: number;
  streak: number;
  bestStreak: number;
}

export interface TypingLoveRoundRecord {
  roundNumber: number;
  quoteId: string;
  pack: TypingLovePromptPack;
  text: string;
  emoji: string;
  playerId: string;
  playerName: string;
  completed: boolean;
  skipped: boolean;
  elapsedMs: number;
  mistakes: number;
  wpm: number;
  accuracyPct: number;
  pointsAwarded: number;
}

export interface TypingLoveState {
  phase: TypingLovePhase;
  settings: TypingLoveSettings;
  pack: TypingLovePack;
  currentRound: number;
  totalRounds: number;
  currentTurnIndex: number;
  currentQuote: TypingLoveQuoteEntry;
  /** Deterministic scrambled word-chip order guaranteed !== currentQuote.words. */
  scrambledWords: string[];
  usedQuoteIds: string[];
  history: TypingLoveRoundRecord[];
  players: TypingLovePlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type TypingLoveAction =
  | { type: 'COMPLETE_QUOTE'; playerId: string; elapsedMs: number; mistakes: number }
  | { type: 'SKIP_QUOTE'; playerId: string }
  | { type: 'CHANGE_PACK'; playerId: string; pack: TypingLovePack }
  | { type: 'REMATCH'; playerId: string; pack?: TypingLovePack }
  | { type: 'reset_game'; playerId: string };

export interface TypingLoveActionResult {
  state: TypingLoveState;
  ok: boolean;
  error?: string;
}
