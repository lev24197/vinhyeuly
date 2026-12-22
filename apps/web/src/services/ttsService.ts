import { getToneTemplate } from '@mandarin-studio/shared/audio';
import type { MandarinTone } from '@mandarin-studio/shared/pinyin';
import {
  AUDIO_SPEED_CHANGE_EVENT,
  AUDIO_SPEED_STORAGE_KEY,
  getAudioSpeedPreference,
  setAudioSpeedPreference,
  subscribeAudioSpeed,
  type AudioSpeedPreference,
} from '../utils/audioSpeed';

export {
  AUDIO_SPEED_CHANGE_EVENT,
  AUDIO_SPEED_STORAGE_KEY,
  getAudioSpeedPreference,
  setAudioSpeedPreference,
  subscribeAudioSpeed,
  type AudioSpeedPreference,
};

interface NavigatorAudioSession {
  type?: 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
}

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: NavigatorAudioSession;
}

export interface TtsVoiceStatus {
  supported: boolean;
  hasChineseVoice: boolean;
  voiceName: string | null;
  voiceLang: string | null;
  usingSyntheticFallback: boolean;
}

export interface SpeakMandarinOptions {
  slow?: boolean;
  rate?: number;
  fallbackTones?: readonly { tone: MandarinTone; halfThird?: boolean }[];
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeWatchdog: number | null = null;
let voicePollTimer: number | null = null;
let voicePollAttempts = 0;
let voicesListenersBound = false;
let speakSeqId = 0;
let activeSyntheticCtx: AudioContext | null = null;
let activeSyntheticNodes: AudioNode[] = [];
let activeSyntheticTimer: number | null = null;
let currentSpeakingText: string | null = null;
let speakingSafetyTimer: number | null = null;

const voiceSubscribers = new Set<(status: TtsVoiceStatus) => void>();
const speechStateSubscribers = new Set<(speakingText: string | null) => void>();

function clearSpeakingSafetyTimer(): void {
  if (speakingSafetyTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(speakingSafetyTimer);
    speakingSafetyTimer = null;
  }
}

function setCurrentSpeakingText(next: string | null, autoClearMs?: number): void {
  clearSpeakingSafetyTimer();
  const changed = next !== currentSpeakingText;
  currentSpeakingText = next;
  if (next !== null && typeof window !== 'undefined') {
    const timeoutMs = Math.max(1200, Math.min(20000, autoClearMs ?? 8000));
    speakingSafetyTimer = window.setTimeout(() => {
      speakingSafetyTimer = null;
      if (currentSpeakingText === next) {
        currentSpeakingText = null;
        speechStateSubscribers.forEach((cb) => {
          try {
            cb(null);
          } catch {
            // ignore subscriber errors
          }
        });
      }
    }, timeoutMs);
  }
  if (changed) {
    speechStateSubscribers.forEach((cb) => {
      try {
        cb(currentSpeakingText);
      } catch {
        // ignore subscriber errors
      }
    });
  }
}

export function getCurrentSpeakingText(): string | null {
  return currentSpeakingText;
}

export function subscribeSpeechState(
  listener: (speakingText: string | null) => void
): () => void {
  speechStateSubscribers.add(listener);
  try {
    listener(currentSpeakingText);
  } catch {
    // ignore subscriber errors
  }
  return () => {
    speechStateSubscribers.delete(listener);
  };
}

function setIosAudioSessionPlayback(): void {
  try {
    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithAudioSession) : null;
    if (nav?.audioSession) {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on browsers without navigator.audioSession
  }
}

function isCantoneseVoice(voice: SpeechSynthesisVoice): boolean {
  const lang = (voice.lang || '').toLowerCase().replace(/_/g, '-');
  const name = (voice.name || '').toLowerCase();
  return (
    lang.startsWith('zh-hk') ||
    lang.startsWith('yue') ||
    name.includes('cantonese') ||
    name.includes('sinji') ||
    name.includes('sin-ji') ||
    name.includes('hong kong') ||
    name.includes('粤语')
  );
}

/**
 * Ranks SpeechSynthesis voices for standard Mandarin (`zh-CN`), explicitly excluding Cantonese (`zh-HK`).
 */
export function rankMandarinVoices(
  voices: readonly SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const voice of voices) {
    if (isCantoneseVoice(voice)) continue;

    const lang = (voice.lang || '').toLowerCase().replace(/_/g, '-');
    const name = (voice.name || '').toLowerCase();

    let score = -1;
    if (lang === 'zh-cn' || lang.startsWith('zh-cn-')) {
      score = 100;
    } else if (lang === 'zh' || lang === 'cmn-hans-cn' || lang === 'zh-hans-cn') {
      score = 92;
    } else if (lang.startsWith('zh-sg')) {
      score = 72;
    } else if (lang.startsWith('zh-tw')) {
      score = 62;
    } else {
      continue;
    }

    // Prefer enhanced / neural Mandarin voices
    if (name.includes('enhanced') || name.includes('premium') || name.includes('natural')) {
      score += 40;
    }
    if (name.includes('tingting') || name.includes('ting-ting')) {
      score += 30;
    }
    if (
      name.includes('xiaoxiao') ||
      name.includes('yunxi') ||
      name.includes('xiaoyi') ||
      name.includes('google 普通话') ||
      name.includes('google mandarin')
    ) {
      score += 35;
    }
    if (voice.localService) {
      score += 8;
    }

    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  return best;
}

function notifyVoiceSubscribers(): void {
  const status = getTtsVoiceStatus();
  voiceSubscribers.forEach((cb) => {
    try {
      cb(status);
    } catch {
      // ignore subscriber errors
    }
  });
}

function refreshVoices(): void {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return;
  }
  try {
    const list = window.speechSynthesis.getVoices();
    if (list && list.length > 0) {
      cachedVoices = list;
      if (voicePollTimer !== null) {
        window.clearInterval(voicePollTimer);
        voicePollTimer = null;
      }
      notifyVoiceSubscribers();
    }
  } catch {
    // ignore
  }
}

/**
 * Initializes `voiceschanged` listener and 1.5s retry polling for iOS Safari / Chrome lazy voice loading.
 */
export function primeTtsVoices(): void {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return;
  }
  refreshVoices();

  if (!voicesListenersBound) {
    voicesListenersBound = true;
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    } catch {
      // Fallback for older WebKit
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  }

  if (cachedVoices.length === 0 && voicePollTimer === null) {
    voicePollAttempts = 0;
    voicePollTimer = window.setInterval(() => {
      voicePollAttempts++;
      refreshVoices();
      if (cachedVoices.length > 0 || voicePollAttempts >= 4) {
        if (voicePollTimer !== null) {
          window.clearInterval(voicePollTimer);
          voicePollTimer = null;
        }
      }
    }, 1500);
  }
}

export function getTtsVoiceStatus(): TtsVoiceStatus {
  const supported =
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  if (!supported) {
    return {
      supported: false,
      hasChineseVoice: false,
      voiceName: null,
      voiceLang: null,
      usingSyntheticFallback: true,
    };
  }

  if (cachedVoices.length === 0) {
    refreshVoices();
  }

  const best = rankMandarinVoices(cachedVoices);
  return {
    supported: true,
    hasChineseVoice: best !== null,
    voiceName: best?.name ?? null,
    voiceLang: best?.lang ?? null,
    usingSyntheticFallback: best === null,
  };
}

export function subscribeTtsVoices(cb: (status: TtsVoiceStatus) => void): () => void {
  primeTtsVoices();
  voiceSubscribers.add(cb);
  cb(getTtsVoiceStatus());
  return () => {
    voiceSubscribers.delete(cb);
  };
}

/** Convenience alias for getTtsVoiceStatus(). */
export const getTtsStatus = getTtsVoiceStatus;

function clearWatchdog(): void {
  if (activeWatchdog !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeWatchdog);
    activeWatchdog = null;
  }
}

function stopSyntheticGlideInternal(): void {
  if (activeSyntheticTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeSyntheticTimer);
    activeSyntheticTimer = null;
  }
  for (const node of activeSyntheticNodes) {
    try {
      if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
        (node as OscillatorNode).stop();
      }
      node.disconnect();
    } catch {
      // ignore already-stopped nodes
    }
  }
  activeSyntheticNodes = [];
}

function getSyntheticAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!activeSyntheticCtx || activeSyntheticCtx.state === 'closed') {
    activeSyntheticCtx = new Ctor();
  }
  if (activeSyntheticCtx.state === 'suspended' || (activeSyntheticCtx.state as string) === 'interrupted') {
    void activeSyntheticCtx.resume().catch(() => {});
  }
  return activeSyntheticCtx;
}

/**
 * WebAudio dual-bandpass vowel formant (`/a/`: F1=730Hz, F2=1090Hz) Chao pitch-glide synthesizer.
 * Works 100% offline on every device (even with zero `zh-CN` TTS voices installed) and powers
 * the "Nghe đường thanh thuần" ear-training mode.
 */
export function playSyntheticToneSequence(
  tones: readonly { tone: MandarinTone; halfThird?: boolean }[],
  options?: {
    slow?: boolean;
    fBaseHz?: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): void {
  stopSyntheticGlideInternal();
  setIosAudioSessionPlayback();

  const ctx = getSyntheticAudioContext();
  if (!ctx || tones.length === 0) {
    options?.onEnd?.();
    return;
  }

  const speedPref = getAudioSpeedPreference();
  const speedScale = options?.slow ? 1.45 : speedPref === 'slow' ? 1.26 : 1.0;
  const fBaseHz = options?.fBaseHz ?? 205;
  const deltaSt = 2.0;

  let cursor = ctx.currentTime + 0.02;
  const createdNodes: AudioNode[] = [];

  options?.onStart?.();

  for (const item of tones) {
    const baseDur = item.tone === 5 ? 0.16 : item.tone === 3 && !item.halfThird ? 0.46 : 0.36;
    const dur = baseDur * speedScale;
    const curve = getToneTemplate(item.tone, Boolean(item.halfThird), 24);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';

    // Dual-bandpass vocal tract formant filters approximating vowel /a/
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(730, cursor);
    f1.Q.setValueAtTime(4.8, cursor);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(1090, cursor);
    f2.Q.setValueAtTime(6.8, cursor);

    const f1Gain = ctx.createGain();
    f1Gain.gain.setValueAtTime(1.0, cursor);
    const f2Gain = ctx.createGain();
    f2Gain.gain.setValueAtTime(0.62, cursor);

    const warmthLowpass = ctx.createBiquadFilter();
    warmthLowpass.type = 'lowpass';
    warmthLowpass.frequency.setValueAtTime(2400, cursor);

    const env = ctx.createGain();
    const peakGain = item.tone === 5 ? 0.14 : 0.22;
    env.gain.setValueAtTime(0.0001, cursor);
    env.gain.linearRampToValueAtTime(peakGain, cursor + 0.025);
    env.gain.setValueAtTime(peakGain * 0.9, cursor + Math.max(0.04, dur - 0.055));
    env.gain.exponentialRampToValueAtTime(0.0001, cursor + dur);

    // Schedule exact Chao pitch glide
    for (let k = 0; k < curve.length; k++) {
      const pt = curve[k];
      const st = (pt.chao - 3.0) * deltaSt;
      const hz = fBaseHz * Math.pow(2, st / 12);
      const tAt = cursor + pt.t * dur;
      if (k === 0) {
        osc.frequency.setValueAtTime(hz, tAt);
      } else {
        osc.frequency.exponentialRampToValueAtTime(Math.max(60, hz), tAt);
      }
    }

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(f1Gain);
    f2.connect(f2Gain);
    f1Gain.connect(warmthLowpass);
    f2Gain.connect(warmthLowpass);
    warmthLowpass.connect(env);
    env.connect(ctx.destination);

    osc.start(cursor);
    osc.stop(cursor + dur + 0.025);

    createdNodes.push(osc, f1, f2, f1Gain, f2Gain, warmthLowpass, env);
    cursor += dur + 0.08 * speedScale;
  }

  activeSyntheticNodes = createdNodes;
  const totalMs = Math.ceil((cursor - ctx.currentTime) * 1000) + 40;
  if (typeof window !== 'undefined') {
    activeSyntheticTimer = window.setTimeout(() => {
      activeSyntheticTimer = null;
      activeSyntheticNodes = [];
      options?.onEnd?.();
    }, totalMs);
  }
}

export function playSyntheticToneGlide(
  tone: MandarinTone,
  options?: { halfThird?: boolean; slow?: boolean; fBaseHz?: number; onEnd?: () => void }
): void {
  playSyntheticToneSequence([{ tone, halfThird: options?.halfThird }], options);
}

/**
 * Stops any in-flight speech synthesis or synthetic formant tone glide cleanly.
 */
export function stopSpeaking(): void {
  speakSeqId++;
  clearWatchdog();
  stopSyntheticGlideInternal();
  activeUtterance = null;
  setCurrentSpeakingText(null);

  if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Speaks Mandarin Chinese text (`zh-CN`) with full iOS Safari hardening:
 * - Ranked `zh-CN` voice (excluding Cantonese `zh-HK`)
 * - `0.65x` slow & `1.0x` normal rates
 * - `navigator.audioSession.type = 'playback'`
 * - GC-safe module-level utterance ref + safety watchdog timer
 * - Automatic WebAudio dual-bandpass formant fallback when no `zh-CN` voice exists
 */
export function speakMandarin(text: string, options?: SpeakMandarinOptions): void {
  const cleanText = text.trim();
  if (!cleanText) {
    options?.onEnd?.();
    return;
  }

  primeTtsVoices();
  setIosAudioSessionPlayback();

  const status = getTtsVoiceStatus();
  const mySeq = ++speakSeqId;

  clearWatchdog();
  stopSyntheticGlideInternal();

  if (!status.supported || !status.hasChineseVoice) {
    if (options?.fallbackTones && options.fallbackTones.length > 0) {
      setCurrentSpeakingText(cleanText, 6000);
      playSyntheticToneSequence(options.fallbackTones, {
        slow: options.slow,
        onStart: options.onStart,
        onEnd: () => {
          if (mySeq === speakSeqId) setCurrentSpeakingText(null);
          options.onEnd?.();
        },
      });
      return;
    }
    if (!status.supported) {
      setCurrentSpeakingText(cleanText, 3000);
      playSyntheticToneGlide(1, {
        slow: options?.slow,
        onEnd: () => {
          if (mySeq === speakSeqId) setCurrentSpeakingText(null);
          options?.onEnd?.();
        },
      });
      return;
    }
    // Still attempt utterance with lang='zh-CN' if OS hasn't populated getVoices() yet,
    // while keeping watchdog fallback safety!
  }

  const synth = window.speechSynthesis;
  const doSpeak = () => {
    if (mySeq !== speakSeqId) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const bestVoice = rankMandarinVoices(cachedVoices.length ? cachedVoices : synth.getVoices());
    if (bestVoice) {
      utterance.voice = bestVoice;
      utterance.lang = bestVoice.lang;
    } else {
      utterance.lang = 'zh-CN';
    }

    const speedPref = getAudioSpeedPreference();
    const rate =
      options?.rate ?? (options?.slow ? 0.62 : speedPref === 'slow' ? 0.76 : 1.0);
    utterance.rate = Math.max(0.5, Math.min(1.5, rate));
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Keep strong module reference so Safari WebKit GC cannot destroy onend handler mid-speech
    activeUtterance = utterance;

    let finished = false;
    const finishOnce = (isError = false) => {
      if (finished) return;
      finished = true;
      clearWatchdog();
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      if (isError) {
        if (options?.fallbackTones && options.fallbackTones.length > 0) {
          playSyntheticToneSequence(options.fallbackTones, {
            slow: options.slow,
            onEnd: () => {
              if (mySeq === speakSeqId) setCurrentSpeakingText(null);
              options.onEnd?.();
            },
          });
          return;
        }
        if (mySeq === speakSeqId) setCurrentSpeakingText(null);
        options?.onError?.();
      } else {
        if (mySeq === speakSeqId) setCurrentSpeakingText(null);
        options?.onEnd?.();
      }
    };

    // Watchdog in case iOS Safari silently fails to fire `onend`
    const isSlowEffective = Boolean(options?.slow) || rate < 0.85;
    const estimatedMs = Math.max(2600, cleanText.length * (isSlowEffective ? 980 : 620) + 2200);

    utterance.onstart = () => {
      if (mySeq !== speakSeqId) return;
      setCurrentSpeakingText(cleanText, estimatedMs + 300);
      options?.onStart?.();
    };
    utterance.onend = () => finishOnce(false);
    utterance.onerror = () => finishOnce(true);

    activeWatchdog = window.setTimeout(() => {
      if (mySeq === speakSeqId && !finished) {
        try {
          if (synth.speaking || synth.pending) {
            synth.cancel();
          }
        } catch {
          // ignore
        }
        finishOnce(false);
      }
    }, estimatedMs);

    try {
      setCurrentSpeakingText(cleanText, estimatedMs + 300);
      synth.speak(utterance);
    } catch {
      finishOnce(true);
    }
  };

  // Avoid iOS Safari synchronous cancel() + speak() drop: only cancel if already active
  if (synth.speaking || synth.pending) {
    setCurrentSpeakingText(cleanText, 8000);
    try {
      synth.cancel();
    } catch {
      // ignore
    }
    activeWatchdog = window.setTimeout(doSpeak, 35);
  } else {
    doSpeak();
  }
}
