import { applyToneSandhi } from '../pinyin/sandhi.js';
import type { MandarinTone, SandhiSyllableInput } from '../pinyin/types.js';
import type {
  ChaoPoint,
  PitchFrame,
  ScoreGradeTier,
  SpeakerBaseline,
  SyllablePairToneResult,
  ToneEvaluationResult,
  ToneScoreBreakdown,
} from './types.js';
import { postProcessPitchFrames } from './yinPitch.js';

export const DEFAULT_SPEAKER_BASELINE: SpeakerBaseline = {
  fBaseHz: 185,
  deltaSt: 2.0,
  calibrated: false,
  sampleCount: 0,
  updatedAt: 0,
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function percentileOf(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const idx = clamp(p, 0, 1) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function gradeFromScore(score: number): ScoreGradeTier {
  if (score >= 90) return 'S';
  if (score >= 80) return 'A';
  if (score >= 68) return 'B';
  if (score >= 52) return 'C';
  return 'D';
}

/**
 * Converts fundamental frequency in Hz to relative semitones against speaker baseline `fBaseHz`.
 */
export function hzToSemitones(fHz: number, fBaseHz: number): number {
  return 12 * Math.log2(Math.max(1, fHz) / Math.max(1, fBaseHz));
}

/**
 * Speaker-independent semitone → Chao 5-level normalizer.
 * Avoids naive per-syllable min-max scaling (which blows up flat Tone 1 vibrato!).
 */
export function f0ToChao(fHz: number, baseline: SpeakerBaseline): number {
  const st = hzToSemitones(fHz, baseline.fBaseHz);
  const delta = clamp(baseline.deltaSt || 2.0, 1.4, 2.8);
  return clamp(3.0 + st / delta, 1.0, 5.0);
}

/**
 * Estimates or updates a speaker's pitch baseline (`fBaseHz` & `deltaSt`) from voiced pitch frames.
 * When `isFullCalibrationSweep` is true (e.g., speaking all 4 tones during 2s calibration),
 * also calibrates `deltaSt = clamp((s_p95 - s_p05) / 3.6, 1.4, 2.8)`.
 */
export function estimateBaselineFromFrames(
  frames: readonly PitchFrame[],
  existing?: SpeakerBaseline,
  isFullCalibrationSweep = false
): SpeakerBaseline {
  const voiced = frames
    .filter((f) => f.voiced && f.f0Hz !== null)
    .map((f) => f.f0Hz as number);

  if (voiced.length < 4) {
    return existing ?? { ...DEFAULT_SPEAKER_BASELINE };
  }

  const newMedian = medianOf(voiced);
  const prevCount = existing?.sampleCount ?? 0;
  const fBaseHz =
    existing && existing.calibrated && !isFullCalibrationSweep && prevCount > 0
      ? existing.fBaseHz * 0.75 + newMedian * 0.25
      : newMedian;

  let deltaSt = existing?.deltaSt ?? 2.0;
  if (isFullCalibrationSweep && voiced.length >= 12) {
    const semitones = voiced.map((f) => hzToSemitones(f, fBaseHz));
    const span = percentileOf(semitones, 0.95) - percentileOf(semitones, 0.05);
    if (span >= 3.5) {
      deltaSt = clamp(span / 3.6, 1.4, 2.8);
    }
  }

  return {
    fBaseHz: Math.round(fBaseHz * 10) / 10,
    deltaSt: Math.round(deltaSt * 100) / 100,
    calibrated: true,
    sampleCount: prevCount + voiced.length,
    updatedAt: Date.now(),
  };
}

/**
 * Returns target Chao 5-level pitch contour template (`M` points across `t ∈ [0, 1]`).
 */
export function getToneTemplate(
  tone: MandarinTone,
  halfThird = false,
  numPoints = 20
): { t: number; chao: number }[] {
  const pts: { t: number; chao: number }[] = [];
  const denom = Math.max(1, numPoints - 1);

  for (let i = 0; i < numPoints; i++) {
    const t = i / denom;
    let chao = 3.0;

    if (tone === 1) {
      // T1 (55): High flat
      chao = 4.6;
    } else if (tone === 2) {
      // T2 (35): Smooth mid-to-high rising
      chao = 2.7 + 2.0 * Math.pow(t, 1.15);
    } else if (tone === 3) {
      if (halfThird) {
        // Half-3rd (21): Low dipping fall before T1/T2/T4
        chao = 2.3 - 1.2 * Math.pow(t, 0.95);
      } else {
        // Full T3 (214): Dip low around t=0.58 then rebound
        const dipT = 0.58;
        if (t <= dipT) {
          const u = t / dipT;
          chao = 2.4 - 1.3 * Math.sin((u * Math.PI) / 2);
        } else {
          const u = (t - dipT) / (1 - dipT);
          chao = 1.1 + 2.3 * Math.pow(u, 1.1);
        }
      }
    } else if (tone === 4) {
      // T4 (51): Sharp high-to-low fall
      chao = 4.8 - 3.5 * Math.pow(t, 0.92);
    } else {
      // T5 (Neutral): Short gentle mid-low release
      chao = 2.8 - 0.4 * t;
    }

    pts.push({ t, chao: clamp(chao, 1.0, 5.0) });
  }
  return pts;
}

/**
 * Resamples an arbitrary Chao point array to `m` equidistant time points (`t ∈ [0, 1]`).
 */
export function resampleChaoContour(points: readonly ChaoPoint[], m = 20): ChaoPoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    return Array.from({ length: m }, (_, i) => ({
      ...points[0],
      t: i / Math.max(1, m - 1),
    }));
  }

  const out: ChaoPoint[] = [];
  const denom = Math.max(1, m - 1);
  let cursor = 0;

  for (let i = 0; i < m; i++) {
    const targetT = i / denom;
    while (cursor < points.length - 2 && points[cursor + 1].t < targetT) {
      cursor++;
    }
    const p0 = points[cursor];
    const p1 = points[Math.min(points.length - 1, cursor + 1)];
    const span = p1.t - p0.t;
    const alpha = span > 1e-6 ? clamp((targetT - p0.t) / span, 0, 1) : 0;

    out.push({
      t: targetT,
      chao: p0.chao + (p1.chao - p0.chao) * alpha,
      f0Hz: p0.f0Hz + (p1.f0Hz - p0.f0Hz) * alpha,
      timeMs: p0.timeMs + (p1.timeMs - p0.timeMs) * alpha,
      rms: p0.rms + (p1.rms - p0.rms) * alpha,
    });
  }
  return out;
}

function linearRegressionDelta(values: readonly number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const y = values[i];
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  }
  const denom = n * sumXX - sumX * sumX;
  if (Math.abs(denom) < 1e-9) return 0;
  // Slope over x ∈ [0, 1] equals total predicted change from t=0 to t=1
  return (n * sumXY - sumX * sumY) / denom;
}

function evaluateAgainstTemplate(
  userVals: readonly number[],
  tone: MandarinTone,
  halfThird: boolean,
  calibrated: boolean,
  voicedDurationMs: number
): ToneScoreBreakdown {
  const template = getToneTemplate(tone, halfThird, userVals.length);
  const refVals = template.map((p) => p.chao);

  const n = userVals.length;
  const uMean = userVals.reduce((a, b) => a + b, 0) / n;
  const rMean = refVals.reduce((a, b) => a + b, 0) / n;

  // 1. Mean-centered shape RMSE (S_shape)
  let sqSum = 0;
  for (let i = 0; i < n; i++) {
    const diff = userVals[i] - uMean - (refVals[i] - rMean);
    sqSum += diff * diff;
  }
  const rmse = Math.sqrt(sqSum / n);
  const shapeScore = 100 * Math.exp(-Math.pow(rmse / 0.95, 1.7));

  // Contour kinematics
  const totalDelta = linearRegressionDelta(userVals);
  let minVal = userVals[0];
  let maxVal = userVals[0];
  let minIdx = 0;
  for (let i = 0; i < n; i++) {
    if (userVals[i] < minVal) {
      minVal = userVals[i];
      minIdx = i;
    }
    if (userVals[i] > maxVal) {
      maxVal = userVals[i];
    }
  }
  const excursion = maxVal - minVal;
  const dip = userVals[0] - minVal;
  const rebound = userVals[n - 1] - minVal;

  // 2. Slope / directional & stability score (S_slope)
  let slopeScore = 0;

  if (tone === 1) {
    const slopeStability = Math.exp(-Math.pow(Math.abs(totalDelta) / 0.85, 1.6));
    const flatness = Math.exp(-Math.pow(Math.max(0, excursion - 0.35) / 1.15, 1.5));
    slopeScore = 100 * slopeStability * flatness;
  } else if (tone === 2) {
    if (totalDelta <= 0.15) {
      // Flat or falling — wrong direction cap
      slopeScore = clamp(8 * Math.exp((totalDelta - 0.15) * 1.4), 0, 9);
    } else {
      const riseMag = clamp(totalDelta / 1.35, 0, 1);
      const overRisePenalty =
        totalDelta > 3.3 ? Math.exp(-Math.pow((totalDelta - 3.3) / 1.5, 2)) : 1;
      const deepDipPenalty =
        dip > 0.85 ? Math.exp(-Math.pow((dip - 0.85) / 0.8, 1.6)) : 1;
      slopeScore = 100 * Math.pow(riseMag, 0.88) * overRisePenalty * deepDipPenalty;
    }
  } else if (tone === 3 && !halfThird) {
    // Full 214 contour: dip then rebound
    if (totalDelta > 1.1 && dip < 0.35) {
      // Looks like pure rising Tone 2
      slopeScore = 18;
    } else {
      const dipScore = clamp(dip / 0.85, 0, 1);
      const reboundScore = clamp(rebound / 0.75, 0, 1);
      const valleyPosFactor = minIdx >= 3 && minIdx <= n - 4 ? 1 : 0.65;
      slopeScore = 100 * (0.55 * dipScore + 0.45 * reboundScore) * valleyPosFactor;
    }
  } else if (tone === 3 && halfThird) {
    // Half-third (21): gentle low fall, no steep bounce
    if (totalDelta >= 0.15) {
      slopeScore = 8;
    } else {
      const fallScore = clamp(-totalDelta / 0.85, 0, 1);
      const tooSteepPenalty =
        -totalDelta > 2.5 ? Math.exp(-Math.pow((-totalDelta - 2.5) / 1.1, 2)) : 1;
      const reboundPenalty =
        rebound > 0.65 ? Math.exp(-Math.pow((rebound - 0.65) / 0.8, 2)) : 1;
      slopeScore = 100 * fallScore * tooSteepPenalty * reboundPenalty;
    }
  } else if (tone === 4) {
    if (totalDelta >= -0.25) {
      // Rising or flat — wrong direction cap
      slopeScore = clamp(8 * Math.exp((-totalDelta - 0.25) * 1.4), 0, 9);
    } else {
      const fallMag = clamp(-totalDelta / 2.0, 0, 1);
      const reboundPenalty =
        rebound > 0.55 ? Math.exp(-Math.pow((rebound - 0.55) / 0.7, 1.6)) : 1;
      slopeScore = 100 * Math.pow(fallMag, 0.88) * reboundPenalty;
    }
  } else {
    // Tone 5 (Neutral): short duration + modest excursion
    const durScore =
      voicedDurationMs <= 250
        ? 1
        : Math.exp(-Math.pow((voicedDurationMs - 250) / 150, 1.5));
    const excScore = Math.exp(-Math.pow(Math.max(0, excursion - 0.45) / 1.2, 1.5));
    slopeScore = 100 * (0.5 * durScore + 0.5 * excScore);
  }

  // 3. Register height score (S_register)
  const meanDiff = Math.abs(uMean - rMean);
  let registerScore = 100 * Math.exp(-Math.pow(meanDiff / 1.15, 1.7));
  // Guard: calibrated high-starting fall (T4) should not impersonate low half-third (21)
  if (tone === 3 && halfThird && calibrated && userVals[0] > 3.85) {
    registerScore *= 0.4;
  }

  const totalScore = calibrated
    ? 0.4 * shapeScore + 0.35 * slopeScore + 0.25 * registerScore
    : 0.48 * shapeScore + 0.42 * slopeScore + 0.1 * registerScore;

  return {
    shapeScore: Math.round(clamp(shapeScore, 0, 100)),
    slopeScore: Math.round(clamp(slopeScore, 0, 100)),
    registerScore: Math.round(clamp(registerScore, 0, 100)),
    totalScore: Math.round(clamp(totalScore, 0, 100)),
  };
}

const TONE_DESC_VI: Record<1 | 2 | 3 | 4, string> = {
  1: 'Thanh 1 (cao phẳng)',
  2: 'Thanh 2 (đi lên)',
  3: 'Thanh 3 (trầm uốn)',
  4: 'Thanh 4 (rơi mạnh)',
};

function buildDiagnosticsVi(
  expectedTone: MandarinTone,
  halfThird: boolean,
  score: number,
  closestTone: 1 | 2 | 3 | 4,
  userVals: readonly number[]
): { confusionDiagnosticVi: string | null; coachingTipVi: string } {
  const totalDelta = linearRegressionDelta(userVals);

  if (score >= 85) {
    return {
      confusionDiagnosticVi: null,
      coachingTipVi:
        expectedTone === 3 && halfThird
          ? 'Chuẩn nửa thanh 3 (21)! Giọng hạ trầm gọn và nối rất tự nhiên.'
          : 'Đường cao độ rất chuẩn! Giữ vững độ chắc hơi và cao độ này.',
    };
  }

  let confusionDiagnosticVi: string | null = null;
  if (expectedTone !== 5 && closestTone !== expectedTone && score < 76) {
    confusionDiagnosticVi = `Bạn đọc giống ${TONE_DESC_VI[closestTone]} hơn ${TONE_DESC_VI[expectedTone]}.`;
  }

  let coachingTipVi = 'Thử nghe lại mẫu rồi giữ nhịp giọng rõ ràng hơn.';
  if (expectedTone === 1) {
    if (totalDelta < -0.6) {
      coachingTipVi = 'Giọng bị tụt xuống cuối âm. Hãy giữ cao và ngang phẳng đều từ đầu đến cuối.';
    } else if (totalDelta > 0.6) {
      coachingTipVi = 'Giọng hơi đi lên ở cuối. Thả lỏng và giữ đều một nốt cao duy nhất.';
    } else {
      coachingTipVi = 'Hãy nâng cao độ lên vùng trên của giọng bạn và giữ thật phẳng.';
    }
  } else if (expectedTone === 2) {
    if (totalDelta <= 0.15) {
      coachingTipVi = 'Cao độ chưa đi lên! Bắt đầu ở tầm giữa rồi kéo giọng vút lên như đang hỏi "hả?".';
    } else {
      coachingTipVi = 'Đi lên rõ và dứt khoát hơn nữa ở nửa sau âm tiết.';
    }
  } else if (expectedTone === 3) {
    if (halfThird) {
      coachingTipVi = 'Với nửa thanh 3 (21), chỉ cần hạ giọng thật trầm xuống đáy, không cần móc lên cao.';
    } else if (closestTone === 2) {
      coachingTipVi = 'Bạn kéo lên hơi sớm nên giống Thanh 2. Hãy hạ giọng xuống thật trầm trước rồi mới nhấc nhẹ.';
    } else {
      coachingTipVi = 'Hạ giọng sâu xuống vùng trầm nhất (mức 1) rồi mới móc nhẹ lên ở cuối.';
    }
  } else if (expectedTone === 4) {
    if (totalDelta >= -0.3) {
      coachingTipVi = 'Chưa thấy cú rơi xuống! Bắt đầu thật cao (mức 5) rồi chém giọng rơi dứt khoát xuống đáy.';
    } else {
      coachingTipVi = 'Rơi mạnh, nhanh và sâu hơn nữa từ cao xuống thấp.';
    }
  } else {
    coachingTipVi = 'Thanh nhẹ cần đọc thật ngắn, nhẹ và buông lỏng, không nhấn mạnh cao độ.';
  }

  return { confusionDiagnosticVi, coachingTipVi };
}

/**
 * Quantitative 0–100% single-syllable Mandarin tone scorer.
 */
export function scoreSingleTone(
  rawFrames: readonly PitchFrame[],
  expectedTone: MandarinTone,
  options?: {
    baseline?: SpeakerBaseline;
    halfThird?: boolean;
    preProcessed?: boolean;
  }
): ToneEvaluationResult {
  const halfThird = Boolean(options?.halfThird);
  const processed = options?.preProcessed ? [...rawFrames] : postProcessPitchFrames(rawFrames);
  const voiced = processed.filter((f) => f.voiced && f.f0Hz !== null);

  const targetCurve = getToneTemplate(expectedTone, halfThird, 20);
  const minRequiredDuration = expectedTone === 5 ? 70 : 110;

  if (voiced.length < 4) {
    return {
      expectedTone,
      effectiveTone: expectedTone,
      halfThirdApplied: halfThird,
      score: 0,
      grade: 'D',
      breakdown: { shapeScore: 0, slopeScore: 0, registerScore: 0, totalScore: 0 },
      detectedClosestTone: 1,
      allToneScores: { 1: 0, 2: 0, 3: 0, 4: 0 },
      confusionDiagnosticVi: null,
      coachingTipVi: 'Chưa thu được đủ âm thanh có thanh — hãy nói to, rõ gần micro hơn.',
      userChaoPoints: [],
      targetChaoCurve: targetCurve,
      voicedDurationMs: 0,
      medianF0Hz: null,
      enoughSpeech: false,
    };
  }

  const tStart = voiced[0].timeMs;
  const tEnd = voiced[voiced.length - 1].timeMs;
  const voicedDurationMs = Math.max(0, tEnd - tStart);
  const f0Values = voiced.map((f) => f.f0Hz as number);
  const medianF0Hz = Math.round(medianOf(f0Values) * 10) / 10;

  if (voicedDurationMs < minRequiredDuration) {
    return {
      expectedTone,
      effectiveTone: expectedTone,
      halfThirdApplied: halfThird,
      score: 0,
      grade: 'D',
      breakdown: { shapeScore: 0, slopeScore: 0, registerScore: 0, totalScore: 0 },
      detectedClosestTone: 1,
      allToneScores: { 1: 0, 2: 0, 3: 0, 4: 0 },
      confusionDiagnosticVi: null,
      coachingTipVi: 'Âm tiết hơi quá ngắn — hãy giữ rõ âm khoảng 0.3–0.6 giây.',
      userChaoPoints: [],
      targetChaoCurve: targetCurve,
      voicedDurationMs: Math.round(voicedDurationMs),
      medianF0Hz,
      enoughSpeech: false,
    };
  }

  const activeBaseline: SpeakerBaseline = options?.baseline
    ? options.baseline
    : {
        fBaseHz: medianF0Hz,
        deltaSt: 2.0,
        calibrated: false,
        sampleCount: voiced.length,
        updatedAt: 0,
      };

  const spanMs = Math.max(1, tEnd - tStart);
  const rawChao: ChaoPoint[] = voiced.map((f) => ({
    t: (f.timeMs - tStart) / spanMs,
    chao: f0ToChao(f.f0Hz as number, activeBaseline),
    f0Hz: f.f0Hz as number,
    timeMs: f.timeMs,
    rms: f.rms,
  }));

  const resampled = resampleChaoContour(rawChao, 20);
  const userVals = resampled.map((p) => p.chao);

  // Score against all 4 lexical tones for confusion detection
  const t1 = evaluateAgainstTemplate(userVals, 1, false, activeBaseline.calibrated, voicedDurationMs);
  const t2 = evaluateAgainstTemplate(userVals, 2, false, activeBaseline.calibrated, voicedDurationMs);
  const t3Full = evaluateAgainstTemplate(userVals, 3, false, activeBaseline.calibrated, voicedDurationMs);
  const t3Half = evaluateAgainstTemplate(userVals, 3, true, activeBaseline.calibrated, voicedDurationMs);
  const t4 = evaluateAgainstTemplate(userVals, 4, false, activeBaseline.calibrated, voicedDurationMs);

  const t3IsoScore = Math.max(t3Full.totalScore, Math.round(0.94 * t3Half.totalScore));
  const allToneScores: Record<1 | 2 | 3 | 4, number> = {
    1: t1.totalScore,
    2: t2.totalScore,
    3: halfThird ? t3Half.totalScore : t3IsoScore,
    4: t4.totalScore,
  };

  let detectedClosestTone: 1 | 2 | 3 | 4 = 1;
  let bestAny = -1;
  for (const cand of [1, 2, 3, 4] as const) {
    if (allToneScores[cand] > bestAny) {
      bestAny = allToneScores[cand];
      detectedClosestTone = cand;
    }
  }

  let chosenBreakdown: ToneScoreBreakdown;
  let effectiveHalfThird = halfThird;

  if (expectedTone === 1) {
    chosenBreakdown = t1;
  } else if (expectedTone === 2) {
    chosenBreakdown = t2;
  } else if (expectedTone === 3) {
    if (halfThird) {
      chosenBreakdown = t3Half;
    } else if (Math.round(0.94 * t3Half.totalScore) > t3Full.totalScore) {
      effectiveHalfThird = true;
      chosenBreakdown = {
        ...t3Half,
        totalScore: Math.round(0.94 * t3Half.totalScore),
      };
    } else {
      chosenBreakdown = t3Full;
    }
  } else if (expectedTone === 4) {
    chosenBreakdown = t4;
  } else {
    chosenBreakdown = evaluateAgainstTemplate(
      userVals,
      5,
      false,
      activeBaseline.calibrated,
      voicedDurationMs
    );
  }

  const finalScore = chosenBreakdown.totalScore;
  const { confusionDiagnosticVi, coachingTipVi } = buildDiagnosticsVi(
    expectedTone,
    effectiveHalfThird,
    finalScore,
    detectedClosestTone,
    userVals
  );

  return {
    expectedTone,
    effectiveTone: expectedTone,
    halfThirdApplied: effectiveHalfThird,
    score: finalScore,
    grade: gradeFromScore(finalScore),
    breakdown: chosenBreakdown,
    detectedClosestTone,
    allToneScores,
    confusionDiagnosticVi,
    coachingTipVi,
    userChaoPoints: resampled,
    targetChaoCurve: getToneTemplate(expectedTone, effectiveHalfThird, 20),
    voicedDurationMs: Math.round(voicedDurationMs),
    medianF0Hz,
    enoughSpeech: true,
  };
}

/**
 * Splits a 2-syllable pitch recording at the best inter-syllable boundary inside `[25%..75%]`
 * of the active voiced span (prefers a clear unvoiced gap, else the lowest smoothed RMS valley).
 */
export function splitTwoSyllableFrames(
  frames: readonly PitchFrame[]
): { first: PitchFrame[]; second: PitchFrame[]; splitIndex: number } {
  let firstVoiced = -1;
  let lastVoiced = -1;
  for (let i = 0; i < frames.length; i++) {
    if (frames[i].voiced && frames[i].f0Hz !== null) {
      if (firstVoiced === -1) firstVoiced = i;
      lastVoiced = i;
    }
  }

  if (firstVoiced === -1 || lastVoiced - firstVoiced < 8) {
    const mid = Math.floor(frames.length / 2);
    return {
      first: frames.slice(0, mid),
      second: frames.slice(mid),
      splitIndex: mid,
    };
  }

  const span = frames.slice(firstVoiced, lastVoiced + 1);
  const lo = Math.max(2, Math.floor(span.length * 0.25));
  const hi = Math.min(span.length - 3, Math.ceil(span.length * 0.75));

  // Strategy 1: Longest contiguous unvoiced gap inside [25%..75%]
  let bestGapLen = 0;
  let bestGapCenter = -1;
  let curGapStart = -1;

  for (let i = lo; i <= hi; i++) {
    if (!span[i].voiced || span[i].f0Hz === null) {
      if (curGapStart === -1) curGapStart = i;
    } else if (curGapStart !== -1) {
      const len = i - curGapStart;
      if (len > bestGapLen) {
        bestGapLen = len;
        bestGapCenter = Math.floor((curGapStart + i) / 2);
      }
      curGapStart = -1;
    }
  }
  if (curGapStart !== -1) {
    const len = hi + 1 - curGapStart;
    if (len > bestGapLen) {
      bestGapLen = len;
      bestGapCenter = Math.floor((curGapStart + hi) / 2);
    }
  }

  if (bestGapLen >= 2 && bestGapCenter !== -1) {
    const splitIdx = firstVoiced + bestGapCenter;
    return {
      first: frames.slice(firstVoiced, splitIdx),
      second: frames.slice(splitIdx, lastVoiced + 1),
      splitIndex: splitIdx,
    };
  }

  // Strategy 2: Smoothed 3-frame RMS energy valley inside [25%..75%]
  let minEnergy = Number.POSITIVE_INFINITY;
  let bestLocalIdx = Math.floor(span.length / 2);
  for (let i = lo; i <= hi; i++) {
    const e = (span[i - 1].rms + span[i].rms + span[i + 1].rms) / 3;
    if (e < minEnergy) {
      minEnergy = e;
      bestLocalIdx = i;
    }
  }

  const splitIdx = firstVoiced + bestLocalIdx;
  return {
    first: frames.slice(firstVoiced, splitIdx),
    second: frames.slice(splitIdx, lastVoiced + 1),
    splitIndex: splitIdx,
  };
}

/**
 * Scores a 2-syllable Mandarin tone pair with automatic spoken Tone Sandhi (`3+3→2+3`, `不`, `一`, half-3rd `21`).
 */
export function scoreTwoSyllablePair(
  rawFrames: readonly PitchFrame[],
  syllables: readonly [SandhiSyllableInput, SandhiSyllableInput],
  baseline?: SpeakerBaseline
): SyllablePairToneResult {
  const sandhi = applyToneSandhi(syllables);
  const s1 = sandhi[0];
  const s2 = sandhi[1];

  const sandhiApplied = s1.surfaceTone !== s1.baseTone || s1.halfThird;
  let sandhiLabelVi: string | undefined;
  if (s1.ruleApplied === 't3-t3') {
    sandhiLabelVi = `Biến điệu 3+3 → 2+3 (${s1.markedSurface} ${s2.markedSurface})`;
  } else if (s1.ruleApplied === 'bu') {
    sandhiLabelVi = `Biến điệu 不 → bú (${s1.markedSurface} ${s2.markedSurface})`;
  } else if (s1.ruleApplied === 'yi') {
    sandhiLabelVi = `Biến điệu 一 → ${s1.markedSurface} (${s1.markedSurface} ${s2.markedSurface})`;
  } else if (s1.halfThird) {
    sandhiLabelVi = `Nửa thanh 3 (21) trước Thanh ${s2.surfaceTone}`;
  }

  // Compute shared speaker baseline across the whole 2-syllable utterance if uncalibrated
  // so relative height between syllable 1 and syllable 2 is preserved accurately!
  let sharedBaseline = baseline;
  if (!sharedBaseline) {
    const allVoicedHz = rawFrames
      .filter((f) => f.voiced && f.f0Hz !== null)
      .map((f) => f.f0Hz as number);
    if (allVoicedHz.length >= 4) {
      sharedBaseline = {
        fBaseHz: medianOf(allVoicedHz),
        deltaSt: 2.0,
        calibrated: false,
        sampleCount: allVoicedHz.length,
        updatedAt: 0,
      };
    }
  }

  const { first, second, splitIndex } = splitTwoSyllableFrames(rawFrames);
  const res1 = scoreSingleTone(first, s1.surfaceTone, {
    baseline: sharedBaseline,
    halfThird: s1.halfThird,
  });
  const res2 = scoreSingleTone(second, s2.surfaceTone, {
    baseline: sharedBaseline,
    halfThird: false,
  });

  // Preserve original lexical expectedTone while recording effective surface tone
  const finalRes1: ToneEvaluationResult = {
    ...res1,
    expectedTone: s1.baseTone,
    effectiveTone: s1.surfaceTone,
  };
  const finalRes2: ToneEvaluationResult = {
    ...res2,
    expectedTone: s2.baseTone,
    effectiveTone: s2.surfaceTone,
  };

  const overallScore = Math.round((finalRes1.score + finalRes2.score) / 2);

  // Build unified normalized 0..1 contour spanning both halves for Canvas rendering
  const fullUserChaoPoints: ChaoPoint[] = [
    ...finalRes1.userChaoPoints.map((p) => ({ ...p, t: p.t * 0.48 })),
    ...finalRes2.userChaoPoints.map((p) => ({ ...p, t: 0.52 + p.t * 0.48 })),
  ];

  return {
    syllables: [finalRes1, finalRes2],
    sandhiApplied,
    sandhiLabelVi,
    overallScore,
    grade: gradeFromScore(overallScore),
    splitIndex,
    fullUserChaoPoints,
  };
}
