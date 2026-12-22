import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUDIO_SPEED_STORAGE_KEY,
  getAudioSpeedPreference,
  setAudioSpeedPreference,
  subscribeAudioSpeed,
} from '../audioSpeed';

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

describe('audioSpeed preference store (hzs_audio_speed_v1)', () => {
  let memStorage: Storage;

  beforeEach(() => {
    memStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memStorage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults to normal, persists slow/normal under hzs_audio_speed_v1, and notifies subscribers', () => {
    expect(getAudioSpeedPreference()).toBe('normal');

    const observed: string[] = [];
    const unsub = subscribeAudioSpeed((pref) => observed.push(pref));

    expect(setAudioSpeedPreference('slow')).toBe('slow');
    expect(memStorage.getItem(AUDIO_SPEED_STORAGE_KEY)).toBe('slow');
    expect(getAudioSpeedPreference()).toBe('slow');

    expect(setAudioSpeedPreference('normal')).toBe('normal');
    expect(memStorage.getItem(AUDIO_SPEED_STORAGE_KEY)).toBe('normal');
    expect(observed).toEqual(['slow', 'normal']);

    unsub();
    setAudioSpeedPreference('slow');
    expect(observed).toEqual(['slow', 'normal']);
  });
});
