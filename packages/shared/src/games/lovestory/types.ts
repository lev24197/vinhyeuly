import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type LoveStoryScenarioId =
  | 'dalat_trip'
  | 'cooking_chaos'
  | 'first_date'
  | 'street_snails'
  | 'flight_delay'
  | 'stray_kitten';

export interface LoveStoryOption {
  id: string;
  label: string;
  emoji: string;
  snippet: string;
  romancePts: number;
  comedyPts: number;
}

export interface LoveStoryChapter {
  chapterIndex: number;
  title: string;
  prompt: string;
  options: [LoveStoryOption, LoveStoryOption, LoveStoryOption, LoveStoryOption];
}

export interface LoveStoryScenario {
  id: LoveStoryScenarioId;
  title: string;
  subtitle: string;
  emoji: string;
  chapters: LoveStoryChapter[];
}

export interface CompiledStoryParagraph {
  chapterIndex: number;
  chapterTitle: string;
  text: string;
  chosenByNames: string[];
  matchedTwists: boolean;
  romanceGain: number;
  comedyGain: number;
}

export interface LoveStorySettings {
  storyId: LoveStoryScenarioId;
}

export const DEFAULT_LOVE_STORY_SETTINGS: LoveStorySettings = {
  storyId: 'dalat_trip',
};

export interface LoveStoryPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface LoveStoryPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  matchedChapters: number;
}

export type LoveStoryPhase = 'choosing' | 'reveal' | 'storybook' | 'game_over';

export interface LoveStoryRatingInfo {
  badge: string;
  emoji: string;
  description: string;
}

export interface LoveStoryState {
  phase: LoveStoryPhase;
  settings: LoveStorySettings;
  storyId: LoveStoryScenarioId;
  storyTitle: string;
  storyEmoji: string;
  chapterIndex: number;
  totalChapters: number;
  currentChapter: LoveStoryChapter;
  submissions: Record<string, string>;
  compiledParagraphs: CompiledStoryParagraph[];
  romanceScore: number;
  comedyScore: number;
  players: LoveStoryPlayer[];
  /** Mirrors player scores keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type LoveStoryAction =
  | { type: 'SUBMIT_TWIST'; playerId: string; optionId: string }
  | { type: 'NEXT_CHAPTER'; playerId: string }
  | { type: 'CHANGE_STORY'; playerId: string; storyId: LoveStoryScenarioId }
  | { type: 'REMATCH'; playerId: string; storyId?: LoveStoryScenarioId }
  | { type: 'reset_game'; playerId: string };

export type LoveStoryActionResult =
  | { ok: true; state: LoveStoryState }
  | { ok: false; error: string };
