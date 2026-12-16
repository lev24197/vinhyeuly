import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type ThisOrThatPack = 'mix' | 'love' | 'food' | 'travel' | 'funny';

export type ThisOrThatPromptPack = Exclude<ThisOrThatPack, 'mix'>;

export type ThisOrThatSide = 'A' | 'B';

export type ThisOrThatPhase = 'choosing' | 'reveal' | 'game_over';

export interface ThisOrThatSettings {
  totalRounds: number;
  pack: ThisOrThatPack;
}

export const DEFAULT_THIS_OR_THAT_SETTINGS: ThisOrThatSettings = {
  totalRounds: 8,
  pack: 'mix',
};

export interface ThisOrThatOption {
  label: string;
  emoji: string;
}

export interface ThisOrThatPrompt {
  id: string;
  pack: ThisOrThatPromptPack;
  title: string;
  optionA: ThisOrThatOption;
  optionB: ThisOrThatOption;
}

export interface ThisOrThatPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface ThisOrThatPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  matchedCount: number;
}

export interface ThisOrThatRoundRecord {
  roundNumber: number;
  promptId: string;
  pack: ThisOrThatPromptPack;
  title: string;
  optionA: ThisOrThatOption;
  optionB: ThisOrThatOption;
  submissions: Record<string, ThisOrThatSide>;
  matched: boolean;
  pointsAwarded: number;
}

export interface ThisOrThatRankInfo {
  title: string;
  emoji: string;
  description: string;
}

export interface ThisOrThatState {
  phase: ThisOrThatPhase;
  settings: ThisOrThatSettings;
  pack: ThisOrThatPack;
  currentRound: number;
  totalRounds: number;
  currentPrompt: ThisOrThatPrompt;
  submissions: Record<string, ThisOrThatSide>;
  sameChoicesCount: number;
  syncPct: number;
  streak: number;
  bestStreak: number;
  lastMatched: boolean | null;
  lastPointsAwarded: number;
  usedPromptIds: string[];
  history: ThisOrThatRoundRecord[];
  players: ThisOrThatPlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  syncRank: ThisOrThatRankInfo | null;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type ThisOrThatAction =
  | { type: 'SUBMIT_SIDE'; playerId: string; side: ThisOrThatSide }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'CHANGE_PACK'; playerId: string; pack: ThisOrThatPack }
  | { type: 'REMATCH'; playerId: string; pack?: ThisOrThatPack }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface ThisOrThatActionResult {
  state: ThisOrThatState;
  ok: boolean;
  error?: string;
}
