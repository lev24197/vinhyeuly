import { useEffect, useState } from 'react';
import { CheckCircle2, Volume2, XCircle } from 'lucide-react';
import {
  evaluateFillBlank,
  type DrillEvaluationResult,
  type FillBlankDrillItem,
} from '@mandarin-studio/shared/grammar';
import { soundManager } from '../../utils/sound';

export interface FillBlankDrillProps {
  item: FillBlankDrillItem;
  index: number;
  total: number;
  onAnswered?: (itemId: string, correct: boolean) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
}

export function FillBlankDrill({
  item,
  index,
  total,
  onAnswered,
  onSpeak,
}: FillBlankDrillProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [result, setResult] = useState<DrillEvaluationResult | null>(null);

  useEffect(() => {
    setSelectedId(null);
    setResult(null);
  }, [item.id]);

  const selectedOpt = item.options.find((o) => o.id === selectedId);
  const correctOpt = item.options.find((o) => o.id === item.correctOptionId);

  const handleChoose = (optId: string) => {
    if (result?.correct) return;
    setSelectedId(optId);
    const evalRes = evaluateFillBlank(item, optId);
    setResult(evalRes);
    if (evalRes.correct) {
      soundManager.playCorrect();
    } else {
      soundManager.playWrong();
    }
    onAnswered?.(item.id, evalRes.correct);
  };

  const fullSentenceHanzi = `${item.beforeHanzi}${correctOpt?.hanzi ?? ''}${item.afterHanzi.replace(/\(.*?\)/g, '')}`;

  return (
    <div className="studio-card rounded-2xl p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span
            className="inline-block text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full mb-1"
            style={{
              backgroundColor: 'var(--theme-accent-soft)',
              color: 'var(--theme-accent)',
            }}
          >
            Điền khung cấu trúc {index + 1}/{total}
          </span>
          <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
            Nghĩa câu: &ldquo;{item.meaningVi}&rdquo;
          </p>
        </div>
      </div>

      {/* Sentence With Visual Blank */}
      <div
        className="rounded-xl px-4 py-3 border space-y-1"
        style={{
          backgroundColor: 'var(--theme-surface-subtle)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="font-hanzi text-lg sm:text-xl font-bold leading-relaxed flex flex-wrap items-center gap-1.5">
          {item.beforeHanzi && <span>{item.beforeHanzi}</span>}
          <span
            className="inline-flex items-center justify-center min-w-[54px] px-2.5 py-0.5 rounded-lg border-2 text-base"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: result
                ? result.correct
                  ? 'var(--tone-3)'
                  : 'var(--tone-1)'
                : 'var(--theme-accent)',
              color: selectedOpt ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
            }}
          >
            {selectedOpt ? selectedOpt.hanzi : '___'}
          </span>
          {item.afterHanzi && <span>{item.afterHanzi}</span>}
        </div>
        <div className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
          {item.beforePinyin} <strong style={{ color: 'var(--theme-accent)' }}>{selectedOpt ? selectedOpt.pinyin : '___'}</strong> {item.afterPinyin}
        </div>
      </div>

      {/* Option Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {item.options.map((opt) => {
          const isPicked = selectedId === opt.id;
          const isCorrectHighlight = result && opt.id === item.correctOptionId;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleChoose(opt.id)}
              className="rounded-xl px-3 py-2.5 text-left border-2 transition active:scale-95 cursor-pointer"
              style={{
                backgroundColor: isPicked ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                borderColor: isCorrectHighlight
                  ? 'var(--tone-3)'
                  : isPicked && result && !result.correct
                    ? 'var(--tone-1)'
                    : isPicked
                      ? 'var(--theme-accent)'
                      : 'var(--theme-border)',
              }}
            >
              <div className="flex items-baseline gap-2">
                <span className="font-hanzi text-base font-bold">{opt.hanzi}</span>
                <span className="text-xs font-semibold" style={{ color: 'var(--theme-accent)' }}>
                  {opt.pinyin}
                </span>
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                {opt.gloss}
              </div>
            </button>
          );
        })}
      </div>

      {/* Feedback */}
      {result && (
        <div
          className="rounded-xl px-3.5 py-2.5 text-xs space-y-2 border"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: result.correct ? 'var(--tone-3)' : 'var(--tone-1)',
          }}
        >
          <div className="flex items-start gap-2">
            {result.correct ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--tone-3)' }} />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--tone-1)' }} />
            )}
            <span className="leading-relaxed">{result.feedbackVi}</span>
          </div>
          {onSpeak && (
            <button
              type="button"
              onClick={() => onSpeak(fullSentenceHanzi, false)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold cursor-pointer border"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              Nghe cả câu
            </button>
          )}
        </div>
      )}
    </div>
  );
}
