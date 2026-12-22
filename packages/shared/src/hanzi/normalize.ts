import type {
  BoundingBox,
  NormalizedHanziData,
  NormalizedStroke,
  Point2D,
  RawHanziData,
  StrokeTypeId,
} from './types';

export const HANZI_SPACE_SIZE = 1024;
export const MAKE_ME_A_HANZI_Y_TOP = 900;
export const RESAMPLE_COUNT = 32;
export const MIN_JITTER_DIST = 2;
export const MIN_STROKE_LENGTH = 8;
export const MIN_BBOX_DIM = 120;

export function dist2D(a: Point2D, b: Point2D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Converts raw Make Me a Hanzi median coordinates (X: 0..1024, Y: -124..900 pointing UP)
 * into canonical top-down Canvas/SVG coordinates (0..1024, 0..1024).
 */
export function rawMedianToHanziSpace(raw: readonly [number, number][]): Point2D[] {
  return raw.map(([x, y]) => ({
    x,
    y: MAKE_ME_A_HANZI_Y_TOP - y,
  }));
}

export function dedupePoints(
  points: readonly Point2D[],
  minDist: number = MIN_JITTER_DIST
): Point2D[] {
  if (points.length <= 1) return points.map((p) => ({ x: p.x, y: p.y }));
  const out: Point2D[] = [{ x: points[0].x, y: points[0].y }];
  for (let i = 1; i < points.length; i++) {
    const prev = out[out.length - 1];
    const cur = points[i];
    if (dist2D(prev, cur) >= minDist || i === points.length - 1) {
      out.push({ x: cur.x, y: cur.y });
    }
  }
  return out;
}

export function computeArcLength(points: readonly Point2D[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist2D(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Resamples any polyline into exactly `count` equidistant points along its arc length.
 * Safely handles degenerate / single-point strokes without division by zero.
 */
export function resamplePolyline(
  points: readonly Point2D[],
  count: number = RESAMPLE_COUNT
): Point2D[] {
  const targetCount = Math.max(2, Math.floor(count));
  if (points.length === 0) {
    return Array.from({ length: targetCount }, () => ({ x: 512, y: 512 }));
  }
  if (points.length === 1) {
    const p = points[0];
    return Array.from({ length: targetCount }, () => ({ x: p.x, y: p.y }));
  }

  const totalLen = computeArcLength(points);
  if (totalLen <= 1e-6) {
    const p = points[0];
    return Array.from({ length: targetCount }, () => ({ x: p.x, y: p.y }));
  }

  const cumulative: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    cumulative.push(cumulative[i - 1] + dist2D(points[i - 1], points[i]));
  }

  const out: Point2D[] = [{ x: points[0].x, y: points[0].y }];
  const step = totalLen / (targetCount - 1);
  let segIdx = 0;

  for (let k = 1; k < targetCount - 1; k++) {
    const targetDist = k * step;
    while (segIdx < cumulative.length - 2 && cumulative[segIdx + 1] < targetDist) {
      segIdx++;
    }
    const segStart = cumulative[segIdx];
    const segEnd = cumulative[segIdx + 1];
    const segLen = segEnd - segStart;
    const t = segLen > 1e-6 ? Math.max(0, Math.min(1, (targetDist - segStart) / segLen)) : 0;
    const p0 = points[segIdx];
    const p1 = points[segIdx + 1];
    out.push({
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
    });
  }

  const last = points[points.length - 1];
  out.push({ x: last.x, y: last.y });
  return out;
}

export function computeCentroid(points: readonly Point2D[]): Point2D {
  if (points.length === 0) return { x: 512, y: 512 };
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < points.length; i++) {
    sx += points[i].x;
    sy += points[i].y;
  }
  return { x: sx / points.length, y: sy / points.length };
}

/**
 * Computes an axis-aligned bounding box in HanziSpace with minimum dimension padding
 * so single horizontal (`一`) or vertical (`丨`) strokes never blow up aspect ratios.
 */
export function computeBoundingBox(
  points: readonly Point2D[],
  minDim: number = MIN_BBOX_DIM
): BoundingBox {
  if (points.length === 0) {
    const half = minDim / 2;
    return {
      minX: 512 - half,
      minY: 512 - half,
      maxX: 512 + half,
      maxY: 512 + half,
      width: minDim,
      height: minDim,
      cx: 512,
      cy: 512,
      diag: Math.hypot(minDim, minDim),
    };
  }

  let rawMinX = Infinity;
  let rawMinY = Infinity;
  let rawMaxX = -Infinity;
  let rawMaxY = -Infinity;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < rawMinX) rawMinX = p.x;
    if (p.y < rawMinY) rawMinY = p.y;
    if (p.x > rawMaxX) rawMaxX = p.x;
    if (p.y > rawMaxY) rawMaxY = p.y;
  }

  const cx = (rawMinX + rawMaxX) / 2;
  const cy = (rawMinY + rawMaxY) / 2;
  const width = Math.max(rawMaxX - rawMinX, minDim);
  const height = Math.max(rawMaxY - rawMinY, minDim);

  return {
    minX: cx - width / 2,
    minY: cy - height / 2,
    maxX: cx + width / 2,
    maxY: cy + height / 2,
    width,
    height,
    cx,
    cy,
    diag: Math.hypot(width, height),
  };
}

/**
 * Classifies a resampled top-down stroke median into one of the 8 core stroke families
 * for weak-stroke progress tracking & Vietnamese tips.
 */
export function classifyStrokeType(resampled: readonly Point2D[]): StrokeTypeId {
  if (resampled.length < 4) return 'dian';
  const start = resampled[0];
  const end = resampled[resampled.length - 1];
  const len = computeArcLength(resampled);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const chord = Math.hypot(dx, dy);

  if (len < 165) {
    return dy < -30 && dx > 30 ? 'ti' : 'dian';
  }

  // Detect sharp corner turn (折 zhe) or end hook (钩 gou) via segment tangent angles
  let maxMidTurnDeg = 0;
  let hasTailHook = false;
  const step = 4;
  for (let i = step; i < resampled.length - step; i += 2) {
    const v1x = resampled[i].x - resampled[i - step].x;
    const v1y = resampled[i].y - resampled[i - step].y;
    const v2x = resampled[i + step].x - resampled[i].x;
    const v2y = resampled[i + step].y - resampled[i].y;
    const n1 = Math.hypot(v1x, v1y);
    const n2 = Math.hypot(v2x, v2y);
    if (n1 > 8 && n2 > 8) {
      const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (n1 * n2)));
      const deg = (Math.acos(cos) * 180) / Math.PI;
      if (i > resampled.length * 0.72) {
        if (deg > 65) hasTailHook = true;
      } else if (deg > maxMidTurnDeg) {
        maxMidTurnDeg = deg;
      }
    }
  }

  if (maxMidTurnDeg >= 55 || (chord > 0 && len / chord > 1.38)) {
    return 'zhe';
  }
  if (hasTailHook) {
    return 'gou';
  }

  // Standard top-down angle in degrees: 0° = right, 90° = down, 180° = left, -45° = up-right
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle >= -30 && angle <= 22) return 'heng';
  if (angle < -22 && angle > -80) return 'ti';
  if (angle >= 68 && angle <= 112) return 'shu';
  if (angle > 112 && angle <= 172) return 'pie';
  if (angle > 22 && angle < 68) return len < 220 ? 'dian' : 'na';
  return 'dian';
}

export function normalizeCharacterData(char: string, raw: RawHanziData): NormalizedHanziData {
  const radSet = new Set<number>(raw.radStrokes ?? []);
  const allPoints: Point2D[] = [];

  const strokes: NormalizedStroke[] = raw.medians.map((rawMedian, index) => {
    const points = rawMedianToHanziSpace(rawMedian);
    const deduped = dedupePoints(points, 1);
    const resampled = resamplePolyline(deduped, RESAMPLE_COUNT);
    const arcLength = computeArcLength(deduped);
    const bbox = computeBoundingBox(resampled, MIN_BBOX_DIM);
    for (let i = 0; i < resampled.length; i++) {
      allPoints.push(resampled[i]);
    }
    return {
      index,
      rawMedian,
      points: deduped,
      resampled,
      arcLength,
      bbox,
      strokePath: raw.strokes[index] ?? '',
      isRadical: radSet.has(index),
      strokeType: classifyStrokeType(resampled),
    };
  });

  return {
    char,
    strokeCount: strokes.length,
    strokes,
    radStrokes: Array.from(radSet).sort((a, b) => a - b),
    bbox: computeBoundingBox(allPoints, MIN_BBOX_DIM),
  };
}
