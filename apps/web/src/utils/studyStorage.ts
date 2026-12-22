export const HZS_STORAGE_KEYS = {
  THEME: 'hzs_theme_v1',
  HANZI_FONT: 'hzs_hanzi_font_v1',
  TONE_COLORS: 'hzs_tone_colors_v1',
  PERF_MODE: 'hzs_perf_mode_v1',
  SOUND_ENABLED: 'hzs_sound_enabled_v1',
  SFX_VOLUME: 'hzs_sfx_vol_v1',
  HAPTICS: 'hzs_haptics_v1',
  TTS_RATE: 'hzs_tts_rate_v1',
  PROGRESS: 'hzs_progress_v1',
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
    const val = storage.getItem(key);
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

export function writeStorageString(key: string, value: string): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return false;
  try {
    storage.setItem(key, value);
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
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
