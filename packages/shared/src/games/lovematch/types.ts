export type LoveMatchPack = 'mix' | 'romantic' | 'funny' | 'deep';

export type LoveMatchPromptPack = 'romantic' | 'funny' | 'deep';

export type LoveMatchMode = 'who_more' | 'guess_partner';

export type LoveMatchPhase = 'answering' | 'reveal' | 'game_over';

export interface LoveMatchSettings {
  totalRounds: number;
  pack: LoveMatchPack;
}

export const DEFAULT_LOVE_MATCH_SETTINGS: LoveMatchSettings = {
  totalRounds: 8,
  pack: 'mix',
};

export interface LoveMatchPrompt {
  id: string;
  mode: LoveMatchMode;
  pack: LoveMatchPromptPack;
  question: string;
  options: string[];
}

export interface LoveMatchPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface LoveMatchPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  matchedCount: number;
}

export interface LoveMatchRoundRecord {
  roundNumber: number;
  promptId: string;
  mode: LoveMatchMode;
  pack: LoveMatchPromptPack;
  question: string;
  options: string[];
  submissions: Record<string, number>;
  matched: boolean;
  pointsAwarded: number;
}

export interface LoveMatchRankInfo {
  title: string;
  emoji: string;
  description: string;
}

export interface LoveMatchState {
  phase: LoveMatchPhase;
  settings: LoveMatchSettings;
  players: LoveMatchPlayer[];
  currentRound: number;
  roundNumber: number;
  totalRounds: number;
  currentPrompt: LoveMatchPrompt;
  submissions: Record<string, number>;
  matchedRounds: number;
  compatibilityPct: number;
  streak: number;
  bestStreak: number;
  lastMatched: boolean | null;
  lastPointsAwarded: number;
  usedPromptIds: string[];
  history: LoveMatchRoundRecord[];
  winnerId: string | null;
  statusText: string;
  lastEvent: string;
  compatibilityRank: LoveMatchRankInfo | null;
  roundWins: Record<string, number>;
}

export type LoveMatchAction =
  | { type: 'SUBMIT_CHOICE'; playerId: string; optionIndex: number }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface LoveMatchActionResult {
  state: LoveMatchState;
  ok: boolean;
  error?: string;
}

export interface LoveMatchRng {
  nextFloat: () => number;
  now: () => number;
}
