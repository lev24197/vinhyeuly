import { GRAMMAR_LESSONS_LEVEL_1_2 } from './lessonsLevel12.js';
import { GRAMMAR_LESSONS_LEVEL_3_4 } from './lessonsLevel34.js';
import type {
  DrillEvaluationResult,
  ErrorSpotDrillItem,
  FillBlankDrillItem,
  GrammarLesson,
  GrammarLevelId,
  GrammarLevelMeta,
  WordOrderDrillItem,
} from './types.js';

export const GRAMMAR_LEVELS: readonly GrammarLevelMeta[] = [
  {
    id: 1,
    title: 'Cấp 1: Nền Tảng Câu',
    subtitle: 'S+V+O, 是, tính từ 很, đảo ngược 的, lượng từ, 有 & 二/两',
    lessonCount: 7,
  },
  {
    id: 2,
    title: 'Cấp 2: Câu Hỏi & Phủ Định',
    subtitle: '吗/呢, chính phản V不V, từ hỏi tại chỗ, 几/多少, 不 vs 没, 还是',
    lessonCount: 6,
  },
  {
    id: 3,
    title: 'Cấp 3: Thời Gian, Vị Trí & Di Chuyển',
    subtitle: 'Lớn→Nhỏ, STPVO, 在+nơi trước V, phương vị từ, phương tiện, 请/吧',
    lessonCount: 6,
  },
  {
    id: 4,
    title: 'Cấp 4: Trạng Thái, Năng Nguyện & Câu Phức',
    subtitle: '想/要/会/能/可以, 正在...呢, 了, 过, 得, 比 & cặp liên từ',
    lessonCount: 7,
  },
] as const;

export const GRAMMAR_LESSONS: readonly GrammarLesson[] = [
  ...GRAMMAR_LESSONS_LEVEL_1_2,
  ...GRAMMAR_LESSONS_LEVEL_3_4,
];

export function getGrammarLessonById(id: string): GrammarLesson | undefined {
  return GRAMMAR_LESSONS.find((l) => l.id === id);
}

export function getGrammarLessonsByLevel(level: GrammarLevelId): readonly GrammarLesson[] {
  return GRAMMAR_LESSONS.filter((l) => l.level === level);
}

export function evaluateWordOrder(
  item: WordOrderDrillItem,
  submittedTileIds: readonly string[]
): DrillEvaluationResult {
  if (submittedTileIds.length !== item.tiles.length) {
    return {
      correct: false,
      feedbackVi: 'Hãy xếp đầy đủ tất cả các khối từ trước khi kiểm tra nhé.',
    };
  }

  const isMatch = item.acceptedOrders.some(
    (order) =>
      order.length === submittedTileIds.length &&
      order.every((id, idx) => id === submittedTileIds[idx])
  );

  if (isMatch) {
    return {
      correct: true,
      feedbackVi: `Chính xác! ${item.explanationVi}`,
    };
  }

  const expectedSentence = item.acceptedOrders[0]
    .map((id) => item.tiles.find((t) => t.id === id)?.hanzi ?? '')
    .join(' ');

  return {
    correct: false,
    feedbackVi: `Chưa đúng trật tự tiếng Trung. Đáp án chuẩn: "${expectedSentence}". ${item.explanationVi}`,
  };
}

export function evaluateErrorSpot(
  item: ErrorSpotDrillItem,
  selectedSegmentId: string,
  selectedFixId: string
): DrillEvaluationResult {
  const segRight = selectedSegmentId === item.wrongSegmentId;
  const fixRight = selectedFixId === item.correctFixId;

  if (segRight && fixRight) {
    return {
      correct: true,
      feedbackVi: `Bắt lỗi rất chuẩn! Câu đúng: ${item.correctedHanzi} (${item.correctedPinyin}). ${item.explanationVi}`,
    };
  }

  if (!segRight) {
    const wrongSeg = item.segments.find((s) => s.id === item.wrongSegmentId);
    return {
      correct: false,
      feedbackVi: `Chỗ sai thực sự nằm ở khối "${wrongSeg?.hanzi ?? ''}". ${item.explanationVi}`,
    };
  }

  return {
    correct: false,
    feedbackVi: `Bạn đã tìm đúng vị trí sai, nhưng cách sửa đúng là: ${item.correctedHanzi}. ${item.explanationVi}`,
  };
}

export function evaluateFillBlank(
  item: FillBlankDrillItem,
  selectedOptionId: string
): DrillEvaluationResult {
  if (selectedOptionId === item.correctOptionId) {
    return {
      correct: true,
      feedbackVi: `Chuẩn xác! ${item.explanationVi}`,
    };
  }
  const rightOpt = item.options.find((o) => o.id === item.correctOptionId);
  return {
    correct: false,
    feedbackVi: `Đáp án đúng là "${rightOpt?.hanzi ?? ''}" (${rightOpt?.pinyin ?? ''}). ${item.explanationVi}`,
  };
}

export function computeLessonDrillScore(correctCount: number, totalCount: number): number {
  if (totalCount <= 0) return 0;
  const clamped = Math.max(0, Math.min(totalCount, correctCount));
  return Math.round((clamped / totalCount) * 100);
}
