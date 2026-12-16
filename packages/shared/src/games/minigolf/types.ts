import type { GameLogEntry } from '../monopoly/types.js';

export const GOLF_ARENA_W = 680;
export const GOLF_ARENA_H = 440;
export const GOLF_MARGIN = 26;
export const GOLF_BALL_RADIUS = 9;
export const GOLF_CUP_RADIUS = 15;
export const GOLF_MAX_SHOT_SPEED = 780;
export const GOLF_MIN_SHOT_SPEED = 55;
export const GOLF_STOP_SPEED = 14;
export const GOLF_MAX_STROKES_PER_HOLE = 8;
export const GOLF_TOTAL_HOLES = 6;

export type MiniGolfPhase = 'playing' | 'game_over';
export type MiniGolfBotDifficulty = 'easy' | 'normal' | 'hard';
export type GolfCalloutTone = 'gold' | 'emerald' | 'sky' | 'rose';

export interface GolfPoint {
  x: number;
  y: number;
}

export interface GolfRectObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: 'wood' | 'stone';
}

export interface GolfMovingGate {
  x: number;
  y: number;
  w: number;
  h: number;
  axis: 'x' | 'y';
  range: number;
  speed: number;
  phase: number;
}

export interface GolfSandTrap {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export interface GolfBoostPad {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

export interface GolfHoleSpec {
  index: number;
  name: string;
  subtitle: string;
  par: number;
  tee: GolfPoint;
  cup: GolfPoint;
  hintWaypoints: GolfPoint[];
  obstacles: GolfRectObstacle[];
  movingGates: GolfMovingGate[];
  sandTraps: GolfSandTrap[];
  boostPads: GolfBoostPad[];
}

export interface GolfHoleEvent {
  kind: 'putt' | 'bounce' | 'sand' | 'boost' | 'sink' | 'max_strokes';
  x: number;
  y: number;
  label?: string;
  tone?: GolfCalloutTone;
  strokes?: number;
  par?: number;
}

export interface GolfHoleFrame {
  holeIndex: number;
  width: number;
  height: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  moving: boolean;
  strokes: number;
  maxStrokes: number;
  sunk: boolean;
  finished: boolean;
  elapsedSec: number;
  lastShotSpeed: number;
  trail: GolfPoint[];
  events: GolfHoleEvent[];
  resultLabel: string | null;
  resultTone: GolfCalloutTone | null;
}

export interface GolfSuggestedShot {
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  powerRatio: number;
}

export interface MiniGolfSettings {
  totalHoles: number;
  maxStrokesPerHole: number;
}

export const DEFAULT_MINI_GOLF_SETTINGS: MiniGolfSettings = {
  totalHoles: GOLF_TOTAL_HOLES,
  maxStrokesPerHole: GOLF_MAX_STROKES_PER_HOLE,
};

export interface MiniGolfPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  holeStrokes: (number | null)[];
  currentHoleIndex: number;
  totalStrokes: number;
  relativeToPar: number;
  holesInOne: number;
  birdiesOrBetter: number;
  finished: boolean;
}

export interface MiniGolfState {
  phase: MiniGolfPhase;
  settings: MiniGolfSettings;
  totalHoles: number;
  totalPar: number;
  players: MiniGolfPlayer[];
  /** Tracks each player's total strokes (lowest wins across 6 holes). */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type MiniGolfAction =
  | {
      type: 'REPORT_HOLE';
      playerId: string;
      holeIndex: number;
      strokes: number;
    }
  | {
      type: 'FINISH_COURSE';
      playerId: string;
      holeStrokes?: number[];
    }
  | { type: 'REMATCH'; playerId: string };

export interface MiniGolfActionResult {
  state: MiniGolfState;
  ok: boolean;
  error?: string;
}
