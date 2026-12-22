import {
  blendSpeechAndPitchScore,
  makeParsedSyllable,
  matchPinyinAlternatives,
  parsePinyinSequence,
  type ParsedSyllable,
  type PinyinMatchResult,
} from '@mandarin-studio/shared/audio';
import type { MandarinTone } from '@mandarin-studio/shared/pinyin';
import { soundManager } from '../utils/sound';
import { ensureMicReleasedForStt } from './audioCaptureService';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

export interface SpeechRecognitionSupport {
  supported: boolean;
  reasonVi?: string;
}

export interface MandarinSpeechEvaluation {
  ok: boolean;
  status: 'ok' | 'unsupported' | 'timeout' | 'permission-denied' | 'no-speech' | 'aborted' | 'error';
  rawTranscript: string;
  alternatives: string[];
  matchResult: PinyinMatchResult | null;
  blendedScore: number;
  fallbackSuggested: boolean;
  messageVi: string;
}

const SILENT_HANG_WATCHDOG_MS = 4500;

let activeRecognition: SpeechRecognitionLike | null = null;
let activeWatchdogTimer: number | null = null;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as WindowWithSpeechRecognition;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Capability probe for Web Speech Recognition (`SpeechRecognition` / `webkitSpeechRecognition`).
 */
export function getSpeechRecognitionSupport(): SpeechRecognitionSupport {
  const ctor = getSpeechRecognitionCtor();
  if (!ctor) {
    return {
      supported: false,
      reasonVi:
        'Trình duyệt này chưa hỗ trợ nghe chấm câu tự động. Bạn vẫn có thể ghi âm, nghe lại và chấm dấu giọng % bình thường nhé!',
    };
  }
  return { supported: true };
}

/**
 * Lazy-imports `pinyin-pro` (isolated in `vendor-pinyin-pro` Vite chunk!) and converts
 * Mandarin Hanzi text into normalized `{ initial, final, tone }[]` syllables.
 */
export async function convertHanziToParsedSyllables(text: string): Promise<ParsedSyllable[]> {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Dynamic lazy import so vendor-pinyin-pro never inflates initial cold-boot bundle
  const { pinyin } = await import('pinyin-pro');
  const items = pinyin(trimmed, {
    type: 'all',
    toneType: 'num',
    v: true,
  });

  const out: ParsedSyllable[] = [];
  for (const item of items) {
    if (!item.isZh) continue;
    const rawNum = item.num;
    const tone: MandarinTone =
      rawNum === 1 || rawNum === 2 || rawNum === 3 || rawNum === 4 ? rawNum : 5;
    const base = `${item.initial || ''}${item.final || ''}`
      .toLowerCase()
      .replace(/v/g, 'ü')
      .replace(/[0-5]/g, '');
    if (base) {
      out.push(makeParsedSyllable(base, tone, item.pinyin || base));
    }
  }
  return out;
}

/**
 * Evaluates top-5 recognized Mandarin transcript alternatives against a target Hanzi/Pinyin prompt.
 */
export async function evaluateSpokenAlternatives(
  targetHanzi: string,
  targetPinyin: string | undefined,
  alternatives: readonly string[],
  pitchScore: number | null = null
): Promise<{ matchResult: PinyinMatchResult; blendedScore: number }> {
  const targetSyllables =
    targetPinyin && targetPinyin.trim().length > 0
      ? parsePinyinSequence(targetPinyin)
      : await convertHanziToParsedSyllables(targetHanzi);

  const parsedAlts: ParsedSyllable[][] = [];
  for (const alt of alternatives) {
    const hasCjk = /[\u4E00-\u9FFF\u3400-\u4DBF]/.test(alt);
    if (hasCjk) {
      parsedAlts.push(await convertHanziToParsedSyllables(alt));
    } else {
      parsedAlts.push(parsePinyinSequence(alt));
    }
  }

  const matchResult = matchPinyinAlternatives(targetSyllables, parsedAlts, alternatives);
  const blendedScore = blendSpeechAndPitchScore(matchResult.score, pitchScore);
  return { matchResult, blendedScore };
}

function clearWatchdog(): void {
  if (activeWatchdogTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeWatchdogTimer);
    activeWatchdogTimer = null;
  }
}

/**
 * Immediately aborts any active SpeechRecognition session and restores soundManager.
 */
export function stopSpeechRecognition(): void {
  clearWatchdog();
  if (activeRecognition) {
    const rec = activeRecognition;
    activeRecognition = null;
    try {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.abort();
    } catch {
      // ignore
    }
    soundManager.resumeAfterRecording();
  }
}

/**
 * Runs a single `zh-CN` SpeechRecognition utterance (`maxAlternatives = 5`) with:
 * - Strict mutual exclusion against `audioCaptureService` (stops mic tracks + 300ms iOS release wait)
 * - 4.5s silent-hang watchdog timer (prevents WebKit infinite spinner)
 * - Lazy `pinyin-pro` alignment & Vietnamese confusion-trap diagnostics
 */
export async function recognizeAndEvaluateMandarin(
  targetHanzi: string,
  targetPinyin?: string,
  options?: {
    onInterim?: (transcript: string) => void;
    onListeningStart?: () => void;
    pitchScore?: number | null;
  }
): Promise<MandarinSpeechEvaluation> {
  const support = getSpeechRecognitionSupport();
  if (!support.supported) {
    return {
      ok: false,
      status: 'unsupported',
      rawTranscript: '',
      alternatives: [],
      matchResult: null,
      blendedScore: 0,
      fallbackSuggested: true,
      messageVi: support.reasonVi ?? 'Trình duyệt không hỗ trợ nhận diện giọng nói.',
    };
  }

  // Stop any previous recognition & strictly wait for getUserMedia release (iOS hardware mic lock)
  stopSpeechRecognition();
  await ensureMicReleasedForStt(300);

  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    return {
      ok: false,
      status: 'unsupported',
      rawTranscript: '',
      alternatives: [],
      matchResult: null,
      blendedScore: 0,
      fallbackSuggested: true,
      messageVi: 'Trình duyệt không hỗ trợ nhận diện giọng nói.',
    };
  }

  soundManager.suspendForRecording();

  return new Promise<MandarinSpeechEvaluation>((resolve) => {
    const recognition = new Ctor();
    activeRecognition = recognition;
    recognition.lang = 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;

    let settled = false;
    let latestAlternatives: string[] = [];
    let latestTranscript = '';

    const resetWatchdog = (ms = SILENT_HANG_WATCHDOG_MS) => {
      clearWatchdog();
      activeWatchdogTimer = window.setTimeout(() => {
        if (settled) return;
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        finalize({
          ok: false,
          status: 'timeout',
          rawTranscript: latestTranscript,
          alternatives: latestAlternatives,
          matchResult: null,
          blendedScore: 0,
          fallbackSuggested: true,
          messageVi:
            'Máy nghe không phản hồi sau 4.5 giây (có thể do chưa có mạng hoặc chưa bật Đọc chính tả trên điện thoại). Bạn hãy dùng nút Ghi âm & Chấm thanh điệu % bên cạnh nhé!',
        });
      }, ms);
    };

    const finalize = (result: MandarinSpeechEvaluation) => {
      if (settled) return;
      settled = true;
      clearWatchdog();
      if (activeRecognition === recognition) {
        activeRecognition = null;
      }
      soundManager.resumeAfterRecording();
      resolve(result);
    };

    recognition.onstart = () => {
      options?.onListeningStart?.();
      resetWatchdog(SILENT_HANG_WATCHDOG_MS);
    };

    recognition.onspeechstart = () => {
      // Once speech starts, give generous time to finish speaking
      resetWatchdog(6500);
    };

    recognition.onresult = (ev) => {
      resetWatchdog(5000);
      let finalAlts: string[] = [];
      let interimText = '';

      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) {
          for (let k = 0; k < Math.min(5, res.length); k++) {
            const tr = res[k]?.transcript?.trim();
            if (tr) finalAlts.push(tr);
          }
        } else {
          interimText += res[0]?.transcript ?? '';
        }
      }

      if (interimText.trim()) {
        latestTranscript = interimText.trim();
        options?.onInterim?.(latestTranscript);
      }

      if (finalAlts.length > 0) {
        latestAlternatives = finalAlts;
        latestTranscript = finalAlts[0];
        clearWatchdog();
        void evaluateSpokenAlternatives(
          targetHanzi,
          targetPinyin,
          finalAlts,
          options?.pitchScore ?? null
        )
          .then(({ matchResult, blendedScore }) => {
            finalize({
              ok: true,
              status: 'ok',
              rawTranscript: finalAlts[0],
              alternatives: finalAlts,
              matchResult,
              blendedScore,
              fallbackSuggested: false,
              messageVi: matchResult.summaryVi,
            });
          })
          .catch(() => {
            finalize({
              ok: false,
              status: 'error',
              rawTranscript: finalAlts[0],
              alternatives: finalAlts,
              matchResult: null,
              blendedScore: 0,
              fallbackSuggested: true,
              messageVi: 'Không thể đối chiếu Pinyin lúc này. Hãy thử lại!',
            });
          });
      }
    };

    recognition.onerror = (ev) => {
      const code = ev.error || 'unknown';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        finalize({
          ok: false,
          status: 'permission-denied',
          rawTranscript: '',
          alternatives: [],
          matchResult: null,
          blendedScore: 0,
          fallbackSuggested: true,
          messageVi:
            'Điện thoại chưa bật quyền ghi âm. Bạn có thể bật trong Cài đặt hoặc bấm bỏ qua phần nói.',
        });
      } else if (code === 'no-speech') {
        finalize({
          ok: false,
          status: 'no-speech',
          rawTranscript: '',
          alternatives: [],
          matchResult: null,
          blendedScore: 0,
          fallbackSuggested: false,
          messageVi: 'Chưa nghe thấy giọng nói — hãy nói to và rõ hơn gần micro.',
        });
      } else if (code === 'aborted') {
        finalize({
          ok: false,
          status: 'aborted',
          rawTranscript: latestTranscript,
          alternatives: latestAlternatives,
          matchResult: null,
          blendedScore: 0,
          fallbackSuggested: false,
          messageVi: 'Đã dừng nghe.',
        });
      } else {
        finalize({
          ok: false,
          status: 'error',
          rawTranscript: latestTranscript,
          alternatives: latestAlternatives,
          matchResult: null,
          blendedScore: 0,
          fallbackSuggested: true,
          messageVi:
            'Nghe chấm câu tạm chưa phản hồi lúc này. Bạn vẫn có thể dùng Ghi âm & Chấm thanh điệu % hoặc bấm bỏ qua nhé!',
        });
      }
    };

    recognition.onend = () => {
      if (settled) return;
      if (latestAlternatives.length > 0) return;
      if (latestTranscript) {
        void evaluateSpokenAlternatives(
          targetHanzi,
          targetPinyin,
          [latestTranscript],
          options?.pitchScore ?? null
        )
          .then(({ matchResult, blendedScore }) => {
            finalize({
              ok: true,
              status: 'ok',
              rawTranscript: latestTranscript,
              alternatives: [latestTranscript],
              matchResult,
              blendedScore,
              fallbackSuggested: false,
              messageVi: matchResult.summaryVi,
            });
          })
          .catch(() => {
            finalize({
              ok: false,
              status: 'no-speech',
              rawTranscript: '',
              alternatives: [],
              matchResult: null,
              blendedScore: 0,
              fallbackSuggested: false,
              messageVi: 'Chưa thu được câu rõ ràng — hãy thử lại.',
            });
          });
      } else {
        finalize({
          ok: false,
          status: 'no-speech',
          rawTranscript: '',
          alternatives: [],
          matchResult: null,
          blendedScore: 0,
          fallbackSuggested: false,
          messageVi: 'Chưa nghe thấy giọng nói rõ — hãy nói gần micro hơn.',
        });
      }
    };

    try {
      resetWatchdog(SILENT_HANG_WATCHDOG_MS);
      recognition.start();
    } catch {
      finalize({
        ok: false,
        status: 'error',
        rawTranscript: '',
        alternatives: [],
        matchResult: null,
        blendedScore: 0,
        fallbackSuggested: true,
        messageVi: 'Không thể khởi động nhận diện giọng nói trên trình duyệt này.',
      });
    }
  });
}
