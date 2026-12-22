import { normalizeCharacterData } from '@mandarin-studio/shared/hanzi';
import type { NormalizedHanziData, RawHanziData } from '@mandarin-studio/shared/hanzi';

const CJK_CHAR_RE = /[\u3400-\u4DBF\u4E00-\u9FFF]/g;
const IDB_NAME = 'hanzi_data_cache_v1';
const IDB_STORE = 'chars';
const IDB_VERSION = 1;
const MEMORY_CACHE_LIMIT = 180;
const CDN_TIMEOUT_MS = 6500;

export type HanziDataSource = 'memory' | 'core' | 'indexeddb' | 'cdn' | 'unavailable';

export interface HanziLoadResult {
  data: NormalizedHanziData | null;
  source: HanziDataSource;
  errorVi?: string;
}

const memoryCache = new Map<string, NormalizedHanziData>();
let coreBundlePromise: Promise<Record<string, RawHanziData>> | null = null;
let coreBundleRef: Record<string, RawHanziData> | null = null;
let idbOpenPromise: Promise<IDBDatabase | null> | null = null;

/**
 * Extracts all CJK Unified Ideographs from any user-pasted Anki word or sentence.
 */
export function extractHanziChars(input: string, dedupe = false): string[] {
  if (!input) return [];
  const matches = input.match(CJK_CHAR_RE) ?? [];
  if (!dedupe) return matches;
  return Array.from(new Set(matches));
}

function isValidRawHanzi(value: unknown): value is RawHanziData {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Partial<RawHanziData>;
  return (
    Array.isArray(obj.strokes) &&
    Array.isArray(obj.medians) &&
    obj.strokes.length > 0 &&
    obj.strokes.length === obj.medians.length
  );
}

function setMemoryCache(char: string, data: NormalizedHanziData): void {
  if (memoryCache.has(char)) {
    memoryCache.delete(char);
  }
  memoryCache.set(char, data);
  if (memoryCache.size > MEMORY_CACHE_LIMIT) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryCache.delete(oldestKey);
    }
  }
}

async function loadCoreBundle(): Promise<Record<string, RawHanziData>> {
  if (coreBundleRef) return coreBundleRef;
  if (!coreBundlePromise) {
    coreBundlePromise = Promise.all([
      import('../data/hanziCoreA.json'),
      import('../data/hanziCoreB.json'),
    ]).then(([modA, modB]) => {
      const dataA = (modA.default ?? modA) as unknown as Record<string, RawHanziData>;
      const dataB = (modB.default ?? modB) as unknown as Record<string, RawHanziData>;
      const merged: Record<string, RawHanziData> = { ...dataA, ...dataB };
      coreBundleRef = merged;
      return merged;
    });
  }
  return coreBundlePromise;
}

export function isCharInCoreBundleSync(char: string): boolean | null {
  if (!coreBundleRef) return null;
  return Boolean(coreBundleRef[char]);
}

function openHanziIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (idbOpenPromise) return idbOpenPromise;

  idbOpenPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'char' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return idbOpenPromise;
}

async function readFromIdb(char: string): Promise<RawHanziData | null> {
  try {
    const db = await openHanziIdb();
    if (!db) return null;
    return await new Promise<RawHanziData | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(char);
        req.onsuccess = () => {
          const rec = req.result as { char: string; data?: unknown } | undefined;
          resolve(rec && isValidRawHanzi(rec.data) ? rec.data : null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  } catch {
    return null;
  }
}

async function writeToIdb(char: string, data: RawHanziData): Promise<void> {
  try {
    const db = await openHanziIdb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.put({ char, data, cachedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  } catch {
    // Ignore storage quota or Safari Private Mode errors gracefully
  }
}

async function fetchJsonWithTimeout(url: string): Promise<unknown | null> {
  if (typeof fetch !== 'function') return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller !== null
      ? setTimeout(() => {
          controller.abort();
        }, CDN_TIMEOUT_MS)
      : null;

  try {
    const res = await fetch(url, {
      signal: controller?.signal,
      mode: 'cors',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

async function fetchFromCdn(char: string): Promise<RawHanziData | null> {
  const encoded = encodeURIComponent(char);
  const urls = [
    `https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/${encoded}.json`,
    `https://unpkg.com/hanzi-writer-data@2.0/${encoded}.json`,
  ];

  for (const url of urls) {
    const json = await fetchJsonWithTimeout(url);
    if (isValidRawHanzi(json)) {
      return {
        strokes: json.strokes,
        medians: json.medians,
        ...(Array.isArray(json.radStrokes) && json.radStrokes.length > 0
          ? { radStrokes: json.radStrokes }
          : {}),
      };
    }
  }
  return null;
}

/**
 * Two-Tier Hybrid Hanzi Loader:
 * 1. Memory LRU cache
 * 2. Offline bundled core JSON chunk (~328 curated Simplified Hanzi)
 * 3. IndexedDB offline cache (previously fetched Anki Companion characters)
 * 4. jsDelivr CDN (with unpkg fallback) -> persisted to IndexedDB
 */
export async function loadHanziCharacter(charInput: string): Promise<HanziLoadResult> {
  const chars = extractHanziChars(charInput);
  const char = chars[0];
  if (!char) {
    return {
      data: null,
      source: 'unavailable',
      errorVi: 'Vui lòng nhập hoặc dán một chữ Hán hợp lệ (ví dụ: 永, 好, 学).',
    };
  }

  const cached = memoryCache.get(char);
  if (cached) {
    return { data: cached, source: 'memory' };
  }

  // Tier 1: Bundled core chunk (lazy-loaded on first use)
  try {
    const core = await loadCoreBundle();
    const rawCore = core[char];
    if (rawCore && isValidRawHanzi(rawCore)) {
      const normalized = normalizeCharacterData(char, rawCore);
      setMemoryCache(char, normalized);
      return { data: normalized, source: 'core' };
    }
  } catch {
    // Fall through to IDB / CDN
  }

  // Tier 2a: IndexedDB offline cache
  const idbRaw = await readFromIdb(char);
  if (idbRaw) {
    const normalized = normalizeCharacterData(char, idbRaw);
    setMemoryCache(char, normalized);
    return { data: normalized, source: 'indexeddb' };
  }

  // Tier 2b: On-demand CDN fetch (for arbitrary Anki Hanzi across 9,574 characters)
  const cdnRaw = await fetchFromCdn(char);
  if (cdnRaw) {
    const normalized = normalizeCharacterData(char, cdnRaw);
    setMemoryCache(char, normalized);
    void writeToIdb(char, cdnRaw);
    return { data: normalized, source: 'cdn' };
  }

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  return {
    data: null,
    source: 'unavailable',
    errorVi: isOffline
      ? `Thiết bị đang ngoại tuyến — chữ "${char}" chưa có sẵn trong gói 328 chữ offline. Hãy kết nối mạng một lần để tải và lưu vĩnh viễn!`
      : `Chưa có dữ liệu nét chuẩn cho chữ "${char}" (hỗ trợ 9.574 chữ Hán thông dụng).`,
  };
}

export function prefetchHanziChars(chars: readonly string[]): void {
  const unique = Array.from(new Set(chars)).slice(0, 8);
  for (const ch of unique) {
    if (!memoryCache.has(ch)) {
      void loadHanziCharacter(ch);
    }
  }
}
