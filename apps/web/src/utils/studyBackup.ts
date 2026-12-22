import { toLocalDateKey } from '@mandarin-studio/shared/deck60/summaries';
import { applyPerfModeToDocument, normalizePerfSetting } from './perfProfile';
import { soundManager } from './sound';
import { getLocalStorageSafe, HZS_STORAGE_KEYS, resolveScopedKey } from './studyStorage';
import {
  applyFontScaleToDocument,
  applyHanziFontToDocument,
  applyThemeToDocument,
  applyToneColorsToDocument,
  isValidFontScale,
  isValidHanziFontStyle,
  normalizeThemeId,
} from './themes';

export const STUDY_BACKUP_VERSION = 1 as const;
export const STUDY_BACKUP_APP_ID = 'hanzi-studio' as const;
export const STUDY_BACKUP_RESTORED_EVENT = 'hzs:study-backup-restored';

export type StudyBackupImportMode = 'replace' | 'merge';

/**
 * Curated allowlist of portable `hzs_*` localStorage keys exported & restored across devices.
 */
export const STUDY_BACKUP_KEYS = [
  HZS_STORAGE_KEYS.THEME,
  HZS_STORAGE_KEYS.FONT_SCALE,
  HZS_STORAGE_KEYS.HANZI_FONT,
  HZS_STORAGE_KEYS.TONE_COLORS,
  HZS_STORAGE_KEYS.PERF_MODE,
  HZS_STORAGE_KEYS.SOUND_ENABLED,
  HZS_STORAGE_KEYS.SFX_VOLUME,
  HZS_STORAGE_KEYS.HAPTICS,
  HZS_STORAGE_KEYS.TTS_RATE,
  HZS_STORAGE_KEYS.PROGRESS,
  HZS_STORAGE_KEYS.DECK60,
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
] as const;

export type StudyBackupKey = (typeof STUDY_BACKUP_KEYS)[number];

const ALLOWED_BACKUP_KEY_SET = new Set<string>(STUDY_BACKUP_KEYS);

const MERGEABLE_JSON_KEYS = new Set<string>([
  HZS_STORAGE_KEYS.PROGRESS,
  HZS_STORAGE_KEYS.DECK60,
  HZS_STORAGE_KEYS.PLAN30,
  HZS_STORAGE_KEYS.ANALYTICS,
  HZS_STORAGE_KEYS.WRITING_STATS,
  HZS_STORAGE_KEYS.TONE_STATS,
  HZS_STORAGE_KEYS.GRAMMAR_STATS,
  HZS_STORAGE_KEYS.LISTENING_STATS,
  HZS_STORAGE_KEYS.PRACTICE_STATS,
  HZS_STORAGE_KEYS.ANKI_QUEUE,
]);

const REFRESH_EVENTS_ON_RESTORE = [
  STUDY_BACKUP_RESTORED_EVENT,
  'hzs:theme-change',
  'hzs:hanzi-font-change',
  'hzs:tone-colors-change',
  'hzs:perf-mode-change',
  'hzs:audio-settings-change',
  'hzs:progress-change',
  'hzs:deck60-change',
  'hzs:plan30-change',
  'hzs:analytics-change',
] as const;

export interface StudyBackupPayload {
  app: typeof STUDY_BACKUP_APP_ID;
  version: typeof STUDY_BACKUP_VERSION;
  exportedAt: string;
  entries: Partial<Record<StudyBackupKey, string>>;
}

export interface ParsedStudyBackupResult {
  ok: boolean;
  payload?: StudyBackupPayload;
  entries?: Partial<Record<StudyBackupKey, string>>;
  ignoredKeys?: number;
  error?: string;
}

export interface ImportStudyBackupResult {
  ok: boolean;
  mode: StudyBackupImportMode;
  restoredKeys: number;
  mergedKeys: number;
  error?: string;
}

const MAX_VALUE_CHARS = 300_000;

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Recursively merges two JSON values for `merge` restore mode:
 * - Arrays of primitives are union-deduplicated (preserving order).
 * - Plain objects are merged recursively; numeric mastery/best-score fields take `Math.max`.
 * - Other primitives prefer the incoming value.
 */
function mergeJsonValues(existing: unknown, incoming: unknown): unknown {
  if (Array.isArray(existing) && Array.isArray(incoming)) {
    const out = [...existing];
    for (const item of incoming) {
      const isPrimitive =
        typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean';
      if (isPrimitive) {
        if (!out.includes(item)) out.push(item);
      } else if (isPlainObject(item) && typeof item.id === 'string') {
        if (!out.some((existingItem) => isPlainObject(existingItem) && existingItem.id === item.id)) {
          out.push(item);
        }
      } else {
        out.push(item);
      }
    }
    return out;
  }

  if (isPlainObject(existing) && isPlainObject(incoming)) {
    const merged: Record<string, unknown> = { ...existing };
    for (const [k, inVal] of Object.entries(incoming)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (!(k in merged)) {
        merged[k] = inVal;
      } else {
        const curVal = merged[k];
        if (typeof curVal === 'number' && typeof inVal === 'number') {
          merged[k] = Math.max(curVal, inVal);
        } else if (
          (isPlainObject(curVal) && isPlainObject(inVal)) ||
          (Array.isArray(curVal) && Array.isArray(inVal))
        ) {
          merged[k] = mergeJsonValues(curVal, inVal);
        } else {
          merged[k] = inVal;
        }
      }
    }
    return merged;
  }

  return incoming;
}

export function exportStudyBackupJson(): string {
  const entries: Partial<Record<StudyBackupKey, string>> = {};
  const storage = getLocalStorageSafe();

  if (storage) {
    for (const key of STUDY_BACKUP_KEYS) {
      try {
        const value = storage.getItem(resolveScopedKey(key));
        if (typeof value === 'string') {
          entries[key] = value;
        }
      } catch {
        // Skip unreadable keys gracefully
      }
    }
  }

  const payload: StudyBackupPayload = {
    app: STUDY_BACKUP_APP_ID,
    version: STUDY_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    entries,
  };

  return JSON.stringify(payload, null, 2);
}

export function parseStudyBackupJson(raw: string): ParsedStudyBackupResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, error: 'File sao lưu trống hoặc không hợp lệ.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'File JSON bị lỗi cú pháp, không thể đọc dữ liệu.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Cấu trúc file sao lưu không hợp lệ.' };
  }

  if (parsed.version !== STUDY_BACKUP_VERSION) {
    return { ok: false, error: 'Phiên bản file sao lưu không được hỗ trợ.' };
  }

  if (parsed.app !== STUDY_BACKUP_APP_ID) {
    return { ok: false, error: 'File này không thuộc Hán Ngữ Studio.' };
  }

  if (!isPlainObject(parsed.entries)) {
    return { ok: false, error: 'Thiếu danh sách dữ liệu sao lưu (entries).' };
  }

  const cleanEntries: Partial<Record<StudyBackupKey, string>> = {};
  let ignoredKeys = 0;

  for (const [key, value] of Object.entries(parsed.entries)) {
    if (!ALLOWED_BACKUP_KEY_SET.has(key)) {
      ignoredKeys++;
      continue;
    }
    if (typeof value !== 'string' || value.length > MAX_VALUE_CHARS) {
      ignoredKeys++;
      continue;
    }
    cleanEntries[key as StudyBackupKey] = value;
  }

  const payload: StudyBackupPayload = {
    app: STUDY_BACKUP_APP_ID,
    version: STUDY_BACKUP_VERSION,
    exportedAt:
      typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    entries: cleanEntries,
  };

  return {
    ok: true,
    payload,
    entries: cleanEntries,
    ignoredKeys,
  };
}

export function importStudyBackupJson(
  raw: string,
  mode: StudyBackupImportMode = 'replace'
): ImportStudyBackupResult {
  const parsed = parseStudyBackupJson(raw);
  if (!parsed.ok || !parsed.entries) {
    return {
      ok: false,
      mode,
      restoredKeys: 0,
      mergedKeys: 0,
      error: parsed.error ?? 'Không thể khôi phục file sao lưu.',
    };
  }

  const storage = getLocalStorageSafe();
  if (!storage) {
    return {
      ok: false,
      mode,
      restoredKeys: 0,
      mergedKeys: 0,
      error: 'Trình duyệt không hỗ trợ lưu trữ cục bộ.',
    };
  }

  let restoredKeys = 0;
  let mergedKeys = 0;

  if (mode === 'replace') {
    for (const key of STUDY_BACKUP_KEYS) {
      if (!(key in parsed.entries)) {
        try {
          storage.removeItem(resolveScopedKey(key));
        } catch {
          // ignore
        }
      }
    }
  }

  for (const [key, incomingValue] of Object.entries(parsed.entries)) {
    if (typeof incomingValue !== 'string') continue;

    const scopedKey = resolveScopedKey(key);
    let finalValue = incomingValue;
    if (mode === 'merge' && MERGEABLE_JSON_KEYS.has(key)) {
      try {
        const existingRaw = storage.getItem(scopedKey);
        if (existingRaw) {
          const existingJson: unknown = JSON.parse(existingRaw);
          const incomingJson: unknown = JSON.parse(incomingValue);
          finalValue = JSON.stringify(mergeJsonValues(existingJson, incomingJson));
          mergedKeys++;
        }
      } catch {
        // Fallback to incomingValue if existing data is malformed
      }
    }

    try {
      storage.setItem(scopedKey, finalValue);
      restoredKeys++;
    } catch {
      // Ignore single-key quota errors
    }
  }

  // Apply restored visual, audio & perf preferences immediately
  const restoredTheme = parsed.entries[HZS_STORAGE_KEYS.THEME];
  if (typeof restoredTheme === 'string' && restoredTheme.length > 0) {
    applyThemeToDocument(normalizeThemeId(restoredTheme));
  }
  const restoredFontScale = parsed.entries[HZS_STORAGE_KEYS.FONT_SCALE];
  if (isValidFontScale(restoredFontScale)) {
    applyFontScaleToDocument(restoredFontScale);
  }
  const restoredFont = parsed.entries[HZS_STORAGE_KEYS.HANZI_FONT];
  if (isValidHanziFontStyle(restoredFont)) {
    applyHanziFontToDocument(restoredFont);
  }
  const restoredToneColors = parsed.entries[HZS_STORAGE_KEYS.TONE_COLORS];
  if (restoredToneColors === 'true' || restoredToneColors === 'false') {
    applyToneColorsToDocument(restoredToneColors === 'true');
  }
  const restoredPerf = parsed.entries[HZS_STORAGE_KEYS.PERF_MODE];
  if (restoredPerf) {
    applyPerfModeToDocument(normalizePerfSetting(restoredPerf));
  }
  soundManager.syncFromStorage();

  if (typeof window !== 'undefined') {
    for (const evtName of REFRESH_EVENTS_ON_RESTORE) {
      window.dispatchEvent(new CustomEvent(evtName, { detail: { mode, restoredKeys, mergedKeys } }));
    }
  }

  return { ok: true, mode, restoredKeys, mergedKeys };
}

export function downloadStudyBackupFile(): { filename: string; keyCount: number } {
  const json = exportStudyBackupJson();
  const parsed = parseStudyBackupJson(json);
  const keyCount = parsed.entries ? Object.keys(parsed.entries).length : 0;
  const dateStamp = toLocalDateKey(new Date());
  const filename = `hanzi_studio_backup_${dateStamp}.json`;

  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { filename, keyCount };
}

export async function copyStudyBackupToClipboard(): Promise<{
  ok: boolean;
  keyCount: number;
  json: string;
}> {
  const json = exportStudyBackupJson();
  const parsed = parseStudyBackupJson(json);
  const keyCount = parsed.entries ? Object.keys(parsed.entries).length : 0;

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(json);
      return { ok: true, keyCount, json };
    }
  } catch {
    // Fall back to execCommand below
  }

  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = json;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(ta);
      if (copied) return { ok: true, keyCount, json };
    }
  } catch {
    // Ignore clipboard fallback error
  }

  return { ok: false, keyCount, json };
}
