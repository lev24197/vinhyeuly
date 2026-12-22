export type DialogueSpeaker = 'A' | 'B';

export interface DialogueTurn {
  id: string;
  speaker: DialogueSpeaker;
  speakerLabelVi: string;
  hanzi: string;
  pinyin: string;
  tones: number[];
  vietnamese: string;
  sandhiNote?: string;
  grammarLessonIds: string[];
}

export interface DialogueScript {
  id: string;
  order: number;
  title: string;
  subtitleVi: string;
  situationVi: string;
  difficulty: 'HSK 1' | 'HSK 1–2';
  turns: DialogueTurn[];
}

export interface TypingRuleCard {
  id: string;
  order: number;
  title: string;
  summaryVi: string;
  inputKeyExample: string;
  outputExample: string;
  tipVi: string;
}

export interface ToneNumberDrillItem {
  id: string;
  displayPinyin: string;
  hanziAnchor: string;
  spokenText: string;
  acceptedInputs: string[];
  hintVi: string;
}

export interface ImeCandidateOption {
  index: number;
  hanzi: string;
  pinyin: string;
  noteVi: string;
}

export interface ImeSimulateItem {
  id: string;
  targetHanzi: string;
  targetPinyin: string;
  promptVi: string;
  expectedQuery: string;
  acceptedQueries: string[];
  candidates: ImeCandidateOption[];
  correctCandidateIndex: number;
  tipVi: string;
}

export interface UmlautDrillItem {
  id: string;
  displayPinyin: string;
  hanziAnchor: string;
  acceptedInputs: string[];
  usesVKey: boolean;
  ruleExplanationVi: string;
}

export interface TypingEvaluationResult {
  correct: boolean;
  normalizedInput: string;
  feedbackVi: string;
}
