import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HAPTICS_STORAGE_KEY,
  SFX_VOLUME_STORAGE_KEY,
  SOUND_ENABLED_STORAGE_KEY,
  getHapticsEnabled,
  getSfxVolume,
  resumeAudioAfterRecording,
  resumeAudioContext,
  setHapticsEnabled,
  setSfxVolume,
  soundManager,
  suspendAudioForRecording,
  triggerHaptic,
} from '../sound';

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

describe('Study SoundManager (WebAudio SFX, Tone Cues & Recording Suspension)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resumeAudioAfterRecording();
    soundManager.setEnabled(true);
    setSfxVolume(0.8);
    setHapticsEnabled(true);
  });

  it('persists sound enabled, SFX volume clamped [0..1], and haptics under hzs_* keys', () => {
    const memStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memStorage);

    soundManager.setEnabled(false);
    expect(soundManager.isEnabled()).toBe(false);
    expect(memStorage.getItem(SOUND_ENABLED_STORAGE_KEY)).toBe('false');

    setSfxVolume(1.7);
    expect(getSfxVolume()).toBe(1);
    expect(memStorage.getItem(SFX_VOLUME_STORAGE_KEY)).toBe('1');

    setSfxVolume(-0.4);
    expect(getSfxVolume()).toBe(0);

    setHapticsEnabled(false);
    expect(getHapticsEnabled()).toBe(false);
    expect(memStorage.getItem(HAPTICS_STORAGE_KEY)).toBe('false');
  });

  it('handles recording suspension and resumes cleanly without throwing in Node/Safari', () => {
    expect(soundManager.isRecordingSuspended()).toBe(false);
    suspendAudioForRecording();
    expect(soundManager.isRecordingSuspended()).toBe(true);
    expect(resumeAudioContext()).toBe(false);

    // Calling SFX while suspended or in Node must never throw
    expect(() => {
      soundManager.playStrokeSnap();
      soundManager.playSealStamp();
      soundManager.playCharComplete();
      soundManager.playCorrect();
      soundManager.playWrong();
      soundManager.playToneCue(1);
      soundManager.playToneCue(2);
      soundManager.playToneCue(3);
      soundManager.playToneCue(4);
      soundManager.playToneCue(5);
    }).not.toThrow();

    resumeAudioAfterRecording();
    expect(soundManager.isRecordingSuspended()).toBe(false);
  });

  it('triggers navigator.vibrate when haptics are enabled and respects disable toggle', () => {
    const vibrateMock = vi.fn();
    vi.stubGlobal('navigator', { vibrate: vibrateMock });

    setHapticsEnabled(true);
    triggerHaptic('light');
    triggerHaptic('medium');
    triggerHaptic('success');
    triggerHaptic('stamp');
    expect(vibrateMock).toHaveBeenNthCalledWith(1, 10);
    expect(vibrateMock).toHaveBeenNthCalledWith(2, 22);
    expect(vibrateMock).toHaveBeenNthCalledWith(3, [16, 40, 24]);
    expect(vibrateMock).toHaveBeenNthCalledWith(4, 15);

    vibrateMock.mockClear();
    setHapticsEnabled(false);
    triggerHaptic('success');
    expect(vibrateMock).not.toHaveBeenCalled();

    // Never call navigator.vibrate when Chrome userActivation is inactive
    setHapticsEnabled(true);
    vi.stubGlobal('navigator', {
      vibrate: vibrateMock,
      userActivation: { isActive: false },
    });
    triggerHaptic('light');
    expect(vibrateMock).not.toHaveBeenCalled();
  });
});
