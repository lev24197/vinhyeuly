import type { GameLogEntry } from '../monopoly/types.js';

export const TANKS_ARENA_W = 680;
export const TANKS_ARENA_H = 420;
export const TANKS_TERRAIN_COLS = 128;
export const TANKS_GRAVITY = 380;
export const TANKS_WIND_ACCEL_SCALE = 15;
export const TANKS_MIN_WIND = -12;
export const TANKS_MAX_WIND = 12;
export const TANKS_MIN_ANGLE = 10;
export const TANKS_MAX_ANGLE = 85;
export const TANKS_MIN_POWER = 20;
export const TANKS_MAX_POWER = 100;
export const TANKS_MAX_HP = 100;
export const TANKS_TANK_WIDTH = 34;
export const TANKS_TANK_HEIGHT = 20;
export const TANKS_TURRET_LEN = 22;
export const TANKS_MAX_TURNS = 40;

export type Tanks2DPhase = 'playing' | 'game_over';
export type TankSide = 0 | 1;
export type TankWeaponId = 'standard' | 'double' | 'heart_nuke';

export interface TankPoint {
  x: number;
  y: number;
}

export interface TankWeaponSpec {
  id: TankWeaponId;
  name: string;
  shortName: string;
  emoji: string;
  shells: number;
  spreadDeg: number;
  damage: number;
  blastRadius: number;
  craterRadius: number;
  initialAmmo: number | null;
  color: string;
}

export const TANK_WEAPONS: Record<TankWeaponId, TankWeaponSpec> = {
  standard: {
    id: 'standard',
    name: 'Pháo Chuẩn',
    shortName: 'Chuẩn',
    emoji: '💣',
    shells: 1,
    spreadDeg: 0,
    damage: 34,
    blastRadius: 42,
    craterRadius: 24,
    initialAmmo: null,
    color: '#FACC15',
  },
  double: {
    id: 'double',
    name: 'Đạn Đôi',
    shortName: 'Đôi',
    emoji: '🔥',
    shells: 2,
    spreadDeg: 4.5,
    damage: 22,
    blastRadius: 34,
    craterRadius: 18,
    initialAmmo: 2,
    color: '#FB923C',
  },
  heart_nuke: {
    id: 'heart_nuke',
    name: 'Siêu Pháo Tim',
    shortName: 'Pháo Tim',
    emoji: '🌟',
    shells: 1,
    spreadDeg: 0,
    damage: 50,
    blastRadius: 58,
    craterRadius: 38,
    initialAmmo: 1,
    color: '#FB7185',
  },
};

export const TANK_WEAPON_ORDER: readonly TankWeaponId[] = [
  'standard',
  'double',
  'heart_nuke',
];

export interface TankShellDamage {
  playerId: string;
  damage: number;
  direct: boolean;
}

export interface TankShellTrajectory {
  path: TankPoint[];
  impactX: number;
  impactY: number;
  hitType: 'direct' | 'terrain' | 'out_of_bounds';
  craterRadius: number;
  blastRadius: number;
  damages: TankShellDamage[];
}

export interface TankShotOutcome {
  shotId: number;
  shooterId: string;
  weaponId: TankWeaponId;
  angle: number;
  power: number;
  wind: number;
  shells: TankShellTrajectory[];
  totalDamageByPlayer: Record<string, number>;
  hadDirectHit: boolean;
  beforeTerrain: number[];
  updatedTerrain: number[];
  beforeTankY: Record<string, number>;
}

export interface TankSolvedShot {
  angle: number;
  power: number;
  weaponId: TankWeaponId;
  expectedDamage: number;
  previewPath: TankPoint[];
}

export interface Tanks2DSettings {
  maxHp: number;
}

export const DEFAULT_TANKS_2D_SETTINGS: Tanks2DSettings = {
  maxHp: TANKS_MAX_HP,
};

export interface Tanks2DPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: TankSide;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  angle: number;
  power: number;
  selectedWeapon: TankWeaponId;
  ammo: Record<TankWeaponId, number | null>;
  totalDamageDealt: number;
  directHits: number;
  shotsFired: number;
}

export interface Tanks2DState {
  phase: Tanks2DPhase;
  settings: Tanks2DSettings;
  terrain: number[];
  wind: number;
  players: Tanks2DPlayer[];
  currentTurnIndex: number;
  turnNumber: number;
  shotCounter: number;
  lastShot: TankShotOutcome | null;
  /** Tracks cumulative damage dealt per player for Hub/Scoreboard integration. */
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  statusText: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type Tanks2DAction =
  | { type: 'SELECT_WEAPON'; playerId: string; weaponId: TankWeaponId }
  | {
      type: 'FIRE_SHOT';
      playerId: string;
      angle: number;
      power: number;
      weaponId?: TankWeaponId;
    }
  | { type: 'REMATCH'; playerId: string };

export interface Tanks2DActionResult {
  state: Tanks2DState;
  ok: boolean;
  error?: string;
}
