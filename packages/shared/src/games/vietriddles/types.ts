import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type VietRiddlesPack = 'mix' | 'folk' | 'food' | 'animals' | 'trick';

export type VietRiddlesPromptPack = Exclude<VietRiddlesPack, 'mix'>;

export type VietRiddlesPhase = 'playing' | 'game_over';

export interface VietRiddlesSettings {
  totalRounds: number;
  pack: VietRiddlesPack;
}

export const DEFAULT_VIET_RIDDLES_SETTINGS: VietRiddlesSettings = {
  totalRounds: 8,
  pack: 'mix',
};

export interface VietRiddleEntry {
  id: string;
  pack: VietRiddlesPromptPack;
  question: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
  emoji: string;
}

export interface VietRiddlesPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface VietRiddlesPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  bestStreak: number;
}

export interface VietRiddlesRoundRecord {
  roundNumber: number;
  riddleId: string;
  pack: VietRiddlesPromptPack;
  question: string;
  emoji: string;
  answerLabel: string;
  explanation: string;
  playerId: string;
  playerName: string;
  chosenIndex: number;
  correct: boolean;
  usedFiftyFifty: boolean;
  pointsAwarded: number;
}

export interface VietRiddlesState {
  phase: VietRiddlesPhase;
  settings: VietRiddlesSettings;
  pack: VietRiddlesPack;
  currentRound: number;
  totalRounds: number;
  currentTurnIndex: number;
  currentRiddle: VietRiddleEntry;
  eliminatedIndices: number[];
  fiftyFiftyUsedThisRound: boolean;
  pendingLifelineDebt: number;
  usedRiddleIds: string[];
  lastOutcome: VietRiddlesRoundRecord | null;
  history: VietRiddlesRoundRecord[];
  players: VietRiddlesPlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type VietRiddlesAction =
  | { type: 'SUBMIT_ANSWER'; playerId: string; optionIndex: 0 | 1 | 2 | 3 }
  | { type: 'USE_FIFTY_FIFTY'; playerId: string }
  | { type: 'CHANGE_PACK'; playerId: string; pack: VietRiddlesPack }
  | { type: 'REMATCH'; playerId: string; pack?: VietRiddlesPack }
  | { type: 'reset_game'; playerId: string };

export interface VietRiddlesActionResult {
  state: VietRiddlesState;
  ok: boolean;
  error?: string;
}
