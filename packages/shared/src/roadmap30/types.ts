export type RoadmapTargetTab =
  | 'pronunciation'
  | 'writing'
  | 'grammar'
  | 'listening'
  | 'practice'
  | 'resources';

export type RoadmapSkillTag =
  | 'pinyin'
  | 'tones'
  | 'writing'
  | 'radicals'
  | 'grammar'
  | 'listening'
  | 'typing'
  | 'dialogue'
  | 'resources';

export interface DayTask {
  id: string;
  title: string;
  detail: string;
  targetTab: RoadmapTargetTab;
  targetSubTab?: string;
  targetChar?: string;
  targetLessonId?: string;
  targetResourceId?: string;
  durationMin: number;
  skillTag: RoadmapSkillTag;
}

export interface DayPlan {
  day: number;
  week: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  estimatedMin: number;
  focusPillars: readonly RoadmapSkillTag[];
  tasks: readonly DayTask[];
  tipForViet: string;
  ankiPairingNote: string;
  isMilestone?: boolean;
}

export interface WeekMeta {
  week: 1 | 2 | 3 | 4;
  dayRange: readonly [number, number];
  title: string;
  shortTitle: string;
  subtitle: string;
  milestoneBadge: string;
  sealChar: string;
  summaryVi: string;
}

export interface Plan30ProgressState {
  startedAt: string;
  currentDay: number;
  completedTaskIds: string[];
  completedDays: number[];
}

export interface DayCompletionInfo {
  day: number;
  completedCount: number;
  totalCount: number;
  percent: number;
  isComplete: boolean;
}

export interface WeekCompletionInfo {
  week: 1 | 2 | 3 | 4;
  completedDaysCount: number;
  totalDaysCount: number;
  completedTasksCount: number;
  totalTasksCount: number;
  percent: number;
  isComplete: boolean;
}

export interface OverallPlan30Stats {
  completedDaysCount: number;
  totalDays: number;
  completedTasksCount: number;
  totalTasksCount: number;
  overallPercent: number;
  activeDay: number;
  completedWeeks: (1 | 2 | 3 | 4)[];
  isGraduated: boolean;
}
