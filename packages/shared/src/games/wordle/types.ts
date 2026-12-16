import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const WORDLE_WORD_LENGTH = 5;

export type WordleLetterState = 'correct' | 'present' | 'absent';

export type WordleCategory =
  | 'Tình yêu & Hẹn hò'
  | 'Ẩm thực & Đời sống'
  | 'Thiên nhiên & Thời tiết'
  | 'Hành động & Tính cách';

export interface WordleWordEntry {
  /** Exact 5 uppercase ASCII letters A-Z derived from the Vietnamese word */
  word: string;
  /** Accented Vietnamese display form (e.g. "Trăng", "Chuối", "Người") */
  display: string;
  /** Witty Vietnamese clue unlocked via USE_HINT or revealed at round end */
  hint: string;
  category: WordleCategory;
}

export interface WordleGuessRow {
  guess: string;
  states: WordleLetterState[];
  timestamp: number;
}

export interface WordleSettings {
  maxGuesses: number;
  targetWins: number;
}

export const DEFAULT_WORDLE_SETTINGS: WordleSettings = {
  maxGuesses: 6,
  targetWins: 2,
};

export interface WordlePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface WordlePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  guesses: WordleGuessRow[];
  solved: boolean;
  failed: boolean;
  wins: number;
  score: number;
  usedHint: boolean;
}

export type WordlePhase = 'playing' | 'round_over' | 'game_over';

export interface WordleState {
  phase: WordlePhase;
  settings: WordleSettings;
  secretEntry: WordleWordEntry;
  usedWords: string[];
  roundNumber: number;
  roundWinnerId: string | null;
  players: WordlePlayer[];
  /** Mirrors cumulative round wins keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type WordleAction =
  | { type: 'SUBMIT_GUESS'; playerId: string; guess: string }
  | { type: 'USE_HINT'; playerId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'REMATCH'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export type WordleActionResult =
  | { ok: true; state: WordleState }
  | { ok: false; error: string };
