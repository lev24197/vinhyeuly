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

describe('avatarFrames (8 Unlockable Couple Avatar Frames)', () => {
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

  it('defines all 8 unlockable frames with progressive level + milestone thresholds and zero strict tofu', () => {
    expect(AVATAR_FRAMES.map((f) => f.id)).toEqual([
      'classic',
      'sakura',
      'gold',
      'saigon_vintage',
      'aurora',
      'lantern_100',
      'fire',
      'diamond',
    ]);
    expect(isAvatarFrameUnlocked('classic', 1)).toBe(true);
    expect(isAvatarFrameUnlocked('sakura', 1)).toBe(true);
    expect(isAvatarFrameUnlocked('gold', 1)).toBe(false);
    expect(isAvatarFrameUnlocked('gold', 2)).toBe(true);
    expect(isAvatarFrameUnlocked('saigon_vintage', 1, { totalMatches: 7 })).toBe(false);
    expect(isAvatarFrameUnlocked('saigon_vintage', 1, { totalMatches: 8 })).toBe(true);
    expect(isAvatarFrameUnlocked('aurora', 3)).toBe(false);
    expect(isAvatarFrameUnlocked('aurora', 4)).toBe(true);
    expect(isAvatarFrameUnlocked('lantern_100', 1, { uniqueGamesPlayed: 9, unlockedBadges: 11 })).toBe(false);
    expect(isAvatarFrameUnlocked('lantern_100', 1, { uniqueGamesPlayed: 10 })).toBe(true);
    expect(isAvatarFrameUnlocked('lantern_100', 1, { unlockedBadges: 12 })).toBe(true);
    expect(isAvatarFrameUnlocked('fire', 7)).toBe(true);
    expect(isAvatarFrameUnlocked('diamond', 9)).toBe(false);
    expect(isAvatarFrameUnlocked('diamond', 10)).toBe(true);

    for (const f of AVATAR_FRAMES) {
      for (const ch of `${f.emoji} ${f.name} ${f.shortName} ${f.unlockHint} ${f.description}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f09f).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
    }
  });

  it('persists selected frame including lantern_100 & saigon_vintage and falls back safely on corrupt values', () => {
    expect(loadSelectedAvatarFrame()).toBe('classic');
    saveSelectedAvatarFrame('lantern_100');
    expect(localStorage.getItem(AVATAR_FRAME_STORAGE_KEY)).toBe('lantern_100');
    expect(loadSelectedAvatarFrame()).toBe('lantern_100');

    saveSelectedAvatarFrame('saigon_vintage');
    expect(loadSelectedAvatarFrame()).toBe('saigon_vintage');

    localStorage.setItem(AVATAR_FRAME_STORAGE_KEY, 'corrupt_value');
    expect(loadSelectedAvatarFrame()).toBe('classic');
    expect(isValidAvatarFrameId('corrupt_value')).toBe(false);
    expect(getAvatarFrameById('unknown_id').id).toBe('classic');
  });
});
