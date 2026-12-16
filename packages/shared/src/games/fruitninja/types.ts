import type { GameLogEntry } from '../monopoly/types.js';

export const FRUIT_ARENA_W = 680;
export const FRUIT_ARENA_H = 440;
export const FRUIT_GRAVITY = 560;
export const FRUIT_DURATION_SEC = 45;
export const FRUIT_LIVES = 3;
export const FRUIT_BASE_POINTS = 10;
export const FRUIT_GOLDEN_POINTS = 30;
export const FRUIT_COMBO_MIN = 3;

export type FruitKind =
  | 'watermelon'
  | 'orange'
  | 'lemon'
  | 'strawberry'
  | 'pineapple'
  | 'peach'
  | 'golden_star'
  | 'bomb';

export type EdibleFruitKind = Exclude<FruitKind, 'bomb'>;
export type FruitNinjaPhase = 'playing' | 'game_over';
export type FruitBotDifficulty = 'easy' | 'normal' | 'hard';

export const FRUIT_KIND_COLORS: Record<FruitKind, string> = {
  watermelon: '#FB7185',
  orange: '#FB923C',
  lemon: '#FACC15',
  strawberry: '#F43F5E',
  pineapple: '#FDE047',
  peach: '#FDA4AF',
  golden_star: '#FEF08A',
  bomb: '#334155',
};

export interface FruitBody {
  id: number;
  kind: FruitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  vRot: number;
  points: number;
  sliced: boolean;
}

export interface FruitHalf {
  id: number;
  kind: EdibleFruitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  vRot: number;
  side: -1 | 1;
  cutAngle: number;
  life: number;
}

export interface FruitJuiceDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FruitArenaEvent {
  kind: 'slice_fruit' | 'slice_golden' | 'combo' | 'slice_bomb';
  x: number;
  y: number;
  color: string;
  points?: number;
  comboCount?: number;
  fruitKind?: FruitKind;
}

export interface FruitBladeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface FruitArenaFrame {
  width: number;
  height: number;
  durationSec: number;
  timeLeftSec: number;
  fruits: FruitBody[];
  halves: FruitHalf[];
  juice: FruitJuiceDrop[];
  nextEntityId: number;
  waveCooldownSec: number;
  waveCount: number;
  score: number;
  slicedCount: number;
  goldenCount: number;
  maxCombo: number;
  bombsHit: number;
  lives: number;
  finished: boolean;
  sweepComboCount: number;
  sweepWindowSec: number;
  sweepLastX: number;
  sweepLastY: number;
  events: FruitArenaEvent[];
}

export interface FruitNinjaSettings {
  durationSec: number;
  lives: number;
}

export const DEFAULT_FRUIT_NINJA_SETTINGS: FruitNinjaSettings = {
  durationSec: FRUIT_DURATION_SEC,
  lives: FRUIT_LIVES,
};

export interface FruitNinjaPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  slicedCount: number;
  goldenCount: number;
  maxCombo: number;
  bombsHit: number;
  lives: number;
  finished: boolean;
}

export interface FruitNinjaState {
  phase: FruitNinjaPhase;
  settings: FruitNinjaSettings;
  durationSec: number;
  players: FruitNinjaPlayer[];
  /** Mirrors player scores keyed by playerId for uniform Hub & Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type FruitNinjaAction =
  | {
      type: 'REPORT_SCORE';
      playerId: string;
      score: number;
      slicedCount?: number;
      goldenCount?: number;
      maxCombo?: number;
      bombsHit?: number;
      lives?: number;
    }
  | {
      type: 'FINISH_RUN';
      playerId: string;
      score?: number;
      slicedCount?: number;
      goldenCount?: number;
      maxCombo?: number;
      bombsHit?: number;
      lives?: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface FruitNinjaActionResult {
  state: FruitNinjaState;
  ok: boolean;
  error?: string;
}
