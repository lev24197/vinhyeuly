import type { GameLogEntry, RngProvider } from '../monopoly/types.js';

export type { GameLogEntry, RngProvider };

export type LanternTheme = 'mix' | 'love' | 'journey' | 'home' | 'future';

export type LanternWishTheme = Exclude<LanternTheme, 'mix'>;

export type LanternColorId = 'crimson' | 'gold' | 'violet' | 'jade';

export type LanternSkyPhase = 'crafting' | 'sky_glow' | 'game_over';

export const LANTERN_MAX_CUSTOM_WISH_LEN = 48;

export interface LanternColorMeta {
  id: LanternColorId;
  label: string;
  shortLabel: string;
  emoji: string;
  topHex: string;
  bodyHex: string;
  glowHex: string;
}

export interface LanternWishEntry {
  id: string;
  theme: LanternWishTheme;
  text: string;
  emoji: string;
}

export interface LanternSkySettings {
  totalRounds: number;
  theme: LanternTheme;
}

export const DEFAULT_LANTERN_SKY_SETTINGS: LanternSkySettings = {
  totalRounds: 6,
  theme: 'mix',
};

export interface LanternSubmission {
  playerId: string;
  colorId: LanternColorId;
  wishId: string | null;
  wishTheme: LanternWishTheme;
  wishText: string;
  wishEmoji: string;
}

export interface SkyLanternItem {
  id: string;
  roundNumber: number;
  playerId: string;
  playerName: string;
  avatarId: string;
  colorId: LanternColorId;
  wishTheme: LanternWishTheme;
  wishText: string;
  wishEmoji: string;
  /** Deterministic SVG sky position percentages (10..90, 14..74). */
  xPct: number;
  yPct: number;
  scale: number;
  tiltDeg: number;
}

export interface LanternRoundSummary {
  roundNumber: number;
  lanterns: SkyLanternItem[];
  colorMatched: boolean;
  themeMatched: boolean;
  pointsPerPlayer: number;
  callout: string;
}

export interface LanternSkyPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface LanternSkyPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  lanternsReleased: number;
  harmonyCount: number;
}

export interface LanternSkyState {
  phase: LanternSkyPhase;
  settings: LanternSkySettings;
  theme: LanternTheme;
  currentRound: number;
  totalRounds: number;
  wishChoices: [LanternWishEntry, LanternWishEntry, LanternWishEntry];
  roundSubmissions: Record<string, LanternSubmission>;
  skyLanterns: SkyLanternItem[];
  harmonyPointsEarned: number;
  harmonyPct: number;
  lastRoundSummary: LanternRoundSummary | null;
  usedWishIds: string[];
  history: LanternRoundSummary[];
  players: LanternSkyPlayer[];
  scores: Record<string, number>;
  roundWins: Record<string, number>;
  finaleTitle: string | null;
  winnerId: string | null;
  winReason: string | null;
  statusText: string;
  lastEvent: string;
  logs: GameLogEntry[];
  updatedAt: number;
}

export type LanternSkyAction =
  | {
      type: 'RELEASE_LANTERN';
      playerId: string;
      colorId: LanternColorId;
      wishId?: string;
      customWish?: string;
    }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'CHANGE_THEME'; playerId: string; theme: LanternTheme }
  | { type: 'REMATCH'; playerId: string; theme?: LanternTheme }
  | { type: 'reset_game'; playerId: string };

export interface LanternSkyActionResult {
  state: LanternSkyState;
  ok: boolean;
  error?: string;
}
