import type { GameLogEntry } from '../monopoly/types.js';

export type TienLenMBRankLabel =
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

export type TienLenMBSuitSymbol = '♠' | '♣' | '♦' | '♥';
export type TienLenMBColor = 'black' | 'red';

export interface TienLenMBCardInfo {
  id: number;
  rank: number; // 0 (3) .. 11 (A) .. 12 (2)
  suit: number; // 0 (♠) < 1 (♣) < 2 (♦) < 3 (♥)
  color: TienLenMBColor;
  rankLabel: TienLenMBRankLabel;
  suitSymbol: TienLenMBSuitSymbol;
  label: string;
  isRed: boolean;
  isPig: boolean;
}

export type TienLenMBComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'four_of_kind'
  | 'double_seq';

export interface TienLenMBCombo {
  type: TienLenMBComboType;
  cards: number[]; // sorted ascending
  length: number;
  maxCardId: number;
  maxRank: number;
  suit: number | null; // exact suit for single & straight
  color: TienLenMBColor | null; // 'red' | 'black' for pair & triple (dominant color)
  label: string;
}

export type TienLenMBInstantWinType = 'tu_quy_2' | 'sanh_rong' | 'sau_doi';

export interface TienLenMBInstantWinInfo {
  playerId: string;
  type: TienLenMBInstantWinType;
  label: string;
}

export type TienLenMBPhase = 'playing' | 'round_over';

export interface TienLenMBSettings {
  mustIncludeLowestOnFirstTurn: boolean;
  instantWinEnabled: boolean;
}

export const DEFAULT_TIENLENMB_SETTINGS: TienLenMBSettings = {
  mustIncludeLowestOnFirstTurn: true,
  instantWinEnabled: true,
};

export interface TienLenMBPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface TienLenMBPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: number[];
  finished: boolean;
  finishRank: number | null;
}

export interface TienLenMBRoundResult {
  playerId: string;
  rank: number;
  cardsLeft: number;
  deltaScore: number;
  hadThoiHeo: boolean;
}

export interface TienLenMBState {
  phase: TienLenMBPhase;
  settings: TienLenMBSettings;
  players: TienLenMBPlayer[];
  currentPlayerIndex: number;
  roundNumber: number;
  turnCount: number;
  tableCards: number[];
  tableCombo: TienLenMBCombo | null;
  lastPlayedBy: string | null;
  passedPlayerIds: string[];
  requiredFirstCardId: number | null;
  finishOrder: string[];
  winnerId: string | null;
  previousWinnerId: string | null;
  winReason: string | null;
  instantWin: TienLenMBInstantWinInfo | null;
  lastBanner: string | null;
  lastEvent: string;
  scores: Record<string, number>;
  lastRoundResults: TienLenMBRoundResult[];
  logs: GameLogEntry[];
}

export type TienLenMBAction =
  | { type: 'play_cards'; playerId: string; cardIds: number[] }
  | { type: 'pass_turn'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface TienLenMBActionResult {
  state: TienLenMBState;
  ok: boolean;
  error?: string;
}

export interface TienLenMBRngProvider {
  rollDie?: () => number;
  nextFloat: () => number;
  now: () => number;
}
