import { HZS_STORAGE_KEYS, getLocalStorageSafe } from './studyStorage';

export type AudioSpeedPreference = 'normal' | 'slow';

export const AUDIO_SPEED_STORAGE_KEY = HZS_STORAGE_KEYS.AUDIO_SPEED;
export const AUDIO_SPEED_CHANGE_EVENT = 'hzs:audio-speed-change';

const subscribers = new Set<(pref: AudioSpeedPreference) => void>();

export function getAudioSpeedPreference(): AudioSpeedPreference {
  const storage = getLocalStorageSafe();
  if (!storage) return 'normal';
  try {
    const raw = storage.getItem(AUDIO_SPEED_STORAGE_KEY);
    return raw === 'slow' ? 'slow' : 'normal';
  } catch {
    return 'normal';
  }
}

export function setAudioSpeedPreference(pref: AudioSpeedPreference): AudioSpeedPreference {
  const normalized: AudioSpeedPreference = pref === 'slow' ? 'slow' : 'normal';
  const storage = getLocalStorageSafe();
  if (storage) {
    try {
      storage.setItem(AUDIO_SPEED_STORAGE_KEY, normalized);
    } catch {
      // ignore storage quota errors
    }
  }
  subscribers.forEach((cb) => {
    try {
      cb(normalized);
    } catch {
      // ignore subscriber errors
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<AudioSpeedPreference>(AUDIO_SPEED_CHANGE_EVENT, { detail: normalized })
    );
  }
  return normalized;
}

export function subscribeAudioSpeed(cb: (pref: AudioSpeedPreference) => void): () => void {
  subscribers.add(cb);
  const handleStorage = (ev: StorageEvent) => {
    if (ev.key === AUDIO_SPEED_STORAGE_KEY) {
      cb(getAudioSpeedPreference());
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    subscribers.delete(cb);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}
