import type { GameLogEntry } from '../monopoly/types.js';

export const CATCHER_ARENA_W = 680;
export const CATCHER_ARENA_H = 480;
export const CATCHER_BASKET_Y = 430;
export const CATCHER_BASKET_W = 108;
export const CATCHER_BASKET_H = 38;
export const CATCHER_FEVER_THRESHOLD_SEC = 12;

export type CatchItemKind = 'strawberry' | 'cupcake' | 'golden_heart' | 'bomb';
export type CatcherBotDifficulty = 'easy' | 'normal' | 'hard';
export type HeartCatcherPhase = 'playing' | 'game_over';

export interface CatchFallingItem {
  id: number;
  kind: CatchItemKind;
  x: number;
  y: number;
  vy: number;
  radius: number;
  wobblePhase: number;
}

export interface CatchArenaEvent {
  kind: 'catch_treat' | 'catch_golden' | 'catch_bomb';
  x: number;
  y: number;
  itemKind: CatchItemKind;
  points: number;
}

export interface CatcherArenaFrame {
  width: number;
  height: number;
  durationSec: number;
  timeLeftSec: number;
  feverActive: boolean;
  basketX: number;
  basketY: number;
  basketWidth: number;
  basketHeight: number;
  items: CatchFallingItem[];
  nextItemId: number;
  spawnCooldownSec: number;
  score: number;
  caught: number;
  goldenHearts: number;
  bombsHit: number;
  combo: number;
  maxCombo: number;
  finished: boolean;
  events: CatchArenaEvent[];
}

export interface CatcherStepInput {
  targetBasketX?: number;
  moveDir?: -1 | 0 | 1;
}

export interface HeartCatcherSettings {
  durationSec: number;
}

export const DEFAULT_HEART_CATCHER_SETTINGS: HeartCatcherSettings = {
  durationSec: 45,
};

export interface HeartCatcherPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  caught: number;
  goldenHearts: number;
  bombsHit: number;
  maxCombo: number;
  finished: boolean;
}

export interface HeartCatcherState {
  phase: HeartCatcherPhase;
  settings: HeartCatcherSettings;
  durationSec: number;
  players: HeartCatcherPlayer[];
  /** Mirrors player scores keyed by playerId for uniform Hub & Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type HeartCatcherAction =
  | {
      type: 'REPORT_SCORE';
      playerId: string;
      score: number;
      caught?: number;
      goldenHearts?: number;
      bombsHit?: number;
      maxCombo?: number;
    }
  | {
      type: 'FINISH_ROUND';
      playerId: string;
      score?: number;
      caught?: number;
      goldenHearts?: number;
      bombsHit?: number;
      maxCombo?: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface HeartCatcherActionResult {
  state: HeartCatcherState;
  ok: boolean;
  error?: string;
}
