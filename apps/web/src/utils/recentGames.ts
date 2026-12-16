import { useEffect, useState } from 'react';
import type { GameId } from '@couple-games/shared';

export const RECENT_GAMES_STORAGE_KEY = 'gg2d_recent_games_v1';
export const RECENT_GAMES_CHANGE_EVENT = 'gg2d:recent-games-change';
const MAX_RECENT_GAMES = 6;

export interface RecentGameEntry {
  gameId: GameId;
  playedAt: number;
}

function normalizeEntries(raw: unknown): RecentGameEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: RecentGameEntry[] = [];

  for (const item of raw) {
    let gameId: string | null = null;
    let playedAt = Date.now();

    if (typeof item === 'string' && item.trim().length > 0) {
      gameId = item.trim();
    } else if (
      item &&
      typeof item === 'object' &&
      typeof (item as { gameId?: unknown }).gameId === 'string'
    ) {
      const candidate = (item as { gameId: string }).gameId.trim();
      if (candidate.length > 0) {
        gameId = candidate;
        const ts = (item as { playedAt?: unknown }).playedAt;
        if (typeof ts === 'number' && Number.isFinite(ts)) {
          playedAt = ts;
        }
      }
    }

    if (!gameId || seen.has(gameId)) continue;
    seen.add(gameId);
    result.push({ gameId: gameId as GameId, playedAt });
    if (result.length >= MAX_RECENT_GAMES) break;
  }

  return result;
}

export function loadRecentGameEntries(): RecentGameEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RECENT_GAMES_STORAGE_KEY);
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
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(RECENT_GAMES_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function recordRecentGame(gameId: GameId): RecentGameEntry[] {
  const existing = loadRecentGameEntries().filter((entry) => entry.gameId !== gameId);
  const next: RecentGameEntry[] = [
    { gameId, playedAt: Date.now() },
    ...existing,
  ].slice(0, MAX_RECENT_GAMES);

  saveRecentGameEntries(next);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<RecentGameEntry[]>(RECENT_GAMES_CHANGE_EVENT, { detail: next })
    );
  }
  return next;
}

export function clearRecentGames(): void {
  saveRecentGameEntries([]);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<RecentGameEntry[]>(RECENT_GAMES_CHANGE_EVENT, { detail: [] })
    );
  }
}

export function useRecentGameIds(): GameId[] {
  const [recentIds, setRecentIds] = useState<GameId[]>(() => loadRecentGameIds());

  useEffect(() => {
    const sync = () => setRecentIds(loadRecentGameIds());

    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<RecentGameEntry[]>).detail;
      if (Array.isArray(detail)) {
        setRecentIds(detail.map((entry) => entry.gameId));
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
