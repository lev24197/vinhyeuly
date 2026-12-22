import {
  HZS_STORAGE_KEYS,
  readStorageBoolean,
  readStorageString,
  writeStorageBoolean,
  writeStorageString,
} from './studyStorage';

export type StudioThemeId = 'light' | 'dark';
export type HanziFontStyle = 'kaiti' | 'sans';
export type FontScaleMode = 'normal' | 'large';

export interface ToneColorPalette {
  tone1: string;
  tone2: string;
  tone3: string;
  tone4: string;
  tone5: string;
}

export interface StudioThemeDefinition {
  id: StudioThemeId;
  name: string;
  shortName: string;
  description: string;
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceSubtle: string;
  surfaceRaised: string;
  ink: string;
  mutedInk: string;
  accent: string;
  accentStrong: string;
  accentInk: string;
  accentSoft: string;
  border: string;
  borderStrong: string;
  sealBg: string;
  sealInk: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  shadowSm: string;
  shadowMd: string;
  gridGuide: string;
  toneColors: ToneColorPalette;
}

export const THEME_STORAGE_KEY = HZS_STORAGE_KEYS.THEME;
export const FONT_SCALE_STORAGE_KEY = HZS_STORAGE_KEYS.FONT_SCALE;
export const HANZI_FONT_STORAGE_KEY = HZS_STORAGE_KEYS.HANZI_FONT;
export const TONE_COLORS_STORAGE_KEY = HZS_STORAGE_KEYS.TONE_COLORS;

export const THEME_CHANGE_EVENT = 'hzs:theme-change';
export const FONT_SCALE_CHANGE_EVENT = 'hzs:font-scale-change';
export const HANZI_FONT_CHANGE_EVENT = 'hzs:hanzi-font-change';
export const TONE_COLORS_CHANGE_EVENT = 'hzs:tone-colors-change';

// All 5 tones hit >= 7.1:1 WCAG AAA on BOTH #FFFFFF surface AND #F2EDE4 subtle well
const LIGHT_TONE_COLORS: ToneColorPalette = {
  tone1: '#991B1B',
  tone2: '#7C3A04',
  tone3: '#08523A',
  tone4: '#1E3A8A',
  tone5: '#3F4754',
};

// All 5 tones hit >= 7.6:1 WCAG AAA on BOTH #1A1F2B surface AND #232938 subtle well
const DARK_TONE_COLORS: ToneColorPalette = {
  tone1: '#FCA5A5',
  tone2: '#FCD34D',
  tone3: '#6EE7B7',
  tone4: '#93C5FD',
  tone5: '#D8E0EB',
};

export const STUDIO_THEMES: readonly StudioThemeDefinition[] = [
  {
    id: 'light',
    name: 'Nền sáng dịu mắt',
    shortName: 'Sáng',
    description: 'Nền kem ấm áp, thẻ trắng rõ nét, đọc lâu không mỏi mắt',
    isDark: false,
    bg: '#FAF8F4',
    surface: '#FFFFFF',
    surfaceSubtle: '#F2EDE4',
    surfaceRaised: '#FFFFFF',
    ink: '#1C1917',
    mutedInk: '#4B443D',
    accent: '#8F1D14',
    accentStrong: '#74150E',
    accentInk: '#FFFFFF',
    accentSoft: '#FBF1EF',
    border: '#E5DDD0',
    borderStrong: '#CBC0AE',
    sealBg: '#8F1D14',
    sealInk: '#FFFDF9',
    success: '#08523A',
    successSoft: '#EEF8F3',
    warning: '#7C3A04',
    warningSoft: '#FDF4E7',
    danger: '#8F1D14',
    dangerSoft: '#FBF1EF',
    shadowSm: '0 1px 2px rgba(28, 25, 23, 0.05)',
    shadowMd: '0 8px 20px -4px rgba(28, 25, 23, 0.09)',
    gridGuide: 'rgba(143, 29, 20, 0.24)',
    toneColors: LIGHT_TONE_COLORS,
  },
  {
    id: 'dark',
    name: 'Nền tối dịu mắt',
    shortName: 'Tối',
    description: 'Nền tối giảm chói, thoải mái học buổi tối',
    isDark: true,
    bg: '#11141B',
    surface: '#1A1F2B',
    surfaceSubtle: '#232938',
    surfaceRaised: '#2A3244',
    ink: '#F5F2EB',
    mutedInk: '#C9C3B6',
    accent: '#FFAB96',
    accentStrong: '#FFC0B0',
    accentInk: '#140D0C',
    accentSoft: '#2B232B',
    border: '#2D3548',
    borderStrong: '#404B66',
    sealBg: '#991B1B',
    sealInk: '#FFFDF9',
    success: '#6EE7B7',
    successSoft: '#152E28',
    warning: '#FCD34D',
    warningSoft: '#2D2618',
    danger: '#FDA4AF',
    dangerSoft: '#301D26',
    shadowSm: '0 1px 2px rgba(0, 0, 0, 0.35)',
    shadowMd: '0 10px 24px -4px rgba(0, 0, 0, 0.48)',
    gridGuide: 'rgba(255, 171, 150, 0.28)',
    toneColors: DARK_TONE_COLORS,
  },
] as const;

export function isValidStudioThemeId(value: unknown): value is StudioThemeId {
  return value === 'light' || value === 'dark';
}

/**
 * Maps current & legacy stored theme IDs cleanly:
 * 'xuan-paper' | 'jade-tea' -> 'light', 'midnight-ink' -> 'dark'.
 */
export function normalizeThemeId(value: unknown): StudioThemeId {
  if (value === 'dark' || value === 'midnight-ink') return 'dark';
  return 'light';
}

export function getStudioThemeById(id: StudioThemeId | string): StudioThemeDefinition {
  const normalized = normalizeThemeId(id);
  return STUDIO_THEMES.find((t) => t.id === normalized) ?? STUDIO_THEMES[0];
}

export function loadThemeId(): StudioThemeId {
  const raw = readStorageString(THEME_STORAGE_KEY, '');
  return normalizeThemeId(raw);
}

export function saveThemeId(id: StudioThemeId | string): void {
  const safe: StudioThemeId = normalizeThemeId(id);
  writeStorageString(THEME_STORAGE_KEY, safe);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<StudioThemeId>(THEME_CHANGE_EVENT, { detail: safe }));
  }
}

export function applyThemeToDocument(id: StudioThemeId | string): StudioThemeDefinition {
  const theme = getStudioThemeById(id);
  if (typeof document === 'undefined' || !document.documentElement) {
    return theme;
  }

  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.dataset.themeMode = theme.isDark ? 'dark' : 'light';
  root.style.setProperty('--theme-bg', theme.bg);
  root.style.setProperty('--theme-surface', theme.surface);
  root.style.setProperty('--theme-surface-subtle', theme.surfaceSubtle);
  root.style.setProperty('--theme-surface-raised', theme.surfaceRaised);
  root.style.setProperty('--theme-ink', theme.ink);
  root.style.setProperty('--theme-muted-ink', theme.mutedInk);
  root.style.setProperty('--theme-accent', theme.accent);
  root.style.setProperty('--theme-accent-strong', theme.accentStrong);
  root.style.setProperty('--theme-accent-ink', theme.accentInk);
  root.style.setProperty('--theme-accent-soft', theme.accentSoft);
  root.style.setProperty('--theme-border', theme.border);
  root.style.setProperty('--theme-border-strong', theme.borderStrong);
  root.style.setProperty('--theme-seal-bg', theme.sealBg);
  root.style.setProperty('--theme-seal-ink', theme.sealInk);
  root.style.setProperty('--theme-success', theme.success);
  root.style.setProperty('--theme-success-soft', theme.successSoft);
  root.style.setProperty('--theme-warning', theme.warning);
  root.style.setProperty('--theme-warning-soft', theme.warningSoft);
  root.style.setProperty('--theme-danger', theme.danger);
  root.style.setProperty('--theme-danger-soft', theme.dangerSoft);
  root.style.setProperty('--theme-shadow-sm', theme.shadowSm);
  root.style.setProperty('--theme-shadow-md', theme.shadowMd);
  root.style.setProperty('--theme-grid-guide', theme.gridGuide);
  root.style.setProperty('--tone-1', theme.toneColors.tone1);
  root.style.setProperty('--tone-2', theme.toneColors.tone2);
  root.style.setProperty('--tone-3', theme.toneColors.tone3);
  root.style.setProperty('--tone-4', theme.toneColors.tone4);
  root.style.setProperty('--tone-5', theme.toneColors.tone5);
  root.style.colorScheme = theme.isDark ? 'dark' : 'light';

  if (document.body) {
    document.body.style.backgroundColor = theme.bg;
    document.body.style.color = theme.ink;
  }

  const metaTheme =
    typeof document.querySelector === 'function'
      ? document.querySelector('meta[name="theme-color"]')
      : null;
  if (metaTheme) {
    metaTheme.setAttribute('content', theme.accent);
  }

  return theme;
}

export function isValidFontScale(value: unknown): value is FontScaleMode {
  return value === 'normal' || value === 'large';
}

export function loadFontScale(): FontScaleMode {
  const raw = readStorageString(FONT_SCALE_STORAGE_KEY, '');
  return isValidFontScale(raw) ? raw : 'normal';
}

export function applyFontScaleToDocument(mode: FontScaleMode): FontScaleMode {
  const safe: FontScaleMode = isValidFontScale(mode) ? mode : 'normal';
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.fontScale = safe;
  }
  return safe;
}

export function saveFontScale(mode: FontScaleMode): FontScaleMode {
  const safe = applyFontScaleToDocument(mode);
  writeStorageString(FONT_SCALE_STORAGE_KEY, safe);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<FontScaleMode>(FONT_SCALE_CHANGE_EVENT, { detail: safe }));
  }
  return safe;
}

export function isValidHanziFontStyle(value: unknown): value is HanziFontStyle {
  return value === 'kaiti' || value === 'sans';
}

export function loadHanziFontStyle(): HanziFontStyle {
  const raw = readStorageString(HANZI_FONT_STORAGE_KEY, '');
  return isValidHanziFontStyle(raw) ? raw : 'kaiti';
}

export function applyHanziFontToDocument(style: HanziFontStyle): HanziFontStyle {
  const safe: HanziFontStyle = isValidHanziFontStyle(style) ? style : 'kaiti';
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.hanziFont = safe;
  }
  return safe;
}

export function saveHanziFontStyle(style: HanziFontStyle): HanziFontStyle {
  const safe = applyHanziFontToDocument(style);
  writeStorageString(HANZI_FONT_STORAGE_KEY, safe);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<HanziFontStyle>(HANZI_FONT_CHANGE_EVENT, { detail: safe }));
  }
  return safe;
}

export function loadToneColorsEnabled(): boolean {
  return readStorageBoolean(TONE_COLORS_STORAGE_KEY, true);
}

export function applyToneColorsToDocument(enabled: boolean): boolean {
  const safe = Boolean(enabled);
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.toneColors = safe ? 'on' : 'off';
  }
  return safe;
}

export function saveToneColorsEnabled(enabled: boolean): boolean {
  const safe = applyToneColorsToDocument(enabled);
  writeStorageBoolean(TONE_COLORS_STORAGE_KEY, safe);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<boolean>(TONE_COLORS_CHANGE_EVENT, { detail: safe }));
  }
  return safe;
}

export function initializeDisplayPreferences(): {
  theme: StudioThemeDefinition;
  fontScale: FontScaleMode;
  hanziFont: HanziFontStyle;
  toneColorsEnabled: boolean;
} {
  const theme = applyThemeToDocument(loadThemeId());
  const fontScale = applyFontScaleToDocument(loadFontScale());
  const hanziFont = applyHanziFontToDocument(loadHanziFontStyle());
  const toneColorsEnabled = applyToneColorsToDocument(loadToneColorsEnabled());
  return { theme, fontScale, hanziFont, toneColorsEnabled };
}
