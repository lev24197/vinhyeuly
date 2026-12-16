import { useEffect, useRef, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import { getSfxVolume, soundManager, triggerHaptic } from '../../utils/sound';

export type SoundboardEffectId =
  | 'clap'
  | 'laugh'
  | 'kiss'
  | 'fanfare'
  | 'gasp'
  | 'drumroll'
  | 'wow_chime'
  | 'oops_slide'
  | 'heart_bloom';

export interface SoundboardItem {
  id: SoundboardEffectId;
  emoji: string;
  label: string;
  accent: string;
}

export const COUPLE_SOUNDBOARD_ITEMS: readonly SoundboardItem[] = [
  { id: 'clap', emoji: '👏', label: 'Vỗ tay', accent: 'from-amber-400 to-orange-500' },
  { id: 'laugh', emoji: '😂', label: 'Cười vang', accent: 'from-emerald-400 to-teal-500' },
  { id: 'kiss', emoji: '😘', label: 'Chụt chụt', accent: 'from-rose-400 to-pink-500' },
  { id: 'fanfare', emoji: '🎺', label: 'Chúc mừng', accent: 'from-yellow-400 to-amber-500' },
  { id: 'gasp', emoji: '😲', label: 'Hết hồn', accent: 'from-sky-400 to-indigo-500' },
  { id: 'drumroll', emoji: '🥁', label: 'Hồi hộp', accent: 'from-violet-400 to-fuchsia-500' },
  { id: 'wow_chime', emoji: '🌟', label: 'Đỉnh Quá!', accent: 'from-amber-300 to-yellow-500' },
  { id: 'oops_slide', emoji: '😱', label: 'Ối Giời Ơi!', accent: 'from-cyan-400 to-blue-500' },
  { id: 'heart_bloom', emoji: '💖', label: 'Yêu Quá Đi!', accent: 'from-pink-400 to-rose-500' },
] as const;

let sharedSoundboardCtx: AudioContext | null = null;

function getSoundboardAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!soundManager.isEnabled()) return null;
  const vol = getSfxVolume();
  if (vol <= 0.001) return null;

  if (!sharedSoundboardCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sharedSoundboardCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  const ctxState = sharedSoundboardCtx.state as string;
  if (ctxState === 'suspended' || ctxState === 'interrupted') {
    void sharedSoundboardCtx.resume().catch(() => undefined);
  }
  return sharedSoundboardCtx;
}

function scheduleNoiseBurst(
  ctx: AudioContext,
  startSec: number,
  durationSec: number,
  filterHz: number,
  q: number,
  peakGain: number
): void {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    const env = Math.pow(1 - i / sampleCount, 1.8);
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterHz, startSec);
  filter.Q.setValueAtTime(q, startSec);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.0002, peakGain), startSec);
  gain.gain.exponentialRampToValueAtTime(0.0001, startSec + durationSec);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(startSec);
  src.stop(startSec + durationSec + 0.02);
}

function scheduleTone(
  ctx: AudioContext,
  startSec: number,
  durationSec: number,
  startHz: number,
  endHz: number,
  wave: OscillatorType,
  peakGain: number
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(startHz, startSec);
  if (endHz !== startHz) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), startSec + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, startSec);
  gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startSec + Math.min(0.02, durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startSec + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startSec);
  osc.stop(startSec + durationSec + 0.02);
}

/**
 * Pure procedural WebAudio soundboard synthesizer (100% offline PWA, zero external MP3s!).
 * Respects global mute (`soundManager.isEnabled()`) and `getSfxVolume()`.
 */
export function playSoundboardEffect(id: SoundboardEffectId): void {
  const ctx = getSoundboardAudioCtx();
  if (!ctx) return;
  const vol = getSfxVolume();
  const now = ctx.currentTime;

  switch (id) {
    case 'clap': {
      // Staggered cheerful crowd hand-claps
      const offsets = [0, 0.09, 0.17, 0.27, 0.36, 0.48];
      offsets.forEach((off, idx) => {
        scheduleNoiseBurst(
          ctx,
          now + off,
          0.075,
          1350 + (idx % 3) * 240,
          1.3,
          (idx === offsets.length - 1 ? 0.16 : 0.12) * vol
        );
      });
      break;
    }

    case 'laugh': {
      // Playful bouncy cartoon giggle syllables ("hahaha!")
      const notes = [520, 640, 560, 680, 590, 740];
      notes.forEach((hz, idx) => {
        scheduleTone(ctx, now + idx * 0.085, 0.075, hz, hz * 0.78, 'triangle', 0.11 * vol);
      });
      break;
    }

    case 'kiss': {
      // Cute romantic "mwah!" pop sweep + tiny air release
      scheduleTone(ctx, now, 0.09, 340, 920, 'sine', 0.13 * vol);
      scheduleTone(ctx, now + 0.085, 0.11, 980, 420, 'sine', 0.12 * vol);
      scheduleNoiseBurst(ctx, now + 0.07, 0.055, 2900, 2.0, 0.08 * vol);
      break;
    }

    case 'fanfare': {
      // Bright celebratory royal horn arpeggio (C5 - E5 - G5 - C6!)
      const chord: readonly [number, number, number][] = [
        [0, 0.12, 523.25],
        [0.11, 0.12, 659.25],
        [0.22, 0.12, 783.99],
        [0.34, 0.38, 1046.5],
      ];
      for (const [off, dur, hz] of chord) {
        scheduleTone(ctx, now + off, dur, hz, hz, 'triangle', 0.12 * vol);
        scheduleTone(ctx, now + off, dur, hz * 0.5, hz * 0.5, 'sine', 0.07 * vol);
      }
      break;
    }

    case 'gasp': {
      // Dramatic surprised cartoon pitch glide + breathy swoosh
      scheduleTone(ctx, now, 0.24, 290, 880, 'sine', 0.12 * vol);
      scheduleNoiseBurst(ctx, now + 0.02, 0.22, 2100, 1.8, 0.09 * vol);
      break;
    }

    case 'drumroll': {
      // Escalating suspense snare taps culminating in a punchy tom hit
      for (let i = 0; i < 8; i++) {
        const off = i * 0.062;
        const amp = (0.055 + i * 0.011) * vol;
        scheduleNoiseBurst(ctx, now + off, 0.048, 1700 + i * 90, 1.5, amp);
        scheduleTone(ctx, now + off, 0.045, 165 + i * 6, 110, 'triangle', amp * 0.75);
      }
      // Final climax hit
      scheduleTone(ctx, now + 0.54, 0.26, 220, 72, 'sine', 0.18 * vol);
      scheduleNoiseBurst(ctx, now + 0.54, 0.22, 2600, 0.9, 0.12 * vol);
      break;
    }

    case 'wow_chime': {
      // Sparkling ascending 4-note pentatonic harp arpeggio
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((hz, idx) => {
        const start = now + idx * 0.055;
        scheduleTone(ctx, start, 0.26, hz, hz, 'sine', 0.1 * vol);
        scheduleTone(ctx, start + 0.01, 0.15, hz * 2, hz * 2, 'triangle', 0.035 * vol);
      });
      break;
    }

    case 'oops_slide': {
      // Playful comical descending triangle slide whistle
      scheduleTone(ctx, now, 0.36, 920, 230, 'triangle', 0.14 * vol);
      scheduleTone(ctx, now + 0.04, 0.28, 1280, 340, 'sine', 0.045 * vol);
      break;
    }

    case 'heart_bloom': {
      // Warm dreamy 3-note music-box major-7th chord
      const notes = [523.25, 659.25, 783.99, 987.77];
      notes.forEach((hz, idx) => {
        const start = now + idx * 0.065;
        scheduleTone(ctx, start, 0.45, hz, hz, 'sine', 0.095 * vol);
        scheduleTone(ctx, start + 0.02, 0.32, hz * 0.5, hz * 0.5, 'triangle', 0.035 * vol);
      });
      break;
    }
  }
}

export interface CoupleSoundboardProps {
  compact?: boolean;
  align?: 'left' | 'right';
  direction?: 'up' | 'down';
  disabled?: boolean;
  className?: string;
  onPlayEffect?: (id: SoundboardEffectId) => void;
}

export function CoupleSoundboard({
  compact = false,
  align = 'right',
  direction = 'down',
  disabled = false,
  className = '',
  onPlayEffect,
}: CoupleSoundboardProps) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<SoundboardEffectId | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleTrigger = (item: SoundboardItem) => {
    if (disabled) return;
    playSoundboardEffect(item.id);
    triggerHaptic('light');
    onPlayEffect?.(item.id);
    setActiveId(item.id);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setActiveId(null);
      flashTimerRef.current = null;
    }, 650);
  };

  const positionClass = `${direction === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${
    align === 'left' ? 'left-0' : 'right-0'
  }`;

  return (
    <div ref={containerRef} className={`relative inline-flex ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Mở bảng hiệu ứng âm thanh cặp đôi"
        title="Bảng hiệu ứng âm thanh vui nhộn"
        data-couple-soundboard-trigger="true"
        className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 cursor-pointer select-none whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
          compact ? 'px-2 py-0.5 text-[10px] leading-tight' : 'px-2.5 py-1 text-[11px] leading-tight'
        } ${
          open
            ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white border-amber-200/80 shadow-sm'
            : 'bg-gradient-to-r from-indigo-600/95 to-violet-600/95 text-white border-indigo-300/60 hover:brightness-110 shadow-sm'
        }`}
      >
        <Volume2 className="w-3 h-3 shrink-0" />
        <span>Hiệu ứng</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Bảng hiệu ứng âm thanh cặp đôi"
          data-couple-soundboard-popover="true"
          className={`absolute ${positionClass} z-[65] w-[274px] sm:w-[306px] max-w-[calc(100vw-20px)] rounded-2xl border border-indigo-300/45 bg-[#1B1330] text-white shadow-2xl p-2 space-y-2`}
        >
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/10">
            <span className="text-[11px] font-extrabold text-amber-200 flex items-center gap-1">
              <span aria-hidden="true">🔊</span>
              <span>Hiệu ứng phòng chơi ({COUPLE_SOUNDBOARD_ITEMS.length})</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label="Đóng bảng hiệu ứng âm thanh"
              className="p-0.5 rounded-lg text-violet-200 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {COUPLE_SOUNDBOARD_ITEMS.map((item) => {
              const isPlaying = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-soundboard-id={item.id}
                  aria-label={`Phát hiệu ứng âm thanh: ${item.label}`}
                  aria-pressed={isPlaying}
                  title={`Phát hiệu ứng ${item.label}`}
                  onClick={() => handleTrigger(item)}
                  className={`flex flex-col items-center justify-center gap-0.5 px-1.5 py-1.5 rounded-xl border text-center text-[10px] font-extrabold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer min-w-0 ${
                    isPlaying
                      ? `bg-gradient-to-r ${item.accent} text-slate-950 border-white shadow-md scale-[1.03]`
                      : 'bg-white/8 hover:bg-white/15 border-white/15 text-rose-50'
                  }`}
                >
                  <span aria-hidden="true" className="text-sm leading-none">
                    {item.emoji}
                  </span>
                  <span className="truncate max-w-full leading-tight">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
