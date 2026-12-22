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
export const HANZI_FONT_STORAGE_KEY = HZS_STORAGE_KEYS.HANZI_FONT;
export const TONE_COLORS_STORAGE_KEY = HZS_STORAGE_KEYS.TONE_COLORS;

export const THEME_CHANGE_EVENT = 'hzs:theme-change';
export const HANZI_FONT_CHANGE_EVENT = 'hzs:hanzi-font-change';
export const TONE_COLORS_CHANGE_EVENT = 'hzs:tone-colors-change';

const LIGHT_TONE_COLORS: ToneColorPalette = {
  tone1: '#C81E1E',
  tone2: '#9A4B06',
  tone3: '#047857',
  tone4: '#1D4ED8',
  tone5: '#4B5563',
};

const DARK_TONE_COLORS: ToneColorPalette = {
  tone1: '#F87171',
  tone2: '#FBBF24',
  tone3: '#34D399',
  tone4: '#60A5FA',
  tone5: '#CBD5E1',
};

export const STUDIO_THEMES: readonly StudioThemeDefinition[] = [
  {
    id: 'xuan-paper',
    name: 'Giấy Tuyên Chỉ',
    shortName: 'Tuyên Chỉ',
    description: 'Nền giấy gạo ấm áp, mực tàu sắc nét & dấu triện son dịu mắt',
    isDark: false,
    bg: '#F8F4EA',
    surface: '#FFFDFA',
    surfaceSubtle: '#F0E8D8',
    surfaceRaised: '#FFFFFF',
    ink: '#1A1715',
    mutedInk: '#524B44',
    accent: '#A81B1B',
    accentStrong: '#881515',
    accentInk: '#FFFFFF',
    accentSoft: 'rgba(168, 27, 27, 0.09)',
    border: '#E2D6C3',
    borderStrong: '#C9B89E',
    sealBg: '#A81B1B',
    sealInk: '#FFFDF9',
    success: '#0B5D43',
    successSoft: 'rgba(11, 93, 67, 0.10)',
    warning: '#9A4B06',
    warningSoft: 'rgba(154, 75, 6, 0.10)',
    danger: '#A81B1B',
    dangerSoft: 'rgba(168, 27, 27, 0.10)',
    shadowSm: '0 1px 2px rgba(28, 23, 18, 0.05)',
    shadowMd: '0 8px 20px -4px rgba(28, 23, 18, 0.09)',
    gridGuide: 'rgba(168, 27, 27, 0.24)',
    toneColors: LIGHT_TONE_COLORS,
  },
  {
    id: 'jade-tea',
    name: 'Trà Đạo Xanh Ngọc',
    shortName: 'Trà Ngọc',
    description: 'Sắc men ngọc thanh tịnh, tập trung sâu không mỏi mắt',
    isDark: false,
    bg: '#EEF5F1',
    surface: '#FBFDFC',
    surfaceSubtle: '#E2EFE8',
    surfaceRaised: '#FFFFFF',
    ink: '#0E251E',
    mutedInk: '#314F45',
    accent: '#0A6058',
    accentStrong: '#084C46',
    accentInk: '#FFFFFF',
    accentSoft: 'rgba(10, 96, 88, 0.09)',
    border: '#C7DDD2',
    borderStrong: '#9FC4B3',
    sealBg: '#A81B1B',
    sealInk: '#FFFDF9',
    success: '#0B5D43',
    successSoft: 'rgba(11, 93, 67, 0.10)',
    warning: '#9A4B06',
    warningSoft: 'rgba(154, 75, 6, 0.10)',
    danger: '#A81B1B',
    dangerSoft: 'rgba(168, 27, 27, 0.10)',
    shadowSm: '0 1px 2px rgba(14, 37, 30, 0.05)',
    shadowMd: '0 8px 20px -4px rgba(14, 37, 30, 0.09)',
    gridGuide: 'rgba(11, 99, 91, 0.24)',
    toneColors: LIGHT_TONE_COLORS,
  },
  {
    id: 'midnight-ink',
    name: 'Đêm Bắc Kinh',
    shortName: 'Đêm Tối',
    description: 'Nền sơn mài tối giảm chói, lý tưởng để ôn tập buổi tối',
    isDark: true,
    bg: '#0F1218',
    surface: '#171C26',
    surfaceSubtle: '#202736',
    surfaceRaised: '#273042',
    ink: '#F5F2EB',
    mutedInk: '#BEB8AA',
    accent: '#F5917B',
    accentStrong: '#FCA592',
    accentInk: '#140D0C',
    accentSoft: 'rgba(245, 145, 123, 0.14)',
    border: '#2A3346',
    borderStrong: '#3D4963',
    sealBg: '#B91C1C',
    sealInk: '#FFFDF9',
    success: '#4ADE80',
    successSoft: 'rgba(74, 222, 128, 0.14)',
    warning: '#FBBF24',
    warningSoft: 'rgba(251, 191, 36, 0.14)',
    danger: '#FB7185',
    dangerSoft: 'rgba(251, 113, 133, 0.14)',
    shadowSm: '0 1px 2px rgba(0, 0, 0, 0.35)',
    shadowMd: '0 10px 24px -4px rgba(0, 0, 0, 0.48)',
    gridGuide: 'rgba(245, 145, 123, 0.28)',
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
