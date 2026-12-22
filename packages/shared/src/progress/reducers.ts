import {
  ALL_16_TONE_PAIR_KEYS,
  TOTAL_GRAMMAR_LESSONS,
  TOTAL_TONE_PAIRS,
} from './roadmap.js';
import type {
  DailyWarmupItem,
  SkillMasterySummary,
  StreakState,
  StudyProgressState,
  WeakAreasReport,
} from './types.js';

const HANZI_CHAR_RE = /[\u4E00-\u9FFF\u3400-\u4DBF]/g;
const MAX_ANKI_QUEUE = 80;

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Formats a local YYYY-MM-DD date string (deterministic when passed a timestamp).
 */
export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt.getTime());
}

export function createEmptyProgressState(): StudyProgressState {
  return {
    version: 1,
    writingScores: {},
    weakStrokeCounts: {},
    toneScores: {},
    tonePairScores: {},
    grammarCompleted: {},
    listeningStats: {},
    practiceCompleted: {},
    ankiWritingQueue: [],
    streak: {
      current: 0,
      lastStudyDate: '',
      totalSessions: 0,
    },
  };
}

export function normalizeProgressState(raw: unknown): StudyProgressState {
  const empty = createEmptyProgressState();
  if (!isPlainObject(raw)) return empty;

  if (isPlainObject(raw.writingScores)) {
    for (const [ch, entry] of Object.entries(raw.writingScores)) {
      if (isPlainObject(entry) && typeof entry.best === 'number') {
        empty.writingScores[ch] = {
          best: clampScore(entry.best),
          attempts: Math.max(1, Math.round(typeof entry.attempts === 'number' ? entry.attempts : 1)),
          lastAt: typeof entry.lastAt === 'number' ? entry.lastAt : 0,
        };
      }
    }
  }

  if (isPlainObject(raw.weakStrokeCounts)) {
    for (const [k, v] of Object.entries(raw.weakStrokeCounts)) {
      if (typeof v === 'number' && v > 0) {
        empty.weakStrokeCounts[k] = Math.round(v);
      }
    }
  }

  if (isPlainObject(raw.toneScores)) {
    for (const [k, entry] of Object.entries(raw.toneScores)) {
      if (isPlainObject(entry) && typeof entry.best === 'number') {
        empty.toneScores[k] = {
          best: clampScore(entry.best),
          attempts: Math.max(1, Math.round(typeof entry.attempts === 'number' ? entry.attempts : 1)),
        };
      }
    }
  }

  if (isPlainObject(raw.tonePairScores)) {
    for (const [k, v] of Object.entries(raw.tonePairScores)) {
      if (typeof v === 'number') {
        empty.tonePairScores[k] = clampScore(v);
      }
    }
  }

  if (isPlainObject(raw.grammarCompleted)) {
    for (const [k, entry] of Object.entries(raw.grammarCompleted)) {
      if (isPlainObject(entry) && typeof entry.bestScore === 'number') {
        empty.grammarCompleted[k] = {
          bestScore: clampScore(entry.bestScore),
          completedAt: typeof entry.completedAt === 'number' ? entry.completedAt : 0,
        };
      }
    }
  }

  if (isPlainObject(raw.listeningStats)) {
    for (const [k, entry] of Object.entries(raw.listeningStats)) {
      if (
        isPlainObject(entry) &&
        typeof entry.correct === 'number' &&
        typeof entry.total === 'number'
      ) {
        const total = Math.max(0, Math.round(entry.total));
        const correct = Math.max(0, Math.min(total, Math.round(entry.correct)));
        empty.listeningStats[k] = { correct, total };
      }
    }
  }

  if (isPlainObject(raw.practiceCompleted)) {
    for (const [k, v] of Object.entries(raw.practiceCompleted)) {
      if (typeof v === 'number') {
        empty.practiceCompleted[k] = clampScore(v);
      }
    }
  }

  if (Array.isArray(raw.ankiWritingQueue)) {
    const seen = new Set<string>();
    for (const item of raw.ankiWritingQueue) {
      if (typeof item === 'string') {
        const matches = item.match(HANZI_CHAR_RE) ?? [];
        for (const ch of matches) {
          if (!seen.has(ch) && empty.ankiWritingQueue.length < MAX_ANKI_QUEUE) {
            seen.add(ch);
            empty.ankiWritingQueue.push(ch);
          }
        }
      }
    }
  }

  if (isPlainObject(raw.streak)) {
    empty.streak = {
      current: Math.max(0, Math.round(typeof raw.streak.current === 'number' ? raw.streak.current : 0)),
      lastStudyDate: typeof raw.streak.lastStudyDate === 'string' ? raw.streak.lastStudyDate : '',
      totalSessions: Math.max(
        0,
        Math.round(typeof raw.streak.totalSessions === 'number' ? raw.streak.totalSessions : 0)
      ),
    };
  }

  return empty;
}

function advanceStreak(streak: StreakState, nowMs: number): StreakState {
  const today = getLocalDateKey(nowMs);
  if (streak.lastStudyDate === today) {
    return {
      current: Math.max(1, streak.current),
      lastStudyDate: today,
      totalSessions: streak.totalSessions + 1,
    };
  }
  const yesterday = getPreviousDateKey(today);
  const nextCurrent = streak.lastStudyDate === yesterday ? streak.current + 1 : 1;
  return {
    current: nextCurrent,
    lastStudyDate: today,
    totalSessions: streak.totalSessions + 1,
  };
}

export function extractUniqueHanzi(input: string, maxChars = MAX_ANKI_QUEUE): string[] {
  const matches = input.match(HANZI_CHAR_RE) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const ch of matches) {
    if (!seen.has(ch)) {
      seen.add(ch);
      out.push(ch);
      if (out.length >= maxChars) break;
    }
  }
  return out;
}

export function recordWritingAttempt(
  state: StudyProgressState,
  payload: { char: string; score: number; weakStrokeTypes?: string[] },
  nowMs: number = Date.now()
): StudyProgressState {
  const ch = payload.char.trim().slice(0, 2);
  if (!ch) return state;
  const score = clampScore(payload.score);
  const prev = state.writingScores[ch];

  const nextWeakStrokes = { ...state.weakStrokeCounts };
  if (payload.weakStrokeTypes && payload.weakStrokeTypes.length > 0) {
    for (const strokeType of payload.weakStrokeTypes) {
      const clean = strokeType.trim();
      if (!clean) continue;
      nextWeakStrokes[clean] = (nextWeakStrokes[clean] ?? 0) + 1;
    }
  }

  return {
    ...state,
    writingScores: {
      ...state.writingScores,
      [ch]: {
        best: prev ? Math.max(prev.best, score) : score,
        attempts: prev ? prev.attempts + 1 : 1,
        lastAt: nowMs,
      },
    },
    weakStrokeCounts: nextWeakStrokes,
    streak: advanceStreak(state.streak, nowMs),
  };
}

export function recordToneAttempt(
  state: StudyProgressState,
  payload: { tone: 1 | 2 | 3 | 4 | 5; pairKey?: string; score: number; trapId?: string },
  nowMs: number = Date.now()
): StudyProgressState {
  const toneKey = String(payload.tone);
  const score = clampScore(payload.score);
  const prevTone = state.toneScores[toneKey];

  const nextTonePairScores = { ...state.tonePairScores };
  if (payload.pairKey) {
    const prevPair = nextTonePairScores[payload.pairKey] ?? 0;
    nextTonePairScores[payload.pairKey] = Math.max(prevPair, score);
  }

  return {
    ...state,
    toneScores: {
      ...state.toneScores,
      [toneKey]: {
        best: prevTone ? Math.max(prevTone.best, score) : score,
        attempts: prevTone ? prevTone.attempts + 1 : 1,
      },
    },
    tonePairScores: nextTonePairScores,
    streak: advanceStreak(state.streak, nowMs),
  };
}

export function recordGrammarAttempt(
  state: StudyProgressState,
  payload: { lessonId: string; drillScore: number; completed?: boolean },
  nowMs: number = Date.now()
): StudyProgressState {
  if (!payload.lessonId) return state;
  const score = clampScore(payload.drillScore);
  const prev = state.grammarCompleted[payload.lessonId];
  return {
    ...state,
    grammarCompleted: {
      ...state.grammarCompleted,
      [payload.lessonId]: {
        bestScore: prev ? Math.max(prev.bestScore, score) : score,
        completedAt: nowMs,
      },
    },
    streak: advanceStreak(state.streak, nowMs),
  };
}

export function recordListeningAttempt(
  state: StudyProgressState,
  payload: { kind: 'tone' | 'pair' | 'dictation'; key: string; correct: boolean },
  nowMs: number = Date.now()
): StudyProgressState {
  const fullKey = `${payload.kind}:${payload.key}`;
  const prev = state.listeningStats[fullKey] ?? { correct: 0, total: 0 };
  return {
    ...state,
    listeningStats: {
      ...state.listeningStats,
      [fullKey]: {
        correct: prev.correct + (payload.correct ? 1 : 0),
        total: prev.total + 1,
      },
    },
    streak: advanceStreak(state.streak, nowMs),
  };
}

export function recordPracticeAttempt(
  state: StudyProgressState,
  payload: { kind: 'typing' | 'dialogue'; id: string; score: number },
  nowMs: number = Date.now()
): StudyProgressState {
  const fullKey = `${payload.kind}:${payload.id}`;
  const score = clampScore(payload.score);
  const prev = state.practiceCompleted[fullKey] ?? 0;
  return {
    ...state,
    practiceCompleted: {
      ...state.practiceCompleted,
      [fullKey]: Math.max(prev, score),
    },
    streak: advanceStreak(state.streak, nowMs),
  };
}

export function updateAnkiQueue(
  state: StudyProgressState,
  chars: readonly string[]
): StudyProgressState {
  const deduped = extractUniqueHanzi(chars.join(''), MAX_ANKI_QUEUE);
  return {
    ...state,
    ankiWritingQueue: deduped,
  };
}

export function appendAnkiChars(
  state: StudyProgressState,
  rawInput: string
): StudyProgressState {
  const incoming = extractUniqueHanzi(rawInput, MAX_ANKI_QUEUE);
  if (incoming.length === 0) return state;
  // Put newly pasted Anki characters at the front for immediate access
  const merged = extractUniqueHanzi(
    [...incoming, ...state.ankiWritingQueue].join(''),
    MAX_ANKI_QUEUE
  );
  return {
    ...state,
    ankiWritingQueue: merged,
  };
}

export function removeAnkiChar(
  state: StudyProgressState,
  char: string
): StudyProgressState {
  return {
    ...state,
    ankiWritingQueue: state.ankiWritingQueue.filter((c) => c !== char),
  };
}

export function getSkillMasterySummary(state: StudyProgressState): SkillMasterySummary {
  const writingEntries = Object.values(state.writingScores);
  const writingPracticedCount = writingEntries.length;
  const writingMasteredCount = writingEntries.filter((e) => e.best >= 85).length;
  const writingAvgPct =
    writingPracticedCount > 0
      ? Math.round(writingEntries.reduce((s, e) => s + e.best, 0) / writingPracticedCount)
      : 0;

  const toneScoresList = [
    ...Object.values(state.toneScores).map((t) => t.best),
    ...Object.values(state.tonePairScores),
  ];
  const toneAvgPct =
    toneScoresList.length > 0
      ? Math.round(toneScoresList.reduce((s, v) => s + v, 0) / toneScoresList.length)
      : 0;
  const tonePairsGreenCount = ALL_16_TONE_PAIR_KEYS.filter(
    (k) => (state.tonePairScores[k] ?? 0) >= 75
  ).length;

  const grammarEntries = Object.values(state.grammarCompleted);
  const grammarCompletedCount = grammarEntries.filter((g) => g.bestScore >= 60).length;
  const grammarAvgPct =
    grammarEntries.length > 0
      ? Math.round(grammarEntries.reduce((s, g) => s + g.bestScore, 0) / grammarEntries.length)
      : 0;

  let listenCorrect = 0;
  let listenTotal = 0;
  for (const st of Object.values(state.listeningStats)) {
    listenCorrect += st.correct;
    listenTotal += st.total;
  }
  const listeningAccuracyPct = listenTotal > 0 ? Math.round((listenCorrect / listenTotal) * 100) : 0;

  const practiceCompletedCount = Object.values(state.practiceCompleted).filter((s) => s >= 60).length;

  const overallReadinessPct = Math.round(
    writingAvgPct * 0.25 +
      toneAvgPct * 0.25 +
      Math.round((grammarCompletedCount / TOTAL_GRAMMAR_LESSONS) * 100) * 0.25 +
      listeningAccuracyPct * 0.15 +
      Math.min(100, Math.round((practiceCompletedCount / 15) * 100)) * 0.1
  );

  return {
    writingAvgPct,
    writingMasteredCount,
    writingPracticedCount,
    toneAvgPct,
    tonePairsGreenCount,
    grammarCompletedCount,
    grammarTotalCount: TOTAL_GRAMMAR_LESSONS,
    grammarAvgPct,
    listeningAccuracyPct,
    listeningTotalDrills: listenTotal,
    practiceCompletedCount,
    overallReadinessPct,
  };
}

export function getTopWeakAreas(state: StudyProgressState): WeakAreasReport {
  const weakTonePairs = ALL_16_TONE_PAIR_KEYS.filter((k) => k in state.tonePairScores)
    .map((key) => ({ key, score: state.tonePairScores[key] }))
    .filter((item) => item.score < 85)
    .sort((a, b) => a.score - b.score)
    .slice(0, 3);

  const weakListeningKeys = Object.entries(state.listeningStats)
    .filter(([, st]) => st.total >= 2)
    .map(([key, st]) => ({
      key,
      accuracyPct: Math.round((st.correct / st.total) * 100),
      total: st.total,
    }))
    .filter((item) => item.accuracyPct < 85)
    .sort((a, b) => a.accuracyPct - b.accuracyPct)
    .slice(0, 3);

  const weakStrokes = Object.entries(state.weakStrokeCounts)
    .map(([strokeType, count]) => ({ strokeType, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const weakChars = Object.entries(state.writingScores)
    .map(([char, st]) => ({ char, best: st.best }))
    .filter((item) => item.best < 85)
    .sort((a, b) => a.best - b.best)
    .slice(0, 3);

  return {
    weakTonePairs,
    weakListeningKeys,
    weakStrokes,
    weakChars,
  };
}

/**
 * Generates "10 Phút Khởi Động Kỹ Năng Hôm Nay" — strictly 3 active-skill warm-ups (ZERO vocab!).
 */
export function buildDailyWarmupPlan(state: StudyProgressState): DailyWarmupItem[] {
  const weak = getTopWeakAreas(state);

  // 1. Tone warm-up (3 min): weakest tone pair or first unpracticed pair
  const nextPair =
    weak.weakTonePairs[0]?.key ??
    ALL_16_TONE_PAIR_KEYS.find((k) => !(k in state.tonePairScores)) ??
    '3-3';
  const toneItem: DailyWarmupItem = {
    id: 'warmup-tone',
    durationMin: 3,
    skillLabel: 'Thanh điệu %',
    title:
      weak.weakTonePairs[0] != null
        ? `Cải thiện cặp thanh ${nextPair} (${weak.weakTonePairs[0].score}%)`
        : `Luyện cặp thanh ${nextPair} trên biểu đồ cao độ`,
    reasonVi:
      weak.weakTonePairs[0] != null
        ? 'Đây là cặp thanh có điểm thấp nhất của bạn — chỉ cần 3 phút bám đường cong cao độ!'
        : `Phủ xanh Ma trận 16 cặp thanh (${Object.keys(state.tonePairScores).length}/${TOTAL_TONE_PAIRS} ô).`,
    targetTab: 'pronunciation',
    actionPayload: { subTab: 'tones', tonePair: nextPair },
  };

  // 2. Writing warm-up (4 min): Anki queue first, then weakest char, else foundational '永' / '好'
  const ankiUnmastered = state.ankiWritingQueue.find(
    (ch) => (state.writingScores[ch]?.best ?? 0) < 85
  );
  const targetChar = ankiUnmastered ?? weak.weakChars[0]?.char ?? '好';
  const writingItem: DailyWarmupItem = {
    id: 'warmup-writing',
    durationMin: 4,
    skillLabel: 'Viết chữ %',
    title: ankiUnmastered
      ? `Tập viết chữ từ Anki: "${ankiUnmastered}"`
      : weak.weakChars[0] != null
        ? `Nâng điểm chữ "${targetChar}" (hiện ${weak.weakChars[0].best}%)`
        : `Luyện viết chữ cốt lõi "${targetChar}" chấm %`,
    reasonVi: ankiUnmastered
      ? 'Chữ bạn dán từ Anki đang chờ luyện bút thuận & chấm % nét.'
      : 'Rèn trí nhớ cơ tay trên ô Mễ Tự Cách 米字格 — điều Anki không thay thế được.',
    targetTab: 'writing',
    actionPayload: { char: targetChar },
  };

  // 3. Grammar or Ear Training (3 min): next incomplete grammar lesson
  let nextLessonId = 'g01';
  for (let i = 1; i <= TOTAL_GRAMMAR_LESSONS; i++) {
    const id = `g${String(i).padStart(2, '0')}`;
    if ((state.grammarCompleted[id]?.bestScore ?? 0) < 60) {
      nextLessonId = id;
      break;
    }
  }
  const grammarDone = Object.values(state.grammarCompleted).filter((g) => g.bestScore >= 60).length;
  const thirdItem: DailyWarmupItem =
    grammarDone < TOTAL_GRAMMAR_LESSONS
      ? {
          id: 'warmup-grammar',
          durationMin: 3,
          skillLabel: 'Ngữ pháp',
          title: `Luyện bài Ngữ pháp #${Number(nextLessonId.slice(1))} (3 dạng bài tập)`,
          reasonVi: `Bạn đã hoàn tất ${grammarDone}/${TOTAL_GRAMMAR_LESSONS} bài — tiếp tục chuỗi ghép câu & bắt lỗi Việt↔Trung!`,
          targetTab: 'grammar',
          actionPayload: { lessonId: nextLessonId },
        }
      : {
          id: 'warmup-listening',
          durationMin: 3,
          skillLabel: 'Luyện nghe',
          title: 'Phản xạ tai nghe 10 câu cặp âm tối thiểu',
          reasonVi: 'Bạn đã hoàn tất 26/26 bài ngữ pháp — giữ nhạy tai với các cặp âm dễ nhầm!',
          targetTab: 'listening',
        };

  return [toneItem, writingItem, thirdItem];
}
