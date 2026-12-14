import type { GameLogEntry } from '../monopoly/types.js';

/** 0: Bầu, 1: Cua, 2: Tôm, 3: Cá, 4: Gà, 5: Nai */
export type BauCuaSymbol = 0 | 1 | 2 | 3 | 4 | 5;

export interface BauCuaSymbolMeta {
  id: BauCuaSymbol;
  name: string;
  emoji: string;
  accentHex: string;
  bgHex: string;
}

export const BAUCUA_SYMBOLS: readonly BauCuaSymbolMeta[] = [
  { id: 0, name: 'Bầu', emoji: '🍈', accentHex: '#10B981', bgHex: '#D1FAE5' },
  { id: 1, name: 'Cua', emoji: '🦀', accentHex: '#EF4444', bgHex: '#FEE2E2' },
  { id: 2, name: 'Tôm', emoji: '🦐', accentHex: '#F97316', bgHex: '#FFEDD5' },
  { id: 3, name: 'Cá', emoji: '🐟', accentHex: '#3B82F6', bgHex: '#DBEAFE' },
  { id: 4, name: 'Gà', emoji: '🐓', accentHex: '#F59E0B', bgHex: '#FEF3C7' },
  { id: 5, name: 'Nai', emoji: '🦌', accentHex: '#A855F7', bgHex: '#F3E8FF' },
] as const;

export const BAUCUA_BET_CHIPS = [20, 50, 100, 200] as const;

export interface BauCuaSettings {
  startingChips: number;
  minBet: number;
  maxBetPerDoor: number;
}

export const DEFAULT_BAUCUA_SETTINGS: BauCuaSettings = {
  startingChips: 1000,
  minBet: 20,
  maxBetPerDoor: 500,
};

export type BauCuaPhase = 'betting' | 'round_over';

export interface BauCuaPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  chips: number;
  bets: Record<BauCuaSymbol, number>;
  ready: boolean;
  lastDelta: number;
}

export interface BauCuaSettlement {
  playerId: string;
  playerName: string;
  totalStaked: number;
  totalReturn: number;
  netDelta: number;
  matchedHits: number;
}

export interface BauCuaHistoryEntry {
  roundNumber: number;
  dice: [BauCuaSymbol, BauCuaSymbol, BauCuaSymbol];
}

export interface BauCuaState {
  phase: BauCuaPhase;
  settings: BauCuaSettings;
  players: BauCuaPlayer[];
  roundNumber: number;
  lastDice: [BauCuaSymbol, BauCuaSymbol, BauCuaSymbol] | null;
  settlements: BauCuaSettlement[];
  history: BauCuaHistoryEntry[];
  scores: Record<string, number>;
  winnerId: string | null;
  lastEvent: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
}

export type BauCuaAction =
  | { type: 'place_bet'; playerId: string; symbol: BauCuaSymbol; amount: number }
  | { type: 'clear_bets'; playerId: string }
  | { type: 'ready_roll'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface BauCuaActionResult {
  state: BauCuaState;
  ok: boolean;
  error?: string;
}
