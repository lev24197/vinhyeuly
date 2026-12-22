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
let coreAPromise: Promise<Record<string, RawHanziData>> | null = null;
let coreARef: Record<string, RawHanziData> | null = null;
let coreBPromise: Promise<Record<string, RawHanziData>> | null = null;
let coreBRef: Record<string, RawHanziData> | null = null;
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

/**
 * Tier 1a: Primary bundled core chunk A (~186 starter & Month 1 chars).
 * Loaded strictly on demand so Month 1 writing never downloads extended chunk B.
 */
async function loadCoreBundleA(): Promise<Record<string, RawHanziData>> {
  if (coreARef) return coreARef;
  if (!coreAPromise) {
    coreAPromise = import('../data/hanziCoreA.json').then((modA) => {
      const dataA = (modA.default ?? modA) as unknown as Record<string, RawHanziData>;
      coreARef = dataA;
      return dataA;
    });
  }
  return coreAPromise;
}

/**
 * Tier 1b: Extended bundled core chunk B (~185 chars).
 * Loaded strictly as a fallback ONLY when the requested char is not in chunk A.
 */
async function loadCoreBundleB(): Promise<Record<string, RawHanziData>> {
  if (coreBRef) return coreBRef;
  if (!coreBPromise) {
    coreBPromise = import('../data/hanziCoreB.json').then((modB) => {
      const dataB = (modB.default ?? modB) as unknown as Record<string, RawHanziData>;
      coreBRef = dataB;
      return dataB;
    });
  }
  return coreBPromise;
}

export function isCharInCoreBundleSync(char: string): boolean | null {
  if (coreARef && coreARef[char]) return true;
  if (coreBRef && coreBRef[char]) return true;
  if (coreARef && coreBRef) return false;
  return null;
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

  // Tier 1a: Primary bundled core chunk A (lazy-loaded first — covers starter & most Month 1 chars)
  try {
    const coreA = await loadCoreBundleA();
    const rawCoreA = coreA[char];
    if (rawCoreA && isValidRawHanzi(rawCoreA)) {
      const normalized = normalizeCharacterData(char, rawCoreA);
      setMemoryCache(char, normalized);
      return { data: normalized, source: 'core' };
    }
  } catch {
    // Fall through to Tier 1b / IDB / CDN
  }

  // Tier 1b: Extended bundled core chunk B (loaded strictly on fallback if char is absent from chunk A)
  try {
    const coreB = await loadCoreBundleB();
    const rawCoreB = coreB[char];
    if (rawCoreB && isValidRawHanzi(rawCoreB)) {
      const normalized = normalizeCharacterData(char, rawCoreB);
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
