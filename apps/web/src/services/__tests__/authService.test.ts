import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_ACCOUNTS_STORAGE_KEY,
  GIST_SYNC_FILENAME,
  SYNC_CODE_PREFIX,
  clearGistSync,
  configureGistSync,
  deleteAccount,
  exportSyncCode,
  getActiveStorageKey,
  getAuthSnapshot,
  getCurrentUser,
  getGistSyncInfo,
  getUserScopedKey,
  importSyncCode,
  listLocalAccounts,
  loginAccount,
  logoutAccount,
  pullFromGistCloud,
  pushToGistCloud,
  registerAccount,
  smartMergeProgressState,
  subscribeAuth,
  syncWithGistCloud,
  updateProfile,
} from '../authService';
import {
  ANALYTICS_STORAGE_KEY,
  loadAnalyticsEvents,
  recordStudyEvent,
} from '../../utils/analyticsStore';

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

describe('Client-Side Multi-Account Auth, Per-User Scoping, Sync Code & GitHub Gist Cloud Sync', () => {
  let memStorage: Storage;

  beforeEach(() => {
    memStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memStorage);
    logoutAccount();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('registers account with PBKDF2 hash, validates input, migrates guest data, and isolates per-user storage', async () => {
    // Seed guest progress before signup
    memStorage.setItem(
      'hzs_progress_v1',
      JSON.stringify({
        version: 1,
        writingScores: { 永: { best: 91, attempts: 3, lastAt: 1000 } },
        ankiWritingQueue: ['永', '好'],
      })
    );

    // Invalid username rejected
    const badUser = await registerAccount({ username: 'a', password: 'password123' });
    expect(badUser.ok).toBe(false);

    // Register User A
    const regA = await registerAccount({
      username: 'minh_anh',
      displayName: 'Minh Anh',
      password: 'secret-password-1',
      dailyGoalMin: 20,
    });
    expect(regA.ok).toBe(true);
    expect(regA.user?.username).toBe('minh_anh');
    expect(regA.user?.dailyGoalMin).toBe(20);
    expect(regA.migratedKeys).toBe(1);

    const uidA = regA.user!.id;
    // Guest progress moved into User A's isolated hzs_u_<uid>_* key
    expect(memStorage.getItem(getUserScopedKey(uidA, 'hzs_progress_v1'))).toContain('永');
    expect(memStorage.getItem('hzs_progress_v1')).toBeNull();

    // Verify stored password is PBKDF2 SHA-256 100k hashed and never plaintext
    const rawAccounts = memStorage.getItem(AUTH_ACCOUNTS_STORAGE_KEY) ?? '';
    expect(rawAccounts).toContain('pbkdf2_sha256_100k:');
    expect(rawAccounts).not.toContain('secret-password-1');

    // Record analytics event under User A
    recordStudyEvent({
      tab: 'writing',
      skill: 'writing',
      score: 92,
      durationSec: 180,
      itemKey: '永',
    });
    expect(loadAnalyticsEvents()).toHaveLength(1);
    expect(getActiveStorageKey(ANALYTICS_STORAGE_KEY)).toBe(getUserScopedKey(uidA, ANALYTICS_STORAGE_KEY));
    expect(getActiveStorageKey(ANALYTICS_STORAGE_KEY)).toBe(`hzs_u_${uidA}_analytics_v1`);

    // Logout -> guest scope has 0 analytics events
    logoutAccount();
    expect(getCurrentUser()).toBeNull();
    expect(getAuthSnapshot().syncState).toBe('guest');
    expect(loadAnalyticsEvents()).toHaveLength(0);

    // Register User B -> isolated clean storage
    const regB = await registerAccount({
      username: 'linh_chi',
      displayName: 'Linh Chi',
      password: 'another-password-2',
    });
    expect(regB.ok).toBe(true);
    expect(loadAnalyticsEvents()).toHaveLength(0);
    expect(listLocalAccounts()).toHaveLength(2);

    // Wrong password rejected
    const badLogin = await loginAccount({ username: 'minh_anh', password: 'wrong-password' });
    expect(badLogin.ok).toBe(false);

    // Correct login switches back to User A and restores User A's analytics events
    const loginA = await loginAccount({ username: 'minh_anh', password: 'secret-password-1' });
    expect(loginA.ok).toBe(true);
    expect(getCurrentUser()?.username).toBe('minh_anh');
    expect(loadAnalyticsEvents()).toHaveLength(1);

    // Update profile & delete User B cleanly
    const updated = await updateProfile({ displayName: 'Minh Anh HSK', dailyGoalMin: 25 });
    expect(updated.ok).toBe(true);
    expect(updated.user?.displayName).toBe('Minh Anh HSK');
    expect(updated.user?.dailyGoalMin).toBe(25);

    const delB = deleteAccount(regB.user!.id);
    expect(delB.ok).toBe(true);
    expect(listLocalAccounts()).toHaveLength(1);
  });

  it('exports and smart-merges 1-tap portable Sync Code (UTF-8 Vietnamese & Hanzi safe)', async () => {
    const reg = await registerAccount({
      username: 'device_pc',
      displayName: 'Máy tính',
      password: 'password123',
    });
    expect(reg.ok).toBe(true);
    const uid = reg.user!.id;

    memStorage.setItem(
      getUserScopedKey(uid, 'hzs_progress_v1'),
      JSON.stringify({
        version: 1,
        writingScores: { 永: { best: 94, attempts: 4, lastAt: 2000 }, 好: { best: 76, attempts: 2, lastAt: 1500 } },
        tonePairScores: { '2-3': 88 },
        ankiWritingQueue: ['永', '学'],
      })
    );
    recordStudyEvent({
      id: 'pc-ev-1',
      tab: 'writing',
      skill: 'writing',
      score: 94,
      durationSec: 240,
      itemKey: '永',
    });

    const exported = exportSyncCode();
    expect(exported.ok).toBe(true);
    expect(exported.code.startsWith(SYNC_CODE_PREFIX)).toBe(true);
    expect(exported.keyCount).toBe(2);

    // Switch to another device/account with partial overlapping data
    logoutAccount();
    const regPhone = await registerAccount({
      username: 'device_iphone',
      displayName: 'iPhone',
      password: 'password123',
    });
    const phoneUid = regPhone.user!.id;
    memStorage.setItem(
      getUserScopedKey(phoneUid, 'hzs_progress_v1'),
      JSON.stringify({
        version: 1,
        writingScores: { 好: { best: 90, attempts: 3, lastAt: 3000 } },
        tonePairScores: { '2-3': 72, '1-4': 85 },
        ankiWritingQueue: ['好', '习'],
      })
    );
    recordStudyEvent({
      id: 'phone-ev-1',
      tab: 'pronunciation',
      skill: 'tones',
      score: 85,
      durationSec: 120,
      itemKey: '1-4',
    });

    // Import with whitespace/linebreaks simulating Zalo/Messenger copy-paste
    const wrappedCode = `${exported.code.slice(0, 20)}\n  ${exported.code.slice(20)}`;
    const imported = importSyncCode(wrappedCode, 'merge');
    expect(imported.ok).toBe(true);
    expect(imported.sourceUsername).toBe('device_pc');

    const mergedProgress = JSON.parse(
      memStorage.getItem(getUserScopedKey(phoneUid, 'hzs_progress_v1')) ?? '{}'
    );
    // Keeps higher best score for 好 (90 vs 76) and adds 永 (94)
    expect(mergedProgress.writingScores['好'].best).toBe(90);
    expect(mergedProgress.writingScores['永'].best).toBe(94);
    // Keeps higher tonePairScores (2-3: 88 vs 72, 1-4: 85)
    expect(mergedProgress.tonePairScores['2-3']).toBe(88);
    expect(mergedProgress.tonePairScores['1-4']).toBe(85);
    // Unions Anki writing queue without duplicates
    expect(mergedProgress.ankiWritingQueue).toEqual(['好', '习', '永', '学']);
    // Merges analytics events by ID
    expect(loadAnalyticsEvents().map((e) => e.id).sort()).toEqual(['pc-ev-1', 'phone-ev-1']);

    // Reject malformed sync code
    expect(importSyncCode('INVALID_CODE').ok).toBe(false);
  });

  it('syncs bidirectionally with GitHub Private Gist using smart-merge and updates subscribers', async () => {
    const reg = await registerAccount({
      username: 'cloud_user',
      displayName: 'Cloud Learner',
      password: 'password123',
    });
    const uid = reg.user!.id;

    memStorage.setItem(
      getUserScopedKey(uid, 'hzs_progress_v1'),
      JSON.stringify({
        version: 1,
        writingScores: { 永: { best: 80, attempts: 2, lastAt: 1000 } },
        ankiWritingQueue: ['永'],
      })
    );
    memStorage.setItem(
      getUserScopedKey(uid, 'hzs_plan30_v1'),
      JSON.stringify({
        startedAt: '2026-12-01T00:00:00.000Z',
        currentDay: 4,
        completedTaskIds: ['d1-t1', 'd2-t1'],
        completedDays: [1, 2],
      })
    );

    const states: string[] = [];
    const unsub = subscribeAuth((snap) => states.push(snap.syncState));

    const cfg = configureGistSync({ token: 'ghp_test_token_1234567890' });
    expect(cfg.ok).toBe(true);
    expect(getGistSyncInfo().configured).toBe(true);
    expect(getGistSyncInfo().tokenPreview).toBe('ghp_••••7890');

    // Mock GitHub Gist API:
    // 1. GET /gists?per_page=30 -> discovers existing gist_999
    // 2. GET /gists/gist_999 -> returns remote snapshot with higher 永 score (95) + day 3 completed
    // 3. PATCH /gists/gist_999 -> saves converged merged snapshot
    const remoteSnapshot = {
      app: 'hanzi-studio',
      v: 1,
      exportedAt: '2026-12-22T10:00:00.000Z',
      profile: { username: 'cloud_user', displayName: 'Cloud Learner', dailyGoalMin: 15 },
      data: {
        hzs_progress_v1: JSON.stringify({
          version: 1,
          writingScores: { 永: { best: 95, attempts: 5, lastAt: 5000 }, 国: { best: 88, attempts: 1, lastAt: 4000 } },
          ankiWritingQueue: ['国'],
        }),
        hzs_plan30_v1: JSON.stringify({
          startedAt: '2026-11-30T00:00:00.000Z',
          currentDay: 5,
          completedTaskIds: ['d3-t1'],
          completedDays: [3],
        }),
      },
    };

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url.includes('?per_page=30')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'gist_999', files: { [GIST_SYNC_FILENAME]: { filename: GIST_SYNC_FILENAME } } },
          ],
        } as unknown as Response;
      }
      if (method === 'GET' && url.endsWith('/gist_999')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'gist_999',
            files: {
              [GIST_SYNC_FILENAME]: {
                truncated: false,
                content: JSON.stringify(remoteSnapshot),
              },
            },
          }),
        } as unknown as Response;
      }
      if (method === 'PATCH' && url.endsWith('/gist_999')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 'gist_999' }),
        } as unknown as Response;
      }
      return { ok: false, status: 404, json: async () => ({}) } as unknown as Response;
    });

    vi.stubGlobal('fetch', fetchMock);

    const syncRes = await syncWithGistCloud();
    expect(syncRes.ok).toBe(true);
    expect(syncRes.gistId).toBe('gist_999');
    expect(getAuthSnapshot().syncState).toBe('synced');
    expect(states).toContain('syncing');
    expect(states).toContain('synced');

    // Verify smart-merged local data
    const localProgress = JSON.parse(
      memStorage.getItem(getUserScopedKey(uid, 'hzs_progress_v1')) ?? '{}'
    );
    expect(localProgress.writingScores['永'].best).toBe(95);
    expect(localProgress.writingScores['国'].best).toBe(88);
    expect(localProgress.ankiWritingQueue).toEqual(['永', '国']);

    const localPlan30 = JSON.parse(
      memStorage.getItem(getUserScopedKey(uid, 'hzs_plan30_v1')) ?? '{}'
    );
    expect(localPlan30.completedDays).toEqual([1, 2, 3]);
    expect(localPlan30.currentDay).toBe(5);
    expect(localPlan30.completedTaskIds).toEqual(['d1-t1', 'd2-t1', 'd3-t1']);

    // Direct push and pull work too
    const pushRes = await pushToGistCloud();
    expect(pushRes.ok).toBe(true);
    const pullRes = await pullFromGistCloud();
    expect(pullRes.ok).toBe(true);

    // Clear Gist disconnects cleanly
    const cleared = clearGistSync();
    expect(cleared.ok).toBe(true);
    expect(getGistSyncInfo().configured).toBe(false);
    unsub();
  });

  it('smartMergeProgressState keeps highest scores and merges streaks deterministically', () => {
    const merged = smartMergeProgressState(
      {
        version: 1,
        tonePairScores: { '1-1': 70, '2-3': 84 },
        grammarCompleted: { g01: { bestScore: 75, completedAt: 100 } },
        streak: { current: 4, lastStudyDate: '2026-12-22', totalSessions: 12 },
      },
      {
        version: 1,
        tonePairScores: { '1-1': 92, '3-3': 81 },
        grammarCompleted: { g01: { bestScore: 95, completedAt: 200 }, g02: { bestScore: 80, completedAt: 210 } },
        streak: { current: 2, lastStudyDate: '2026-12-20', totalSessions: 18 },
      }
    );

    expect(merged.tonePairScores).toEqual({ '1-1': 92, '2-3': 84, '3-3': 81 });
    expect(merged.grammarCompleted.g01.bestScore).toBe(95);
    expect(merged.grammarCompleted.g02.bestScore).toBe(80);
    expect(merged.streak.lastStudyDate).toBe('2026-12-22');
    expect(merged.streak.current).toBe(4);
    expect(merged.streak.totalSessions).toBe(18);
  });
});
