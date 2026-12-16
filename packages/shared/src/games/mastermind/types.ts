import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export const MASTERMIND_CODE_LENGTH = 4;
export const MASTERMIND_COLOR_COUNT = 6;
export const MASTERMIND_MAX_ATTEMPTS = 8;

export type MastermindSide = 0 | 1;
export type MastermindPhase = 'playing' | 'game_over';

export interface MastermindColorDef {
  id: number;
  key: 'ruby' | 'amber' | 'emerald' | 'sapphire' | 'amethyst' | 'pearl';
  label: string;
  shortLabel: string;
  symbol: string;
  hex: string;
}

export const MASTERMIND_COLORS: readonly MastermindColorDef[] = [
  { id: 0, key: 'ruby', label: 'Đỏ Ruby', shortLabel: 'Đỏ', symbol: '●', hex: '#F43F5E' },
  { id: 1, key: 'amber', label: 'Vàng Cam', shortLabel: 'Cam', symbol: '▲', hex: '#F59E0B' },
  { id: 2, key: 'emerald', label: 'Xanh Ngọc', shortLabel: 'Ngọc', symbol: '■', hex: '#10B981' },
  { id: 3, key: 'sapphire', label: 'Xanh Biển', shortLabel: 'Biển', symbol: '◆', hex: '#38BDF8' },
  { id: 4, key: 'amethyst', label: 'Tím Thạch Anh', shortLabel: 'Tím', symbol: '★', hex: '#A855F7' },
  { id: 5, key: 'pearl', label: 'Hồng Ngọc', shortLabel: 'Hồng', symbol: '♥', hex: '#F472B6' },
];

export interface MastermindCreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color?: string;
  isBot?: boolean;
}

export interface MastermindSettings {
  codeLength: number;
  colorCount: number;
  maxAttempts: number;
  allowDuplicates: boolean;
}

export const DEFAULT_MASTERMIND_SETTINGS: MastermindSettings = {
  codeLength: MASTERMIND_CODE_LENGTH,
  colorCount: MASTERMIND_COLOR_COUNT,
  maxAttempts: MASTERMIND_MAX_ATTEMPTS,
  allowDuplicates: true,
};

export interface MastermindFeedback {
  exact: number; // Black pins: right color & right slot
  misplaced: number; // White pins: right color, wrong slot
}

export interface MastermindGuessRecord {
  attempt: number;
  code: number[];
  exact: number;
  misplaced: number;
}

export interface MastermindPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: MastermindSide;
  secretCode: number[];
  guesses: MastermindGuessRecord[];
  cracked: boolean;
  crackedAtAttempt: number | null;
  bestExact: number;
  bestMatchScore: number;
  score: number;
}

export interface MastermindState {
  phase: MastermindPhase;
  settings: MastermindSettings;
  currentPlayerIndex: MastermindSide;
  players: MastermindPlayer[];
  scores: Record<string, number>;
  matchWins: Record<string, number>;
  roundNumber: number;
  turnCount: number;
  lastActorId: string | null;
  lastFeedback: MastermindFeedback | null;
  lastEventSeq: number;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type MastermindAction =
  | {
      type: 'SUBMIT_CODE';
      playerId: string;
      code: number[];
    }
  | {
      type: 'REMATCH';
      playerId?: string;
    }
  | {
      type: 'reset_game';
      playerId?: string;
    };

export interface MastermindActionResult {
  ok: boolean;
  state: MastermindState;
  error?: string;
}
