export type SkillPillarId =
  | 'overview'
  | 'pronunciation'
  | 'writing'
  | 'grammar'
  | 'listening'
  | 'practice';

export type StudioTabId =
  | 'roadmap'
  | 'pronunciation'
  | 'writing'
  | 'grammar'
  | 'listening'
  | 'practice';

export interface WritingCharStat {
  best: number;
  attempts: number;
  lastAt: number;
}

export interface ToneStat {
  best: number;
  attempts: number;
}

export interface GrammarLessonStat {
  bestScore: number;
  completedAt: number;
}

export interface ListeningStat {
  correct: number;
  total: number;
}

export interface StreakState {
  current: number;
  lastStudyDate: string;
  totalSessions: number;
}

/**
 * Pure active-skill progress schema (STRICTLY ZERO vocabulary flashcards or SRS word decks!).
 */
export interface StudyProgressState {
  version: 1;
  writingScores: Record<string, WritingCharStat>;
  weakStrokeCounts: Record<string, number>;
  toneScores: Record<string, ToneStat>;
  /** Best % score for all 16 two-syllable tone pairs ("1-1" .. "4-4"). */
  tonePairScores: Record<string, number>;
  grammarCompleted: Record<string, GrammarLessonStat>;
  listeningStats: Record<string, ListeningStat>;
  practiceCompleted: Record<string, number>;
  /** Local motor-skill writing queue pasted from Anki (not a vocab SRS deck). */
  ankiWritingQueue: string[];
  streak: StreakState;
}

export interface RoadmapMilestone {
  id: string;
  stage: 1 | 2 | 3 | 4;
  order: number;
  title: string;
  descriptionVi: string;
  targetTab: StudioTabId;
  targetSubHint?: string;
  metricLabel: string;
  currentValue: number;
  targetValue: number;
  percent: number;
  completed: boolean;
}

export interface RoadmapStageSummary {
  stage: 1 | 2 | 3 | 4;
  title: string;
  subtitleVi: string;
  weekHint: string;
  milestones: RoadmapMilestone[];
  completedCount: number;
  percent: number;
}

export interface DailyWarmupItem {
  id: string;
  durationMin: number;
  skillLabel: string;
  title: string;
  reasonVi: string;
  targetTab: StudioTabId;
  actionPayload?: {
    subTab?: string;
    char?: string;
    lessonId?: string;
    tonePair?: string;
  };
}

export interface SkillMasterySummary {
  writingAvgPct: number;
  writingMasteredCount: number;
  writingPracticedCount: number;
  toneAvgPct: number;
  tonePairsGreenCount: number;
  grammarCompletedCount: number;
  grammarTotalCount: number;
  grammarAvgPct: number;
  listeningAccuracyPct: number;
  listeningTotalDrills: number;
  practiceCompletedCount: number;
  overallReadinessPct: number;
}

export interface WeakAreasReport {
  weakTonePairs: { key: string; score: number }[];
  weakListeningKeys: { key: string; accuracyPct: number; total: number }[];
  weakStrokes: { strokeType: string; count: number }[];
  weakChars: { char: string; best: number }[];
}
