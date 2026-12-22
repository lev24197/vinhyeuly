import { splitSyllableParts, stripToneMarks } from '../pinyin/toneMarks.js';
import type { MandarinTone } from '../pinyin/types.js';
import type {
  AlignedSyllableDiff,
  ParsedSyllable,
  PinyinMatchResult,
  VietnameseTrapHit,
} from './types.js';

interface TrapRule {
  trapId: string;
  pairLabel: string;
  match: (exp: ParsedSyllable, act: ParsedSyllable) => boolean;
  tipVi: string;
}

function isUnorderedPair(a: string, b: string, x: string, y: string): boolean {
  return (a === x && b === y) || (a === y && b === x);
}

function normalizeFinalUmlaut(syl: ParsedSyllable): string {
  // Orthographic j/q/x + u or y + u actually represents ü
  if ((syl.initial === 'j' || syl.initial === 'q' || syl.initial === 'x') && syl.final.startsWith('u')) {
    return 'ü' + syl.final.slice(1);
  }
  if (syl.initial === '' && syl.final.startsWith('yu')) {
    return 'ü' + syl.final.slice(2);
  }
  return syl.final;
}

const VIETNAMESE_TRAP_RULES: readonly TrapRule[] = [
  {
    trapId: 'z-zh',
    pairLabel: 'z / zh',
    match: (e, a) => isUnorderedPair(e.initial, a.initial, 'z', 'zh'),
    tipVi: 'Phân biệt z (đầu lưỡi phẳng chạm răng) với zh (uốn cong đầu lưỡi).',
  },
  {
    trapId: 'c-ch',
    pairLabel: 'c / ch',
    match: (e, a) => isUnorderedPair(e.initial, a.initial, 'c', 'ch'),
    tipVi: 'Phân biệt c (bật hơi thẳng lưỡi) với ch (bật hơi uốn lưỡi).',
  },
  {
    trapId: 's-sh',
    pairLabel: 's / sh',
    match: (e, a) => isUnorderedPair(e.initial, a.initial, 's', 'sh'),
    tipVi: 'Phân biệt s (xì thẳng lưỡi) với sh (xì uốn lưỡi dày hơi).',
  },
  {
    trapId: 'z-c',
    pairLabel: 'z / c',
    match: (e, a) => isUnorderedPair(e.initial, a.initial, 'z', 'c'),
    tipVi: 'Phân biệt z (không bật hơi) với c (bật hơi mạnh qua đầu lưỡi).',
  },
  {
    trapId: 'j-q-x',
    pairLabel: 'j / q / x',
    match: (e, a) => {
      const set = new Set(['j', 'q', 'x']);
      return (
        (set.has(e.initial) && set.has(a.initial) && e.initial !== a.initial) ||
        (set.has(e.initial) && ['z', 'c', 's', 'zh', 'ch', 'sh'].includes(a.initial)) ||
        (set.has(a.initial) && ['z', 'c', 's', 'zh', 'ch', 'sh'].includes(e.initial))
      );
    },
    tipVi: 'Nhóm j/q/x đặt mặt lưỡi dẹt ép ngạc cứng, khóe miệng cười ngang (q bật hơi, j không hơi, x xát mảnh).',
  },
  {
    trapId: 'b-p',
    pairLabel: 'b / p',
    match: (e, a) => isUnorderedPair(e.initial, a.initial, 'b', 'p'),
    tipVi: 'Phân biệt b (không bật hơi, không rung cổ) với p (bật luồng hơi mạnh).',
  },
  {
    trapId: 'd-t',
    pairLabel: 'd / t',
    match: (e, a) => isUnorderedPair(e.initial, a.initial, 'd', 't'),
    tipVi: 'Phân biệt d (như "t" Việt không hơi) với t (bật hơi mạnh như "th").',
  },
  {
    trapId: 'g-k',
    pairLabel: 'g / k',
    match: (e, a) => isUnorderedPair(e.initial, a.initial, 'g', 'k'),
    tipVi: 'Phân biệt g (như "c/k" Việt) với k (bật hơi mạnh từ gốc lưỡi).',
  },
  {
    trapId: 'n-ng',
    pairLabel: '-n / -ng',
    match: (e, a) =>
      (e.final.endsWith('n') && !e.final.endsWith('ng') && a.final === `${e.final}g`) ||
      (a.final.endsWith('n') && !a.final.endsWith('ng') && e.final === `${a.final}g`),
    tipVi: 'Phân biệt âm mũi trước -n (đầu lưỡi chạm lợi) với âm mũi sau -ng (nâng cuống lưỡi vang sâu).',
  },
  {
    trapId: 'u-umlaut',
    pairLabel: 'u / ü',
    match: (e, a) => {
      const ef = normalizeFinalUmlaut(e);
      const af = normalizeFinalUmlaut(a);
      return (
        (ef.includes('ü') && af.replace(/u/g, 'ü') === ef && !af.includes('ü')) ||
        (af.includes('ü') && ef.replace(/u/g, 'ü') === af && !ef.includes('ü'))
      );
    },
    tipVi: 'Âm ü giữ môi chu tròn như u NHƯNG đặt lưỡi ở vị trí chữ "i" (không đọc thành u hay uy).',
  },
];

/**
 * Parses a single Pinyin token (tone-marked `"zhōng"`, numbered `"zhong1"`, or toneless `"zhong"`)
 * into `{ initial, final, tone, base, raw }`.
 */
export function parsePinyinSyllable(raw: string): ParsedSyllable {
  const trimmed = raw.trim();
  const { base, tone } = stripToneMarks(trimmed);
  const { initial, final } = splitSyllableParts(base);
  return {
    initial,
    final,
    tone,
    base,
    raw: trimmed,
  };
}

/**
 * Parses a whitespace/punctuation-delimited Pinyin string into structured syllables.
 */
export function parsePinyinSequence(text: string): ParsedSyllable[] {
  return text
    .trim()
    .split(/[\s,.;:!?，。？！、'"-]+/)
    .map((tok) => tok.trim())
    .filter((tok) => tok.length > 0 && /[a-züvāáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜ]/i.test(tok))
    .map(parsePinyinSyllable);
}

/**
 * Detects whether a mismatched syllable pair matches one of the Vietnamese confusion traps.
 */
export function detectVietnameseTrap(
  expected: ParsedSyllable,
  actual: ParsedSyllable
): VietnameseTrapHit | null {
  for (const rule of VIETNAMESE_TRAP_RULES) {
    if (rule.match(expected, actual)) {
      return {
        trapId: rule.trapId,
        pairLabel: rule.pairLabel,
        expected: expected.raw || expected.base,
        actual: actual.raw || actual.base,
        tipVi: rule.tipVi,
      };
    }
  }
  return null;
}

function substitutionCost(exp: ParsedSyllable, act: ParsedSyllable): number {
  const initialMatch = exp.initial === act.initial;
  const finalMatch = exp.final === act.final;
  const toneMatch = exp.tone === act.tone || exp.tone === 5 || act.tone === 5;

  if (initialMatch && finalMatch && toneMatch) return 0;
  if (initialMatch && finalMatch) return 0.25; // Right syllable, different tone
  if (detectVietnameseTrap(exp, act)) return 0.45; // Known minimal-pair trap
  if (initialMatch || finalMatch) return 0.65;
  return 1.0;
}

/**
 * Optimal syllable-level Levenshtein alignment between expected and recognized Pinyin arrays.
 */
export function alignSyllablesLevenshtein(
  expected: readonly ParsedSyllable[],
  actual: readonly ParsedSyllable[]
): { aligned: AlignedSyllableDiff[]; score: number; traps: VietnameseTrapHit[] } {
  const m = expected.length;
  const n = actual.length;

  if (m === 0) {
    return { aligned: [], score: n === 0 ? 100 : 0, traps: [] };
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const sub = dp[i - 1][j - 1] + substitutionCost(expected[i - 1], actual[j - 1]);
      const del = dp[i - 1][j] + 1;
      const ins = dp[i][j - 1] + 1;
      dp[i][j] = Math.min(sub, del, ins);
    }
  }

  const alignedRev: AlignedSyllableDiff[] = [];
  const traps: VietnameseTrapHit[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const cost = substitutionCost(expected[i - 1], actual[j - 1]);
      if (Math.abs(dp[i][j] - (dp[i - 1][j - 1] + cost)) < 1e-6) {
        const exp = expected[i - 1];
        const act = actual[j - 1];
        const trap = detectVietnameseTrap(exp, act);

        let status: AlignedSyllableDiff['status'] = 'exact';
        if (exp.initial === act.initial && exp.final === act.final) {
          status = exp.tone === act.tone || exp.tone === 5 ? 'exact' : 'tone-mismatch';
        } else if (trap) {
          status = 'consonant-trap';
          traps.push(trap);
        } else {
          status = 'final-mismatch';
        }

        alignedRev.push({
          expected: exp,
          actual: act,
          status,
          trapId: trap?.trapId,
        });
        i--;
        j--;
        continue;
      }
    }

    if (i > 0 && Math.abs(dp[i][j] - (dp[i - 1][j] + 1)) < 1e-6) {
      alignedRev.push({ expected: expected[i - 1], status: 'missing' });
      i--;
    } else {
      alignedRev.push({ actual: actual[j - 1], status: 'extra' });
      j--;
    }
  }

  const aligned = alignedRev.reverse();
  traps.reverse();

  const totalCost = dp[m][n];
  const denom = Math.max(m, n);
  const rawScore = Math.max(0, 1 - totalCost / denom) * 100;

  return {
    aligned,
    score: Math.round(rawScore),
    traps,
  };
}

/**
 * Evaluates multiple SpeechRecognition alternatives (top-5) against target Pinyin syllables,
 * forgiving Chinese character homophones and reporting specific Vietnamese pronunciation traps.
 */
export function matchPinyinAlternatives(
  expectedSyllables: readonly ParsedSyllable[],
  alternatives: readonly (readonly ParsedSyllable[])[],
  rawAlternatives?: readonly string[]
): PinyinMatchResult {
  if (alternatives.length === 0) {
    return {
      score: 0,
      bestAlternativeIndex: -1,
      bestAlternativeRaw: '',
      aligned: expectedSyllables.map((expected) => ({ expected, status: 'missing' })),
      traps: [],
      summaryVi: 'Không nhận diện được âm thanh tiếng Trung rõ ràng — hãy thử lại.',
    };
  }

  let bestIdx = 0;
  let bestEval = alignSyllablesLevenshtein(expectedSyllables, alternatives[0]);

  for (let idx = 1; idx < alternatives.length; idx++) {
    const candidate = alignSyllablesLevenshtein(expectedSyllables, alternatives[idx]);
    if (candidate.score > bestEval.score) {
      bestIdx = idx;
      bestEval = candidate;
    }
  }

  // Deduplicate traps by trapId
  const uniqueTraps: VietnameseTrapHit[] = [];
  const seen = new Set<string>();
  for (const t of bestEval.traps) {
    if (!seen.has(t.trapId)) {
      seen.add(t.trapId);
      uniqueTraps.push(t);
    }
  }

  let summaryVi: string;
  if (bestEval.score >= 92) {
    summaryVi = 'Phát âm âm tiết rất rõ và chuẩn xác!';
  } else if (uniqueTraps.length > 0) {
    summaryVi = `Chú ý bẫy phát âm (${uniqueTraps.map((t) => t.pairLabel).join(', ')}): ${uniqueTraps[0].tipVi}`;
  } else if (bestEval.aligned.some((a) => a.status === 'tone-mismatch')) {
    summaryVi = 'Phụ âm & vần khá đúng, nhưng thanh điệu còn lệch ở một vài âm tiết.';
  } else {
    summaryVi = 'Một số âm tiết chưa khớp rõ — hãy nghe chậm 0.65x rồi đọc từng nhịp.';
  }

  return {
    score: bestEval.score,
    bestAlternativeIndex: bestIdx,
    bestAlternativeRaw: rawAlternatives?.[bestIdx] ?? '',
    aligned: bestEval.aligned,
    traps: uniqueTraps,
    summaryVi,
  };
}

/**
 * Blends SpeechRecognition Pinyin alignment score (60%) with YIN pitch contour score (40%).
 */
export function blendSpeechAndPitchScore(
  pinyinScore: number,
  pitchScore: number | null
): number {
  const safePinyin = Math.max(0, Math.min(100, pinyinScore));
  if (pitchScore === null || !Number.isFinite(pitchScore)) {
    return Math.round(safePinyin);
  }
  const safePitch = Math.max(0, Math.min(100, pitchScore));
  return Math.round(0.6 * safePinyin + 0.4 * safePitch);
}

/**
 * Helper to construct a ParsedSyllable directly from base + tone (useful for curriculum items).
 */
export function makeParsedSyllable(base: string, tone: MandarinTone, raw?: string): ParsedSyllable {
  const { initial, final } = splitSyllableParts(base);
  return {
    initial,
    final,
    tone,
    base,
    raw: raw ?? `${base}${tone}`,
  };
}
