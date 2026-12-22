import { useEffect, useState } from 'react';
import {
  mergeSessionEvents,
  normalizeSessionEvents,
} from '@mandarin-studio/shared/analytics';
import {
  extractUniqueHanzi,
  normalizeProgressState,
  type StudyProgressState,
} from '@mandarin-studio/shared/progress';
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
export const GIST_SYNC_FILENAME = 'hanzi-studio-sync.json';
export const SYNC_CODE_PREFIX = 'HZS1:';

const GIST_API_BASE = 'https://api.github.com/gists';
const PBKDF2_ITERATIONS = 100_000;
const USERNAME_RE = /^[a-z0-9._-]{3,24}$/;
const MAX_ANKI_QUEUE = 80;

export const USER_SCOPED_STORAGE_KEYS = [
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

const USER_SCOPED_KEY_SET = new Set<string>(USER_SCOPED_STORAGE_KEYS);

export type SyncStatus = 'guest' | 'local' | 'syncing' | 'synced' | 'offline' | 'error';

interface StoredAccountRecord {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  dailyGoalMin: number;
  createdAt: string;
  updatedAt: string;
  gistToken?: string;
  gistId?: string;
  lastSyncedAt?: string;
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
  hasGistSync: boolean;
  gistId: string | null;
  lastSyncedAt: string | null;
  syncState: SyncStatus;
  syncError: string | null;
}

export interface AuthSnapshot {
  user: AuthUserPublic | null;
  syncState: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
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

export interface GistSyncConfigInput {
  token: string;
  gistId?: string;
}

export interface GistSyncInfo {
  configured: boolean;
  gistId: string | null;
  tokenPreview: string | null;
  lastSyncedAt: string | null;
}

export interface AuthActionResult<T = AuthUserPublic> {
  ok: boolean;
  user?: T;
  error?: string;
  migratedKeys?: number;
}

export interface CloudSyncResult {
  ok: boolean;
  gistId?: string;
  syncedAt?: string;
  mergedKeys?: number;
  error?: string;
}

export interface SyncCodeExportResult {
  ok: boolean;
  code: string;
  keyCount: number;
  bytes: number;
  error?: string;
}

export interface SyncCodeImportResult {
  ok: boolean;
  mergedKeys: number;
  sourceUsername?: string;
  exportedAt?: string;
  error?: string;
}

interface CloudSyncPayload {
  app: 'hanzi-studio';
  v: 1;
  exportedAt: string;
  profile: {
    username: string;
    displayName: string;
    dailyGoalMin: number;
  };
  data: Partial<Record<UserScopedStorageKey, string>>;
}

type AuthListener = (snapshot: AuthSnapshot) => void;

const authListeners = new Set<AuthListener>();
let runtimeSyncState: SyncStatus | null = null;
let runtimeSyncError: string | null = null;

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
    'hzs:analytics-change',
    'hzs:plan30-change',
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

function resolveSyncStateForRecord(record: StoredAccountRecord | null): SyncStatus {
  if (!record) return 'guest';
  if (runtimeSyncState) return runtimeSyncState;
  if (record.gistToken && record.lastSyncedAt) return 'synced';
  return 'local';
}

function toPublicUser(record: StoredAccountRecord): AuthUserPublic {
  const syncState = resolveSyncStateForRecord(record);
  return {
    id: record.id,
    username: record.username,
    displayName: record.displayName,
    dailyGoalMin: clampDailyGoalMin(record.dailyGoalMin),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    hasGistSync: Boolean(record.gistToken && record.gistToken.trim().length > 0),
    gistId: record.gistId ?? null,
    lastSyncedAt: record.lastSyncedAt ?? null,
    syncState,
    syncError: runtimeSyncError,
  };
}

function getActiveAccountRecord(): StoredAccountRecord | null {
  const session = readStoredSession();
  if (!session) return null;
  const accounts = readAccountsRegistry();
  const found = accounts.find((a) => a.id === session.userId) ?? null;
  return found;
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

/**
 * Pure-JS fallback hash ONLY used when `crypto.subtle` is absent (e.g. insecure LAN HTTP).
 * On HTTPS (GitHub Pages), localhost, and Node 20+, Web Crypto PBKDF2 SHA-256 100k is always used.
 */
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

// ---------------------------------------------------------------------------
// Smart-Merge Engine (Progress + 30-Day Roadmap + Analytics Events)
// ---------------------------------------------------------------------------

export function smartMergeProgressState(
  localRaw: unknown,
  remoteRaw: unknown
): StudyProgressState {
  const local = normalizeProgressState(localRaw);
  const remote = normalizeProgressState(remoteRaw);

  const writingScores: StudyProgressState['writingScores'] = { ...local.writingScores };
  for (const [ch, rStat] of Object.entries(remote.writingScores)) {
    const lStat = writingScores[ch];
    if (!lStat) {
      writingScores[ch] = { ...rStat };
    } else {
      writingScores[ch] = {
        best: Math.max(lStat.best, rStat.best),
        attempts: Math.max(lStat.attempts, rStat.attempts),
        lastAt: Math.max(lStat.lastAt, rStat.lastAt),
      };
    }
  }

  const weakStrokeCounts: StudyProgressState['weakStrokeCounts'] = { ...local.weakStrokeCounts };
  for (const [k, v] of Object.entries(remote.weakStrokeCounts)) {
    weakStrokeCounts[k] = Math.max(weakStrokeCounts[k] ?? 0, v);
  }

  const toneScores: StudyProgressState['toneScores'] = { ...local.toneScores };
  for (const [k, rStat] of Object.entries(remote.toneScores)) {
    const lStat = toneScores[k];
    if (!lStat) {
      toneScores[k] = { ...rStat };
    } else {
      toneScores[k] = {
        best: Math.max(lStat.best, rStat.best),
        attempts: Math.max(lStat.attempts, rStat.attempts),
      };
    }
  }

  const tonePairScores: StudyProgressState['tonePairScores'] = { ...local.tonePairScores };
  for (const [k, v] of Object.entries(remote.tonePairScores)) {
    tonePairScores[k] = Math.max(tonePairScores[k] ?? 0, v);
  }

  const grammarCompleted: StudyProgressState['grammarCompleted'] = { ...local.grammarCompleted };
  for (const [k, rStat] of Object.entries(remote.grammarCompleted)) {
    const lStat = grammarCompleted[k];
    if (!lStat) {
      grammarCompleted[k] = { ...rStat };
    } else {
      grammarCompleted[k] = {
        bestScore: Math.max(lStat.bestScore, rStat.bestScore),
        completedAt: Math.max(lStat.completedAt, rStat.completedAt),
      };
    }
  }

  const listeningStats: StudyProgressState['listeningStats'] = { ...local.listeningStats };
  for (const [k, rStat] of Object.entries(remote.listeningStats)) {
    const lStat = listeningStats[k];
    if (!lStat) {
      listeningStats[k] = { ...rStat };
    } else {
      const total = Math.max(lStat.total, rStat.total);
      const correct = Math.min(total, Math.max(lStat.correct, rStat.correct));
      listeningStats[k] = { correct, total };
    }
  }

  const practiceCompleted: StudyProgressState['practiceCompleted'] = { ...local.practiceCompleted };
  for (const [k, v] of Object.entries(remote.practiceCompleted)) {
    practiceCompleted[k] = Math.max(practiceCompleted[k] ?? 0, v);
  }

  const ankiWritingQueue = extractUniqueHanzi(
    [...local.ankiWritingQueue, ...remote.ankiWritingQueue].join(''),
    MAX_ANKI_QUEUE
  );

  const lDate = local.streak.lastStudyDate;
  const rDate = remote.streak.lastStudyDate;
  let streakCurrent = Math.max(local.streak.current, remote.streak.current);
  let lastStudyDate = lDate >= rDate ? lDate : rDate;
  if (lDate && rDate && lDate !== rDate) {
    streakCurrent = lDate > rDate ? local.streak.current : remote.streak.current;
  } else if (!lDate && rDate) {
    lastStudyDate = rDate;
    streakCurrent = remote.streak.current;
  }

  return {
    version: 1,
    writingScores,
    weakStrokeCounts,
    toneScores,
    tonePairScores,
    grammarCompleted,
    listeningStats,
    practiceCompleted,
    ankiWritingQueue,
    streak: {
      current: streakCurrent,
      lastStudyDate,
      totalSessions: Math.max(local.streak.totalSessions, remote.streak.totalSessions),
    },
  };
}

function smartMergePlan30Json(localRaw: unknown, remoteRaw: unknown): Record<string, unknown> {
  const l = isPlainObject(localRaw) ? localRaw : {};
  const r = isPlainObject(remoteRaw) ? remoteRaw : {};

  const lTasks = Array.isArray(l.completedTaskIds)
    ? l.completedTaskIds.filter((x): x is string => typeof x === 'string')
    : [];
  const rTasks = Array.isArray(r.completedTaskIds)
    ? r.completedTaskIds.filter((x): x is string => typeof x === 'string')
    : [];
  const completedTaskIds = Array.from(new Set([...lTasks, ...rTasks]));

  const lDays = Array.isArray(l.completedDays)
    ? l.completedDays.filter((x): x is number => typeof x === 'number' && x >= 1 && x <= 30)
    : [];
  const rDays = Array.isArray(r.completedDays)
    ? r.completedDays.filter((x): x is number => typeof x === 'number' && x >= 1 && x <= 30)
    : [];
  const completedDays = Array.from(new Set([...lDays, ...rDays])).sort((a, b) => a - b);

  const lCur = typeof l.currentDay === 'number' ? l.currentDay : 1;
  const rCur = typeof r.currentDay === 'number' ? r.currentDay : 1;
  const currentDay = Math.max(1, Math.min(30, Math.max(lCur, rCur)));

  const lStart = typeof l.startedAt === 'string' ? l.startedAt : '';
  const rStart = typeof r.startedAt === 'string' ? r.startedAt : '';
  const startedAt =
    lStart && rStart ? (lStart <= rStart ? lStart : rStart) : lStart || rStart || new Date().toISOString();

  return {
    ...l,
    ...r,
    startedAt,
    currentDay,
    completedTaskIds,
    completedDays,
  };
}

function mergeGenericJson(existing: unknown, incoming: unknown): unknown {
  if (Array.isArray(existing) && Array.isArray(incoming)) {
    const out = [...existing];
    for (const item of incoming) {
      if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') {
        if (!out.includes(item)) out.push(item);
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
          merged[k] = mergeGenericJson(curVal, inVal);
        } else {
          merged[k] = inVal;
        }
      }
    }
    return merged;
  }
  return incoming;
}

export function smartMergeUserDataMap(
  localData: Partial<Record<UserScopedStorageKey, string>>,
  remoteData: Partial<Record<UserScopedStorageKey, string>>
): { merged: Partial<Record<UserScopedStorageKey, string>>; mergedCount: number } {
  const merged: Partial<Record<UserScopedStorageKey, string>> = { ...localData };
  let mergedCount = 0;

  for (const key of USER_SCOPED_STORAGE_KEYS) {
    const remoteStr = remoteData[key];
    if (typeof remoteStr !== 'string') continue;

    const localStr = localData[key];
    if (typeof localStr !== 'string') {
      merged[key] = remoteStr;
      mergedCount += 1;
      continue;
    }

    if (localStr === remoteStr) continue;

    try {
      const localJson: unknown = JSON.parse(localStr);
      const remoteJson: unknown = JSON.parse(remoteStr);

      if (key === 'hzs_progress_v1') {
        merged[key] = JSON.stringify(smartMergeProgressState(localJson, remoteJson));
      } else if (key === 'hzs_plan30_v1') {
        merged[key] = JSON.stringify(smartMergePlan30Json(localJson, remoteJson));
      } else if (key === 'hzs_analytics_v1') {
        const localEvents = normalizeSessionEvents(localJson);
        const remoteEvents = normalizeSessionEvents(remoteJson);
        merged[key] = JSON.stringify(mergeSessionEvents(localEvents, remoteEvents));
      } else {
        merged[key] = JSON.stringify(mergeGenericJson(localJson, remoteJson));
      }
      mergedCount += 1;
    } catch {
      merged[key] = remoteStr;
      mergedCount += 1;
    }
  }

  return { merged, mergedCount };
}

function collectScopedUserData(userId: string | null): Partial<Record<UserScopedStorageKey, string>> {
  const storage = getLocalStorageSafe();
  const data: Partial<Record<UserScopedStorageKey, string>> = {};
  if (!storage) return data;

  for (const baseKey of USER_SCOPED_STORAGE_KEYS) {
    const resolvedKey = userId ? getUserScopedKey(userId, baseKey) : baseKey;
    try {
      const val = storage.getItem(resolvedKey);
      if (typeof val === 'string' && val.length > 0) {
        data[baseKey] = val;
      }
    } catch {
      // Skip unreadable key
    }
  }
  return data;
}

function writeScopedUserData(
  userId: string | null,
  data: Partial<Record<UserScopedStorageKey, string>>,
  mode: 'merge' | 'replace'
): number {
  const storage = getLocalStorageSafe();
  if (!storage) return 0;

  if (mode === 'replace') {
    let written = 0;
    for (const baseKey of USER_SCOPED_STORAGE_KEYS) {
      const resolvedKey = userId ? getUserScopedKey(userId, baseKey) : baseKey;
      const incoming = data[baseKey];
      try {
        if (typeof incoming === 'string') {
          storage.setItem(resolvedKey, incoming);
          written += 1;
        } else {
          storage.removeItem(resolvedKey);
        }
      } catch {
        // Ignore single-key error
      }
    }
    return written;
  }

  const localData = collectScopedUserData(userId);
  const { merged, mergedCount } = smartMergeUserDataMap(localData, data);
  for (const [k, val] of Object.entries(merged)) {
    if (!USER_SCOPED_KEY_SET.has(k) || typeof val !== 'string') continue;
    const resolvedKey = userId ? getUserScopedKey(userId, k) : k;
    try {
      storage.setItem(resolvedKey, val);
    } catch {
      // Ignore single-key quota error
    }
  }
  return mergedCount;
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
// Account Lifecycle CRUD
// ---------------------------------------------------------------------------

export function getCurrentUser(): AuthUserPublic | null {
  const record = getActiveAccountRecord();
  syncStudyStorageScope(record?.id ?? null);
  return record ? toPublicUser(record) : null;
}

export function listLocalAccounts(): AuthUserPublic[] {
  return readAccountsRegistry().map((r) => ({
    id: r.id,
    username: r.username,
    displayName: r.displayName,
    dailyGoalMin: clampDailyGoalMin(r.dailyGoalMin),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    hasGistSync: Boolean(r.gistToken && r.gistToken.trim().length > 0),
    gistId: r.gistId ?? null,
    lastSyncedAt: r.lastSyncedAt ?? null,
    syncState: r.gistToken && r.lastSyncedAt ? 'synced' : 'local',
    syncError: null,
  }));
}

export function getAuthSnapshot(): AuthSnapshot {
  const accounts = readAccountsRegistry();
  const active = getActiveAccountRecord();
  const user = active ? toPublicUser(active) : null;
  return {
    user,
    syncState: user ? user.syncState : 'guest',
    lastSyncedAt: user?.lastSyncedAt ?? null,
    syncError: user ? runtimeSyncError : null,
    localAccountsCount: accounts.length,
  };
}

export function subscribeAuth(cb: AuthListener): () => void {
  authListeners.add(cb);
  return () => {
    authListeners.delete(cb);
  };
}

export async function registerAccount(
  input: RegisterAccountInput
): Promise<AuthActionResult<AuthUserPublic>> {
  const cleanUsername = input.username.trim().toLowerCase();
  if (!USERNAME_RE.test(cleanUsername)) {
    return {
      ok: false,
      error: 'Tên đăng nhập cần từ 3–24 ký tự (chữ thường a–z, số 0–9, dấu ., _, -).',
    };
  }
  if (typeof input.password !== 'string' || input.password.length < 6) {
    return {
      ok: false,
      error: 'Mật khẩu cần tối thiểu 6 ký tự.',
    };
  }

  const accounts = readAccountsRegistry();
  if (accounts.some((a) => a.username === cleanUsername)) {
    return {
      ok: false,
      error: `Tài khoản "@${cleanUsername}" đã tồn tại trên máy này.`,
    };
  }

  const displayName =
    input.displayName && input.displayName.trim().length > 0
      ? input.displayName.trim().slice(0, 40)
      : cleanUsername;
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

  runtimeSyncState = 'local';
  runtimeSyncError = null;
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
  const cleanUsername = input.username.trim().toLowerCase();
  if (!cleanUsername || !input.password) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' };
  }

  const accounts = readAccountsRegistry();
  const record = accounts.find((a) => a.username === cleanUsername);
  if (!record) {
    return { ok: false, error: 'Không tìm thấy tài khoản này trên máy hiện tại.' };
  }

  const candidateHash = await derivePasswordHash(input.password, record.passwordSalt);
  if (!timingSafeEqualStr(candidateHash, record.passwordHash)) {
    return { ok: false, error: 'Mật khẩu chưa chính xác.' };
  }

  writeStoredSession({ userId: record.id, loggedInAt: Date.now() });
  runtimeSyncState = record.gistToken && record.lastSyncedAt ? 'synced' : 'local';
  runtimeSyncError = null;
  syncStudyStorageScope(record.id);
  notifyAuthSubscribers();
  dispatchDataRefreshEvents();

  return { ok: true, user: toPublicUser(record) };
}

export function logoutAccount(): void {
  writeStoredSession(null);
  runtimeSyncState = null;
  runtimeSyncError = null;
  syncStudyStorageScope(null);
  notifyAuthSubscribers();
  dispatchDataRefreshEvents();
}

export async function updateProfile(
  input: UpdateProfileInput
): Promise<AuthActionResult<AuthUserPublic>> {
  const active = getActiveAccountRecord();
  if (!active) {
    return { ok: false, error: 'Bạn cần đăng nhập trước khi cập nhật hồ sơ.' };
  }

  const accounts = readAccountsRegistry();
  const idx = accounts.findIndex((a) => a.id === active.id);
  if (idx === -1) {
    return { ok: false, error: 'Không tìm thấy hồ sơ tài khoản.' };
  }

  const updated: StoredAccountRecord = { ...accounts[idx] };

  if (typeof input.displayName === 'string' && input.displayName.trim().length > 0) {
    updated.displayName = input.displayName.trim().slice(0, 40);
  }
  if (typeof input.dailyGoalMin === 'number') {
    updated.dailyGoalMin = clampDailyGoalMin(input.dailyGoalMin);
  }

  if (typeof input.newPassword === 'string' && input.newPassword.length > 0) {
    if (input.newPassword.length < 6) {
      return { ok: false, error: 'Mật khẩu mới cần tối thiểu 6 ký tự.' };
    }
    if (!input.currentPassword) {
      return { ok: false, error: 'Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.' };
    }
    const checkHash = await derivePasswordHash(input.currentPassword, updated.passwordSalt);
    if (!timingSafeEqualStr(checkHash, updated.passwordHash)) {
      return { ok: false, error: 'Mật khẩu hiện tại chưa chính xác.' };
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
  const exists = accounts.some((a) => a.id === targetId);
  if (!exists) {
    return { ok: false, error: 'Không tìm thấy tài khoản cần xóa.' };
  }

  const nextAccounts = accounts.filter((a) => a.id !== targetId);
  writeAccountsRegistry(nextAccounts);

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
    runtimeSyncState = null;
    runtimeSyncError = null;
    syncStudyStorageScope(null);
    dispatchDataRefreshEvents();
  }

  notifyAuthSubscribers();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// GitHub Private Gist Cross-Device Cloud Sync
// ---------------------------------------------------------------------------

function maskToken(token: string): string {
  const t = token.trim();
  if (t.length <= 8) return '••••••••';
  return `${t.slice(0, 4)}••••${t.slice(-4)}`;
}

export function getGistSyncInfo(): GistSyncInfo {
  const active = getActiveAccountRecord();
  if (!active || !active.gistToken) {
    return { configured: false, gistId: null, tokenPreview: null, lastSyncedAt: null };
  }
  return {
    configured: true,
    gistId: active.gistId ?? null,
    tokenPreview: maskToken(active.gistToken),
    lastSyncedAt: active.lastSyncedAt ?? null,
  };
}

export function configureGistSync(input: GistSyncConfigInput): AuthActionResult<AuthUserPublic> {
  const active = getActiveAccountRecord();
  if (!active) {
    return { ok: false, error: 'Hãy đăng nhập tài khoản trước khi bật đồng bộ GitHub Gist.' };
  }

  const cleanToken = input.token.trim();
  if (cleanToken.length < 10) {
    return { ok: false, error: 'GitHub Personal Access Token không hợp lệ (cần quyền "gist").' };
  }

  const cleanGistId =
    typeof input.gistId === 'string' && input.gistId.trim().length > 0
      ? input.gistId.trim()
      : active.gistId;

  const accounts = readAccountsRegistry();
  const idx = accounts.findIndex((a) => a.id === active.id);
  if (idx === -1) return { ok: false, error: 'Không tìm thấy tài khoản hiện tại.' };

  const updated: StoredAccountRecord = {
    ...accounts[idx],
    gistToken: cleanToken,
    ...(cleanGistId ? { gistId: cleanGistId } : {}),
    updatedAt: new Date().toISOString(),
  };

  accounts[idx] = updated;
  writeAccountsRegistry(accounts);
  runtimeSyncState = updated.lastSyncedAt ? 'synced' : 'local';
  runtimeSyncError = null;
  notifyAuthSubscribers();

  return { ok: true, user: toPublicUser(updated) };
}

export function clearGistSync(): AuthActionResult<AuthUserPublic> {
  const active = getActiveAccountRecord();
  if (!active) {
    return { ok: false, error: 'Chưa đăng nhập tài khoản.' };
  }
  const accounts = readAccountsRegistry();
  const idx = accounts.findIndex((a) => a.id === active.id);
  if (idx === -1) return { ok: false, error: 'Không tìm thấy tài khoản.' };

  const updated: StoredAccountRecord = { ...accounts[idx], updatedAt: new Date().toISOString() };
  delete updated.gistToken;
  delete updated.gistId;
  delete updated.lastSyncedAt;

  accounts[idx] = updated;
  writeAccountsRegistry(accounts);
  runtimeSyncState = 'local';
  runtimeSyncError = null;
  notifyAuthSubscribers();

  return { ok: true, user: toPublicUser(updated) };
}

function updateAccountSyncMeta(userId: string, gistId: string, syncedAt: string): void {
  const accounts = readAccountsRegistry();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) return;
  accounts[idx] = {
    ...accounts[idx],
    gistId,
    lastSyncedAt: syncedAt,
    updatedAt: syncedAt,
  };
  writeAccountsRegistry(accounts);
}

function buildCloudPayload(record: StoredAccountRecord): CloudSyncPayload {
  return {
    app: 'hanzi-studio',
    v: 1,
    exportedAt: new Date().toISOString(),
    profile: {
      username: record.username,
      displayName: record.displayName,
      dailyGoalMin: clampDailyGoalMin(record.dailyGoalMin),
    },
    data: collectScopedUserData(record.id),
  };
}

function parseCloudPayload(raw: string): CloudSyncPayload | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    if (parsed.app !== 'hanzi-studio' || parsed.v !== 1) return null;
    if (!isPlainObject(parsed.data)) return null;

    const cleanData: Partial<Record<UserScopedStorageKey, string>> = {};
    for (const [k, v] of Object.entries(parsed.data)) {
      if (USER_SCOPED_KEY_SET.has(k) && typeof v === 'string') {
        cleanData[k as UserScopedStorageKey] = v;
      }
    }

    const prof = isPlainObject(parsed.profile) ? parsed.profile : {};
    return {
      app: 'hanzi-studio',
      v: 1,
      exportedAt:
        typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      profile: {
        username: typeof prof.username === 'string' ? prof.username : 'learner',
        displayName: typeof prof.displayName === 'string' ? prof.displayName : 'Học viên',
        dailyGoalMin: clampDailyGoalMin(
          typeof prof.dailyGoalMin === 'number' ? prof.dailyGoalMin : 15
        ),
      },
      data: cleanData,
    };
  } catch {
    return null;
  }
}

function gistHeaders(token: string, jsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (jsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

function isOfflineError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (err instanceof TypeError) return true;
  return false;
}

function mapGithubHttpError(status: number): string {
  if (status === 401) return 'Token GitHub đã hết hạn hoặc không hợp lệ (401).';
  if (status === 403) return 'Token thiếu quyền "gist" hoặc vượt giới hạn API GitHub (403).';
  if (status === 404) return 'Không tìm thấy Private Gist đồng bộ trên GitHub (404).';
  return `Lỗi máy chủ GitHub Gist (HTTP ${status}).`;
}

async function discoverExistingGistId(token: string): Promise<string | null> {
  const res = await fetch(`${GIST_API_BASE}?per_page=30`, {
    method: 'GET',
    headers: gistHeaders(token),
  });
  if (!res.ok) {
    throw new Error(mapGithubHttpError(res.status));
  }
  const list: unknown = await res.json();
  if (!Array.isArray(list)) return null;
  for (const item of list) {
    if (
      isPlainObject(item) &&
      typeof item.id === 'string' &&
      isPlainObject(item.files) &&
      GIST_SYNC_FILENAME in item.files
    ) {
      return item.id;
    }
  }
  return null;
}

async function fetchRemoteGistPayload(
  token: string,
  gistId: string
): Promise<CloudSyncPayload | null> {
  const res = await fetch(`${GIST_API_BASE}/${encodeURIComponent(gistId)}`, {
    method: 'GET',
    headers: gistHeaders(token),
  });
  if (!res.ok) {
    throw new Error(mapGithubHttpError(res.status));
  }
  const body: unknown = await res.json();
  if (!isPlainObject(body) || !isPlainObject(body.files)) return null;
  const file = body.files[GIST_SYNC_FILENAME];
  if (!isPlainObject(file)) return null;

  let content = typeof file.content === 'string' ? file.content : '';
  if (file.truncated === true && typeof file.raw_url === 'string') {
    const rawRes = await fetch(file.raw_url);
    if (rawRes.ok) {
      content = await rawRes.text();
    }
  }
  if (!content) return null;
  return parseCloudPayload(content);
}

export async function pushToGistCloud(): Promise<CloudSyncResult> {
  const active = getActiveAccountRecord();
  if (!active || !active.gistToken) {
    return { ok: false, error: 'Chưa cấu hình GitHub Token (quyền gist) cho tài khoản này.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    runtimeSyncState = 'offline';
    runtimeSyncError = 'Thiết bị đang ngoại tuyến — dữ liệu vẫn an toàn trên máy.';
    notifyAuthSubscribers();
    return { ok: false, error: runtimeSyncError };
  }

  runtimeSyncState = 'syncing';
  runtimeSyncError = null;
  notifyAuthSubscribers();

  try {
    const payload = buildCloudPayload(active);
    const content = JSON.stringify(payload);
    const isUpdate = Boolean(active.gistId);
    const url = isUpdate
      ? `${GIST_API_BASE}/${encodeURIComponent(active.gistId!)}`
      : GIST_API_BASE;

    const body = isUpdate
      ? {
          description: `Hán Ngữ Studio — Cloud Sync (@${active.username})`,
          files: { [GIST_SYNC_FILENAME]: { content } },
        }
      : {
          description: `Hán Ngữ Studio — Cloud Sync (@${active.username})`,
          public: false,
          files: { [GIST_SYNC_FILENAME]: { content } },
        };

    const res = await fetch(url, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: gistHeaders(active.gistToken, true),
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const msg = mapGithubHttpError(res.status);
      runtimeSyncState = 'error';
      runtimeSyncError = msg;
      notifyAuthSubscribers();
      return { ok: false, error: msg };
    }

    const json: unknown = await res.json();
    const returnedGistId =
      isPlainObject(json) && typeof json.id === 'string' ? json.id : active.gistId ?? '';
    const syncedAt = new Date().toISOString();

    updateAccountSyncMeta(active.id, returnedGistId, syncedAt);
    runtimeSyncState = 'synced';
    runtimeSyncError = null;
    notifyAuthSubscribers();

    return { ok: true, gistId: returnedGistId, syncedAt, mergedKeys: Object.keys(payload.data).length };
  } catch (err) {
    const offline = isOfflineError(err);
    runtimeSyncState = offline ? 'offline' : 'error';
    runtimeSyncError = offline
      ? 'Không có kết nối mạng — dữ liệu vẫn được lưu cục bộ.'
      : err instanceof Error
        ? err.message
        : 'Không thể đẩy dữ liệu lên GitHub Gist.';
    notifyAuthSubscribers();
    return { ok: false, error: runtimeSyncError };
  }
}

export async function pullFromGistCloud(): Promise<CloudSyncResult> {
  const active = getActiveAccountRecord();
  if (!active || !active.gistToken) {
    return { ok: false, error: 'Chưa cấu hình GitHub Token (quyền gist) cho tài khoản này.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    runtimeSyncState = 'offline';
    runtimeSyncError = 'Thiết bị đang ngoại tuyến.';
    notifyAuthSubscribers();
    return { ok: false, error: runtimeSyncError };
  }

  runtimeSyncState = 'syncing';
  runtimeSyncError = null;
  notifyAuthSubscribers();

  try {
    let targetGistId = active.gistId ?? null;
    if (!targetGistId) {
      targetGistId = await discoverExistingGistId(active.gistToken);
    }
    if (!targetGistId) {
      runtimeSyncState = 'local';
      runtimeSyncError = null;
      notifyAuthSubscribers();
      return { ok: false, error: 'Chưa tìm thấy bản đồng bộ nào trên GitHub Gist.' };
    }

    const remotePayload = await fetchRemoteGistPayload(active.gistToken, targetGistId);
    if (!remotePayload) {
      runtimeSyncState = 'error';
      runtimeSyncError = 'File đồng bộ trên Gist không đúng định dạng Hán Ngữ Studio.';
      notifyAuthSubscribers();
      return { ok: false, error: runtimeSyncError };
    }

    const mergedKeys = writeScopedUserData(active.id, remotePayload.data, 'merge');
    const syncedAt = new Date().toISOString();
    updateAccountSyncMeta(active.id, targetGistId, syncedAt);

    runtimeSyncState = 'synced';
    runtimeSyncError = null;
    notifyAuthSubscribers();
    dispatchDataRefreshEvents();

    return { ok: true, gistId: targetGistId, syncedAt, mergedKeys };
  } catch (err) {
    const offline = isOfflineError(err);
    runtimeSyncState = offline ? 'offline' : 'error';
    runtimeSyncError = offline
      ? 'Không có kết nối mạng khi tải từ GitHub Gist.'
      : err instanceof Error
        ? err.message
        : 'Không thể tải dữ liệu từ GitHub Gist.';
    notifyAuthSubscribers();
    return { ok: false, error: runtimeSyncError };
  }
}

/**
 * Bidirectional Smart-Merge Cloud Sync:
 * 1) Pull & smart-merge remote Gist snapshot if one exists (auto-discovering by filename).
 * 2) Push the converged smart-merged snapshot back to Private Gist.
 */
export async function syncWithGistCloud(): Promise<CloudSyncResult> {
  const active = getActiveAccountRecord();
  if (!active || !active.gistToken) {
    return { ok: false, error: 'Chưa cấu hình GitHub Token (quyền gist) cho tài khoản này.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    runtimeSyncState = 'offline';
    runtimeSyncError = 'Thiết bị đang ngoại tuyến — sẽ đồng bộ khi có mạng.';
    notifyAuthSubscribers();
    return { ok: false, error: runtimeSyncError };
  }

  runtimeSyncState = 'syncing';
  runtimeSyncError = null;
  notifyAuthSubscribers();

  try {
    let targetGistId = active.gistId ?? null;
    if (!targetGistId) {
      targetGistId = await discoverExistingGistId(active.gistToken);
    }

    let mergedKeys = 0;
    if (targetGistId) {
      const remotePayload = await fetchRemoteGistPayload(active.gistToken, targetGistId);
      if (remotePayload) {
        mergedKeys = writeScopedUserData(active.id, remotePayload.data, 'merge');
      }
      // Save discovered gistId before pushing
      if (!active.gistId) {
        updateAccountSyncMeta(active.id, targetGistId, new Date().toISOString());
      }
    }

    const pushRes = await pushToGistCloud();
    if (!pushRes.ok) return pushRes;

    dispatchDataRefreshEvents();
    return {
      ok: true,
      gistId: pushRes.gistId,
      syncedAt: pushRes.syncedAt,
      mergedKeys: Math.max(mergedKeys, pushRes.mergedKeys ?? 0),
    };
  } catch (err) {
    const offline = isOfflineError(err);
    runtimeSyncState = offline ? 'offline' : 'error';
    runtimeSyncError = offline
      ? 'Không có kết nối mạng — dữ liệu vẫn an toàn trên máy.'
      : err instanceof Error
        ? err.message
        : 'Đồng bộ đám mây gặp sự cố.';
    notifyAuthSubscribers();
    return { ok: false, error: runtimeSyncError };
  }
}

// ---------------------------------------------------------------------------
// 1-Tap Portable Sync Code (`HZS1:<base64url>`) — iPhone <-> PC in 2 seconds
// ---------------------------------------------------------------------------

function encodeUtf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let base64: string;
  if (typeof btoa === 'function') {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...slice);
    }
    base64 = btoa(binary);
  } else {
    base64 = Buffer.from(bytes).toString('base64');
  }
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64UrlToUtf8(b64url: string): string {
  const padded = b64url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(b64url.length / 4) * 4, '=');

  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function exportSyncCode(): SyncCodeExportResult {
  const active = getActiveAccountRecord();
  const data = collectScopedUserData(active?.id ?? null);
  const payload: CloudSyncPayload = {
    app: 'hanzi-studio',
    v: 1,
    exportedAt: new Date().toISOString(),
    profile: {
      username: active?.username ?? 'guest',
      displayName: active?.displayName ?? 'Khách',
      dailyGoalMin: clampDailyGoalMin(active?.dailyGoalMin),
    },
    data,
  };

  try {
    const json = JSON.stringify(payload);
    const code = `${SYNC_CODE_PREFIX}${encodeUtf8ToBase64Url(json)}`;
    return {
      ok: true,
      code,
      keyCount: Object.keys(data).length,
      bytes: code.length,
    };
  } catch {
    return {
      ok: false,
      code: '',
      keyCount: 0,
      bytes: 0,
      error: 'Không thể tạo mã đồng bộ nhanh.',
    };
  }
}

export function importSyncCode(
  rawCode: string,
  mode: 'merge' | 'replace' = 'merge'
): SyncCodeImportResult {
  const compact = rawCode.replace(/\s+/g, '');
  if (!compact.startsWith(SYNC_CODE_PREFIX)) {
    return {
      ok: false,
      mergedKeys: 0,
      error: `Mã đồng bộ không hợp lệ (phải bắt đầu bằng "${SYNC_CODE_PREFIX}").`,
    };
  }

  let payload: CloudSyncPayload | null = null;
  try {
    const decodedJson = decodeBase64UrlToUtf8(compact.slice(SYNC_CODE_PREFIX.length));
    payload = parseCloudPayload(decodedJson);
  } catch {
    return {
      ok: false,
      mergedKeys: 0,
      error: 'Mã đồng bộ bị thiếu ký tự hoặc hỏng định dạng Base64.',
    };
  }

  if (!payload) {
    return {
      ok: false,
      mergedKeys: 0,
      error: 'Nội dung mã đồng bộ không thuộc Hán Ngữ Studio.',
    };
  }

  const active = getActiveAccountRecord();
  const mergedKeys = writeScopedUserData(active?.id ?? null, payload.data, mode);
  dispatchDataRefreshEvents();
  notifyAuthSubscribers();

  return {
    ok: true,
    mergedKeys,
    sourceUsername: payload.profile.username,
    exportedAt: payload.exportedAt,
  };
}

// ---------------------------------------------------------------------------
// React Hook
// ---------------------------------------------------------------------------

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
