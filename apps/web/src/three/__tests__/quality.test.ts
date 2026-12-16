import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  GRAPHICS_QUALITY_STORAGE_KEY,
  applyPerfModeToDocument,
  getCanvas2DMaxDpr,
  getGraphicsQuality,
  getNextGraphicsQuality,
  isMobileTouchDevice,
  isValidGraphicsQuality,
  isWebGLSupported,
  normalizeGraphicsQuality,
  prefersReducedMotion,
  resolveEffectiveGraphicsProfile,
  resolveThreeDpr,
  setGraphicsQuality,
  type GraphicsQuality,
} from '../quality';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const THREE_DIR = join(THIS_DIR, '..');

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

function mockBrowserEnv(opts: {
  userAgent: string;
  devicePixelRatio?: number;
  innerWidth?: number;
  maxTouchPoints?: number;
  coarsePointer?: boolean;
  reducedMotion?: boolean;
}) {
  const docEl = { dataset: {} as Record<string, string> };
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      userAgent: opts.userAgent,
      maxTouchPoints: opts.maxTouchPoints ?? 0,
    },
    configurable: true,
  });
  Object.defineProperty(globalThis, 'window', {
    value: {
      devicePixelRatio: opts.devicePixelRatio ?? 1,
      innerWidth: opts.innerWidth ?? 1440,
      matchMedia: (query: string) => ({
        matches:
          (query.includes('pointer: coarse') && Boolean(opts.coarsePointer)) ||
          (query.includes('prefers-reduced-motion: reduce') && Boolean(opts.reducedMotion)),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    configurable: true,
  });
  Object.defineProperty(globalThis, 'document', {
    value: { documentElement: docEl },
    configurable: true,
  });
  return docEl;
}

describe('Three.js Quality & iPhone 60fps Performance CI Guard', () => {
  const origLocalStorage = globalThis.localStorage;
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origNavigator = globalThis.navigator;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: origLocalStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: origWindow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'document', {
      value: origDocument,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: origNavigator,
      configurable: true,
      writable: true,
    });
  });

  it('caps Canvas 2D and Three.js DPR strictly <= 1.5 on iPhone 11 Pro Max / 12 Pro (DPR=3) across all presets', () => {
    mockBrowserEnv({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
      devicePixelRatio: 3,
      innerWidth: 844,
      maxTouchPoints: 5,
      coarsePointer: true,
    });

    expect(isMobileTouchDevice()).toBe(true);

    for (const preset of ['auto', 'high', 'off'] as const) {
      expect(getCanvas2DMaxDpr(preset)).toBeLessThanOrEqual(1.5);
      expect(resolveThreeDpr(preset, 3)).toBeLessThanOrEqual(1.5);
      expect(resolveThreeDpr(preset)).toBeLessThanOrEqual(1.5);
    }

    // Battery-safe 'auto' mobile profile: smooth mode, ambient 3D off, interactive 3D on, no AA, lite mats
    const autoMobile = resolveEffectiveGraphicsProfile('auto');
    expect(autoMobile).toMatchObject({
      quality: 'auto',
      isMobile: true,
      perfMode: 'smooth',
      enableAmbient3D: false,
      enableInteractive3D: true,
      antialias: false,
      maxDpr: 1.5,
      useLiteMaterials: true,
      disableBackdropBlur: true,
    });
  });

  it('enables rich Desktop 3D caps (DPR <= 2) while clamping off/malformed DPR inputs safely', () => {
    mockBrowserEnv({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      devicePixelRatio: 2,
      innerWidth: 1440,
      maxTouchPoints: 0,
      coarsePointer: false,
    });

    expect(isMobileTouchDevice()).toBe(false);
    expect(getCanvas2DMaxDpr('auto')).toBe(2);
    expect(getCanvas2DMaxDpr('high')).toBe(2);
    expect(getCanvas2DMaxDpr('off')).toBe(1.5);

    expect(resolveThreeDpr('auto', 3)).toBe(2);
    expect(resolveThreeDpr('high', 3)).toBe(2);
    expect(resolveThreeDpr('off', 3)).toBe(1.5);
    expect(resolveThreeDpr('auto', 1)).toBe(1);

    // Adversarial DPR inputs never return NaN, Infinity, or < 1
    for (const badDpr of [0, -2, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const resolved = resolveThreeDpr('auto', badDpr);
      expect(Number.isFinite(resolved)).toBe(true);
      expect(resolved).toBeGreaterThanOrEqual(1);
      expect(resolved).toBeLessThanOrEqual(2);
    }

    const desktopAuto = resolveEffectiveGraphicsProfile('auto');
    expect(desktopAuto).toMatchObject({
      quality: 'auto',
      isMobile: false,
      perfMode: 'full',
      enableAmbient3D: true,
      enableInteractive3D: true,
      antialias: true,
      maxDpr: 2,
      useLiteMaterials: false,
    });
  });

  it('persists quality presets, migrates legacy lite -> auto, falls back safely on corrupt storage, and cycles cleanly', () => {
    const docEl = mockBrowserEnv({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0',
      innerWidth: 1440,
    });

    for (const q of ['auto', 'high', 'off'] as const) {
      expect(isValidGraphicsQuality(q)).toBe(true);
      setGraphicsQuality(q);
      expect(getGraphicsQuality()).toBe(q);
      expect(globalThis.localStorage.getItem(GRAPHICS_QUALITY_STORAGE_KEY)).toBe(q);
      expect(docEl.dataset.perfMode).toBe(q === 'off' ? 'smooth' : 'full');
    }

    // Legacy 'lite' migrates seamlessly to 'auto'
    globalThis.localStorage.setItem(GRAPHICS_QUALITY_STORAGE_KEY, 'lite');
    expect(normalizeGraphicsQuality('lite')).toBe('auto');
    expect(getGraphicsQuality()).toBe('auto');

    // Invalid/corrupted values safely fall back to 'auto'
    for (const bad of ['ultra', 'low', 'medium', '', null, undefined, 99]) {
      expect(isValidGraphicsQuality(bad)).toBe(false);
      expect(normalizeGraphicsQuality(bad)).toBe('auto');
    }
    globalThis.localStorage.setItem(GRAPHICS_QUALITY_STORAGE_KEY, '__corrupted__');
    expect(getGraphicsQuality()).toBe('auto');

    // Clean cyclic order: auto -> high -> off -> auto
    const visited: GraphicsQuality[] = [];
    let cur: GraphicsQuality = 'auto';
    for (let i = 0; i < 3; i += 1) {
      visited.push(cur);
      cur = getNextGraphicsQuality(cur);
    }
    expect(visited).toEqual(['auto', 'high', 'off']);
    expect(cur).toBe('auto');
  });

  it('detects mobile touch devices via UA, coarse pointer, or narrow multi-touch viewport', () => {
    mockBrowserEnv({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36',
      innerWidth: 915,
    });
    expect(isMobileTouchDevice()).toBe(true);

    mockBrowserEnv({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      innerWidth: 1024,
      maxTouchPoints: 5,
      coarsePointer: false,
    });
    expect(isMobileTouchDevice()).toBe(true);

    mockBrowserEnv({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      innerWidth: 1440,
      maxTouchPoints: 0,
      coarsePointer: true,
    });
    expect(isMobileTouchDevice()).toBe(true);

    mockBrowserEnv({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      innerWidth: 1440,
      maxTouchPoints: 0,
      coarsePointer: false,
      reducedMotion: true,
    });
    expect(isMobileTouchDevice()).toBe(false);
    expect(prefersReducedMotion()).toBe(true);
  });

  it('is 100% SSR/Node safe when window, document, navigator, and localStorage are undefined', () => {
    Object.defineProperty(globalThis, 'window', { value: undefined, configurable: true });
    Object.defineProperty(globalThis, 'document', { value: undefined, configurable: true });
    Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true });
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true });

    expect(() => isMobileTouchDevice()).not.toThrow();
    expect(isMobileTouchDevice()).toBe(false);
    expect(() => getGraphicsQuality()).not.toThrow();
    expect(getGraphicsQuality()).toBe('auto');
    expect(() => setGraphicsQuality('high')).not.toThrow();
    expect(() => applyPerfModeToDocument('auto')).not.toThrow();
    expect(() => getCanvas2DMaxDpr()).not.toThrow();
    expect(getCanvas2DMaxDpr()).toBeLessThanOrEqual(2);
    expect(() => resolveThreeDpr()).not.toThrow();
    expect(resolveThreeDpr()).toBe(1);
    expect(() => prefersReducedMotion()).not.toThrow();
    expect(prefersReducedMotion()).toBe(false);
    expect(() => isWebGLSupported()).not.toThrow();
  });

  it('enforces prefers-reduced-motion static 1-frame renderOnce() guard on HubHero3D, GameTable3DBackdrop, DiceRoller3D, and SpinBottle3D', () => {
    for (const file of ['HubHero3D.tsx', 'GameTable3DBackdrop.tsx', 'DiceRoller3D.tsx', 'SpinBottle3D.tsx']) {
      const src = readFileSync(join(THREE_DIR, file), 'utf8');
      expect(src).toContain('usePrefersReducedMotion');
      expect(src).toContain('stage.renderOnce()');
      expect(src).toContain('stage.dispose()');
    }
  });

  it('enforces ZERO .roundRect( and ZERO non-zero shadowBlur across ProceduralTextures.ts and all Three.js modules (iOS 15 Safari safe)', () => {
    const threeFiles = [
      'ProceduralTextures.ts',
      'ThreeStageManager.ts',
      'DiceRoller3D.tsx',
      'SpinBottle3D.tsx',
      'Board3DStage.tsx',
      'HubHero3D.tsx',
      'GameTable3DBackdrop.tsx',
    ];
    const roundRectRe = new RegExp('\\.round' + 'Rect\\s*\\(');
    const shadowBlurRe = new RegExp('\\.shadow' + 'Blur\\s*=\\s*(?!0\\b)');

    for (const file of threeFiles) {
      const src = readFileSync(join(THREE_DIR, file), 'utf8');
      expect(roundRectRe.test(src), `${file} must not call ctx.roundRect()`).toBe(false);
      expect(shadowBlurRe.test(src), `${file} must not set non-zero ctx.shadowBlur`).toBe(false);
    }

    const ptSrc = readFileSync(join(THREE_DIR, 'ProceduralTextures.ts'), 'utf8');
    expect(ptSrc).toContain('ctx.arcTo(');
    expect(ptSrc).toContain('disposeProceduralTextureCache');
  });

  it('enforces clean WebGL listener, observer, and GPU VRAM disposal in ThreeStageManager.ts and Board3DStage.tsx', () => {
    const stageSrc = readFileSync(join(THREE_DIR, 'ThreeStageManager.ts'), 'utf8');
    expect(stageSrc).toContain("removeEventListener('webglcontextlost'");
    expect(stageSrc).toContain("removeEventListener('webglcontextrestored'");
    expect(stageSrc).toContain("removeEventListener('visibilitychange'");
    expect(stageSrc).toContain('this.resizeObserver.disconnect()');
    expect(stageSrc).toContain('this.intersectionObserver.disconnect()');
    expect(stageSrc).toContain('this.renderer.renderLists?.dispose()');
    expect(stageSrc).toContain('this.renderer.dispose()');
    expect(stageSrc).toContain('canvas.width = 0');
    expect(stageSrc).toContain('canvas.height = 0');
    expect(stageSrc).toContain('Math.min(dpr, profile.maxDpr)');

    const boardSrc = readFileSync(join(THREE_DIR, 'Board3DStage.tsx'), 'utf8');
    expect(boardSrc).toContain('stage.dispose()');
    expect(boardSrc).toContain('disposeRemovedPieceGroup');
    expect(boardSrc).toContain('for (const g of reusableGeoms) g.dispose()');
    expect(boardSrc).toContain('for (const m of reusableMaterials) m.dispose()');
    expect(boardSrc).toContain("removeEventListener('pointerdown'");
    expect(boardSrc).toContain("removeEventListener('pointerup'");
  });
});
