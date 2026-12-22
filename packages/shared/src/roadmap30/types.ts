export type RoadmapTargetTab =
  | 'pronunciation'
  | 'writing'
  | 'grammar'
  | 'listening'
  | 'practice'
  | 'resources';

export type RoadmapSkillTag =
  | 'Pinyin'
  | 'Thanh điệu %'
  | 'Viết nét %'
  | 'Bộ thủ'
  | 'Ngữ pháp'
  | 'Luyện nghe'
  | 'Gõ IME'
  | 'Hội thoại'
  | 'Tài nguyên';

export type DayVisualId =
  | 'tone-chao-5'
  | 'mouth-aspiration'
  | 'mouth-u-umlaut'
  | 'mouth-retroflex-vs-flat'
  | 'mouth-nasal-n-ng'
  | 'strokes-8-yong'
  | 'stroke-rules-7'
  | 'sandhi-33-bu-yi'
  | 'tone-pair-matrix-visual'
  | 'radical-positions'
  | 'grammar-svo-vs-de'
  | 'grammar-hen-adj'
  | 'grammar-measure-words'
  | 'grammar-bu-vs-mei'
  | 'grammar-question-forms'
  | 'grammar-time-place-order'
  | 'grammar-location-direction'
  | 'grammar-modal-verbs'
  | 'grammar-aspect-le-guo-zai'
  | 'grammar-de-bi-conj'
  | 'ime-keyboard-flow'
  | 'anki-30min-cycle';

export interface DayTheoryExample {
  hanzi: string;
  pinyin: string;
  gloss: string;
  speakText?: string;
  practiceChar?: string; // single char present in hanziCore.json for 1-tap writing jump
}

export interface DayTheoryTable {
  headers: string[];
  rows: string[][];
}

export interface DayTheorySection {
  id: string;
  title: string;
  badge?: string;
  summary: string;
  bullets: string[];
  table?: DayTheoryTable;
  examples?: DayTheoryExample[];
  visualId?: DayVisualId;
  visualCaption?: string;
}

export interface DayTheoryCheckItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DayTask {
  id: string;
  title: string;
  detail: string;
  passCriteria: string; // e.g. "Đạt ≥ 75% ở 4 thanh đơn"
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
  focusPillars: RoadmapSkillTag[];
  learningOutcomes: string[]; // 2-3 clear "Sau hôm nay bạn sẽ làm được gì?" items
  theorySections: DayTheorySection[]; // 2-3 thorough theory sections with visuals, tables & audio examples
  theoryCheck: DayTheoryCheckItem[]; // 2 conceptual mini-quiz items before Practice
  practiceIntro: string; // Short bridge from theory -> practice
  tasks: DayTask[]; // 3-4 hands-on practice tasks
  tipForViet: string;
  ankiPairingNote: string;
}

export interface WeekMeta {
  week: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  dayStart: number;
  dayEnd: number;
  milestoneLabel: string;
}

export interface Plan30ProgressState {
  startedAt: number | null;
  currentDay: number;
  completedTaskIds: string[];
  completedDays: number[];
  completedTheoryDays: number[];
}

export interface DayCompletionInfo {
  day: number;
  totalTasks: number;
  completedTasks: number;
  percent: number;
  isComplete: boolean;
  theoryDone: boolean;
}

export interface WeekCompletionInfo {
  week: 1 | 2 | 3 | 4;
  totalDays: number;
  completedDays: number;
  percent: number;
  isComplete: boolean;
}

export interface OverallPlan30Stats {
  completedDaysCount: number;
  totalDays: number;
  completedTasksCount: number;
  totalTasksCount: number;
  completedTheoryDaysCount: number;
  percent: number;
  activeDay: number;
  completedWeeks: number;
}
