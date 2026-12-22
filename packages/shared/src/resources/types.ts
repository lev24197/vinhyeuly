export type ResourceCategory = 'pronunciation' | 'writing' | 'grammar' | 'typing';

export interface CheatSheetTable {
  headers: readonly string[];
  rows: readonly (readonly string[])[];
  caption?: string;
}

export interface CheatSheetPracticeTarget {
  label: string;
  tab: 'home' | 'pronunciation' | 'tones' | 'pinyin' | 'writing' | 'grammar' | 'listening' | 'practice' | 'situations';
  subTab?: string;
  char?: string;
  lessonId?: string;
}

export interface CheatSheetSection {
  id: string;
  heading: string;
  summary?: string;
  bullets?: readonly string[];
  table?: CheatSheetTable;
  trapNote?: string;
  practiceTarget?: CheatSheetPracticeTarget;
}

export interface CheatSheetDoc {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  category: ResourceCategory;
  badge: string;
  readTimeMin: number;
  keywords: readonly string[];
  sections: readonly CheatSheetSection[];
}

export interface StudyGuideStep {
  stepNumber: number;
  title: string;
  durationLabel: string;
  toolLabel: string;
  description: string;
  tipVi?: string;
  actionTab?: 'home' | 'pronunciation' | 'tones' | 'pinyin' | 'writing' | 'grammar' | 'listening' | 'practice' | 'situations' | 'plan30' | 'resources';
  actionSubTab?: string;
}

export interface StudyGuideResourceLink {
  title: string;
  platform: string;
  level: string;
  description: string;
  usageTip: string;
}

export interface StudyGuideDoc {
  id: string;
  title: string;
  subtitle: string;
  category: 'anki-workflow' | 'immersion' | 'ime-setup';
  badge: string;
  introVi: string;
  steps?: readonly StudyGuideStep[];
  checklist?: readonly {
    title: string;
    detail: string;
    tag?: string;
  }[];
  links?: readonly StudyGuideResourceLink[];
}

export interface WorksheetCharEntry {
  char: string;
  pinyin: string;
  note?: string;
}

export interface WorksheetPreset {
  id: string;
  title: string;
  subtitle: string;
  category: 'strokes' | 'stages' | 'radicals' | 'hsk1' | 'anki';
  chars: readonly WorksheetCharEntry[];
  recommendedGrid: 'mizige' | 'tianzige';
  recommendedCols: number;
}
