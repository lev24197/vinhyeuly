import type { GameLogEntry } from '../monopoly/types.js';

export const CARDWAR_RANK_LABELS = [
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
  'A',
] as const;

export const CARDWAR_SUIT_SYMBOLS = ['♠', '♣', '♦', '♥'] as const;

export interface CardWarSettings {
  handSize: number; // default 3
  targetWins: number; // default 6
  maxRounds: number; // default 10
  warBurnCount: number; // default 2 (1-2 face-down cards burned on tie)
}

export const DEFAULT_CARDWAR_SETTINGS: CardWarSettings = {
  handSize: 3,
  targetWins: 6,
  maxRounds: 10,
  warBurnCount: 2,
};

export interface CardWarPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface CardWarPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: number[]; // tactical 3-card hand
  drawPile: number[];
  wonPile: number[];
  roundWins: number;
  cardsCaptured: number;
  eliminated: boolean;
}

export type CardWarPhase = 'picking' | 'war' | 'round_reveal' | 'game_over';

export interface CardWarState {
  phase: CardWarPhase;
  settings: CardWarSettings;
  players: CardWarPlayer[];
  roundNumber: number; // match number (increments on next_round)
  battleNumber: number; // 1..maxRounds within a match
  warDepth: number; // 0 = normal battle, >=1 = active/just-resolved war depth
  activeContenderIds: string[];
  selectedCards: Record<string, number | null>;
  revealedCards: Record<string, number>;
  burnedCards: Record<string, number[]>;
  battlePot: number[];
  lastBattleWinnerId: string | null;
  lastBattlePotSize: number;
  lastWarTriggered: boolean;
  winnerId: string | null;
  isDraw: boolean;
  lastEvent: string;
  scores: Record<string, number>;
  logs: GameLogEntry[];
}

export type CardWarAction =
  | { type: 'play_card'; playerId: string; cardId: number }
  | { type: 'advance_round'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface CardWarActionResult {
  state: CardWarState;
  ok: boolean;
  error?: string;
}

export interface CardWarRngProvider {
  rollDie?: () => number;
  nextFloat: () => number;
  now: () => number;
}
