export type GrammarLevelId = 1 | 2 | 3 | 4;

export type FormulaRole =
  | 'subject'
  | 'time'
  | 'place'
  | 'verb'
  | 'particle'
  | 'object'
  | 'modifier'
  | 'negation';

export interface FormulaBlock {
  label: string;
  zhHint?: string;
  role: FormulaRole;
  optional?: boolean;
}

export interface GrammarExampleChunk {
  hanzi: string;
  pinyin: string;
  tones: number[];
  gloss: string;
  role?: FormulaRole;
}

export interface GrammarExample {
  hanzi: string;
  pinyin: string;
  toneDigits: string;
  vietnamese: string;
  note?: string;
  chunks: GrammarExampleChunk[];
}

export interface VietnameseContrast {
  wrongHanzi: string;
  wrongPinyin: string;
  wrongReason: string;
  rightHanzi: string;
  rightPinyin: string;
  rightExplanation: string;
}

export interface WordOrderTile {
  id: string;
  hanzi: string;
  pinyin: string;
  gloss: string;
}

export interface WordOrderDrillItem {
  id: string;
  promptVi: string;
  hint: string;
  tiles: WordOrderTile[];
  /** Accepted sequences of tile IDs (supports valid word-order variants like Time+S vs S+Time). */
  acceptedOrders: string[][];
  explanationVi: string;
}

export interface ErrorSpotSegment {
  id: string;
  hanzi: string;
  pinyin: string;
  gloss: string;
}

export interface ErrorSpotOption {
  id: string;
  hanzi: string;
  pinyin: string;
  labelVi: string;
}

export interface ErrorSpotDrillItem {
  id: string;
  promptVi: string;
  sentenceMeaningVi: string;
  segments: ErrorSpotSegment[];
  wrongSegmentId: string;
  fixOptions: ErrorSpotOption[];
  correctFixId: string;
  correctedHanzi: string;
  correctedPinyin: string;
  explanationVi: string;
}

export interface FillBlankOption {
  id: string;
  hanzi: string;
  pinyin: string;
  gloss: string;
}

export interface FillBlankDrillItem {
  id: string;
  beforeHanzi: string;
  beforePinyin: string;
  afterHanzi: string;
  afterPinyin: string;
  meaningVi: string;
  options: FillBlankOption[];
  correctOptionId: string;
  explanationVi: string;
}

export interface GrammarLesson {
  id: string;
  order: number;
  level: GrammarLevelId;
  title: string;
  patternTitle: string;
  summaryVi: string;
  formula: FormulaBlock[];
  vietnameseContrast: VietnameseContrast;
  keyPointsVi: string[];
  examples: GrammarExample[];
  wordOrderDrills: WordOrderDrillItem[];
  errorSpotDrills: ErrorSpotDrillItem[];
  fillBlankDrills: FillBlankDrillItem[];
}

export interface GrammarLevelMeta {
  id: GrammarLevelId;
  title: string;
  subtitle: string;
  lessonCount: number;
}

export interface DrillEvaluationResult {
  correct: boolean;
  feedbackVi: string;
}
