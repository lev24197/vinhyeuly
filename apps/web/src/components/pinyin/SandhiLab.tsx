import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, Volume2, Waves } from 'lucide-react';
import {
  applyToneSandhi,
  SANDHI_PRACTICE_ITEMS,
  type MandarinTone,
  type SandhiRuleType,
} from '@mandarin-studio/shared/pinyin';
import {
  getCurrentSpeakingText,
  playSyntheticToneSequence,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
} from '../../services/ttsService';
import { soundManager } from '../../utils/sound';

const RULE_CARDS: readonly {
  rule: SandhiRuleType;
  titleVi: string;
  formulaVi: string;
  descVi: string;
  beforePath: string;
  afterPath: string;
}[] = [
  {
    rule: 't3-t3',
    titleVi: '1. Hai Thanh 3 liền nhau',
    formulaVi: '3 + 3 → 2 + 3',
    descVi: 'Âm đầu nâng thành Thanh 2 (đi lên) để miệng không bị nặng nề (nǐ hǎo → ní hǎo).',
    beforePath: 'M 8 32 Q 20 44 34 20 M 46 32 Q 58 44 72 20',
    afterPath: 'M 8 30 L 34 10 M 46 32 Q 58 44 72 20',
  },
  {
    rule: 'bu',
    titleVi: '2. Đổi dấu chữ 不 (bù)',
    formulaVi: 'bù + Thanh 4 → bú + Thanh 4',
    descVi: 'Chỉ đổi sang Thanh 2 trước Thanh 4 (bú duì). Trước Thanh 1/2/3 vẫn giữ nguyên bù!',
    beforePath: 'M 8 10 L 34 42 M 46 10 L 72 42',
    afterPath: 'M 8 30 L 34 10 M 46 10 L 72 42',
  },
  {
    rule: 'yi',
    titleVi: '3. Đổi dấu chữ 一 (yī)',
    formulaVi: 'yī + T4 → yí | yī + T1/2/3 → yì',
    descVi: 'Đứng trước Thanh 4 lên Thanh 2 (yí gè); trước Thanh 1/2/3 xuống Thanh 4 (yì tiān).',
    beforePath: 'M 8 12 L 34 12 M 46 10 L 72 42',
    afterPath: 'M 8 30 L 34 10 M 46 10 L 72 42',
  },
  {
    rule: 'half-t3',
    titleVi: '4. Nửa dấu 3 (chỉ hạ trầm)',
    formulaVi: 'Dấu 3 + (Dấu 1/2/4) → chỉ hạ trầm',
    descVi: 'Khi đọc liền, dấu 3 đứng trước tiếng khác chỉ hạ thấp giọng xuống rồi nối luôn, không hất đuôi lên!',
    beforePath: 'M 8 32 Q 20 44 34 20 M 46 12 L 72 12',
    afterPath: 'M 8 32 Q 20 44 34 42 M 46 12 L 72 12',
  },
];

export const SandhiLab: React.FC = () => {
  const [filterRule, setFilterRule] = useState<'all' | SandhiRuleType>('all');
  const [idx, setIdx] = useState(0);
  const [pickedFirstTone, setPickedFirstTone] = useState<MandarinTone | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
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
    if (filterRule === 'all') return SANDHI_PRACTICE_ITEMS;
    return SANDHI_PRACTICE_ITEMS.filter((item) => item.rule === filterRule);
  }, [filterRule]);

  const current = pool[idx % pool.length] ?? SANDHI_PRACTICE_ITEMS[0];
  const sandhiResult = useMemo(() => applyToneSandhi(current.syllables), [current]);
  const expectedFirstSurface = sandhiResult[0].surfaceTone;
  const isHalfThirdItem = current.rule === 'half-t3';

  const isPlayingNormal = speakingText === current.hanzi && activeAudioBtn === 'normal';
  const isPlayingSlow = speakingText === current.hanzi && activeAudioBtn === 'slow';

  const handleListen = (slow = false) => {
    setActiveAudioBtn(slow ? 'slow' : 'normal');
    speakMandarin(current.hanzi, {
      slow,
      fallbackTones: sandhiResult.map((s) => ({ tone: s.surfaceTone, halfThird: s.halfThird })),
    });
  };

  const handleListenPureContour = () => {
    playSyntheticToneSequence(
      sandhiResult.map((s) => ({ tone: s.surfaceTone, halfThird: s.halfThird })),
      { slow: true }
    );
  };

  const handlePickTone = (tone: MandarinTone) => {
    setPickedFirstTone(tone);
    const isCorrect = tone === expectedFirstSurface;
    if (isCorrect) {
      soundManager.playCorrect();
      if (!completedIds[current.id]) {
        setCompletedIds((prev) => ({ ...prev, [current.id]: true }));
        setCorrectCount((c) => c + 1);
      }
    } else {
      soundManager.playWrong();
    }
  };

  const handleNext = () => {
    setPickedFirstTone(null);
    setIdx((n) => (n + 1) % pool.length);
  };

  return (
    <div className="space-y-4">
      {/* Visual 4-rule Before -> After Contour Cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {RULE_CARDS.map((card) => {
          const active = filterRule === card.rule;
          return (
            <button
              key={card.rule}
              type="button"
              onClick={() => {
                setFilterRule((prev) => (prev === card.rule ? 'all' : card.rule));
                setIdx(0);
                setPickedFirstTone(null);
              }}
              className="studio-card flex flex-col justify-between rounded-2xl p-3.5 text-left transition-colors"
              style={{
                borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                backgroundColor: active ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                    {card.titleVi}
                  </span>
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--theme-surface-subtle)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    {card.formulaVi}
                  </span>
                </div>
                <p
                  className="mt-1.5 text-xs leading-relaxed"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  {card.descVi}
                </p>
              </div>

              {/* Before -> After Contour Mini SVG */}
              <div className="mt-2.5 flex items-center justify-center gap-2 rounded-xl border px-2 py-1.5"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                <div className="flex flex-col items-center">
                  <span className="text-[10px]" style={{ color: 'var(--theme-muted-ink)' }}>
                    Chữ viết
                  </span>
                  <svg viewBox="0 0 80 50" className="h-9 w-20">
                    <path
                      d={card.beforePath}
                      fill="none"
                      stroke="var(--theme-muted-ink)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <ArrowRight size={15} style={{ color: 'var(--theme-accent)' }} />
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-semibold" style={{ color: 'var(--theme-accent)' }}>
                    Đọc thực tế
                  </span>
                  <svg viewBox="0 0 80 50" className="h-9 w-20">
                    <path
                      d={card.afterPath}
                      fill="none"
                      stroke="var(--theme-accent)"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive 15-Item Sandhi Drill */}
      <div className="studio-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
              Thực hành 15 mẫu đổi dấu khi đọc liền
            </h3>
            <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              Câu {(idx % pool.length) + 1}/{pool.length} • Đã hoàn thành {correctCount}/{SANDHI_PRACTICE_ITEMS.length}
            </p>
          </div>
          {filterRule !== 'all' && (
            <button
              type="button"
              onClick={() => {
                setFilterRule('all');
                setIdx(0);
                setPickedFirstTone(null);
              }}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--theme-border)', color: 'var(--theme-ink)' }}
            >
              <RotateCcw size={13} />
              Hiện tất cả 15 câu
            </button>
          )}
        </div>

        {/* Display Hanzi + Lexical Pinyin */}
        <div
          className="mt-4 rounded-2xl border p-4 text-center"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="font-hanzi text-4xl font-medium tracking-wider" style={{ color: 'var(--theme-ink)' }}>
            {current.hanzi}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm">
            <span style={{ color: 'var(--theme-muted-ink)' }}>Gốc từ điển:</span>
            <span className="font-bold" style={{ color: 'var(--theme-ink)' }}>
              {sandhiResult.map((s) => s.markedBase).join(' ')}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => handleListen(false)}
              aria-pressed={isPlayingNormal}
              className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
            >
              <Volume2 size={15} className={isPlayingNormal ? 'animate-pulse shrink-0' : 'shrink-0'} />
              <span className="inline-grid place-items-center whitespace-nowrap">
                <span className={`col-start-1 row-start-1 ${isPlayingNormal ? 'invisible' : ''}`}>
                  Nghe chuẩn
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
              className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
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
              onClick={handleListenPureContour}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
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

        {/* Question: What is the spoken surface tone of syllable 1? */}
        <div className="mt-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--theme-ink)' }}>
            Khi đọc nối tự nhiên, âm tiết đầu tiên{' '}
            <span style={{ color: 'var(--theme-accent)' }}>"{sandhiResult[0].hanzi ?? sandhiResult[0].syllable}"</span>{' '}
            sẽ đọc thành thanh mấy?
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([1, 2, 3, 4] as const).map((tone) => {
              const isPicked = pickedFirstTone === tone;
              const isRight = tone === expectedFirstSurface;
              let border = 'var(--theme-border)';
              let bg = 'var(--theme-surface-subtle)';
              if (pickedFirstTone !== null) {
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
                  key={tone}
                  type="button"
                  onClick={() => handlePickTone(tone)}
                  className="min-h-[48px] rounded-xl border px-3 py-2.5 text-center text-xs font-bold transition-colors cursor-pointer"
                  style={{ borderColor: border, backgroundColor: bg, color: 'var(--theme-ink)' }}
                >
                  <div>Thanh {tone}</div>
                  {tone === 3 && isHalfThirdItem && (
                    <div className="mt-0.5 text-[10px] font-normal" style={{ color: 'var(--theme-muted-ink)' }}>
                      (Nửa dấu 3)
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Result & Explanation */}
        {pickedFirstTone !== null && (
          <div
            className="animate-pop-in mt-3.5 rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor:
                pickedFirstTone === expectedFirstSurface
                  ? 'var(--theme-success)'
                  : 'var(--theme-accent)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                <CheckCircle2
                  size={16}
                  style={{
                    color:
                      pickedFirstTone === expectedFirstSurface
                        ? 'var(--theme-success)'
                        : 'var(--theme-accent)',
                  }}
                />
                <span>
                  Đọc thực tế:{' '}
                  <span style={{ color: 'var(--theme-accent)' }}>
                    {sandhiResult.map((s) => s.markedSurface).join(' ')}
                  </span>
                  {sandhiResult[0].halfThird ? ' (nửa dấu 3)' : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="studio-press min-h-[42px] rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
              >
                Câu tiếp theo →
              </button>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
              {current.explanationVi}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
