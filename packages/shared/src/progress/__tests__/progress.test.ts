import { describe, expect, it } from 'vitest';
import {
  ALL_16_TONE_PAIR_KEYS,
  appendAnkiChars,
  buildDailyWarmupPlan,
  createEmptyProgressState,
  evaluateSkillRoadmap,
  extractUniqueHanzi,
  getSkillMasterySummary,
  getTopWeakAreas,
  normalizeProgressState,
  recordGrammarAttempt,
  recordListeningAttempt,
  recordPracticeAttempt,
  recordToneAttempt,
  recordWritingAttempt,
  removeAnkiChar,
  updateAnkiQueue,
} from '../index.js';

describe('Skill-Only Study Progress, Roadmap & Daily Warmup Engine', () => {
  it('initializes clean empty state and normalizes malformed data safely', () => {
    const empty = createEmptyProgressState();
    expect(empty.version).toBe(1);
    expect(empty.ankiWritingQueue).toEqual([]);
    expect(empty.streak.current).toBe(0);

    const normalized = normalizeProgressState({
      writingScores: { 好: { best: 140, attempts: 2, lastAt: 100 } },
      ankiWritingQueue: ['你好abc123', '好学'],
      streak: { current: -5, lastStudyDate: '2026-01-01', totalSessions: 3 },
    });
    expect(normalized.writingScores['好'].best).toBe(100);
    expect(normalized.ankiWritingQueue).toEqual(['你', '好', '学']);
    expect(normalized.streak.current).toBe(0);
    expect(normalizeProgressState(null)).toEqual(empty);
  });

  it('tracks writing %, weak strokes, tones, 16 tone pairs, grammar, listening, practice, and daily streak', () => {
    const day1 = new Date(2026, 4, 10, 10, 0).getTime();
    const day2 = new Date(2026, 4, 11, 10, 0).getTime();
    const day4 = new Date(2026, 4, 13, 10, 0).getTime();

    let st = createEmptyProgressState();
    st = recordWritingAttempt(
      st,
      { char: '好', score: 74, weakStrokeTypes: ['撇 (phẩy)', '横 (ngang)'] },
      day1
    );
    st = recordWritingAttempt(st, { char: '好', score: 91, weakStrokeTypes: ['撇 (phẩy)'] }, day1);
    expect(st.writingScores['好'].best).toBe(91);
    expect(st.writingScores['好'].attempts).toBe(2);
    expect(st.weakStrokeCounts['撇 (phẩy)']).toBe(2);
    expect(st.streak.current).toBe(1);
    expect(st.streak.totalSessions).toBe(2);

    // Consecutive day increments streak
    st = recordToneAttempt(st, { tone: 2, pairKey: '2-3', score: 68 }, day2);
    st = recordToneAttempt(st, { tone: 2, pairKey: '2-3', score: 82 }, day2);
    expect(st.toneScores['2'].best).toBe(82);
    expect(st.tonePairScores['2-3']).toBe(82);
    expect(st.streak.current).toBe(2);

    // Broken streak resets to 1
    st = recordGrammarAttempt(st, { lessonId: 'g01', drillScore: 83, completed: true }, day4);
    st = recordListeningAttempt(st, { kind: 'pair', key: 'z/zh', correct: false }, day4);
    st = recordListeningAttempt(st, { kind: 'pair', key: 'z/zh', correct: true }, day4);
    st = recordPracticeAttempt(st, { kind: 'dialogue', id: 'd01', score: 90 }, day4);

    expect(st.streak.current).toBe(1);
    expect(st.grammarCompleted['g01'].bestScore).toBe(83);
    expect(st.listeningStats['pair:z/zh']).toEqual({ correct: 1, total: 2 });
    expect(st.practiceCompleted['dialogue:d01']).toBe(90);

    const summary = getSkillMasterySummary(st);
    expect(summary.writingAvgPct).toBe(91);
    expect(summary.writingMasteredCount).toBe(1);
    expect(summary.tonePairsGreenCount).toBe(1);
    expect(summary.grammarCompletedCount).toBe(1);
    expect(summary.listeningAccuracyPct).toBe(50);
    expect(summary.practiceCompletedCount).toBe(1);

    const weak = getTopWeakAreas(st);
    expect(weak.weakTonePairs[0]).toEqual({ key: '2-3', score: 82 });
    expect(weak.weakStrokes[0]).toEqual({ strokeType: '撇 (phẩy)', count: 2 });
    expect(weak.weakListeningKeys[0]).toEqual({ key: 'pair:z/zh', accuracyPct: 50, total: 2 });
  });

  it('evaluates 4 stages / 14 milestones roadmap and smart 10-min daily warmup with Anki Companion priority', () => {
    let st = createEmptyProgressState();
    const stages = evaluateSkillRoadmap(st);
    expect(stages).toHaveLength(4);
    const totalMilestones = stages.reduce((sum, s) => sum + s.milestones.length, 0);
    expect(totalMilestones).toBe(14);
    expect(ALL_16_TONE_PAIR_KEYS).toHaveLength(16);

    // Anki queue strips non-Hanzi, deduplicates, and prioritizes pasted chars in warmup
    expect(extractUniqueHanzi('谢谢! xièxie 谢谢 学习')).toEqual(['谢', '学', '习']);
    st = appendAnkiChars(st, '医院 yīyuàn 谢谢');
    expect(st.ankiWritingQueue).toEqual(['医', '院', '谢']);
    st = removeAnkiChar(st, '院');
    expect(st.ankiWritingQueue).toEqual(['医', '谢']);
    st = updateAnkiQueue(st, ['谢', '学', '谢']);
    expect(st.ankiWritingQueue).toEqual(['谢', '学']);

    const warmup = buildDailyWarmupPlan(st);
    expect(warmup).toHaveLength(3);
    expect(warmup.reduce((s, w) => s + w.durationMin, 0)).toBe(10);
    expect(warmup[1].actionPayload?.char).toBe('谢');
  });
});
