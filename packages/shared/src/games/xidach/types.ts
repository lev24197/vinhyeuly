import type { GameLogEntry } from '../monopoly/types.js';

export type XiDachRankLabel =
  | 'A'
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
  | 'K';

export type XiDachSuitSymbol = '♠' | '♣' | '♦' | '♥';

export interface XiDachCardInfo {
  id: number;
  rank: number; // 0 (A), 1 (2) .. 9 (10), 10 (J), 11 (Q), 12 (K)
  suit: number; // 0 (♠), 1 (♣), 2 (♦), 3 (♥)
  rankLabel: XiDachRankLabel;
  suitSymbol: XiDachSuitSymbol;
  label: string;
  isRed: boolean;
  isAce: boolean;
}

export type XiDachHandRank =
  | 'xi_bang'
  | 'xi_dach'
  | 'ngu_linh'
  | 'normal'
  | 'bust';

export interface XiDachHandEval {
  rank: XiDachHandRank;
  tier: number; // 5=xi_bang, 4=xi_dach, 3=ngu_linh, 2=normal, 0=bust
  score: number;
  isSoft: boolean; // true when an Ace is currently counted as 10 or 11
  multiplier: number; // 2 for Xì Bàng / Xì Dách / Ngũ Linh, 1 for normal, 0 for bust
  label: string;
}

export type XiDachPhase =
  | 'betting'
  | 'player_turns'
  | 'dealer_turn'
  | 'round_over';

export interface XiDachSettings {
  startingChips: number;
  defaultBet: number;
  minBet: number;
  maxBet: number;
}

export const DEFAULT_XIDACH_SETTINGS: XiDachSettings = {
  startingChips: 1000,
  defaultBet: 50,
  minBet: 20,
  maxBet: 200,
};

export const XIDACH_BET_PRESETS = [20, 50, 100, 200] as const;

export interface XiDachPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface XiDachPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  chips: number;
  bet: number;
  betConfirmed: boolean;
  hand: number[];
  stood: boolean;
  busted: boolean;
  hasInstantHand: boolean;
}

export type XiDachSettlementOutcome = 'win' | 'lose' | 'push';

export interface XiDachSettlement {
  playerId: string;
  handRank: XiDachHandRank;
  score: number;
  outcome: XiDachSettlementOutcome;
  multiplier: number;
  chipDelta: number;
  label: string;
}

export interface XiDachState {
  phase: XiDachPhase;
  settings: XiDachSettings;
  players: XiDachPlayer[];
  dealerIndex: number;
  currentPlayerIndex: number;
  deck: number[];
  round: number;
  turnCount: number;
  dealerRevealed: boolean;
  lastBanner: string | null;
  settlements: XiDachSettlement[];
  dealerNetChipDelta: number;
  winnerId: string | null;
  winReason: string | null;
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type XiDachAction =
  | { type: 'PLACE_BET'; playerId: string; amount: number }
  | { type: 'HIT'; playerId: string }
  | { type: 'STAND'; playerId: string }
  | { type: 'REVEAL_ALL'; playerId: string }
  | { type: 'NEXT_HAND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface XiDachActionResult {
  state: XiDachState;
  ok: boolean;
  error?: string;
}

export interface XiDachRngProvider {
  rollDie?: () => number;
  nextFloat: () => number; // [0, 1)
  now: () => number;
}
