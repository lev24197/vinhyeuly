import { beforeEach, describe, expect, it } from 'vitest';
import {
  DARE_PACKS,
  DEFAULT_CUSTOM_DARES,
  MAX_CUSTOM_DARES,
  MIN_CUSTOM_DARES,
  PRESET_DARE_SLICES,
  addCustomDare,
  getPackSlices,
  getSliceIndexAtRotation,
  loadCustomDares,
  pickSpinOutcome,
  removeCustomDare,
  resetCustomDares,
} from '../dares';

describe('Couple Dare Wheel — presets & custom storage', () => {
  beforeEach(() => {
    resetCustomDares();
  });

  it('provides 3 curated Vietnamese presets totaling 32 unique slices with zero tofu emojis', () => {
    expect(DARE_PACKS).toHaveLength(4);

    const expectedCounts = { romantic: 11, funny: 11, food: 10 } as const;
    let totalPresets = 0;
    const allIds = new Set<string>();
    const allTexts = new Set<string>();

    for (const packId of ['romantic', 'funny', 'food'] as const) {
      const expectedCount = expectedCounts[packId];
      const slices = PRESET_DARE_SLICES[packId];
      expect(slices).toHaveLength(expectedCount);
      expect(getPackSlices(packId)).toHaveLength(expectedCount);
      totalPresets += slices.length;

      for (const slice of slices) {
        expect(allIds.has(slice.id)).toBe(false);
        expect(allTexts.has(slice.text)).toBe(false);
        allIds.add(slice.id);
        allTexts.add(slice.text);
        expect(slice.text.trim().length).toBeGreaterThan(2);
        expect(slice.emoji.trim().length).toBeGreaterThan(0);
        // Guard against Unicode 13+ / tofu codepoints
        for (const ch of `${slice.emoji}${slice.text}`) {
          const cp = ch.codePointAt(0) ?? 0;
          expect(cp >= 0x1f000 && cp <= 0x1f0ce).toBe(false);
          expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
          expect(cp >= 0x1fa00).toBe(false);
        }
      }
    }

    expect(totalPresets).toBe(32);
  });

  it('supports adding, removing, enforcing min/max bounds, and resetting custom dares', () => {
    const initial = loadCustomDares();
    expect(initial).toHaveLength(DEFAULT_CUSTOM_DARES.length);

    // Reject blank input
    expect(addCustomDare('   ').ok).toBe(false);

    // Add custom dare
    const added = addCustomDare('Đạp xe vòng quanh hồ Tây', '🚲');
    expect(added.ok).toBe(true);
    expect(added.slices).toHaveLength(DEFAULT_CUSTOM_DARES.length + 1);
    expect(loadCustomDares().some((s) => s.text === 'Đạp xe vòng quanh hồ Tây')).toBe(true);

    // Fill up to MAX_CUSTOM_DARES and verify overflow rejection
    let count = added.slices.length;
    while (count < MAX_CUSTOM_DARES) {
      const res = addCustomDare(`Thử thách ${count + 1}`, '🎁');
      expect(res.ok).toBe(true);
      count = res.slices.length;
    }
    expect(addCustomDare('Vượt quá giới hạn', '🎁').ok).toBe(false);

    // Remove down to MIN_CUSTOM_DARES and verify floor guard
    let current = loadCustomDares();
    while (current.length > MIN_CUSTOM_DARES) {
      const res = removeCustomDare(current[current.length - 1].id);
      expect(res.ok).toBe(true);
      current = res.slices;
    }
    expect(current).toHaveLength(MIN_CUSTOM_DARES);
    expect(removeCustomDare(current[0].id).ok).toBe(false);

    // Reset restores defaults
    const restored = resetCustomDares();
    expect(restored).toHaveLength(DEFAULT_CUSTOM_DARES.length);
  });
});

describe('Couple Dare Wheel — pickSpinOutcome mathematical accuracy', () => {
  it('lands the top pointer accurately inside targetIndex across edge floats and slice counts', () => {
    const edgeFloats = [
      0,
      0.00001,
      0.124999,
      0.125,
      0.25,
      0.333333,
      0.499999,
      0.5,
      0.749999,
      0.875,
      0.999999,
      1, // clamped safely to last slice
      -0.5, // clamped safely to slice 0
    ];

    for (const sliceCount of [2, 3, 5, 8, 10, 11, 12]) {
      let rotation = 0;
      for (const f of edgeFloats) {
        const outcome = pickSpinOutcome(sliceCount, rotation, f);
        expect(outcome.targetIndex).toBeGreaterThanOrEqual(0);
        expect(outcome.targetIndex).toBeLessThan(sliceCount);
        // Always spins clockwise by at least 5 full revolutions (1800 deg)
        expect(outcome.nextRotationDeg - rotation).toBeGreaterThanOrEqual(1800);

        // Pointer at 12 o'clock MUST resolve back to the exact targetIndex
        const landedIndex = getSliceIndexAtRotation(sliceCount, outcome.nextRotationDeg);
        expect(
          landedIndex,
          `sliceCount=${sliceCount} rand=${f} rot=${outcome.nextRotationDeg}`
        ).toBe(outcome.targetIndex);

        rotation = outcome.nextRotationDeg;
      }
    }
  });

  it('hits every slice evenly across uniform floats in [0, 1)', () => {
    const sliceCount = 8;
    const seen = new Set<number>();
    for (let i = 0; i < sliceCount; i++) {
      const f = (i + 0.5) / sliceCount;
      const { targetIndex, nextRotationDeg } = pickSpinOutcome(sliceCount, 123.4, f);
      expect(targetIndex).toBe(i);
      expect(getSliceIndexAtRotation(sliceCount, nextRotationDeg)).toBe(i);
      seen.add(targetIndex);
    }
    expect(seen.size).toBe(sliceCount);
  });
});
