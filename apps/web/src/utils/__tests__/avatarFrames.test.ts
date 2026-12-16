import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AVATAR_FRAMES,
  AVATAR_FRAME_STORAGE_KEY,
  getAvatarFrameById,
  isAvatarFrameUnlocked,
  isValidAvatarFrameId,
  loadSelectedAvatarFrame,
  saveSelectedAvatarFrame,
} from '../avatarFrames';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('avatarFrames (6 Unlockable Couple Avatar Frames)', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('defines all 6 unlockable frames with valid progressive level thresholds', () => {
    expect(AVATAR_FRAMES.map((f) => f.id)).toEqual([
      'classic',
      'sakura',
      'gold',
      'aurora',
      'fire',
      'diamond',
    ]);
    expect(isAvatarFrameUnlocked('classic', 1)).toBe(true);
    expect(isAvatarFrameUnlocked('sakura', 1)).toBe(true);
    expect(isAvatarFrameUnlocked('gold', 1)).toBe(false);
    expect(isAvatarFrameUnlocked('gold', 2)).toBe(true);
    expect(isAvatarFrameUnlocked('aurora', 3)).toBe(false);
    expect(isAvatarFrameUnlocked('aurora', 4)).toBe(true);
    expect(isAvatarFrameUnlocked('fire', 7)).toBe(true);
    expect(isAvatarFrameUnlocked('diamond', 9)).toBe(false);
    expect(isAvatarFrameUnlocked('diamond', 10)).toBe(true);
  });

  it('persists selected frame and falls back safely on invalid or corrupt values', () => {
    expect(loadSelectedAvatarFrame()).toBe('classic');
    saveSelectedAvatarFrame('aurora');
    expect(localStorage.getItem(AVATAR_FRAME_STORAGE_KEY)).toBe('aurora');
    expect(loadSelectedAvatarFrame()).toBe('aurora');

    localStorage.setItem(AVATAR_FRAME_STORAGE_KEY, 'corrupt_value');
    expect(loadSelectedAvatarFrame()).toBe('classic');
    expect(isValidAvatarFrameId('corrupt_value')).toBe(false);
    expect(getAvatarFrameById('unknown_id').id).toBe('classic');
  });
});
