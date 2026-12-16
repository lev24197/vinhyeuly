import { applyThemeToDocument, isValidCoupleThemeId } from './themes';

export const COUPLE_BACKUP_VERSION = 1;
export const COUPLE_BACKUP_APP_ID = 'goc-game-hai-dua';
export const COUPLE_BACKUP_RESTORED_EVENT = 'gg2d-couple-backup-restored';

/**
 * Curated allowlist of safe, portable localStorage keys backed up & restored across devices.
 * Intentionally excludes ephemeral session tokens (`gg2d_session_token_v1`) and private PATs (`gg2d_github_pat_v1`).
 */
export const COUPLE_BACKUP_KEYS = [
  'gg2d_player_profile_v1',
  'gg2d_couple_scoreboard_v1',
  'gg2d_couple_progress_v1',
  'gg2d_couple_pet_v1',
  'gg2d_couple_tournament_v1',
  'gg2d_love_memory_v1',
  'gg2d_love_counter_v1',
  'gg2d_love_notes_v1',
  'gg2d_avatar_frame_v1',
  'gg2d_bucket_list_v1',
  'gg2d_weekly_challenge_v1',
  'gg2d_daily_fortune_v1',
  'gg2d_custom_dares_v2',
  'gg2d_custom_dares_v1',
  'gg2d_daily_checkin_v1',
  'gg2d_favorite_games_v1',
  'gg2d_recent_games_v1',
  'gg2d_couple_theme_v1',
  'gg2d_graphics_quality_v1',
  'gg2d_bot_difficulty_v1',
  'gg2d_game_pace_v1',
  'gg2d_sound_enabled_v1',
  'gg2d_music_enabled_v1',
  'gg2d_bgm_vol_v1',
  'gg2d_sfx_vol_v1',
  'gg2d_haptics_v1',
  'gg2d_bgm_track_v1',
  'gg2d_ui_layouts_v1',
  'gg2d_fps_hud_v1',
] as const;

export type CoupleBackupKey = (typeof COUPLE_BACKUP_KEYS)[number];

const ALLOWED_BACKUP_KEY_SET = new Set<string>(COUPLE_BACKUP_KEYS);

const REFRESH_EVENTS_ON_RESTORE = [
  COUPLE_BACKUP_RESTORED_EVENT,
  'gg2d-audio-settings-change',
  'gg2d-couple-progress-change',
  'gg2d-couple-pet-change',
  'gg2d-love-notes-change',
  'gg2d-avatar-frame-change',
  'gg2d-bucket-list-change',
  'gg2d-weekly-challenge-change',
  'gg2d-daily-fortune-change',
  'gg2d-custom-dares-change',
  'gg2d-daily-checkin-change',
  'gg2d-tournament-change',
  'gg2d:bgm-track-change',
  'gg2d:bot-difficulty-change',
  'gg2d:recent-games-change',
  'gg2d:graphics-quality-change',
  'gg2d:game-pace-change',
  'gg2d:ui-layouts-change',
  'gg2d:fps-hud-change',
] as const;

export interface CoupleBackupPayload {
  app: typeof COUPLE_BACKUP_APP_ID;
  version: typeof COUPLE_BACKUP_VERSION;
  exportedAt: string;
  entries: Partial<Record<CoupleBackupKey, string>>;
}

export interface ParsedCoupleBackupResult {
  ok: boolean;
  payload?: CoupleBackupPayload;
  entries?: Partial<Record<CoupleBackupKey, string>>;
  ignoredKeys?: number;
  error?: string;
}

export interface ImportCoupleBackupResult {
  ok: boolean;
  restoredKeys: number;
  error?: string;
}

const MAX_VALUE_CHARS = 200_000;

export function exportCoupleBackupJson(): string {
  const entries: Partial<Record<CoupleBackupKey, string>> = {};

  if (typeof localStorage !== 'undefined') {
    for (const key of COUPLE_BACKUP_KEYS) {
      try {
        const value = localStorage.getItem(key);
        if (typeof value === 'string') {
          entries[key] = value;
        }
      } catch {
        // Skip unreadable keys gracefully
      }
    }
  }

  const payload: CoupleBackupPayload = {
    app: COUPLE_BACKUP_APP_ID,
    version: COUPLE_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    entries,
  };

  return JSON.stringify(payload, null, 2);
}

export function parseCoupleBackupJson(raw: string): ParsedCoupleBackupResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, error: 'File sao lưu trống hoặc không hợp lệ.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'File JSON bị lỗi cú pháp, không thể đọc dữ liệu.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Cấu trúc file sao lưu không hợp lệ.' };
  }

  const record = parsed as Record<string, unknown>;
  if (record.version !== COUPLE_BACKUP_VERSION) {
    return {
      ok: false,
      error: 'Phiên bản file sao lưu không được hỗ trợ.',
    };
  }

  if (record.app !== undefined && record.app !== COUPLE_BACKUP_APP_ID) {
    return {
      ok: false,
      error: 'File này không thuộc Góc Game Hai Đứa.',
    };
  }

  const rawEntries = record.entries;
  if (!rawEntries || typeof rawEntries !== 'object' || Array.isArray(rawEntries)) {
    return { ok: false, error: 'Thiếu danh sách dữ liệu sao lưu (entries).' };
  }

  const cleanEntries: Partial<Record<CoupleBackupKey, string>> = {};
  let ignoredKeys = 0;

  for (const [key, value] of Object.entries(rawEntries as Record<string, unknown>)) {
    if (!ALLOWED_BACKUP_KEY_SET.has(key)) {
      ignoredKeys++;
      continue;
    }
    if (typeof value !== 'string' || value.length > MAX_VALUE_CHARS) {
      ignoredKeys++;
      continue;
    }
    cleanEntries[key as CoupleBackupKey] = value;
  }

  const payload: CoupleBackupPayload = {
    app: COUPLE_BACKUP_APP_ID,
    version: COUPLE_BACKUP_VERSION,
    exportedAt:
      typeof record.exportedAt === 'string' ? record.exportedAt : new Date().toISOString(),
    entries: cleanEntries,
  };

  return {
    ok: true,
    payload,
    entries: cleanEntries,
    ignoredKeys,
  };
}

export function importCoupleBackupJson(raw: string): ImportCoupleBackupResult {
  const parsed = parseCoupleBackupJson(raw);
  if (!parsed.ok || !parsed.entries) {
    return {
      ok: false,
      restoredKeys: 0,
      error: parsed.error ?? 'Không thể khôi phục file sao lưu.',
    };
  }

  if (typeof localStorage === 'undefined') {
    return { ok: false, restoredKeys: 0, error: 'Trình duyệt không hỗ trợ lưu trữ cục bộ.' };
  }

  let restoredKeys = 0;
  for (const [key, value] of Object.entries(parsed.entries)) {
    if (typeof value !== 'string') continue;
    try {
      localStorage.setItem(key, value);
      restoredKeys++;
    } catch {
      // Ignore single-key quota errors
    }
  }

  // Apply theme immediately if restored
  const restoredTheme = parsed.entries.gg2d_couple_theme_v1;
  if (isValidCoupleThemeId(restoredTheme)) {
    applyThemeToDocument(restoredTheme);
  }

  // Notify live hooks & stores cleanly
  if (typeof window !== 'undefined') {
    for (const evtName of REFRESH_EVENTS_ON_RESTORE) {
      window.dispatchEvent(new CustomEvent(evtName, { detail: { restoredKeys } }));
    }
  }

  return { ok: true, restoredKeys };
}

export function downloadCoupleBackupFile(): { filename: string; keyCount: number } {
  const json = exportCoupleBackupJson();
  const parsed = parseCoupleBackupJson(json);
  const keyCount = parsed.entries ? Object.keys(parsed.entries).length : 0;
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `goc-game-hai-dua-backup-${dateStamp}.json`;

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

export async function copyCoupleBackupToClipboard(): Promise<{
  ok: boolean;
  keyCount: number;
  json: string;
}> {
  const json = exportCoupleBackupJson();
  const parsed = parseCoupleBackupJson(json);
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
