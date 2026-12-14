import type { GameLogEntry } from '../monopoly/types.js';

export type BaiTanRankLabel =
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

export type BaiTanSuitSymbol = '♠' | '♣' | '♦' | '♥';

export interface BaiTanCardInfo {
  id: number;
  rank: number; // 0 (2) .. 11 (K), 12 (A)
  suit: number; // 0 (♠), 1 (♣), 2 (♦), 3 (♥)
  rankLabel: BaiTanRankLabel;
  suitSymbol: BaiTanSuitSymbol;
  label: string;
  isRed: boolean;
}

export interface BaiTanBoutPair {
  attackCard: number;
  defenseCard: number | null;
}

export type BaiTanPhase = 'attacking' | 'defending' | 'round_over';

export interface BaiTanSettings {
  handSize: number; // default 8
  maxAttacksPerBout: number; // default 6
}

export const BAITAN_HAND_SIZE = 8;
export const BAITAN_MAX_ATTACKS_PER_BOUT = 6;

export const DEFAULT_BAITAN_SETTINGS: BaiTanSettings = {
  handSize: BAITAN_HAND_SIZE,
  maxAttacksPerBout: BAITAN_MAX_ATTACKS_PER_BOUT,
};

export interface BaiTanPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface BaiTanPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: number[];
}

export interface BaiTanState {
  phase: BaiTanPhase;
  settings: BaiTanSettings;
  players: BaiTanPlayer[];
  deck: number[]; // draw from end via pop(); deck[0] is the face-up trump card drawn last!
  trumpCardId: number;
  trumpSuit: number; // 0..3
  discardPile: number[];
  tablePairs: BaiTanBoutPair[];
  attackerIndex: number;
  defenderIndex: number;
  round: number;
  turnCount: number;
  lastBanner: string | null;
  winnerId: string | null;
  previousWinnerId: string | null;
  winReason: string | null;
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type BaiTanAction =
  | { type: 'ATTACK_CARD'; playerId: string; cardId: number }
  | { type: 'DEFEND_CARD'; playerId: string; cardId: number }
  | { type: 'END_BOUT'; playerId: string }
  | { type: 'TAKE_CARDS'; playerId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface BaiTanActionResult {
  state: BaiTanState;
  ok: boolean;
  error?: string;
}

export interface BaiTanRngProvider {
  rollDie?: () => number;
  nextFloat: () => number;
  now: () => number;
}
