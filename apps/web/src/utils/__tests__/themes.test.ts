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

  it('defines 3 WCAG AAA themes (xuan-paper, jade-tea, midnight-ink) with >= 7:1 ink, muted, and accent-ink contrast', () => {
    expect(STUDIO_THEMES.map((t) => t.id)).toEqual(['xuan-paper', 'jade-tea', 'midnight-ink']);

    for (const theme of STUDIO_THEMES) {
      // Primary ink > 14:1 AAA across canvas & sheets
      expect(contrastRatio(theme.ink, theme.bg)).toBeGreaterThanOrEqual(14);
      expect(contrastRatio(theme.ink, theme.surface)).toBeGreaterThanOrEqual(14);
      // Muted ink >= 7.0:1 AAA across L0/L1/L2 surfaces
      expect(contrastRatio(theme.mutedInk, theme.bg)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.mutedInk, theme.surface)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(theme.mutedInk, theme.surfaceSubtle)).toBeGreaterThanOrEqual(7.0);
      // Accent text on L1 sheet >= 7.0:1 AAA
      expect(contrastRatio(theme.accent, theme.surface)).toBeGreaterThanOrEqual(7.0);
      // Accent button text (--theme-accent-ink on --theme-accent) >= 7.1:1 AAA (explicitly fixes midnight-ink!)
      expect(contrastRatio(theme.accentInk, theme.accent)).toBeGreaterThanOrEqual(7.1);
      // Carved seal ink on seal bg maintains crisp AA+ legibility
      expect(contrastRatio(theme.sealInk, theme.sealBg)).toBeGreaterThanOrEqual(5.5);
      // Semantic status colors maintain strong legibility on surface
      expect(contrastRatio(theme.success, theme.surface)).toBeGreaterThanOrEqual(6.0);
      expect(contrastRatio(theme.warning, theme.surface)).toBeGreaterThanOrEqual(6.0);
      expect(contrastRatio(theme.danger, theme.surface)).toBeGreaterThanOrEqual(6.0);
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

  it('persists and applies all #25 theme CSS vars, Hanzi font, and tone-color toggle to documentElement', () => {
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
    expect(cssProps.get('--theme-bg')).toBe('#0F1218');
    expect(cssProps.get('--theme-surface-raised')).toBe('#273042');
    expect(cssProps.get('--theme-accent')).toBe('#F5917B');
    expect(cssProps.get('--theme-accent-ink')).toBe('#140D0C');
    expect(cssProps.get('--theme-border-strong')).toBe('#3D4963');
    expect(cssProps.get('--theme-seal-bg')).toBe('#B91C1C');
    expect(cssProps.get('--theme-seal-ink')).toBe('#FFFDF9');
    expect(cssProps.get('--theme-success')).toBe('#4ADE80');
    expect(cssProps.get('--theme-warning')).toBe('#FBBF24');
    expect(cssProps.get('--theme-danger')).toBe('#FB7185');
    expect(cssProps.get('--tone-1')).toBe('#F87171');
    expect(cssProps.get('--tone-5')).toBe('#CBD5E1');
    expect(metaColor).toBe('#F5917B');

    // Re-applying xuan-paper restores light tone palette & AAA tokens
    applyThemeToDocument('xuan-paper');
    applyHanziFontToDocument('kaiti');
    applyToneColorsToDocument(true);
    expect(fakeDataset.themeMode).toBe('light');
    expect(fakeDataset.hanziFont).toBe('kaiti');
    expect(fakeDataset.toneColors).toBe('on');
    expect(cssProps.get('--theme-bg')).toBe('#F8F4EA');
    expect(cssProps.get('--theme-accent')).toBe('#A81B1B');
    expect(cssProps.get('--theme-accent-ink')).toBe('#FFFFFF');
    expect(cssProps.get('--tone-1')).toBe('#C81E1E');
    expect(cssProps.get('--tone-2')).toBe('#9A4B06');
    expect(cssProps.get('--tone-5')).toBe('#4B5563');
  });
});
