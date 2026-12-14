import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type BilliardsBallGroup = 'cue' | 'solid' | 'stripe' | 'eight';
export type BilliardsPlayerGroup = 'solid' | 'stripe' | null;

export interface BilliardsBall {
  id: number; // 0=cue, 1..7=solid, 8=eight, 9..15=stripe
  group: BilliardsBallGroup;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
}

export interface BilliardsShotSummary {
  shooterId: string;
  angleRad: number;
  power: number;
  pocketedIds: number[];
  firstHitBallId: number | null;
  cueScratched: boolean;
  foulReason: string | null;
  cuePath: Array<{ x: number; y: number }>;
}

export interface BilliardsPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface BilliardsPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  group: BilliardsPlayerGroup;
  pocketedCount: number;
}

export interface BilliardsSettings {
  tableWidth: number;
  tableHeight: number;
}

export const DEFAULT_BILLIARDS_SETTINGS: BilliardsSettings = {
  tableWidth: 1000,
  tableHeight: 500,
};

export type BilliardsPhase = 'aiming' | 'ball_in_hand' | 'game_over';

export interface BilliardsState {
  phase: BilliardsPhase;
  settings: BilliardsSettings;
  players: BilliardsPlayer[];
  balls: BilliardsBall[];
  currentPlayerIndex: number;
  startingPlayerIndex: number;
  shotCount: number;
  lastShot: BilliardsShotSummary | null;
  scores: Record<string, number>;
  roundNumber: number;
  winnerId: string | null;
  winReason: string | null;
  lastEvent: string;
  logs: GameLogEntry[];
}

export type BilliardsAction =
  | { type: 'shoot'; playerId: string; angleRad: number; power: number }
  | { type: 'place_cue'; playerId: string; x: number; y: number }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface BilliardsActionResult {
  state: BilliardsState;
  ok: boolean;
  error?: string;
}
