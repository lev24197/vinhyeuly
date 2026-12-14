import type { GameLogEntry } from '../monopoly/types.js';

/** Corner slot on the 15x15 Ludo board (clockwise from Top-Left). */
export type LudoSlot = 0 | 1 | 2 | 3;

export interface LudoSlotMeta {
  slot: LudoSlot;
  name: string;
  accentHex: string;
  pastelBg: string;
  borderHex: string;
  startTrackIndex: number;
  emoji: string;
}

export interface LudoToken {
  /** Token index 0..3 within the player's stable. */
  id: number;
  /**
   * -1 = in yard (chuồng)
   * 0..50 = steps along the 52-tile circular outer track
   * 51..55 = 5 colored home-stretch cells
   * 56 = finished in the center home triangle!
   */
  progress: number;
}

export interface LudoPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  slot: LudoSlot;
  tokens: LudoToken[];
  finishedCount: number;
  kicks: number;
}

export interface LudoSettings {
  /** Number of horses needed to reach center (56) to win the match. */
  tokensToWin: 4 | 2;
  /** Classic Vietnamese Cờ Cá Ngựa allows spawning on 1 OR 6 (true by default). */
  spawnOnOneAndSix: boolean;
}

export const DEFAULT_LUDO_SETTINGS: LudoSettings = {
  tokensToWin: 4,
  spawnOnOneAndSix: true,
};

export type LudoPhase = 'rolling' | 'choosing_move' | 'game_over';

export interface LudoKickedToken {
  playerId: string;
  tokenIndex: number;
}

export interface LudoLastMove {
  playerId: string;
  tokenIndex: number;
  fromProgress: number;
  toProgress: number;
  kicked: LudoKickedToken[];
  finished: boolean;
  timestamp: number;
}

export interface LudoState {
  phase: LudoPhase;
  settings: LudoSettings;
  players: LudoPlayer[];
  currentPlayerIndex: number;
  round: number;
  turnCount: number;
  lastDice: number | null;
  consecutiveSixes: number;
  mustRollAgain: boolean;
  validTokenIndices: number[];
  lastMove: LudoLastMove | null;
  lastBanner: string | null;
  scores: Record<string, number>;
  logs: GameLogEntry[];
  winnerId: string | null;
  winReason: string | null;
}

export type LudoAction =
  | { type: 'ROLL_DICE'; playerId: string }
  | { type: 'MOVE_TOKEN'; playerId: string; tokenIndex: number }
  | { type: 'REMATCH'; playerId: string };

export interface LudoActionResult {
  state: LudoState;
  ok: boolean;
  error?: string;
}
