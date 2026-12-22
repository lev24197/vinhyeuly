import { applyToneMark, stripToneMarks } from './toneMarks.js';
import type {
  MandarinTone,
  SandhiPracticeItem,
  SandhiRuleType,
  SandhiSyllableInput,
  SandhiSyllableOutput,
} from './types.js';

/**
 * Applies standard spoken Mandarin Tone Sandhi rules to a syllable sequence:
 * 1. `不 (bu)` base T4 → T2 (`bú`) before T4.
 * 2. `一 (yi)` base T1 → T2 (`yí`) before T4; → T4 (`yì`) before T1/T2/T3 (when non-final).
 * 3. Consecutive Tone 3 (`3 + 3 → 2 + 3`, `3 + 3 + 3 → 2 + 2 + 3`).
 * 4. Half-third (`21`) marking when a surface Tone 3 precedes T1, T2, T4, or T5.
 */
export function applyToneSandhi(
  syllables: readonly SandhiSyllableInput[]
): SandhiSyllableOutput[] {
  if (syllables.length === 0) return [];

  const normalized = syllables.map((item) => ({
    base: stripToneMarks(item.syllable).base,
    tone: item.tone,
    hanzi: item.hanzi,
  }));

  const surfaceTones: MandarinTone[] = normalized.map((s) => s.tone);
  const rules: (SandhiRuleType | undefined)[] = normalized.map(() => undefined);
  const halfThirds: boolean[] = normalized.map(() => false);

  // Pass 1: Lexical sandhi for 不 (bù) and 一 (yī)
  for (let i = 0; i < normalized.length - 1; i++) {
    const cur = normalized[i];
    const next = normalized[i + 1];

    const isBu = (cur.hanzi === '不' || (!cur.hanzi && cur.base === 'bu')) && cur.tone === 4;
    if (isBu && next.tone === 4) {
      surfaceTones[i] = 2;
      rules[i] = 'bu';
      continue;
    }

    const isYi = (cur.hanzi === '一' || (!cur.hanzi && cur.base === 'yi')) && cur.tone === 1;
    if (isYi) {
      if (next.tone === 4) {
        surfaceTones[i] = 2;
        rules[i] = 'yi';
      } else if (next.tone === 1 || next.tone === 2 || next.tone === 3) {
        surfaceTones[i] = 4;
        rules[i] = 'yi';
      }
    }
  }

  // Pass 2: Third-tone sandhi (3 + 3 → 2 + 3; run of k>=2 consecutive T3s → first k-1 become T2)
  let runStart = -1;
  for (let i = 0; i <= surfaceTones.length; i++) {
    const isT3 = i < surfaceTones.length && surfaceTones[i] === 3;
    if (isT3 && runStart === -1) {
      runStart = i;
    } else if (!isT3 && runStart !== -1) {
      const runEnd = i - 1;
      if (runEnd > runStart) {
        for (let k = runStart; k < runEnd; k++) {
          surfaceTones[k] = 2;
          rules[k] = 't3-t3';
        }
      }
      runStart = -1;
    }
  }

  // Pass 3: Half-third (`21`) marking whenever surface Tone 3 precedes a non-T3 syllable
  for (let i = 0; i < surfaceTones.length - 1; i++) {
    if (surfaceTones[i] === 3 && surfaceTones[i + 1] !== 3) {
      halfThirds[i] = true;
      if (!rules[i]) {
        rules[i] = 'half-t3';
      }
    }
  }

  return normalized.map((item, idx) => ({
    syllable: item.base,
    baseTone: item.tone,
    surfaceTone: surfaceTones[idx],
    halfThird: halfThirds[idx],
    markedBase: applyToneMark(item.base, item.tone),
    markedSurface: applyToneMark(item.base, surfaceTones[idx]),
    ruleApplied: rules[idx],
    hanzi: item.hanzi,
  }));
}

/**
 * 15 Curated Tone Sandhi Practice Items spanning all 4 spoken rules.
 */
export const SANDHI_PRACTICE_ITEMS: readonly SandhiPracticeItem[] = [
  // 3 + 3 → 2 + 3 (4 items)
  {
    id: 'san-1',
    rule: 't3-t3',
    hanzi: '你好',
    syllables: [
      { syllable: 'ni', tone: 3, hanzi: '你' },
      { syllable: 'hao', tone: 3, hanzi: '好' },
    ],
    explanationVi: 'Hai Thanh 3 đi liền nhau (nǐ + hǎo) → âm đầu biến thành Thanh 2: ní hǎo.',
  },
  {
    id: 'san-2',
    rule: 't3-t3',
    hanzi: '很好',
    syllables: [
      { syllable: 'hen', tone: 3, hanzi: '很' },
      { syllable: 'hao', tone: 3, hanzi: '好' },
    ],
    explanationVi: 'hěn + hǎo đều là Thanh 3 → đọc tự nhiên thành hén hǎo.',
  },
  {
    id: 'san-3',
    rule: 't3-t3',
    hanzi: '可以',
    syllables: [
      { syllable: 'ke', tone: 3, hanzi: '可' },
      { syllable: 'yi', tone: 3, hanzi: '以' },
    ],
    explanationVi: 'kě + yǐ (3+3) → đọc thành ké yǐ (2+3).',
  },
  {
    id: 'san-4',
    rule: 't3-t3',
    hanzi: '我很好',
    syllables: [
      { syllable: 'wo', tone: 3, hanzi: '我' },
      { syllable: 'hen', tone: 3, hanzi: '很' },
      { syllable: 'hao', tone: 3, hanzi: '好' },
    ],
    explanationVi: 'Chuỗi ba Thanh 3 liền nhau (3+3+3) → đọc nhẹ thành 2+2+3: wó hén hǎo.',
  },

  // 不 bù → bú before T4 (4 items)
  {
    id: 'san-5',
    rule: 'bu',
    hanzi: '不对',
    syllables: [
      { syllable: 'bu', tone: 4, hanzi: '不' },
      { syllable: 'dui', tone: 4, hanzi: '对' },
    ],
    explanationVi: '不 (gốc Thanh 4) đứng trước Thanh 4 duì → đổi lên Thanh 2: bú duì.',
  },
  {
    id: 'san-6',
    rule: 'bu',
    hanzi: '不是',
    syllables: [
      { syllable: 'bu', tone: 4, hanzi: '不' },
      { syllable: 'shi', tone: 4, hanzi: '是' },
    ],
    explanationVi: 'Trước Thanh 4 shì, 不 đọc thành Thanh 2: bú shì.',
  },
  {
    id: 'san-7',
    rule: 'bu',
    hanzi: '不要',
    syllables: [
      { syllable: 'bu', tone: 4, hanzi: '不' },
      { syllable: 'yao', tone: 4, hanzi: '要' },
    ],
    explanationVi: 'Trước Thanh 4 yào, 不 biến thành bú: bú yào.',
  },
  {
    id: 'san-8',
    rule: 'bu',
    hanzi: '不好',
    syllables: [
      { syllable: 'bu', tone: 4, hanzi: '不' },
      { syllable: 'hao', tone: 3, hanzi: '好' },
    ],
    explanationVi: 'Cẩn thận bẫy! Trước Thanh 3 hǎo, 不 KHÔNG biến điệu — vẫn giữ Thanh 4: bù hǎo.',
  },

  // 一 yī → yí / yì (4 items)
  {
    id: 'san-9',
    rule: 'yi',
    hanzi: '一个',
    syllables: [
      { syllable: 'yi', tone: 1, hanzi: '一' },
      { syllable: 'ge', tone: 4, hanzi: '个' },
    ],
    explanationVi: '一 (gốc Thanh 1) đứng trước Thanh 4 gè → đổi thành Thanh 2: yí gè.',
  },
  {
    id: 'san-10',
    rule: 'yi',
    hanzi: '一天',
    syllables: [
      { syllable: 'yi', tone: 1, hanzi: '一' },
      { syllable: 'tian', tone: 1, hanzi: '天' },
    ],
    explanationVi: '一 đứng trước Thanh 1 tiān → đổi thành Thanh 4: yì tiān.',
  },
  {
    id: 'san-11',
    rule: 'yi',
    hanzi: '一年',
    syllables: [
      { syllable: 'yi', tone: 1, hanzi: '一' },
      { syllable: 'nian', tone: 2, hanzi: '年' },
    ],
    explanationVi: '一 đứng trước Thanh 2 nián → đổi thành Thanh 4: yì nián.',
  },
  {
    id: 'san-12',
    rule: 'yi',
    hanzi: '一起',
    syllables: [
      { syllable: 'yi', tone: 1, hanzi: '一' },
      { syllable: 'qi', tone: 3, hanzi: '起' },
    ],
    explanationVi: '一 đứng trước Thanh 3 qǐ → đổi thành Thanh 4: yì qǐ.',
  },

  // Half-third 21 (3 items)
  {
    id: 'san-13',
    rule: 'half-t3',
    hanzi: '老师',
    syllables: [
      { syllable: 'lao', tone: 3, hanzi: '老' },
      { syllable: 'shi', tone: 1, hanzi: '师' },
    ],
    explanationVi: 'Nửa thanh 3 (21): trước Thanh 1 shī, chữ lǎo chỉ hạ trầm xuống đáy (2→1), KHÔNG móc lên cao.',
  },
  {
    id: 'san-14',
    rule: 'half-t3',
    hanzi: '语言',
    syllables: [
      { syllable: 'yu', tone: 3, hanzi: '语' },
      { syllable: 'yan', tone: 2, hanzi: '言' },
    ],
    explanationVi: 'Nửa thanh 3 (21): trước Thanh 2 yán, chữ yǔ giữ trầm gọn để nối mượt sang âm đi lên.',
  },
  {
    id: 'san-15',
    rule: 'half-t3',
    hanzi: '米饭',
    syllables: [
      { syllable: 'mi', tone: 3, hanzi: '米' },
      { syllable: 'fan', tone: 4, hanzi: '饭' },
    ],
    explanationVi: 'Nửa thanh 3 (21): trước Thanh 4 fàn, mǐ hạ trầm nhẹ rồi nhảy lên cao bắt đầu Thanh 4.',
  },
];
