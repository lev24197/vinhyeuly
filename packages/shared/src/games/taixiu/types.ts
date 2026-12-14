import type { GameLogEntry } from '../monopoly/types.js';

export type TaiXiuBetOption = 'tai' | 'xiu' | 'chan' | 'le' | 'triple';
export type TaiXiuOutcomeKind = 'tai' | 'xiu' | 'triple';

export interface TaiXiuBetOptionMeta {
  id: TaiXiuBetOption;
  name: string;
  subtitle: string;
  payoutMultiplier: number; // profit multiplier on win (1 = 1:1, 10 = 10:1)
  accentHex: string;
}

export const TAIXIU_BET_OPTIONS: readonly TaiXiuBetOptionMeta[] = [
  { id: 'xiu', name: 'Xỉu', subtitle: '4 – 10 điểm (×1)', payoutMultiplier: 1, accentHex: '#3B82F6' },
  { id: 'tai', name: 'Tài', subtitle: '11 – 17 điểm (×1)', payoutMultiplier: 1, accentHex: '#EF4444' },
  { id: 'chan', name: 'Chẵn', subtitle: 'Tổng chẵn (×1)', payoutMultiplier: 1, accentHex: '#10B981' },
  { id: 'le', name: 'Lẻ', subtitle: 'Tổng lẻ (×1)', payoutMultiplier: 1, accentHex: '#F97316' },
  {
    id: 'triple',
    name: 'Bộ Ba Đồng Nhất',
    subtitle: '3 mặt giống nhau (×10)',
    payoutMultiplier: 10,
    accentHex: '#F59E0B',
  },
] as const;

export const TAIXIU_BET_CHIPS = [20, 50, 100, 200] as const;

export interface TaiXiuSettings {
  startingChips: number;
  minBet: number;
  maxBetPerOption: number;
}

export const DEFAULT_TAIXIU_SETTINGS: TaiXiuSettings = {
  startingChips: 1000,
  minBet: 20,
  maxBetPerOption: 500,
};

export type TaiXiuPhase = 'betting' | 'round_over';

export interface TaiXiuPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  chips: number;
  bets: Record<TaiXiuBetOption, number>;
  ready: boolean;
  lastDelta: number;
}

export interface TaiXiuSettlement {
  playerId: string;
  playerName: string;
  totalStaked: number;
  totalReturn: number;
  netDelta: number;
}

export interface TaiXiuHistoryEntry {
  roundNumber: number;
  dice: [number, number, number];
  sum: number;
  result: TaiXiuOutcomeKind;
}

export interface TaiXiuState {
  phase: TaiXiuPhase;
  settings: TaiXiuSettings;
  players: TaiXiuPlayer[];
  roundNumber: number;
  lastDice: [number, number, number] | null;
  lastSum: number | null;
  lastResult: TaiXiuOutcomeKind | null;
  winningOptions: TaiXiuBetOption[];
  settlements: TaiXiuSettlement[];
  history: TaiXiuHistoryEntry[];
  scores: Record<string, number>;
  winnerId: string | null;
  lastEvent: string;
  lastBanner: string | null;
  logs: GameLogEntry[];
}

export type TaiXiuAction =
  | { type: 'place_bet'; playerId: string; option: TaiXiuBetOption; amount: number }
  | { type: 'clear_bets'; playerId: string }
  | { type: 'ready_roll'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface TaiXiuActionResult {
  state: TaiXiuState;
  ok: boolean;
  error?: string;
}
