import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type ColorMatchColorId =
  | 'red'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'purple'
  | 'orange';

export type ColorMatchRule = 'ink' | 'word';

export type ColorMatchPhase = 'playing' | 'game_over';

export interface ColorMatchPaletteItem {
  id: ColorMatchColorId;
  label: string;
  shortLabel: string;
  /** High-contrast ink hex for rendering the giant Stroop word on a light card. */
  inkHex: string;
  /** Vibrant swatch hex for tap buttons. */
  swatchHex: string;
  /** Colorblind-friendly geometric shape symbol. */
  symbol: string;
  hotkey: string;
}

export interface ColorMatchSettings {
  totalRounds: number;
}

export const DEFAULT_COLOR_MATCH_SETTINGS: ColorMatchSettings = {
  totalRounds: 12,
};

export interface ColorMatchCard {
  wordColorId: ColorMatchColorId;
  inkColorId: ColorMatchColorId;
  rule: ColorMatchRule;
  isTricky: boolean;
}

export interface ColorMatchPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface ColorMatchPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  correctCount: number;
  wrongCount: number;
  attemptsCount: number;
  accuracyPct: number;
  streak: number;
  bestStreak: number;
}

export interface ColorMatchRoundRecord {
  roundNumber: number;
  playerId: string;
  playerName: string;
  card: ColorMatchCard;
  expectedColorId: ColorMatchColorId;
  chosenColorId: ColorMatchColorId;
  correct: boolean;
  fellForTrap: boolean;
  pointsDelta: number;
}

export interface ColorMatchState {
  phase: ColorMatchPhase;
  settings: ColorMatchSettings;
  currentRound: number;
  totalRounds: number;
  currentTurnIndex: number;
  currentCard: ColorMatchCard;
  overallAccuracyPct: number;
  lastOutcome: {
    roundNumber: number;
    playerName: string;
    correct: boolean;
    fellForTrap: boolean;
    pointsDelta: number;
    expectedColorId: ColorMatchColorId;
  } | null;
  history: ColorMatchRoundRecord[];
  players: ColorMatchPlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type ColorMatchAction =
  | { type: 'SUBMIT_COLOR'; playerId: string; colorId: ColorMatchColorId }
  | { type: 'REMATCH'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface ColorMatchActionResult {
  state: ColorMatchState;
  ok: boolean;
  error?: string;
}
