import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  STUDY_BACKUP_APP_ID,
  STUDY_BACKUP_VERSION,
  exportStudyBackupJson,
  importStudyBackupJson,
  parseStudyBackupJson,
} from '../studyBackup';
import {
  HZS_STORAGE_KEYS,
  getActiveAccountScope,
  resolveScopedKey,
  setActiveAccountScope,
} from '../studyStorage';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Hán Ngữ Studio JSON Backup & Restore (Replace + Merge)', () => {
  afterEach(() => {
    setActiveAccountScope(null);
    vi.unstubAllGlobals();
  });

  it('exports only allowlisted hzs_* keys and rejects unknown or legacy app IDs', () => {
    const memStorage = createMemoryStorage();
    memStorage.setItem(HZS_STORAGE_KEYS.THEME, 'jade-tea');
    memStorage.setItem(HZS_STORAGE_KEYS.WRITING_STATS, JSON.stringify({ 永: 92 }));
    memStorage.setItem('gg2d_couple_theme_v1', 'peach'); // legacy key must NOT leak
    memStorage.setItem('untrusted_secret', 'nope');
    vi.stubGlobal('localStorage', memStorage);

    const exported = exportStudyBackupJson();
    const parsed = parseStudyBackupJson(exported);

    expect(parsed.ok).toBe(true);
    expect(parsed.payload?.app).toBe(STUDY_BACKUP_APP_ID);
    expect(parsed.payload?.version).toBe(STUDY_BACKUP_VERSION);
    expect(parsed.entries?.[HZS_STORAGE_KEYS.THEME]).toBe('jade-tea');
    expect(parsed.entries?.[HZS_STORAGE_KEYS.WRITING_STATS]).toBe(JSON.stringify({ 永: 92 }));
    expect(Object.keys(parsed.entries ?? {})).toHaveLength(2);

    // Reject wrong app id
    const wrongApp = parseStudyBackupJson(
      JSON.stringify({ app: 'goc-game-hai-dua', version: 1, entries: {} })
    );
    expect(wrongApp.ok).toBe(false);

    // Reject invalid JSON
    expect(parseStudyBackupJson('{broken')).toMatchObject({ ok: false });
  });

  it('restores in replace mode and ignores non-allowlisted keys safely', () => {
    const memStorage = createMemoryStorage();
    memStorage.setItem(HZS_STORAGE_KEYS.ANKI_QUEUE, JSON.stringify(['老']));
    vi.stubGlobal('localStorage', memStorage);

    const payload = JSON.stringify({
      app: STUDY_BACKUP_APP_ID,
      version: STUDY_BACKUP_VERSION,
      exportedAt: '2026-12-22T00:00:00.000Z',
      entries: {
        [HZS_STORAGE_KEYS.THEME]: 'midnight-ink',
        [HZS_STORAGE_KEYS.HANZI_FONT]: 'sans',
        malicious_key: 'evil',
      },
    });

    const res = importStudyBackupJson(payload, 'replace');
    expect(res.ok).toBe(true);
    expect(res.mode).toBe('replace');
    expect(res.restoredKeys).toBe(2);
    expect(memStorage.getItem(HZS_STORAGE_KEYS.THEME)).toBe('midnight-ink');
    expect(memStorage.getItem(HZS_STORAGE_KEYS.HANZI_FONT)).toBe('sans');
    // Replace clears absent allowlisted keys
    expect(memStorage.getItem(HZS_STORAGE_KEYS.ANKI_QUEUE)).toBeNull();
    expect(memStorage.getItem('malicious_key')).toBeNull();
  });

  it('merges JSON stats keeping higher numeric mastery scores and deduplicating Anki queue arrays', () => {
    const memStorage = createMemoryStorage();
    memStorage.setItem(
      HZS_STORAGE_KEYS.WRITING_STATS,
      JSON.stringify({ 永: { best: 91, attempts: 4 }, 好: { best: 70, attempts: 2 } })
    );
    memStorage.setItem(HZS_STORAGE_KEYS.ANKI_QUEUE, JSON.stringify(['你', '好']));
    vi.stubGlobal('localStorage', memStorage);

    const incoming = JSON.stringify({
      app: STUDY_BACKUP_APP_ID,
      version: STUDY_BACKUP_VERSION,
      exportedAt: '2026-12-22T12:00:00.000Z',
      entries: {
        [HZS_STORAGE_KEYS.WRITING_STATS]: JSON.stringify({
          永: { best: 84, attempts: 6 },
          好: { best: 95, attempts: 3 },
          学: { best: 88, attempts: 1 },
        }),
        [HZS_STORAGE_KEYS.ANKI_QUEUE]: JSON.stringify(['好', '学', '习']),
      },
    });

    const res = importStudyBackupJson(incoming, 'merge');
    expect(res.ok).toBe(true);
    expect(res.mode).toBe('merge');
    expect(res.mergedKeys).toBe(2);

    const mergedStats = JSON.parse(memStorage.getItem(HZS_STORAGE_KEYS.WRITING_STATS) || '{}');
    expect(mergedStats).toEqual({
      永: { best: 91, attempts: 6 },
      好: { best: 95, attempts: 3 },
      学: { best: 88, attempts: 1 },
    });

    const mergedQueue = JSON.parse(memStorage.getItem(HZS_STORAGE_KEYS.ANKI_QUEUE) || '[]');
    expect(mergedQueue).toEqual(['你', '好', '学', '习']);
  });

  it('scopes user study keys per signed-in account and includes plan30 & analytics in JSON backup merge', () => {
    const memStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memStorage);

    expect(getActiveAccountScope()).toBeNull();
    expect(resolveScopedKey(HZS_STORAGE_KEYS.PROGRESS)).toBe(HZS_STORAGE_KEYS.PROGRESS);

    setActiveAccountScope('user_42');
    expect(getActiveAccountScope()).toBe('user_42');
    expect(resolveScopedKey(HZS_STORAGE_KEYS.PROGRESS)).toBe('hzs_u_user_42_progress_v1');
    expect(resolveScopedKey(HZS_STORAGE_KEYS.PLAN30)).toBe('hzs_u_user_42_plan30_v1');
    expect(resolveScopedKey(HZS_STORAGE_KEYS.ANALYTICS)).toBe('hzs_u_user_42_analytics_v1');
    // Global preferences & auth keys remain unscoped
    expect(resolveScopedKey(HZS_STORAGE_KEYS.THEME)).toBe(HZS_STORAGE_KEYS.THEME);
    expect(resolveScopedKey('hzs_accounts_v1')).toBe('hzs_accounts_v1');
    expect(resolveScopedKey('hzs_session_v1')).toBe('hzs_session_v1');

    memStorage.setItem(
      'hzs_u_user_42_plan30_v1',
      JSON.stringify({ currentDay: 3, completedDays: [1, 2], completedTaskIds: ['d1-t1'] })
    );
    memStorage.setItem(
      'hzs_u_user_42_analytics_v1',
      JSON.stringify([{ id: 'ev-1', score: 88 }])
    );

    const exported = exportStudyBackupJson();
    const parsed = parseStudyBackupJson(exported);
    expect(parsed.ok).toBe(true);
    expect(parsed.entries?.[HZS_STORAGE_KEYS.PLAN30]).toBeTruthy();
    expect(parsed.entries?.[HZS_STORAGE_KEYS.ANALYTICS]).toBeTruthy();

    const incoming = JSON.stringify({
      app: STUDY_BACKUP_APP_ID,
      version: STUDY_BACKUP_VERSION,
      exportedAt: '2026-12-22T15:00:00.000Z',
      entries: {
        [HZS_STORAGE_KEYS.PLAN30]: JSON.stringify({
          currentDay: 5,
          completedDays: [2, 3, 4],
          completedTaskIds: ['d1-t1', 'd2-t1'],
        }),
        [HZS_STORAGE_KEYS.ANALYTICS]: JSON.stringify([
          { id: 'ev-1', score: 88 },
          { id: 'ev-2', score: 94 },
        ]),
      },
    });

    const merged = importStudyBackupJson(incoming, 'merge');
    expect(merged.ok).toBe(true);
    const mergedPlan = JSON.parse(memStorage.getItem('hzs_u_user_42_plan30_v1') || '{}');
    expect(mergedPlan.currentDay).toBe(5);
    expect(mergedPlan.completedDays).toEqual([1, 2, 3, 4]);
    const mergedAnalytics = JSON.parse(memStorage.getItem('hzs_u_user_42_analytics_v1') || '[]');
    expect(mergedAnalytics).toHaveLength(2);
  });
});
