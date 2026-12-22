import type { MandarinTone } from '../pinyin/types.js';

export interface YinConfig {
  sampleRate: number;
  minHz: number;
  maxHz: number;
  rmsThreshold: number;
  yinThreshold: number;
  frameSize: number;
  hopSize: number;
}

export interface PitchFrame {
  timeMs: number;
  f0Hz: number | null;
  rms: number;
  cmndfMin: number;
  voiced: boolean;
}

export interface SpeakerBaseline {
  fBaseHz: number;
  deltaSt: number;
  calibrated: boolean;
  sampleCount: number;
  updatedAt: number;
}

export interface ChaoPoint {
  t: number; // normalized 0..1 within syllable
  chao: number; // Chao 5-level scale 1..5
  f0Hz: number;
  timeMs: number;
  rms: number;
}

export interface ToneScoreBreakdown {
  shapeScore: number;
  slopeScore: number;
  registerScore: number;
  totalScore: number;
}

export type ScoreGradeTier = 'S' | 'A' | 'B' | 'C' | 'D';

export interface ToneEvaluationResult {
  expectedTone: MandarinTone;
  effectiveTone: MandarinTone;
  halfThirdApplied: boolean;
  score: number;
  grade: ScoreGradeTier;
  breakdown: ToneScoreBreakdown;
  detectedClosestTone: 1 | 2 | 3 | 4;
  allToneScores: Record<1 | 2 | 3 | 4, number>;
  confusionDiagnosticVi: string | null;
  coachingTipVi: string;
  userChaoPoints: ChaoPoint[];
  targetChaoCurve: { t: number; chao: number }[];
  voicedDurationMs: number;
  medianF0Hz: number | null;
  enoughSpeech: boolean;
}

export interface SyllablePairToneResult {
  syllables: [ToneEvaluationResult, ToneEvaluationResult];
  sandhiApplied: boolean;
  sandhiLabelVi?: string;
  overallScore: number;
  grade: ScoreGradeTier;
  splitIndex: number;
  fullUserChaoPoints: ChaoPoint[];
}

export interface ParsedSyllable {
  initial: string;
  final: string;
  tone: MandarinTone;
  base: string;
  raw: string;
}

export interface VietnameseTrapHit {
  trapId: string;
  pairLabel: string;
  expected: string;
  actual: string;
  tipVi: string;
}

export interface AlignedSyllableDiff {
  expected?: ParsedSyllable;
  actual?: ParsedSyllable;
  status: 'exact' | 'tone-mismatch' | 'consonant-trap' | 'final-mismatch' | 'missing' | 'extra';
  trapId?: string;
}

export interface PinyinMatchResult {
  score: number;
  bestAlternativeIndex: number;
  bestAlternativeRaw: string;
  aligned: AlignedSyllableDiff[];
  traps: VietnameseTrapHit[];
  summaryVi: string;
}
