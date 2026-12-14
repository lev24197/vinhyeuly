import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type BattleshipShipId =
  | 'carrier'
  | 'battleship'
  | 'cruiser'
  | 'submarine'
  | 'destroyer';

export type BattleshipOrientation = 'H' | 'V';

export interface BattleshipShipSpec {
  id: BattleshipShipId;
  name: string;
  length: number;
  emoji: string;
}

export const BATTLESHIP_FLEET: readonly BattleshipShipSpec[] = [
  { id: 'carrier', name: 'Tàu Sân Bay', length: 5, emoji: '🛳️' },
  { id: 'battleship', name: 'Thiết Giáp Hạm', length: 4, emoji: '🚢' },
  { id: 'cruiser', name: 'Tuần Dương Hạm', length: 3, emoji: '⛴️' },
  { id: 'submarine', name: 'Tàu Ngầm', length: 3, emoji: '🚤' },
  { id: 'destroyer', name: 'Tàu Khu Trục', length: 2, emoji: '⛵' },
];

export interface BattleshipPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface BattleshipSettings {
  boardSize: number;
  bonusTurnOnHit: boolean;
}

export const DEFAULT_BATTLESHIP_SETTINGS: BattleshipSettings = {
  boardSize: 10,
  bonusTurnOnHit: true,
};

export interface BattleshipPlacedShip {
  shipId: BattleshipShipId;
  name: string;
  emoji: string;
  length: number;
  row: number;
  col: number;
  orientation: BattleshipOrientation;
  cells: Array<[number, number]>;
  hits: number;
  sunk: boolean;
}

/** 0 = unshot water, 1 = miss (splash), 2 = hit (explosion) */
export type BattleshipShotCell = 0 | 1 | 2;
export type BattleshipShotResult = 'miss' | 'hit';

export interface BattleshipPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  ready: boolean;
  ships: BattleshipPlacedShip[];
  incomingShots: BattleshipShotCell[];
  shotsFired: number;
  hitsLanded: number;
}

export interface BattleshipLastShot {
  shooterId: string;
  targetId: string;
  row: number;
  col: number;
  result: BattleshipShotResult;
  sunkShipId: BattleshipShipId | null;
  sunkShipName: string | null;
}

export type BattleshipPhase = 'setup' | 'battle' | 'game_over';

export interface BattleshipState {
  phase: BattleshipPhase;
  settings: BattleshipSettings;
  players: BattleshipPlayer[];
  currentPlayerIndex: number;
  startingPlayerIndex: number;
  round: number;
  turnCount: number;
  lastShot: BattleshipLastShot | null;
  lastBanner: string | null;
  scores: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  logs: GameLogEntry[];
}

export type BattleshipAction =
  | {
      type: 'PLACE_SHIP';
      playerId: string;
      shipId: BattleshipShipId;
      row: number;
      col: number;
      orientation: BattleshipOrientation;
    }
  | { type: 'RANDOMIZE_FLEET'; playerId: string }
  | { type: 'CONFIRM_READY'; playerId: string }
  | { type: 'FIRE_SHOT'; playerId: string; row: number; col: number }
  | { type: 'REMATCH'; playerId: string };

export interface BattleshipActionResult {
  state: BattleshipState;
  ok: boolean;
  error?: string;
}
