import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_ACCOUNTS_STORAGE_KEY,
  clampDisplayName,
  deleteAccount,
  getActiveStorageKey,
  getAuthSnapshot,
  getCurrentUser,
  getUserScopedKey,
  listLocalAccounts,
  loginAccount,
  logoutAccount,
  normalizeUsername,
  registerAccount,
  subscribeAuth,
  updateProfile,
} from '../authService';
import { HZS_STORAGE_KEYS, readStorageJson, writeStorageJson } from '../../utils/studyStorage';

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

describe('Local Multi-Account Auth (PBKDF2 SHA-256), Guest Migration & Per-User Storage Isolation', () => {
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

  it('registers with PBKDF2 SHA-256 hash, migrates guest progress + deck60, and isolates per-user storage', async () => {
    // Seed guest progress & deck60 before signup
    memStorage.setItem(
      HZS_STORAGE_KEYS.PROGRESS,
      JSON.stringify({
        version: 1,
        writingScores: { 永: { best: 91, attempts: 3, lastAt: 1000 } },
      })
    );
    memStorage.setItem(
      HZS_STORAGE_KEYS.DECK60,
      JSON.stringify({
        completedDays: [1, 2],
        currentDay: 3,
        streakDays: 2,
      })
    );

    // Invalid username / short password rejected
    expect((await registerAccount({ username: 'a', password: 'password123' })).ok).toBe(false);
    expect((await registerAccount({ username: 'valid_user', password: '123' })).ok).toBe(false);

    const events: (string | null)[] = [];
    const unsub = subscribeAuth((snap) => events.push(snap.user?.username ?? null));

    // Register User A
    const regA = await registerAccount({
      username: 'minh_anh',
      displayName: 'Minh Anh',
      password: 'secret-password-1',
      dailyGoalMin: 20,
    });
    expect(regA.ok).toBe(true);
    expect(regA.user?.username).toBe('minh_anh');
    expect(regA.user?.displayName).toBe('Minh Anh');
    expect(regA.user?.dailyGoalMin).toBe(20);
    expect(regA.migratedKeys).toBe(2);

    const uidA = regA.user!.id;
    // Guest progress & deck60 moved into User A's isolated hzs_u_<uid>_* keys
    expect(memStorage.getItem(getUserScopedKey(uidA, HZS_STORAGE_KEYS.PROGRESS))).toContain('永');
    expect(memStorage.getItem(getUserScopedKey(uidA, HZS_STORAGE_KEYS.DECK60))).toContain('"currentDay":3');
    expect(memStorage.getItem(HZS_STORAGE_KEYS.PROGRESS)).toBeNull();
    expect(memStorage.getItem(HZS_STORAGE_KEYS.DECK60)).toBeNull();

    // Active storage key resolves to User A's isolated scope
    expect(getActiveStorageKey(HZS_STORAGE_KEYS.DECK60)).toBe(`hzs_u_${uidA}_deck60_v1`);
    expect(readStorageJson<{ currentDay: number }>(HZS_STORAGE_KEYS.DECK60, { currentDay: 1 }).currentDay).toBe(3);

    // Stored password is PBKDF2 SHA-256 100k hashed and NEVER plaintext
    const rawAccounts = memStorage.getItem(AUTH_ACCOUNTS_STORAGE_KEY) ?? '';
    expect(rawAccounts).toContain('pbkdf2_sha256_100k:');
    expect(rawAccounts).not.toContain('secret-password-1');

    // Duplicate username rejected
    const dup = await registerAccount({ username: 'minh_anh', password: 'another-password' });
    expect(dup.ok).toBe(false);

    // Logout switches cleanly back to guest scope (0 progress)
    logoutAccount();
    expect(getCurrentUser()).toBeNull();
    expect(getAuthSnapshot().user).toBeNull();
    expect(readStorageJson<{ currentDay: number }>(HZS_STORAGE_KEYS.DECK60, { currentDay: 1 }).currentDay).toBe(1);

    // Register User B -> completely isolated clean storage
    const regB = await registerAccount({
      username: 'linh_chi',
      displayName: 'Linh Chi',
      password: 'another-password-2',
    });
    expect(regB.ok).toBe(true);
    writeStorageJson(HZS_STORAGE_KEYS.DECK60, { completedDays: [1], currentDay: 2 });
    expect(listLocalAccounts()).toHaveLength(2);

    // Wrong password rejected
    const badLogin = await loginAccount({ username: 'minh_anh', password: 'wrong-password' });
    expect(badLogin.ok).toBe(false);

    // Correct login switches back to User A and restores User A's deck60 state (day 3)
    const loginA = await loginAccount({ username: 'minh_anh', password: 'secret-password-1' });
    expect(loginA.ok).toBe(true);
    expect(getCurrentUser()?.username).toBe('minh_anh');
    expect(readStorageJson<{ currentDay: number }>(HZS_STORAGE_KEYS.DECK60, { currentDay: 1 }).currentDay).toBe(3);

    // Update profile & password cleanly
    const updated = await updateProfile({
      displayName: 'Minh Anh Học Tiếng Trung',
      dailyGoalMin: 25,
      currentPassword: 'secret-password-1',
      newPassword: 'new-strong-password',
    });
    expect(updated.ok).toBe(true);
    expect(updated.user?.displayName).toBe('Minh Anh Học Tiếng Trung');
    expect(updated.user?.dailyGoalMin).toBe(25);

    // Login works with new password
    logoutAccount();
    expect((await loginAccount({ username: 'minh_anh', password: 'secret-password-1' })).ok).toBe(false);
    expect((await loginAccount({ username: 'minh_anh', password: 'new-strong-password' })).ok).toBe(true);

    // Delete User B cleans up its scoped keys
    const uidB = regB.user!.id;
    const delB = deleteAccount(uidB);
    expect(delB.ok).toBe(true);
    expect(listLocalAccounts()).toHaveLength(1);
    expect(memStorage.getItem(getUserScopedKey(uidB, HZS_STORAGE_KEYS.DECK60))).toBeNull();

    expect(events).toContain('minh_anh');
    expect(events).toContain(null);
    expect(events).toContain('linh_chi');
    unsub();
  });

  it('normalizes Vietnamese diacritics & spaces seamlessly on register and login (zero-friction auth)', async () => {
    expect(normalizeUsername('Cô Lan')).toBe('co_lan');
    expect(normalizeUsername('Nguyễn Minh')).toBe('nguyen_minh');
    expect(normalizeUsername('Đức Anh')).toBe('duc_anh');
    expect(normalizeUsername('  co_lan  ')).toBe('co_lan');

    // A 60-year-old typing "Cô Lan" directly into username succeeds & keeps "Cô Lan" as displayName
    const reg = await registerAccount({
      username: 'Cô Lan',
      password: 'password123',
    });
    expect(reg.ok).toBe(true);
    expect(reg.user?.username).toBe('co_lan');
    expect(reg.user?.displayName).toBe('Cô Lan');

    logoutAccount();

    // Logging back in works with EITHER "Cô Lan" OR "co_lan"
    const loginAccented = await loginAccount({ username: 'Cô Lan', password: 'password123' });
    expect(loginAccented.ok).toBe(true);
    expect(loginAccented.user?.username).toBe('co_lan');

    logoutAccount();
    const loginSlug = await loginAccount({ username: 'co_lan', password: 'password123' });
    expect(loginSlug.ok).toBe(true);
    expect(loginSlug.user?.displayName).toBe('Cô Lan');

    // "Đức Anh" also works smoothly
    logoutAccount();
    const regDuc = await registerAccount({ username: 'Đức Anh', password: 'password456' });
    expect(regDuc.ok).toBe(true);
    expect(regDuc.user?.username).toBe('duc_anh');
    expect(regDuc.user?.displayName).toBe('Đức Anh');
  });

  it('clamps long Vietnamese display names cleanly at word boundaries without mid-word slicing', async () => {
    expect(clampDisplayName('Bà Nguyễn Thị Thanh Hoa — Quận Bình Thạnh')).toBe(
      'Bà Nguyễn Thị Thanh Hoa — Quận Bình'
    );
    expect(clampDisplayName('Cô Nguyễn Thị Lan Anh — Quận Thủ Đức')).toBe(
      'Cô Nguyễn Thị Lan Anh — Quận Thủ Đức'
    );
    expect(clampDisplayName('Chú Bình — Thành phố Hồ Chí Minh, Việt Nam')).toBe(
      'Chú Bình — Thành phố Hồ Chí Minh,'
    );

    const regLong = await registerAccount({
      username: 'Bà Nguyễn Thị Thanh Hoa — Quận Bình Thạnh',
      password: 'password789',
    });
    expect(regLong.ok).toBe(true);
    expect(regLong.user?.displayName).toBe('Bà Nguyễn Thị Thanh Hoa — Quận Bình');
    expect(regLong.user?.displayName).not.toContain('Thạn');
  });
});
