import { useEffect, useState } from 'react';
import { STUDY_BACKUP_RESTORED_EVENT } from '../utils/studyBackup';
import {
  ACCOUNT_SCOPE_CHANGE_EVENT,
  getLocalStorageSafe,
  resolveScopedKey,
  setActiveAccountScope,
} from '../utils/studyStorage';

export const AUTH_ACCOUNTS_STORAGE_KEY = 'hzs_accounts_v1';
export const AUTH_SESSION_STORAGE_KEY = 'hzs_session_v1';
export const AUTH_CHANGE_EVENT = 'hzs:auth-change';

const PBKDF2_ITERATIONS = 100_000;
const USERNAME_RE = /^[a-z0-9._-]{3,24}$/;

export const USER_SCOPED_STORAGE_KEYS = [
  'hzs_deck60_v1',
  'hzs_bookmark_v1',
  'hzs_welcome_dismissed_v1',
  'hzs_extra_done_v1',
  'hzs_study_dates_v1',
  'hzs_progress_v1',
  'hzs_plan30_v1',
  'hzs_analytics_v1',
  'hzs_writing_stats_v1',
  'hzs_tone_stats_v1',
  'hzs_grammar_stats_v1',
  'hzs_listening_stats_v1',
  'hzs_practice_stats_v1',
  'hzs_anki_queue_v1',
  'hzs_pitch_calibration_v1',
  'hzs_voice_baseline_v1',
] as const;

export type UserScopedStorageKey = (typeof USER_SCOPED_STORAGE_KEYS)[number];

interface StoredAccountRecord {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  dailyGoalMin: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredSessionRecord {
  userId: string;
  loggedInAt: number;
}

export interface AuthUserPublic {
  id: string;
  username: string;
  displayName: string;
  dailyGoalMin: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSnapshot {
  user: AuthUserPublic | null;
  localAccountsCount: number;
}

export interface RegisterAccountInput {
  username: string;
  displayName?: string;
  password: string;
  dailyGoalMin?: number;
}

export interface LoginAccountInput {
  username: string;
  password: string;
}

export interface UpdateProfileInput {
  displayName?: string;
  dailyGoalMin?: number;
  currentPassword?: string;
  newPassword?: string;
}

export interface AuthActionResult<T = AuthUserPublic> {
  ok: boolean;
  user?: T;
  error?: string;
  migratedKeys?: number;
}

type AuthListener = (snapshot: AuthSnapshot) => void;

const authListeners = new Set<AuthListener>();

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function clampDailyGoalMin(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 15;
  return Math.max(5, Math.min(120, Math.round(value)));
}

function syncStudyStorageScope(userId: string | null): void {
  setActiveAccountScope(userId);
}

function dispatchDataRefreshEvents(): void {
  if (typeof window === 'undefined') return;
  const events = [
    STUDY_BACKUP_RESTORED_EVENT,
    ACCOUNT_SCOPE_CHANGE_EVENT,
    'hzs:progress-change',
    'hzs:deck60-change',
  ];
  for (const name of events) {
    window.dispatchEvent(new CustomEvent(name));
  }
}

function notifyAuthSubscribers(): void {
  const snapshot = getAuthSnapshot();
  for (const cb of authListeners) {
    try {
      cb(snapshot);
    } catch {
      // Isolate listener errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT, { detail: snapshot }));
  }
}

function readAccountsRegistry(): StoredAccountRecord[] {
  const storage = getLocalStorageSafe();
  if (!storage) return [];
  try {
    const raw = storage.getItem(AUTH_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredAccountRecord =>
        isPlainObject(item) &&
        typeof item.id === 'string' &&
        typeof item.username === 'string' &&
        typeof item.passwordHash === 'string' &&
        typeof item.passwordSalt === 'string'
    );
  } catch {
    return [];
  }
}

function writeAccountsRegistry(accounts: StoredAccountRecord[]): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return false;
  try {
    storage.setItem(AUTH_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
    return true;
  } catch {
    return false;
  }
}

function readStoredSession(): StoredSessionRecord | null {
  const storage = getLocalStorageSafe();
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isPlainObject(parsed) && typeof parsed.userId === 'string' && parsed.userId.length > 0) {
      return {
        userId: parsed.userId,
        loggedInAt: typeof parsed.loggedInAt === 'number' ? parsed.loggedInAt : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredSessionRecord | null): void {
  const storage = getLocalStorageSafe();
  if (!storage) return;
  try {
    if (!session) {
      storage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } else {
      storage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

function toPublicUser(record: StoredAccountRecord): AuthUserPublic {
  return {
    id: record.id,
    username: record.username,
    displayName: record.displayName || record.username,
    dailyGoalMin: clampDailyGoalMin(record.dailyGoalMin),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function getActiveAccountRecord(): StoredAccountRecord | null {
  const session = readStoredSession();
  if (!session) return null;
  const accounts = readAccountsRegistry();
  return accounts.find((a) => a.id === session.userId) ?? null;
}

// ---------------------------------------------------------------------------
// Per-User Storage Scope Helpers (`hzs_u_<uid>_*`)
// ---------------------------------------------------------------------------

export function getUserScopedKey(userId: string, baseKey: string): string {
  return resolveScopedKey(baseKey, userId);
}

export function getActiveAccountId(): string | null {
  return getActiveAccountRecord()?.id ?? null;
}

export function getActiveStorageKey(baseKey: string): string {
  const activeId = getActiveAccountId();
  if (!activeId) return baseKey;
  return getUserScopedKey(activeId, baseKey);
}

// ---------------------------------------------------------------------------
// Password Hashing (Web Crypto PBKDF2 SHA-256 100k + safe fallback)
// ---------------------------------------------------------------------------

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const len = Math.floor(hex.length / 2);
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return bytes;
}

function generateSaltHex(numBytes = 16): string {
  const buf = new Uint8Array(numBytes);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < numBytes; i++) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(buf);
}

function generateAccountId(): string {
  const randHex = generateSaltHex(6);
  return `u${Date.now().toString(36)}${randHex}`;
}

function fallbackIteratedHashHex(password: string, saltHex: string): string {
  const input = `${saltHex}:${password}:hzs_v1`;
  let h1 = 0x811c9dc5;
  let h2 = 0x6a09e667;
  let h3 = 0xbb67ae85;
  let h4 = 0x3c6ef372;
  for (let round = 0; round < 4096; round++) {
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i) ^ (round & 0xff);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ ((h1 >>> 13) | c), 0x85ebca6b) >>> 0;
      h3 = Math.imul(h3 ^ ((h2 >>> 11) + i), 0xc2b2ae35) >>> 0;
      h4 = Math.imul(h4 ^ (h3 + round), 0x27d4eb2f) >>> 0;
    }
  }
  const to8 = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  return `fallback_v1:${to8(h1)}${to8(h2)}${to8(h3)}${to8(h4)}`;
}

export async function derivePasswordHash(password: string, saltHex: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const enc = new TextEncoder();
    const keyMaterial = await subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const saltBytes = hexToBytes(saltHex);
    const saltBuffer = saltBytes.buffer.slice(
      saltBytes.byteOffset,
      saltBytes.byteOffset + saltBytes.byteLength
    ) as ArrayBuffer;
    const derived = await subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBuffer,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return `pbkdf2_sha256_100k:${bytesToHex(new Uint8Array(derived))}`;
  }
  return fallbackIteratedHashHex(password, saltHex);
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function migrateGuestDataIntoUser(userId: string): number {
  const storage = getLocalStorageSafe();
  if (!storage) return 0;

  let migrated = 0;
  for (const baseKey of USER_SCOPED_STORAGE_KEYS) {
    try {
      const guestVal = storage.getItem(baseKey);
      if (typeof guestVal === 'string' && guestVal.length > 0) {
        const targetKey = getUserScopedKey(userId, baseKey);
        storage.setItem(targetKey, guestVal);
        storage.removeItem(baseKey);
        migrated += 1;
      }
    } catch {
      // Ignore single-key migration error
    }
  }
  return migrated;
}

// ---------------------------------------------------------------------------
// Account Lifecycle CRUD (Local Multi-Account)
// ---------------------------------------------------------------------------

export function getCurrentUser(): AuthUserPublic | null {
  const record = getActiveAccountRecord();
  syncStudyStorageScope(record?.id ?? null);
  return record ? toPublicUser(record) : null;
}

export function listLocalAccounts(): AuthUserPublic[] {
  return readAccountsRegistry().map(toPublicUser);
}

export function getAuthSnapshot(): AuthSnapshot {
  const accounts = readAccountsRegistry();
  const active = getActiveAccountRecord();
  return {
    user: active ? toPublicUser(active) : null,
    localAccountsCount: accounts.length,
  };
}

export function subscribeAuth(cb: AuthListener): () => void {
  authListeners.add(cb);
  return () => {
    authListeners.delete(cb);
  };
}

export function clampDisplayName(raw: string, maxLen = 36): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length <= maxLen) return cleaned;

  const slice = cleaned.slice(0, maxLen + 1);
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace >= Math.floor(maxLen * 0.45)) {
    const trimmedAtWord = slice
      .slice(0, lastSpace)
      .replace(/[\s—–-]+$/u, '')
      .trim();
    if (trimmedAtWord.length > 0) {
      return trimmedAtWord;
    }
  }

  return cleaned.slice(0, maxLen).trim();
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/_+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 24);
}

export async function registerAccount(
  input: RegisterAccountInput
): Promise<AuthActionResult<AuthUserPublic>> {
  const rawInputName = input.username.trim();
  const cleanUsername = normalizeUsername(rawInputName);
  if (!USERNAME_RE.test(cleanUsername)) {
    return {
      ok: false,
      error: 'Tên đăng nhập cần ít nhất 3 chữ cái hoặc số (ví dụ: Cô Lan hoặc colan).',
    };
  }
  if (typeof input.password !== 'string' || input.password.length < 6) {
    return {
      ok: false,
      error: 'Mật khẩu cần ít nhất 6 ký tự.',
    };
  }

  const accounts = readAccountsRegistry();
  if (accounts.some((a) => a.username === cleanUsername)) {
    return {
      ok: false,
      error: `Tên "${rawInputName || cleanUsername}" đã có trên máy này. Hãy chọn tên khác hoặc chuyển sang Đăng nhập.`,
    };
  }

  const displayName =
    input.displayName && input.displayName.trim().length > 0
      ? clampDisplayName(input.displayName)
      : clampDisplayName(rawInputName) || cleanUsername;
  const dailyGoalMin = clampDailyGoalMin(input.dailyGoalMin);
  const nowIso = new Date().toISOString();
  const salt = generateSaltHex(16);
  const hash = await derivePasswordHash(input.password, salt);

  const newRecord: StoredAccountRecord = {
    id: generateAccountId(),
    username: cleanUsername,
    displayName,
    passwordHash: hash,
    passwordSalt: salt,
    dailyGoalMin,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const migratedKeys = migrateGuestDataIntoUser(newRecord.id);
  accounts.push(newRecord);
  writeAccountsRegistry(accounts);
  writeStoredSession({ userId: newRecord.id, loggedInAt: Date.now() });

  syncStudyStorageScope(newRecord.id);
  notifyAuthSubscribers();
  dispatchDataRefreshEvents();

  return {
    ok: true,
    user: toPublicUser(newRecord),
    migratedKeys,
  };
}

export async function loginAccount(
  input: LoginAccountInput
): Promise<AuthActionResult<AuthUserPublic>> {
  const rawLower = input.username.trim().toLowerCase();
  const cleanUsername = normalizeUsername(input.username);
  if ((!cleanUsername && !rawLower) || !input.password) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' };
  }

  const accounts = readAccountsRegistry();
  const record = accounts.find(
    (a) => a.username === cleanUsername || a.username === rawLower
  );
  if (!record) {
    return { ok: false, error: 'Chưa có tài khoản này trên máy. Bạn hãy bấm Tạo tài khoản mới nhé.' };
  }

  const candidateHash = await derivePasswordHash(input.password, record.passwordSalt);
  if (!timingSafeEqualStr(candidateHash, record.passwordHash)) {
    return { ok: false, error: 'Mật khẩu chưa đúng, bạn kiểm tra lại nhé.' };
  }

  writeStoredSession({ userId: record.id, loggedInAt: Date.now() });
  syncStudyStorageScope(record.id);
  notifyAuthSubscribers();
  dispatchDataRefreshEvents();

  return { ok: true, user: toPublicUser(record) };
}

export function logoutAccount(): void {
  writeStoredSession(null);
  syncStudyStorageScope(null);
  notifyAuthSubscribers();
  dispatchDataRefreshEvents();
}

export async function updateProfile(
  input: UpdateProfileInput
): Promise<AuthActionResult<AuthUserPublic>> {
  const active = getActiveAccountRecord();
  if (!active) {
    return { ok: false, error: 'Bạn cần đăng nhập trước khi cập nhật thông tin.' };
  }

  const accounts = readAccountsRegistry();
  const idx = accounts.findIndex((a) => a.id === active.id);
  if (idx === -1) {
    return { ok: false, error: 'Không tìm thấy tài khoản hiện tại.' };
  }

  const updated: StoredAccountRecord = { ...accounts[idx] };

  if (typeof input.displayName === 'string' && input.displayName.trim().length > 0) {
    updated.displayName = clampDisplayName(input.displayName);
  }
  if (typeof input.dailyGoalMin === 'number') {
    updated.dailyGoalMin = clampDailyGoalMin(input.dailyGoalMin);
  }

  if (typeof input.newPassword === 'string' && input.newPassword.length > 0) {
    if (input.newPassword.length < 6) {
      return { ok: false, error: 'Mật khẩu mới cần ít nhất 6 ký tự.' };
    }
    if (!input.currentPassword) {
      return { ok: false, error: 'Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.' };
    }
    const checkHash = await derivePasswordHash(input.currentPassword, updated.passwordSalt);
    if (!timingSafeEqualStr(checkHash, updated.passwordHash)) {
      return { ok: false, error: 'Mật khẩu hiện tại chưa đúng.' };
    }
    const newSalt = generateSaltHex(16);
    updated.passwordSalt = newSalt;
    updated.passwordHash = await derivePasswordHash(input.newPassword, newSalt);
  }

  updated.updatedAt = new Date().toISOString();
  accounts[idx] = updated;
  writeAccountsRegistry(accounts);
  notifyAuthSubscribers();

  return { ok: true, user: toPublicUser(updated) };
}

export function deleteAccount(accountId?: string): { ok: boolean; error?: string } {
  const targetId = accountId ?? getActiveAccountId();
  if (!targetId) {
    return { ok: false, error: 'Không có tài khoản nào để xóa.' };
  }

  const accounts = readAccountsRegistry();
  if (!accounts.some((a) => a.id === targetId)) {
    return { ok: false, error: 'Không tìm thấy tài khoản cần xóa.' };
  }

  writeAccountsRegistry(accounts.filter((a) => a.id !== targetId));

  const storage = getLocalStorageSafe();
  if (storage) {
    for (const baseKey of USER_SCOPED_STORAGE_KEYS) {
      try {
        storage.removeItem(getUserScopedKey(targetId, baseKey));
      } catch {
        // Ignore single-key removal errors
      }
    }
  }

  const activeSession = readStoredSession();
  if (activeSession?.userId === targetId) {
    writeStoredSession(null);
    syncStudyStorageScope(null);
    dispatchDataRefreshEvents();
  }

  notifyAuthSubscribers();
  return { ok: true };
}

export function useAuth(): AuthSnapshot {
  const [snapshot, setSnapshot] = useState<AuthSnapshot>(() => {
    const current = getActiveAccountRecord();
    syncStudyStorageScope(current?.id ?? null);
    return getAuthSnapshot();
  });

  useEffect(() => {
    const update = () => setSnapshot(getAuthSnapshot());
    const unsub = subscribeAuth(setSnapshot);
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', update);
    }
    return () => {
      unsub();
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', update);
      }
    };
  }, []);

  return snapshot;
}
