import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FONT_SCALE_STORAGE_KEY,
  HANZI_FONT_STORAGE_KEY,
  STUDIO_THEMES,
  THEME_STORAGE_KEY,
  TONE_COLORS_STORAGE_KEY,
  applyFontScaleToDocument,
  applyHanziFontToDocument,
  applyThemeToDocument,
  applyToneColorsToDocument,
  getStudioThemeById,
  initializeDisplayPreferences,
  isValidFontScale,
  isValidHanziFontStyle,
  isValidStudioThemeId,
  loadFontScale,
  loadHanziFontStyle,
  loadThemeId,
  loadToneColorsEnabled,
  normalizeThemeId,
  saveFontScale,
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

describe('Học Tiếng Trung Themes (Sáng / Tối), WCAG AAA Soft Badges, Tones & Font Scale', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('guarantees >= 7.0:1 WCAG AAA contrast across ALL primary, soft badge, semantic, and tone pairs in Light & Dark', () => {
    expect(STUDIO_THEMES.map((t) => t.id)).toEqual(['light', 'dark']);

    for (const theme of STUDIO_THEMES) {
      // Primary ink > 12.5:1 AAA across bg, surface, subtle
      expect(contrastRatio(theme.ink, theme.bg)).toBeGreaterThanOrEqual(14);
      expect(contrastRatio(theme.ink, theme.surface)).toBeGreaterThanOrEqual(14);
      expect(contrastRatio(theme.ink, theme.surfaceSubtle)).toBeGreaterThanOrEqual(12.5);

      // Muted ink >= 7.0:1 AAA across bg, surface, subtle
      expect(contrastRatio(theme.mutedInk, theme.bg)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.mutedInk, theme.surface)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.mutedInk, theme.surfaceSubtle)).toBeGreaterThanOrEqual(7.0);

      // Accent text >= 7.0:1 AAA on bg, surface, subtle, AND opaque accentSoft badge!
      expect(contrastRatio(theme.accent, theme.bg)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.accent, theme.surface)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.accent, theme.surfaceSubtle)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.accent, theme.accentSoft)).toBeGreaterThanOrEqual(7.0);
      // Accent button ink on accent >= 7.0:1 AAA
      expect(contrastRatio(theme.accentInk, theme.accent)).toBeGreaterThanOrEqual(7.0);
      // Seal badge ink on seal bg >= 7.0:1 AAA
      expect(contrastRatio(theme.sealInk, theme.sealBg)).toBeGreaterThanOrEqual(7.0);

      // Semantic colors >= 7.0:1 AAA on surface, subtle, AND their own soft badge backgrounds!
      expect(contrastRatio(theme.success, theme.surface)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.success, theme.surfaceSubtle)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.success, theme.successSoft)).toBeGreaterThanOrEqual(7.0);

      expect(contrastRatio(theme.warning, theme.surface)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.warning, theme.surfaceSubtle)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.warning, theme.warningSoft)).toBeGreaterThanOrEqual(7.0);

      expect(contrastRatio(theme.danger, theme.surface)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.danger, theme.surfaceSubtle)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.danger, theme.dangerSoft)).toBeGreaterThanOrEqual(7.0);

      // ALL 5 tone Pinyin colors >= 7.0:1 AAA on BOTH surface AND surfaceSubtle!
      for (const [toneKey, toneHex] of Object.entries(theme.toneColors)) {
        expect(
          contrastRatio(toneHex, theme.surface),
          `${theme.id} ${toneKey} on surface`
        ).toBeGreaterThanOrEqual(7.0);
        expect(
          contrastRatio(toneHex, theme.surfaceSubtle),
          `${theme.id} ${toneKey} on surfaceSubtle`
        ).toBeGreaterThanOrEqual(7.0);
      }
    }
  });

  it('validates theme IDs, font scale, and gracefully maps legacy stored theme IDs', () => {
    expect(isValidStudioThemeId('light')).toBe(true);
    expect(isValidStudioThemeId('dark')).toBe(true);
    expect(isValidStudioThemeId('xuan-paper')).toBe(false);

    expect(normalizeThemeId('xuan-paper')).toBe('light');
    expect(normalizeThemeId('jade-tea')).toBe('light');
    expect(normalizeThemeId('midnight-ink')).toBe('dark');
    expect(normalizeThemeId('unknown')).toBe('light');

    expect(getStudioThemeById('xuan-paper').id).toBe('light');
    expect(getStudioThemeById('jade-tea').id).toBe('light');
    expect(getStudioThemeById('midnight-ink').id).toBe('dark');

    expect(isValidFontScale('normal')).toBe(true);
    expect(isValidFontScale('large')).toBe(true);
    expect(isValidFontScale('huge')).toBe(false);

    expect(isValidHanziFontStyle('kaiti')).toBe(true);
    expect(isValidHanziFontStyle('sans')).toBe(true);
    expect(isValidHanziFontStyle('comic')).toBe(false);
  });

  it('persists, migrates legacy theme storage, and applies CSS vars & fontScale cleanly', () => {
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

    memStorage.setItem(THEME_STORAGE_KEY, 'midnight-ink');
    expect(loadThemeId()).toBe('dark');
    memStorage.setItem(THEME_STORAGE_KEY, 'jade-tea');
    expect(loadThemeId()).toBe('light');
    memStorage.clear();

    expect(loadThemeId()).toBe('light');
    expect(loadFontScale()).toBe('normal');
    expect(loadHanziFontStyle()).toBe('kaiti');
    expect(loadToneColorsEnabled()).toBe(true);

    saveThemeId('dark');
    saveFontScale('large');
    saveHanziFontStyle('sans');
    saveToneColorsEnabled(false);

    expect(memStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(memStorage.getItem(FONT_SCALE_STORAGE_KEY)).toBe('large');
    expect(memStorage.getItem(HANZI_FONT_STORAGE_KEY)).toBe('sans');
    expect(memStorage.getItem(TONE_COLORS_STORAGE_KEY)).toBe('false');

    const init = initializeDisplayPreferences();
    expect(init.theme.id).toBe('dark');
    expect(init.fontScale).toBe('large');
    expect(init.hanziFont).toBe('sans');
    expect(init.toneColorsEnabled).toBe(false);

    expect(fakeDataset.theme).toBe('dark');
    expect(fakeDataset.themeMode).toBe('dark');
    expect(fakeDataset.fontScale).toBe('large');
    expect(fakeDataset.hanziFont).toBe('sans');
    expect(fakeDataset.toneColors).toBe('off');
    expect(cssProps.get('--theme-bg')).toBe('#11141B');
    expect(cssProps.get('--theme-accent')).toBe('#FFAB96');
    expect(cssProps.get('--theme-accent-soft')).toBe('#2B232B');
    expect(cssProps.get('--theme-accent-ink')).toBe('#140D0C');
    expect(metaColor).toBe('#11141B');

    applyThemeToDocument('light');
    applyFontScaleToDocument('normal');
    applyHanziFontToDocument('kaiti');
    applyToneColorsToDocument(true);
    expect(fakeDataset.theme).toBe('light');
    expect(fakeDataset.fontScale).toBe('normal');
    expect(cssProps.get('--theme-accent')).toBe('#8F1D14');
    expect(cssProps.get('--theme-accent-soft')).toBe('#FBF1EF');
    expect(cssProps.get('--theme-accent-ink')).toBe('#FFFFFF');
    expect(metaColor).toBe('#FAF8F4');
  });
});
