import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type ReactionDuelPhase = 'ready' | 'round_over' | 'game_over';
export type ReactionBotDifficulty = 'easy' | 'normal' | 'hard';

export interface ReactionDuelSettings {
  targetWins: number;
}

export const DEFAULT_REACTION_DUEL_SETTINGS: ReactionDuelSettings = {
  targetWins: 3,
};

export interface ReactionDuelPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface ReactionDuelPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  wins: number;
  bestMs: number | null;
  lastMs: number | null;
  falseStarts: number;
}

export interface ReactionDuelRoundRecord {
  roundNumber: number;
  winnerId: string | null;
  actorId: string;
  rivalId: string | null;
  myMs: number | null;
  rivalMs: number | null;
  falseStartBy: string | null;
  summary: string;
}

export interface ReactionDuelState {
  phase: ReactionDuelPhase;
  settings: ReactionDuelSettings;
  roundNumber: number;
  roundWinnerId: string | null;
  players: ReactionDuelPlayer[];
  /** Mirrors cumulative round wins keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  history: ReactionDuelRoundRecord[];
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type ReactionDuelAction =
  | {
      type: 'SUBMIT_ROUND_RESULT';
      playerId: string;
      myMs: number | null;
      rivalMs: number | null;
      falseStartBy: string | null;
    }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'REMATCH'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export type ReactionDuelActionResult =
  | { ok: true; state: ReactionDuelState }
  | { ok: false; error: string };
