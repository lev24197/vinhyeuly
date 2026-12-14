export type CoupleThemeId = 'peach' | 'midnight' | 'ocean' | 'matcha';

export interface CoupleThemeDefinition {
  id: CoupleThemeId;
  name: string;
  shortName: string;
  emoji: string;
  description: string;
  isDark: boolean;
  bg: string;
  surface: string;
  ink: string;
  mutedInk: string;
  accentFrom: string;
  accentTo: string;
  border: string;
  glassBg: string;
  glassBorder: string;
  accentGlow: string;
  cardSurface: string;
  bodyGradient: string;
}

export const THEME_STORAGE_KEY = 'gg2d_couple_theme_v1';

export const COUPLE_THEMES: readonly CoupleThemeDefinition[] = [
  {
    id: 'peach',
    name: 'Hồng Đào Lãng Mạn',
    shortName: 'Hồng Đào',
    emoji: '🌸',
    description: 'Kem ấm áp & hồng san hô ngọt ngào',
    isDark: false,
    bg: '#FFF8F3',
    surface: '#FFFFFF',
    ink: '#2D1B2E',
    mutedInk: '#64748B',
    accentFrom: '#FF6B8B',
    accentTo: '#FF9A76',
    border: '#FECDD3',
    glassBg: 'rgba(255, 255, 255, 0.74)',
    glassBorder: 'rgba(254, 205, 211, 0.8)',
    accentGlow: 'rgba(255, 107, 139, 0.36)',
    cardSurface: 'rgba(255, 255, 255, 0.92)',
    bodyGradient:
      'radial-gradient(circle at 12% 10%, rgba(255, 182, 193, 0.25), transparent 36%), radial-gradient(circle at 88% 12%, rgba(255, 209, 179, 0.28), transparent 38%), radial-gradient(circle at 50% 100%, rgba(255, 228, 232, 0.35), transparent 50%), #FFF8F3',
  },
  {
    id: 'midnight',
    name: 'Đêm Sao Tím',
    shortName: 'Đêm Tím',
    emoji: '🌙',
    description: 'Hoàng hôn tím dịu & ánh sao lấp lánh',
    isDark: true,
    bg: '#18122B',
    surface: '#251D3D',
    ink: '#F8F4FF',
    mutedInk: '#C4B5FD',
    accentFrom: '#C084FC',
    accentTo: '#F472B6',
    border: '#4C3A72',
    glassBg: 'rgba(37, 29, 61, 0.76)',
    glassBorder: 'rgba(192, 132, 252, 0.36)',
    accentGlow: 'rgba(192, 132, 252, 0.42)',
    cardSurface: 'rgba(37, 29, 61, 0.9)',
    bodyGradient:
      'radial-gradient(circle at 14% 12%, rgba(192, 132, 252, 0.24), transparent 38%), radial-gradient(circle at 86% 16%, rgba(244, 114, 182, 0.22), transparent 40%), radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.2), transparent 55%), #18122B',
  },
  {
    id: 'ocean',
    name: 'Biển Xanh Phú Quốc',
    shortName: 'Biển Xanh',
    emoji: '🌊',
    description: 'Trời xanh gió mát & ngọc lam tươi sáng',
    isDark: false,
    bg: '#F0F9FF',
    surface: '#FFFFFF',
    ink: '#0F2942',
    mutedInk: '#475569',
    accentFrom: '#0EA5E9',
    accentTo: '#14B8A6',
    border: '#BAE6FD',
    glassBg: 'rgba(240, 249, 255, 0.76)',
    glassBorder: 'rgba(125, 211, 252, 0.7)',
    accentGlow: 'rgba(14, 165, 233, 0.34)',
    cardSurface: 'rgba(255, 255, 255, 0.93)',
    bodyGradient:
      'radial-gradient(circle at 12% 10%, rgba(56, 189, 248, 0.22), transparent 38%), radial-gradient(circle at 88% 12%, rgba(45, 212, 191, 0.22), transparent 40%), radial-gradient(circle at 50% 100%, rgba(186, 230, 253, 0.35), transparent 52%), #F0F9FF',
  },
  {
    id: 'matcha',
    name: 'Matcha Kem Sữa',
    shortName: 'Matcha',
    emoji: '🍵',
    description: 'Trà xanh dịu mắt & kem sữa nhẹ nhàng',
    isDark: false,
    bg: '#F4FAF5',
    surface: '#FFFFFF',
    ink: '#1A2E22',
    mutedInk: '#4B6355',
    accentFrom: '#10B981',
    accentTo: '#84CC16',
    border: '#BBF7D0',
    glassBg: 'rgba(244, 250, 245, 0.76)',
    glassBorder: 'rgba(167, 243, 208, 0.78)',
    accentGlow: 'rgba(16, 185, 129, 0.34)',
    cardSurface: 'rgba(255, 255, 255, 0.93)',
    bodyGradient:
      'radial-gradient(circle at 12% 10%, rgba(52, 211, 153, 0.2), transparent 38%), radial-gradient(circle at 88% 12%, rgba(163, 230, 53, 0.2), transparent 40%), radial-gradient(circle at 50% 100%, rgba(187, 247, 208, 0.35), transparent 52%), #F4FAF5',
  },
] as const;

export function isValidCoupleThemeId(value: unknown): value is CoupleThemeId {
  return value === 'peach' || value === 'midnight' || value === 'ocean' || value === 'matcha';
}

export function getCoupleThemeById(id: CoupleThemeId): CoupleThemeDefinition {
  return COUPLE_THEMES.find((t) => t.id === id) ?? COUPLE_THEMES[0];
}

export function loadThemeId(): CoupleThemeId {
  try {
    if (typeof localStorage === 'undefined') return 'peach';
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return isValidCoupleThemeId(raw) ? raw : 'peach';
  } catch {
    return 'peach';
  }
}

export function saveThemeId(id: CoupleThemeId): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

const THEME_STYLE_ELEMENT_ID = 'gg2d-couple-theme-overrides';

function ensureThemeOverrideStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(THEME_STYLE_ELEMENT_ID)) return;

  const style = document.createElement('style');
  style.id = THEME_STYLE_ELEMENT_ID;
  style.textContent = `
    html[data-theme="midnight"] body {
      color: #F8F4FF;
    }
    html[data-theme="midnight"] header {
      background-color: rgba(24, 18, 43, 0.88) !important;
      border-color: rgba(192, 132, 252, 0.28) !important;
      color: #F8F4FF;
    }
    html[data-theme="midnight"] header .text-\\[\\#2D1B2E\\]:not(.bg-white):not([role="listbox"] *) {
      color: #F8F4FF !important;
    }
    html[data-theme="midnight"] header button.bg-white:not([role="option"]),
    html[data-theme="midnight"] header button.bg-white:not([role="option"]) .text-\\[\\#2D1B2E\\] {
      color: #2D1B2E !important;
    }
    html[data-theme="midnight"] header [role="listbox"] {
      background-color: #251C3D !important;
      border-color: rgba(192, 132, 252, 0.45) !important;
      color: #F8F4FF !important;
    }
    html[data-theme="midnight"] header [role="listbox"] button[role="option"] {
      background-color: transparent !important;
      color: #F8F4FF !important;
    }
    html[data-theme="midnight"] header [role="listbox"] button[role="option"][aria-selected="true"] {
      background-color: rgba(192, 132, 252, 0.22) !important;
      border-color: rgba(244, 114, 182, 0.65) !important;
    }
    html[data-theme="midnight"] header [role="listbox"] button[role="option"]:hover {
      background-color: rgba(255, 255, 255, 0.08) !important;
    }
    html[data-theme="midnight"] header [role="listbox"] button[role="option"] .text-\\[\\#2D1B2E\\] {
      color: #F8F4FF !important;
    }
    html[data-theme="midnight"] header [role="listbox"] button[role="option"] .text-slate-500 {
      color: #C4B5FD !important;
    }
    html[data-theme="ocean"] header {
      background-color: rgba(240, 249, 255, 0.88) !important;
      border-color: rgba(14, 165, 233, 0.25) !important;
    }
    html[data-theme="matcha"] header {
      background-color: rgba(244, 250, 245, 0.88) !important;
      border-color: rgba(16, 185, 129, 0.25) !important;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Applies the selected CoupleTheme to `document.documentElement` (`data-theme` + CSS custom properties)
 * and gently updates `document.body` background without breaking existing Tailwind game components.
 */
export function applyThemeToDocument(id: CoupleThemeId): CoupleThemeDefinition {
  const theme = getCoupleThemeById(id);
  if (typeof document === 'undefined') {
    return theme;
  }

  ensureThemeOverrideStyles();

  const root = document.documentElement;
  root.setAttribute('data-theme', theme.id);
  root.style.setProperty('--theme-bg', theme.bg);
  root.style.setProperty('--theme-surface', theme.surface);
  root.style.setProperty('--theme-ink', theme.ink);
  root.style.setProperty('--theme-muted-ink', theme.mutedInk);
  root.style.setProperty('--theme-accent-from', theme.accentFrom);
  root.style.setProperty('--theme-accent-to', theme.accentTo);
  root.style.setProperty('--theme-border', theme.border);
  root.style.setProperty('--glass-bg', theme.glassBg);
  root.style.setProperty('--glass-border', theme.glassBorder);
  root.style.setProperty('--accent-glow', theme.accentGlow);
  root.style.setProperty('--card-surface', theme.cardSurface);
  root.style.colorScheme = theme.isDark ? 'dark' : 'light';

  if (document.body) {
    document.body.style.background = theme.bodyGradient;
    document.body.style.color = theme.ink;
  }

  return theme;
}
