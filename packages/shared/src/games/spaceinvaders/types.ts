import type { GameLogEntry } from '../monopoly/types.js';

export const SPACE_ARENA_W = 680;
export const SPACE_ARENA_H = 480;
export const SPACE_SHIP_Y = 434;
export const SPACE_SHIP_W = 44;
export const SPACE_SHIP_H = 26;
export const SPACE_ALIEN_ROWS = 4;
export const SPACE_ALIEN_COLS = 8;
export const SPACE_UFO_POINTS = 50;
export const SPACE_WAVE_CLEAR_BONUS = 100;
export const SPACE_TWIN_LASER_SEC = 7;

export type SpaceAlienTier = 0 | 1 | 2;
export type SpaceBotDifficulty = 'easy' | 'normal' | 'hard';
export type SpaceInvadersPhase = 'playing' | 'game_over';

export interface SpaceAlien {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  tier: SpaceAlienTier;
  points: number;
  alive: boolean;
}

export interface SpaceUfo {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  width: number;
  height: number;
}

export interface SpaceShield {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
}

export interface SpaceLaserBolt {
  id: number;
  x: number;
  y: number;
  vy: number;
  fromPlayer: boolean;
  twin: boolean;
}

export interface SpacePowerup {
  id: number;
  x: number;
  y: number;
  vy: number;
  kind: 'twin_laser';
}

export interface SpaceArenaEvent {
  kind:
    | 'alien_hit'
    | 'ufo_hit'
    | 'powerup_catch'
    | 'player_hit'
    | 'wave_clear'
    | 'player_fire';
  x: number;
  y: number;
  color?: string;
  points?: number;
}

export interface SpaceArenaFrame {
  width: number;
  height: number;
  durationSec: number;
  timeLeftSec: number;
  shipX: number;
  shipY: number;
  invulnSec: number;
  twinLaserSec: number;
  fireCooldownSec: number;
  wave: number;
  alienDir: -1 | 1;
  alienAnimPhase: number;
  alienFireCooldownSec: number;
  aliens: SpaceAlien[];
  ufo: SpaceUfo;
  ufoCooldownSec: number;
  shields: SpaceShield[];
  bolts: SpaceLaserBolt[];
  powerups: SpacePowerup[];
  nextEntityId: number;
  score: number;
  aliensDestroyed: number;
  ufosHit: number;
  lives: number;
  finished: boolean;
  events: SpaceArenaEvent[];
}

export interface SpaceStepInput {
  targetShipX?: number;
  moveDir?: -1 | 0 | 1;
  fire?: boolean;
}

export interface SpaceInvadersSettings {
  durationSec: number;
  lives: number;
}

export const DEFAULT_SPACE_INVADERS_SETTINGS: SpaceInvadersSettings = {
  durationSec: 45,
  lives: 3,
};

export interface SpaceInvadersPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  aliensDestroyed: number;
  ufosHit: number;
  wave: number;
  lives: number;
  finished: boolean;
}

export interface SpaceInvadersState {
  phase: SpaceInvadersPhase;
  settings: SpaceInvadersSettings;
  durationSec: number;
  players: SpaceInvadersPlayer[];
  /** Mirrors player scores keyed by playerId for uniform Hub & Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type SpaceInvadersAction =
  | {
      type: 'REPORT_SCORE';
      playerId: string;
      score: number;
      aliensDestroyed?: number;
      ufosHit?: number;
      wave?: number;
      lives?: number;
    }
  | {
      type: 'FINISH_MISSION';
      playerId: string;
      score?: number;
      aliensDestroyed?: number;
      ufosHit?: number;
      wave?: number;
      lives?: number;
    }
  | { type: 'REMATCH'; playerId: string };

export interface SpaceInvadersActionResult {
  state: SpaceInvadersState;
  ok: boolean;
  error?: string;
}
