import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Volume2, XCircle } from 'lucide-react';
import {
  evaluateErrorSpot,
  type DrillEvaluationResult,
  type ErrorSpotDrillItem,
} from '@mandarin-studio/shared/grammar';
import { soundManager } from '../../utils/sound';

export interface ErrorSpotDrillProps {
  item: ErrorSpotDrillItem;
  index: number;
  total: number;
  onAnswered?: (itemId: string, correct: boolean) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
}

export function ErrorSpotDrill({
  item,
  index,
  total,
  onAnswered,
  onSpeak,
}: ErrorSpotDrillProps) {
  const [selectedSegId, setSelectedSegId] = useState<string | null>(null);
  const [selectedFixId, setSelectedFixId] = useState<string | null>(null);
  const [result, setResult] = useState<DrillEvaluationResult | null>(null);

  useEffect(() => {
    setSelectedSegId(null);
    setSelectedFixId(null);
    setResult(null);
  }, [item.id]);

  const handleSelectSegment = (segId: string) => {
    if (result?.correct) return;
    setSelectedSegId(segId);
    setSelectedFixId(null);
    setResult(null);
  };

  const handleSelectFix = (fixId: string) => {
    if (!selectedSegId || result?.correct) return;
    setSelectedFixId(fixId);
    const evalRes = evaluateErrorSpot(item, selectedSegId, fixId);
    setResult(evalRes);
    if (evalRes.correct) {
      soundManager.playCorrect();
    } else {
      soundManager.playWrong();
    }
    onAnswered?.(item.id, evalRes.correct);
  };

  return (
    <div className="studio-card rounded-2xl p-4 space-y-3.5">
      <div>
        <span
          className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full mb-1"
          style={{
            backgroundColor: 'var(--theme-accent-soft)',
            color: 'var(--theme-accent)',
          }}
        >
          <AlertTriangle className="w-3 h-3" />
          Bắt lỗi sai {index + 1}/{total}
        </span>
        <p className="text-sm font-semibold leading-snug" style={{ color: 'var(--theme-ink)' }}>
          {item.promptVi}
        </p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
          Ý muốn diễn đạt: &ldquo;{item.sentenceMeaningVi}&rdquo;
        </p>
      </div>

      {/* Step 1: Tap wrong segment */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold" style={{ color: 'var(--theme-muted-ink)' }}>
          Bước 1: Chạm vào phần bị sai trong câu sau
        </div>
        <div className="flex flex-wrap gap-2">
          {item.segments.map((seg) => {
            const isSelected = selectedSegId === seg.id;
            const showWrongHighlight =
              result && seg.id === item.wrongSegmentId && !result.correct;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => handleSelectSegment(seg.id)}
                className="rounded-xl px-3 py-2 text-left border-2 transition active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: isSelected
                    ? 'var(--theme-accent-soft)'
                    : 'var(--theme-surface-subtle)',
                  borderColor: showWrongHighlight
                    ? 'var(--tone-1)'
                    : isSelected
                      ? 'var(--theme-accent)'
                      : 'var(--theme-border)',
                }}
              >
                <div className="font-hanzi text-base font-bold leading-tight">{seg.hanzi}</div>
                <div className="text-[11px]" style={{ color: 'var(--theme-accent)' }}>
                  {seg.pinyin}
                </div>
                {seg.gloss && (
                  <div className="text-[10px]" style={{ color: 'var(--theme-muted-ink)' }}>
                    {seg.gloss}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Pick fix */}
      {selectedSegId && (
        <div className="space-y-1.5 pt-1">
          <div className="text-[11px] font-bold" style={{ color: 'var(--theme-muted-ink)' }}>
            Bước 2: Chọn cách sửa chuẩn tiếng Trung
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {item.fixOptions.map((opt) => {
              const isPicked = selectedFixId === opt.id;
              const isRight = result && opt.id === item.correctFixId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectFix(opt.id)}
                  className="rounded-xl px-3 py-2 text-left border transition cursor-pointer hover:brightness-98"
                  style={{
                    backgroundColor: isPicked ? 'var(--theme-surface-subtle)' : 'var(--theme-surface)',
                    borderColor: isRight
                      ? 'var(--tone-3)'
                      : isPicked && result && !result.correct
                        ? 'var(--tone-1)'
                        : 'var(--theme-border)',
                  }}
                >
                  <div className="font-hanzi text-sm font-bold">{opt.hanzi}</div>
                  <div className="text-[11px]" style={{ color: 'var(--theme-accent)' }}>
                    {opt.pinyin}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                    {opt.labelVi}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Result Banner */}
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
              onClick={() => onSpeak(item.correctedHanzi, false)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold cursor-pointer border"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              Nghe câu đã sửa: <span className="font-hanzi">{item.correctedHanzi}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
