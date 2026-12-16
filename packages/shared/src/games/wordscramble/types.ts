import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type WordScramblePack = 'mix' | 'love' | 'food' | 'travel' | 'daily';

export type WordScramblePromptPack = Exclude<WordScramblePack, 'mix'>;

export type WordScramblePhase = 'playing' | 'game_over';

export interface WordScrambleSettings {
  totalRounds: number;
  pack: WordScramblePack;
}

export const DEFAULT_WORD_SCRAMBLE_SETTINGS: WordScrambleSettings = {
  totalRounds: 8,
  pack: 'mix',
};

export interface WordScrambleWordEntry {
  id: string;
  pack: WordScramblePromptPack;
  /** Original Vietnamese word/phrase with proper accents and spaces (e.g. "PHỞ BÒ"). */
  display: string;
  /** Uppercase non-space letter tiles (e.g. ['P', 'H', 'Ở', 'B', 'Ò']). */
  letters: string[];
  /** Character length of each syllable so UI can render clean word gaps (e.g. [3, 2]). */
  syllableLengths: number[];
  /** Helpful Vietnamese clue shown to the solver. */
  hint: string;
  /** Universal emoji icon (strictly <= U+1F9BF / BMP). */
  emoji: string;
}

export interface WordScramblePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface WordScramblePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  solvedCount: number;
  skippedCount: number;
  streak: number;
  bestStreak: number;
}

export interface WordScrambleRoundRecord {
  roundNumber: number;
  wordId: string;
  pack: WordScramblePromptPack;
  display: string;
  emoji: string;
  playerId: string;
  playerName: string;
  solved: boolean;
  skipped: boolean;
  hintsUsed: number;
  pointsAwarded: number;
}

export interface WordScrambleState {
  phase: WordScramblePhase;
  settings: WordScrambleSettings;
  pack: WordScramblePack;
  currentRound: number;
  totalRounds: number;
  currentTurnIndex: number;
  currentWord: WordScrambleWordEntry;
  scrambledLetters: string[];
  revealedIndices: number[];
  hintsUsedThisRound: number;
  pendingHintDebt: number;
  wrongAttemptsThisRound: number;
  usedWordIds: string[];
  history: WordScrambleRoundRecord[];
  players: WordScramblePlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type WordScrambleAction =
  | { type: 'SUBMIT_GUESS'; playerId: string; guess: string }
  | { type: 'USE_HINT'; playerId: string }
  | { type: 'SKIP_WORD'; playerId: string }
  | { type: 'CHANGE_PACK'; playerId: string; pack: WordScramblePack }
  | { type: 'REMATCH'; playerId: string; pack?: WordScramblePack }
  | { type: 'reset_game'; playerId: string };

export interface WordScrambleActionResult {
  state: WordScrambleState;
  ok: boolean;
  error?: string;
}
