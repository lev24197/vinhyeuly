import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, Volume2, Waves, XCircle } from 'lucide-react';
import {
  applyToneMark,
  applyToneSandhi,
  SYLLABLE_SAMPLE_HANZI,
  TONE_PAIR_DRILLS,
} from '@mandarin-studio/shared/pinyin';
import {
  getCurrentSpeakingText,
  playSyntheticToneGlide,
  playSyntheticToneSequence,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
} from '../../services/ttsService';
import { soundManager } from '../../utils/sound';

interface ToneIdDrillProps {
  weakPairs?: string[];
  onRecordListeningResult?: (res: {
    kind: 'tone' | 'pair' | 'dictation';
    key: string;
    correct: boolean;
  }) => void;
}

type DrillMode = 'single' | 'pair';

interface SinglePrompt {
  syllable: string;
  tone: 1 | 2 | 3 | 4;
  hanzi: string;
  marked: string;
}

const SINGLE_SYLLABLES = [
  'ma', 'ba', 'da', 'ni', 'hao', 'shi', 'zhi', 'ji', 'qi', 'ju', 'qu', 'ge', 'ke', 'yi', 'wu', 'yu',
] as const;

function buildSinglePrompt(seed: number): SinglePrompt {
  const syl = SINGLE_SYLLABLES[seed % SINGLE_SYLLABLES.length];
  const map = SYLLABLE_SAMPLE_HANZI[syl] ?? {};
  const availableTones = ([1, 2, 3, 4] as const).filter((t) => Boolean(map[t]));
  const tone = availableTones[(seed * 3 + 1) % availableTones.length] ?? 1;
  return {
    syllable: syl,
    tone,
    hanzi: map[tone] ?? applyToneMark(syl, tone),
    marked: applyToneMark(syl, tone),
  };
}

export const ToneIdDrill: React.FC<ToneIdDrillProps> = ({
  weakPairs = [],
  onRecordListeningResult,
}) => {
  const [mode, setMode] = useState<DrillMode>('single');
  const [round, setRound] = useState(0);
  const [streak, setStreak] = useState(0);
  const [totalRight, setTotalRight] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);

  // Single mode state
  const [pickedSingle, setPickedSingle] = useState<1 | 2 | 3 | 4 | null>(null);

  // Pair mode state (pick tone 1 and tone 2)
  const [pickedFirst, setPickedFirst] = useState<1 | 2 | 3 | 4 | null>(null);
  const [pickedSecond, setPickedSecond] = useState<1 | 2 | 3 | 4 | null>(null);
  const [pairChecked, setPairChecked] = useState(false);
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

  const singlePrompt = useMemo(() => buildSinglePrompt(round), [round]);

  // Prioritize weakPairs if provided!
  const pairPool = useMemo(() => {
    if (!weakPairs.length) return TONE_PAIR_DRILLS;
    const weakSet = new Set(weakPairs);
    const prioritized = TONE_PAIR_DRILLS.filter((d) => weakSet.has(d.pairKey));
    const others = TONE_PAIR_DRILLS.filter((d) => !weakSet.has(d.pairKey));
    return [...prioritized, ...others];
  }, [weakPairs]);

  const pairPrompt = pairPool[round % pairPool.length];
  const pairSandhi = useMemo(
    () => applyToneSandhi(pairPrompt.syllables),
    [pairPrompt]
  );

  const activePromptHanzi = mode === 'single' ? singlePrompt.hanzi : pairPrompt.hanzi;
  const isPlayingNormal = speakingText === activePromptHanzi && activeAudioBtn === 'normal';
  const isPlayingSlow = speakingText === activePromptHanzi && activeAudioBtn === 'slow';

  const handleListen = (slow = false, pureHum = false) => {
    if (!pureHum) {
      setActiveAudioBtn(slow ? 'slow' : 'normal');
    } else {
      setActiveAudioBtn(null);
    }
    if (mode === 'single') {
      if (pureHum) {
        playSyntheticToneGlide(singlePrompt.tone, { slow });
      } else {
        speakMandarin(singlePrompt.hanzi, {
          slow,
          fallbackTones: [{ tone: singlePrompt.tone }],
        });
      }
      return;
    }

    const tones = pairSandhi.map((s) => ({
      tone: s.surfaceTone,
      halfThird: s.halfThird,
    }));
    if (pureHum) {
      playSyntheticToneSequence(tones, { slow });
    } else {
      speakMandarin(pairPrompt.hanzi, { slow, fallbackTones: tones });
    }
  };

  const handleAnswerSingle = (guess: 1 | 2 | 3 | 4) => {
    if (pickedSingle !== null) return;
    setPickedSingle(guess);
    const correct = guess === singlePrompt.tone;
    setTotalAnswered((n) => n + 1);
    if (correct) {
      setTotalRight((n) => n + 1);
      setStreak((s) => s + 1);
      soundManager.playCorrect();
    } else {
      setStreak(0);
      soundManager.playWrong();
    }
    onRecordListeningResult?.({
      kind: 'tone',
      key: `T${singlePrompt.tone}`,
      correct,
    });
  };

  const handleCheckPair = (t1: 1 | 2 | 3 | 4, t2: 1 | 2 | 3 | 4) => {
    if (pairChecked) return;
    setPairChecked(true);
    // Accept EITHER lexical tones OR spoken surface sandhi tones (e.g. 2+3 for 你好) as fair!
    const exactLexical = t1 === pairPrompt.tone1 && t2 === pairPrompt.tone2;
    const exactSurface =
      t1 === pairSandhi[0].surfaceTone && t2 === pairSandhi[1].surfaceTone;
    const correct = exactLexical || exactSurface;

    setTotalAnswered((n) => n + 1);
    if (correct) {
      setTotalRight((n) => n + 1);
      setStreak((s) => s + 1);
      soundManager.playCorrect();
    } else {
      setStreak(0);
      soundManager.playWrong();
    }
    onRecordListeningResult?.({
      kind: 'tone',
      key: pairPrompt.pairKey,
      correct,
    });
  };

  const handleNext = () => {
    setRound((r) => r + 1);
    setPickedSingle(null);
    setPickedFirst(null);
    setPickedSecond(null);
    setPairChecked(false);
  };

  const isPairCorrect =
    pairChecked &&
    pickedFirst !== null &&
    pickedSecond !== null &&
    ((pickedFirst === pairPrompt.tone1 && pickedSecond === pairPrompt.tone2) ||
      (pickedFirst === pairSandhi[0].surfaceTone &&
        pickedSecond === pairSandhi[1].surfaceTone));

  return (
    <div className="studio-card space-y-4 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(
            [
              { id: 'single', label: 'Nghe 1 Thanh đơn' },
              { id: 'pair', label: 'Nghe 2 Thanh nối (16 cặp)' },
            ] as const
          ).map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setPickedSingle(null);
                  setPickedFirst(null);
                  setPickedSecond(null);
                  setPairChecked(false);
                }}
                className="studio-press min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
          <span>Chuỗi đúng: <strong style={{ color: 'var(--theme-accent)' }}>{streak}</strong></span>
          <span>
            Chính xác:{' '}
            <strong>
              {totalAnswered > 0 ? `${Math.round((totalRight / totalAnswered) * 100)}%` : '—'}
            </strong>
          </span>
        </div>
      </div>

      {/* Audio Prompt Box (Hidden answer until picked!) */}
      <div
        className="rounded-2xl border p-5 text-center"
        style={{
          backgroundColor: 'var(--theme-surface-subtle)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="text-xs font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
          {mode === 'single'
            ? `Âm tiết: "${singlePrompt.syllable}" — Bấm nghe và chọn đúng thanh điệu!`
            : `Nghe cụm 2 âm tiết (${pairPrompt.syllables[0].syllable} + ${pairPrompt.syllables[1].syllable}) và chọn đúng thanh điệu!`}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => handleListen(false, false)}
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
                Nghe âm mẫu
              </span>
              <span className={`col-start-1 row-start-1 ${isPlayingNormal ? '' : 'invisible'}`}>
                Đang đọc…
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleListen(true, false)}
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
            onClick={() => handleListen(false, true)}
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

      {/* Answer Buttons */}
      {mode === 'single' ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {([1, 2, 3, 4] as const).map((t) => {
            const isPicked = pickedSingle === t;
            const isRight = t === singlePrompt.tone;
            let border = 'var(--theme-border)';
            let bg = 'var(--theme-surface-subtle)';
            if (pickedSingle !== null) {
              if (isRight) {
                border = 'var(--theme-success)';
                bg = 'var(--theme-success-soft)';
              } else if (isPicked) {
                border = 'var(--theme-danger)';
                bg = 'var(--theme-danger-soft)';
              }
            }
            return (
              <button
                key={t}
                type="button"
                onClick={() => handleAnswerSingle(t)}
                className="min-h-[48px] rounded-xl border p-3 text-center transition-colors cursor-pointer"
                style={{ borderColor: border, backgroundColor: bg }}
              >
                <div className={`text-lg font-bold tone-color-${t}`}>
                  {applyToneMark(singlePrompt.syllable, t)}
                </div>
                <div className="text-xs font-semibold" style={{ color: 'var(--theme-ink)' }}>
                  Thanh {t}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                  {t === 1 ? 'Nghe ngang cao' : t === 2 ? 'Đi lên' : t === 3 ? 'Xuống rồi lên' : 'Dứt mạnh xuống'}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {([0, 1] as const).map((slot) => {
            const picked = slot === 0 ? pickedFirst : pickedSecond;
            const syl = pairPrompt.syllables[slot].syllable;
            return (
              <div
                key={slot}
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                <div className="mb-2 text-xs font-bold" style={{ color: 'var(--theme-ink)' }}>
                  Âm tiết {slot + 1}: "{syl}"
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {([1, 2, 3, 4] as const).map((t) => {
                    const active = picked === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={pairChecked}
                        onClick={() => {
                          if (slot === 0) {
                            setPickedFirst(t);
                            if (pickedSecond !== null) handleCheckPair(t, pickedSecond);
                          } else {
                            setPickedSecond(t);
                            if (pickedFirst !== null) handleCheckPair(pickedFirst, t);
                          }
                        }}
                        className="studio-press min-h-[46px] rounded-lg border py-2 text-center text-xs font-bold cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                          borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                          color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                        }}
                      >
                        <div>T{t}</div>
                        <div className="text-[10px] opacity-80">{applyToneMark(syl, t)}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reveal & Next */}
      {(pickedSingle !== null || pairChecked) && (
        <div
          className="animate-pop-in flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor:
              (mode === 'single' ? pickedSingle === singlePrompt.tone : isPairCorrect)
                ? 'var(--theme-success)'
                : 'var(--theme-danger)',
          }}
        >
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
            {(mode === 'single' ? pickedSingle === singlePrompt.tone : isPairCorrect) ? (
              <CheckCircle2 size={18} style={{ color: 'var(--theme-success)' }} />
            ) : (
              <XCircle size={18} style={{ color: 'var(--theme-danger)' }} />
            )}
            {mode === 'single' ? (
              <span>
                Đáp án: <span className={`tone-color-${singlePrompt.tone}`}>{singlePrompt.marked}</span>{' '}
                (<span className="font-hanzi">{singlePrompt.hanzi}</span> — Thanh {singlePrompt.tone})
              </span>
            ) : (
              <div>
                <span>
                  Đáp án: <span className="font-hanzi">{pairPrompt.hanzi}</span> • {pairPrompt.markedBase}
                </span>
                {pairPrompt.sandhiNoteVi && (
                  <div className="text-xs font-normal" style={{ color: 'var(--theme-accent)' }}>
                    {pairPrompt.sandhiNoteVi}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="studio-press inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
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
