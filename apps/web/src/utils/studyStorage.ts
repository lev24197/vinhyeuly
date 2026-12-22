export const HZS_STORAGE_KEYS = {
  THEME: 'hzs_theme_v1',
  FONT_SCALE: 'hzs_font_scale_v1',
  HANZI_FONT: 'hzs_hanzi_font_v1',
  TONE_COLORS: 'hzs_tone_colors_v1',
  PERF_MODE: 'hzs_perf_mode_v1',
  SOUND_ENABLED: 'hzs_sound_enabled_v1',
  SFX_VOLUME: 'hzs_sfx_vol_v1',
  HAPTICS: 'hzs_haptics_v1',
  TTS_RATE: 'hzs_tts_rate_v1',
  AUDIO_SPEED: 'hzs_audio_speed_v1',
  PROGRESS: 'hzs_progress_v1',
  DECK60: 'hzs_deck60_v1',
  BOOKMARK: 'hzs_bookmark_v1',
  WELCOME_DISMISSED: 'hzs_welcome_dismissed_v1',
  EXTRA_DONE: 'hzs_extra_done_v1',
  STUDY_DATES: 'hzs_study_dates_v1',
  PLAN30: 'hzs_plan30_v1',
  ANALYTICS: 'hzs_analytics_v1',
  WRITING_STATS: 'hzs_writing_stats_v1',
  TONE_STATS: 'hzs_tone_stats_v1',
  GRAMMAR_STATS: 'hzs_grammar_stats_v1',
  LISTENING_STATS: 'hzs_listening_stats_v1',
  PRACTICE_STATS: 'hzs_practice_stats_v1',
  ANKI_QUEUE: 'hzs_anki_queue_v1',
  PITCH_CALIBRATION: 'hzs_pitch_calibration_v1',
  VOICE_BASELINE: 'hzs_voice_baseline_v1',
} as const;

export type HzsStorageKey = (typeof HZS_STORAGE_KEYS)[keyof typeof HZS_STORAGE_KEYS];

export const ACCOUNT_SCOPE_CHANGE_EVENT = 'hzs:account-scope-change';

/**
 * Keys isolated per signed-in local/cloud account (while global UI/audio/auth keys remain unscoped).
 */
export const USER_SCOPED_STORAGE_KEYS = new Set<string>([
  HZS_STORAGE_KEYS.PROGRESS,
  HZS_STORAGE_KEYS.DECK60,
  HZS_STORAGE_KEYS.BOOKMARK,
  HZS_STORAGE_KEYS.WELCOME_DISMISSED,
  HZS_STORAGE_KEYS.EXTRA_DONE,
  HZS_STORAGE_KEYS.STUDY_DATES,
  HZS_STORAGE_KEYS.PLAN30,
  HZS_STORAGE_KEYS.ANALYTICS,
  HZS_STORAGE_KEYS.WRITING_STATS,
  HZS_STORAGE_KEYS.TONE_STATS,
  HZS_STORAGE_KEYS.GRAMMAR_STATS,
  HZS_STORAGE_KEYS.LISTENING_STATS,
  HZS_STORAGE_KEYS.PRACTICE_STATS,
  HZS_STORAGE_KEYS.ANKI_QUEUE,
  HZS_STORAGE_KEYS.PITCH_CALIBRATION,
  HZS_STORAGE_KEYS.VOICE_BASELINE,
]);

let activeAccountScope: string | null = null;

function sanitizeAccountScope(userId: string | null): string | null {
  if (typeof userId !== 'string') return null;
  const cleaned = userId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.length > 0 ? cleaned : null;
}

export function getActiveAccountScope(): string | null {
  return activeAccountScope;
}

export function setActiveAccountScope(userId: string | null): string | null {
  const next = sanitizeAccountScope(userId);
  const changed = next !== activeAccountScope;
  activeAccountScope = next;
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ userId: string | null }>(ACCOUNT_SCOPE_CHANGE_EVENT, {
        detail: { userId: next },
      })
    );
  }
  return activeAccountScope;
}

/**
 * Resolves a logical storage key to an isolated per-account key when signed in,
 * while keeping global keys (`hzs_accounts_v1`, `hzs_session_v1`, `hzs_theme_v1`, etc.) unscoped.
 */
export function resolveScopedKey(key: string, scopeOverride?: string | null): string {
  if (!key || key.startsWith('hzs_u_')) return key;
  if (!USER_SCOPED_STORAGE_KEYS.has(key)) return key;
  const scope =
    scopeOverride !== undefined ? sanitizeAccountScope(scopeOverride) : activeAccountScope;
  if (!scope) return key;
  const suffix = key.startsWith('hzs_') ? key.slice(4) : key;
  return `hzs_u_${scope}_${suffix}`;
}

export function getLocalStorageSafe(): Storage | null {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore Safari Private Mode or sandboxed iframe storage errors
  }
  return null;
}

export function getSessionStorageSafe(): Storage | null {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'sessionStorage' in globalThis &&
      globalThis.sessionStorage
    ) {
      return globalThis.sessionStorage;
    }
  } catch {
    // Ignore Safari Private Mode or sandboxed iframe storage errors
  }
  return null;
}

export function readStorageString(key: string, fallback = ''): string {
  const storage = getLocalStorageSafe();
  if (!storage) return fallback;
  try {
    const val = storage.getItem(resolveScopedKey(key));
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

export function writeStorageString(key: string, value: string): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return false;
  try {
    storage.setItem(resolveScopedKey(key), value);
    return true;
  } catch {
    return false;
  }
}

export function readStorageBoolean(key: string, fallback: boolean): boolean {
  const raw = readStorageString(key, '');
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return fallback;
}

export function writeStorageBoolean(key: string, value: boolean): boolean {
  return writeStorageString(key, String(Boolean(value)));
}

export function readStorageNumber(key: string, fallback: number): number {
  const raw = readStorageString(key, '');
  if (raw === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function writeStorageNumber(key: string, value: number): boolean {
  if (!Number.isFinite(value)) return false;
  return writeStorageString(key, String(value));
}

export function readStorageJson<T>(key: string, fallback: T): T {
  const raw = readStorageString(key, '');
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorageJson<T>(key: string, value: T): boolean {
  try {
    return writeStorageString(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

export function removeStorageKey(key: string): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return false;
  try {
    storage.removeItem(resolveScopedKey(key));
    return true;
  } catch {
    return false;
  }
}
