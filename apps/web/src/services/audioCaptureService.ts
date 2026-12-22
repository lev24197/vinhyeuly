import {
  DEFAULT_SPEAKER_BASELINE,
  detectYinPitchFrame,
  f0ToChao,
  type PitchFrame,
  type SpeakerBaseline,
} from '@mandarin-studio/shared/audio';
import { soundManager } from '../utils/sound';
import {
  HZS_STORAGE_KEYS,
  readStorageJson,
  removeStorageKey,
  writeStorageJson,
} from '../utils/studyStorage';

export const VOICE_BASELINE_STORAGE_KEY = 'hzs_voice_baseline_v1' as const;

interface NavigatorAudioSession {
  type?: 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
}

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: NavigatorAudioSession;
}

export interface CapturedAudioSession {
  frames: PitchFrame[];
  durationMs: number;
  audioBuffer: AudioBuffer | null;
  mimeType: string;
}

export interface StartPitchCaptureOptions {
  baseline?: SpeakerBaseline;
  maxDurationMs?: number;
  onFrame?: (frame: PitchFrame, chao: number | null) => void;
  onLevel?: (rms: number) => void;
  onAutoStop?: (session: CapturedAudioSession) => void;
  onError?: (messageVi: string) => void;
}

interface ActiveCaptureState {
  stream: MediaStream;
  audioCtx: AudioContext;
  sourceNode: MediaStreamAudioSourceNode;
  highpass: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  analyser: AnalyserNode;
  recorder: MediaRecorder | null;
  chunks: Blob[];
  mimeType: string;
  rafId: number | null;
  autoStopTimer: number | null;
  startedAt: number;
  frames: PitchFrame[];
  stopping: boolean;
}

let activeCapture: ActiveCaptureState | null = null;
let playbackCtx: AudioContext | null = null;
let activePlaybackSource: AudioBufferSourceNode | null = null;
let lastMicReleaseTimestamp = 0;

function setIosAudioSession(
  mode: 'auto' | 'playback' | 'play-and-record'
): void {
  try {
    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithAudioSession) : null;
    if (nav?.audioSession) {
      nav.audioSession.type = mode;
    }
  } catch {
    // Safe no-op outside iOS Safari 16.4+
  }
}

function isSafariWebKit(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Safari/i.test(ua) && !/Chrome|Chromium|Edg|Firefox|CriOS|FxiOS/i.test(ua);
}

function selectPreferredMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  // iOS Safari requires audio/mp4 (with timeslice) for reliable AudioContext.decodeAudioData
  const candidates = isSafariWebKit()
    ? ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm']
    : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // ignore unsupported check
    }
  }
  return '';
}

function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

/**
 * Loads persisted speaker pitch baseline from `studyStorage` (`hzs_voice_baseline_v1`,
 * with seamless fallback to `hzs_pitch_calibration_v1` for cross-device backup compatibility).
 */
export function loadSpeakerBaseline(): SpeakerBaseline {
  const primary = readStorageJson<SpeakerBaseline | null>(VOICE_BASELINE_STORAGE_KEY, null);
  if (
    primary &&
    typeof primary.fBaseHz === 'number' &&
    primary.fBaseHz >= 65 &&
    primary.fBaseHz <= 420
  ) {
    return primary;
  }

  const backup = readStorageJson<SpeakerBaseline | null>(HZS_STORAGE_KEYS.PITCH_CALIBRATION, null);
  if (
    backup &&
    typeof backup.fBaseHz === 'number' &&
    backup.fBaseHz >= 65 &&
    backup.fBaseHz <= 420
  ) {
    return backup;
  }

  return { ...DEFAULT_SPEAKER_BASELINE };
}

/**
 * Persists speaker pitch baseline cleanly via `studyStorage`.
 */
export function saveSpeakerBaseline(baseline: SpeakerBaseline): void {
  writeStorageJson(VOICE_BASELINE_STORAGE_KEY, baseline);
  writeStorageJson(HZS_STORAGE_KEYS.PITCH_CALIBRATION, baseline);
}

export function resetSpeakerBaseline(): SpeakerBaseline {
  removeStorageKey(VOICE_BASELINE_STORAGE_KEY);
  removeStorageKey(HZS_STORAGE_KEYS.PITCH_CALIBRATION);
  return { ...DEFAULT_SPEAKER_BASELINE };
}

export function isPitchCaptureActive(): boolean {
  return activeCapture !== null;
}

export function getMicrophoneCapability(): { supported: boolean; reasonVi?: string } {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      supported: false,
      reasonVi:
        'Thiết bị này chưa hỗ trợ ghi âm trên trình duyệt. Bạn vẫn có thể nghe mẫu và bấm bỏ qua phần nói.',
    };
  }
  return { supported: true };
}

/**
 * Ensures any active `getUserMedia` capture is stopped and releases the iOS hardware mic lock
 * with a clean cooldown (`cooldownMs = 300`) before `webkitSpeechRecognition` starts.
 */
export async function ensureMicReleasedForStt(cooldownMs = 300): Promise<void> {
  if (activeCapture) {
    await stopPitchCapture();
  }
  const elapsed = Date.now() - lastMicReleaseTimestamp;
  const remaining = cooldownMs - elapsed;
  if (remaining > 0 && typeof window !== 'undefined') {
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, remaining);
    });
  }
}

/**
 * Starts live 60fps YIN pitch tracking (`Highpass 70Hz → Lowpass 1000Hz → AnalyserNode(2048)`)
 * alongside `MediaRecorder` (`audio/mp4` with `start(500)` on iOS Safari; `audio/webm` fallback).
 */
export async function startPitchCapture(options: StartPitchCaptureOptions = {}): Promise<boolean> {
  // Always stop any previous capture first to avoid double mic ownership
  if (activeCapture) {
    await stopPitchCapture();
  }
  stopRecordedAudioPlayback();

  const cap = getMicrophoneCapability();
  if (!cap.supported) {
    options.onError?.(cap.reasonVi ?? 'Không thể truy cập micro.');
    return false;
  }

  soundManager.suspendForRecording();
  // iOS AudioSession routing dance step 1: auto → getUserMedia → play-and-record
  setIosAudioSession('auto');

  let stream: MediaStream;
  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
        },
      });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
  } catch (err) {
    soundManager.resumeAfterRecording();
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      options.onError?.(
        'Điện thoại chưa bật quyền ghi âm. Bạn có thể bật trong Cài đặt hoặc bấm bỏ qua phần nói.'
      );
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      options.onError?.(
        'Không tìm thấy micro trên máy. Bạn có thể nghe giọng mẫu và bỏ qua phần nói nhé.'
      );
    } else {
      options.onError?.(
        'Chưa mở được micro lúc này. Bạn thử lại sau hoặc bấm bỏ qua phần nói nhé.'
      );
    }
    return false;
  }

  setIosAudioSession('play-and-record');

  const audioCtx = createAudioContext();
  if (!audioCtx) {
    stream.getTracks().forEach((t) => t.stop());
    soundManager.resumeAfterRecording();
    options.onError?.(
      'Thiết bị chưa hỗ trợ phân tích giọng nói lúc này. Bạn có thể nghe giọng mẫu và bỏ qua phần nói.'
    );
    return false;
  }

  if (audioCtx.state === 'suspended' || (audioCtx.state as string) === 'interrupted') {
    try {
      await audioCtx.resume();
    } catch {
      // continue; some browsers resume on stream connect
    }
  }

  const sourceNode = audioCtx.createMediaStreamSource(stream);

  const highpass = audioCtx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(70, audioCtx.currentTime);

  const lowpass = audioCtx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(1000, audioCtx.currentTime);

  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0;

  sourceNode.connect(highpass);
  highpass.connect(lowpass);
  lowpass.connect(analyser);

  // Set up MediaRecorder for WebAudio A/B replay (ZERO HTML5 <audio> tags!)
  const mimeType = selectPreferredMimeType();
  const chunks: Blob[] = [];
  let recorder: MediaRecorder | null = null;
  if (typeof MediaRecorder !== 'undefined') {
    try {
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };
      // Use 500ms timeslice on Safari/iOS to ensure valid moov atom chunks
      recorder.start(500);
    } catch {
      recorder = null;
    }
  }

  const baseline = options.baseline ?? loadSpeakerBaseline();
  const timeDomainBuf = new Float32Array(analyser.fftSize);
  const startedAt = performance.now();

  const state: ActiveCaptureState = {
    stream,
    audioCtx,
    sourceNode,
    highpass,
    lowpass,
    analyser,
    recorder,
    chunks,
    mimeType,
    rafId: null,
    autoStopTimer: null,
    startedAt,
    frames: [],
    stopping: false,
  };
  activeCapture = state;

  const sampleLoop = () => {
    if (activeCapture !== state || state.stopping) return;

    analyser.getFloatTimeDomainData(timeDomainBuf);
    const detected = detectYinPitchFrame(timeDomainBuf, audioCtx.sampleRate);
    const frame: PitchFrame = {
      timeMs: performance.now() - state.startedAt,
      f0Hz: detected.f0Hz,
      rms: detected.rms,
      cmndfMin: detected.cmndfMin,
      voiced: detected.voiced,
    };

    state.frames.push(frame);
    options.onLevel?.(detected.rms);
    const chao = detected.voiced && detected.f0Hz !== null ? f0ToChao(detected.f0Hz, baseline) : null;
    options.onFrame?.(frame, chao);

    state.rafId = window.requestAnimationFrame(sampleLoop);
  };

  state.rafId = window.requestAnimationFrame(sampleLoop);

  const maxMs = Math.max(1500, Math.min(15000, options.maxDurationMs ?? 6000));
  state.autoStopTimer = window.setTimeout(() => {
    if (activeCapture === state && !state.stopping) {
      void stopPitchCapture().then((session) => {
        options.onAutoStop?.(session);
      });
    }
  }, maxMs);

  return true;
}

/**
 * Stops recording, releases EVERY MediaStreamTrack (`.stop()`), performs iOS AudioSession
 * playback restoration, and decodes the captured audio into a WebAudio `AudioBuffer`.
 */
export async function stopPitchCapture(): Promise<CapturedAudioSession> {
  const state = activeCapture;
  if (!state) {
    return { frames: [], durationMs: 0, audioBuffer: null, mimeType: '' };
  }

  state.stopping = true;
  activeCapture = null;

  if (state.rafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
  if (state.autoStopTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(state.autoStopTimer);
    state.autoStopTimer = null;
  }

  const durationMs = Math.max(0, Math.round(performance.now() - state.startedAt));

  // Stop MediaRecorder cleanly before stopping tracks so final chunk flushes
  if (state.recorder && state.recorder.state !== 'inactive') {
    await new Promise<void>((resolve) => {
      const rec = state.recorder as MediaRecorder;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const safety = window.setTimeout(finish, 600);
      rec.onstop = () => {
        window.clearTimeout(safety);
        finish();
      };
      try {
        rec.stop();
      } catch {
        window.clearTimeout(safety);
        finish();
      }
    });
  }

  // Strictly stop every MediaStream track to release hardware mic LED & iOS lock
  for (const track of state.stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // ignore
    }
  }
  lastMicReleaseTimestamp = Date.now();

  try {
    state.sourceNode.disconnect();
    state.highpass.disconnect();
    state.lowpass.disconnect();
    state.analyser.disconnect();
  } catch {
    // ignore
  }

  // iOS AudioSession routing dance step 2: playback → auto (prevents stuck earpiece volume!)
  setIosAudioSession('playback');
  setIosAudioSession('auto');
  soundManager.resumeAfterRecording();

  // Decode recorded Blob into AudioBuffer for pure WebAudio playback (ZERO <audio> tags!)
  let audioBuffer: AudioBuffer | null = null;
  if (state.chunks.length > 0) {
    try {
      const blob = new Blob(state.chunks, {
        type: state.mimeType || state.chunks[0].type || 'audio/mp4',
      });
      const arrayBuf = await blob.arrayBuffer();
      if (arrayBuf.byteLength > 0) {
        audioBuffer = await state.audioCtx.decodeAudioData(arrayBuf.slice(0));
      }
    } catch {
      audioBuffer = null;
    }
  }

  try {
    await state.audioCtx.close();
  } catch {
    // ignore
  }

  return {
    frames: state.frames,
    durationMs,
    audioBuffer,
    mimeType: state.mimeType,
  };
}

/**
 * Stops any currently playing user recording AudioBufferSourceNode.
 */
export function stopRecordedAudioPlayback(): void {
  if (activePlaybackSource) {
    try {
      activePlaybackSource.stop();
      activePlaybackSource.disconnect();
    } catch {
      // ignore
    }
    activePlaybackSource = null;
  }
}

/**
 * Plays back a decoded user recording ONLY via WebAudio `AudioBufferSourceNode`
 * (ZERO HTML5 `<audio>` elements — avoids WebKit Bug #317741!).
 */
export function playRecordedAudioBuffer(
  buffer: AudioBuffer,
  onEnded?: () => void
): () => void {
  stopRecordedAudioPlayback();
  setIosAudioSession('playback');

  if (!playbackCtx || playbackCtx.state === 'closed') {
    playbackCtx = createAudioContext();
  }
  if (!playbackCtx) {
    onEnded?.();
    return () => {};
  }

  if (playbackCtx.state === 'suspended' || (playbackCtx.state as string) === 'interrupted') {
    void playbackCtx.resume().catch(() => {});
  }

  const source = playbackCtx.createBufferSource();
  source.buffer = buffer;
  source.connect(playbackCtx.destination);
  activePlaybackSource = source;

  source.onended = () => {
    if (activePlaybackSource === source) {
      activePlaybackSource = null;
    }
    onEnded?.();
  };

  try {
    source.start(0);
  } catch {
    if (activePlaybackSource === source) {
      activePlaybackSource = null;
    }
    onEnded?.();
  }

  return () => {
    if (activePlaybackSource === source) {
      stopRecordedAudioPlayback();
    }
  };
}
