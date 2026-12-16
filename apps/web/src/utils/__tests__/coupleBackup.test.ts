import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  COUPLE_BACKUP_KEYS,
  COUPLE_BACKUP_VERSION,
  copyCoupleBackupToClipboard,
  exportCoupleBackupJson,
  importCoupleBackupJson,
  parseCoupleBackupJson,
} from '../coupleBackup';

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

describe('coupleBackup (.json Export & Restore)', () => {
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

  it('round-trips export -> clear -> import with exact equality and skips private tokens', () => {
    localStorage.setItem(
      'gg2d_player_profile_v1',
      JSON.stringify({ name: 'Anh Vinh', avatarId: 'bear', color: '#E11D48' }),
    );
    localStorage.setItem('gg2d_couple_theme_v1', 'aurora');
    localStorage.setItem('gg2d_bot_difficulty_v1', 'hard');
    localStorage.setItem('gg2d_bgm_vol_v1', '0.65');
    localStorage.setItem('gg2d_couple_pet_v1', JSON.stringify({ adopted: true, name: 'Mochi' }));
    localStorage.setItem('gg2d_favorite_games_v1', JSON.stringify(['chess', 'minisoccer']));
    // Private / ephemeral keys must NEVER be exported
    localStorage.setItem('gg2d_github_pat_v1', 'ghp_secret_should_not_export');
    localStorage.setItem('gg2d_session_token_v1', 'tok_ephemeral');

    const exported = exportCoupleBackupJson();
    const parsed = parseCoupleBackupJson(exported);
    expect(parsed.ok).toBe(true);
    expect(parsed.payload?.version).toBe(COUPLE_BACKUP_VERSION);
    expect(parsed.entries?.gg2d_couple_theme_v1).toBe('aurora');
    expect(Object.keys(parsed.entries ?? {})).toHaveLength(6);
    expect(exported).not.toContain('ghp_secret_should_not_export');
    expect(exported).not.toContain('tok_ephemeral');

    // Simulate wiping storage on a brand-new iPhone and restoring from backup
    localStorage.clear();
    expect(localStorage.getItem('gg2d_player_profile_v1')).toBeNull();

    const imported = importCoupleBackupJson(exported);
    expect(imported.ok).toBe(true);
    expect(imported.restoredKeys).toBe(6);

    expect(localStorage.getItem('gg2d_player_profile_v1')).toBe(
      JSON.stringify({ name: 'Anh Vinh', avatarId: 'bear', color: '#E11D48' }),
    );
    expect(localStorage.getItem('gg2d_couple_theme_v1')).toBe('aurora');
    expect(localStorage.getItem('gg2d_bot_difficulty_v1')).toBe('hard');
    expect(localStorage.getItem('gg2d_bgm_vol_v1')).toBe('0.65');
    expect(localStorage.getItem('gg2d_couple_pet_v1')).toBe(
      JSON.stringify({ adopted: true, name: 'Mochi' }),
    );
    expect(localStorage.getItem('gg2d_favorite_games_v1')).toBe(
      JSON.stringify(['chess', 'minisoccer']),
    );
  });

  it('rejects invalid JSON, wrong version, and strips unknown/malformed keys safely', () => {
    expect(importCoupleBackupJson('').ok).toBe(false);
    expect(importCoupleBackupJson('{not valid json').ok).toBe(false);
    expect(importCoupleBackupJson(JSON.stringify({ version: 99, entries: {} })).ok).toBe(false);
    expect(
      importCoupleBackupJson(JSON.stringify({ app: 'other-app', version: 1, entries: {} })).ok,
    ).toBe(false);

    const mixedPayload = JSON.stringify({
      app: 'goc-game-hai-dua',
      version: 1,
      entries: {
        gg2d_couple_theme_v1: 'sunset',
        gg2d_github_pat_v1: 'injected_secret',
        unknown_evil_key: 'bad',
        gg2d_bot_difficulty_v1: 12345, // malformed non-string
      },
    });

    const parsed = parseCoupleBackupJson(mixedPayload);
    expect(parsed.ok).toBe(true);
    expect(parsed.ignoredKeys).toBe(3);

    const res = importCoupleBackupJson(mixedPayload);
    expect(res.ok).toBe(true);
    expect(res.restoredKeys).toBe(1);
    expect(localStorage.getItem('gg2d_couple_theme_v1')).toBe('sunset');
    expect(localStorage.getItem('gg2d_github_pat_v1')).toBeNull();
    expect(localStorage.getItem('unknown_evil_key')).toBeNull();
    expect(COUPLE_BACKUP_KEYS.length).toBeGreaterThanOrEqual(29);
  });

  it('includes all Sprint 9-18 Couple Stores (frames, bucket list, weekly, fortune, bgm track, love counter) while excluding private tokens', () => {
    const sprintStoreEntries: Record<string, string> = {
      gg2d_avatar_frame_v1: 'royal_gold',
      gg2d_bucket_list_v1: JSON.stringify([{ id: 'b1', completed: true }]),
      gg2d_weekly_challenge_v1: JSON.stringify({ weekKey: '2026-W51', claimed: ['w1'] }),
      gg2d_daily_fortune_v1: JSON.stringify({ lastDrawnDate: '2026-12-17', lastSlipId: 'fortune_01' }),
      gg2d_bgm_track_v1: 'dalat',
      gg2d_love_counter_v1: JSON.stringify({ startDate: '2024-02-14' }),
    };

    for (const [k, v] of Object.entries(sprintStoreEntries)) {
      expect(COUPLE_BACKUP_KEYS).toContain(k);
      localStorage.setItem(k, v);
    }
    expect(COUPLE_BACKUP_KEYS).not.toContain('gg2d_github_pat_v1');
    expect(COUPLE_BACKUP_KEYS).not.toContain('gg2d_session_token_v1');
    localStorage.setItem('gg2d_github_pat_v1', 'ghp_must_never_leak');
    localStorage.setItem('gg2d_session_token_v1', 'sess_must_never_leak');

    const exported = exportCoupleBackupJson();
    expect(exported).not.toContain('ghp_must_never_leak');
    expect(exported).not.toContain('sess_must_never_leak');

    localStorage.clear();
    const res = importCoupleBackupJson(exported);
    expect(res.ok).toBe(true);
    expect(res.restoredKeys).toBe(Object.keys(sprintStoreEntries).length);
    for (const [k, v] of Object.entries(sprintStoreEntries)) {
      expect(localStorage.getItem(k)).toBe(v);
    }
    expect(localStorage.getItem('gg2d_github_pat_v1')).toBeNull();
    expect(localStorage.getItem('gg2d_session_token_v1')).toBeNull();
  });

  it('copies valid portable JSON backup to clipboard via copyCoupleBackupToClipboard()', async () => {
    localStorage.setItem('gg2d_couple_theme_v1', 'saigon');
    localStorage.setItem('gg2d_bgm_track_v1', 'phuquoc');
    localStorage.setItem('gg2d_github_pat_v1', 'ghp_secret_clipboard');

    let writtenText = '';
    const prevNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        clipboard: {
          writeText: async (txt: string) => {
            writtenText = txt;
          },
        },
      },
      configurable: true,
      writable: true,
    });

    try {
      const res = await copyCoupleBackupToClipboard();
      expect(res.ok).toBe(true);
      expect(res.keyCount).toBe(2);
      expect(writtenText).toContain('"gg2d_bgm_track_v1": "phuquoc"');
      expect(writtenText).toContain('"gg2d_couple_theme_v1": "saigon"');
      expect(writtenText).not.toContain('ghp_secret_clipboard');
      expect(parseCoupleBackupJson(writtenText).ok).toBe(true);
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        value: prevNavigator,
        configurable: true,
        writable: true,
      });
    }
  });
});
