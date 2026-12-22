import { DIALOGUE_SCRIPTS } from './dialogues.js';
import type {
  DialogueScript,
  ImeSimulateItem,
  ToneNumberDrillItem,
  TypingEvaluationResult,
  UmlautDrillItem,
} from './types.js';

export function normalizeTypingInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, ' ');
}

export function evaluateToneNumberTyping(
  item: ToneNumberDrillItem,
  rawInput: string
): TypingEvaluationResult {
  const normalized = normalizeTypingInput(rawInput).replace(/\s+/g, '');
  const ok = item.acceptedInputs.includes(normalized);
  if (ok) {
    return {
      correct: true,
      normalizedInput: normalized,
      feedbackVi: `Chính xác! ${item.displayPinyin} (${item.hanziAnchor}) gõ chuẩn là "${item.acceptedInputs[0]}".`,
    };
  }
  return {
    correct: false,
    normalizedInput: normalized,
    feedbackVi: `Chưa khớp. Gợi ý: ${item.hintVi} (Đáp án: ${item.acceptedInputs[0]}).`,
  };
}

export function evaluateImeQuery(
  item: ImeSimulateItem,
  rawQuery: string
): boolean {
  const normalized = normalizeTypingInput(rawQuery);
  return item.acceptedQueries.some((q) => q.toLowerCase() === normalized);
}

export function evaluateImeSelection(
  item: ImeSimulateItem,
  rawQuery: string,
  candidateIndex: number
): TypingEvaluationResult {
  const normalized = normalizeTypingInput(rawQuery);
  const queryOk = evaluateImeQuery(item, rawQuery);
  if (!queryOk) {
    return {
      correct: false,
      normalizedInput: normalized,
      feedbackVi: `Chuỗi Pinyin chưa đúng. Hãy gõ "${item.expectedQuery}" rồi chọn ứng viên số ${item.correctCandidateIndex}.`,
    };
  }
  if (candidateIndex === item.correctCandidateIndex) {
    return {
      correct: true,
      normalizedInput: normalized,
      feedbackVi: `Tuyệt vời! Bạn đã gõ "${item.expectedQuery}" → chọn đúng "${item.targetHanzi}". ${item.tipVi}`,
    };
  }
  return {
    correct: false,
    normalizedInput: normalized,
    feedbackVi: `Chuỗi Pinyin đúng rồi, nhưng chữ mục tiêu "${item.targetHanzi}" nằm ở vị trí số ${item.correctCandidateIndex}.`,
  };
}

export function evaluateUmlautTyping(
  item: UmlautDrillItem,
  rawInput: string
): TypingEvaluationResult {
  const normalized = normalizeTypingInput(rawInput).replace(/\s+/g, '');
  const ok = item.acceptedInputs.includes(normalized);
  if (ok) {
    return {
      correct: true,
      normalizedInput: normalized,
      feedbackVi: `Chuẩn! ${item.ruleExplanationVi}`,
    };
  }
  return {
    correct: false,
    normalizedInput: normalized,
    feedbackVi: `Chưa đúng ("${item.acceptedInputs[0]}"). ${item.ruleExplanationVi}`,
  };
}

export function getDialogueById(id: string): DialogueScript | undefined {
  return DIALOGUE_SCRIPTS.find((d) => d.id === id);
}

export function extractDialogueGrammarIds(script: DialogueScript): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const turn of script.turns) {
    for (const gid of turn.grammarLessonIds) {
      if (!seen.has(gid)) {
        seen.add(gid);
        ordered.push(gid);
      }
    }
  }
  return ordered;
}
