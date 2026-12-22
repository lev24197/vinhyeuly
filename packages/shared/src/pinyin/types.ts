export type MandarinTone = 1 | 2 | 3 | 4 | 5;

export type InitialGroupId =
  | 'labial'
  | 'alveolar'
  | 'velar'
  | 'palatal'
  | 'dental'
  | 'retroflex';

export type MouthPoseId = InitialGroupId | 'umlaut';

export interface InitialItem {
  symbol: string;
  groupId: InitialGroupId;
  ipa: string;
  aspirated: boolean;
  vietAnchor: string;
  mouthTip: string;
  confusionTrap?: string;
  exampleSyllable: string;
  exampleTone: MandarinTone;
  exampleHanzi: string;
}

export interface InitialGroup {
  id: InitialGroupId;
  nameVi: string;
  shortNameVi: string;
  subtitleVi: string;
  tongueZoneVi: string;
  articulationSummaryVi: string;
  svgPoseId: MouthPoseId;
  initials: InitialItem[];
}

export type FinalCategoryId = 'simple' | 'compound' | 'nasal-n' | 'nasal-ng' | 'special';

export interface FinalItem {
  symbol: string;
  writtenForm?: string;
  category: FinalCategoryId;
  ipa: string;
  vietAnchor: string;
  mouthTip: string;
  notesVi: string;
  exampleSyllable: string;
  exampleTone: MandarinTone;
  exampleHanzi: string;
}

export interface SpellingRule {
  id: string;
  order: number;
  titleVi: string;
  summaryVi: string;
  examples: {
    raw: string;
    written: string;
    noteVi: string;
  }[];
}

export interface PinyinSyllableMeta {
  syllable: string;
  initial: string;
  final: string;
  groupId: InitialGroupId | 'zero';
  tones: MandarinTone[];
  sampleHanzi: Partial<Record<MandarinTone, string>>;
  vietTip?: string;
  trapId?: string;
}

export type SandhiRuleType = 't3-t3' | 'bu' | 'yi' | 'half-t3';

export interface SandhiSyllableInput {
  syllable: string;
  tone: MandarinTone;
  hanzi?: string;
}

export interface SandhiSyllableOutput {
  syllable: string;
  baseTone: MandarinTone;
  surfaceTone: MandarinTone;
  halfThird: boolean;
  markedBase: string;
  markedSurface: string;
  ruleApplied?: SandhiRuleType;
  hanzi?: string;
}

export interface SandhiPracticeItem {
  id: string;
  rule: SandhiRuleType;
  hanzi: string;
  syllables: SandhiSyllableInput[];
  explanationVi: string;
}

export type MinimalPairCategory =
  | 'aspiration'
  | 'sibilant'
  | 'palatal'
  | 'vowel'
  | 'nasal';

export interface MinimalPairExample {
  id: string;
  a: {
    syllable: string;
    tone: MandarinTone;
    marked: string;
    hanzi: string;
  };
  b: {
    syllable: string;
    tone: MandarinTone;
    marked: string;
    hanzi: string;
  };
  tipVi: string;
}

export interface MinimalPairPack {
  id: string;
  pairLabel: string;
  category: MinimalPairCategory;
  mouthPoseA: MouthPoseId;
  mouthPoseB: MouthPoseId;
  vietTrapTitle: string;
  mouthContrastVi: string;
  items: MinimalPairExample[];
}

export interface DictationSyllable {
  base: string;
  tone: MandarinTone;
  marked: string;
}

export interface DictationItem {
  id: string;
  level: 1 | 2 | 3;
  focusTagVi: string;
  hanzi: string;
  syllables: DictationSyllable[];
  hintVi: string;
}

export interface TonePairDrillItem {
  id: string;
  pairKey: `${1 | 2 | 3 | 4}-${1 | 2 | 3 | 4}`;
  tone1: 1 | 2 | 3 | 4;
  tone2: 1 | 2 | 3 | 4;
  hanzi: string;
  syllables: [SandhiSyllableInput, SandhiSyllableInput];
  markedBase: string;
  markedSurface: string;
  sandhiNoteVi?: string;
}

export interface ShadowingPhraseItem {
  id: string;
  stage: 1 | 2 | 3;
  hanzi: string;
  syllables: SandhiSyllableInput[];
  markedBase: string;
  markedSurface: string;
  sandhiBadges: string[];
  rhythmTipVi: string;
}
