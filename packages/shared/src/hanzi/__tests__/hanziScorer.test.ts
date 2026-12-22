import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CORE_RADICALS,
  CURATED_BEGINNER_CHARS,
  FUNDAMENTAL_STROKES,
  MAKE_ME_A_HANZI_Y_TOP,
  RESAMPLE_COUNT,
  STROKE_ORDER_QUIZ,
  STROKE_ORDER_RULES,
  computeBoundingBox,
  computeStrokeWidths,
  discreteFrechetDistance,
  evaluateSequentialStroke,
  hungarianAssign,
  normalizeCharacterData,
  rawMedianToHanziSpace,
  resamplePolyline,
  scoreCharacterFreehand,
  scoreCompletedGuidedCharacter,
  smoothPointerPoints,
  toQuadraticSegments,
} from '../index';
import type { Point2D, RawHanziData } from '../types';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const HANZI_CORE_PATH = resolve(THIS_DIR, '../../../../../apps/web/src/data/hanziCore.json');
const HANZI_CORE = JSON.parse(readFileSync(HANZI_CORE_PATH, 'utf8')) as Record<
  string,
  RawHanziData
>;

function jitterPolyline(points: readonly Point2D[], dx: number, dy: number): Point2D[] {
  return points.map((p, idx) => ({
    x: p.x + dx + Math.sin(idx * 0.7) * 4,
    y: p.y + dy + Math.cos(idx * 0.5) * 4,
  }));
}

describe('Hanzi Normalization & Geometry', () => {
  it('flips raw Make Me a Hanzi inverted Y coordinates cleanly into top-down 1024x1024 space', () => {
    const converted = rawMedianToHanziSpace([
      [0, 900],
      [512, 388],
      [1024, -124],
    ]);
    expect(converted).toEqual([
      { x: 0, y: 0 },
      { x: 512, y: 512 },
      { x: 1024, y: 1024 },
    ]);
    expect(MAKE_ME_A_HANZI_Y_TOP).toBe(900);
  });

  it('resamples polylines to exactly N=32 equidistant points and handles degenerate dots safely', () => {
    const line = resamplePolyline(
      [
        { x: 100, y: 200 },
        { x: 720, y: 200 },
      ],
      RESAMPLE_COUNT
    );
    expect(line).toHaveLength(32);
    expect(line[0]).toEqual({ x: 100, y: 200 });
    expect(line[31]).toEqual({ x: 720, y: 200 });
    // Equidistant spacing check: 620 / 31 = 20 per step
    expect(line[1].x - line[0].x).toBeCloseTo(20, 4);
    expect(line[16].x - line[15].x).toBeCloseTo(20, 4);

    // Single-point / zero-length dot must never produce NaN
    const dot = resamplePolyline([{ x: 400, y: 400 }], 32);
    expect(dot).toHaveLength(32);
    expect(dot.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
  });

  it('pads 1-stroke bounding boxes (e.g. 一 and 丨) to >= 120 units to avoid aspect blow-up', () => {
    const yi = normalizeCharacterData('一', HANZI_CORE['一']);
    const shu = normalizeCharacterData('丨', HANZI_CORE['丨']);
    expect(yi.bbox.height).toBeGreaterThanOrEqual(120);
    expect(shu.bbox.width).toBeGreaterThanOrEqual(120);

    const flatBox = computeBoundingBox([
      { x: 100, y: 500 },
      { x: 900, y: 500 },
    ]);
    expect(flatBox.height).toBe(120);
    expect(flatBox.width).toBe(800);
  });

  it('computes exact discrete Fréchet distance and smooth brush geometry', () => {
    const a: Point2D[] = [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 100, y: 0 },
    ];
    const b: Point2D[] = [
      { x: 0, y: 10 },
      { x: 50, y: 30 },
      { x: 100, y: 10 },
    ];
    expect(discreteFrechetDistance(a, b)).toBeCloseTo(30, 5);

    const rawPts = [
      { x: 100, y: 100, t: 0, pressure: 0.4, pointerType: 'pen' },
      { x: 200, y: 105, t: 16, pressure: 0.8, pointerType: 'pen' },
      { x: 350, y: 110, t: 32, pressure: 0.6, pointerType: 'pen' },
      { x: 500, y: 115, t: 48, pressure: 0.2, pointerType: 'pen' },
    ];
    const smoothed = smoothPointerPoints(rawPts);
    expect(smoothed[0]).toEqual(rawPts[0]);
    expect(smoothed[smoothed.length - 1]).toEqual(rawPts[rawPts.length - 1]);
    const widths = computeStrokeWidths(smoothed, 36);
    expect(widths).toHaveLength(4);
    expect(widths.every((w) => w > 10 && w < 60)).toBe(true);

    const segs = toQuadraticSegments(smoothed, widths);
    expect(segs.length).toBeGreaterThanOrEqual(3);
  });
});

describe('4-Factor Quantitative Hanzi Scoring Engine', () => {
  it('scores an ideal stroke copy >= 92% (Grade S) across multi-stroke characters', () => {
    for (const ch of ['一', '十', '永', '好', '国']) {
      const norm = normalizeCharacterData(ch, HANZI_CORE[ch]);
      const idealUserStrokes = norm.strokes.map((s) => jitterPolyline(s.resampled, 3, -2));
      const result = scoreCharacterFreehand(idealUserStrokes, norm, 'freehand');

      expect(result.totalScore, `${ch} ideal copy score`).toBeGreaterThanOrEqual(92);
      expect(result.grade).toBe('S');
      expect(result.breakdown.orderScore).toBe(100);
      expect(result.missingStrokeCount).toBe(0);
      expect(result.extraStrokeCount).toBe(0);
      expect(result.swappedPairs).toEqual([]);
    }
  });

  it('enforces the reversed-stroke hard guard (S_dir = 0, stroke capped <= 45%, Vietnamese feedback)', () => {
    const norm = normalizeCharacterData('十', HANZI_CORE['十']);
    // Draw horizontal stroke RIGHT-TO-LEFT (backwards!) and vertical normally
    const reversedHoriz = [...norm.strokes[0].resampled].reverse();
    const normalVert = norm.strokes[1].resampled;

    const seqEval = evaluateSequentialStroke(reversedHoriz, 0, norm);
    expect(seqEval.isReversed).toBe(true);
    expect(seqEval.directionScore).toBe(0);
    expect(seqEval.score).toBeLessThanOrEqual(45);
    expect(seqEval.passed).toBe(false);
    expect(seqEval.feedbackCode).toBe('reversed');
    expect(seqEval.feedbackVi).toContain('ngược hướng');

    const freehand = scoreCharacterFreehand([reversedHoriz, normalVert], norm, 'freehand');
    expect(freehand.strokes[0].isReversed).toBe(true);
    expect(freehand.strokes[0].directionScore).toBe(0);
    expect(freehand.strokes[0].score).toBeLessThanOrEqual(45);
    expect(freehand.strokes[0].feedbackCode).toBe('reversed');
    expect(freehand.totalScore).toBeLessThan(82);
  });

  it('detects swapped stroke order via Hungarian assignment + Kendall concordance', () => {
    // Simple optimal assignment sanity check
    const assignment = hungarianAssign([
      [90, 5, 80],
      [10, 95, 70],
      [85, 75, 8],
    ]);
    expect(assignment).toEqual([1, 0, 2]);

    const norm = normalizeCharacterData('十', HANZI_CORE['十']);
    // User draws vertical (ref 1) FIRST, horizontal (ref 0) SECOND
    const swapped = [norm.strokes[1].resampled, norm.strokes[0].resampled];
    const result = scoreCharacterFreehand(swapped, norm, 'freehand');

    expect(result.breakdown.orderScore).toBe(0);
    expect(result.swappedPairs).toEqual([[0, 1]]);
    expect(result.strokes[0].isOutOfOrder).toBe(true);
    expect(result.strokes[1].isOutOfOrder).toBe(true);
    expect(result.totalScore).toBeLessThanOrEqual(76);

    // Sequential mode catches out-of-order stroke immediately with Vietnamese hint
    const seqOutOfOrder = evaluateSequentialStroke(norm.strokes[1].resampled, 0, norm);
    expect(seqOutOfOrder.passed).toBe(false);
    expect(seqOutOfOrder.wrongOrderTargetIndex).toBe(1);
    expect(seqOutOfOrder.feedbackCode).toBe('out_of_order');
    expect(seqOutOfOrder.feedbackVi).toContain('Sai thứ tự nét');
  });

  it('penalizes missing and extra strokes accurately and scores 1-stroke chars safely', () => {
    const normSan = normalizeCharacterData('三', HANZI_CORE['三']);
    // Only draw 2 of 3 strokes
    const missingOne = scoreCharacterFreehand(
      [normSan.strokes[0].resampled, normSan.strokes[1].resampled],
      normSan
    );
    expect(missingOne.missingStrokeCount).toBe(1);
    expect(missingOne.strokes[2].userIndex).toBeNull();
    expect(missingOne.strokes[2].feedbackCode).toBe('missing');
    expect(missingOne.totalScore).toBeLessThan(75);

    // Draw 3 correct strokes + 2 extra stray strokes
    const extraTwo = scoreCharacterFreehand(
      [
        normSan.strokes[0].resampled,
        normSan.strokes[1].resampled,
        normSan.strokes[2].resampled,
        [
          { x: 100, y: 100 },
          { x: 100, y: 900 },
        ],
        [
          { x: 900, y: 100 },
          { x: 900, y: 900 },
        ],
      ],
      normSan
    );
    expect(extraTwo.extraStrokeCount).toBe(2);
    expect(extraTwo.totalScore).toBeLessThan(82);

    // 1-stroke `一` and `丨` score cleanly with zero NaN
    const yiNorm = normalizeCharacterData('一', HANZI_CORE['一']);
    const yiScore = scoreCharacterFreehand([yiNorm.strokes[0].resampled], yiNorm);
    expect(Number.isFinite(yiScore.totalScore)).toBe(true);
    expect(yiScore.totalScore).toBeGreaterThanOrEqual(95);

    // Guided completion summary works end-to-end
    const seqRes = normSan.strokes.map((s, idx) =>
      evaluateSequentialStroke(s.resampled, idx, normSan)
    );
    const guidedSummary = scoreCompletedGuidedCharacter(
      seqRes,
      normSan.strokes.map((s) => s.resampled),
      normSan,
      'guided',
      [1, 2, 1]
    );
    expect(guidedSummary.totalScore).toBeGreaterThanOrEqual(88);
    expect(guidedSummary.breakdown.orderScore).toBeLessThan(100);
  });
});

describe('Offline Curriculum & hanziCore.json Integrity', () => {
  it('provides 8 fundamental strokes + 4 compound strokes, 7 rules, 10 quiz items, 45 radicals, and 180 unique curated beginner chars', () => {
    expect(FUNDAMENTAL_STROKES.filter((s) => s.category === 'basic8')).toHaveLength(8);
    expect(FUNDAMENTAL_STROKES.filter((s) => s.category === 'compound4')).toHaveLength(4);
    expect(STROKE_ORDER_RULES).toHaveLength(7);
    expect(STROKE_ORDER_QUIZ).toHaveLength(10);
    expect(CORE_RADICALS).toHaveLength(45);
    expect(CURATED_BEGINNER_CHARS).toHaveLength(180);

    const uniqueCurated = new Set(CURATED_BEGINNER_CHARS.map((c) => c.char));
    expect(uniqueCurated.size).toBe(180);
  });

  it('verifies 100% of curated chars, radical demo/example chars, stroke demos, and rule demos exist inside hanziCore.json with valid strokes/medians', () => {
    const referenced = new Set<string>();

    for (const s of FUNDAMENTAL_STROKES) {
      s.demoChars.forEach((c) => referenced.add(c));
    }
    for (const r of STROKE_ORDER_RULES) {
      r.demoPair.forEach((c) => referenced.add(c));
    }
    for (const q of STROKE_ORDER_QUIZ) {
      referenced.add(q.char);
    }
    for (const rad of CORE_RADICALS) {
      referenced.add(rad.demoChar);
      rad.examples.forEach((c) => referenced.add(c));
    }
    for (const entry of CURATED_BEGINNER_CHARS) {
      referenced.add(entry.char);
    }

    const missing: string[] = [];
    const mismatchedCount: string[] = [];

    for (const ch of referenced) {
      const raw = HANZI_CORE[ch];
      if (!raw) {
        missing.push(ch);
        continue;
      }
      expect(raw.strokes.length, `${ch} strokes > 0`).toBeGreaterThan(0);
      expect(raw.strokes.length, `${ch} strokes === medians`).toBe(raw.medians.length);
    }

    for (const entry of CURATED_BEGINNER_CHARS) {
      const raw = HANZI_CORE[entry.char];
      if (raw && raw.strokes.length !== entry.strokeCount) {
        mismatchedCount.push(`${entry.char}: curriculum=${entry.strokeCount} actual=${raw.strokes.length}`);
      }
    }

    expect(missing).toEqual([]);
    expect(mismatchedCount).toEqual([]);
  });
});
