import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  COUPLE_THEMES,
  THEME_OVERRIDE_CSS,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  getCoupleThemeById,
  isValidCoupleThemeId,
  loadThemeId,
  saveThemeId,
  type CoupleThemeId,
} from '../themes';

const HEX_6_RE = /^#[0-9A-Fa-f]{6}$/;

function relativeLuminance(hex: string): number {
  const r8 = parseInt(hex.slice(1, 3), 16) / 255;
  const g8 = parseInt(hex.slice(3, 5), 16) / 255;
  const b8 = parseInt(hex.slice(5, 7), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r8) + 0.7152 * lin(g8) + 0.0722 * lin(b8);
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function findStrictTofuChars(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 0x1f000 && cp <= 0x1f0ce) || (cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa00) {
      hits.push(`${ch} (U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return hits;
}

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('8-Theme WCAG AAA Contrast & Header-Scoping Permanent CI Guard (themes)', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('exposes exact 8 unique themes with safe lookup, validation, and storage persistence', () => {
    expect(COUPLE_THEMES).toHaveLength(8);
    const ids = COUPLE_THEMES.map((t) => t.id);
    expect(new Set(ids).size).toBe(8);
    expect(ids).toEqual([
      'peach',
      'midnight',
      'ocean',
      'matcha',
      'sunset',
      'aurora',
      'lavender',
      'saigon',
    ]);

    // 2 dark themes + 6 light themes
    expect(COUPLE_THEMES.filter((t) => t.isDark).map((t) => t.id)).toEqual(['midnight', 'aurora']);
    expect(COUPLE_THEMES.filter((t) => !t.isDark)).toHaveLength(6);

    for (const id of ids) {
      expect(isValidCoupleThemeId(id)).toBe(true);
      expect(getCoupleThemeById(id).id).toBe(id);
      saveThemeId(id);
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe(id);
      expect(loadThemeId()).toBe(id);
    }

    // Fallback safety on invalid / untrusted theme IDs
    expect(isValidCoupleThemeId('neon_bogus')).toBe(false);
    expect(isValidCoupleThemeId(null)).toBe(false);
    expect(isValidCoupleThemeId(123)).toBe(false);
    expect(getCoupleThemeById('neon_bogus' as CoupleThemeId).id).toBe('peach');

    localStorage.setItem(THEME_STORAGE_KEY, 'corrupted_theme');
    expect(loadThemeId()).toBe('peach');
  });

  it('enforces valid #hex tokens, WCAG AAA contrast (>= 7:1 primary & >= 4.5:1 muted), non-empty VN copy, and strict zero-tofu across all 8 themes', () => {
    const hexFields = ['bg', 'surface', 'ink', 'mutedInk', 'accentFrom', 'accentTo', 'border'] as const;

    for (const theme of COUPLE_THEMES) {
      expect(theme.name.trim().length, `${theme.id} missing name`).toBeGreaterThan(0);
      expect(theme.shortName.trim().length, `${theme.id} missing shortName`).toBeGreaterThan(0);
      expect(theme.emoji.trim().length, `${theme.id} missing emoji`).toBeGreaterThan(0);
      expect(theme.description.trim().length, `${theme.id} missing description`).toBeGreaterThan(0);
      expect(theme.bodyGradient.trim().length, `${theme.id} missing bodyGradient`).toBeGreaterThan(0);

      // Strict zero-tofu across name, shortName, emoji, description
      const tofu = findStrictTofuChars(`${theme.emoji}${theme.name}${theme.shortName}${theme.description}`);
      expect(tofu, `Strict tofu found in theme ${theme.id}`).toEqual([]);

      // Valid #RRGGBB hex tokens
      for (const field of hexFields) {
        expect(theme[field], `${theme.id}.${field} must be valid #hex`).toMatch(HEX_6_RE);
      }

      // WCAG contrast ratios: primary ink >= 7.0:1 (AAA) and mutedInk >= 4.5:1 (AA+, actually AAA!)
      const inkOnSurface = contrastRatio(theme.ink, theme.surface);
      const inkOnBg = contrastRatio(theme.ink, theme.bg);
      const mutedOnSurface = contrastRatio(theme.mutedInk, theme.surface);
      const mutedOnBg = contrastRatio(theme.mutedInk, theme.bg);

      expect(inkOnSurface, `${theme.id} ink/surface contrast (${inkOnSurface.toFixed(2)})`).toBeGreaterThanOrEqual(7.0);
      expect(inkOnBg, `${theme.id} ink/bg contrast (${inkOnBg.toFixed(2)})`).toBeGreaterThanOrEqual(7.0);
      expect(mutedOnSurface, `${theme.id} mutedInk/surface contrast (${mutedOnSurface.toFixed(2)})`).toBeGreaterThanOrEqual(4.5);
      expect(mutedOnBg, `${theme.id} mutedInk/bg contrast (${mutedOnBg.toFixed(2)})`).toBeGreaterThanOrEqual(4.5);

      // Dark themes must genuinely have dark surfaces; light themes must genuinely have light surfaces
      const surfaceLum = relativeLuminance(theme.surface);
      if (theme.isDark) {
        expect(surfaceLum, `${theme.id} isDark surface too bright`).toBeLessThan(0.15);
      } else {
        expect(surfaceLum, `${theme.id} light surface too dark`).toBeGreaterThan(0.75);
      }
    }
  });

  it('strictly scopes EVERY header CSS rule to header:not([data-ui-slot="header"]) and enforces zero active backdrop-filter blur in themes.ts', () => {
    const sourcePath = path.resolve(__dirname, '../themes.ts');
    const rawSource = fs.readFileSync(sourcePath, 'utf8');

    // 1. Strip CSS/JS comments and verify ZERO active backdrop-filter blur declarations anywhere in themes.ts
    const withoutComments = rawSource.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(withoutComments).not.toMatch(/backdrop-filter\s*:(?!\s*none\b)/i);
    expect(THEME_OVERRIDE_CSS).not.toMatch(/backdrop-filter/i);

    // 2. Inspect EVERY CSS selector line inside THEME_OVERRIDE_CSS that references `header`
    const cssWithoutComments = THEME_OVERRIDE_CSS.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectorBlocks = cssWithoutComments
      .split('}')
      .map((block) => block.split('{')[0]?.trim() ?? '')
      .filter((sel) => sel.length > 0);

    const headerSelectors: string[] = [];
    const unscopedHeaderSelectors: string[] = [];

    for (const blockSel of selectorBlocks) {
      for (const singleSel of blockSel.split(',').map((s) => s.trim())) {
        // Match standalone `header` tag selector (ignoring `[data-ui-slot="header"]` attribute values)
        const withoutAttrValues = singleSel.replace(/\[[^\]]*\]/g, '');
        if (/\bheader\b/i.test(withoutAttrValues)) {
          headerSelectors.push(singleSel);
          if (!singleSel.includes('header:not([data-ui-slot="header"])')) {
            unscopedHeaderSelectors.push(singleSel);
          }
        }
      }
    }

    expect(headerSelectors.length).toBeGreaterThanOrEqual(15);
    expect(unscopedHeaderSelectors).toEqual([]);
  });

  it('applies CSS custom properties, data-theme/data-theme-mode, and idempotent style injection safely when document is present or absent', () => {
    // SSR / Node safety (no document)
    const ssrTheme = applyThemeToDocument('aurora');
    expect(ssrTheme.id).toBe('aurora');

    // Mocked browser document verification
    const prevDocument = globalThis.document;
    const styleProps = new Map<string, string>();
    const headChildren: Array<{ id: string; textContent: string }> = [];
    const dataset: Record<string, string> = {};
    const bodyStyle: Record<string, string> = {};

    const mockDoc = {
      documentElement: {
        dataset,
        style: {
          colorScheme: '',
          setProperty(k: string, v: string) {
            styleProps.set(k, v);
          },
        },
      },
      body: { style: bodyStyle },
      head: {
        appendChild(el: { id: string; textContent: string }) {
          headChildren.push(el);
          return el;
        },
      },
      getElementById(id: string) {
        return headChildren.find((el) => el.id === id) ?? null;
      },
      createElement(_tag: string) {
        return { id: '', textContent: '' };
      },
    };

    Object.defineProperty(globalThis, 'document', {
      value: mockDoc,
      configurable: true,
      writable: true,
    });

    try {
      applyThemeToDocument('midnight');
      expect(dataset.theme).toBe('midnight');
      expect(dataset.themeMode).toBe('dark');
      expect(mockDoc.documentElement.style.colorScheme).toBe('dark');
      expect(styleProps.get('--theme-bg')).toBe('#18122B');
      expect(styleProps.get('--theme-ink')).toBe('#F8F4FF');
      expect(bodyStyle.color).toBe('#F8F4FF');
      expect(headChildren).toHaveLength(1);

      // Calling again switches cleanly to light theme without duplicating the <style> tag
      applyThemeToDocument('saigon');
      expect(dataset.theme).toBe('saigon');
      expect(dataset.themeMode).toBe('light');
      expect(mockDoc.documentElement.style.colorScheme).toBe('light');
      expect(styleProps.get('--theme-bg')).toBe('#FAF4EC');
      expect(headChildren).toHaveLength(1);
    } finally {
      Object.defineProperty(globalThis, 'document', {
        value: prevDocument,
        configurable: true,
        writable: true,
      });
    }
  });
});
