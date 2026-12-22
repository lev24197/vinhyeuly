import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Pause,
  Play,
  Volume2,
  X,
} from 'lucide-react';
import { getQuickRecapItems, type QuickRecapItem } from '@mandarin-studio/shared/deck60';
import { stripToneMarks } from '@mandarin-studio/shared/pinyin';
import {
  getAudioSpeedPreference,
  getCurrentSpeakingText,
  getTtsVoiceStatus,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
  subscribeTtsVoices,
  type TtsVoiceStatus,
} from '../../services/ttsService';

export interface QuickAudioRecapModalProps {
  /** Completed day number to recap (1..60, 101..120, 201..210), or 0 for starter 5-phrase preview */
  day: number;
  /** Optional custom heading override */
  titleOverride?: string;
  /** Optional custom items override */
  items?: readonly QuickRecapItem[];
  /** Close handler */
  onClose: () => void;
}

function renderToneColoredPinyin(pinyin: string): React.ReactNode {
  const parts = pinyin.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (!part.trim()) return <React.Fragment key={idx}>{part}</React.Fragment>;
    const { tone } = stripToneMarks(part);
    return (
      <span key={idx} className={`tone-color-${tone}`}>
        {part}
      </span>
    );
  });
}

export const QuickAudioRecapModal: React.FC<QuickAudioRecapModalProps> = ({
  day,
  titleOverride,
  items: itemsOverride,
  onClose,
}) => {
  const items = useMemo(
    () => (itemsOverride && itemsOverride.length > 0 ? itemsOverride : getQuickRecapItems(day)),
    [day, itemsOverride]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [sequenceFinished, setSequenceFinished] = useState(false);
  const [slowMode, setSlowMode] = useState<boolean>(() => getAudioSpeedPreference() === 'slow');
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());
  const [ttsStatus, setTtsStatus] = useState<TtsVoiceStatus>(() => getTtsVoiceStatus());

  useEffect(() => {
    setActiveIndex(0);
    setSequenceFinished(false);
  }, [day]);

  useEffect(() => {
    return subscribeSpeechState(setSpeakingText);
  }, []);

  useEffect(() => {
    return subscribeTtsVoices(setTtsStatus);
  }, []);

  const autoPlayingRef = useRef(false);
  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slowModeRef = useRef(slowMode);
  slowModeRef.current = slowMode;

  const clearScheduledNext = useCallback(() => {
    if (nextTimerRef.current !== null) {
      clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    autoPlayingRef.current = false;
    setIsAutoPlaying(false);
    setSequenceFinished(false);
    clearScheduledNext();
    stopSpeaking();
  }, [clearScheduledNext]);

  // Cleanup speech and pending timer on unmount
  useEffect(() => {
    return () => {
      autoPlayingRef.current = false;
      clearScheduledNext();
      stopSpeaking();
    };
  }, [clearScheduledNext]);

  // Escape key dismissal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopPlayback();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, stopPlayback]);

  const playAtIndex = useCallback(
    (idx: number, continueSequence: boolean) => {
      const target = items[idx];
      if (!target) {
        stopPlayback();
        return;
      }

      clearScheduledNext();
      setSequenceFinished(false);
      setActiveIndex(idx);
      autoPlayingRef.current = continueSequence;
      setIsAutoPlaying(continueSequence);

      speakMandarin(target.hanzi, {
        slow: slowModeRef.current,
        onEnd: () => {
          if (!autoPlayingRef.current) return;
          if (idx + 1 < items.length) {
            nextTimerRef.current = setTimeout(() => {
              nextTimerRef.current = null;
              if (autoPlayingRef.current) {
                playAtIndex(idx + 1, true);
              }
            }, 680);
          } else {
            autoPlayingRef.current = false;
            setIsAutoPlaying(false);
            setSequenceFinished(true);
          }
        },
        onError: () => {
          autoPlayingRef.current = false;
          setIsAutoPlaying(false);
        },
      });
    },
    [items, clearScheduledNext, stopPlayback]
  );

  const handleToggleAutoPlay = useCallback(() => {
    if (isAutoPlaying) {
      stopPlayback();
      return;
    }
    const startIdx = sequenceFinished || activeIndex >= items.length ? 0 : activeIndex;
    playAtIndex(startIdx, true);
  }, [activeIndex, isAutoPlaying, items.length, playAtIndex, sequenceFinished, stopPlayback]);

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      const nextIdx = (activeIndex + delta + items.length) % items.length;
      playAtIndex(nextIdx, autoPlayingRef.current);
    },
    [activeIndex, items.length, playAtIndex]
  );

  const handleToggleSpeed = useCallback(
    (nextSlow: boolean) => {
      slowModeRef.current = nextSlow;
      setSlowMode(nextSlow);
      if (autoPlayingRef.current) {
        playAtIndex(activeIndex, true);
      }
    },
    [activeIndex, playAtIndex]
  );

  const currentItem = items[activeIndex] ?? items[0];
  const isCurrentSpeaking = Boolean(
    currentItem && speakingText && speakingText.trim() === currentItem.hanzi.trim()
  );
  const headingText = titleOverride
    ? titleOverride
    : day === 209
      ? 'Nghe nhanh · Tháng 1'
      : day === 210
        ? 'Nghe nhanh · Tháng 2'
        : day >= 101 && day <= 199
          ? `Nghe nhanh · Tình huống ${String(day - 100).padStart(2, '0')}`
          : day >= 201
            ? `Nghe nhanh · Ôn Tuần ${day - 200}`
            : day >= 1
              ? `Nghe nhanh · Ngày ${day}`
              : 'Nghe thử · 5 câu đầu';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5"
      style={{ backgroundColor: 'rgba(17, 20, 27, 0.56)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopPlayback();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-recap-title"
        className="motion-safe:animate-pop-in w-full max-w-[430px] max-h-[92dvh] rounded-[26px] border p-4 sm:p-5 flex flex-col gap-2.5 overflow-hidden"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
          boxShadow: 'var(--theme-shadow-md)',
          color: 'var(--theme-ink)',
        }}
      >
        {/* Top Row: Title & Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              <Headphones className="w-5 h-5" />
            </span>
            <h2
              id="quick-recap-title"
              className="text-[15px] font-extrabold leading-snug"
            >
              {headingText}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              stopPlayback();
              onClose();
            }}
            aria-label="Đóng cửa sổ nghe nhanh"
            className="min-h-[44px] min-w-[44px] rounded-xl border inline-flex items-center justify-center shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Counter + Speed Toggle Row */}
        <div className="flex items-center justify-between gap-2">
          <span
            className="px-3 py-1 rounded-full text-xs font-extrabold tabular-nums"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              color: 'var(--theme-ink)',
            }}
          >
            Câu {activeIndex + 1} / {items.length}
          </span>

          <div
            role="group"
            aria-label="Chọn tốc độ đọc"
            className="inline-flex rounded-xl border p-0.5 gap-1"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <button
              type="button"
              aria-pressed={!slowMode}
              onClick={() => handleToggleSpeed(false)}
              className="min-h-[42px] px-3 rounded-lg text-xs font-bold cursor-pointer"
              style={
                !slowMode
                  ? {
                      backgroundColor: 'var(--theme-surface)',
                      color: 'var(--theme-accent)',
                      boxShadow: 'var(--theme-shadow-sm)',
                    }
                  : { color: 'var(--theme-muted-ink)' }
              }
            >
              Vừa
            </button>
            <button
              type="button"
              aria-pressed={slowMode}
              onClick={() => handleToggleSpeed(true)}
              className="min-h-[42px] px-3 rounded-lg text-xs font-bold cursor-pointer"
              style={
                slowMode
                  ? {
                      backgroundColor: 'var(--theme-surface)',
                      color: 'var(--theme-accent)',
                      boxShadow: 'var(--theme-shadow-sm)',
                    }
                  : { color: 'var(--theme-muted-ink)' }
              }
            >
              Chậm
            </button>
          </div>
        </div>

        {/* Giant Readable Current Phrase Card (tap to replay) */}
        {currentItem && (
          <button
            type="button"
            onClick={() => playAtIndex(activeIndex, false)}
            className="w-full rounded-2xl border px-3.5 py-4 text-center flex flex-col items-center gap-2 transition-transform active:scale-[0.985] cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor:
                isCurrentSpeaking || isAutoPlaying ? 'var(--theme-accent)' : 'var(--theme-border)',
            }}
          >
            <div className="font-hanzi text-[30px] font-bold leading-snug">
              {currentItem.hanzi}
            </div>
            <div className="text-[17px] font-extrabold leading-snug">
              {renderToneColoredPinyin(currentItem.pinyin)}
            </div>
            <div className="text-[15.5px] font-bold leading-snug">
              {currentItem.vi}
            </div>
            {currentItem.note && (
              <p
                className="text-[12.5px] leading-snug line-clamp-2"
                style={{ color: 'var(--theme-muted-ink)' }}
              >
                {currentItem.note}
              </p>
            )}
            <span
              className="mt-0.5 inline-flex items-center justify-center gap-1 text-xs font-bold leading-snug"
              style={{
                color:
                  sequenceFinished && !isCurrentSpeaking
                    ? 'var(--theme-success)'
                    : 'var(--theme-accent)',
              }}
              aria-live="polite"
            >
              {sequenceFinished && !isCurrentSpeaking ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Volume2
                  className={`w-4 h-4 shrink-0 ${isCurrentSpeaking ? 'motion-safe:animate-pulse' : ''}`}
                />
              )}
              <span>
                {isCurrentSpeaking
                  ? 'Đang đọc…'
                  : sequenceFinished
                    ? `Đã nghe hết ${items.length} câu — bấm số dưới để nghe lại!`
                    : 'Chạm vào thẻ để nghe lại câu này'}
              </span>
            </span>
          </button>
        )}

        {/* Calm Fallback Note when Device Lacks a Chinese TTS Voice */}
        {!ttsStatus.hasChineseVoice && (
          <div
            role="status"
            className="rounded-xl border px-3 py-1.5 text-[12px] font-semibold leading-snug text-center"
            style={{
              backgroundColor: 'var(--theme-warning-soft)',
              borderColor: 'var(--theme-warning)',
              color: 'var(--theme-ink)',
            }}
          >
            Máy chưa có giọng tiếng Trung — đang dùng âm mẫu độ cao
          </div>
        )}

        {/* Quick Phrase Jump Strip */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {items.map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={`${item.hanzi}-${idx}`}
                type="button"
                onClick={() => playAtIndex(idx, false)}
                aria-label={`Nghe câu ${idx + 1}: ${item.vi}`}
                className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl border text-xs font-extrabold tabular-nums transition-transform active:scale-95 cursor-pointer"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--theme-accent)',
                        borderColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-ink)',
                      }
                    : {
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: 'var(--theme-border-strong)',
                        color: 'var(--theme-ink)',
                      }
                }
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Big Playback Controls */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Câu trước"
            className="min-h-[52px] min-w-[52px] rounded-2xl border inline-flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border-strong)',
              color: 'var(--theme-ink)',
            }}
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={handleToggleAutoPlay}
            className="min-h-[52px] flex-1 rounded-2xl text-[15.5px] font-bold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            {isAutoPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            <span>{isAutoPlaying ? 'Tạm dừng' : 'Nghe lần lượt'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Câu tiếp theo"
            className="min-h-[52px] min-w-[52px] rounded-2xl border inline-flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border-strong)',
              color: 'var(--theme-ink)',
            }}
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
