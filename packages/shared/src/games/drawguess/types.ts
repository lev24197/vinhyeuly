export type DrawCategory =
  | 'Hẹn hò & Tình yêu'
  | 'Đồ ăn Việt Nam'
  | 'Động vật dễ thương'
  | 'Du lịch & Địa danh'
  | 'Đời sống vui nhộn';

export type DrawWordDifficulty = 1 | 2 | 3;

export interface DrawWordEntry {
  word: string;
  category: DrawCategory;
  difficulty: DrawWordDifficulty;
}

export type DrawGuessPhase = 'choosing_word' | 'drawing' | 'round_summary' | 'game_over';

export interface DrawGuessSettings {
  totalRounds: number;
  drawSeconds: number;
  category: string;
}

export const DEFAULT_DRAWGUESS_SETTINGS: DrawGuessSettings = {
  totalRounds: 3,
  drawSeconds: 75,
  category: 'all',
};

export interface DrawGuessPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
}

export interface DrawGuessPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface DrawStroke {
  id: string;
  color: string;
  size: number;
  isEraser: boolean;
  /** Normalized coordinates in [0, 1], rounded to 3 decimal places */
  points: Array<[number, number]>;
}

export type GuessStatus = 'wrong' | 'close' | 'correct';

export interface GuessEntry {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  status: GuessStatus;
  timestamp: number;
}

export interface DrawGuessState {
  phase: DrawGuessPhase;
  settings: DrawGuessSettings;
  players: DrawGuessPlayer[];
  drawerIndex: number;
  round: number;
  turnInRound: number;
  wordChoices: DrawWordEntry[];
  currentWord: DrawWordEntry | null;
  revealedIndices: number[];
  strokes: DrawStroke[];
  guessedPlayerIds: string[];
  guesses: GuessEntry[];
  roundStartedAt: number;
  roundEndsAt: number;
  winnerId: string | null;
  winReason: string | null;
  usedWords: string[];
}

export type DrawGuessAction =
  | { type: 'CHOOSE_WORD'; playerId: string; wordIndex: number }
  | { type: 'ADD_STROKE'; playerId: string; stroke: DrawStroke }
  | { type: 'UNDO_STROKE'; playerId: string }
  | { type: 'CLEAR_CANVAS'; playerId: string }
  | { type: 'REVEAL_HINT'; playerId: string }
  | { type: 'SUBMIT_GUESS'; playerId: string; text: string }
  | { type: 'END_DRAW_TURN'; playerId: string }
  | { type: 'NEXT_DRAW_TURN'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface DrawGuessActionResult {
  state: DrawGuessState;
  ok: boolean;
  error?: string;
}

export interface DrawGuessRng {
  nextFloat: () => number;
  now: () => number;
}
