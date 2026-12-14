export type CoupleQuizCategory =
  | 'Ăn uống & Hẹn hò'
  | 'Thói quen & Tính cách'
  | 'Du lịch & Ước mơ'
  | 'Tình huống vui nhộn';

export type CoupleQuizOptionIndex = 0 | 1 | 2 | 3;

export interface CoupleQuizQuestion {
  id: string;
  category: CoupleQuizCategory | 'Câu hỏi tự tạo';
  emoji: string;
  prompt: string;
  options: [string, string, string, string];
  customBy?: string;
}

export interface CoupleQuizSettings {
  totalQuestions: number;
  category: string;
}

export const DEFAULT_COUPLE_QUIZ_SETTINGS: CoupleQuizSettings = {
  totalQuestions: 10,
  category: 'all',
};

export type CoupleQuizPhase = 'answering' | 'reveal' | 'game_over';

export interface CoupleQuizPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
}

export interface CoupleQuizPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface CoupleQuizHistoryEntry {
  questionId: string;
  prompt: string;
  emoji: string;
  options: [string, string, string, string];
  answers: Record<string, CoupleQuizOptionIndex>;
  matched: boolean;
  pointsEarned: number;
  verdict: string;
}

export interface CoupleQuizRankInfo {
  title: string;
  emoji: string;
  subtitle: string;
  minPercent: number;
}

export interface CoupleQuizState {
  phase: CoupleQuizPhase;
  settings: CoupleQuizSettings;
  players: CoupleQuizPlayer[];
  questions: CoupleQuizQuestion[];
  currentIndex: number;
  answers: Record<string, CoupleQuizOptionIndex>;
  lockedPlayerIds: string[];
  matchedCount: number;
  answeredCount: number;
  syncStreak: number;
  bestStreak: number;
  teamSyncScore: number;
  lastMatched: boolean | null;
  lastPointsEarned: number;
  lastVerdict: string | null;
  syncPercent: number;
  rankTitle: string | null;
  rankSubtitle: string | null;
  history: CoupleQuizHistoryEntry[];
  usedQuestionIds: string[];
  winnerId: string | null;
  winReason: string | null;
}

export type CoupleQuizAction =
  | { type: 'SUBMIT_ANSWER'; playerId: string; optionIndex: CoupleQuizOptionIndex }
  | { type: 'NEXT_QUESTION'; playerId: string }
  | {
      type: 'ADD_CUSTOM_QUESTION';
      playerId: string;
      prompt: string;
      options: [string, string, string, string];
    }
  | { type: 'REMATCH'; playerId: string };

export interface CoupleQuizActionResult {
  state: CoupleQuizState;
  ok: boolean;
  error?: string;
}

export interface CoupleQuizRng {
  nextFloat: () => number;
  now: () => number;
}
