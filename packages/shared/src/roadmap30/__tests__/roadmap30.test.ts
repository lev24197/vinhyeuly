import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CHEAT_SHEETS, STUDY_GUIDES, WORKSHEET_PRESETS } from '../../resources/index.js';
import {
  PLAN30_DAYS,
  PLAN30_WEEKS,
  createEmptyPlan30State,
  getActiveDayNumber,
  getDayCompletionInfo,
  getDayPlan,
  getOverallPlan30Stats,
  getWeekCompletionInfo,
  getWeekDays,
  normalizePlan30State,
  selectPlan30Day,
  togglePlan30Task,
} from '../index.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const HANZI_CORE_PATH = resolve(THIS_DIR, '../../../../../apps/web/src/data/hanziCore.json');
const HANZI_CORE = JSON.parse(readFileSync(HANZI_CORE_PATH, 'utf8')) as Record<string, unknown>;

const VALID_TABS = new Set([
  'pronunciation',
  'writing',
  'grammar',
  'listening',
  'practice',
  'resources',
]);

const VALID_LESSON_IDS = new Set(
  Array.from({ length: 26 }, (_, i) => `g${String(i + 1).padStart(2, '0')}`)
);

const VALID_RESOURCE_IDS = new Set([
  ...CHEAT_SHEETS.map((s) => s.id),
  ...STUDY_GUIDES.map((g) => g.id),
  ...WORKSHEET_PRESETS.map((w) => w.id),
]);

function hasStrictTofuEmoji(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x1f000 && cp <= 0x1f09f) ||
      (cp >= 0x1f0a0 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      return true;
    }
  }
  return false;
}

describe('30-Day Absolute-Beginner Roadmap Data Integrity', () => {
  it('contains all 30 consecutive days (1..30) grouped cleanly across 4 weeks', () => {
    expect(PLAN30_DAYS).toHaveLength(30);
    expect(PLAN30_WEEKS).toHaveLength(4);

    PLAN30_DAYS.forEach((dayPlan, idx) => {
      expect(dayPlan.day).toBe(idx + 1);
      if (dayPlan.day <= 7) expect(dayPlan.week).toBe(1);
      else if (dayPlan.day <= 14) expect(dayPlan.week).toBe(2);
      else if (dayPlan.day <= 21) expect(dayPlan.week).toBe(3);
      else expect(dayPlan.week).toBe(4);
    });

    expect(getWeekDays(1)).toHaveLength(7);
    expect(getWeekDays(2)).toHaveLength(7);
    expect(getWeekDays(3)).toHaveLength(7);
    expect(getWeekDays(4)).toHaveLength(9);
  });

  it('guarantees >= 3 tasks per day, zero empty strings, unique task IDs, and zero strict-tofu emojis', () => {
    const seenTaskIds = new Set<string>();

    for (const dayPlan of PLAN30_DAYS) {
      expect(dayPlan.title.trim().length).toBeGreaterThan(0);
      expect(dayPlan.subtitle.trim().length).toBeGreaterThan(0);
      expect(dayPlan.tipForViet.trim().length).toBeGreaterThan(0);
      expect(dayPlan.ankiPairingNote.trim().length).toBeGreaterThan(0);
      expect(dayPlan.estimatedMin).toBeGreaterThanOrEqual(15);
      expect(dayPlan.focusPillars.length).toBeGreaterThanOrEqual(2);
      expect(dayPlan.tasks.length).toBeGreaterThanOrEqual(3);

      expect(hasStrictTofuEmoji(dayPlan.title)).toBe(false);
      expect(hasStrictTofuEmoji(dayPlan.subtitle)).toBe(false);
      expect(hasStrictTofuEmoji(dayPlan.tipForViet)).toBe(false);
      expect(hasStrictTofuEmoji(dayPlan.ankiPairingNote)).toBe(false);

      for (const task of dayPlan.tasks) {
        expect(seenTaskIds.has(task.id), `Duplicate task ID: ${task.id}`).toBe(false);
        seenTaskIds.add(task.id);
        expect(task.title.trim().length).toBeGreaterThan(0);
        expect(task.detail.trim().length).toBeGreaterThan(0);
        expect(task.durationMin).toBeGreaterThan(0);
        expect(VALID_TABS.has(task.targetTab), `Invalid tab: ${task.targetTab}`).toBe(true);
        expect(hasStrictTofuEmoji(task.title)).toBe(false);
        expect(hasStrictTofuEmoji(task.detail)).toBe(false);
      }
    }

    for (const week of PLAN30_WEEKS) {
      expect(week.title.trim().length).toBeGreaterThan(0);
      expect(week.sealChar.trim().length).toBe(1);
      expect(hasStrictTofuEmoji(week.title)).toBe(false);
      expect(hasStrictTofuEmoji(week.summaryVi)).toBe(false);
    }
  });

  it('validates every targetChar against hanziCore.json, every targetLessonId in g01..g26, and every targetResourceId', () => {
    let charCount = 0;
    let lessonCount = 0;
    let resourceCount = 0;

    for (const dayPlan of PLAN30_DAYS) {
      for (const task of dayPlan.tasks) {
        if (task.targetChar) {
          charCount += 1;
          expect(
            HANZI_CORE[task.targetChar],
            `Day ${dayPlan.day} task ${task.id} targetChar "${task.targetChar}" missing from hanziCore.json`
          ).toBeDefined();
        }
        if (task.targetLessonId) {
          lessonCount += 1;
          expect(
            VALID_LESSON_IDS.has(task.targetLessonId),
            `Day ${dayPlan.day} task ${task.id} invalid lessonId "${task.targetLessonId}"`
          ).toBe(true);
        }
        if (task.targetResourceId) {
          resourceCount += 1;
          expect(
            VALID_RESOURCE_IDS.has(task.targetResourceId),
            `Day ${dayPlan.day} task ${task.id} invalid resourceId "${task.targetResourceId}"`
          ).toBe(true);
        }
      }
    }

    expect(charCount).toBeGreaterThanOrEqual(15);
    expect(lessonCount).toBeGreaterThanOrEqual(18);
    expect(resourceCount).toBeGreaterThanOrEqual(3);
  });

  it('contains ZERO vocabulary flashcard tasks (100% active skill drills)', () => {
    const forbiddenTaskRe = /\bflashcard\b|ôn thẻ từ vựng mới|lật thẻ từ vựng|srs deck/i;
    for (const dayPlan of PLAN30_DAYS) {
      for (const task of dayPlan.tasks) {
        expect(task.title).not.toMatch(forbiddenTaskRe);
        expect(task.detail).not.toMatch(forbiddenTaskRe);
      }
    }
  });
});

describe('30-Day Roadmap Engine', () => {
  it('initializes, toggles tasks, stamps completed days, and computes week/overall stats cleanly', () => {
    let state = createEmptyPlan30State('2026-01-01');
    expect(getActiveDayNumber(state)).toBe(1);
    expect(getOverallPlan30Stats(state).completedDaysCount).toBe(0);

    const day1 = getDayPlan(1);
    // Check first task of Day 1
    state = togglePlan30Task(state, 1, day1.tasks[0].id);
    let d1Info = getDayCompletionInfo(state, 1);
    expect(d1Info.completedCount).toBe(1);
    expect(d1Info.isComplete).toBe(false);
    expect(state.completedDays).toEqual([]);

    // Complete remaining tasks of Day 1
    for (const task of day1.tasks.slice(1)) {
      state = togglePlan30Task(state, 1, task.id);
    }
    d1Info = getDayCompletionInfo(state, 1);
    expect(d1Info.isComplete).toBe(true);
    expect(d1Info.percent).toBe(100);
    expect(state.completedDays).toEqual([1]);

    // Uncheck one task -> day is no longer marked complete
    state = togglePlan30Task(state, 1, day1.tasks[0].id);
    expect(getDayCompletionInfo(state, 1).isComplete).toBe(false);
    expect(state.completedDays).toEqual([]);

    // Select day clamps properly
    state = selectPlan30Day(state, 99);
    expect(state.currentDay).toBe(30);
    state = selectPlan30Day(state, -4);
    expect(state.currentDay).toBe(1);
  });

  it('computes week completion and graduation stats accurately', () => {
    let state = createEmptyPlan30State('2026-01-01');

    for (const dayPlan of getWeekDays(1)) {
      for (const task of dayPlan.tasks) {
        state = togglePlan30Task(state, dayPlan.day, task.id);
      }
    }

    const w1 = getWeekCompletionInfo(state, 1);
    expect(w1.isComplete).toBe(true);
    expect(w1.completedDaysCount).toBe(7);
    expect(w1.percent).toBe(100);

    const statsAfterW1 = getOverallPlan30Stats(state);
    expect(statsAfterW1.completedWeeks).toEqual([1]);
    expect(statsAfterW1.isGraduated).toBe(false);

    // Complete all 30 days
    for (const dayPlan of PLAN30_DAYS.slice(7)) {
      for (const task of dayPlan.tasks) {
        state = togglePlan30Task(state, dayPlan.day, task.id);
      }
    }

    const finalStats = getOverallPlan30Stats(state);
    expect(finalStats.completedDaysCount).toBe(30);
    expect(finalStats.overallPercent).toBe(100);
    expect(finalStats.completedWeeks).toEqual([1, 2, 3, 4]);
    expect(finalStats.isGraduated).toBe(true);
  });

  it('normalizes corrupted or partial persisted payloads safely', () => {
    const normalized = normalizePlan30State({
      startedAt: '',
      currentDay: 42,
      completedTaskIds: ['d01-t1', 'not-a-real-task', 123],
      completedDays: [1, 99, -2],
    });
    expect(normalized.currentDay).toBe(30);
    expect(normalized.completedTaskIds).toEqual(['d01-t1']);
    expect(normalized.completedDays).toEqual([1]);
  });
});
