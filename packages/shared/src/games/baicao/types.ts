import type { GameLogEntry } from '../monopoly/types.js';

export type BaiCaoMode = 'rua' | 'cai';
export type BaiCaoPhase = 'betting' | 'peeling' | 'showdown';
export type BaiCaoHandTier = 'sap' | 'ba_tay' | 'diem';

export const BAICAO_BET_PRESETS = [20, 50, 100, 200] as const;

export interface BaiCaoSettings {
  /** 'rua' = Cào Rùa (shared pot sweep), 'cai' = Cào Cái (rotating Nhà Cái 1v1). */
  mode: BaiCaoMode;
  startingChips: number;
  ante: number;
}

export const DEFAULT_BAICAO_SETTINGS: BaiCaoSettings = {
  mode: 'rua',
  startingChips: 1000,
  ante: 50,
};

export interface BaiCaoCard {
  id: string;
  /** 0 = 2, 1 = 3, ..., 8 = 10, 9 = J, 10 = Q, 11 = K, 12 = A */
  rank: number;
  /** 0 = ♠, 1 = ♣, 2 = ♦, 3 = ♥ */
  suit: number;
}

export interface BaiCaoHandEval {
  tier: BaiCaoHandTier;
  points: number;
  multiplier: 1 | 2 | 3;
  label: string;
  tieBreakValues: number[];
}

export interface BaiCaoPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  chips: number;
  bet: number;
  hasPlacedBet: boolean;
  hand: BaiCaoCard[];
  revealedIndices: number[];
  revealedCount: number;
  handEval: BaiCaoHandEval;
}

export interface BaiCaoSettlementEntry {
  playerId: string;
  playerName: string;
  delta: number;
  handLabel: string;
  outcomeText: string;
  isWinner: boolean;
}

export interface BaiCaoState {
  phase: BaiCaoPhase;
  settings: BaiCaoSettings;
  players: BaiCaoPlayer[];
  dealerIndex: number;
  handNumber: number;
  pot: number;
  settlements: BaiCaoSettlementEntry[];
  winnerId: string | null;
  winnerIds: string[];
  winReason: string | null;
  lastBanner: string | null;
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type BaiCaoAction =
  | { type: 'PLACE_BET'; playerId: string; amount: number }
  | { type: 'REVEAL_CARD'; playerId: string; cardIndex?: number }
  | { type: 'REVEAL_ALL'; playerId: string }
  | { type: 'NEXT_HAND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface BaiCaoActionResult {
  state: BaiCaoState;
  ok: boolean;
  error?: string;
}
