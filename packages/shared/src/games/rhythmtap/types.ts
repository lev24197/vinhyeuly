import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type RhythmSongId = 'sakura_waltz' | 'starlight_dream' | 'heartbeat_rush';
export type RhythmLane = 0 | 1 | 2 | 3;
export type RhythmGrade = 'S' | 'A' | 'B' | 'C';
export type RhythmHitJudgment = 'perfect' | 'great' | 'miss';

export interface RhythmSongMeta {
  id: RhythmSongId;
  title: string;
  subtitle: string;
  emoji: string;
  bpm: number;
  difficultyLabel: string;
  noteCount: number;
  durationMs: number;
  accentFrom: string;
  accentTo: string;
}

export interface RhythmNote {
  id: number;
  lane: RhythmLane;
  timeMs: number;
  freqHz: number;
}

export interface RhythmTapSettings {
  songId: RhythmSongId;
}

export const DEFAULT_RHYTHM_TAP_SETTINGS: RhythmTapSettings = {
  songId: 'sakura_waltz',
};

export interface RhythmTapPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface RhythmTapPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  combo: number;
  maxCombo: number;
  perfects: number;
  greats: number;
  misses: number;
  notesProcessed: number;
  finished: boolean;
}

export type RhythmTapPhase = 'playing' | 'game_over';

export interface RhythmTapState {
  phase: RhythmTapPhase;
  settings: RhythmTapSettings;
  songId: RhythmSongId;
  totalNotes: number;
  durationMs: number;
  players: RhythmTapPlayer[];
  /** Mirrors player scores keyed by playerId for uniform scoreboard consumption. */
  scores: Record<string, number>;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type RhythmTapAction =
  | {
      type: 'REPORT_PROGRESS';
      playerId: string;
      score: number;
      combo: number;
      maxCombo: number;
      perfects: number;
      greats: number;
      misses: number;
      notesProcessed?: number;
    }
  | {
      type: 'FINISH_SONG';
      playerId: string;
      score: number;
      combo: number;
      maxCombo: number;
      perfects: number;
      greats: number;
      misses: number;
    }
  | {
      type: 'CHANGE_SONG';
      playerId: string;
      songId: RhythmSongId;
    }
  | {
      type: 'REMATCH';
      playerId: string;
      songId?: RhythmSongId;
    }
  | {
      type: 'reset_game';
      playerId: string;
    };

export type RhythmTapActionResult =
  | { ok: true; state: RhythmTapState }
  | { ok: false; error: string };
