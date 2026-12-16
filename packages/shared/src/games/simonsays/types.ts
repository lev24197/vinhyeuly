import type { GameLogEntry } from '../monopoly/types.js';

export type SimonPadColor = 0 | 1 | 2 | 3;
export type SimonSaysPhase = 'playing' | 'game_over';

export interface SimonPadMeta {
  color: SimonPadColor;
  id: 'rose' | 'gold' | 'cyan' | 'violet';
  name: string;
  note: string;
  freqHz: number;
  emoji: string;
  keyHint: string;
}

export const SIMON_PADS: readonly SimonPadMeta[] = [
  { color: 0, id: 'rose', name: 'Hồng', note: 'C4', freqHz: 261.63, emoji: '❤️', keyHint: '1' },
  { color: 1, id: 'gold', name: 'Vàng', note: 'E4', freqHz: 329.63, emoji: '⭐', keyHint: '2' },
  { color: 2, id: 'cyan', name: 'Xanh', note: 'G4', freqHz: 392.0, emoji: '💎', keyHint: '3' },
  { color: 3, id: 'violet', name: 'Tím', note: 'C5', freqHz: 523.25, emoji: '🎵', keyHint: '4' },
] as const;

export interface SimonSaysSettings {
  startLength: number;
  maxRound: number;
}

export const DEFAULT_SIMON_SAYS_SETTINGS: SimonSaysSettings = {
  startLength: 3,
  maxRound: 12,
};

export interface SimonSaysPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  longestSequence: number;
  roundsCleared: number;
  eliminated: boolean;
  replaysLeft: number;
  wins: number;
}

export interface SimonSaysState {
  phase: SimonSaysPhase;
  settings: SimonSaysSettings;
  round: number;
  sequence: SimonPadColor[];
  currentPlayerIndex: number;
  inputProgress: number;
  completedThisRoundIds: string[];
  turnCount: number;
  players: SimonSaysPlayer[];
  /** Mirrors player score keyed by playerId for uniform scoreboard/hub consumption. */
  scores: Record<string, number>;
  lastErrorBy: string | null;
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type SimonSaysAction =
  | { type: 'SUBMIT_SEQUENCE_STEP'; playerId: string; pad: SimonPadColor }
  | { type: 'COMPLETE_ROUND_SEQUENCE'; playerId: string }
  | { type: 'FAIL_SEQUENCE'; playerId: string; wrongPad?: SimonPadColor }
  | { type: 'USE_REPLAY'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface SimonSaysActionResult {
  state: SimonSaysState;
  ok: boolean;
  error?: string;
}
