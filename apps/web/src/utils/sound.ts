import {
  HZS_STORAGE_KEYS,
  readStorageBoolean,
  readStorageNumber,
  writeStorageBoolean,
  writeStorageNumber,
} from './studyStorage';

export const SOUND_ENABLED_STORAGE_KEY = HZS_STORAGE_KEYS.SOUND_ENABLED;
export const SFX_VOLUME_STORAGE_KEY = HZS_STORAGE_KEYS.SFX_VOLUME;
export const HAPTICS_STORAGE_KEY = HZS_STORAGE_KEYS.HAPTICS;
export const AUDIO_SETTINGS_CHANGE_EVENT = 'hzs:audio-settings-change';

const DEFAULT_SFX_VOLUME = 0.8;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return value === Number.POSITIVE_INFINITY ? 1 : 0;
  }
  return Math.max(0, Math.min(1, value));
}

function dispatchAudioSettingsChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUDIO_SETTINGS_CHANGE_EVENT));
  }
}

export function triggerHaptic(kind: 'light' | 'medium' | 'success' | 'stamp'): void {
  if (!soundManager.getHapticsEnabled()) return;
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const ua = (navigator as Navigator & { userActivation?: { isActive?: boolean } }).userActivation;
    if (ua && !ua.isActive) return;
    if (kind === 'light') {
      navigator.vibrate(10);
    } else if (kind === 'stamp') {
      navigator.vibrate(15);
    } else if (kind === 'medium') {
      navigator.vibrate(22);
    } else {
      navigator.vibrate([16, 40, 24]);
    }
  } catch {
    // Safe no-op on Safari iOS or restricted runtimes
  }
}

class StudySoundManager {
  private ctx: AudioContext | null = null;
  private enabled = readStorageBoolean(SOUND_ENABLED_STORAGE_KEY, true);
  private sfxVolume = clamp01(readStorageNumber(SFX_VOLUME_STORAGE_KEY, DEFAULT_SFX_VOLUME));
  private hapticsEnabled = readStorageBoolean(HAPTICS_STORAGE_KEY, true);
  private recordingSuspended = false;
  private lifecycleBound = false;

  constructor() {
    this.bindLifecycleResume();
  }

  private handleVisibilityResume = (): void => {
    try {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      if (!this.recordingSuspended) {
        this.resumeAudioContext();
      }
    } catch {
      // Safe no-op in non-DOM / SSR / restricted Safari environments
    }
  };

  private bindLifecycleResume(): void {
    if (this.lifecycleBound) return;
    try {
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', this.handleVisibilityResume);
        this.lifecycleBound = true;
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('pageshow', this.handleVisibilityResume, { passive: true });
        this.lifecycleBound = true;
      }
    } catch {
      // Safe no-op in Node test runtimes
    }
  }

  /**
   * Passively resumes a suspended/interrupted AudioContext on iOS Safari
   * when returning from background apps (e.g. switching back from Anki!).
   */
  resumeAudioContext(): boolean {
    if (!this.enabled || this.recordingSuspended) return false;
    try {
      if (!this.ctx) return false;
      const state = this.ctx.state as string;
      if (state === 'suspended' || state === 'interrupted') {
        const res = this.ctx.resume();
        if (res && typeof res.catch === 'function') {
          void res.catch(() => {
            // Safari may require a user gesture before unlocking audio
          });
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Suspends SFX playback cleanly while microphone recording or Web Speech Recognition is active
   * so WebAudio output never bleeds into the mic or collides with iOS AudioSession routing.
   */
  suspendForRecording(): void {
    this.recordingSuspended = true;
    try {
      if (this.ctx && this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
        const res = this.ctx.suspend();
        if (res && typeof res.catch === 'function') {
          void res.catch(() => {});
        }
      }
    } catch {
      // ignore
    }
  }

  resumeAfterRecording(): void {
    this.recordingSuspended = false;
    this.resumeAudioContext();
  }

  isRecordingSuspended(): boolean {
    return this.recordingSuspended;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(value: boolean): void {
    this.enabled = Boolean(value);
    writeStorageBoolean(SOUND_ENABLED_STORAGE_KEY, this.enabled);
    dispatchAudioSettingsChange();
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setSfxVolume(value: number): void {
    this.sfxVolume = clamp01(value);
    writeStorageNumber(SFX_VOLUME_STORAGE_KEY, this.sfxVolume);
    dispatchAudioSettingsChange();
  }

  getHapticsEnabled(): boolean {
    return this.hapticsEnabled;
  }

  setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = Boolean(enabled);
    writeStorageBoolean(HAPTICS_STORAGE_KEY, this.hapticsEnabled);
    dispatchAudioSettingsChange();
  }

  syncFromStorage(): void {
    this.enabled = readStorageBoolean(SOUND_ENABLED_STORAGE_KEY, true);
    this.sfxVolume = clamp01(readStorageNumber(SFX_VOLUME_STORAGE_KEY, DEFAULT_SFX_VOLUME));
    this.hapticsEnabled = readStorageBoolean(HAPTICS_STORAGE_KEY, true);
    dispatchAudioSettingsChange();
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || this.recordingSuspended || typeof window === 'undefined') return null;
    this.bindLifecycleResume();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    const ctxState = this.ctx?.state as string | undefined;
    if (this.ctx && (ctxState === 'suspended' || ctxState === 'interrupted')) {
      try {
        const res = this.ctx.resume();
        if (res && typeof res.catch === 'function') {
          void res.catch(() => {});
        }
      } catch {
        // ignore
      }
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const scaledVolume = Math.max(0.0002, volume * this.sfxVolume);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledVolume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Crisp subtle woodblock/brush snap when a single Hanzi stroke completes cleanly */
  playStrokeSnap(): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.05);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.09 * this.sfxVolume), now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
    triggerHaptic('light');
  }

  /** Soft stone-and-paper chop seal stamp SFX when achieving >= 85% mastery or finishing a day */
  playSealStamp(): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm muffled chop thud
    const thudOsc = ctx.createOscillator();
    const thudFilter = ctx.createBiquadFilter();
    const thudGain = ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(165, now);
    thudOsc.frequency.exponentialRampToValueAtTime(64, now + 0.09);
    thudFilter.type = 'lowpass';
    thudFilter.frequency.setValueAtTime(420, now);
    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.14 * this.sfxVolume), now + 0.008);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    thudOsc.connect(thudFilter);
    thudFilter.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now);
    thudOsc.stop(now + 0.12);

    // Subtle cinnabar seal release chime
    this.tone(783.99, 0.14, 'sine', 0.045, 0.045);
    triggerHaptic('stamp');
  }

  /** Warm pentatonic harp arpeggio when a full Hanzi character or lesson drill finishes */
  playCharComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.tone(freq, 0.22, 'sine', 0.075, idx * 0.065);
    });
    triggerHaptic('success');
  }

  /** Bright confirmation chime for correct answers */
  playCorrect(): void {
    this.tone(659.25, 0.1, 'sine', 0.075, 0);
    this.tone(880.0, 0.14, 'sine', 0.08, 0.075);
    this.tone(1174.66, 0.2, 'triangle', 0.075, 0.15);
    triggerHaptic('light');
  }

  /** Gentle low studio tap for incorrect answers or reversed strokes (calm, never harsh) */
  playWrong(): void {
    this.tone(280, 0.12, 'triangle', 0.07, 0);
    this.tone(215, 0.18, 'triangle', 0.065, 0.09);
    triggerHaptic('medium');
  }

  /**
   * Synthetic acoustic reference pitch contour for Mandarin Tones 1–5 (Chao 5-level glide).
   * Useful both as ear-training reference and fallback when device TTS lacks a zh-CN voice.
   */
  playToneCue(tone: 1 | 2 | 3 | 4 | 5): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = tone === 5 ? 0.18 : tone === 3 ? 0.46 : 0.36;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);

    // Chao levels anchored around comfortable vocal reference (220Hz = level 1 .. 350Hz = level 5)
    if (tone === 1) {
      // 55: High flat
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.linearRampToValueAtTime(340, now + duration);
    } else if (tone === 2) {
      // 35: Mid rising
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(355, now + duration);
    } else if (tone === 3) {
      // 214: Low dipping then rising
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(175, now + duration * 0.55);
      osc.frequency.exponentialRampToValueAtTime(285, now + duration);
    } else if (tone === 4) {
      // 51: High sharp falling
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(170, now + duration);
    } else {
      // 5 (Neutral): short mid-low soft tap
      osc.frequency.setValueAtTime(255, now);
      osc.frequency.linearRampToValueAtTime(235, now + duration);
    }

    const peak = Math.max(0.0002, 0.1 * this.sfxVolume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.025);
    gain.gain.setValueAtTime(peak * 0.9, now + Math.max(0.04, duration - 0.06));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }
}

export const soundManager = new StudySoundManager();

export function getSfxVolume(): number {
  return soundManager.getSfxVolume();
}

export function setSfxVolume(v: number): void {
  soundManager.setSfxVolume(v);
}

export function getHapticsEnabled(): boolean {
  return soundManager.getHapticsEnabled();
}

export function setHapticsEnabled(on: boolean): void {
  soundManager.setHapticsEnabled(on);
}

export function resumeAudioContext(): boolean {
  return soundManager.resumeAudioContext();
}

export function suspendAudioForRecording(): void {
  soundManager.suspendForRecording();
}

export function resumeAudioAfterRecording(): void {
  soundManager.resumeAfterRecording();
}
