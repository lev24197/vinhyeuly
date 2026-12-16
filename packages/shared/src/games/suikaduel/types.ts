import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export interface SuikaCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export type SuikaFruitTier = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface SuikaFruitTierDef {
  tier: SuikaFruitTier;
  emoji: string;
  name: string;
  radius: number;
  points: number;
  colorLight: string;
  colorMid: string;
  colorDark: string;
  rimColor: string;
  mass: number;
}

export const SUIKA_MAX_TIER: SuikaFruitTier = 8;
export const SUIKA_SPAWN_MAX_TIER: SuikaFruitTier = 4;

export const SUIKA_BOX_WIDTH = 300;
export const SUIKA_BOX_HEIGHT = 380;
export const SUIKA_DANGER_Y = 66;
export const SUIKA_DROP_Y = 28;
export const SUIKA_OVERFLOW_GRACE_AGE = 1.25;
export const SUIKA_OVERFLOW_LIMIT_SECONDS = 1.5;

export const SUIKA_FRUIT_TIERS: readonly SuikaFruitTierDef[] = [
  {
    tier: 0,
    emoji: '🍒',
    name: 'Cherry',
    radius: 15,
    points: 4,
    colorLight: '#FDA4AF',
    colorMid: '#E11D48',
    colorDark: '#881337',
    rimColor: '#FFE4E6',
    mass: 1.0,
  },
  {
    tier: 1,
    emoji: '🍓',
    name: 'Dâu',
    radius: 20,
    points: 10,
    colorLight: '#FCA5A5',
    colorMid: '#EF4444',
    colorDark: '#991B1B',
    rimColor: '#FEE2E2',
    mass: 1.45,
  },
  {
    tier: 2,
    emoji: '🍇',
    name: 'Nho',
    radius: 26,
    points: 20,
    colorLight: '#E9D5FF',
    colorMid: '#9333EA',
    colorDark: '#581C87',
    rimColor: '#F3E8FF',
    mass: 2.05,
  },
  {
    tier: 3,
    emoji: '🍊',
    name: 'Cam',
    radius: 32,
    points: 36,
    colorLight: '#FED7AA',
    colorMid: '#F97316',
    colorDark: '#9A3412',
    rimColor: '#FFEDD5',
    mass: 2.8,
  },
  {
    tier: 4,
    emoji: '🍑',
    name: 'Đào',
    radius: 39,
    points: 60,
    colorLight: '#FBCFE8',
    colorMid: '#FB7185',
    colorDark: '#BE185D',
    rimColor: '#FCE7F3',
    mass: 3.7,
  },
  {
    tier: 5,
    emoji: '🍎',
    name: 'Táo',
    radius: 46,
    points: 96,
    colorLight: '#FECACA',
    colorMid: '#DC2626',
    colorDark: '#7F1D1D',
    rimColor: '#FEF2F2',
    mass: 4.8,
  },
  {
    tier: 6,
    emoji: '🍐',
    name: 'Lê',
    radius: 54,
    points: 145,
    colorLight: '#ECFCCB',
    colorMid: '#84CC16',
    colorDark: '#3F6212',
    rimColor: '#F7FEE7',
    mass: 6.1,
  },
  {
    tier: 7,
    emoji: '🍍',
    name: 'Dứa',
    radius: 63,
    points: 220,
    colorLight: '#FEF08A',
    colorMid: '#EAB308',
    colorDark: '#854D0E',
    rimColor: '#FEF9C3',
    mass: 7.6,
  },
  {
    tier: 8,
    emoji: '🍉',
    name: 'Dưa Hấu',
    radius: 74,
    points: 400,
    colorLight: '#86EFAC',
    colorMid: '#16A34A',
    colorDark: '#14532D',
    rimColor: '#DCFCE7',
    mass: 9.5,
  },
] as const;

export interface SuikaDuelSettings {
  targetScore: number;
  targetWins: number;
}

export const DEFAULT_SUIKA_DUEL_SETTINGS: SuikaDuelSettings = {
  targetScore: 1500,
  targetWins: 2,
};

export interface SuikaFruitBody {
  id: number;
  tier: SuikaFruitTier;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  angularVelocity: number;
  age: number;
}

export interface SuikaMergeEvent {
  x: number;
  y: number;
  fromTier: SuikaFruitTier;
  resultTier: SuikaFruitTier | null;
  points: number;
  isDoubleWatermelon: boolean;
  newBodyId: number | null;
}

export interface SuikaBoxFrame {
  width: number;
  height: number;
  dangerY: number;
  bodies: SuikaFruitBody[];
  nextBodyId: number;
  score: number;
  merges: number;
  highestTier: SuikaFruitTier;
  watermelons: number;
  overflowTimer: number;
  overflowDanger: boolean;
  overflowed: boolean;
  elapsed: number;
}

export interface SuikaStepResult {
  frame: SuikaBoxFrame;
  merges: SuikaMergeEvent[];
  scoreGained: number;
  newlyOverflowed: boolean;
}

export interface SuikaDuelPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  wins: number;
  highestTier: SuikaFruitTier;
  merges: number;
  watermelons: number;
  alive: boolean;
}

export type SuikaDuelPhase = 'playing' | 'round_over' | 'game_over';

export interface SuikaDuelEvent {
  type: 'merge' | 'watermelon' | 'overflow' | 'round_win' | 'rematch';
  actorId: string;
  mergedTier?: SuikaFruitTier;
  chainCount?: number;
  points?: number;
  timestamp: number;
}

export interface SuikaDuelState {
  phase: SuikaDuelPhase;
  settings: SuikaDuelSettings;
  players: SuikaDuelPlayer[];
  scores: Record<string, number>;
  roundNumber: number;
  roundWinnerId: string | null;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: SuikaDuelEvent | null;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type SuikaDuelAction =
  | {
      type: 'REPORT_MERGE';
      playerId: string;
      mergedTier: SuikaFruitTier;
      chainCount?: number;
      points?: number;
      highestTier?: SuikaFruitTier;
      createdWatermelon?: boolean;
    }
  | {
      type: 'PLAYER_OVERFLOW';
      playerId: string;
    }
  | {
      type: 'NEXT_ROUND';
      playerId: string;
    }
  | {
      type: 'REMATCH';
      playerId: string;
    }
  | {
      type: 'next_round';
      playerId?: string;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface SuikaDuelActionResult {
  ok: boolean;
  state: SuikaDuelState;
  error?: string;
}
