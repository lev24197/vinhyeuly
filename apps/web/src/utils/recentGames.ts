import { useEffect, useState } from 'react';
import { isGameId, type GameId } from '@couple-games/shared';

export const RECENT_GAMES_STORAGE_KEY = 'gg2d_recent_games_v1';
export const RECENT_GAMES_CHANGE_EVENT = 'gg2d:recent-games-change';
const MAX_RECENT_GAMES = 6;

export interface RecentGameEntry {
  gameId: GameId;
  playedAt: number;
}

function getStorageSafe(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore Safari Private Mode / sandboxed storage errors
  }
  return null;
}

function normalizeEntries(raw: unknown): RecentGameEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<GameId>();
  const result: RecentGameEntry[] = [];

  for (const item of raw) {
    let candidateId: string | null = null;
    let playedAt = Date.now();

    if (typeof item === 'string' && item.trim().length > 0) {
      candidateId = item.trim();
    } else if (
      item &&
      typeof item === 'object' &&
      typeof (item as { gameId?: unknown }).gameId === 'string'
    ) {
      const candidate = (item as { gameId: string }).gameId.trim();
      if (candidate.length > 0) {
        candidateId = candidate;
        const ts = (item as { playedAt?: unknown }).playedAt;
        if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
          playedAt = ts;
        }
      }
    }

    if (!candidateId || !isGameId(candidateId) || seen.has(candidateId)) continue;
    seen.add(candidateId);
    result.push({ gameId: candidateId, playedAt });
    if (result.length >= MAX_RECENT_GAMES) break;
  }

  return result;
}

export function loadRecentGameEntries(): RecentGameEntry[] {
  const storage = getStorageSafe();
  if (!storage) return [];
  try {
    const raw = storage.getItem(RECENT_GAMES_STORAGE_KEY);
    if (!raw) return [];
    return normalizeEntries(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function loadRecentGameIds(): GameId[] {
  return loadRecentGameEntries().map((entry) => entry.gameId);
}

function saveRecentGameEntries(entries: RecentGameEntry[]): void {
  const storage = getStorageSafe();
  if (!storage) return;
  try {
    storage.setItem(RECENT_GAMES_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function recordRecentGame(gameId: GameId): RecentGameEntry[] {
  const existing = loadRecentGameEntries();
  if (!isGameId(gameId)) {
    return existing;
  }

  const next: RecentGameEntry[] = [
    { gameId, playedAt: Date.now() },
    ...existing.filter((entry) => entry.gameId !== gameId),
  ].slice(0, MAX_RECENT_GAMES);

  saveRecentGameEntries(next);

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent<RecentGameEntry[]>(RECENT_GAMES_CHANGE_EVENT, { detail: next })
      );
    } catch {
      // Ignore event dispatch errors
    }
  }
  return next;
}

export function clearRecentGames(): void {
  saveRecentGameEntries([]);
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent<RecentGameEntry[]>(RECENT_GAMES_CHANGE_EVENT, { detail: [] })
      );
    } catch {
      // Ignore event dispatch errors
    }
  }
}

export function useRecentGameIds(): GameId[] {
  const [recentIds, setRecentIds] = useState<GameId[]>(() => loadRecentGameIds());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => setRecentIds(loadRecentGameIds());

    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<RecentGameEntry[]>).detail;
      if (Array.isArray(detail)) {
        setRecentIds(normalizeEntries(detail).map((entry) => entry.gameId));
      } else {
        sync();
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === RECENT_GAMES_STORAGE_KEY) {
        sync();
      }
    };

    window.addEventListener(RECENT_GAMES_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(RECENT_GAMES_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return recentIds;
}
