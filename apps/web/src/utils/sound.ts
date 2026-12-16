import { loadSoundEnabled, saveSoundEnabled } from './storage';

export type BgmTrackId = 'sakura' | 'piano' | 'cafe' | 'dalat' | 'phuquoc' | 'tokyo';

export const BGM_TRACK_IDS: readonly BgmTrackId[] = [
  'sakura',
  'piano',
  'cafe',
  'dalat',
  'phuquoc',
  'tokyo',
];

const MUSIC_KEY = 'gg2d_music_enabled_v1';
const BGM_VOLUME_KEY = 'gg2d_bgm_vol_v1';
const SFX_VOLUME_KEY = 'gg2d_sfx_vol_v1';
const HAPTICS_KEY = 'gg2d_haptics_v1';
const DEFAULT_BGM_VOLUME = 0.7;
const DEFAULT_SFX_VOLUME = 0.85;

export const BGM_TRACK_STORAGE_KEY = 'gg2d_bgm_track_v1';
export const BGM_TRACK_CHANGE_EVENT = 'gg2d:bgm-track-change';
export const AUDIO_SETTINGS_CHANGE_EVENT = 'gg2d-audio-settings-change';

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

function loadVolume(key: string, fallback: number): number {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clamp01(parsed) : fallback;
  } catch {
    return fallback;
  }
}

function saveVolume(key: string, value: number): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, String(clamp01(value)));
  } catch {
    // ignore
  }
}

function loadHapticsSetting(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(HAPTICS_KEY);
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

function saveHapticsSetting(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(HAPTICS_KEY, String(enabled));
  } catch {
    // ignore
  }
}

export function isValidBgmTrack(value: unknown): value is BgmTrackId {
  return (
    value === 'sakura' ||
    value === 'piano' ||
    value === 'cafe' ||
    value === 'dalat' ||
    value === 'phuquoc' ||
    value === 'tokyo'
  );
}

function loadMusicEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(MUSIC_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveMusicEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(MUSIC_KEY, String(enabled));
  } catch {
    // ignore
  }
}

function loadBgmTrack(): BgmTrackId {
  try {
    if (typeof localStorage === 'undefined') return 'sakura';
    const raw = localStorage.getItem(BGM_TRACK_STORAGE_KEY);
    return isValidBgmTrack(raw) ? raw : 'sakura';
  } catch {
    return 'sakura';
  }
}

function saveBgmTrack(track: BgmTrackId): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(BGM_TRACK_STORAGE_KEY, track);
  } catch {
    // ignore
  }
}

interface BgmTrackDefinition {
  intervalMs: number;
  cutoffHz: number;
  staggerSec: number;
  decaySec: number;
  chords: number[][];
  melodyNotes?: number[];
  wave: OscillatorType;
}

const BGM_TRACKS: Record<BgmTrackId, BgmTrackDefinition> = {
  // Warm Japanese Lo-Fi pentatonic chime progression: Fmaj7 -> Em7 -> Dm7 -> Cmaj7
  sakura: {
    intervalMs: 3400,
    cutoffHz: 840,
    staggerSec: 0.05,
    decaySec: 3.15,
    wave: 'triangle',
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ],
    melodyNotes: [659.25, 587.33, 523.25, 783.99, 880.0, 659.25, 523.25, 587.33],
  },
  // Soft midnight electric-piano arpeggio chords: Am9 -> Fmaj9 -> Cmaj7 -> G6
  piano: {
    intervalMs: 3100,
    cutoffHz: 1120,
    staggerSec: 0.24,
    decaySec: 2.7,
    wave: 'sine',
    chords: [
      [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [130.81, 196.0, 246.94, 329.63, 392.0], // Cmaj7
      [196.0, 246.94, 293.66, 329.63, 440.0], // G6
    ],
  },
  // Relaxed jazzy Rhodes 7th chords: Dm9 -> G13 -> Cmaj9 -> A7b13
  cafe: {
    intervalMs: 3600,
    cutoffHz: 700,
    staggerSec: 0.035,
    decaySec: 3.35,
    wave: 'triangle',
    chords: [
      [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9
      [196.0, 246.94, 293.66, 329.63, 349.23], // G13
      [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
      [110.0, 196.0, 277.18, 311.13, 329.63], // A7alt
    ],
    melodyNotes: [523.25, 493.88, 440.0, 392.0],
  },
  // Dreamy nostalgic Da Lat midnight Rhodes progression: Em9 -> Cmaj7 -> Am9 -> B7
  dalat: {
    intervalMs: 3800,
    cutoffHz: 760,
    staggerSec: 0.09,
    decaySec: 3.5,
    wave: 'triangle',
    chords: [
      [164.81, 196.0, 246.94, 293.66, 369.99], // Em9
      [130.81, 196.0, 246.94, 329.63, 392.0], // Cmaj7
      [110.0, 196.0, 246.94, 261.63, 329.63], // Am9
      [123.47, 185.0, 220.0, 311.13, 369.99], // B7
    ],
    melodyNotes: [739.99, 659.25, 587.33, 493.88, 659.25, 783.99, 739.99, 622.25],
  },
  // Dreamy Phu Quoc ocean-night Rhodes progression: Fmaj9 -> Em7 -> Dm9 -> Cmaj7 + gentle surf swell
  phuquoc: {
    intervalMs: 4100,
    cutoffHz: 820,
    staggerSec: 0.08,
    decaySec: 3.7,
    wave: 'sine',
    chords: [
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
      [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
      [130.81, 164.81, 196.0, 246.94, 329.63], // Cmaj7
    ],
    melodyNotes: [659.25, 783.99, 587.33, 523.25, 659.25, 587.33, 440.0, 523.25],
  },
  // Smooth Japanese City-Pop / Jazz Rhodes progression: Fm11 -> Bb13 -> Ebmaj9 -> Cm11
  tokyo: {
    intervalMs: 3250,
    cutoffHz: 940,
    staggerSec: 0.065,
    decaySec: 3.05,
    wave: 'triangle',
    chords: [
      [174.61, 207.65, 311.13, 392.0, 466.16], // Fm11
      [116.54, 207.65, 293.66, 392.0, 466.16], // Bb13
      [155.56, 196.0, 233.08, 293.66, 349.23], // Ebmaj9
      [130.81, 155.56, 233.08, 293.66, 349.23], // Cm11
    ],
    melodyNotes: [698.46, 622.25, 587.33, 466.16, 587.33, 622.25, 783.99, 698.46],
  },
};

export function triggerHaptic(kind: 'light' | 'medium' | 'success'): void {
  if (!soundManager.getHapticsEnabled()) return;
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (kind === 'light') {
      navigator.vibrate(12);
    } else if (kind === 'medium') {
      navigator.vibrate(25);
    } else {
      navigator.vibrate([18, 45, 28]);
    }
  } catch {
    // Safe no-op on Safari iOS or restricted runtimes
  }
}

class SoundManager {
  private ctx: AudioContext | null = null;
  private enabled = loadSoundEnabled();
  private musicEnabled = loadMusicEnabled();
  private bgmTrack: BgmTrackId = loadBgmTrack();
  private bgmVolume = loadVolume(BGM_VOLUME_KEY, DEFAULT_BGM_VOLUME);
  private sfxVolume = loadVolume(SFX_VOLUME_KEY, DEFAULT_SFX_VOLUME);
  private hapticsEnabled = loadHapticsSetting();
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicMasterGain: GainNode | null = null;
  private surfNoiseBuffer: AudioBuffer | null = null;
  private musicChordIndex = 0;
  private lifecycleBound = false;

  constructor() {
    this.bindLifecycleResume();
  }

  private handleVisibilityResume = (): void => {
    try {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      this.resumeAudioContext();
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
      // Safe no-op in SSR / Node test runtimes
    }
  }

  /**
   * Passively resumes a suspended/interrupted AudioContext (critical on iOS Safari
   * when returning from Zalo/Messenger after copying or pasting a room invite code).
   */
  resumeAudioContext(): boolean {
    if (!this.enabled) return false;
    try {
      if (!this.ctx) {
        if (this.musicEnabled && typeof window !== 'undefined') {
          this.startMusicLoop();
          return this.ctx !== null;
        }
        return false;
      }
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
      if (this.musicEnabled && !this.musicTimer && typeof window !== 'undefined') {
        this.startMusicLoop();
      }
      return false;
    } catch {
      return false;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(value: boolean): void {
    this.enabled = value;
    saveSoundEnabled(value);
    if (!value) {
      this.stopMusicLoop();
    } else if (this.musicEnabled) {
      this.startMusicLoop();
    }
    dispatchAudioSettingsChange();
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  setMusicEnabled(value: boolean): void {
    this.musicEnabled = value;
    saveMusicEnabled(value);
    if (value && this.enabled) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
    dispatchAudioSettingsChange();
  }

  getBgmVolume(): number {
    return this.bgmVolume;
  }

  setBgmVolume(v: number): void {
    const next = clamp01(v);
    this.bgmVolume = next;
    saveVolume(BGM_VOLUME_KEY, next);
    if (this.ctx && this.musicMasterGain && this.musicEnabled && this.enabled) {
      const now = this.ctx.currentTime;
      const targetGain = next <= 0.001 ? 0.0001 : next * 1.25;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setTargetAtTime(targetGain, now, 0.06);
    }
    dispatchAudioSettingsChange();
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setSfxVolume(v: number): void {
    const next = clamp01(v);
    this.sfxVolume = next;
    saveVolume(SFX_VOLUME_KEY, next);
    dispatchAudioSettingsChange();
  }

  getHapticsEnabled(): boolean {
    return this.hapticsEnabled;
  }

  setHapticsEnabled(on: boolean): void {
    this.hapticsEnabled = Boolean(on);
    saveHapticsSetting(this.hapticsEnabled);
    dispatchAudioSettingsChange();
  }

  getBgmTrack(): BgmTrackId {
    return this.bgmTrack;
  }

  setBgmTrack(track: BgmTrackId): void {
    const safe: BgmTrackId = isValidBgmTrack(track) ? track : 'sakura';
    this.bgmTrack = safe;
    saveBgmTrack(safe);
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
      this.musicChordIndex = 0;
      if (this.enabled && this.musicEnabled) {
        this.startMusicLoop();
      }
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<BgmTrackId>(BGM_TRACK_CHANGE_EVENT, { detail: safe }));
    }
  }

  private getCtx(force = false): AudioContext | null {
    if ((!this.enabled && !force) || typeof window === 'undefined') return null;
    this.bindLifecycleResume();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    const ctxState = this.ctx?.state as string | undefined;
    if (this.ctx && (ctxState === 'suspended' || ctxState === 'interrupted')) {
      try {
        const res = this.ctx.resume();
        if (res && typeof res.catch === 'function') {
          void res.catch(() => {
            // Safe no-op until user gesture unlocks iOS AudioContext
          });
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

  private playLofiChord(): void {
    if (!this.enabled || !this.musicEnabled) return;
    const ctx = this.getCtx();
    if (!ctx || !this.musicMasterGain) return;

    const trackDef = BGM_TRACKS[this.bgmTrack] ?? BGM_TRACKS.sakura;
    const step = this.musicChordIndex;
    const chord = trackDef.chords[step % trackDef.chords.length];
    this.musicChordIndex = step + 1;

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(trackDef.cutoffHz, now);
    filter.Q.setValueAtTime(
      this.bgmTrack === 'cafe' ? 1.1 : this.bgmTrack === 'tokyo' ? 0.95 : 0.7,
      now
    );
    filter.connect(this.musicMasterGain);

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : trackDef.wave;
      // Subtle gentle lo-fi detune warmth
      osc.frequency.setValueAtTime(freq, now);
      const detuneAmt =
        this.bgmTrack === 'piano' ? 1.8 : this.bgmTrack === 'tokyo' ? 2.6 : 3.5;
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * detuneAmt, now);

      const start = now + idx * trackDef.staggerSec;
      const peak =
        idx === 0
          ? 0.017
          : this.bgmTrack === 'piano'
            ? 0.013
            : this.bgmTrack === 'tokyo'
              ? 0.011
              : 0.01;
      noteGain.gain.setValueAtTime(0.0001, start);
      noteGain.gain.linearRampToValueAtTime(
        peak,
        start + (this.bgmTrack === 'piano' ? 0.06 : this.bgmTrack === 'tokyo' ? 0.14 : 0.24)
      );
      noteGain.gain.exponentialRampToValueAtTime(0.0001, start + trackDef.decaySec);

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(start);
      osc.stop(start + trackDef.decaySec + 0.08);
    });

    // Delicate top chime/tine melody note for sakura, cafe, dalat, phuquoc & tokyo tracks
    if (trackDef.melodyNotes && trackDef.melodyNotes.length > 0) {
      const melodyFreq = trackDef.melodyNotes[step % trackDef.melodyNotes.length];
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(melodyFreq, now + 0.55);
      chimeGain.gain.setValueAtTime(0.0001, now + 0.55);
      chimeGain.gain.linearRampToValueAtTime(
        this.bgmTrack === 'sakura'
          ? 0.009
          : this.bgmTrack === 'dalat' || this.bgmTrack === 'tokyo'
            ? 0.008
            : 0.007,
        now + 0.62
      );
      chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
      chime.connect(chimeGain);
      chimeGain.connect(filter);
      chime.start(now + 0.55);
      chime.stop(now + 2.15);

      if (this.bgmTrack === 'dalat' || this.bgmTrack === 'tokyo') {
        const echoDelay = this.bgmTrack === 'tokyo' ? 1.35 : 1.45;
        const echoFreq = trackDef.melodyNotes[(step + 1) % trackDef.melodyNotes.length];
        const echo = ctx.createOscillator();
        const echoGain = ctx.createGain();
        echo.type = 'sine';
        echo.frequency.setValueAtTime(echoFreq, now + echoDelay);
        echoGain.gain.setValueAtTime(0.0001, now + echoDelay);
        echoGain.gain.linearRampToValueAtTime(0.0055, now + echoDelay + 0.12);
        echoGain.gain.exponentialRampToValueAtTime(0.0001, now + echoDelay + 1.65);
        echo.connect(echoGain);
        echoGain.connect(filter);
        echo.start(now + echoDelay);
        echo.stop(now + echoDelay + 1.7);
      }
    }

    // Subtle filtered ocean surf swell for Phu Quoc beach-night ambience (100% procedural WebAudio)
    if (this.bgmTrack === 'phuquoc') {
      const surfDuration = 3.9;
      if (!this.surfNoiseBuffer || this.surfNoiseBuffer.sampleRate !== ctx.sampleRate) {
        const length = Math.floor(ctx.sampleRate * surfDuration);
        const buf = ctx.createBuffer(1, length, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        let smooth = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          smooth = smooth * 0.96 + white * 0.04;
          ch[i] = smooth * 2.4;
        }
        this.surfNoiseBuffer = buf;
      }

      const surfSrc = ctx.createBufferSource();
      surfSrc.buffer = this.surfNoiseBuffer;

      const surfFilter = ctx.createBiquadFilter();
      surfFilter.type = 'lowpass';
      surfFilter.Q.setValueAtTime(0.8, now);
      surfFilter.frequency.setValueAtTime(220, now);
      surfFilter.frequency.linearRampToValueAtTime(580, now + 1.65);
      surfFilter.frequency.linearRampToValueAtTime(210, now + surfDuration);

      const surfGain = ctx.createGain();
      surfGain.gain.setValueAtTime(0.0001, now);
      surfGain.gain.linearRampToValueAtTime(0.0065, now + 1.6);
      surfGain.gain.exponentialRampToValueAtTime(0.0001, now + surfDuration);

      surfSrc.connect(surfFilter);
      surfFilter.connect(surfGain);
      surfGain.connect(this.musicMasterGain);
      surfSrc.start(now);
      surfSrc.stop(now + surfDuration + 0.05);
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer || typeof window === 'undefined') return;
    const ctx = this.getCtx();
    if (!ctx) return;

    const targetGain = this.bgmVolume <= 0.001 ? 0.0001 : this.bgmVolume * 1.25;
    if (!this.musicMasterGain) {
      this.musicMasterGain = ctx.createGain();
      this.musicMasterGain.gain.setValueAtTime(targetGain, ctx.currentTime);
      this.musicMasterGain.connect(ctx.destination);
    } else {
      this.musicMasterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.musicMasterGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.15);
    }

    const trackDef = BGM_TRACKS[this.bgmTrack] ?? BGM_TRACKS.sakura;
    this.playLofiChord();
    this.musicTimer = setInterval(() => {
      this.playLofiChord();
    }, trackDef.intervalMs);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }
  }

  playDice(): void {
    this.tone(320, 0.06, 'triangle', 0.07, 0);
    this.tone(420, 0.06, 'triangle', 0.07, 0.07);
    this.tone(540, 0.08, 'triangle', 0.08, 0.14);
  }

  playCoin(): void {
    this.tone(1046.5, 0.12, 'sine', 0.08, 0);
    this.tone(1318.5, 0.22, 'sine', 0.08, 0.09);
  }

  playBuild(): void {
    this.tone(523.25, 0.1, 'triangle', 0.08, 0);
    this.tone(659.25, 0.1, 'triangle', 0.08, 0.08);
    this.tone(783.99, 0.2, 'triangle', 0.09, 0.16);
  }

  playCard(): void {
    this.tone(587.33, 0.1, 'sine', 0.07, 0);
    this.tone(880, 0.14, 'sine', 0.07, 0.07);
    this.tone(1174.66, 0.22, 'sine', 0.07, 0.14);
  }

  playReaction(): void {
    this.tone(680, 0.08, 'sine', 0.06, 0);
    this.tone(920, 0.12, 'sine', 0.06, 0.05);
  }

  playAlert(): void {
    this.tone(330, 0.14, 'sawtooth', 0.04, 0);
    this.tone(262, 0.22, 'sawtooth', 0.04, 0.12);
  }

  playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.28, 'triangle', 0.09, i * 0.11));
  }

  /** Tactile ceramic/wood stone click for Caro & board moves */
  playStone(): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.11 * this.sfxVolume), now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
    // Subtle crisp overtone click
    this.tone(1280, 0.03, 'sine', 0.035, 0.004);
  }

  /** Crisp playing-card flick / deal sound */
  playCardDeal(): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.075;
    const sampleRate = ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(2400, now);
    bandpass.frequency.exponentialRampToValueAtTime(950, now + duration);
    bandpass.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, 0.14 * this.sfxVolume), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.01);

    this.tone(420, 0.045, 'triangle', 0.04, 0.015);
  }

  /** Dramatic celebratory impact for Chặt Heo, Đá Ngựa, Tứ Quý, Ù! */
  playBigHit(): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Low punchy thump
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(160, now);
    bass.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.18 * this.sfxVolume), now + 0.01);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.28);

    // Bright fanfare sparkle
    this.tone(587.33, 0.14, 'triangle', 0.09, 0.03);
    this.tone(783.99, 0.16, 'triangle', 0.09, 0.09);
    this.tone(1174.66, 0.26, 'sine', 0.1, 0.16);
  }

  /** Bright cheerful chime for correct guesses */
  playCorrect(): void {
    this.tone(659.25, 0.11, 'sine', 0.08, 0);
    this.tone(880.0, 0.13, 'sine', 0.085, 0.08);
    this.tone(1318.51, 0.24, 'triangle', 0.09, 0.16);
  }

  /** Sparkling ascending 4-note pentatonic harp arpeggio ("Đỉnh Quá!") */
  playWowChime(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      this.tone(freq, 0.24, 'sine', 0.075, idx * 0.055);
      this.tone(freq * 2, 0.14, 'triangle', 0.025, idx * 0.055 + 0.01);
    });
  }

  /** Playful comical descending triangle slide whistle ("Ối Giời Ơi!") */
  playOopsSlide(): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.36);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, 0.12 * this.sfxVolume), now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /** Warm dreamy 3-note music-box major-7th chord ("Yêu Quá Đi!") */
  playHeartBloom(): void {
    const chord = [523.25, 659.25, 783.99, 987.77];
    chord.forEach((freq, idx) => {
      this.tone(freq, 0.42, 'sine', 0.065, idx * 0.065);
    });
  }
}

export const soundManager = new SoundManager();

export function getBgmTrack(): BgmTrackId {
  return soundManager.getBgmTrack();
}

export function setBgmTrack(track: BgmTrackId): void {
  soundManager.setBgmTrack(track);
}

export function getBgmVolume(): number {
  return soundManager.getBgmVolume();
}

export function setBgmVolume(v: number): void {
  soundManager.setBgmVolume(v);
}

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
