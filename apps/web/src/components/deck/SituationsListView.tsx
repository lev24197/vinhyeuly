import React, { Suspense, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MessageCircle,
  Volume2,
} from 'lucide-react';
import type { DayDeck } from '@mandarin-studio/shared/deck60';

const LazyQuickAudioRecapModal = React.lazy(() =>
  import('./QuickAudioRecapModal').then((m) => ({ default: m.QuickAudioRecapModal }))
);

type SituationCategoryId = 'all' | 'food_shop' | 'travel_stay' | 'social_health';

const FOOD_SHOP_DAYS = new Set([102, 103, 117, 120]);
const TRAVEL_STAY_DAYS = new Set([104, 110, 111, 114, 115, 118]);

function getSituationCategory(deck: DayDeck): Exclude<SituationCategoryId, 'all'> {
  if (FOOD_SHOP_DAYS.has(deck.day)) return 'food_shop';
  if (TRAVEL_STAY_DAYS.has(deck.day)) return 'travel_stay';
  const tagLower = deck.tag.toLowerCase();
  if (
    tagLower.includes('ăn') ||
    tagLower.includes('mua sắm') ||
    tagLower.includes('giao') ||
    tagLower.includes('bưu') ||
    tagLower.includes('tiền') ||
    tagLower.includes('thanh toán')
  ) {
    return 'food_shop';
  }
  if (
    tagLower.includes('di chuyển') ||
    tagLower.includes('khách sạn') ||
    tagLower.includes('du lịch') ||
    tagLower.includes('phòng') ||
    tagLower.includes('tàu') ||
    tagLower.includes('tham quan') ||
    tagLower.includes('chụp ảnh')
  ) {
    return 'travel_stay';
  }
  return 'social_health';
}

export interface SituationsListViewProps {
  /** Real-life communication tap-card decks (e.g., REAL_LIFE_SITUATIONS) */
  situations: readonly DayDeck[];
  /** Optional list of completed situation day numbers (e.g., 101..120) */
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
  const [selectedCategory, setSelectedCategory] = useState<SituationCategoryId>('all');
  const [recapTarget, setRecapTarget] = useState<{ day: number; numberLabel: string } | null>(null);

  const completedSet = useMemo(() => new Set(completedSituationDays), [completedSituationDays]);
  const doneCount = useMemo(
    () => situations.filter((s) => completedSet.has(s.day)).length,
    [situations, completedSet]
  );

  const indexedSituations = useMemo(
    () =>
      situations.map((deck, idx) => ({
        deck,
        numberLabel: String(idx + 1).padStart(2, '0'),
        category: getSituationCategory(deck),
      })),
    [situations]
  );

  const visibleSituations = useMemo(() => {
    if (selectedCategory === 'all') return indexedSituations;
    return indexedSituations.filter((item) => item.category === selectedCategory);
  }, [indexedSituations, selectedCategory]);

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
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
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
            {situations.length} tình huống đời sống quen thuộc — chạm vào thẻ để tập hoặc bấm loa
            để nghe nhanh câu chính.
          </p>
        </div>
      </section>

      {/* Clean 2x2 Mobile Category Filter (Zero Horizontal Scroll) */}
      <div
        role="group"
        aria-label="Lọc nhóm tình huống"
        className="grid grid-cols-2 gap-1.5"
      >
        {(
          [
            { id: 'all', label: `Tất cả (${situations.length})` },
            { id: 'food_shop', label: 'Ăn uống & Mua sắm' },
            { id: 'travel_stay', label: 'Đi lại & Lưu trú' },
            { id: 'social_health', label: 'Giao tiếp & Sức khỏe' },
          ] as const
        ).map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedCategory(cat.id)}
              className="min-h-[42px] rounded-xl border px-2.5 py-1.5 text-[12.5px] font-bold leading-tight text-center transition-colors cursor-pointer"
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
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Big Portrait Situation Cards */}
      <div className="flex flex-col gap-2.5">
        {visibleSituations.map(({ deck, numberLabel }) => {
          const isDone = completedSet.has(deck.day);

          return (
            <div
              key={deck.day}
              className="min-h-[82px] w-full rounded-2xl border p-2.5 flex items-center gap-2"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: isDone ? 'var(--theme-success)' : 'var(--theme-border)',
                boxShadow: 'var(--theme-shadow-sm)',
              }}
            >
              <button
                type="button"
                onClick={() => onSelectSituation(deck)}
                className="flex-1 min-w-0 min-h-[64px] p-1 text-left flex items-center gap-3 transition-transform active:scale-[0.985] cursor-pointer"
              >
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 font-extrabold text-[15px] tabular-nums"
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
                  <div className="text-[15px] font-bold leading-snug line-clamp-2">
                    {deck.title}
                  </div>
                  <p
                    className="text-[12.5px] leading-snug line-clamp-2 mt-0.5"
                    style={{ color: 'var(--theme-muted-ink)' }}
                  >
                    {deck.subtitle}
                  </p>
                  <div
                    className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 mt-1 text-[12px] font-semibold"
                    style={{ color: 'var(--theme-muted-ink)' }}
                  >
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                      <span>~{deck.minutes} phút</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{deck.tag}</span>
                    {isDone && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-extrabold whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--theme-success-soft)',
                          color: 'var(--theme-success)',
                        }}
                      >
                        Đã tập
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRecapTarget({ day: deck.day, numberLabel });
                }}
                aria-label={`Nghe nhanh câu chính tình huống ${numberLabel}: ${deck.title}`}
                title="Nghe nhanh các câu chính"
                className="min-w-[44px] min-h-[44px] rounded-xl border inline-flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  borderColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent)',
                }}
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>
          );
        })}
      </div>

      {recapTarget && (
        <Suspense fallback={null}>
          <LazyQuickAudioRecapModal
            day={recapTarget.day}
            titleOverride={`Nghe nhanh · Tình huống ${recapTarget.numberLabel}`}
            onClose={() => setRecapTarget(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
