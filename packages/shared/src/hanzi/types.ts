export interface HanziStrokeData {
  strokes: string[];
  medians: [number, number][][];
  radStrokes?: number[];
}

export type RawHanziData = HanziStrokeData;

export interface Point2D {
  x: number;
  y: number;
}

export interface RawPointerPoint extends Point2D {
  t: number;
  pressure?: number;
  pointerType?: 'mouse' | 'touch' | 'pen' | string;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  diag: number;
}

export type StrokeTypeId =
  | 'heng'
  | 'shu'
  | 'pie'
  | 'na'
  | 'dian'
  | 'ti'
  | 'zhe'
  | 'gou';

export interface NormalizedStroke {
  index: number;
  rawMedian: [number, number][];
  points: Point2D[];
  resampled: Point2D[];
  arcLength: number;
  bbox: BoundingBox;
  strokePath: string;
  isRadical: boolean;
  strokeType: StrokeTypeId;
}

export interface NormalizedHanziData {
  char: string;
  strokeCount: number;
  strokes: NormalizedStroke[];
  radStrokes: number[];
  bbox: BoundingBox;
}

export type WritingMode = 'demo' | 'trace' | 'guided' | 'freehand';
export type GridStyle = 'mizige' | 'tianzige' | 'huigongge' | 'blank';
export type HanziGradeTier = 'S' | 'A' | 'B' | 'C' | 'D';

export type StrokeFeedbackCode =
  | 'missing'
  | 'reversed'
  | 'out_of_order'
  | 'too_short'
  | 'too_long'
  | 'shifted_left'
  | 'shifted_right'
  | 'shifted_up'
  | 'shifted_down'
  | 'bad_curve'
  | 'great'
  | 'ok';

export interface StrokePairMetrics {
  shapeScore: number;
  directionScore: number;
  combinedScore: number;
  isReversed: boolean;
  meanDistance: number;
  frechetDistance: number;
  alignedDistance: number;
  lengthRatio: number;
  cosineSimilarity: number;
  dx: number;
  dy: number;
}

export interface StrokeScoreDetail {
  refIndex: number;
  userIndex: number | null;
  score: number;
  shapeScore: number;
  directionScore: number;
  isReversed: boolean;
  isOutOfOrder: boolean;
  lengthRatio: number;
  meanDistance: number;
  frechetDistance: number;
  strokeType: StrokeTypeId;
  feedbackCode: StrokeFeedbackCode;
  feedbackVi: string;
}

export interface SingleStrokeEvalResult {
  refIndex: number;
  score: number;
  shapeScore: number;
  directionScore: number;
  isReversed: boolean;
  wrongOrderTargetIndex: number | null;
  passed: boolean;
  feedbackCode: StrokeFeedbackCode;
  feedbackVi: string;
  strokeType: StrokeTypeId;
  lengthRatio: number;
  meanDistance: number;
  frechetDistance: number;
}

export interface HanziScoreBreakdown {
  shapeScore: number;
  directionScore: number;
  orderScore: number;
  proportionScore: number;
}

export interface HanziGradeResult {
  char: string;
  mode: WritingMode;
  totalScore: number;
  grade: HanziGradeTier;
  gradeLabelVi: string;
  summaryVi: string;
  breakdown: HanziScoreBreakdown;
  strokes: StrokeScoreDetail[];
  extraStrokeCount: number;
  missingStrokeCount: number;
  swappedPairs: [number, number][];
  proportionFeedbackVi: string | null;
  weakStrokeTypes: StrokeTypeId[];
}

export interface QuadraticSegment {
  p0: Point2D;
  cp: Point2D;
  p1: Point2D;
  widthStart: number;
  widthEnd: number;
}

export interface FundamentalStroke {
  id: string;
  strokeType: StrokeTypeId;
  category: 'basic8' | 'compound4';
  hanziName: string;
  pinyin: string;
  vietName: string;
  yongPart?: string;
  directionHint: string;
  tipVi: string;
  demoChars: readonly string[];
  svgPath: string;
  arrowHead: [number, number, number];
}

export interface StrokeOrderRule {
  id: string;
  number: number;
  titleVi: string;
  chineseRule: string;
  explanationVi: string;
  demoPair: readonly [string, string];
  highlightTipVi: string;
}

export interface StrokeOrderQuizItem {
  id: string;
  char: string;
  pinyin: string;
  ruleId: string;
  questionVi: string;
  options: readonly [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanationVi: string;
}

export type RadicalFamilyId = 'human' | 'nature' | 'life' | 'action';

export type RadicalSlot = '⿰' | '⿱' | '⿴' | '⿺' | '独';

export interface RadicalItem {
  id: string;
  radical: string;
  variant?: string;
  hanViet: string;
  pinyin: string;
  meaningVi: string;
  family: RadicalFamilyId;
  slot: RadicalSlot;
  pictographicNoteVi: string;
  demoChar: string;
  examples: readonly [string, string, string];
}

export type BeginnerStageId = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'stage5';

export interface BeginnerCharEntry {
  char: string;
  pinyin: string;
  hanViet: string;
  stage: BeginnerStageId;
  structure: RadicalSlot;
  radical: string;
  strokeCount: number;
  structureNoteVi: string;
}
