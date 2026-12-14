export type HangmanPhase = 'setting_word' | 'playing' | 'round_over' | 'game_over';

export type HangmanCategory =
  | 'Ẩm thực 🍜'
  | 'Địa danh 🏖️'
  | 'Hẹn hò 💕'
  | 'Thành ngữ 📜'
  | 'Đời sống ✨';

export interface HangmanWordEntry {
  word: string;
  category: HangmanCategory;
  hint: string;
}

export interface HangmanSettings {
  totalRounds: number;
  maxLives: number;
  category: HangmanCategory | 'all';
  customWordMode: boolean;
}

export const DEFAULT_HANGMAN_SETTINGS: HangmanSettings = {
  totalRounds: 3,
  maxLives: 6,
  category: 'all',
  customWordMode: false,
};

export interface HangmanPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface HangmanPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  wordsSolved: number;
  correctLetters: number;
}

export interface HangmanGuessRecord {
  playerId: string;
  playerName: string;
  kind: 'letter' | 'word';
  value: string;
  correct: boolean;
  points: number;
}

export interface HangmanState {
  phase: HangmanPhase;
  settings: HangmanSettings;
  players: HangmanPlayer[];
  currentPlayerIndex: number;
  setterPlayerId: string | null;
  roundNumber: number;
  secretWord: string;
  category: HangmanCategory | 'Tự đặt ✍️';
  hint: string;
  guessedLetters: string[];
  wrongLetters: string[];
  wrongWords: string[];
  livesLeft: number;
  usedWords: string[];
  guessHistory: HangmanGuessRecord[];
  roundOutcome: 'solved' | 'lost' | null;
  roundSolverId: string | null;
  lastEvent: string;
  winnerId: string | null;
  winReason: string | null;
  roundWins: Record<string, number>;
}

export type HangmanAction =
  | { type: 'guess_letter'; playerId: string; letter: string }
  | { type: 'guess_word'; playerId: string; word: string }
  | { type: 'set_custom_word'; playerId: string; word: string; hint?: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface HangmanActionResult {
  state: HangmanState;
  ok: boolean;
  error?: string;
}

export interface HangmanRng {
  nextFloat: () => number;
  now: () => number;
}
