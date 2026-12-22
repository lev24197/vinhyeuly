import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PERF_SETTING_STORAGE_KEY,
  applyPerfModeToDocument,
  getCanvas2DMaxDpr,
  getNextPerfSetting,
  getPerfSetting,
  normalizePerfSetting,
  resolveCanvas2DDpr,
  resolveEffectivePerfProfile,
  setPerfSetting,
} from '../perfProfile';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('60fps iOS Safari Performance Profile (zero-Three.js)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves "auto" to smooth 1.5x DPR on mobile and full 2x DPR on desktop', () => {
    const mobileAuto = resolveEffectivePerfProfile('auto', true);
    expect(mobileAuto).toEqual({
      setting: 'auto',
      isMobile: true,
      perfMode: 'smooth',
      maxCanvas2DDpr: 1.5,
      disableBackdropBlur: true,
    });

    const desktopAuto = resolveEffectivePerfProfile('auto', false);
    expect(desktopAuto).toEqual({
      setting: 'auto',
      isMobile: false,
      perfMode: 'full',
      maxCanvas2DDpr: 2,
      disableBackdropBlur: false,
    });
  });

  it('resolves "smooth" and "full" accurately across mobile and desktop', () => {
    expect(resolveEffectivePerfProfile('smooth', false)).toEqual({
      setting: 'smooth',
      isMobile: false,
      perfMode: 'smooth',
      maxCanvas2DDpr: 1.5,
      disableBackdropBlur: true,
    });
    expect(resolveEffectivePerfProfile('smooth', true)).toEqual({
      setting: 'smooth',
      isMobile: true,
      perfMode: 'smooth',
      maxCanvas2DDpr: 1.5,
      disableBackdropBlur: true,
    });
    expect(resolveEffectivePerfProfile('full', true)).toEqual({
      setting: 'full',
      isMobile: true,
      perfMode: 'full',
      maxCanvas2DDpr: 1.5,
      disableBackdropBlur: false,
    });
    expect(resolveEffectivePerfProfile('full', false)).toEqual({
      setting: 'full',
      isMobile: false,
      perfMode: 'full',
      maxCanvas2DDpr: 2,
      disableBackdropBlur: false,
    });
  });

  it('normalizes legacy/unknown values and cycles settings cleanly', () => {
    expect(normalizePerfSetting('lite')).toBe('smooth');
    expect(normalizePerfSetting('off')).toBe('smooth');
    expect(normalizePerfSetting('high')).toBe('full');
    expect(normalizePerfSetting('weird')).toBe('auto');

    expect(getNextPerfSetting('auto')).toBe('smooth');
    expect(getNextPerfSetting('smooth')).toBe('full');
    expect(getNextPerfSetting('full')).toBe('auto');
  });

  it('caps Canvas 2D DPR and writes documentElement.dataset.perfMode safely', () => {
    const memStorage = createMemoryStorage();
    const fakeDataset: Record<string, string> = {};
    vi.stubGlobal('localStorage', memStorage);
    vi.stubGlobal('document', { documentElement: { dataset: fakeDataset } });

    const desktopProfile = applyPerfModeToDocument('auto');
    expect(desktopProfile.perfMode).toBe('full');
    expect(fakeDataset.perfMode).toBe('full');
    expect(getCanvas2DMaxDpr('auto')).toBe(2);
    expect(resolveCanvas2DDpr('auto', 3, false)).toBe(2);
    expect(resolveCanvas2DDpr('auto', 3, true)).toBe(1.5);
    expect(resolveCanvas2DDpr('auto', Number.NaN, false)).toBe(1);

    setPerfSetting('smooth');
    expect(memStorage.getItem(PERF_SETTING_STORAGE_KEY)).toBe('smooth');
    expect(getPerfSetting()).toBe('smooth');
    expect(fakeDataset.perfMode).toBe('smooth');
    expect(getCanvas2DMaxDpr('smooth')).toBe(1.5);

    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15',
      maxTouchPoints: 5,
    });
    const iphoneProfile = applyPerfModeToDocument('auto');
    expect(iphoneProfile.isMobile).toBe(true);
    expect(iphoneProfile.perfMode).toBe('smooth');
    expect(fakeDataset.perfMode).toBe('smooth');
  });
});
