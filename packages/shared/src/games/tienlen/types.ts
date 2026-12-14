import type { GameLogEntry } from '../monopoly/types.js';

export type TienLenRankLabel =
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'A'
  | '2';

export type TienLenSuitSymbol = '♠' | '♣' | '♦' | '♥';

export interface TienLenCardInfo {
  id: number;
  rank: number; // 0 (3) .. 11 (A) .. 12 (2)
  suit: number; // 0 (♠) < 1 (♣) < 2 (♦) < 3 (♥)
  rankLabel: TienLenRankLabel;
  suitSymbol: TienLenSuitSymbol;
  label: string;
  isRed: boolean;
  isPig: boolean;
}

export type TienLenComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'four_of_kind'
  | 'double_seq';

export interface TienLenCombo {
  type: TienLenComboType;
  cards: number[]; // sorted ascending by cardId
  length: number;
  maxCardId: number;
  maxRank: number;
  pairCount?: number; // only set for double_seq (3, 4, 5, 6)
  label: string;
}

export type TienLenInstantWinType =
  | 'tu_quy_2'
  | 'sanh_rong'
  | 'nam_doi_thong'
  | 'sau_doi';

export interface TienLenInstantWinInfo {
  playerId: string;
  type: TienLenInstantWinType;
  label: string;
}

export type TienLenSortMode = 'value' | 'groups';

export type TienLenPhase = 'playing' | 'round_over';

export interface TienLenSettings {
  mustIncludeLowestOnFirstTurn: boolean;
  instantWinEnabled: boolean;
}

export const DEFAULT_TIENLEN_SETTINGS: TienLenSettings = {
  mustIncludeLowestOnFirstTurn: true,
  instantWinEnabled: true,
};

export interface TienLenPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface TienLenPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: number[]; // sorted ascending by cardId
  finished: boolean;
  finishRank: number | null; // 1 = Nhất, 2 = Nhì, 3 = Ba, 4 = Bét
}

export interface TienLenRoundResult {
  playerId: string;
  rank: number; // 1..4
  cardsLeft: number;
  deltaScore: number;
  hadThoiHeo: boolean;
}

export interface TienLenState {
  phase: TienLenPhase;
  settings: TienLenSettings;
  players: TienLenPlayer[];
  currentPlayerIndex: number;
  round: number;
  turnCount: number;
  tableCards: number[];
  tableCombo: TienLenCombo | null;
  lastPlayedBy: string | null;
  passedPlayerIds: string[];
  requiredFirstCardId: number | null;
  finishOrder: string[];
  winnerId: string | null;
  previousWinnerId: string | null;
  winReason: string | null;
  instantWin: TienLenInstantWinInfo | null;
  lastBanner: string | null;
  scores: Record<string, number>;
  lastRoundResults: TienLenRoundResult[];
  logs: GameLogEntry[];
}

export type TienLenAction =
  | { type: 'PLAY_CARDS'; playerId: string; cardIds: number[] }
  | { type: 'PASS_TURN'; playerId: string }
  | { type: 'NEXT_ROUND'; playerId: string };

export interface TienLenActionResult {
  state: TienLenState;
  ok: boolean;
  error?: string;
}

export interface TienLenRngProvider {
  rollDie?: () => number;
  nextFloat: () => number; // [0, 1)
  now: () => number;
}
