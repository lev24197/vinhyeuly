import { describe, expect, it } from 'vitest';
import {
  analyzePitchContour,
  applyOctaveJumpGuard,
  AUDIO_MODULE_VERSION,
  blendSpeechAndPitchScore,
  detectYinPitchFrame,
  estimateBaselineFromFrames,
  f0ToChao,
  getToneTemplate,
  matchPinyinAlternatives,
  medianFilterPitch,
  parsePinyinSequence,
  parsePinyinSyllable,
  scoreSingleTone,
  scoreTwoSyllablePair,
  type PitchFrame,
  type SpeakerBaseline,
} from '../index.js';

const SAMPLE_RATE = 44100;

function generateSinePcm(freqHz: number, durationSec: number, amplitude = 0.35): Float32Array {
  const len = Math.floor(SAMPLE_RATE * durationSec);
  const buf = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    // Gentle 15ms fade-in/out envelope
    const env = Math.min(1, t / 0.015, Math.max(0, (durationSec - t) / 0.015));
    buf[i] = amplitude * env * Math.sin(2 * Math.PI * freqHz * t);
  }
  return buf;
}

function chaoToHz(chao: number, baseline: SpeakerBaseline): number {
  const st = (chao - 3.0) * baseline.deltaSt;
  return baseline.fBaseHz * Math.pow(2, st / 12);
}

function generateChirpFromTemplate(
  tone: 1 | 2 | 3 | 4 | 5,
  baseline: SpeakerBaseline,
  durationSec = 0.42,
  halfThird = false,
  amplitude = 0.35
): Float32Array {
  const template = getToneTemplate(tone, halfThird, 40);
  const len = Math.floor(SAMPLE_RATE * durationSec);
  const buf = new Float32Array(len);
  let phase = 0;

  for (let i = 0; i < len; i++) {
    const normT = i / Math.max(1, len - 1);
    const fIdx = normT * (template.length - 1);
    const lo = Math.floor(fIdx);
    const hi = Math.min(template.length - 1, lo + 1);
    const alpha = fIdx - lo;
    const chao = template[lo].chao + (template[hi].chao - template[lo].chao) * alpha;
    const freqHz = chaoToHz(chao, baseline);

    phase += (2 * Math.PI * freqHz) / SAMPLE_RATE;
    const tSec = i / SAMPLE_RATE;
    const env = Math.min(1, tSec / 0.018, Math.max(0, (durationSec - tSec) / 0.018));
    // Add mild 2nd harmonic like a real voice vowel
    buf[i] = amplitude * env * (0.78 * Math.sin(phase) + 0.22 * Math.sin(2 * phase));
  }
  return buf;
}

function concatWithGap(a: Float32Array, b: Float32Array, gapSec = 0.055): Float32Array {
  const gapLen = Math.floor(SAMPLE_RATE * gapSec);
  const out = new Float32Array(a.length + gapLen + b.length);
  out.set(a, 0);
  out.set(b, a.length + gapLen);
  return out;
}

describe('@mandarin-studio/shared/audio (YIN DSP + Tone Scorer + Pinyin Matcher)', () => {
  const maleBaseline: SpeakerBaseline = {
    fBaseHz: 110,
    deltaSt: 2.0,
    calibrated: true,
    sampleCount: 40,
    updatedAt: 1,
  };

  const femaleBaseline: SpeakerBaseline = {
    fBaseHz: 240,
    deltaSt: 2.0,
    calibrated: true,
    sampleCount: 40,
    updatedAt: 1,
  };

  it('exports AUDIO_MODULE_VERSION and detects synthetic sine frequencies within ±2 Hz', () => {
    expect(AUDIO_MODULE_VERSION).toBe(1);

    for (const targetHz of [85, 110, 165, 240, 340, 460]) {
      const pcm = generateSinePcm(targetHz, 0.12);
      const slice = pcm.subarray(1024, 1024 + 2048);
      const res = detectYinPitchFrame(slice, SAMPLE_RATE);
      expect(res.voiced, `Expected voiced at ${targetHz}Hz`).toBe(true);
      expect(res.f0Hz).not.toBeNull();
      expect(Math.abs((res.f0Hz as number) - targetHz)).toBeLessThanOrEqual(2.0);
    }

    // Silence must stay strictly unvoiced
    const silence = new Float32Array(2048);
    const silentRes = detectYinPitchFrame(silence, SAMPLE_RATE);
    expect(silentRes.voiced).toBe(false);
    expect(silentRes.f0Hz).toBeNull();
  });

  it('strips isolated >9 st octave-jump spikes and micro-jitter cleanly', () => {
    const raw: PitchFrame[] = Array.from({ length: 12 }, (_, idx) => ({
      timeMs: idx * 20,
      f0Hz: idx === 5 ? 440 : 220 + (idx % 2 === 0 ? 1 : -1),
      rms: 0.15,
      cmndfMin: 0.04,
      voiced: true,
    }));

    const guarded = applyOctaveJumpGuard(raw, 9);
    expect(guarded[5].voiced).toBe(false);
    expect(guarded[5].f0Hz).toBeNull();

    const smoothed = medianFilterPitch(guarded, 5);
    expect(Math.abs((smoothed[4].f0Hz as number) - 220)).toBeLessThanOrEqual(1.5);
  });

  it('scores flat Tone 1 >= 90% at BOTH male (110Hz) and female (240Hz) baselines AND uncalibrated (no min-max trap)', () => {
    // Calibrated Male Tone 1
    const maleT1Pcm = generateChirpFromTemplate(1, maleBaseline, 0.45);
    const maleFrames = analyzePitchContour(maleT1Pcm, SAMPLE_RATE);
    const maleRes = scoreSingleTone(maleFrames, 1, { baseline: maleBaseline });
    expect(maleRes.enoughSpeech).toBe(true);
    expect(maleRes.score).toBeGreaterThanOrEqual(90);
    expect(maleRes.detectedClosestTone).toBe(1);

    // Calibrated Female Tone 1
    const femaleT1Pcm = generateChirpFromTemplate(1, femaleBaseline, 0.45);
    const femaleFrames = analyzePitchContour(femaleT1Pcm, SAMPLE_RATE);
    const femaleRes = scoreSingleTone(femaleFrames, 1, { baseline: femaleBaseline });
    expect(femaleRes.enoughSpeech).toBe(true);
    expect(femaleRes.score).toBeGreaterThanOrEqual(90);
    expect(femaleRes.detectedClosestTone).toBe(1);

    // Uncalibrated pure flat sine wave at 110Hz & 240Hz (proves flat Tone 1 min-max trap is solved!)
    const uncalMaleRes = scoreSingleTone(
      analyzePitchContour(generateSinePcm(110, 0.45), SAMPLE_RATE),
      1
    );
    expect(uncalMaleRes.score).toBeGreaterThanOrEqual(90);

    const uncalFemaleRes = scoreSingleTone(
      analyzePitchContour(generateSinePcm(240, 0.45), SAMPLE_RATE),
      1
    );
    expect(uncalFemaleRes.score).toBeGreaterThanOrEqual(90);
  });

  it('cleanly discriminates Tone 2 (rising) vs Tone 4 (falling) and produces Vietnamese confusion diagnostics', () => {
    for (const baseline of [maleBaseline, femaleBaseline]) {
      const t2Frames = analyzePitchContour(generateChirpFromTemplate(2, baseline, 0.42), SAMPLE_RATE);
      const t4Frames = analyzePitchContour(generateChirpFromTemplate(4, baseline, 0.38), SAMPLE_RATE);

      const t2AsT2 = scoreSingleTone(t2Frames, 2, { baseline });
      const t2AsT4 = scoreSingleTone(t2Frames, 4, { baseline });
      expect(t2AsT2.score).toBeGreaterThanOrEqual(85);
      expect(t2AsT4.score).toBeLessThan(45);
      expect(t2AsT4.detectedClosestTone).toBe(2);
      expect(t2AsT4.confusionDiagnosticVi).toContain('Thanh 2');
      expect(t2AsT4.confusionDiagnosticVi).toContain('Thanh 4');

      const t4AsT4 = scoreSingleTone(t4Frames, 4, { baseline });
      const t4AsT2 = scoreSingleTone(t4Frames, 2, { baseline });
      expect(t4AsT4.score).toBeGreaterThanOrEqual(85);
      expect(t4AsT2.score).toBeLessThan(45);
      expect(t4AsT2.detectedClosestTone).toBe(4);
      expect(t4AsT2.confusionDiagnosticVi).toContain('Thanh 4');
      expect(t4AsT2.confusionDiagnosticVi).toContain('Thanh 2');
    }
  });

  it('scores Tone 3 (full 214 & half-third 21) and Tone 5 accurately + calibrates baseline', () => {
    const t3FullFrames = analyzePitchContour(
      generateChirpFromTemplate(3, femaleBaseline, 0.52, false),
      SAMPLE_RATE
    );
    const t3FullRes = scoreSingleTone(t3FullFrames, 3, { baseline: femaleBaseline });
    expect(t3FullRes.score).toBeGreaterThanOrEqual(82);

    const t3HalfFrames = analyzePitchContour(
      generateChirpFromTemplate(3, femaleBaseline, 0.36, true),
      SAMPLE_RATE
    );
    const t3HalfRes = scoreSingleTone(t3HalfFrames, 3, {
      baseline: femaleBaseline,
      halfThird: true,
    });
    expect(t3HalfRes.score).toBeGreaterThanOrEqual(82);

    const t5Frames = analyzePitchContour(
      generateChirpFromTemplate(5, femaleBaseline, 0.18),
      SAMPLE_RATE
    );
    const t5Res = scoreSingleTone(t5Frames, 5, { baseline: femaleBaseline });
    expect(t5Res.score).toBeGreaterThanOrEqual(80);

    // Baseline calibration from a multi-tone sweep
    const sweepPcm = concatWithGap(
      generateChirpFromTemplate(4, maleBaseline, 0.35),
      generateChirpFromTemplate(2, maleBaseline, 0.35)
    );
    const est = estimateBaselineFromFrames(
      analyzePitchContour(sweepPcm, SAMPLE_RATE),
      undefined,
      true
    );
    expect(est.calibrated).toBe(true);
    expect(est.fBaseHz).toBeGreaterThan(90);
    expect(est.fBaseHz).toBeLessThan(145);
    expect(f0ToChao(est.fBaseHz, est)).toBeCloseTo(3.0, 2);
  });

  it('evaluates 2-syllable Tone Sandhi pairs automatically (3+3 → 2+3, 不+4 → 2+4, 一+4 → 2+4)', () => {
    // 你好 (3 + 3 → spoken 2 + 3)
    const niHaoPcm = concatWithGap(
      generateChirpFromTemplate(2, femaleBaseline, 0.38),
      generateChirpFromTemplate(3, femaleBaseline, 0.46)
    );
    const niHaoRes = scoreTwoSyllablePair(
      analyzePitchContour(niHaoPcm, SAMPLE_RATE),
      [
        { syllable: 'ni', tone: 3, hanzi: '你' },
        { syllable: 'hao', tone: 3, hanzi: '好' },
      ],
      femaleBaseline
    );
    expect(niHaoRes.sandhiApplied).toBe(true);
    expect(niHaoRes.syllables[0].effectiveTone).toBe(2);
    expect(niHaoRes.syllables[1].effectiveTone).toBe(3);
    expect(niHaoRes.overallScore).toBeGreaterThanOrEqual(82);

    // 不对 (4 + 4 → spoken 2 + 4)
    const buDuiPcm = concatWithGap(
      generateChirpFromTemplate(2, maleBaseline, 0.36),
      generateChirpFromTemplate(4, maleBaseline, 0.36)
    );
    const buDuiRes = scoreTwoSyllablePair(
      analyzePitchContour(buDuiPcm, SAMPLE_RATE),
      [
        { syllable: 'bu', tone: 4, hanzi: '不' },
        { syllable: 'dui', tone: 4, hanzi: '对' },
      ],
      maleBaseline
    );
    expect(buDuiRes.sandhiApplied).toBe(true);
    expect(buDuiRes.syllables[0].effectiveTone).toBe(2);
    expect(buDuiRes.overallScore).toBeGreaterThanOrEqual(82);

    // 一个 (1 + 4 → spoken 2 + 4)
    const yiGePcm = concatWithGap(
      generateChirpFromTemplate(2, femaleBaseline, 0.36),
      generateChirpFromTemplate(4, femaleBaseline, 0.36)
    );
    const yiGeRes = scoreTwoSyllablePair(
      analyzePitchContour(yiGePcm, SAMPLE_RATE),
      [
        { syllable: 'yi', tone: 1, hanzi: '一' },
        { syllable: 'ge', tone: 4, hanzi: '个' },
      ],
      femaleBaseline
    );
    expect(yiGeRes.sandhiApplied).toBe(true);
    expect(yiGeRes.syllables[0].effectiveTone).toBe(2);
    expect(yiGeRes.overallScore).toBeGreaterThanOrEqual(82);
  });

  it('aligns multi-alternative Pinyin with homophone forgiveness and detects all Vietnamese minimal-pair traps', () => {
    const target = parsePinyinSequence('zhōng guó');
    // Alternative 0 has a z/zh confusion; Alternative 1 is an exact homophone match
    const alt0 = parsePinyinSequence('zōng guó');
    const alt1 = parsePinyinSequence('zhōng guó');

    const bestMatch = matchPinyinAlternatives(target, [alt0, alt1], ['宗国', '忠国']);
    expect(bestMatch.bestAlternativeIndex).toBe(1);
    expect(bestMatch.score).toBe(100);

    // Vietnamese minimal-pair trap diagnostics across all key confusion families
    const cases: [string, string, string][] = [
      ['zhì', 'zì', 'z-zh'],
      ['chī', 'cī', 'c-ch'],
      ['shì', 'sì', 's-sh'],
      ['cài', 'zài', 'z-c'],
      ['qī', 'jī', 'j-q-x'],
      ['pà', 'bà', 'b-p'],
      ['tā', 'dā', 'd-t'],
      ['kàn', 'gàn', 'g-k'],
      ['lǜ', 'lù', 'u-umlaut'],
      ['xīng', 'xīn', 'n-ng'],
    ];

    for (const [expRaw, actRaw, expectedTrapId] of cases) {
      const res = matchPinyinAlternatives(
        [parsePinyinSyllable(expRaw)],
        [[parsePinyinSyllable(actRaw)]]
      );
      expect(
        res.traps.some((t) => t.trapId === expectedTrapId),
        `Expected trap ${expectedTrapId} for ${expRaw} vs ${actRaw}`
      ).toBe(true);
    }

    expect(blendSpeechAndPitchScore(90, 80)).toBe(86);
    expect(blendSpeechAndPitchScore(90, null)).toBe(90);
  });
});
