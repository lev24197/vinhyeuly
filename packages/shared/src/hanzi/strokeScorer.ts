import {
  MIN_BBOX_DIM,
  MIN_STROKE_LENGTH,
  RESAMPLE_COUNT,
  computeArcLength,
  computeBoundingBox,
  computeCentroid,
  dedupePoints,
  dist2D,
  resamplePolyline,
} from './normalize';
import type {
  BoundingBox,
  HanziGradeResult,
  HanziGradeTier,
  NormalizedHanziData,
  NormalizedStroke,
  Point2D,
  SingleStrokeEvalResult,
  StrokeFeedbackCode,
  StrokePairMetrics,
  StrokeScoreDetail,
  StrokeTypeId,
  WritingMode,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Exact O(N * M) Discrete Fréchet distance via flat Float64Array dynamic programming.
 * For N = M = 32, executes 1,024 iterations (< 0.05 ms).
 */
export function discreteFrechetDistance(
  a: readonly Point2D[],
  b: readonly Point2D[]
): number {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0) return Infinity;

  const dp = new Float64Array(n * m);
  for (let i = 0; i < n; i++) {
    const row = i * m;
    for (let j = 0; j < m; j++) {
      const d = dist2D(a[i], b[j]);
      if (i === 0 && j === 0) {
        dp[0] = d;
      } else if (i === 0) {
        dp[j] = Math.max(dp[j - 1], d);
      } else if (j === 0) {
        dp[row] = Math.max(dp[row - m], d);
      } else {
        const bestPrev = Math.min(dp[row - m], dp[row + j - 1], dp[row - m + j - 1]);
        dp[row + j] = Math.max(bestPrev, d);
      }
    }
  }
  return dp[n * m - 1];
}

/**
 * Evaluates a single resampled user stroke against a normalized reference stroke
 * using the 4-factor geometric model (Shape/Path + Direction/Tangent Cosine + Reversal Guard).
 */
export function scoreStrokePair(
  userResampled: readonly Point2D[],
  userArcLength: number,
  ref: NormalizedStroke
): StrokePairMetrics {
  const n = Math.min(userResampled.length, ref.resampled.length);
  if (n < 2) {
    return {
      shapeScore: 0,
      directionScore: 0,
      combinedScore: 0,
      isReversed: false,
      meanDistance: 1024,
      frechetDistance: 1024,
      alignedDistance: 1024,
      lengthRatio: 0,
      cosineSimilarity: 0,
      dx: 0,
      dy: 0,
    };
  }

  // 1. Point-to-point mean distance & centroid-aligned distance
  const uCentroid = computeCentroid(userResampled);
  const rCentroid = computeCentroid(ref.resampled);
  const dx = uCentroid.x - rCentroid.x;
  const dy = uCentroid.y - rCentroid.y;

  // 2. Local tangent cosine similarity + overall chord direction similarity (evaluated first so reversed strokes still match geometrically)
  let tangentSum = 0;
  let validTangents = 0;
  for (let k = 0; k < n - 1; k++) {
    const ux = userResampled[k + 1].x - userResampled[k].x;
    const uy = userResampled[k + 1].y - userResampled[k].y;
    const rx = ref.resampled[k + 1].x - ref.resampled[k].x;
    const ry = ref.resampled[k + 1].y - ref.resampled[k].y;
    const un = Math.hypot(ux, uy);
    const rn = Math.hypot(rx, ry);
    if (un > 1e-4 && rn > 1e-4) {
      tangentSum += (ux * rx + uy * ry) / (un * rn);
      validTangents++;
    }
  }
  const cLocal = validTangents > 0 ? tangentSum / validTangents : 0;

  const uChordX = userResampled[n - 1].x - userResampled[0].x;
  const uChordY = userResampled[n - 1].y - userResampled[0].y;
  const rChordX = ref.resampled[n - 1].x - ref.resampled[0].x;
  const rChordY = ref.resampled[n - 1].y - ref.resampled[0].y;
  const uChordN = Math.hypot(uChordX, uChordY);
  const rChordN = Math.hypot(rChordX, rChordY);
  const cChord =
    uChordN > 1e-4 && rChordN > 1e-4
      ? (uChordX * rChordX + uChordY * rChordY) / (uChordN * rChordN)
      : cLocal;

  const cosineSimilarity = clamp(0.7 * cLocal + 0.3 * cChord, -1, 1);

  // Reversed-stroke hard guard: backward strokes NEVER pass regardless of path overlap,
  // but we compare against reversed indexing for shape geometry so Hungarian assignment
  // still pairs the stroke and diagnoses "bị viết ngược hướng" instead of "thiếu nét".
  const isReversed = cosineSimilarity <= -0.25;
  const shapePoints = isReversed ? [...userResampled].reverse() : userResampled;

  let sumDist = 0;
  let sumAligned = 0;
  for (let k = 0; k < n; k++) {
    const u = shapePoints[k];
    const r = ref.resampled[k];
    sumDist += dist2D(u, r);
    sumAligned += Math.hypot(u.x - dx - r.x, u.y - dy - r.y);
  }
  const meanDistance = sumDist / n;
  const alignedDistance = sumAligned / n;
  const frechetDistance = discreteFrechetDistance(shapePoints, ref.resampled);

  // Adaptive tolerance based on reference stroke length (fair for both short dots and long horizontals)
  const sigma = clamp(85 + 0.16 * ref.arcLength, 95, 210);
  const lengthRatio = Math.max(userArcLength, 1) / Math.max(ref.arcLength, 1);
  const lnRho = Math.log(lengthRatio);
  const lengthPenalty = Math.exp(-2.2 * lnRho * lnRho);

  const dEff = 0.55 * meanDistance + 0.25 * frechetDistance + 0.2 * alignedDistance;
  const shapeScore =
    100 * Math.exp(-Math.pow(dEff / sigma, 1.65)) * (0.75 + 0.25 * lengthPenalty);

  const directionScore = isReversed
    ? 0
    : 100 * Math.pow((cosineSimilarity + 0.25) / 1.25, 1.3);

  const rawCombined = 0.67 * shapeScore + 0.33 * directionScore;
  const combinedScore = isReversed
    ? Math.min(45, Math.round(0.45 * rawCombined))
    : Math.round(clamp(rawCombined, 0, 100));

  return {
    shapeScore: clamp(shapeScore, 0, 100),
    directionScore: clamp(directionScore, 0, 100),
    combinedScore: clamp(combinedScore, 0, 100),
    isReversed,
    meanDistance,
    frechetDistance,
    alignedDistance,
    lengthRatio,
    cosineSimilarity,
    dx,
    dy,
  };
}

/**
 * Optimal 1-to-1 minimum-cost assignment via Kuhn-Munkres (Hungarian algorithm) in O(N^3).
 * Accepts rectangular M x K cost matrices. Returns array of length M where assignment[i] is
 * the matched column index j in [0, K-1], or -1 if row i was assigned to a dummy column.
 */
export function hungarianAssign(costMatrix: readonly (readonly number[])[]): number[] {
  const rows = costMatrix.length;
  if (rows === 0) return [];
  const cols = costMatrix[0].length;
  if (cols === 0) return new Array(rows).fill(-1);

  const n = Math.max(rows, cols);
  const DUMMY_COST = 1000;

  // Build 1-indexed padded square cost matrix
  const a: number[][] = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(DUMMY_COST));
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const val = costMatrix[i][j];
      a[i + 1][j + 1] = Number.isFinite(val) ? val : DUMMY_COST;
    }
  }

  const u = new Float64Array(n + 1);
  const v = new Float64Array(n + 1);
  const p = new Int32Array(n + 1);
  const way = new Int32Array(n + 1);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Float64Array(n + 1).fill(Infinity);
    const used = new Uint8Array(n + 1);

    do {
      used[j0] = 1;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;

      for (let j = 1; j <= n; j++) {
        if (!used[j]) {
          const cur = a[i0][j] - u[i0] - v[j];
          if (cur < minv[j]) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j] < delta) {
            delta = minv[j];
            j1 = j;
          }
        }
      }

      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }

  const result = new Array<number>(rows).fill(-1);
  for (let j = 1; j <= n; j++) {
    const row = p[j] - 1;
    const col = j - 1;
    if (row >= 0 && row < rows && col >= 0 && col < cols) {
      result[row] = col;
    }
  }
  return result;
}

export function generateStrokeFeedbackVi(
  refIndex: number,
  metrics: StrokePairMetrics | null,
  isOutOfOrder: boolean
): { code: StrokeFeedbackCode; text: string } {
  const num = refIndex + 1;
  if (!metrics) {
    return { code: 'missing', text: `Thiếu nét ${num}` };
  }
  if (metrics.isReversed) {
    return { code: 'reversed', text: `Nét ${num} bị viết ngược hướng` };
  }
  if (isOutOfOrder) {
    return { code: 'out_of_order', text: `Nét ${num} viết sai thứ tự bút thuận` };
  }
  if (metrics.lengthRatio < 0.7) {
    return { code: 'too_short', text: `Nét ${num} hơi ngắn` };
  }
  if (metrics.lengthRatio > 1.38) {
    return { code: 'too_long', text: `Nét ${num} hơi dài` };
  }
  if (Math.abs(metrics.dx) > 95 || Math.abs(metrics.dy) > 95) {
    if (Math.abs(metrics.dx) >= Math.abs(metrics.dy)) {
      return metrics.dx > 0
        ? { code: 'shifted_right', text: `Nét ${num} hơi lệch sang phải` }
        : { code: 'shifted_left', text: `Nét ${num} hơi lệch sang trái` };
    }
    return metrics.dy > 0
      ? { code: 'shifted_down', text: `Nét ${num} hơi thấp (lệch dưới)` }
      : { code: 'shifted_up', text: `Nét ${num} hơi cao (lệch trên)` };
  }
  if (metrics.frechetDistance > 1.85 * metrics.meanDistance && metrics.frechetDistance > 105) {
    return { code: 'bad_curve', text: `Nét ${num} chưa đúng độ cong hoặc góc gập` };
  }
  if (metrics.combinedScore >= 85) {
    return { code: 'great', text: `Nét ${num} rất chuẩn!` };
  }
  return { code: 'ok', text: `Nét ${num} khá ổn, có thể chỉnh mịn thêm` };
}

export function scoreBoundingBoxProportion(
  userBbox: BoundingBox,
  refBbox: BoundingBox
): { score: number; feedbackVi: string | null } {
  const deltaC = Math.hypot(userBbox.cx - refBbox.cx, userBbox.cy - refBbox.cy);
  const sCenter = Math.exp(-Math.pow(deltaC / 240, 2));

  const gamma = Math.max(userBbox.diag, 1) / Math.max(refBbox.diag, 1);
  const lnGamma = Math.log(gamma);
  const sScale = Math.exp(-2.5 * lnGamma * lnGamma);

  const uRatio = userBbox.width / Math.max(userBbox.height, 1);
  const rRatio = refBbox.width / Math.max(refBbox.height, 1);
  const lnAspect = Math.log(Math.max(uRatio, 0.05) / Math.max(rRatio, 0.05));
  const sAspect = Math.exp(-2.0 * lnAspect * lnAspect);

  const score = clamp(100 * (0.4 * sCenter + 0.35 * sScale + 0.25 * sAspect), 0, 100);

  let feedbackVi: string | null = null;
  const cxDiff = userBbox.cx - refBbox.cx;
  const cyDiff = userBbox.cy - refBbox.cy;
  if (gamma < 0.72) {
    feedbackVi = 'Chữ viết hơi nhỏ so với ô 米字格 — hãy phóng rộng nét hơn.';
  } else if (gamma > 1.32) {
    feedbackVi = 'Chữ hơi to, gần sát viền ô 米字格.';
  } else if (Math.abs(cxDiff) > 95 && Math.abs(cxDiff) >= Math.abs(cyDiff)) {
    feedbackVi = cxDiff > 0 ? 'Bố cục chữ hơi lệch sang phải ô 米字格.' : 'Bố cục chữ hơi lệch sang trái ô 米字格.';
  } else if (Math.abs(cyDiff) > 95) {
    feedbackVi = cyDiff > 0 ? 'Bố cục chữ hơi thấp so với tâm ô 米字格.' : 'Bố cục chữ hơi cao so với tâm ô 米字格.';
  }

  return { score, feedbackVi };
}

export function classifyGradeTier(totalScore: number): {
  grade: HanziGradeTier;
  gradeLabelVi: string;
  summaryVi: string;
} {
  if (totalScore >= 92) {
    return {
      grade: 'S',
      gradeLabelVi: 'Xuất sắc (优)',
      summaryVi: 'Nét chữ cực kỳ chuẩn xác, đúng bút thuận và cân đối trong ô 米字格!',
    };
  }
  if (totalScore >= 82) {
    return {
      grade: 'A',
      gradeLabelVi: 'Rất tốt (良+)',
      summaryVi: 'Cấu trúc rõ ràng và đúng thứ tự nét, chỉ cần tinh chỉnh nhẹ vài chi tiết.',
    };
  }
  if (totalScore >= 70) {
    return {
      grade: 'B',
      gradeLabelVi: 'Tốt (良)',
      summaryVi: 'Chữ đã ra dáng tốt! Hãy chạm vào từng thẻ nét bên dưới để xem điểm cần cải thiện.',
    };
  }
  if (totalScore >= 55) {
    return {
      grade: 'C',
      gradeLabelVi: 'Khá (中)',
      summaryVi: 'Đã nắm được khung cơ bản — hãy chú ý hướng nét, tỉ lệ và thứ tự bút thuận.',
    };
  }
  return {
    grade: 'D',
    gradeLabelVi: 'Luyện thêm (加油)',
    summaryVi: 'Hãy xem lại hoạt ảnh bút thuận hoặc thử chế độ Tô nét mờ (Trace) rồi viết lại nhé!',
  };
}

/**
 * Evaluates a single stroke drawn sequentially in `Trace` or `Guided` mode.
 */
export function evaluateSequentialStroke(
  userPoints: readonly Point2D[],
  targetIndex: number,
  normalized: NormalizedHanziData,
  passThreshold: number = 55
): SingleStrokeEvalResult {
  const ref = normalized.strokes[targetIndex];
  if (!ref) {
    return {
      refIndex: targetIndex,
      score: 0,
      shapeScore: 0,
      directionScore: 0,
      isReversed: false,
      wrongOrderTargetIndex: null,
      passed: false,
      feedbackCode: 'missing',
      feedbackVi: 'Không tìm thấy nét chuẩn',
      strokeType: 'dian',
      lengthRatio: 0,
      meanDistance: 1024,
      frechetDistance: 1024,
    };
  }

  const deduped = dedupePoints(userPoints);
  const arcLen = computeArcLength(deduped);
  if (arcLen < MIN_STROKE_LENGTH && ref.arcLength >= 100) {
    return {
      refIndex: targetIndex,
      score: 0,
      shapeScore: 0,
      directionScore: 0,
      isReversed: false,
      wrongOrderTargetIndex: null,
      passed: false,
      feedbackCode: 'too_short',
      feedbackVi: `Nét ${targetIndex + 1} quá ngắn — hãy kéo nét dứt khoát hơn`,
      strokeType: ref.strokeType,
      lengthRatio: arcLen / Math.max(ref.arcLength, 1),
      meanDistance: 512,
      frechetDistance: 512,
    };
  }

  const resampled = resamplePolyline(deduped, RESAMPLE_COUNT);
  const targetMetrics = scoreStrokePair(resampled, arcLen, ref);

  // Detect if learner accidentally drew a later stroke out of order
  let wrongOrderTargetIndex: number | null = null;
  let bestLaterScore = targetMetrics.combinedScore + 24;
  for (let j = targetIndex + 1; j < normalized.strokes.length; j++) {
    const later = scoreStrokePair(resampled, arcLen, normalized.strokes[j]);
    if (!later.isReversed && later.combinedScore >= 60 && later.combinedScore > bestLaterScore) {
      bestLaterScore = later.combinedScore;
      wrongOrderTargetIndex = j;
    }
  }

  if (wrongOrderTargetIndex !== null) {
    return {
      refIndex: targetIndex,
      score: Math.min(40, targetMetrics.combinedScore),
      shapeScore: Math.round(targetMetrics.shapeScore),
      directionScore: Math.round(targetMetrics.directionScore),
      isReversed: false,
      wrongOrderTargetIndex,
      passed: false,
      feedbackCode: 'out_of_order',
      feedbackVi: `Sai thứ tự nét! Bạn đang viết nét ${wrongOrderTargetIndex + 1}, hãy viết nét ${targetIndex + 1} trước.`,
      strokeType: ref.strokeType,
      lengthRatio: targetMetrics.lengthRatio,
      meanDistance: targetMetrics.meanDistance,
      frechetDistance: targetMetrics.frechetDistance,
    };
  }

  const fb = generateStrokeFeedbackVi(targetIndex, targetMetrics, false);
  const passed = !targetMetrics.isReversed && targetMetrics.combinedScore >= passThreshold;

  return {
    refIndex: targetIndex,
    score: targetMetrics.combinedScore,
    shapeScore: Math.round(targetMetrics.shapeScore),
    directionScore: Math.round(targetMetrics.directionScore),
    isReversed: targetMetrics.isReversed,
    wrongOrderTargetIndex: null,
    passed,
    feedbackCode: fb.code,
    feedbackVi: fb.text,
    strokeType: ref.strokeType,
    lengthRatio: targetMetrics.lengthRatio,
    meanDistance: targetMetrics.meanDistance,
    frechetDistance: targetMetrics.frechetDistance,
  };
}

/**
 * Full 4-Factor Freehand Character Grading Engine (0–100%).
 * Runs Kuhn-Munkres Hungarian 1-to-1 matching + Kendall stroke-order concordance +
 * Mi-zi-ge bounding-box proportion + extra/missing stroke penalties + Vietnamese coaching.
 */
export function scoreCharacterFreehand(
  userStrokes: readonly (readonly Point2D[])[],
  normalized: NormalizedHanziData,
  mode: WritingMode = 'freehand'
): HanziGradeResult {
  const K = normalized.strokeCount;
  const hasSmallRefDot = normalized.strokes.some((s) => s.arcLength < 100);
  const minAcceptedLen = hasSmallRefDot ? 4 : MIN_STROKE_LENGTH;

  // Filter out accidental single-pixel taps
  const cleanedUser: { points: Point2D[]; resampled: Point2D[]; arcLength: number }[] = [];
  for (const rawPts of userStrokes) {
    const deduped = dedupePoints(rawPts);
    const arcLength = computeArcLength(deduped);
    if (arcLength >= minAcceptedLen) {
      cleanedUser.push({
        points: deduped,
        resampled: resamplePolyline(deduped, RESAMPLE_COUNT),
        arcLength,
      });
    }
  }

  const M = cleanedUser.length;
  if (M === 0 || K === 0) {
    const emptyStrokes: StrokeScoreDetail[] = normalized.strokes.map((s) => ({
      refIndex: s.index,
      userIndex: null,
      score: 0,
      shapeScore: 0,
      directionScore: 0,
      isReversed: false,
      isOutOfOrder: false,
      lengthRatio: 0,
      meanDistance: 1024,
      frechetDistance: 1024,
      strokeType: s.strokeType,
      feedbackCode: 'missing',
      feedbackVi: `Thiếu nét ${s.index + 1}`,
    }));
    const tier = classifyGradeTier(0);
    return {
      char: normalized.char,
      mode,
      totalScore: 0,
      ...tier,
      breakdown: { shapeScore: 0, directionScore: 0, orderScore: 0, proportionScore: 0 },
      strokes: emptyStrokes,
      extraStrokeCount: 0,
      missingStrokeCount: K,
      swappedPairs: [],
      proportionFeedbackVi: 'Chưa có nét viết nào trong ô 米字格.',
      weakStrokeTypes: Array.from(new Set(normalized.strokes.map((s) => s.strokeType))),
    };
  }

  // Compute full M x K pairwise metrics & matching cost matrix
  const metricsGrid: StrokePairMetrics[][] = Array.from({ length: M }, () => []);
  const costMatrix: number[][] = Array.from({ length: M }, () => new Array(K).fill(100));

  for (let uIdx = 0; uIdx < M; uIdx++) {
    for (let rIdx = 0; rIdx < K; rIdx++) {
      const m = scoreStrokePair(
        cleanedUser[uIdx].resampled,
        cleanedUser[uIdx].arcLength,
        normalized.strokes[rIdx]
      );
      metricsGrid[uIdx][rIdx] = m;
      // Preserve geometric alignment for reversed strokes so user receives exact "Ngược hướng" diagnosis
      const matchAffinity = m.isReversed
        ? Math.max(m.combinedScore, 0.58 * m.shapeScore)
        : m.combinedScore;
      costMatrix[uIdx][rIdx] = 100 - matchAffinity;
    }
  }

  const rawAssignment = hungarianAssign(costMatrix);

  // Filter spurious matches (< 22% combined and < 38% geometric shape)
  const matchedPairs: { userIndex: number; refIndex: number; metrics: StrokePairMetrics }[] = [];
  const refToUser = new Map<number, { userIndex: number; metrics: StrokePairMetrics }>();

  for (let uIdx = 0; uIdx < M; uIdx++) {
    const rIdx = rawAssignment[uIdx];
    if (rIdx >= 0 && rIdx < K) {
      const m = metricsGrid[uIdx][rIdx];
      const validMatch = m.combinedScore >= 22 || (m.isReversed && m.shapeScore >= 38);
      if (validMatch) {
        matchedPairs.push({ userIndex: uIdx, refIndex: rIdx, metrics: m });
        refToUser.set(rIdx, { userIndex: uIdx, metrics: m });
      }
    }
  }

  // Compute Kendall pairwise order concordance + swapped pairs
  matchedPairs.sort((a, b) => a.userIndex - b.userIndex);
  const mMatched = matchedPairs.length;
  let concordant = 0;
  let totalPairs = 0;
  const outOfOrderRefSet = new Set<number>();
  const swappedPairs: [number, number][] = [];

  for (let i = 0; i < mMatched; i++) {
    for (let j = i + 1; j < mMatched; j++) {
      totalPairs++;
      if (matchedPairs[i].refIndex < matchedPairs[j].refIndex) {
        concordant++;
      } else {
        outOfOrderRefSet.add(matchedPairs[i].refIndex);
        outOfOrderRefSet.add(matchedPairs[j].refIndex);
      }
    }
    if (i + 1 < mMatched && matchedPairs[i].refIndex > matchedPairs[i + 1].refIndex) {
      swappedPairs.push([matchedPairs[i + 1].refIndex, matchedPairs[i].refIndex]);
    }
  }

  const concordance =
    mMatched <= 1 ? (mMatched === 1 ? 1 : 0) : totalPairs > 0 ? concordant / totalPairs : 1;
  const countFactor = mMatched / Math.max(M, K);
  const orderScore = clamp(100 * concordance * countFactor, 0, 100);

  // Per-stroke details & averaged shape/direction scores (missing strokes contribute 0)
  let sumShape = 0;
  let sumDir = 0;
  const strokeDetails: StrokeScoreDetail[] = [];
  const weakTypes = new Set<StrokeTypeId>();

  for (let rIdx = 0; rIdx < K; rIdx++) {
    const ref = normalized.strokes[rIdx];
    const match = refToUser.get(rIdx);
    if (!match) {
      const fb = generateStrokeFeedbackVi(rIdx, null, false);
      weakTypes.add(ref.strokeType);
      strokeDetails.push({
        refIndex: rIdx,
        userIndex: null,
        score: 0,
        shapeScore: 0,
        directionScore: 0,
        isReversed: false,
        isOutOfOrder: false,
        lengthRatio: 0,
        meanDistance: 1024,
        frechetDistance: 1024,
        strokeType: ref.strokeType,
        feedbackCode: fb.code,
        feedbackVi: fb.text,
      });
      continue;
    }

    const { userIndex, metrics } = match;
    const isOutOfOrder = outOfOrderRefSet.has(rIdx);
    const fb = generateStrokeFeedbackVi(rIdx, metrics, isOutOfOrder);
    // Apply reversed penalty to contribution inside character average as well
    const effectiveShape = metrics.isReversed ? metrics.shapeScore * 0.45 : metrics.shapeScore;
    sumShape += effectiveShape;
    sumDir += metrics.directionScore;

    if (metrics.combinedScore < 72 || metrics.isReversed) {
      weakTypes.add(ref.strokeType);
    }

    strokeDetails.push({
      refIndex: rIdx,
      userIndex,
      score: metrics.combinedScore,
      shapeScore: Math.round(metrics.shapeScore),
      directionScore: Math.round(metrics.directionScore),
      isReversed: metrics.isReversed,
      isOutOfOrder,
      lengthRatio: metrics.lengthRatio,
      meanDistance: metrics.meanDistance,
      frechetDistance: metrics.frechetDistance,
      strokeType: ref.strokeType,
      feedbackCode: fb.code,
      feedbackVi: fb.text,
    });
  }

  const avgShape = sumShape / K;
  const avgDir = sumDir / K;

  // Bounding Box Proportion & Centering inside Mi-zi-ge (15%)
  const allUserPoints: Point2D[] = [];
  for (const s of cleanedUser) {
    for (const pt of s.resampled) {
      allUserPoints.push(pt);
    }
  }
  const userBbox = computeBoundingBox(allUserPoints, MIN_BBOX_DIM);
  const prop = scoreBoundingBoxProportion(userBbox, normalized.bbox);

  const missingStrokeCount = K - mMatched;
  const extraStrokeCount = Math.max(0, M - mMatched);
  const extraPenalty = extraStrokeCount * 6;

  // Final weighted score (40% Shape + 20% Direction + 25% Order + 15% Proportion - extra penalty)
  const rawTotal =
    0.4 * avgShape + 0.2 * avgDir + 0.25 * orderScore + 0.15 * prop.score - extraPenalty;
  const totalScore = Math.round(clamp(rawTotal, 0, 100));
  const tier = classifyGradeTier(totalScore);

  return {
    char: normalized.char,
    mode,
    totalScore,
    ...tier,
    breakdown: {
      shapeScore: Math.round(avgShape),
      directionScore: Math.round(avgDir),
      orderScore: Math.round(orderScore),
      proportionScore: Math.round(prop.score),
    },
    strokes: strokeDetails,
    extraStrokeCount,
    missingStrokeCount,
    swappedPairs,
    proportionFeedbackVi: prop.feedbackVi,
    weakStrokeTypes: Array.from(weakTypes),
  };
}

/**
 * Produces a unified 4-factor HanziGradeResult after completing all strokes sequentially
 * in `Trace` or `Guided` mode.
 */
export function scoreCompletedGuidedCharacter(
  strokeResults: readonly SingleStrokeEvalResult[],
  userStrokes: readonly (readonly Point2D[])[],
  normalized: NormalizedHanziData,
  mode: 'trace' | 'guided',
  attemptCounts: readonly number[]
): HanziGradeResult {
  const K = normalized.strokeCount;
  if (K === 0) {
    return scoreCharacterFreehand([], normalized, mode);
  }

  let sumShape = 0;
  let sumDir = 0;
  let sumOrder = 0;
  const details: StrokeScoreDetail[] = [];
  const weakTypes = new Set<StrokeTypeId>();

  for (let i = 0; i < K; i++) {
    const res = strokeResults[i];
    const ref = normalized.strokes[i];
    const attempts = Math.max(1, attemptCounts[i] ?? 1);
    const credit = attempts === 1 ? 100 : attempts === 2 ? 65 : 35;
    sumOrder += credit;

    if (!res) {
      weakTypes.add(ref.strokeType);
      details.push({
        refIndex: i,
        userIndex: null,
        score: 0,
        shapeScore: 0,
        directionScore: 0,
        isReversed: false,
        isOutOfOrder: false,
        lengthRatio: 0,
        meanDistance: 1024,
        frechetDistance: 1024,
        strokeType: ref.strokeType,
        feedbackCode: 'missing',
        feedbackVi: `Thiếu nét ${i + 1}`,
      });
      continue;
    }

    sumShape += res.shapeScore;
    sumDir += res.directionScore;
    if (res.score < 75) weakTypes.add(ref.strokeType);

    details.push({
      refIndex: i,
      userIndex: i,
      score: res.score,
      shapeScore: res.shapeScore,
      directionScore: res.directionScore,
      isReversed: res.isReversed,
      isOutOfOrder: attempts > 1,
      lengthRatio: res.lengthRatio,
      meanDistance: res.meanDistance,
      frechetDistance: res.frechetDistance,
      strokeType: ref.strokeType,
      feedbackCode: res.feedbackCode,
      feedbackVi: res.feedbackVi,
    });
  }

  const allPts: Point2D[] = [];
  for (const s of userStrokes) {
    for (const p of s) allPts.push(p);
  }
  const prop = scoreBoundingBoxProportion(
    computeBoundingBox(allPts, MIN_BBOX_DIM),
    normalized.bbox
  );

  const avgShape = sumShape / K;
  const avgDir = sumDir / K;
  const avgOrder = sumOrder / K;
  const totalScore = Math.round(
    clamp(0.4 * avgShape + 0.2 * avgDir + 0.25 * avgOrder + 0.15 * prop.score, 0, 100)
  );
  const tier = classifyGradeTier(totalScore);

  return {
    char: normalized.char,
    mode,
    totalScore,
    ...tier,
    breakdown: {
      shapeScore: Math.round(avgShape),
      directionScore: Math.round(avgDir),
      orderScore: Math.round(avgOrder),
      proportionScore: Math.round(prop.score),
    },
    strokes: details,
    extraStrokeCount: 0,
    missingStrokeCount: details.filter((d) => d.userIndex === null).length,
    swappedPairs: [],
    proportionFeedbackVi: prop.feedbackVi,
    weakStrokeTypes: Array.from(weakTypes),
  };
}
