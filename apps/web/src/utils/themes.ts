export type CoupleThemeId =
  | 'peach'
  | 'midnight'
  | 'ocean'
  | 'matcha'
  | 'sunset'
  | 'aurora'
  | 'lavender'
  | 'saigon';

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
    shortName: 'Đào',
    emoji: '🍑',
    description: 'Kem ấm áp & hồng san hô ngọt ngào',
    isDark: false,
    bg: '#FFF8F3',
    surface: '#FFFFFF',
    ink: '#2D1B2E',
    mutedInk: '#5A465C',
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
    ink: '#133022',
    mutedInk: '#355442',
    accentFrom: '#10B981',
    accentTo: '#84CC16',
    border: '#BBF7D0',
    glassBg: 'rgba(244, 250, 245, 0.78)',
    glassBorder: 'rgba(167, 243, 208, 0.8)',
    accentGlow: 'rgba(16, 185, 129, 0.34)',
    cardSurface: 'rgba(255, 255, 255, 0.94)',
    bodyGradient:
      'radial-gradient(circle at 12% 10%, rgba(52, 211, 153, 0.2), transparent 38%), radial-gradient(circle at 88% 12%, rgba(163, 230, 53, 0.2), transparent 40%), radial-gradient(circle at 50% 100%, rgba(187, 247, 208, 0.35), transparent 52%), #F4FAF5',
  },
  {
    id: 'sunset',
    name: 'Hoàng Hôn Đà Lạt',
    shortName: 'Hoàng Hôn',
    emoji: '🌅',
    description: 'Nắng chiều mơ mộng & cam san hô ấm áp',
    isDark: false,
    bg: '#FFF7ED',
    surface: '#FFFFFF',
    ink: '#2E1610',
    mutedInk: '#6B3E2E',
    accentFrom: '#EA580C',
    accentTo: '#E11D48',
    border: '#FED7AA',
    glassBg: 'rgba(255, 247, 237, 0.78)',
    glassBorder: 'rgba(253, 186, 116, 0.8)',
    accentGlow: 'rgba(234, 88, 12, 0.36)',
    cardSurface: 'rgba(255, 255, 255, 0.94)',
    bodyGradient:
      'radial-gradient(circle at 12% 10%, rgba(251, 146, 60, 0.24), transparent 38%), radial-gradient(circle at 88% 12%, rgba(244, 63, 94, 0.2), transparent 40%), radial-gradient(circle at 50% 100%, rgba(254, 215, 170, 0.42), transparent 52%), #FFF7ED',
  },
  {
    id: 'aurora',
    name: 'Cực Quang Bắc Cực',
    shortName: 'Cực Quang',
    emoji: '🌌',
    description: 'Đêm xanh băng giá & dải sáng ngọc lục bảo',
    isDark: true,
    bg: '#081B26',
    surface: '#0F2A3A',
    ink: '#F0FDFA',
    mutedInk: '#99F6E4',
    accentFrom: '#06B6D4',
    accentTo: '#10B981',
    border: '#1E4E63',
    glassBg: 'rgba(15, 42, 58, 0.8)',
    glassBorder: 'rgba(56, 189, 248, 0.36)',
    accentGlow: 'rgba(6, 182, 212, 0.42)',
    cardSurface: 'rgba(15, 42, 58, 0.94)',
    bodyGradient:
      'radial-gradient(circle at 14% 12%, rgba(6, 182, 212, 0.24), transparent 40%), radial-gradient(circle at 86% 16%, rgba(16, 185, 129, 0.22), transparent 42%), radial-gradient(circle at 50% 100%, rgba(139, 92, 246, 0.2), transparent 55%), #081B26',
  },
  {
    id: 'lavender',
    name: 'Oải Hương Mộng Mơ',
    shortName: 'Oải Hương',
    emoji: '💜',
    description: 'Tím phấn dịu êm & hương hoa lãng mạn',
    isDark: false,
    bg: '#F7F3FF',
    surface: '#FFFFFF',
    ink: '#211138',
    mutedInk: '#4C3370',
    accentFrom: '#7C3AED',
    accentTo: '#DB2777',
    border: '#DDD6FE',
    glassBg: 'rgba(247, 243, 255, 0.8)',
    glassBorder: 'rgba(196, 181, 253, 0.82)',
    accentGlow: 'rgba(124, 58, 237, 0.34)',
    cardSurface: 'rgba(255, 255, 255, 0.94)',
    bodyGradient:
      'radial-gradient(circle at 12% 10%, rgba(167, 139, 250, 0.24), transparent 38%), radial-gradient(circle at 88% 12%, rgba(244, 114, 182, 0.2), transparent 40%), radial-gradient(circle at 50% 100%, rgba(221, 214, 254, 0.42), transparent 52%), #F7F3FF',
  },
  {
    id: 'saigon',
    name: 'Cà Phê Sữa Đá',
    shortName: 'Sài Gòn',
    emoji: '☕',
    description: 'Kem sữa ấm áp & hương cà phê rang Sài Gòn',
    isDark: false,
    bg: '#FAF4EC',
    surface: '#FFFFFF',
    ink: '#24140B',
    mutedInk: '#6D4428',
    accentFrom: '#D97706',
    accentTo: '#B45309',
    border: '#E7D5BE',
    glassBg: 'rgba(250, 244, 236, 0.82)',
    glassBorder: 'rgba(217, 179, 130, 0.78)',
    accentGlow: 'rgba(217, 119, 6, 0.34)',
    cardSurface: 'rgba(255, 255, 255, 0.95)',
    bodyGradient:
      'radial-gradient(circle at 12% 10%, rgba(217, 119, 6, 0.18), transparent 38%), radial-gradient(circle at 88% 12%, rgba(180, 83, 9, 0.16), transparent 40%), radial-gradient(circle at 50% 100%, rgba(231, 213, 190, 0.46), transparent 52%), #FAF4EC',
  },
] as const;

export function isValidCoupleThemeId(value: unknown): value is CoupleThemeId {
  return (
    value === 'peach' ||
    value === 'midnight' ||
    value === 'ocean' ||
    value === 'matcha' ||
    value === 'sunset' ||
    value === 'aurora' ||
    value === 'lavender' ||
    value === 'saigon'
  );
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

export const THEME_OVERRIDE_CSS = `
    html[data-theme="midnight"] body {
      color: #F8F4FF;
    }
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) {
      background-color: rgba(24, 18, 43, 0.88) !important;
      border-color: rgba(192, 132, 252, 0.28) !important;
      color: #F8F4FF;
    }
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) .text-\\[\\#2D1B2E\\]:not(.bg-white):not([role="listbox"] *) {
      color: #F8F4FF !important;
    }
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) button.bg-white:not([role="option"]),
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) button.bg-white:not([role="option"]) .text-\\[\\#2D1B2E\\] {
      color: #2D1B2E !important;
    }
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) [role="listbox"] {
      background-color: #251C3D !important;
      border-color: rgba(192, 132, 252, 0.45) !important;
      color: #F8F4FF !important;
    }
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"] {
      background-color: transparent !important;
      color: #F8F4FF !important;
    }
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"][aria-selected="true"] {
      background-color: rgba(192, 132, 252, 0.22) !important;
      border-color: rgba(244, 114, 182, 0.65) !important;
    }
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"]:hover {
      background-color: rgba(255, 255, 255, 0.08) !important;
    }
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"] .text-\\[\\#2D1B2E\\] {
      color: #F8F4FF !important;
    }
    html[data-theme="midnight"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"] .text-slate-500 {
      color: #C4B5FD !important;
    }

    /* Aurora Dark Theme — WCAG AAA Contrast Parity */
    html[data-theme="aurora"] body {
      color: #F0FDFA;
    }
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) {
      background-color: rgba(8, 27, 38, 0.9) !important;
      border-color: rgba(56, 189, 248, 0.3) !important;
      color: #F0FDFA;
    }
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) .text-\\[\\#2D1B2E\\]:not(.bg-white):not([role="listbox"] *) {
      color: #F0FDFA !important;
    }
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) button.bg-white:not([role="option"]),
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) button.bg-white:not([role="option"]) .text-\\[\\#2D1B2E\\] {
      color: #081B26 !important;
    }
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) [role="listbox"] {
      background-color: #0F2A3A !important;
      border-color: rgba(56, 189, 248, 0.45) !important;
      color: #F0FDFA !important;
    }
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"] {
      background-color: transparent !important;
      color: #F0FDFA !important;
    }
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"][aria-selected="true"] {
      background-color: rgba(6, 182, 212, 0.24) !important;
      border-color: rgba(16, 185, 129, 0.72) !important;
    }
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"]:hover {
      background-color: rgba(255, 255, 255, 0.08) !important;
    }
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"] .text-\\[\\#2D1B2E\\] {
      color: #F0FDFA !important;
    }
    html[data-theme="aurora"] header:not([data-ui-slot="header"]) [role="listbox"] button[role="option"] .text-slate-500 {
      color: #99F6E4 !important;
    }
    html[data-perf-mode="smooth"][data-theme="aurora"] .glass-panel-v3 {
      background: rgba(15, 42, 58, 0.95);
      box-shadow:
        inset 0 1px 0 rgba(153, 246, 228, 0.16),
        0 10px 24px rgba(0, 0, 0, 0.36);
    }

    html[data-theme="ocean"] header:not([data-ui-slot="header"]) {
      background-color: rgba(240, 249, 255, 0.88) !important;
      border-color: rgba(14, 165, 233, 0.25) !important;
    }
    html[data-theme="matcha"] header:not([data-ui-slot="header"]) {
      background-color: rgba(244, 250, 245, 0.88) !important;
      border-color: rgba(16, 185, 129, 0.25) !important;
    }
    html[data-theme="sunset"] header:not([data-ui-slot="header"]) {
      background-color: rgba(255, 247, 237, 0.9) !important;
      border-color: rgba(234, 88, 12, 0.26) !important;
    }
    html[data-theme="lavender"] header:not([data-ui-slot="header"]) {
      background-color: rgba(247, 243, 255, 0.9) !important;
      border-color: rgba(124, 58, 237, 0.26) !important;
    }
    html[data-theme="saigon"] header:not([data-ui-slot="header"]) {
      background-color: rgba(250, 244, 236, 0.92) !important;
      border-color: rgba(180, 83, 9, 0.26) !important;
    }
  `;

function ensureThemeOverrideStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(THEME_STYLE_ELEMENT_ID)) return;

  const style = document.createElement('style');
  style.id = THEME_STYLE_ELEMENT_ID;
  style.textContent = THEME_OVERRIDE_CSS;
  document.head.appendChild(style);
}

/**
 * Applies the selected CoupleTheme to `document.documentElement` (`data-theme`, `data-theme-mode` + CSS custom properties)
 * and gently updates `document.body` background without breaking existing Tailwind game components.
 */
export function applyThemeToDocument(id: CoupleThemeId): CoupleThemeDefinition {
  const theme = getCoupleThemeById(id);
  if (typeof document === 'undefined') {
    return theme;
  }

  ensureThemeOverrideStyles();

  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.dataset.themeMode = theme.isDark ? 'dark' : 'light';
  root.style.setProperty('--theme-bg', theme.bg);
  root.style.setProperty('--theme-surface', theme.surface);
  root.style.setProperty('--theme-ink', theme.ink);
  root.style.setProperty('--theme-muted-ink', theme.mutedInk);
  root.style.setProperty('--theme-accent-from', theme.accentFrom);
  root.style.setProperty('--theme-accent-to', theme.accentTo);
  root.style.setProperty('--theme-border', theme.border);
  root.style.setProperty('--bg-main', theme.bg);
  root.style.setProperty('--bg-card', theme.surface);
  root.style.setProperty('--text-main', theme.ink);
  root.style.setProperty('--text-muted', theme.mutedInk);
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
