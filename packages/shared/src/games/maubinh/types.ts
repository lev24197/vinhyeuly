import type { GameLogEntry } from '../monopoly/types.js';

export type MauBinhRankLabel =
  | '2'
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
  | 'A';

export type MauBinhSuitSymbol = '♠' | '♣' | '♦' | '♥';

export interface MauBinhCardInfo {
  id: number;
  rank: number; // 0 (2) .. 11 (K), 12 (A)
  suit: number; // 0 (♠), 1 (♣), 2 (♦), 3 (♥)
  rankLabel: MauBinhRankLabel;
  suitSymbol: MauBinhSuitSymbol;
  label: string;
  isRed: boolean;
}

export type MauBinhHandCategory =
  | 'high_card'
  | 'one_pair'
  | 'two_pair'
  | 'three_of_kind'
  | 'straight'
  | 'flush'
  | 'full_house'
  | 'four_of_kind'
  | 'straight_flush';

export interface MauBinhHandEval {
  category: MauBinhHandCategory;
  tier: number; // 0..8
  tiebreakers: number[]; // descending comparison ranks
  label: string;
}

export type MauBinhNaturalType =
  | 'sanh_rong'
  | 'sau_doi'
  | 'ba_thung'
  | 'ba_sanh';

export interface MauBinhNaturalInfo {
  type: MauBinhNaturalType;
  label: string;
  bonusChi: number;
}

export interface MauBinhArrangement {
  front: number[]; // 3 cards (Chi Đầu)
  middle: number[]; // 5 cards (Chi Giữa)
  back: number[]; // 5 cards (Chi Cuối)
}

export interface MauBinhArrangementEval {
  front: MauBinhHandEval;
  middle: MauBinhHandEval;
  back: MauBinhHandEval;
  isBinhLung: boolean;
  natural: MauBinhNaturalInfo | null;
}

export type MauBinhPhase = 'arranging' | 'showdown';

export interface MauBinhSettings {
  naturalEnabled: boolean;
}

export const DEFAULT_MAUBINH_SETTINGS: MauBinhSettings = {
  naturalEnabled: true,
};

export interface MauBinhPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface MauBinhPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  cards: number[]; // length 13: [0..2]=front, [3..7]=middle, [8..12]=back
  confirmed: boolean;
  autoArranged: boolean;
  natural: MauBinhNaturalInfo | null;
}

export interface MauBinhChiComparison {
  chi: 'front' | 'middle' | 'back';
  deltaA: number; // chi gained/lost by playerA on this chi
  note: string | null;
}

export interface MauBinhPairwiseResult {
  playerAId: string;
  playerBId: string;
  chiComparisons: MauBinhChiComparison[];
  scoopedBy: string | null; // playerId if Sập 3 Chi (x2)!
  naturalWinnerId: string | null;
  deltaA: number; // total chi change for playerA vs playerB
  deltaB: number; // -deltaA
}

export interface MauBinhRoundResult {
  playerId: string;
  deltaChi: number;
  totalScore: number;
  isBinhLung: boolean;
  natural: MauBinhNaturalInfo | null;
  scoopedCount: number; // how many opponents this player scooped (Sập 3 Chi)
  frontLabel: string;
  middleLabel: string;
  backLabel: string;
}

export interface MauBinhState {
  phase: MauBinhPhase;
  settings: MauBinhSettings;
  players: MauBinhPlayer[];
  round: number;
  turnCount: number;
  lastBanner: string | null;
  winnerId: string | null;
  winReason: string | null;
  pairwiseResults: MauBinhPairwiseResult[];
  roundResults: MauBinhRoundResult[];
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type MauBinhAction =
  | { type: 'SWAP_CARDS'; playerId: string; fromIndex: number; toIndex: number }
  | {
      type: 'SET_ARRANGEMENT';
      playerId: string;
      front: number[];
      middle: number[];
      back: number[];
    }
  | { type: 'AUTO_ARRANGE'; playerId: string }
  | { type: 'CONFIRM_BINH'; playerId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface MauBinhActionResult {
  state: MauBinhState;
  ok: boolean;
  error?: string;
}

export interface MauBinhRngProvider {
  rollDie?: () => number;
  nextFloat: () => number;
  now: () => number;
}
