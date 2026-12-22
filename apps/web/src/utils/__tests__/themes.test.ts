import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HANZI_FONT_STORAGE_KEY,
  STUDIO_THEMES,
  THEME_STORAGE_KEY,
  TONE_COLORS_STORAGE_KEY,
  applyHanziFontToDocument,
  applyThemeToDocument,
  applyToneColorsToDocument,
  getStudioThemeById,
  initializeDisplayPreferences,
  isValidHanziFontStyle,
  isValidStudioThemeId,
  loadHanziFontStyle,
  loadThemeId,
  loadToneColorsEnabled,
  saveHanziFontStyle,
  saveThemeId,
  saveToneColorsEnabled,
} from '../themes';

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

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const linear = [r, g, b].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = hexToRelativeLuminance(hexA);
  const l2 = hexToRelativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

describe('Hán Ngữ Studio Themes, Tone Palette & Hanzi Font Preferences', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defines 3 WCAG AAA themes (xuan-paper, jade-tea, midnight-ink) with >= 7:1 ink contrast', () => {
    expect(STUDIO_THEMES.map((t) => t.id)).toEqual(['xuan-paper', 'jade-tea', 'midnight-ink']);

    for (const theme of STUDIO_THEMES) {
      expect(contrastRatio(theme.ink, theme.bg)).toBeGreaterThanOrEqual(10);
      expect(contrastRatio(theme.ink, theme.surface)).toBeGreaterThanOrEqual(10);
      expect(contrastRatio(theme.mutedInk, theme.surface)).toBeGreaterThanOrEqual(4.5);
      // Every tone color maintains strong legibility on card surface
      for (const toneHex of Object.values(theme.toneColors)) {
        expect(contrastRatio(toneHex, theme.surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('validates theme IDs and Hanzi font styles safely', () => {
    expect(isValidStudioThemeId('xuan-paper')).toBe(true);
    expect(isValidStudioThemeId('jade-tea')).toBe(true);
    expect(isValidStudioThemeId('midnight-ink')).toBe(true);
    expect(isValidStudioThemeId('peach')).toBe(false);

    expect(isValidHanziFontStyle('kaiti')).toBe(true);
    expect(isValidHanziFontStyle('sans')).toBe(true);
    expect(isValidHanziFontStyle('comic')).toBe(false);

    expect(getStudioThemeById('jade-tea').name).toBe('Trà Đạo Xanh Ngọc');
  });

  it('persists and applies theme CSS vars, Hanzi font, and tone-color toggle to documentElement', () => {
    const memStorage = createMemoryStorage();
    const cssProps = new Map<string, string>();
    const fakeDataset: Record<string, string> = {};
    const bodyStyle: Record<string, string> = {};
    let metaColor = '';

    vi.stubGlobal('localStorage', memStorage);
    vi.stubGlobal('document', {
      documentElement: {
        dataset: fakeDataset,
        style: {
          colorScheme: '',
          setProperty: (k: string, v: string) => cssProps.set(k, v),
        },
      },
      body: { style: bodyStyle },
      querySelector: (sel: string) =>
        sel === 'meta[name="theme-color"]'
          ? { setAttribute: (_name: string, val: string) => (metaColor = val) }
          : null,
    });

    // Defaults
    expect(loadThemeId()).toBe('xuan-paper');
    expect(loadHanziFontStyle()).toBe('kaiti');
    expect(loadToneColorsEnabled()).toBe(true);

    // Save & apply midnight-ink + sans + tone colors off
    saveThemeId('midnight-ink');
    saveHanziFontStyle('sans');
    saveToneColorsEnabled(false);

    expect(memStorage.getItem(THEME_STORAGE_KEY)).toBe('midnight-ink');
    expect(memStorage.getItem(HANZI_FONT_STORAGE_KEY)).toBe('sans');
    expect(memStorage.getItem(TONE_COLORS_STORAGE_KEY)).toBe('false');

    const init = initializeDisplayPreferences();
    expect(init.theme.id).toBe('midnight-ink');
    expect(init.hanziFont).toBe('sans');
    expect(init.toneColorsEnabled).toBe(false);

    expect(fakeDataset.theme).toBe('midnight-ink');
    expect(fakeDataset.themeMode).toBe('dark');
    expect(fakeDataset.hanziFont).toBe('sans');
    expect(fakeDataset.toneColors).toBe('off');
    expect(cssProps.get('--theme-bg')).toBe('#11141B');
    expect(cssProps.get('--tone-1')).toBe('#F87171');
    expect(metaColor).toBe('#E56B55');

    // Re-applying xuan-paper restores light tone palette
    applyThemeToDocument('xuan-paper');
    applyHanziFontToDocument('kaiti');
    applyToneColorsToDocument(true);
    expect(fakeDataset.themeMode).toBe('light');
    expect(fakeDataset.hanziFont).toBe('kaiti');
    expect(fakeDataset.toneColors).toBe('on');
    expect(cssProps.get('--tone-1')).toBe('#C81E1E');
  });
});
