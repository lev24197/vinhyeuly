import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GRAPHICS_QUALITY_STORAGE_KEY,
  applyPerfModeToDocument,
  getCanvas2DMaxDpr,
  getGraphicsQuality,
  getNextGraphicsQuality,
  normalizeGraphicsQuality,
  resolveEffectiveGraphicsProfile,
  setGraphicsQuality,
} from '../quality';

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

describe('Smart Auto Graphics Quality & 60fps iOS Perf Profile', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves "auto" to smooth iOS 60fps profile on mobile and full 3D profile on desktop', () => {
    const mobileAuto = resolveEffectiveGraphicsProfile('auto', true);
    expect(mobileAuto).toEqual({
      quality: 'auto',
      isMobile: true,
      perfMode: 'smooth',
      enableAmbient3D: false,
      enableInteractive3D: true,
      ambientMaxFps: 30,
      antialias: false,
      maxDpr: 1.5,
      useLiteMaterials: true,
      disableBackdropBlur: true,
    });

    const desktopAuto = resolveEffectiveGraphicsProfile('auto', false);
    expect(desktopAuto).toEqual({
      quality: 'auto',
      isMobile: false,
      perfMode: 'full',
      enableAmbient3D: true,
      enableInteractive3D: true,
      ambientMaxFps: 30,
      antialias: true,
      maxDpr: 2,
      useLiteMaterials: false,
      disableBackdropBlur: false,
    });
  });

  it('resolves "high" and "off" profiles accurately across mobile and desktop', () => {
    const mobileHigh = resolveEffectiveGraphicsProfile('high', true);
    expect(mobileHigh).toEqual({
      quality: 'high',
      isMobile: true,
      perfMode: 'full',
      enableAmbient3D: true,
      enableInteractive3D: true,
      ambientMaxFps: 30,
      antialias: false,
      maxDpr: 1.5,
      useLiteMaterials: true,
      disableBackdropBlur: false,
    });

    const desktopHigh = resolveEffectiveGraphicsProfile('high', false);
    expect(desktopHigh).toEqual({
      quality: 'high',
      isMobile: false,
      perfMode: 'full',
      enableAmbient3D: true,
      enableInteractive3D: true,
      ambientMaxFps: 30,
      antialias: true,
      maxDpr: 2,
      useLiteMaterials: false,
      disableBackdropBlur: false,
    });

    for (const isMobile of [true, false]) {
      const offProfile = resolveEffectiveGraphicsProfile('off', isMobile);
      expect(offProfile).toEqual({
        quality: 'off',
        isMobile,
        perfMode: 'smooth',
        enableAmbient3D: false,
        enableInteractive3D: false,
        ambientMaxFps: 0,
        antialias: false,
        maxDpr: 1.5,
        useLiteMaterials: true,
        disableBackdropBlur: true,
      });
    }
  });

  it('migrates legacy "lite" values seamlessly to "auto" and cycles quality tiers cleanly', () => {
    expect(normalizeGraphicsQuality('lite')).toBe('auto');
    expect(normalizeGraphicsQuality('unknown')).toBe('auto');
    expect(normalizeGraphicsQuality('high')).toBe('high');
    expect(normalizeGraphicsQuality('off')).toBe('off');

    expect(resolveEffectiveGraphicsProfile('lite', true)).toEqual(
      resolveEffectiveGraphicsProfile('auto', true)
    );
    expect(resolveEffectiveGraphicsProfile('lite', false)).toEqual(
      resolveEffectiveGraphicsProfile('auto', false)
    );

    const memStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memStorage);
    memStorage.setItem(GRAPHICS_QUALITY_STORAGE_KEY, 'lite');
    expect(getGraphicsQuality()).toBe('auto');

    expect(getNextGraphicsQuality('auto')).toBe('high');
    expect(getNextGraphicsQuality('high')).toBe('off');
    expect(getNextGraphicsQuality('off')).toBe('auto');
  });

  it('caps Canvas 2D DPR and writes document.documentElement.dataset.perfMode cleanly', () => {
    const memStorage = createMemoryStorage();
    const fakeDataset: Record<string, string> = {};
    vi.stubGlobal('localStorage', memStorage);
    vi.stubGlobal('document', { documentElement: { dataset: fakeDataset } });

    // Desktop-like environment (Node has no mobile UA / touch)
    const pAuto = applyPerfModeToDocument('auto');
    expect(pAuto.perfMode).toBe('full');
    expect(fakeDataset.perfMode).toBe('full');
    expect(getCanvas2DMaxDpr('auto')).toBe(2);

    setGraphicsQuality('off');
    expect(fakeDataset.perfMode).toBe('smooth');
    expect(getCanvas2DMaxDpr('off')).toBe(1.5);

    // Simulated iPhone Safari userAgent -> smooth mode + 1.5x DPR cap in 'auto'
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
      maxTouchPoints: 5,
    });
    const pIphone = applyPerfModeToDocument('auto');
    expect(pIphone.isMobile).toBe(true);
    expect(pIphone.perfMode).toBe('smooth');
    expect(fakeDataset.perfMode).toBe('smooth');
    expect(getCanvas2DMaxDpr('auto')).toBe(1.5);
  });
});
