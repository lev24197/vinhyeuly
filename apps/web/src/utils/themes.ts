import {
  HZS_STORAGE_KEYS,
  readStorageBoolean,
  readStorageString,
  writeStorageBoolean,
  writeStorageString,
} from './studyStorage';

export type StudioThemeId = 'xuan-paper' | 'jade-tea' | 'midnight-ink';
export type HanziFontStyle = 'kaiti' | 'sans';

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
  ink: string;
  mutedInk: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  border: string;
  gridGuide: string;
  toneColors: ToneColorPalette;
}

export const THEME_STORAGE_KEY = HZS_STORAGE_KEYS.THEME;
export const HANZI_FONT_STORAGE_KEY = HZS_STORAGE_KEYS.HANZI_FONT;
export const TONE_COLORS_STORAGE_KEY = HZS_STORAGE_KEYS.TONE_COLORS;

export const THEME_CHANGE_EVENT = 'hzs:theme-change';
export const HANZI_FONT_CHANGE_EVENT = 'hzs:hanzi-font-change';
export const TONE_COLORS_CHANGE_EVENT = 'hzs:tone-colors-change';

const LIGHT_TONE_COLORS: ToneColorPalette = {
  tone1: '#C81E1E',
  tone2: '#B45309',
  tone3: '#047857',
  tone4: '#1D4ED8',
  tone5: '#64748B',
};

const DARK_TONE_COLORS: ToneColorPalette = {
  tone1: '#F87171',
  tone2: '#FBBF24',
  tone3: '#34D399',
  tone4: '#60A5FA',
  tone5: '#94A3B8',
};

export const STUDIO_THEMES: readonly StudioThemeDefinition[] = [
  {
    id: 'xuan-paper',
    name: 'Giấy Tuyên Chỉ',
    shortName: 'Tuyên Chỉ',
    description: 'Nền giấy gạo ấm áp, mực tàu sắc nét & dấu triện son dịu mắt',
    isDark: false,
    bg: '#FBF8F1',
    surface: '#FFFFFF',
    surfaceSubtle: '#F5EFE3',
    ink: '#1C1917',
    mutedInk: '#57534E',
    accent: '#B91C1C',
    accentStrong: '#991B1B',
    accentSoft: 'rgba(185, 28, 28, 0.1)',
    border: '#E5DACB',
    gridGuide: 'rgba(220, 38, 38, 0.28)',
    toneColors: LIGHT_TONE_COLORS,
  },
  {
    id: 'jade-tea',
    name: 'Trà Đạo Xanh Ngọc',
    shortName: 'Trà Ngọc',
    description: 'Sắc men ngọc thanh tịnh, tập trung sâu không mỏi mắt',
    isDark: false,
    bg: '#F3F8F5',
    surface: '#FFFFFF',
    surfaceSubtle: '#E7F2EC',
    ink: '#102A22',
    mutedInk: '#3B5B50',
    accent: '#0F766E',
    accentStrong: '#115E59',
    accentSoft: 'rgba(15, 118, 110, 0.1)',
    border: '#CBE0D7',
    gridGuide: 'rgba(15, 118, 110, 0.26)',
    toneColors: LIGHT_TONE_COLORS,
  },
  {
    id: 'midnight-ink',
    name: 'Đêm Bắc Kinh',
    shortName: 'Đêm Tối',
    description: 'Nền sơn mài tối giảm chói, lý tưởng để ôn tập buổi tối',
    isDark: true,
    bg: '#11141B',
    surface: '#1A1F2B',
    surfaceSubtle: '#222938',
    ink: '#F4F1EA',
    mutedInk: '#B5B0A4',
    accent: '#E56B55',
    accentStrong: '#F59E0B',
    accentSoft: 'rgba(229, 107, 85, 0.16)',
    border: '#2B3345',
    gridGuide: 'rgba(229, 107, 85, 0.3)',
    toneColors: DARK_TONE_COLORS,
  },
] as const;

export function isValidStudioThemeId(value: unknown): value is StudioThemeId {
  return value === 'xuan-paper' || value === 'jade-tea' || value === 'midnight-ink';
}

export function getStudioThemeById(id: StudioThemeId): StudioThemeDefinition {
  return STUDIO_THEMES.find((t) => t.id === id) ?? STUDIO_THEMES[0];
}

export function loadThemeId(): StudioThemeId {
  const raw = readStorageString(THEME_STORAGE_KEY, '');
  return isValidStudioThemeId(raw) ? raw : 'xuan-paper';
}

export function saveThemeId(id: StudioThemeId): void {
  const safe: StudioThemeId = isValidStudioThemeId(id) ? id : 'xuan-paper';
  writeStorageString(THEME_STORAGE_KEY, safe);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<StudioThemeId>(THEME_CHANGE_EVENT, { detail: safe }));
  }
}

export function applyThemeToDocument(id: StudioThemeId): StudioThemeDefinition {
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
  root.style.setProperty('--theme-ink', theme.ink);
  root.style.setProperty('--theme-muted-ink', theme.mutedInk);
  root.style.setProperty('--theme-accent', theme.accent);
  root.style.setProperty('--theme-accent-strong', theme.accentStrong);
  root.style.setProperty('--theme-accent-soft', theme.accentSoft);
  root.style.setProperty('--theme-border', theme.border);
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
  hanziFont: HanziFontStyle;
  toneColorsEnabled: boolean;
} {
  const theme = applyThemeToDocument(loadThemeId());
  const hanziFont = applyHanziFontToDocument(loadHanziFontStyle());
  const toneColorsEnabled = applyToneColorsToDocument(loadToneColorsEnabled());
  return { theme, hanziFont, toneColorsEnabled };
}
