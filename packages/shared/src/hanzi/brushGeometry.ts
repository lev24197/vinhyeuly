import type { Point2D, QuadraticSegment, RawPointerPoint } from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Exponential moving average point smoother that preserves stroke endpoints exactly.
 */
export function smoothPointerPoints(
  raw: readonly RawPointerPoint[],
  alpha: number = 0.45
): RawPointerPoint[] {
  if (raw.length <= 2) {
    return raw.map((p) => ({ ...p }));
  }
  const a = clamp(alpha, 0.1, 0.95);
  const out: RawPointerPoint[] = [{ ...raw[0] }];

  for (let i = 1; i < raw.length - 1; i++) {
    const prev = out[out.length - 1];
    const cur = raw[i];
    out.push({
      ...cur,
      x: prev.x + (cur.x - prev.x) * a,
      y: prev.y + (cur.y - prev.y) * a,
    });
  }

  out.push({ ...raw[raw.length - 1] });
  return out;
}

/**
 * Computes calligraphy brush widths (in HanziSpace 1024 units) per pointer sample.
 * Uses Apple Pencil pressure when available, blended with velocity-sensitive tapering
 * so fast flicks (`撇`, `提`, `钩`) taper naturally like a brush (`笔锋`).
 */
export function computeStrokeWidths(
  points: readonly RawPointerPoint[],
  baseWidth: number = 38,
  minScale: number = 0.42,
  maxScale: number = 1.18
): number[] {
  if (points.length === 0) return [];
  if (points.length === 1) return [baseWidth * 0.85];

  const minW = baseWidth * minScale;
  const maxW = baseWidth * maxScale;
  const widths: number[] = [];
  let smoothed = baseWidth * 0.92;
  const velocityRef = 1.85; // HanziSpace units per ms

  for (let i = 0; i < points.length; i++) {
    const cur = points[i];
    let speed = 0;
    if (i > 0) {
      const prev = points[i - 1];
      const dt = Math.max(1, cur.t - prev.t);
      const dist = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      speed = dist / dt;
    }

    // Slow movement => fuller ink, fast flick => tapered brush tip
    const velocityFactor = 1 / (1 + speed / velocityRef);
    let combinedFactor = velocityFactor;

    const hasRealPenPressure =
      cur.pointerType === 'pen' &&
      typeof cur.pressure === 'number' &&
      Number.isFinite(cur.pressure) &&
      cur.pressure > 0;

    if (hasRealPenPressure) {
      const p = clamp(cur.pressure!, 0.05, 1);
      combinedFactor = 0.65 * p + 0.35 * velocityFactor;
    }

    // Gentle calligraphy entry/exit taper on the final 15% of points
    const progress = i / Math.max(1, points.length - 1);
    const tailTaper = progress > 0.85 ? 1 - ((progress - 0.85) / 0.15) * 0.35 : 1;
    const targetW = (minW + (maxW - minW) * combinedFactor) * tailTaper;

    smoothed = i === 0 ? targetW : smoothed * 0.65 + targetW * 0.35;
    widths.push(clamp(smoothed, minW * 0.7, maxW));
  }

  return widths;
}

/**
 * Converts smoothed pointer points + per-point widths into midpoint quadratic Bezier segments
 * for crisp, zero-jaggedness Canvas 2D brush rendering.
 */
export function toQuadraticSegments(
  points: readonly Point2D[],
  widths?: readonly number[],
  fallbackWidth: number = 34
): QuadraticSegment[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    const w = widths?.[0] ?? fallbackWidth;
    return [{ p0: points[0], cp: points[0], p1: points[0], widthStart: w, widthEnd: w }];
  }
  if (points.length === 2) {
    const mid: Point2D = {
      x: (points[0].x + points[1].x) / 2,
      y: (points[0].y + points[1].y) / 2,
    };
    return [
      {
        p0: points[0],
        cp: mid,
        p1: points[1],
        widthStart: widths?.[0] ?? fallbackWidth,
        widthEnd: widths?.[1] ?? fallbackWidth,
      },
    ];
  }

  const segments: QuadraticSegment[] = [];
  let prevMid: Point2D = points[0];
  let prevWidth = widths?.[0] ?? fallbackWidth;

  for (let i = 1; i < points.length - 1; i++) {
    const cur = points[i];
    const next = points[i + 1];
    const nextMid: Point2D = {
      x: (cur.x + next.x) / 2,
      y: (cur.y + next.y) / 2,
    };
    const nextWidth =
      widths && i + 1 < widths.length ? (widths[i] + widths[i + 1]) / 2 : fallbackWidth;

    segments.push({
      p0: prevMid,
      cp: cur,
      p1: nextMid,
      widthStart: prevWidth,
      widthEnd: nextWidth,
    });

    prevMid = nextMid;
    prevWidth = nextWidth;
  }

  const lastIdx = points.length - 1;
  segments.push({
    p0: prevMid,
    cp: points[lastIdx],
    p1: points[lastIdx],
    widthStart: prevWidth,
    widthEnd: widths?.[lastIdx] ?? prevWidth,
  });

  return segments;
}
