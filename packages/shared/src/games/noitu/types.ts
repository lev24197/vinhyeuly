export type NoiTuPhase = 'playing' | 'game_over';

export interface NoiTuSettings {
  strictDictionary: boolean;
  turnSeconds: number;
  maxLives: number;
  hintsPerPlayer: number;
}

export const DEFAULT_NOITU_SETTINGS: NoiTuSettings = {
  strictDictionary: true,
  turnSeconds: 20,
  maxLives: 3,
  hintsPerPlayer: 2,
};

export interface NoiTuChainItem {
  id: string;
  word: string;
  firstSyllable: string;
  secondSyllable: string;
  playerId: string | null;
  playerName: string;
  isSeed?: boolean;
  timestamp: number;
}

export interface NoiTuPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  lives: number;
  score: number;
  hintsLeft: number;
  eliminated: boolean;
  wordsPlayed: number;
}

export interface NoiTuPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface NoiTuLogEntry {
  id: string;
  emoji: string;
  message: string;
  timestamp: number;
}

export interface NoiTuState {
  phase: NoiTuPhase;
  settings: NoiTuSettings;
  players: NoiTuPlayer[];
  currentPlayerIndex: number;
  chain: NoiTuChainItem[];
  usedWords: string[];
  requiredStart: string;
  currentHint: string | null;
  turnStartedAt: number;
  turnEndsAt: number;
  turnCount: number;
  lastBanner: string | null;
  roundWins: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  logs: NoiTuLogEntry[];
}

export type NoiTuAction =
  | { type: 'SUBMIT_WORD'; playerId: string; word: string }
  | { type: 'USE_HINT'; playerId: string }
  | { type: 'TIMEOUT_OR_SKIP'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface NoiTuActionResult {
  state: NoiTuState;
  ok: boolean;
  error?: string;
}

export interface NoiTuRng {
  nextFloat: () => number;
  now: () => number;
}
