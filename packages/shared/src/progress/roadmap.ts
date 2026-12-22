import type {
  RoadmapMilestone,
  RoadmapStageSummary,
  StudyProgressState,
} from './types.js';

export const TOTAL_GRAMMAR_LESSONS = 26;
export const TOTAL_TONE_PAIRS = 16;
export const TOTAL_DIALOGUES = 12;

export const ALL_16_TONE_PAIR_KEYS: readonly string[] = [
  '1-1', '1-2', '1-3', '1-4',
  '2-1', '2-2', '2-3', '2-4',
  '3-1', '3-2', '3-3', '3-4',
  '4-1', '4-2', '4-3', '4-4',
] as const;

function pct(current: number, target: number): number {
  if (target <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

function countCompletedGrammarInRange(
  state: StudyProgressState,
  fromOrder: number,
  toOrder: number
): number {
  let count = 0;
  for (let i = fromOrder; i <= toOrder; i++) {
    const id = `g${String(i).padStart(2, '0')}`;
    if ((state.grammarCompleted[id]?.bestScore ?? 0) >= 60) {
      count++;
    }
  }
  return count;
}

function countGreenTonePairs(state: StudyProgressState, threshold = 75): number {
  let count = 0;
  for (const key of ALL_16_TONE_PAIR_KEYS) {
    if ((state.tonePairScores[key] ?? 0) >= threshold) count++;
  }
  return count;
}

function countMasteredChars(state: StudyProgressState, threshold = 80): number {
  return Object.values(state.writingScores).filter((s) => s.best >= threshold).length;
}

function countPracticedTones(state: StudyProgressState, threshold = 75): number {
  let count = 0;
  for (const t of ['1', '2', '3', '4']) {
    if ((state.toneScores[t]?.best ?? 0) >= threshold) count++;
  }
  return count;
}

function countListeningCorrect(state: StudyProgressState, prefix?: string): number {
  let sum = 0;
  for (const [k, stat] of Object.entries(state.listeningStats)) {
    if (!prefix || k.startsWith(prefix)) {
      sum += stat.correct;
    }
  }
  return sum;
}

function countPracticeByPrefix(state: StudyProgressState, prefix: string): number {
  return Object.entries(state.practiceCompleted).filter(
    ([id, score]) => id.startsWith(prefix) && score >= 60
  ).length;
}

/**
 * Evaluates the 4-stage / 14-milestone 0 → HSK 1–2 Active Skill Roadmap.
 */
export function evaluateSkillRoadmap(state: StudyProgressState): RoadmapStageSummary[] {
  const tonesDone = countPracticedTones(state, 75);
  const chars80 = countMasteredChars(state, 80);
  const tonePairs75 = countGreenTonePairs(state, 75);
  const gLvl1 = countCompletedGrammarInRange(state, 1, 7);
  const gLvl2 = countCompletedGrammarInRange(state, 8, 13);
  const gLvl3 = countCompletedGrammarInRange(state, 14, 19);
  const gLvl4 = countCompletedGrammarInRange(state, 20, 26);
  const listenTotalCorrect = countListeningCorrect(state);
  const pairListenCorrect = countListeningCorrect(state, 'pair:');
  const typingCount = countPracticeByPrefix(state, 'typing:');
  const dialogueCount = countPracticeByPrefix(state, 'dialogue:');
  const ankiPracticed = state.ankiWritingQueue.filter(
    (ch) => (state.writingScores[ch]?.best ?? 0) >= 75
  ).length;

  const milestones: RoadmapMilestone[] = [
    // Stage 1: Làm Chủ Âm & Nét (4 milestones)
    {
      id: 'm01',
      stage: 1,
      order: 1,
      title: 'Làm chủ 4 thanh điệu cơ bản',
      descriptionVi: 'Đạt tối thiểu 75% cho cả 4 thanh đơn (T1–T4) trên biểu đồ cao độ.',
      targetTab: 'pronunciation',
      targetSubHint: 'tones',
      metricLabel: `${tonesDone}/4 thanh`,
      currentValue: tonesDone,
      targetValue: 4,
      percent: pct(tonesDone, 4),
      completed: tonesDone >= 4,
    },
    {
      id: 'm02',
      stage: 1,
      order: 2,
      title: 'Viết chuẩn 10 chữ nét đơn đầu tiên',
      descriptionVi: 'Hoàn thành 10 chữ Hán đầu tiên với độ chính xác nét ≥ 80%.',
      targetTab: 'writing',
      metricLabel: `${Math.min(chars80, 10)}/10 chữ`,
      currentValue: Math.min(chars80, 10),
      targetValue: 10,
      percent: pct(chars80, 10),
      completed: chars80 >= 10,
    },
    {
      id: 'm03',
      stage: 1,
      order: 3,
      title: 'Mở khóa 6 cặp thanh 2 âm tiết',
      descriptionVi: 'Đạt ≥ 75% cho 6/16 ô trong Ma trận 16 cặp thanh điệu (4×4).',
      targetTab: 'pronunciation',
      targetSubHint: 'tones',
      metricLabel: `${Math.min(tonePairs75, 6)}/6 cặp`,
      currentValue: Math.min(tonePairs75, 6),
      targetValue: 6,
      percent: pct(tonePairs75, 6),
      completed: tonePairs75 >= 6,
    },
    {
      id: 'm04',
      stage: 1,
      order: 4,
      title: 'Nghe nhận diện 15 câu âm & thanh',
      descriptionVi: 'Trả lời đúng 15 câu bất kỳ trong phòng Luyện Nghe.',
      targetTab: 'listening',
      metricLabel: `${Math.min(listenTotalCorrect, 15)}/15 câu`,
      currentValue: Math.min(listenTotalCorrect, 15),
      targetValue: 15,
      percent: pct(listenTotalCorrect, 15),
      completed: listenTotalCorrect >= 15,
    },

    // Stage 2: Ghép Câu & Nghe Rõ (4 milestones)
    {
      id: 'm05',
      stage: 2,
      order: 5,
      title: 'Hoàn tất Ngữ pháp Cấp 1 (Nền tảng câu)',
      descriptionVi: 'Hoàn thành 7/7 bài Cấp 1 (S+V+O, 是, 很, 的, Lượng từ, 有, 二/两).',
      targetTab: 'grammar',
      metricLabel: `${gLvl1}/7 bài`,
      currentValue: gLvl1,
      targetValue: 7,
      percent: pct(gLvl1, 7),
      completed: gLvl1 >= 7,
    },
    {
      id: 'm06',
      stage: 2,
      order: 6,
      title: 'Hoàn tất Ngữ pháp Cấp 2 (Hỏi & Phủ định)',
      descriptionVi: 'Làm chủ 6/6 bài Cấp 2 (吗/呢, V不V, từ hỏi, 几/多少, 不 vs 没, 还是).',
      targetTab: 'grammar',
      metricLabel: `${gLvl2}/6 bài`,
      currentValue: gLvl2,
      targetValue: 6,
      percent: pct(gLvl2, 6),
      completed: gLvl2 >= 6,
    },
    {
      id: 'm07',
      stage: 2,
      order: 7,
      title: 'Viết vững 40 chữ cấu trúc cơ bản',
      descriptionVi: 'Đạt ≥ 80% cho 40 chữ thuộc bộ thủ & cấu trúc sơ cấp.',
      targetTab: 'writing',
      metricLabel: `${Math.min(chars80, 40)}/40 chữ`,
      currentValue: Math.min(chars80, 40),
      targetValue: 40,
      percent: pct(chars80, 40),
      completed: chars80 >= 40,
    },
    {
      id: 'm08',
      stage: 2,
      order: 8,
      title: 'Phân biệt cặp âm dễ nhầm của người Việt',
      descriptionVi: 'Đạt 20 câu đúng ở mục Cặp âm tối thiểu (b/p, z/zh, j/q/x, u/ü...).',
      targetTab: 'listening',
      metricLabel: `${Math.min(pairListenCorrect, 20)}/20 câu`,
      currentValue: Math.min(pairListenCorrect, 20),
      targetValue: 20,
      percent: pct(pairListenCorrect, 20),
      completed: pairListenCorrect >= 20,
    },

    // Stage 3: Phản Xạ Thực Chiến (3 milestones)
    {
      id: 'm09',
      stage: 3,
      order: 9,
      title: 'Hoàn tất Ngữ pháp Cấp 3 (Thời gian & Vị trí)',
      descriptionVi: 'Làm chủ 6/6 bài Cấp 3 (khung STPVO, 在+địa điểm trước V, phương vị từ).',
      targetTab: 'grammar',
      metricLabel: `${gLvl3}/6 bài`,
      currentValue: gLvl3,
      targetValue: 6,
      percent: pct(gLvl3, 6),
      completed: gLvl3 >= 6,
    },
    {
      id: 'm10',
      stage: 3,
      order: 10,
      title: 'Thành thạo gõ Pinyin & quy tắc v → ü',
      descriptionVi: 'Hoàn thành 3 chế độ Luyện Gõ Pinyin IME (số thanh, IME ứng viên, ü/v).',
      targetTab: 'practice',
      targetSubHint: 'typing',
      metricLabel: `${Math.min(typingCount, 3)}/3 chế độ`,
      currentValue: Math.min(typingCount, 3),
      targetValue: 3,
      percent: pct(typingCount, 3),
      completed: typingCount >= 3,
    },
    {
      id: 'm11',
      stage: 3,
      order: 11,
      title: 'Thực hành 6 hội thoại sinh tồn đầu tiên',
      descriptionVi: 'Đóng vai & Shadowing hoàn tất 6/12 hội thoại đời sống cơ bản.',
      targetTab: 'practice',
      targetSubHint: 'dialogue',
      metricLabel: `${Math.min(dialogueCount, 6)}/6 hội thoại`,
      currentValue: Math.min(dialogueCount, 6),
      targetValue: 6,
      percent: pct(dialogueCount, 6),
      completed: dialogueCount >= 6,
    },

    // Stage 4: Tự Tin HSK 1–2 (3 milestones)
    {
      id: 'm12',
      stage: 4,
      order: 12,
      title: 'Chinh phục Ngữ pháp Cấp 4 (了, 过, 得, 比)',
      descriptionVi: 'Hoàn thành trọn bộ 7/7 bài Cấp 4 (năng nguyện, tiếp diễn, câu phức).',
      targetTab: 'grammar',
      metricLabel: `${gLvl4}/7 bài`,
      currentValue: gLvl4,
      targetValue: 7,
      percent: pct(gLvl4, 7),
      completed: gLvl4 >= 7,
    },
    {
      id: 'm13',
      stage: 4,
      order: 13,
      title: 'Phủ xanh trọn vẹn Ma trận 16 cặp thanh',
      descriptionVi: 'Đạt ≥ 75% cho toàn bộ 16/16 ô kết hợp thanh điệu (4×4).',
      targetTab: 'pronunciation',
      targetSubHint: 'tones',
      metricLabel: `${tonePairs75}/16 cặp`,
      currentValue: tonePairs75,
      targetValue: TOTAL_TONE_PAIRS,
      percent: pct(tonePairs75, TOTAL_TONE_PAIRS),
      completed: tonePairs75 >= TOTAL_TONE_PAIRS,
    },
    {
      id: 'm14',
      stage: 4,
      order: 14,
      title: 'Vững tay bút (100+ chữ) & 12 Hội thoại',
      descriptionVi:
        'Đạt ≥ 80% cho 100 chữ Hán (kể cả chữ Kèm Anki) hoặc hoàn tất 12/12 hội thoại.',
      targetTab: 'writing',
      metricLabel: `${Math.min(chars80 + ankiPracticed, 100)}/100 chữ · ${dialogueCount}/12 thoại`,
      currentValue: Math.min(chars80, 100) + Math.min(dialogueCount, TOTAL_DIALOGUES) * 5,
      targetValue: 160,
      percent: pct(Math.min(chars80, 100) + Math.min(dialogueCount, TOTAL_DIALOGUES) * 5, 160),
      completed: chars80 >= 100 && dialogueCount >= TOTAL_DIALOGUES,
    },
  ];

  const stageMeta: readonly {
    stage: 1 | 2 | 3 | 4;
    title: string;
    subtitleVi: string;
    weekHint: string;
  }[] = [
    {
      stage: 1,
      title: 'Giai đoạn 1: Làm Chủ Âm & Nét',
      subtitleVi: 'Thanh điệu chuẩn cao độ, 8 nét cơ bản & 7 quy tắc bút thuận',
      weekHint: 'Tuần 1–2',
    },
    {
      stage: 2,
      title: 'Giai đoạn 2: Ghép Câu & Nghe Rõ',
      subtitleVi: 'Ngữ pháp Cấp 1–2, bộ thủ cấu tạo & cặp âm dễ nhầm của người Việt',
      weekHint: 'Tuần 3–5',
    },
    {
      stage: 3,
      title: 'Giai đoạn 3: Phản Xạ Thực Chiến',
      subtitleVi: 'Khung STPVO, gõ Pinyin IME tốc độ & đóng vai hội thoại',
      weekHint: 'Tuần 6–8',
    },
    {
      stage: 4,
      title: 'Giai đoạn 4: Tự Tin HSK 1–2',
      subtitleVi: 'Trạng thái 了/过/得/比, 16/16 cặp thanh & viết vững song hành Anki',
      weekHint: 'Tuần 9–12',
    },
  ];

  return stageMeta.map((meta) => {
    const stageMilestones = milestones.filter((m) => m.stage === meta.stage);
    const completedCount = stageMilestones.filter((m) => m.completed).length;
    const avgPct = Math.round(
      stageMilestones.reduce((acc, m) => acc + m.percent, 0) / Math.max(1, stageMilestones.length)
    );
    return {
      ...meta,
      milestones: stageMilestones,
      completedCount,
      percent: avgPct,
    };
  });
}
