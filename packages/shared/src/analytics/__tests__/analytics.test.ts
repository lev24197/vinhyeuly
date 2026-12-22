import { describe, expect, it } from 'vitest';
import {
  createEmptyProgressState,
  getLocalDateKey,
  recordGrammarAttempt,
  recordListeningAttempt,
  recordToneAttempt,
  recordWritingAttempt,
} from '../../progress/reducers.js';
import {
  MAX_ANALYTICS_EVENTS,
  analyzeMistakePatterns,
  appendSessionEvent,
  build30DayActivityHeatmap,
  buildAnalyticsSummary,
  buildSkillTrends,
  compute5SkillRadar,
  computeStudyStreakAndMinutes,
  generateOptimizationCoach,
  getAdaptiveBonusTaskForAnalytics,
  mergeSessionEvents,
  type StudySessionEvent,
} from '../index.js';

const BASE_NOW = new Date(2026, 11, 22, 14, 0, 0).getTime(); // 2026-12-22 14:00 local

function daysAgoMs(days: number): number {
  const dt = new Date(BASE_NOW);
  dt.setDate(dt.getDate() - days);
  return dt.getTime();
}

describe('Analytics Telemetry Engine & Optimization Coach', () => {
  it('handles brand-new empty state cleanly without false diagnoses', () => {
    const emptyProgress = createEmptyProgressState();
    const summary = buildAnalyticsSummary([], emptyProgress, BASE_NOW);

    expect(summary.isEmpty).toBe(true);
    expect(summary.coach.hasEnoughData).toBe(false);
    expect(summary.coach.primaryDiagnosis).toBeNull();
    expect(summary.coach.recommendations).toEqual([]);
    expect(summary.mistakes).toEqual([]);
    expect(summary.heatmap30d).toHaveLength(30);
    expect(summary.heatmap30d.every((p) => p.intensity === 0 && p.sessions === 0)).toBe(true);
    expect(summary.radar).toHaveLength(5);
    expect(summary.radar.every((r) => r.score === 0)).toBe(true);
    expect(getAdaptiveBonusTaskForAnalytics([], emptyProgress, BASE_NOW)).toBeNull();
  });

  it('caps appendSessionEvent cleanly at 600 recent events and merges by id', () => {
    let log: StudySessionEvent[] = [];
    for (let i = 0; i < 615; i++) {
      const ts = BASE_NOW - (615 - i) * 60_000;
      log = appendSessionEvent(
        log,
        {
          id: `ev-${i}`,
          timestamp: ts,
          dateKey: getLocalDateKey(ts),
          tab: 'writing',
          skill: 'writing',
          score: 70 + (i % 30),
          durationSec: 45,
          itemKey: '永',
        },
        ts
      );
    }

    expect(log).toHaveLength(MAX_ANALYTICS_EVENTS);
    expect(log[0].id).toBe('ev-15');
    expect(log[log.length - 1].id).toBe('ev-614');

    // Merge remote events keeping higher score on colliding ID and adding new IDs
    const merged = mergeSessionEvents(log.slice(0, 5), [
      { ...log[0], score: 99 },
      {
        id: 'remote-extra',
        timestamp: BASE_NOW,
        dateKey: getLocalDateKey(BASE_NOW),
        tab: 'pronunciation',
        skill: 'tones',
        score: 88,
        durationSec: 120,
        itemKey: '2-3',
      },
    ]);
    expect(merged).toHaveLength(6);
    expect(merged.find((e) => e.id === log[0].id)?.score).toBe(99);
    expect(merged.some((e) => e.id === 'remote-extra')).toBe(true);
  });

  it('computes 30-day activity heatmap, streaks, and 7/30-day Writing & Tone trend sparklines', () => {
    const events: StudySessionEvent[] = [
      {
        id: 'd4-w',
        timestamp: daysAgoMs(4),
        dateKey: getLocalDateKey(daysAgoMs(4)),
        tab: 'writing',
        skill: 'writing',
        score: 68,
        durationSec: 360, // 6m
        itemKey: '好',
      },
      {
        id: 'd2-w',
        timestamp: daysAgoMs(2),
        dateKey: getLocalDateKey(daysAgoMs(2)),
        tab: 'writing',
        skill: 'writing',
        score: 80,
        durationSec: 600, // 10m
        itemKey: '学',
      },
      {
        id: 'd1-t',
        timestamp: daysAgoMs(1),
        dateKey: getLocalDateKey(daysAgoMs(1)),
        tab: 'pronunciation',
        skill: 'tones',
        score: 72,
        durationSec: 960, // 16m
        itemKey: '2-3',
      },
      {
        id: 'd0-w',
        timestamp: BASE_NOW - 10_000,
        dateKey: getLocalDateKey(BASE_NOW),
        tab: 'writing',
        skill: 'writing',
        score: 91,
        durationSec: 1200, // 20m
        itemKey: '永',
      },
      {
        id: 'd0-t',
        timestamp: BASE_NOW,
        dateKey: getLocalDateKey(BASE_NOW),
        tab: 'pronunciation',
        skill: 'tones',
        score: 86,
        durationSec: 420, // 7m -> total today 27m
        itemKey: '2-3',
      },
    ];

    const heatmap = build30DayActivityHeatmap(events, BASE_NOW);
    expect(heatmap).toHaveLength(30);
    const todayPoint = heatmap[heatmap.length - 1];
    expect(todayPoint.dateKey).toBe(getLocalDateKey(BASE_NOW));
    expect(todayPoint.sessions).toBe(2);
    expect(todayPoint.totalMinutes).toBe(27);
    expect(todayPoint.intensity).toBe(4);

    const streak = computeStudyStreakAndMinutes(events, undefined, BASE_NOW);
    expect(streak.currentStreakDays).toBe(3); // d2, d1, d0
    expect(streak.activeDays30).toBe(4);
    expect(streak.todayMinutes).toBe(27);
    expect(streak.totalSessions).toBe(5);

    const trends7 = buildSkillTrends(events, 7, BASE_NOW);
    expect(trends7.writing).toHaveLength(7);
    expect(trends7.tones).toHaveLength(7);
    expect(trends7.writingDelta).toBe(91 - 68);
    expect(trends7.tonesDelta).toBe(86 - 72);

    const trends30 = buildSkillTrends(events, 30, BASE_NOW);
    expect(trends30.writing).toHaveLength(30);
    expect(trends30.tones).toHaveLength(30);
  });

  it('diagnoses recurring mistake patterns and ranks adaptive optimization recommendations', () => {
    let progress = createEmptyProgressState();
    progress = recordWritingAttempt(progress, { char: '国', score: 62, weakStrokeTypes: ['zhe'] }, BASE_NOW);
    progress = recordToneAttempt(progress, { tone: 2, pairKey: '2-3', score: 58 }, BASE_NOW);
    progress = recordGrammarAttempt(progress, { lessonId: 'g12', drillScore: 55 }, BASE_NOW);
    progress = recordListeningAttempt(progress, { kind: 'pair', key: 'zh-z', correct: false }, BASE_NOW);
    progress = recordListeningAttempt(progress, { kind: 'pair', key: 'zh-z', correct: false }, BASE_NOW);

    const events: StudySessionEvent[] = [
      {
        id: 'm1',
        timestamp: daysAgoMs(2),
        dateKey: getLocalDateKey(daysAgoMs(2)),
        tab: 'pronunciation',
        skill: 'tones',
        score: 54,
        durationSec: 180,
        itemKey: '2-3',
        mistakeTags: ['t2-vs-t3'],
      },
      {
        id: 'm2',
        timestamp: daysAgoMs(1),
        dateKey: getLocalDateKey(daysAgoMs(1)),
        tab: 'pronunciation',
        skill: 'tones',
        score: 58,
        durationSec: 180,
        itemKey: '2-3',
        mistakeTags: ['t2-vs-t3'],
      },
      {
        id: 'm3',
        timestamp: BASE_NOW - 5000,
        dateKey: getLocalDateKey(BASE_NOW),
        tab: 'pronunciation',
        skill: 'tones',
        score: 61,
        durationSec: 180,
        itemKey: '3-2',
        mistakeTags: ['t2-vs-t3'],
      },
      {
        id: 'm4',
        timestamp: BASE_NOW - 2000,
        dateKey: getLocalDateKey(BASE_NOW),
        tab: 'writing',
        skill: 'writing',
        score: 62,
        durationSec: 150,
        itemKey: '国',
        mistakeTags: ['wrong-order', 'reversed-stroke'],
      },
      {
        id: 'm5',
        timestamp: BASE_NOW,
        dateKey: getLocalDateKey(BASE_NOW),
        tab: 'grammar',
        skill: 'grammar',
        score: 55,
        durationSec: 210,
        itemKey: 'g12',
        mistakeTags: ['bu-vs-mei'],
      },
    ];

    const mistakes = analyzeMistakePatterns(events, progress, BASE_NOW);
    expect(mistakes.length).toBeGreaterThanOrEqual(3);
    expect(mistakes[0].tag).toBe('t2-vs-t3');
    expect(mistakes[0].severity).toBe('high');
    expect(mistakes[0].count).toBe(3);

    const coach = generateOptimizationCoach(events, progress, BASE_NOW);
    expect(coach.hasEnoughData).toBe(true);
    expect(coach.primaryDiagnosis).not.toBeNull();
    expect(coach.primaryDiagnosis?.targetTab).toBe('pronunciation');
    expect(coach.primaryDiagnosis?.targetItem).toBe('2-3');
    expect(coach.recommendations.length).toBeGreaterThanOrEqual(2);
    expect(coach.recommendations.length).toBeLessThanOrEqual(4);
    expect(coach.recommendations[0].priority).toBe(1);

    const radar = compute5SkillRadar(events, progress);
    expect(radar).toHaveLength(5);
    expect(radar.find((r) => r.skill === 'writing')?.score).toBeGreaterThan(0);

    const adaptive = getAdaptiveBonusTaskForAnalytics(events, progress, BASE_NOW);
    expect(adaptive).not.toBeNull();
    expect(adaptive?.targetTab).toBe('pronunciation');
    expect(adaptive?.targetItem).toBe('2-3');
  });
});
