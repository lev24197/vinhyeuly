import type { GameLogEntry } from '../monopoly/types.js';

export type RpslsMode = 'classic3' | 'elements5';

export type RpslsChoice = 'scissors' | 'rock' | 'paper' | 'lizard' | 'spock';

export type RpslsPhase = 'choosing' | 'reveal' | 'game_over';

export interface RpslsChoiceMeta {
  id: RpslsChoice;
  name: string;
  emoji: string;
  keyHint: string;
  beats: readonly RpslsChoice[];
  accent: 'rose' | 'amber' | 'sky' | 'emerald' | 'violet';
  shortRule: string;
}

export const RPSLS_CLASSIC_CHOICES: readonly RpslsChoice[] = [
  'scissors',
  'rock',
  'paper',
] as const;

export const RPSLS_ELEMENTS_CHOICES: readonly RpslsChoice[] = [
  'scissors',
  'rock',
  'paper',
  'lizard',
  'spock',
] as const;

export const RPSLS_CHOICES: readonly RpslsChoiceMeta[] = [
  {
    id: 'scissors',
    name: 'Kéo',
    emoji: '✂️',
    keyHint: '1',
    beats: ['paper', 'lizard'],
    accent: 'rose',
    shortRule: 'Cắt Bao · Hạ Thằn Lằn',
  },
  {
    id: 'rock',
    name: 'Búa',
    emoji: '✊',
    keyHint: '2',
    beats: ['scissors', 'lizard'],
    accent: 'amber',
    shortRule: 'Đập Kéo · Đè Thằn Lằn',
  },
  {
    id: 'paper',
    name: 'Bao',
    emoji: '🖐️',
    keyHint: '3',
    beats: ['rock', 'spock'],
    accent: 'sky',
    shortRule: 'Bọc Búa · Bác bỏ Spock',
  },
  {
    id: 'lizard',
    name: 'Thằn Lằn',
    emoji: '🦎',
    keyHint: '4',
    beats: ['spock', 'paper'],
    accent: 'emerald',
    shortRule: 'Hạ độc Spock · Ăn Bao',
  },
  {
    id: 'spock',
    name: 'Spock',
    emoji: '🖖',
    keyHint: '5',
    beats: ['scissors', 'rock'],
    accent: 'violet',
    shortRule: 'Bẻ Kéo · Bốc hơi Búa',
  },
] as const;

export const RPSLS_BLUFF_PRESETS_CLASSIC: readonly string[] = [
  'Anh ra Búa đó 😏',
  'Đoán xem nào 😜',
  'Kéo cắt đôi nha ✂️',
  'Bao bọc hết luôn 🖐️',
  'Coi chừng bẫy đó 🔥',
] as const;

export const RPSLS_BLUFF_PRESETS_ELEMENTS: readonly string[] = [
  'Anh ra Búa đó 😏',
  'Đoán xem nào 😜',
  'Spock bất bại 🖖',
  'Thằn Lằn tung độc 🦎',
  'Coi chừng bẫy đó 🔥',
] as const;

export interface RpslsSettings {
  mode: RpslsMode;
  targetWins: number;
}

export const DEFAULT_RPSLS_SETTINGS: RpslsSettings = {
  mode: 'classic3',
  targetWins: 3,
};

export interface RpslsPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  wins: number;
  streak: number;
  bestStreak: number;
  bluffText: string | null;
}

export interface RpslsRoundOutcome {
  roundNumber: number;
  choices: Record<string, RpslsChoice>;
  winnerId: string | null;
  loserId: string | null;
  isDraw: boolean;
  winningChoice: RpslsChoice | null;
  losingChoice: RpslsChoice | null;
  flavorText: string;
  calloutText: string;
}

export interface RpslsState {
  phase: RpslsPhase;
  mode: RpslsMode;
  targetWins: number;
  settings: RpslsSettings;
  roundNumber: number;
  players: RpslsPlayer[];
  /** Simultaneous secret lock-in choices for the active round, keyed by playerId. */
  submissions: Record<string, RpslsChoice>;
  /** Mirrors player wins keyed by playerId for uniform scoreboard/hub consumption. */
  scores: Record<string, number>;
  lastOutcome: RpslsRoundOutcome | null;
  history: RpslsRoundOutcome[];
  lastBanner: string | null;
  winnerId: string | null;
  statusText: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type RpslsAction =
  | { type: 'SUBMIT_CHOICE'; playerId: string; choice: RpslsChoice }
  | { type: 'SEND_BLUFF'; playerId: string; text: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'SWITCH_MODE'; playerId: string; mode: RpslsMode }
  | { type: 'REMATCH'; playerId: string };

export interface RpslsActionResult {
  state: RpslsState;
  ok: boolean;
  error?: string;
}
