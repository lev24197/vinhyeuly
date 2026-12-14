import { loadSoundEnabled, saveSoundEnabled } from './storage';

const MUSIC_KEY = 'gg2d_music_enabled_v1';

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

// Cozy warm Lo-Fi progression: Fmaj7 -> Em7 -> Dm7 -> Cmaj7
const LOFI_CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Em7
  [146.83, 174.61, 220.0, 261.63], // Dm7
  [130.81, 164.81, 196.0, 246.94], // Cmaj7
];

class SoundManager {
  private ctx: AudioContext | null = null;
  private enabled = loadSoundEnabled();
  private musicEnabled = loadMusicEnabled();
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicMasterGain: GainNode | null = null;
  private musicChordIndex = 0;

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
  }

  private getCtx(force = false): AudioContext | null {
    if ((!this.enabled && !force) || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume();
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
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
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

    const chord = LOFI_CHORDS[this.musicChordIndex % LOFI_CHORDS.length];
    this.musicChordIndex = (this.musicChordIndex + 1) % LOFI_CHORDS.length;

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(760, now);
    filter.Q.setValueAtTime(0.7, now);
    filter.connect(this.musicMasterGain);

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      // Subtle gentle lo-fi detune warmth
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 3.5, now);

      const start = now + idx * 0.045;
      noteGain.gain.setValueAtTime(0.0001, start);
      noteGain.gain.linearRampToValueAtTime(idx === 0 ? 0.018 : 0.011, start + 0.28);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, start + 3.2);

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(start);
      osc.stop(start + 3.3);
    });
  }

  private startMusicLoop(): void {
    if (this.musicTimer || typeof window === 'undefined') return;
    const ctx = this.getCtx();
    if (!ctx) return;

    if (!this.musicMasterGain) {
      this.musicMasterGain = ctx.createGain();
      this.musicMasterGain.gain.setValueAtTime(0.9, ctx.currentTime);
      this.musicMasterGain.connect(ctx.destination);
    } else {
      this.musicMasterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.musicMasterGain.gain.setTargetAtTime(0.9, ctx.currentTime, 0.15);
    }

    this.playLofiChord();
    this.musicTimer = setInterval(() => {
      this.playLofiChord();
    }, 3400);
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
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.005);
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
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.01);

    this.tone(420, 0.045, 'triangle', 0.04, 0.015);
  }

  /** Dramatic celebratory impact for Chặt Heo, Đá Ngựa, Tứ Quý, Ù! */
  playBigHit(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Low punchy thump
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(160, now);
    bass.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    bassGain.gain.setValueAtTime(0.001, now);
    bassGain.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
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
}

export const soundManager = new SoundManager();
