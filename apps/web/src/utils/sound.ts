import { loadSoundEnabled, saveSoundEnabled } from './storage';

class SoundManager {
  private ctx: AudioContext | null = null;
  private enabled = loadSoundEnabled();

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(value: boolean): void {
    this.enabled = value;
    saveSoundEnabled(value);
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
}

export const soundManager = new SoundManager();
