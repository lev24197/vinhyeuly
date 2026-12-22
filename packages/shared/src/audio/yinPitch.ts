import type { PitchFrame, YinConfig } from './types.js';

export const DEFAULT_YIN_CONFIG: YinConfig = {
  sampleRate: 44100,
  minHz: 75,
  maxHz: 500,
  rmsThreshold: 0.012,
  yinThreshold: 0.15,
  frameSize: 2048,
  hopSize: 512,
};

/**
 * Computes root-mean-square energy of an audio PCM frame.
 */
export function computeRms(buffer: Float32Array): number {
  if (buffer.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < buffer.length; i++) {
    const s = buffer[i];
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / buffer.length);
}

/**
 * Pure DOM-free YIN fundamental frequency (`F0`) detector for a single PCM frame.
 * - Voicing RMS gate (`>= 0.012` default)
 * - Lag range restricted to `75–500 Hz`
 * - Cumulative Mean Normalized Difference Function (CMNDF) with threshold `0.15`
 * - Parabolic sub-sample interpolation for ±1 Hz precision
 */
export function detectYinPitchFrame(
  frame: Float32Array,
  sampleRate: number,
  opts?: Partial<Omit<YinConfig, 'sampleRate'>>
): { f0Hz: number | null; rms: number; cmndfMin: number; voiced: boolean } {
  const minHz = opts?.minHz ?? DEFAULT_YIN_CONFIG.minHz;
  const maxHz = opts?.maxHz ?? DEFAULT_YIN_CONFIG.maxHz;
  const rmsThreshold = opts?.rmsThreshold ?? DEFAULT_YIN_CONFIG.rmsThreshold;
  const yinThreshold = opts?.yinThreshold ?? DEFAULT_YIN_CONFIG.yinThreshold;

  const rms = computeRms(frame);
  if (rms < rmsThreshold || frame.length < 64 || sampleRate <= 0) {
    return { f0Hz: null, rms, cmndfMin: 1, voiced: false };
  }

  const tauMin = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxPossibleTau = Math.floor(frame.length / 2) - 1;
  const tauMax = Math.min(maxPossibleTau, Math.ceil(sampleRate / minHz));

  if (tauMax <= tauMin + 2) {
    return { f0Hz: null, rms, cmndfMin: 1, voiced: false };
  }

  // Fixed integration window length W ensures zero lag-length bias across tauMin..tauMax
  const windowLen = Math.min(Math.floor(frame.length / 2), frame.length - tauMax);
  if (windowLen < 32) {
    return { f0Hz: null, rms, cmndfMin: 1, voiced: false };
  }

  const diff = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let j = 0; j < windowLen; j++) {
      const delta = frame[j] - frame[j + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  const cmndf = new Float32Array(tauMax + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 1e-12 ? (diff[tau] * tau) / runningSum : 1;
  }

  // Step 4: Absolute threshold — choose first local minimum below yinThreshold
  let bestTau = -1;
  let globalMinVal = 1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cmndf[tau] < globalMinVal) {
      globalMinVal = cmndf[tau];
    }
    if (cmndf[tau] < yinThreshold) {
      let localTau = tau;
      while (localTau + 1 <= tauMax && cmndf[localTau + 1] < cmndf[localTau]) {
        localTau++;
      }
      bestTau = localTau;
      break;
    }
  }

  if (bestTau === -1) {
    return { f0Hz: null, rms, cmndfMin: globalMinVal, voiced: false };
  }

  // Step 5: Parabolic sub-sample interpolation around bestTau
  let refinedTau = bestTau;
  if (bestTau > tauMin && bestTau < tauMax) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * (s0 - 2 * s1 + s2);
    if (Math.abs(denom) > 1e-12) {
      const shift = Math.max(-0.5, Math.min(0.5, (s0 - s2) / denom));
      refinedTau = bestTau + shift;
    }
  }

  const f0Hz = sampleRate / refinedTau;
  if (!Number.isFinite(f0Hz) || f0Hz < minHz || f0Hz > maxHz) {
    return { f0Hz: null, rms, cmndfMin: cmndf[bestTau], voiced: false };
  }

  return {
    f0Hz,
    rms,
    cmndfMin: cmndf[bestTau],
    voiced: true,
  };
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * 5-frame median filter over voiced pitch estimates to strip micro-jitter.
 */
export function medianFilterPitch(frames: readonly PitchFrame[], windowSize = 5): PitchFrame[] {
  const half = Math.floor(Math.max(1, windowSize) / 2);
  return frames.map((frame, i) => {
    if (!frame.voiced || frame.f0Hz === null) {
      return { ...frame };
    }
    const neighbors: number[] = [];
    const start = Math.max(0, i - half);
    const end = Math.min(frames.length - 1, i + half);
    for (let k = start; k <= end; k++) {
      const cand = frames[k];
      if (cand.voiced && cand.f0Hz !== null) {
        neighbors.push(cand.f0Hz);
      }
    }
    if (neighbors.length === 0) return { ...frame };
    return {
      ...frame,
      f0Hz: medianOf(neighbors),
    };
  });
}

function semitoneDistance(aHz: number, bHz: number): number {
  return Math.abs(12 * Math.log2(aHz / bHz));
}

/**
 * Octave-jump continuity guard (`> 9 st` rejection).
 * Rejects isolated octave-doubling / halving glitches relative to local voiced continuity
 * and overall voiced pitch register while preserving legitimate rapid Tone 4 falls.
 */
export function applyOctaveJumpGuard(
  frames: readonly PitchFrame[],
  maxJumpSemitones = 9
): PitchFrame[] {
  const out = frames.map((f) => ({ ...f }));
  const voicedIndices: number[] = [];
  const voicedHz: number[] = [];

  for (let i = 0; i < out.length; i++) {
    if (out[i].voiced && out[i].f0Hz !== null) {
      voicedIndices.push(i);
      voicedHz.push(out[i].f0Hz as number);
    }
  }

  if (voicedIndices.length < 3) return out;
  const globalMedian = medianOf(voicedHz);

  // First pass: check leading outlier against the next two voiced frames
  const firstIdx = voicedIndices[0];
  const secondIdx = voicedIndices[1];
  const thirdIdx = voicedIndices[2];
  const f0 = out[firstIdx].f0Hz as number;
  const f1 = out[secondIdx].f0Hz as number;
  const f2 = out[thirdIdx].f0Hz as number;
  if (
    semitoneDistance(f0, f1) > maxJumpSemitones &&
    semitoneDistance(f1, f2) <= maxJumpSemitones
  ) {
    out[firstIdx].voiced = false;
    out[firstIdx].f0Hz = null;
  }

  // Second pass: sequential continuity guard + lookahead recovery
  let lastAcceptedHz: number | null = null;
  for (let pos = 0; pos < voicedIndices.length; pos++) {
    const idx = voicedIndices[pos];
    const cur = out[idx];
    if (!cur.voiced || cur.f0Hz === null) continue;

    if (lastAcceptedHz === null) {
      // Ensure anchor itself isn't an octave error far from global median
      if (semitoneDistance(cur.f0Hz, globalMedian) > 10.5) {
        cur.voiced = false;
        cur.f0Hz = null;
        continue;
      }
      lastAcceptedHz = cur.f0Hz;
      continue;
    }

    const jump = semitoneDistance(cur.f0Hz, lastAcceptedHz);
    if (jump > maxJumpSemitones) {
      // Check if upcoming frames return near lastAcceptedHz or globalMedian
      let returnsToTrack = false;
      for (let look = 1; look <= 2 && pos + look < voicedIndices.length; look++) {
        const nextF0 = out[voicedIndices[pos + look]].f0Hz;
        if (nextF0 !== null && semitoneDistance(nextF0, lastAcceptedHz) <= maxJumpSemitones) {
          returnsToTrack = true;
          break;
        }
      }
      const farFromMedian = semitoneDistance(cur.f0Hz, globalMedian) > maxJumpSemitones;
      if (returnsToTrack || farFromMedian) {
        cur.voiced = false;
        cur.f0Hz = null;
        continue;
      }
    }

    lastAcceptedHz = cur.f0Hz;
  }

  return out;
}

/**
 * Trims leading and trailing consonant/glottal transition edges (`8%` default)
 * from the contiguous voiced span to isolate the clean vowel nucleus.
 */
export function trimVowelNucleus(
  frames: readonly PitchFrame[],
  trimRatio = 0.08
): PitchFrame[] {
  let firstVoiced = -1;
  let lastVoiced = -1;
  let voicedCount = 0;

  for (let i = 0; i < frames.length; i++) {
    if (frames[i].voiced && frames[i].f0Hz !== null) {
      if (firstVoiced === -1) firstVoiced = i;
      lastVoiced = i;
      voicedCount++;
    }
  }

  if (firstVoiced === -1 || lastVoiced === -1) return [];
  const span = frames.slice(firstVoiced, lastVoiced + 1);
  if (voicedCount < 6 || trimRatio <= 0) {
    return span.map((f) => ({ ...f }));
  }

  const trimCount = Math.floor(span.length * trimRatio);
  if (trimCount * 2 >= span.length - 3) {
    return span.map((f) => ({ ...f }));
  }

  return span.slice(trimCount, span.length - trimCount).map((f) => ({ ...f }));
}

/**
 * Full post-processing pipeline: octave-jump guard → 5-frame median filter → 8% vowel-nucleus trim.
 * Running octave-jump guard before (and smoothing with) median filter ensures multi-frame spikes
 * are cleanly excised without distorting contour edges.
 */
export function postProcessPitchFrames(
  rawFrames: readonly PitchFrame[],
  opts?: { medianWindow?: number; maxJumpSemitones?: number; trimRatio?: number }
): PitchFrame[] {
  const guarded = applyOctaveJumpGuard(rawFrames, opts?.maxJumpSemitones ?? 9);
  const smoothed = medianFilterPitch(guarded, opts?.medianWindow ?? 5);
  return trimVowelNucleus(smoothed, opts?.trimRatio ?? 0.08);
}

/**
 * Runs offline frame-by-frame YIN pitch tracking over a raw PCM Float32Array buffer.
 */
export function analyzePitchContour(
  samples: Float32Array,
  sampleRate: number,
  opts?: Partial<Omit<YinConfig, 'sampleRate'>>
): PitchFrame[] {
  const frameSize = opts?.frameSize ?? DEFAULT_YIN_CONFIG.frameSize;
  const hopSize = opts?.hopSize ?? DEFAULT_YIN_CONFIG.hopSize;
  const frames: PitchFrame[] = [];

  if (samples.length < frameSize || sampleRate <= 0) {
    return frames;
  }

  const windowBuf = new Float32Array(frameSize);
  for (let offset = 0; offset + frameSize <= samples.length; offset += hopSize) {
    windowBuf.set(samples.subarray(offset, offset + frameSize));
    const res = detectYinPitchFrame(windowBuf, sampleRate, opts);
    const centerTimeMs = ((offset + frameSize / 2) / sampleRate) * 1000;
    frames.push({
      timeMs: centerTimeMs,
      f0Hz: res.f0Hz,
      rms: res.rms,
      cmndfMin: res.cmndfMin,
      voiced: res.voiced,
    });
  }

  return frames;
}
