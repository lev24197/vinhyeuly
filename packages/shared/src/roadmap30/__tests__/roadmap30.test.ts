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
  isDayTheoryCompleted,
  markDayTheoryCompleted,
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

const VALID_SKILL_TAGS = new Set([
  'Pinyin',
  'Thanh điệu %',
  'Viết nét %',
  'Bộ thủ',
  'Ngữ pháp',
  'Luyện nghe',
  'Gõ IME',
  'Hội thoại',
  'Tài nguyên',
]);

const VALID_VISUAL_IDS = new Set([
  'tone-chao-5',
  'mouth-aspiration',
  'mouth-u-umlaut',
  'mouth-retroflex-vs-flat',
  'mouth-nasal-n-ng',
  'strokes-8-yong',
  'stroke-rules-7',
  'sandhi-33-bu-yi',
  'tone-pair-matrix-visual',
  'radical-positions',
  'grammar-svo-vs-de',
  'grammar-hen-adj',
  'grammar-measure-words',
  'grammar-bu-vs-mei',
  'grammar-question-forms',
  'grammar-time-place-order',
  'grammar-location-direction',
  'grammar-modal-verbs',
  'grammar-aspect-le-guo-zai',
  'grammar-de-bi-conj',
  'ime-keyboard-flow',
  'anki-30min-cycle',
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

describe('30-Day Textbook-Grade Beginner Roadmap Data Integrity', () => {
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

    expect(PLAN30_WEEKS[0].dayStart).toBe(1);
    expect(PLAN30_WEEKS[0].dayEnd).toBe(7);
    expect(PLAN30_WEEKS[3].dayStart).toBe(22);
    expect(PLAN30_WEEKS[3].dayEnd).toBe(30);
  });

  it('guarantees rich theory-first structure on ALL 30 days (>=2 outcomes, >=2 theorySections, >=1 valid visualId, >=2 theoryCheck, >=3 tasks w/ passCriteria, zero emojis)', () => {
    const seenTaskIds = new Set<string>();
    const seenSectionIds = new Set<string>();
    const seenCheckIds = new Set<string>();

    for (const dayPlan of PLAN30_DAYS) {
      expect(dayPlan.title.trim().length).toBeGreaterThan(0);
      expect(dayPlan.subtitle.trim().length).toBeGreaterThan(0);
      expect(dayPlan.practiceIntro.trim().length).toBeGreaterThan(0);
      expect(dayPlan.tipForViet.trim().length).toBeGreaterThan(0);
      expect(dayPlan.ankiPairingNote.trim().length).toBeGreaterThan(0);
      expect(dayPlan.estimatedMin).toBeGreaterThanOrEqual(15);
      expect(dayPlan.focusPillars.length).toBeGreaterThanOrEqual(2);
      for (const pillar of dayPlan.focusPillars) {
        expect(VALID_SKILL_TAGS.has(pillar), `Day ${dayPlan.day} invalid pillar ${pillar}`).toBe(true);
      }

      // Learning outcomes
      expect(
        dayPlan.learningOutcomes.length,
        `Day ${dayPlan.day} must have >= 2 learningOutcomes`
      ).toBeGreaterThanOrEqual(2);
      for (const outcome of dayPlan.learningOutcomes) {
        expect(outcome.trim().length).toBeGreaterThan(0);
        expect(hasStrictTofuEmoji(outcome)).toBe(false);
      }

      // Theory sections + visual diagrams
      expect(
        dayPlan.theorySections.length,
        `Day ${dayPlan.day} must have >= 2 theorySections`
      ).toBeGreaterThanOrEqual(2);

      let validVisualCount = 0;
      for (const sec of dayPlan.theorySections) {
        expect(seenSectionIds.has(sec.id), `Duplicate theorySection id: ${sec.id}`).toBe(false);
        seenSectionIds.add(sec.id);
        expect(sec.title.trim().length).toBeGreaterThan(0);
        expect(sec.summary.trim().length).toBeGreaterThan(0);
        expect(sec.bullets.length).toBeGreaterThanOrEqual(1);
        expect(hasStrictTofuEmoji(sec.title)).toBe(false);
        expect(hasStrictTofuEmoji(sec.summary)).toBe(false);
        for (const b of sec.bullets) {
          expect(b.trim().length).toBeGreaterThan(0);
          expect(hasStrictTofuEmoji(b)).toBe(false);
        }
        if (sec.visualId) {
          expect(
            VALID_VISUAL_IDS.has(sec.visualId),
            `Day ${dayPlan.day} invalid visualId: ${sec.visualId}`
          ).toBe(true);
          validVisualCount += 1;
        }
        if (sec.table) {
          expect(sec.table.headers.length).toBeGreaterThanOrEqual(2);
          expect(sec.table.rows.length).toBeGreaterThanOrEqual(1);
          for (const row of sec.table.rows) {
            expect(row.length).toBe(sec.table.headers.length);
            for (const cell of row) {
              expect(hasStrictTofuEmoji(cell)).toBe(false);
            }
          }
        }
        if (sec.examples) {
          for (const ex of sec.examples) {
            expect(ex.hanzi.trim().length).toBeGreaterThan(0);
            expect(ex.pinyin.trim().length).toBeGreaterThan(0);
            expect(ex.gloss.trim().length).toBeGreaterThan(0);
            expect(hasStrictTofuEmoji(ex.gloss)).toBe(false);
          }
        }
      }
      expect(
        validVisualCount,
        `Day ${dayPlan.day} must include >= 1 valid visualId`
      ).toBeGreaterThanOrEqual(1);

      // Conceptual theory check mini-quiz
      expect(
        dayPlan.theoryCheck.length,
        `Day ${dayPlan.day} must have >= 2 theoryCheck items`
      ).toBeGreaterThanOrEqual(2);
      for (const qc of dayPlan.theoryCheck) {
        expect(seenCheckIds.has(qc.id), `Duplicate theoryCheck id: ${qc.id}`).toBe(false);
        seenCheckIds.add(qc.id);
        expect(qc.question.trim().length).toBeGreaterThan(0);
        expect(qc.options.length).toBeGreaterThanOrEqual(3);
        expect(qc.correctIndex).toBeGreaterThanOrEqual(0);
        expect(qc.correctIndex).toBeLessThan(qc.options.length);
        expect(qc.explanation.trim().length).toBeGreaterThan(0);
        expect(hasStrictTofuEmoji(qc.question)).toBe(false);
        expect(hasStrictTofuEmoji(qc.explanation)).toBe(false);
      }

      // Hands-on practice tasks
      expect(dayPlan.tasks.length).toBeGreaterThanOrEqual(3);
      for (const task of dayPlan.tasks) {
        expect(seenTaskIds.has(task.id), `Duplicate task ID: ${task.id}`).toBe(false);
        seenTaskIds.add(task.id);
        expect(task.title.trim().length).toBeGreaterThan(0);
        expect(task.detail.trim().length).toBeGreaterThan(0);
        expect(
          task.passCriteria.trim().length,
          `Day ${dayPlan.day} task ${task.id} missing passCriteria`
        ).toBeGreaterThan(0);
        expect(task.durationMin).toBeGreaterThan(0);
        expect(VALID_TABS.has(task.targetTab), `Invalid tab: ${task.targetTab}`).toBe(true);
        expect(VALID_SKILL_TAGS.has(task.skillTag), `Invalid skillTag: ${task.skillTag}`).toBe(true);
        expect(hasStrictTofuEmoji(task.title)).toBe(false);
        expect(hasStrictTofuEmoji(task.detail)).toBe(false);
        expect(hasStrictTofuEmoji(task.passCriteria)).toBe(false);
      }

      expect(hasStrictTofuEmoji(dayPlan.title)).toBe(false);
      expect(hasStrictTofuEmoji(dayPlan.subtitle)).toBe(false);
      expect(hasStrictTofuEmoji(dayPlan.practiceIntro)).toBe(false);
      expect(hasStrictTofuEmoji(dayPlan.tipForViet)).toBe(false);
      expect(hasStrictTofuEmoji(dayPlan.ankiPairingNote)).toBe(false);
    }

    for (const week of PLAN30_WEEKS) {
      expect(week.title.trim().length).toBeGreaterThan(0);
      expect(week.milestoneLabel.trim().length).toBeGreaterThan(0);
      expect(hasStrictTofuEmoji(week.title)).toBe(false);
      expect(hasStrictTofuEmoji(week.subtitle)).toBe(false);
    }
  });

  it('validates every targetChar & practiceChar against hanziCore.json, every targetLessonId in g01..g26, and every targetResourceId', () => {
    let targetCharCount = 0;
    let practiceCharCount = 0;
    let lessonCount = 0;
    let resourceCount = 0;

    for (const dayPlan of PLAN30_DAYS) {
      for (const sec of dayPlan.theorySections) {
        for (const ex of sec.examples ?? []) {
          if (ex.practiceChar) {
            practiceCharCount += 1;
            expect(
              HANZI_CORE[ex.practiceChar],
              `Day ${dayPlan.day} section ${sec.id} practiceChar "${ex.practiceChar}" missing from hanziCore.json`
            ).toBeDefined();
          }
        }
      }

      for (const task of dayPlan.tasks) {
        if (task.targetChar) {
          targetCharCount += 1;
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

    expect(targetCharCount).toBeGreaterThanOrEqual(15);
    expect(practiceCharCount).toBeGreaterThanOrEqual(30);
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

describe('30-Day Roadmap Engine (Theory-First + Practice State)', () => {
  it('tracks completedTheoryDays via markDayTheoryCompleted & isDayTheoryCompleted', () => {
    let state = createEmptyPlan30State();
    expect(state.startedAt).toBeNull();
    expect(state.completedTheoryDays).toEqual([]);
    expect(isDayTheoryCompleted(state, 1)).toBe(false);

    state = markDayTheoryCompleted(state, 1, true);
    expect(isDayTheoryCompleted(state, 1)).toBe(true);
    expect(state.completedTheoryDays).toEqual([1]);
    expect(typeof state.startedAt).toBe('number');
    expect(getDayCompletionInfo(state, 1).theoryDone).toBe(true);
    expect(getOverallPlan30Stats(state).completedTheoryDaysCount).toBe(1);

    // Idempotent duplicate call
    state = markDayTheoryCompleted(state, 1, true);
    expect(state.completedTheoryDays).toEqual([1]);

    // Unmark theory
    state = markDayTheoryCompleted(state, 1, false);
    expect(isDayTheoryCompleted(state, 1)).toBe(false);
    expect(state.completedTheoryDays).toEqual([]);
  });

  it('initializes, toggles tasks, stamps completed days, and computes week/overall stats cleanly', () => {
    let state = createEmptyPlan30State(1767225600000);
    expect(getActiveDayNumber(state)).toBe(1);
    expect(getOverallPlan30Stats(state).completedDaysCount).toBe(0);

    const day1 = getDayPlan(1);
    state = togglePlan30Task(state, 1, day1.tasks[0].id);
    let d1Info = getDayCompletionInfo(state, 1);
    expect(d1Info.completedTasks).toBe(1);
    expect(d1Info.isComplete).toBe(false);
    expect(state.completedDays).toEqual([]);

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

  it('computes week completion and overall graduation stats accurately', () => {
    let state = createEmptyPlan30State(1767225600000);

    for (const dayPlan of getWeekDays(1)) {
      state = markDayTheoryCompleted(state, dayPlan.day, true);
      for (const task of dayPlan.tasks) {
        state = togglePlan30Task(state, dayPlan.day, task.id);
      }
    }

    const w1 = getWeekCompletionInfo(state, 1);
    expect(w1.isComplete).toBe(true);
    expect(w1.completedDays).toBe(7);
    expect(w1.totalDays).toBe(7);
    expect(w1.percent).toBe(100);

    const statsAfterW1 = getOverallPlan30Stats(state);
    expect(statsAfterW1.completedWeeks).toBe(1);
    expect(statsAfterW1.completedTheoryDaysCount).toBe(7);

    // Complete all 30 days
    for (const dayPlan of PLAN30_DAYS.slice(7)) {
      state = markDayTheoryCompleted(state, dayPlan.day, true);
      for (const task of dayPlan.tasks) {
        state = togglePlan30Task(state, dayPlan.day, task.id);
      }
    }

    const finalStats = getOverallPlan30Stats(state);
    expect(finalStats.completedDaysCount).toBe(30);
    expect(finalStats.completedTheoryDaysCount).toBe(30);
    expect(finalStats.percent).toBe(100);
    expect(finalStats.completedWeeks).toBe(4);
  });

  it('normalizes backwards-compatible v2.0 stored JSON (string startedAt, missing completedTheoryDays) and invalid entries safely', () => {
    const legacyNormalized = normalizePlan30State({
      startedAt: '2026-01-15',
      currentDay: 4,
      completedTaskIds: ['d01-t1', 'not-a-real-task', 123],
      completedDays: [1, 99, -2],
    });
    expect(typeof legacyNormalized.startedAt).toBe('number');
    expect(legacyNormalized.currentDay).toBe(4);
    expect(legacyNormalized.completedTaskIds).toEqual(['d01-t1']);
    expect(legacyNormalized.completedDays).toEqual([1]);
    expect(legacyNormalized.completedTheoryDays).toEqual([]);

    const withTheory = normalizePlan30State({
      startedAt: 1767225600000,
      currentDay: 42,
      completedTaskIds: [],
      completedDays: [],
      completedTheoryDays: [3, 1, 3, 99, -1, 'bad'],
    });
    expect(withTheory.currentDay).toBe(30);
    expect(withTheory.completedTheoryDays).toEqual([1, 3]);
  });
});
