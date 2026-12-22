import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Volume2, XCircle } from 'lucide-react';
import { MINIMAL_PAIR_PACKS } from '@mandarin-studio/shared/pinyin';
import {
  getCurrentSpeakingText,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
} from '../../services/ttsService';
import { soundManager } from '../../utils/sound';
import { MouthDiagramSvg } from '../pinyin/MouthDiagramSvg';

interface MinimalPairsDrillProps {
  onRecordListeningResult?: (res: {
    kind: 'tone' | 'pair' | 'dictation';
    key: string;
    correct: boolean;
  }) => void;
}

export const MinimalPairsDrill: React.FC<MinimalPairsDrillProps> = ({
  onRecordListeningResult,
}) => {
  const [packIdx, setPackIdx] = useState(0);
  const [round, setRound] = useState(0);
  const [targetSide, setTargetSide] = useState<'a' | 'b'>(() => 'a');
  const [picked, setPicked] = useState<'a' | 'b' | null>(null);
  const [scoreStats, setScoreStats] = useState({ right: 0, total: 0 });
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());
  const [activeAudioBtn, setActiveAudioBtn] = useState<'normal' | 'slow' | 'a' | 'b' | null>(null);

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

  const pack = MINIMAL_PAIR_PACKS[packIdx];
  const current = pack.items[round % pack.items.length];
  const hiddenTarget = targetSide === 'a' ? current.a : current.b;

  const isPlayingNormal = speakingText === hiddenTarget.hanzi && activeAudioBtn === 'normal';
  const isPlayingSlow = speakingText === hiddenTarget.hanzi && activeAudioBtn === 'slow';
  const isPlayingA = speakingText === current.a.hanzi && activeAudioBtn === 'a';
  const isPlayingB = speakingText === current.b.hanzi && activeAudioBtn === 'b';

  const playTarget = (slow = false) => {
    setActiveAudioBtn(slow ? 'slow' : 'normal');
    speakMandarin(hiddenTarget.hanzi, {
      slow,
      fallbackTones: [{ tone: hiddenTarget.tone }],
    });
  };

  const handleChoose = (side: 'a' | 'b') => {
    if (picked !== null) return;
    setPicked(side);
    const correct = side === targetSide;
    setScoreStats((s) => ({
      right: s.right + (correct ? 1 : 0),
      total: s.total + 1,
    }));
    if (correct) soundManager.playCorrect();
    else soundManager.playWrong();

    onRecordListeningResult?.({
      kind: 'pair',
      key: pack.id,
      correct,
    });
  };

  const handleNext = () => {
    const nextRound = round + 1;
    setRound(nextRound);
    setTargetSide(((nextRound * 7 + packIdx * 3) % 2) === 0 ? 'a' : 'b');
    setPicked(null);
  };

  return (
    <div className="space-y-4">
      {/* 10 Pack Selector */}
      <div className="studio-card rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
            Chọn cặp âm dễ nhầm (10 nhóm luyện tai cho người Việt):
          </span>
          <span className="text-xs font-bold" style={{ color: 'var(--theme-ink)' }}>
            Đúng {scoreStats.right}/{scoreStats.total}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {MINIMAL_PAIR_PACKS.map((p, i) => {
            const active = i === packIdx;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPackIdx(i);
                  setRound(0);
                  setTargetSide(i % 2 === 0 ? 'a' : 'b');
                  setPicked(null);
                }}
                className="studio-press min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                {p.pairLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ear Quiz Panel */}
      <div className="studio-card rounded-2xl p-4 sm:p-5">
        <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
          {pack.pairLabel} — {pack.vietTrapTitle}
        </h3>
        <p className="mt-1 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
          Nghe âm tiết ẩn rồi chọn xem bạn vừa nghe thấy đáp án A hay B!
        </p>

        <div
          className="mt-4 rounded-2xl border p-4 text-center"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => playTarget(false)}
              aria-pressed={isPlayingNormal}
              className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
            >
              <Volume2 size={16} className={isPlayingNormal ? 'animate-pulse shrink-0' : 'shrink-0'} />
              <span className="inline-grid place-items-center whitespace-nowrap">
                <span className={`col-start-1 row-start-1 ${isPlayingNormal ? 'invisible' : ''}`}>
                  Nghe âm đang ẩn
                </span>
                <span className={`col-start-1 row-start-1 ${isPlayingNormal ? '' : 'invisible'}`}>
                  Đang đọc…
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => playTarget(true)}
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
          </div>
        </div>

        {/* Choice A vs Choice B */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          {(['a', 'b'] as const).map((side) => {
            const opt = side === 'a' ? current.a : current.b;
            const isCorrect = side === targetSide;
            const isPicked = picked === side;
            let border = 'var(--theme-border)';
            let bg = 'var(--theme-surface-subtle)';
            if (picked !== null) {
              if (isCorrect) {
                border = 'var(--theme-success)';
                bg = 'var(--theme-success-soft)';
              } else if (isPicked) {
                border = 'var(--theme-danger)';
                bg = 'var(--theme-danger-soft)';
              }
            }
            return (
              <button
                key={side}
                type="button"
                onClick={() => handleChoose(side)}
                className="rounded-2xl border p-4 text-center transition-colors"
                style={{ borderColor: border, backgroundColor: bg }}
              >
                <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--theme-muted-ink)' }}>
                  Đáp án {side.toUpperCase()}
                </div>
                <div className={`mt-1 text-2xl font-bold tone-color-${opt.tone}`}>
                  {opt.marked}
                </div>
                <div className="font-hanzi mt-0.5 text-2xl" style={{ color: 'var(--theme-ink)' }}>
                  {opt.hanzi}
                </div>
              </button>
            );
          })}
        </div>

        {/* Post-answer comparison + Mouth Contrast */}
        {picked !== null && (
          <div className="animate-pop-in mt-4 space-y-3 rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: picked === targetSide ? 'var(--theme-success)' : 'var(--theme-danger)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                {picked === targetSide ? (
                  <CheckCircle2 size={18} style={{ color: 'var(--theme-success)' }} />
                ) : (
                  <XCircle size={18} style={{ color: 'var(--theme-danger)' }} />
                )}
                <span>
                  {picked === targetSide ? 'Chính xác!' : 'Chưa đúng — nghe so sánh cả hai âm nhé:'}
                </span>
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
                Cặp tiếp theo
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={isPlayingA}
                onClick={() => {
                  setActiveAudioBtn('a');
                  speakMandarin(current.a.hanzi, {
                    slow: true,
                    fallbackTones: [{ tone: current.a.tone }],
                  });
                }}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: isPlayingA ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                  borderColor: isPlayingA ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: isPlayingA ? 'var(--theme-accent)' : 'var(--theme-ink)',
                }}
              >
                <Volume2 size={13} className={isPlayingA ? 'animate-pulse shrink-0' : 'shrink-0'} />
                <span className="inline-grid place-items-center whitespace-nowrap">
                  <span className={`col-start-1 row-start-1 ${isPlayingA ? 'invisible' : ''}`}>
                    Nghe lại A ({current.a.marked})
                  </span>
                  <span className={`col-start-1 row-start-1 ${isPlayingA ? '' : 'invisible'}`}>
                    Đang đọc…
                  </span>
                </span>
              </button>
              <button
                type="button"
                aria-pressed={isPlayingB}
                onClick={() => {
                  setActiveAudioBtn('b');
                  speakMandarin(current.b.hanzi, {
                    slow: true,
                    fallbackTones: [{ tone: current.b.tone }],
                  });
                }}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: isPlayingB ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                  borderColor: isPlayingB ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: isPlayingB ? 'var(--theme-accent)' : 'var(--theme-ink)',
                }}
              >
                <Volume2 size={13} className={isPlayingB ? 'animate-pulse shrink-0' : 'shrink-0'} />
                <span className="inline-grid place-items-center whitespace-nowrap">
                  <span className={`col-start-1 row-start-1 ${isPlayingB ? 'invisible' : ''}`}>
                    Nghe lại B ({current.b.marked})
                  </span>
                  <span className={`col-start-1 row-start-1 ${isPlayingB ? '' : 'invisible'}`}>
                    Đang đọc…
                  </span>
                </span>
              </button>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
              <strong>Mẹo nghe: </strong>
              {current.tipVi} {pack.mouthContrastVi}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <MouthDiagramSvg
                pose={pack.mouthPoseA}
                aspirated={false}
                compact
                label={`A: ${current.a.marked}`}
              />
              <MouthDiagramSvg
                pose={pack.mouthPoseB}
                aspirated={pack.category === 'aspiration'}
                compact
                label={`B: ${current.b.marked}`}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
