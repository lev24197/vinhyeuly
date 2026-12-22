import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, Volume2, Waves } from 'lucide-react';
import {
  applyToneMark,
  applyToneSandhi,
  EAR_DICTATION_ITEMS,
  type MandarinTone,
} from '@mandarin-studio/shared/pinyin';
import {
  getCurrentSpeakingText,
  playSyntheticToneSequence,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
} from '../../services/ttsService';
import { soundManager } from '../../utils/sound';

interface SentenceDictationDrillProps {
  onRecordListeningResult?: (res: {
    kind: 'tone' | 'pair' | 'dictation';
    key: string;
    correct: boolean;
  }) => void;
}

export const SentenceDictationDrill: React.FC<SentenceDictationDrillProps> = ({
  onRecordListeningResult,
}) => {
  const [level, setLevel] = useState<'all' | 1 | 2 | 3>('all');
  const [idx, setIdx] = useState(0);
  const [pickedTones, setPickedTones] = useState<(MandarinTone | null)[]>([]);
  const [checked, setChecked] = useState(false);
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());
  const [activeAudioBtn, setActiveAudioBtn] = useState<'normal' | 'slow' | null>(null);

  useEffect(() => {
    const unsub = subscribeSpeechState((text) => {
      setSpeakingText(text);
      if (!text) setActiveAudioBtn(null);
    });
    return () => {
      unsub();
      stopSpeaking();
    };
  }, []);

  const pool = useMemo(() => {
    if (level === 'all') return EAR_DICTATION_ITEMS;
    return EAR_DICTATION_ITEMS.filter((item) => item.level === level);
  }, [level]);

  const current = pool[idx % pool.length] ?? EAR_DICTATION_ITEMS[0];
  const sandhi = useMemo(
    () =>
      applyToneSandhi(
        current.syllables.map((s, i) => ({
          syllable: s.base,
          tone: s.tone,
          hanzi: current.hanzi[i],
        }))
      ),
    [current]
  );

  // Sync tone slots whenever current item changes
  useEffect(() => {
    setPickedTones(current.syllables.map(() => null));
    setChecked(false);
  }, [current]);

  const isPlayingNormal = speakingText === current.hanzi && activeAudioBtn === 'normal';
  const isPlayingSlow = speakingText === current.hanzi && activeAudioBtn === 'slow';

  const handleListen = (slow = false) => {
    setActiveAudioBtn(slow ? 'slow' : 'normal');
    speakMandarin(current.hanzi, {
      slow,
      fallbackTones: sandhi.map((s) => ({ tone: s.surfaceTone, halfThird: s.halfThird })),
    });
  };

  const handleListenContour = () => {
    playSyntheticToneSequence(
      sandhi.map((s) => ({ tone: s.surfaceTone, halfThird: s.halfThird })),
      { slow: true }
    );
  };

  const setSlotTone = (slotIdx: number, tone: MandarinTone) => {
    if (checked) return;
    setPickedTones((prev) => prev.map((v, i) => (i === slotIdx ? tone : v)));
  };

  const allFilled =
    pickedTones.length === current.syllables.length &&
    pickedTones.every((t) => t !== null);

  const slotIsCorrect = (slotIdx: number): boolean => {
    const guess = pickedTones[slotIdx];
    if (guess === null) return false;
    // Accept both lexical tone and spoken sandhi surface tone!
    return guess === current.syllables[slotIdx].tone || guess === sandhi[slotIdx].surfaceTone;
  };

  const handleCheck = () => {
    if (!allFilled || checked) return;
    setChecked(true);
    const allRight = current.syllables.every((_, i) => slotIsCorrect(i));
    if (allRight) soundManager.playCorrect();
    else soundManager.playWrong();
    onRecordListeningResult?.({
      kind: 'dictation',
      key: current.id,
      correct: allRight,
    });
  };

  const handleNext = () => {
    setIdx((n) => (n + 1) % pool.length);
  };

  const correctSlotsCount = checked
    ? current.syllables.filter((_, i) => slotIsCorrect(i)).length
    : 0;

  return (
    <div className="studio-card space-y-4 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
            Nghe & Gắn Dấu Thanh Phiên Âm Ngắn (3–6 âm tiết)
          </h3>
          <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
            Tập trung 100% vào tai nghe thanh điệu & nhịp âm tiết (không yêu cầu học thuộc nghĩa từ vựng!).
          </p>
        </div>

        <div className="flex gap-1">
          {(['all', 1, 2, 3] as const).map((lv) => {
            const active = level === lv;
            return (
              <button
                key={String(lv)}
                type="button"
                onClick={() => {
                  setLevel(lv);
                  setIdx(0);
                }}
                className="studio-press min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                {lv === 'all' ? 'Tất cả' : `Bậc ${lv}`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Audio Prompt Header */}
      <div
        className="rounded-2xl border p-4 text-center"
        style={{
          backgroundColor: 'var(--theme-surface-subtle)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span
            className="rounded-md px-2 py-0.5 font-semibold"
            style={{
              backgroundColor: 'var(--theme-accent-soft)',
              color: 'var(--theme-accent)',
            }}
          >
            Trọng tâm: {current.focusTagVi}
          </span>
          <span style={{ color: 'var(--theme-muted-ink)' }}>
            Câu {(idx % pool.length) + 1}/{pool.length} • {current.syllables.length} âm tiết
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => handleListen(false)}
            aria-pressed={isPlayingNormal}
            className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <Volume2 size={16} className={isPlayingNormal ? 'animate-pulse shrink-0' : 'shrink-0'} />
            <span className="inline-grid place-items-center whitespace-nowrap">
              <span className={`col-start-1 row-start-1 ${isPlayingNormal ? 'invisible' : ''}`}>
                Nghe câu mẫu
              </span>
              <span className={`col-start-1 row-start-1 ${isPlayingNormal ? '' : 'invisible'}`}>
                Đang đọc…
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleListen(true)}
            aria-pressed={isPlayingSlow}
            className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: isPlayingSlow ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
              borderColor: isPlayingSlow ? 'var(--theme-accent)' : 'var(--theme-border)',
              color: isPlayingSlow ? 'var(--theme-accent)' : 'var(--theme-ink)',
            }}
          >
            <Volume2 size={14} className={isPlayingSlow ? 'animate-pulse shrink-0' : 'shrink-0'} />
            <span className="inline-grid place-items-center whitespace-nowrap">
              <span className={`col-start-1 row-start-1 ${isPlayingSlow ? 'invisible' : ''}`}>
                Nghe chậm
              </span>
              <span className={`col-start-1 row-start-1 ${isPlayingSlow ? '' : 'invisible'}`}>
                Đang đọc…
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={handleListenContour}
            className="studio-press min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          >
            <Waves size={14} className="shrink-0" />
            Âm mẫu độ cao
          </button>
        </div>
      </div>

      {/* Syllable Tone Picker Slots */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {current.syllables.map((syl, sIdx) => {
          const picked = pickedTones[sIdx] ?? null;
          const ok = checked ? slotIsCorrect(sIdx) : null;
          return (
            <div
              key={`${current.id}-${sIdx}`}
              className="rounded-xl border p-3"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor:
                  ok === true
                    ? 'var(--theme-success)'
                    : ok === false
                      ? 'var(--theme-danger)'
                      : 'var(--theme-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
                  Âm {sIdx + 1}
                </span>
                <span className="text-lg font-bold" style={{ color: 'var(--theme-ink)' }}>
                  {picked !== null ? applyToneMark(syl.base, picked) : syl.base}
                </span>
                {checked && (
                  <span className="font-hanzi text-lg" style={{ color: 'var(--theme-accent)' }}>
                    {current.hanzi[sIdx]}
                  </span>
                )}
              </div>

              <div className="mt-2 grid grid-cols-5 gap-1">
                {([1, 2, 3, 4, 5] as const).map((t) => {
                  const active = picked === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      disabled={checked}
                      onClick={() => setSlotTone(sIdx, t)}
                      className="studio-press min-h-[42px] rounded-lg border py-2 text-xs font-bold cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                        borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                        color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                      }}
                    >
                      {t === 5 ? 'Nhẹ' : `T${t}`}
                    </button>
                  );
                })}
              </div>

              {checked && !ok && (
                <div className="mt-1.5 text-[11px] font-semibold" style={{ color: 'var(--theme-danger)' }}>
                  Đúng: {syl.marked} (T{syl.tone})
                  {sandhi[sIdx].surfaceTone !== syl.tone
                    ? ` • Đọc nối: ${sandhi[sIdx].markedSurface}`
                    : ''}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Submit / Result Bar */}
      {!checked ? (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!allFilled}
            onClick={handleCheck}
            className="studio-press min-h-[44px] rounded-xl border px-5 py-2.5 text-sm font-bold cursor-pointer disabled:cursor-not-allowed"
            style={{
              backgroundColor: allFilled ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
              borderColor: allFilled ? 'var(--theme-accent)' : 'var(--theme-border)',
              color: allFilled ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
            }}
          >
            Kiểm tra đáp án
          </button>
        </div>
      ) : (
        <div
          className="animate-pop-in flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor:
              correctSlotsCount === current.syllables.length
                ? 'var(--theme-success)'
                : 'var(--theme-accent)',
          }}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
              <CheckCircle2
                size={16}
                style={{
                  color:
                    correctSlotsCount === current.syllables.length
                      ? 'var(--theme-success)'
                      : 'var(--theme-accent)',
                }}
              />
              <span>
                Đúng {correctSlotsCount}/{current.syllables.length} âm tiết •{' '}
                <span className="font-hanzi">{current.hanzi}</span> (
                {current.syllables.map((s) => s.marked).join(' ')})
              </span>
            </div>
            <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              Gợi ý nghe: {current.hintVi}
            </p>
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="studio-press min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <RefreshCw size={13} />
            Câu tiếp theo
          </button>
        </div>
      )}
    </div>
  );
};
