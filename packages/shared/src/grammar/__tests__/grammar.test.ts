import { describe, expect, it } from 'vitest';
import {
  computeLessonDrillScore,
  evaluateErrorSpot,
  evaluateFillBlank,
  evaluateWordOrder,
  getGrammarLessonById,
  getGrammarLessonsByLevel,
  GRAMMAR_LESSONS,
  GRAMMAR_LEVELS,
} from '../index.js';

function findStrictTofuChars(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x1f000 && cp <= 0x1f09f) ||
      (cp >= 0x1f0a0 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      hits.push(`U+${cp.toString(16).toUpperCase()}`);
    }
  }
  return hits;
}

describe('Beginner Mandarin Grammar Curriculum (26 lessons, 4 levels)', () => {
  it('contains exactly 26 ordered lessons distributed 7 + 6 + 6 + 7 across 4 levels', () => {
    expect(GRAMMAR_LESSONS).toHaveLength(26);
    expect(GRAMMAR_LEVELS).toHaveLength(4);
    expect(getGrammarLessonsByLevel(1)).toHaveLength(7);
    expect(getGrammarLessonsByLevel(2)).toHaveLength(6);
    expect(getGrammarLessonsByLevel(3)).toHaveLength(6);
    expect(getGrammarLessonsByLevel(4)).toHaveLength(7);

    const ids = new Set<string>();
    GRAMMAR_LESSONS.forEach((lesson, idx) => {
      expect(lesson.order).toBe(idx + 1);
      expect(lesson.id).toBe(`g${String(idx + 1).padStart(2, '0')}`);
      expect(ids.has(lesson.id)).toBe(false);
      ids.add(lesson.id);
      expect(getGrammarLessonById(lesson.id)?.id).toBe(lesson.id);
    });
  });

  it('has complete content, Vietnamese contrast, examples, and 2 drills of each type for all 26 lessons', () => {
    for (const lesson of GRAMMAR_LESSONS) {
      expect(lesson.title.trim().length, lesson.id).toBeGreaterThan(5);
      expect(lesson.patternTitle.trim().length, lesson.id).toBeGreaterThan(3);
      expect(lesson.summaryVi.trim().length, lesson.id).toBeGreaterThan(20);
      expect(lesson.formula.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(lesson.keyPointsVi.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(lesson.vietnameseContrast.wrongHanzi.trim().length, lesson.id).toBeGreaterThan(0);
      expect(lesson.vietnameseContrast.rightHanzi.trim().length, lesson.id).toBeGreaterThan(0);
      expect(lesson.examples.length, lesson.id).toBeGreaterThanOrEqual(3);

      for (const ex of lesson.examples) {
        expect(ex.hanzi.trim().length, `${lesson.id} ex`).toBeGreaterThan(0);
        expect(ex.pinyin.trim().length, `${lesson.id} ex`).toBeGreaterThan(0);
        expect(ex.vietnamese.trim().length, `${lesson.id} ex`).toBeGreaterThan(0);
        expect(ex.chunks.length, `${lesson.id} ex`).toBeGreaterThanOrEqual(2);
      }

      // 3 mandatory drill types, 2 items each
      expect(lesson.wordOrderDrills, `${lesson.id} wordOrder`).toHaveLength(2);
      expect(lesson.errorSpotDrills, `${lesson.id} errorSpot`).toHaveLength(2);
      expect(lesson.fillBlankDrills, `${lesson.id} fillBlank`).toHaveLength(2);

      // Verify every single drill answer evaluates to correct = true
      for (const wo of lesson.wordOrderDrills) {
        expect(wo.acceptedOrders.length).toBeGreaterThanOrEqual(1);
        const tileIds = new Set(wo.tiles.map((t) => t.id));
        for (const order of wo.acceptedOrders) {
          expect(order.length).toBe(wo.tiles.length);
          for (const id of order) {
            expect(tileIds.has(id), `${wo.id} invalid tile id ${id}`).toBe(true);
          }
          expect(evaluateWordOrder(wo, order).correct).toBe(true);
        }
        // Reversed wrong order fails (unless palindrome)
        const reversed = [...wo.acceptedOrders[0]].reverse();
        const isAccepted = wo.acceptedOrders.some((o) => o.join(',') === reversed.join(','));
        if (!isAccepted) {
          expect(evaluateWordOrder(wo, reversed).correct).toBe(false);
        }
      }

      for (const es of lesson.errorSpotDrills) {
        const segIds = es.segments.map((s) => s.id);
        const optIds = es.fixOptions.map((o) => o.id);
        expect(segIds).toContain(es.wrongSegmentId);
        expect(optIds).toContain(es.correctFixId);
        expect(evaluateErrorSpot(es, es.wrongSegmentId, es.correctFixId).correct).toBe(true);
        const wrongSeg = segIds.find((id) => id !== es.wrongSegmentId)!;
        expect(evaluateErrorSpot(es, wrongSeg, es.correctFixId).correct).toBe(false);
      }

      for (const fb of lesson.fillBlankDrills) {
        const optIds = fb.options.map((o) => o.id);
        expect(optIds).toContain(fb.correctOptionId);
        expect(evaluateFillBlank(fb, fb.correctOptionId).correct).toBe(true);
        const wrongOpt = optIds.find((id) => id !== fb.correctOptionId)!;
        expect(evaluateFillBlank(fb, wrongOpt).correct).toBe(false);
      }
    }
  });

  it('contains ZERO strict-tofu emoji characters across all grammar data', () => {
    const serialized = JSON.stringify(GRAMMAR_LESSONS);
    expect(findStrictTofuChars(serialized)).toEqual([]);
  });

  it('computes lesson drill scores cleanly', () => {
    expect(computeLessonDrillScore(6, 6)).toBe(100);
    expect(computeLessonDrillScore(3, 6)).toBe(50);
    expect(computeLessonDrillScore(0, 6)).toBe(0);
    expect(computeLessonDrillScore(0, 0)).toBe(0);
  });
});
