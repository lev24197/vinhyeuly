import React, { useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  MessageCircle,
} from 'lucide-react';
import type { DayDeck } from '@mandarin-studio/shared/deck60';

export interface SituationsListViewProps {
  /** Real-life communication tap-card decks (e.g., REAL_LIFE_SITUATIONS) */
  situations: readonly DayDeck[];
  /** Optional list of completed situation day numbers (e.g., 101..116) */
  completedSituationDays?: readonly number[];
  /** Called when the user taps a situation card to launch LessonDeckPlayer */
  onSelectSituation: (deck: DayDeck) => void;
  /** Optional Back callback when rendered standalone with its own header bar */
  onBack?: () => void;
}

export const SituationsListView: React.FC<SituationsListViewProps> = ({
  situations,
  completedSituationDays = [],
  onSelectSituation,
  onBack,
}) => {
  const completedSet = useMemo(() => new Set(completedSituationDays), [completedSituationDays]);
  const doneCount = useMemo(
    () => situations.filter((s) => completedSet.has(s.day)).length,
    [situations, completedSet]
  );

  return (
    <div className="w-full flex flex-col gap-4 px-4 pt-3 pb-6">
      {onBack && (
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-2.5 rounded-xl border text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border-strong)',
              color: 'var(--theme-ink)',
            }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại</span>
          </button>

          {doneCount > 0 && (
            <span
              className="px-3 py-1 rounded-full text-xs font-extrabold tabular-nums"
              style={{
                backgroundColor: 'var(--theme-success-soft)',
                color: 'var(--theme-success)',
              }}
            >
              Đã tập {doneCount}/{situations.length}
            </span>
          )}
        </header>
      )}

      {/* Warm Header Card */}
      <section
        className="rounded-[22px] border p-4 flex items-start gap-3"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
          boxShadow: 'var(--theme-shadow-sm)',
        }}
      >
        <div
          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: 'var(--theme-accent-soft)',
            color: 'var(--theme-accent)',
          }}
        >
          <MessageCircle className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-[19px] font-extrabold leading-snug">Tình huống giao tiếp</h1>
            <span
              className="shrink-0 px-2.5 py-0.5 rounded-full text-xs font-extrabold tabular-nums whitespace-nowrap"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              {situations.length} tình huống
            </span>
          </div>
          <p className="text-[13.5px] leading-snug mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
            {situations.length} tình huống đời sống quen thuộc — chạm vào để nghe, ghép câu và tập
            nói theo từng thẻ ngắn.
          </p>
        </div>
      </section>

      {/* Big Portrait Situation Cards */}
      <div className="flex flex-col gap-2.5">
        {situations.map((deck, idx) => {
          const isDone = completedSet.has(deck.day);
          const numberLabel = String(idx + 1).padStart(2, '0');

          return (
            <button
              key={deck.day}
              type="button"
              onClick={() => onSelectSituation(deck)}
              className="min-h-[82px] w-full rounded-2xl border p-3.5 text-left flex items-center gap-3.5 transition-transform active:scale-[0.985] cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: isDone ? 'var(--theme-success)' : 'var(--theme-border)',
                boxShadow: 'var(--theme-shadow-sm)',
              }}
            >
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 font-extrabold text-[16px] tabular-nums"
                style={{
                  backgroundColor: isDone
                    ? 'var(--theme-success-soft)'
                    : 'var(--theme-accent-soft)',
                  color: isDone ? 'var(--theme-success)' : 'var(--theme-accent)',
                }}
              >
                {isDone ? <CheckCircle2 className="w-6 h-6" /> : numberLabel}
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-[15.5px] font-bold leading-snug line-clamp-2">
                  {deck.title}
                </div>
                <p
                  className="text-[13px] leading-snug line-clamp-2 mt-0.5"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  {deck.subtitle}
                </p>
                <div
                  className="flex items-center gap-2 mt-1 text-[12px] font-semibold"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                    <span>~{deck.minutes} phút</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{deck.tag}</span>
                </div>
              </div>

              <div className="shrink-0 flex items-center">
                {isDone ? (
                  <span
                    className="px-2.5 py-1 rounded-full text-[11px] font-extrabold"
                    style={{
                      backgroundColor: 'var(--theme-success-soft)',
                      color: 'var(--theme-success)',
                    }}
                  >
                    Đã tập
                  </span>
                ) : (
                  <ChevronRight className="w-5 h-5" style={{ color: 'var(--theme-muted-ink)' }} />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
