import type { GameLogEntry } from '../monopoly/types.js';

export type SamLocRankLabel =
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

export type SamLocSuitSymbol = '♠' | '♣' | '♦' | '♥';

export interface SamLocCardInfo {
  id: number;
  rank: number; // 0 (3) .. 10 (K), 11 (A), 12 (2)
  suit: number; // 0 (♠), 1 (♣), 2 (♦), 3 (♥) — visual only, NO suit hierarchy!
  rankLabel: SamLocRankLabel;
  suitSymbol: SamLocSuitSymbol;
  label: string;
  isRed: boolean;
  isPig: boolean;
}

export type SamLocComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'four_of_kind';

export interface SamLocCombo {
  type: SamLocComboType;
  cards: number[]; // ordered naturally (e.g. A-2-3 displays A, 2, 3)
  length: number;
  compareRank: number; // rank used for strictly-higher-rank comparison (no suit tie-break!)
  label: string;
}

export type SamLocInstantWinType =
  | 'tu_quy_2'
  | 'sanh_10'
  | 'dong_mau'
  | 'nam_doi';

export interface SamLocInstantWinInfo {
  playerId: string;
  type: SamLocInstantWinType;
  label: string;
}

export type SamLocSortMode = 'value' | 'groups';

export type SamLocPhase = 'bao_sam' | 'playing' | 'round_over';

export interface SamLocSettings {
  mustIncludeLowestOnFirstTurn: boolean;
  instantWinEnabled: boolean;
}

export const DEFAULT_SAMLOC_SETTINGS: SamLocSettings = {
  mustIncludeLowestOnFirstTurn: true,
  instantWinEnabled: true,
};

export interface SamLocPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface SamLocPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: number[]; // 10 cards dealt, sorted ascending by cardId
  baoOneCard: boolean; // true when player drops to 1 card ("Báo 1 lá")
}

export interface SamLocRoundResult {
  playerId: string;
  rank: number; // 1 = winner, 2+ = losers
  cardsLeft: number;
  deltaScore: number;
  hadThoiHeo: boolean;
  denSam: boolean;
}

export interface SamLocState {
  phase: SamLocPhase;
  settings: SamLocSettings;
  players: SamLocPlayer[];
  currentPlayerIndex: number;
  starterPlayerIndex: number;
  round: number;
  turnCount: number;
  samDecidedPlayerIds: string[];
  samDeclarerId: string | null;
  tableCards: number[];
  tableCombo: SamLocCombo | null;
  lastPlayedBy: string | null;
  passedPlayerIds: string[];
  requiredFirstCardId: number | null;
  winnerId: string | null;
  previousWinnerId: string | null;
  winReason: string | null;
  instantWin: SamLocInstantWinInfo | null;
  lastBanner: string | null;
  scores: Record<string, number>;
  lastRoundResults: SamLocRoundResult[];
  logs: GameLogEntry[];
}

export type SamLocAction =
  | { type: 'DECLARE_SAM'; playerId: string }
  | { type: 'SKIP_SAM'; playerId: string }
  | { type: 'PLAY_CARDS'; playerId: string; cardIds: number[] }
  | { type: 'PASS_TURN'; playerId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface SamLocActionResult {
  state: SamLocState;
  ok: boolean;
  error?: string;
}

export interface SamLocRngProvider {
  rollDie?: () => number;
  nextFloat: () => number;
  now: () => number;
}
