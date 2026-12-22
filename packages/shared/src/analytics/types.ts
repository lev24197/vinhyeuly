import type { StudyProgressState } from '../progress/types.js';

export type AnalyticsSkill = 'writing' | 'tones' | 'grammar' | 'listening' | 'practice';

export type AnalyticsTargetTab =
  | 'roadmap'
  | 'plan30'
  | 'pronunciation'
  | 'writing'
  | 'grammar'
  | 'listening'
  | 'practice'
  | 'analytics'
  | 'resources';

export type KnownMistakeTag =
  | 'reversed-stroke'
  | 'wrong-order'
  | 'off-center'
  | 'missing-stroke'
  | 'bad-curve'
  | 'too-short'
  | 'too-long'
  | 't2-vs-t4'
  | 't2-vs-t3'
  | 't1-flat-drop'
  | 't3-not-low'
  | 't4-too-gentle'
  | 'sandhi-3-3'
  | 'zh-vs-z'
  | 'ch-vs-c'
  | 'sh-vs-s'
  | 'b-vs-p'
  | 'd-vs-t'
  | 'g-vs-k'
  | 'u-vs-v'
  | 'n-vs-ng'
  | 'j-q-x'
  | 'bu-vs-mei'
  | 'word-order-time-place'
  | 'missing-measure-word'
  | 'shi-with-adj'
  | 'de-order-reversed'
  | 'le-misuse';

export type MistakeTag = KnownMistakeTag | (string & {});

/**
 * Pure active-skill telemetry event (strictly ZERO vocabulary flashcard tracking).
 */
export interface StudySessionEvent {
  id: string;
  timestamp: number;
  dateKey: string;
  tab: string;
  skill: AnalyticsSkill;
  score: number;
  durationSec: number;
  itemKey?: string;
  dayNumber?: number;
  mistakeTags?: string[];
}

export type NewStudySessionEvent = Omit<StudySessionEvent, 'id' | 'timestamp' | 'dateKey'> &
  Partial<Pick<StudySessionEvent, 'id' | 'timestamp' | 'dateKey'>>;

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  sessions: number;
  totalMinutes: number;
  avgScore: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface SkillTrendPoint {
  dateKey: string;
  label: string;
  avgScore: number | null;
  sessions: number;
}

export interface SkillTrendsSeries {
  windowDays: 7 | 30;
  writing: SkillTrendPoint[];
  tones: SkillTrendPoint[];
  writingDelta: number | null;
  tonesDelta: number | null;
}

export interface FiveSkillRadarPoint {
  skill: AnalyticsSkill;
  labelVi: string;
  shortLabel: string;
  score: number;
  sessions: number;
  targetTab: AnalyticsTargetTab;
}

export interface StudyStreakAndMinutes {
  currentStreakDays: number;
  longestStreakDays: number;
  activeDays30: number;
  totalMinutesAllTime: number;
  totalMinutes7d: number;
  totalMinutes30d: number;
  todayMinutes: number;
  totalSessions: number;
  avgScoreAllTime: number;
}

export interface MistakeDiagnosis {
  tag: string;
  skill: AnalyticsSkill;
  count: number;
  recentCount: number;
  severity: 'high' | 'medium' | 'low';
  titleVi: string;
  explanationVi: string;
  tipVi: string;
  targetTab: AnalyticsTargetTab;
  targetSubTab?: string;
  targetItem?: string;
  affectedItems: string[];
}

export interface OptimizationRecommendation {
  id: string;
  priority: 1 | 2 | 3 | 4;
  skill: AnalyticsSkill;
  title: string;
  reason: string;
  actionLabel: string;
  targetTab: AnalyticsTargetTab;
  targetSubTab?: string;
  targetItem?: string;
  targetChar?: string;
  targetLessonId?: string;
  estimatedMin: number;
  impactTag: string;
}

export interface PrimaryDiagnosis {
  title: string;
  reason: string;
  actionLabel: string;
  targetTab: AnalyticsTargetTab;
  targetSubTab?: string;
  targetItem?: string;
  targetChar?: string;
  targetLessonId?: string;
  estimatedMin: number;
  skill: AnalyticsSkill;
  severity: 'high' | 'medium' | 'low';
}

export interface OptimizationCoachReport {
  hasEnoughData: boolean;
  primaryDiagnosis: PrimaryDiagnosis | null;
  recommendations: OptimizationRecommendation[];
  mistakePatterns: MistakeDiagnosis[];
  radar: FiveSkillRadarPoint[];
}

export interface AdaptiveBonusTask {
  id: string;
  title: string;
  reason: string;
  actionLabel: string;
  targetTab: AnalyticsTargetTab;
  targetSubTab?: string;
  targetItem?: string;
  targetChar?: string;
  targetLessonId?: string;
  estimatedMin: number;
  skill: AnalyticsSkill;
}

export interface AnalyticsSummary {
  isEmpty: boolean;
  streakAndMinutes: StudyStreakAndMinutes;
  radar: FiveSkillRadarPoint[];
  overallReadinessPct: number;
  heatmap30d: DailyActivityPoint[];
  trends7d: SkillTrendsSeries;
  trends30d: SkillTrendsSeries;
  mistakes: MistakeDiagnosis[];
  coach: OptimizationCoachReport;
}

export type AnalyticsProgressSnapshot = StudyProgressState;
