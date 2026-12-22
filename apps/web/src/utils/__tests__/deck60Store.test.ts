import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { completeDayDeck } from '@mandarin-studio/shared/deck60';
import {
  DECK60_STORAGE_KEY,
  loadDeck60Progress,
  saveDeck60Progress,
  updateDeck60Progress,
} from '../deck60Store';
import { setActiveAccountScope } from '../studyStorage';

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

describe('deck60Store per-user persistence', () => {
  let memStorage: Storage;

  beforeEach(() => {
    memStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memStorage);
    setActiveAccountScope(null);
  });

  afterEach(() => {
    setActiveAccountScope(null);
    vi.unstubAllGlobals();
  });

  it('persists Deck60Progress isolated per logged-in user under hzs_u_<uid>_deck60_v1', () => {
    // Guest scope starts at day 1
    expect(loadDeck60Progress().currentDay).toBe(1);
    updateDeck60Progress((prev) =>
      completeDayDeck(
        prev,
        {
          day: 1,
          scorePercent: 90,
          durationSec: 600,
          mistakes: ['tone-1-4'],
          writingScores: [{ char: '一', score: 94 }],
          toneScores: [{ key: 'T1', score: 88 }],
        },
        '2026-12-22'
      )
    );
    expect(memStorage.getItem(DECK60_STORAGE_KEY)).toContain('"completedDays":[1]');

    // Switch to User A -> completely clean isolated progress
    setActiveAccountScope('user_a');
    expect(loadDeck60Progress().completedDays).toEqual([]);
    saveDeck60Progress(
      completeDayDeck(
        loadDeck60Progress(),
        { day: 1, scorePercent: 85, durationSec: 420 },
        '2026-12-22'
      )
    );
    saveDeck60Progress(
      completeDayDeck(
        loadDeck60Progress(),
        { day: 2, scorePercent: 95, durationSec: 480 },
        '2026-12-23'
      )
    );
    expect(memStorage.getItem('hzs_u_user_a_deck60_v1')).toContain('"completedDays":[1,2]');
    expect(loadDeck60Progress().streakDays).toBe(2);
    expect(loadDeck60Progress().currentDay).toBe(3);

    // Switch back to Guest -> still only day 1
    setActiveAccountScope(null);
    expect(loadDeck60Progress().completedDays).toEqual([1]);
    expect(loadDeck60Progress().writingBestScores['一']).toBe(94);
    expect(loadDeck60Progress().toneBestScores['T1']).toBe(88);
  });
});
