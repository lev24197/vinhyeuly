import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BGM_TRACK_IDS,
  BGM_TRACK_STORAGE_KEY,
  getBgmTrack,
  getBgmVolume,
  getHapticsEnabled,
  getSfxVolume,
  isValidBgmTrack,
  resumeAudioContext,
  setBgmTrack,
  setBgmVolume,
  setHapticsEnabled,
  setSfxVolume,
  soundManager,
  triggerHaptic,
  type BgmTrackId,
} from '../sound';
import {
  BGM_TRACK_META,
  BGM_TRACK_ORDER,
  getNextBgmTrack,
} from '../../components/shared/BgmTrackPicker';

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

function findStrictTofuCodepoints(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    const isStrictTofu =
      (cp >= 0x1f000 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00;
    if (isStrictTofu) {
      hits.push(`U+${cp.toString(16).toUpperCase()}`);
    }
  }
  return hits;
}

describe('SoundManager & 6-Track Lo-Fi BGM Studio Suite', () => {
  const origLocalStorage = globalThis.localStorage;
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    soundManager.setEnabled(true);
    soundManager.setMusicEnabled(false);
    setBgmTrack('sakura');
    setBgmVolume(0.7);
    setSfxVolume(0.85);
    setHapticsEnabled(true);
  });

  afterEach(() => {
    soundManager.setMusicEnabled(false);
    Object.defineProperty(globalThis, 'localStorage', {
      value: origLocalStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: origWindow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'document', {
      value: origDocument,
      configurable: true,
      writable: true,
    });
    vi.restoreAllMocks();
  });

  it('validates and persists all 6 BGM tracks including tokyo, falling back to sakura for invalid values', () => {
    const expected: BgmTrackId[] = ['sakura', 'piano', 'cafe', 'dalat', 'phuquoc', 'tokyo'];
    expect(BGM_TRACK_IDS).toEqual(expected);
    expect(BGM_TRACK_ORDER).toEqual(expected);

    for (const track of expected) {
      expect(isValidBgmTrack(track)).toBe(true);
      setBgmTrack(track);
      expect(getBgmTrack()).toBe(track);
      expect(globalThis.localStorage.getItem(BGM_TRACK_STORAGE_KEY)).toBe(track);
    }

    for (const bad of ['invalid', '', null, undefined, 42, {}]) {
      expect(isValidBgmTrack(bad)).toBe(false);
      setBgmTrack(bad as unknown as BgmTrackId);
      expect(getBgmTrack()).toBe('sakura');
      expect(globalThis.localStorage.getItem(BGM_TRACK_STORAGE_KEY)).toBe('sakura');
    }
  });

  it('cycles cleanly through all 6 BGM tracks via getNextBgmTrack without skipping or stalling', () => {
    const visited: BgmTrackId[] = [];
    let current: BgmTrackId = 'sakura';
    for (let i = 0; i < 6; i += 1) {
      visited.push(current);
      current = getNextBgmTrack(current);
    }
    expect(visited).toEqual(['sakura', 'piano', 'cafe', 'dalat', 'phuquoc', 'tokyo']);
    expect(current).toBe('sakura');
  });

  it('clamps BGM and SFX volumes safely to [0, 1] under normal, out-of-range, NaN, and Infinity inputs', () => {
    setBgmVolume(0.45);
    expect(getBgmVolume()).toBeCloseTo(0.45, 5);
    setBgmVolume(-3.5);
    expect(getBgmVolume()).toBe(0);
    setBgmVolume(2.5);
    expect(getBgmVolume()).toBe(1);
    setBgmVolume(Number.NaN);
    expect(getBgmVolume()).toBe(0);
    expect(Number.isFinite(getBgmVolume())).toBe(true);
    setBgmVolume(Number.POSITIVE_INFINITY);
    expect(getBgmVolume()).toBe(1);
    setBgmVolume(Number.NEGATIVE_INFINITY);
    expect(getBgmVolume()).toBe(0);

    setSfxVolume(0.6);
    expect(getSfxVolume()).toBeCloseTo(0.6, 5);
    setSfxVolume(-10);
    expect(getSfxVolume()).toBe(0);
    setSfxVolume(99);
    expect(getSfxVolume()).toBe(1);
    setSfxVolume(Number.NaN);
    expect(getSfxVolume()).toBe(0);
    expect(Number.isFinite(getSfxVolume())).toBe(true);
    setSfxVolume(Number.POSITIVE_INFINITY);
    expect(getSfxVolume()).toBe(1);
    setSfxVolume(Number.NEGATIVE_INFINITY);
    expect(getSfxVolume()).toBe(0);
  });

  it('persists haptics toggle cleanly and never throws on triggerHaptic in Node or Safari iOS', () => {
    setHapticsEnabled(false);
    expect(getHapticsEnabled()).toBe(false);
    expect(() => triggerHaptic('light')).not.toThrow();

    setHapticsEnabled(true);
    expect(getHapticsEnabled()).toBe(true);
    expect(() => triggerHaptic('light')).not.toThrow();
    expect(() => triggerHaptic('medium')).not.toThrow();
    expect(() => triggerHaptic('success')).not.toThrow();
  });

  it('auto-resumes suspended/interrupted AudioContext cleanly without throwing in SSR/Node or on iOS visibility return', () => {
    // Must be safe no-op in SSR/Node without window/document
    expect(() => resumeAudioContext()).not.toThrow();

    const resumeMock = vi.fn().mockResolvedValue(undefined);
    const fakeCtx = {
      state: 'suspended' as AudioContextState | 'interrupted',
      currentTime: 0,
      sampleRate: 44100,
      destination: {},
      resume: resumeMock,
    };

    const mgr = soundManager as unknown as {
      ctx: typeof fakeCtx | null;
      handleVisibilityResume: () => void;
    };
    const prevCtx = mgr.ctx;
    mgr.ctx = fakeCtx;

    try {
      // Simulate returning from Zalo/Messenger on iOS Safari (suspended -> resume)
      expect(resumeAudioContext()).toBe(true);
      expect(resumeMock).toHaveBeenCalledTimes(1);

      // Simulate iOS Safari 'interrupted' state via visibilitychange callback
      fakeCtx.state = 'interrupted';
      Object.defineProperty(globalThis, 'document', {
        value: { visibilityState: 'hidden' },
        configurable: true,
      });
      mgr.handleVisibilityResume();
      expect(resumeMock).toHaveBeenCalledTimes(1); // stays silent while hidden

      Object.defineProperty(globalThis, 'document', {
        value: { visibilityState: 'visible' },
        configurable: true,
      });
      mgr.handleVisibilityResume();
      expect(resumeMock).toHaveBeenCalledTimes(2); // auto-resumes when visible again!
    } finally {
      mgr.ctx = prevCtx;
    }
  });

  it('contains ZERO strict-tofu codepoints and complete metadata across all 6 BGM_TRACK_META entries', () => {
    expect(Object.keys(BGM_TRACK_META)).toHaveLength(6);
    expect(BGM_TRACK_META.tokyo).toMatchObject({
      id: 'tokyo',
      emoji: '🌃',
      label: 'Đêm Tokyo',
      shortLabel: 'Tokyo',
    });

    const tofuHits: string[] = [];
    for (const id of BGM_TRACK_ORDER) {
      const meta = BGM_TRACK_META[id];
      expect(meta).toBeDefined();
      expect(meta.id).toBe(id);
      expect(meta.emoji.trim().length).toBeGreaterThan(0);
      expect(meta.label.trim().length).toBeGreaterThan(0);
      expect(meta.shortLabel.trim().length).toBeGreaterThan(0);
      expect(meta.description.trim().length).toBeGreaterThan(0);

      for (const field of ['emoji', 'label', 'shortLabel', 'description'] as const) {
        const hits = findStrictTofuCodepoints(meta[field]);
        if (hits.length > 0) {
          tofuHits.push(`${id}.${field}: ${hits.join(',')}`);
        }
      }
    }

    expect(tofuHits).toEqual([]);
  });
});
