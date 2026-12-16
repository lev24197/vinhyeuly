import { useCallback, useEffect, useState } from 'react';

export type GamePace = 'relaxed' | 'normal' | 'fast';

export const GAME_PACE_STORAGE_KEY = 'gg2d_game_pace_v1';

const PACE_CHANGE_EVENT = 'gg2d-pace-change';

export interface GamePaceMeta {
  label: string;
  shortLabel: string;
  botDelayMs: number;
  animMultiplier: number;
  description: string;
}

export const PACE_META: Record<GamePace, GamePaceMeta> = {
  relaxed: {
    label: 'Chậm rãi',
    shortLabel: 'Chậm',
    botDelayMs: 2300,
    animMultiplier: 1.35,
    description: 'Nhịp độ chậm rãi (2.3s) — dễ ngắm rõ từng nước Bot đi',
  },
  normal: {
    label: 'Vừa phải',
    shortLabel: 'Vừa',
    botDelayMs: 1500,
    animMultiplier: 1.0,
    description: 'Nhịp độ tự nhiên (1.5s) — cân bằng & dễ theo dõi',
  },
  fast: {
    label: 'Nhanh',
    shortLabel: 'Nhanh',
    botDelayMs: 850,
    animMultiplier: 0.75,
    description: 'Nhịp độ gọn nhanh (0.85s) — vào ván liên tục',
  },
};

const PACE_ORDER: readonly GamePace[] = ['relaxed', 'normal', 'fast'];

const DRAMATIC_PHASES = new Set<string>([
  'war',
  'round_reveal',
  'showdown',
  'rolling',
  'revealing',
  'spinning',
]);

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

export function isValidGamePace(value: unknown): value is GamePace {
  return value === 'relaxed' || value === 'normal' || value === 'fast';
}

export function getNextGamePace(current: GamePace): GamePace {
  const idx = PACE_ORDER.indexOf(current);
  if (idx === -1) return 'normal';
  return PACE_ORDER[(idx + 1) % PACE_ORDER.length] ?? 'normal';
}

export function getGamePace(): GamePace {
  const storage = getStorageSafe();
  if (!storage) return 'normal';
  try {
    const stored = storage.getItem(GAME_PACE_STORAGE_KEY);
    return isValidGamePace(stored) ? stored : 'normal';
  } catch {
    return 'normal';
  }
}

export const loadGamePace = getGamePace;

export function setGamePace(pace: GamePace): void {
  const safePace: GamePace = isValidGamePace(pace) ? pace : 'normal';
  const storage = getStorageSafe();
  if (storage) {
    try {
      storage.setItem(GAME_PACE_STORAGE_KEY, safePace);
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent<GamePace>(PACE_CHANGE_EVENT, { detail: safePace }));
    } catch {
      // Ignore event dispatch errors in restricted environments
    }
  }
}

export function useGamePace(): readonly [GamePace, (pace: GamePace) => void] {
  const [pace, setPaceState] = useState<GamePace>(() => getGamePace());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleCustomEvent = (event: Event) => {
      const detail = (event as CustomEvent<GamePace>).detail;
      if (isValidGamePace(detail)) {
        setPaceState(detail);
      } else {
        setPaceState(getGamePace());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === GAME_PACE_STORAGE_KEY) {
        setPaceState(getGamePace());
      }
    };

    window.addEventListener(PACE_CHANGE_EVENT, handleCustomEvent);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PACE_CHANGE_EVENT, handleCustomEvent);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const updatePace = useCallback((nextPace: GamePace) => {
    setGamePace(nextPace);
    setPaceState(isValidGamePace(nextPace) ? nextPace : 'normal');
  }, []);

  return [pace, updatePace] as const;
}

function extractPhase(state: unknown): string {
  if (!state || typeof state !== 'object') return '';
  const phase = (state as { phase?: unknown }).phase;
  return typeof phase === 'string' ? phase : '';
}

export function getBotDelayMs(gameId?: string, state?: unknown): number {
  const baseDelay = PACE_META[getGamePace()].botDelayMs;
  const phase = extractPhase(state);
  const extraDelay = DRAMATIC_PHASES.has(phase) || gameId === 'memory' ? 450 : 0;
  return baseDelay + extraDelay;
}

export function getPaceMultiplier(): number {
  return PACE_META[getGamePace()].animMultiplier;
}
