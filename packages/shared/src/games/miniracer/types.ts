import type { GameLogEntry } from '../monopoly/types.js';

export const RACER_ARENA_W = 680;
export const RACER_ARENA_H = 440;
export const RACER_TRACK_CX = 340;
export const RACER_TRACK_CY = 220;
export const RACER_HALF_STRAIGHT = 140;
export const RACER_CHICANE_DIP = 18;
export const RACER_INNER_RADIUS = 84;
export const RACER_OUTER_RADIUS = 178;
export const RACER_CAR_RADIUS = 11;
export const RACER_START_X = 340;
export const RACER_TOTAL_LAPS = 3;
export const RACER_BASE_TOP_SPEED = 252;
export const RACER_NITRO_BONUS = 108;
export const RACER_BOOST_BONUS = 105;

export type MiniRacerPhase = 'playing' | 'game_over';
export type MiniRacerBotDifficulty = 'easy' | 'normal' | 'hard';

export interface RacerPoint {
  x: number;
  y: number;
}

export interface RacerBoostPad {
  id: number;
  x: number;
  y: number;
  heading: number;
  radius: number;
}

export interface RacerCarState {
  id: string;
  side: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  steerVisual: number;
  nitro: number;
  nitroActive: boolean;
  boostTimerSec: number;
  drifting: boolean;
  speed: number;
  nextCheckpoint: number; // 0..4 (4 = ready to cross Start/Finish!)
  lapsCompleted: number;
  lapTimesMs: number[];
  lastLapStartMs: number;
  bestLapMs: number | null;
  finishMs: number | null;
  finished: boolean;
  boostPadCooldownSec: number;
}

export interface RacerFrameEvent {
  kind: 'boost_pad' | 'wall_scrape' | 'lap_complete' | 'race_finish' | 'nitro_start';
  carId: string;
  x: number;
  y: number;
  lap?: number;
  finishMs?: number;
}

export interface RacerStepInput {
  steer?: -1 | 0 | 1;
  nitro?: boolean;
  speedScale?: number;
}

export interface MiniRacerFrame {
  width: number;
  height: number;
  totalLaps: number;
  elapsedMs: number;
  cars: [RacerCarState, RacerCarState];
  events: RacerFrameEvent[];
}

export interface MiniRacerSettings {
  totalLaps: number;
}

export const DEFAULT_MINI_RACER_SETTINGS: MiniRacerSettings = {
  totalLaps: RACER_TOTAL_LAPS,
};

export interface MiniRacerPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  lapsCompleted: number;
  bestLapMs: number | null;
  finishMs: number | null;
  finished: boolean;
}

export interface MiniRacerState {
  phase: MiniRacerPhase;
  settings: MiniRacerSettings;
  totalLaps: number;
  players: MiniRacerPlayer[];
  /** Tracks laps completed (or elapsed finish ms) keyed by playerId; lowest finishMs wins! */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type MiniRacerAction =
  | {
      type: 'REPORT_LAP';
      playerId: string;
      lapsCompleted: number;
      elapsedMs: number;
      bestLapMs?: number;
    }
  | {
      type: 'FINISH_RACE';
      playerId: string;
      finishMs: number;
      bestLapMs?: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface MiniRacerActionResult {
  state: MiniRacerState;
  ok: boolean;
  error?: string;
}
