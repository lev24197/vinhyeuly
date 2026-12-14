export type TruthOrDarePhase =
  | 'spinning'
  | 'choosing'
  | 'performing'
  | 'round_over'
  | 'game_over';

export type TruthOrDareMood = 'Ngọt Ngào 🌸' | 'Hài Hước 😂' | 'Lãng Mạn 💘';

export type TruthOrDareKind = 'truth' | 'dare';

export type TruthOrDareRating = 'completed' | 'skip';

export interface TruthOrDarePrompt {
  id: string;
  kind: TruthOrDareKind;
  mood: TruthOrDareMood;
  text: string;
  isCustom?: boolean;
  authorName?: string;
}

export interface TruthOrDareSettings {
  totalRounds: number;
  mood: TruthOrDareMood | 'all';
  completedPoints: number;
  skipPenalty: number;
}

export const DEFAULT_TRUTHORDARE_SETTINGS: TruthOrDareSettings = {
  totalRounds: 8,
  mood: 'all',
  completedPoints: 10,
  skipPenalty: -2,
};

export interface TruthOrDarePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface TruthOrDarePlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  completedCount: number;
  skippedCount: number;
  truthCount: number;
  dareCount: number;
}

export interface TruthOrDareHistoryEntry {
  roundNumber: number;
  targetPlayerId: string;
  targetPlayerName: string;
  raterPlayerId: string;
  kind: TruthOrDareKind;
  promptText: string;
  outcome: TruthOrDareRating;
  pointsDelta: number;
}

export interface TruthOrDareState {
  phase: TruthOrDarePhase;
  settings: TruthOrDareSettings;
  players: TruthOrDarePlayer[];
  currentPlayerIndex: number;
  targetPlayerId: string | null;
  raterPlayerId: string | null;
  bottleAngleRad: number;
  spinCount: number;
  currentChoice: TruthOrDareKind | null;
  currentPrompt: TruthOrDarePrompt | null;
  lastOutcome: TruthOrDareRating | null;
  customPrompts: TruthOrDarePrompt[];
  usedPromptIds: string[];
  history: TruthOrDareHistoryEntry[];
  roundNumber: number;
  lastEvent: string;
  winnerId: string | null;
  winReason: string | null;
  roundWins: Record<string, number>;
}

export type TruthOrDareAction =
  | { type: 'spin_bottle'; playerId: string }
  | { type: 'choose_mode'; playerId: string; choice: TruthOrDareKind }
  | { type: 'rate_turn'; playerId: string; outcome: TruthOrDareRating }
  | {
      type: 'add_custom_prompt';
      playerId: string;
      kind: TruthOrDareKind;
      mood: TruthOrDareMood;
      text: string;
    }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface TruthOrDareActionResult {
  state: TruthOrDareState;
  ok: boolean;
  error?: string;
}

export interface TruthOrDareRng {
  nextFloat: () => number;
  now: () => number;
}
