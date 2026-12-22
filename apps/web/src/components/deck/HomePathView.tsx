import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Headphones,
  RefreshCw,
  Sparkles,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import type { Deck60Progress } from '@mandarin-studio/shared/deck60';

const LazyQuickAudioRecapModal = React.lazy(() =>
  import('./QuickAudioRecapModal').then((m) => ({ default: m.QuickAudioRecapModal }))
);

export interface HomePathDayItem {
  day: number;
  month: 1 | 2;
  week: number;
  title: string;
  subtitle: string;
  minutes: number;
  tag: string;
}

export interface HomePathMistakeItem {
  tag: string;
  label: string;
  count: number;
}

export interface HomePathResumeBookmark {
  day: number;
  cardIndex: number;
  totalCards: number;
}

export interface HomePathCheckpointItem {
  week: number;
  day: number;
  month?: 1 | 2;
  title: string;
  subtitle: string;
  minutes: number;
}

export interface HomePathViewProps {
  /** Logged-in user name (falls back to "Chào bạn!") */
  userName?: string | null;
  /** User's 60-day progress */
  progress: Deck60Progress;
  /** All 60 day entries (accepts DayDeck[] directly) */
  days: readonly HomePathDayItem[];
  /** Optional top mistakes for the 2-minute quick review card */
  topMistakes?: readonly HomePathMistakeItem[];
  /** Optional mid-lesson bookmark so user can resume where they left off */
  resumeBookmark?: HomePathResumeBookmark | null;
  /** Optional first-time welcome strip visibility for brand-new users (0 completed days) */
  showFirstTimeTip?: boolean;
  /** Optional callback when brand-new user dismisses the welcome strip */
  onDismissWelcome?: () => void;
  /** Optional weekly mini-checkpoints (Tuần 1..8) shown at the end of each week section */
  weeklyCheckpoints?: readonly HomePathCheckpointItem[];
  /** Optional grand month-end capstone decks (day 209 for Month 1, day 210 for Month 2) */
  monthCapstones?: readonly HomePathCheckpointItem[];
  /** Optional list of completed checkpoint/capstone day numbers (e.g., 201..210) */
  completedCheckpointDays?: readonly number[];
  /** Called when the user taps a weekly checkpoint (1..8) or capstone (9..10) card */
  onOpenCheckpoint?: (week: number) => void;
  /** Optional dedicated callback when the user taps a month-end capstone (day 209 or 210) */
  onOpenCapstone?: (day: number) => void;
  /** Open the tap-card lesson player for a specific day (1..60) */
  onOpenDay: (day: number) => void;
  /** Open the 2-minute quick review deck for frequent mistakes */
  onOpenMistakeReview?: () => void;
  /** Whether the user has completed at least one study session today */
  studiedToday?: boolean;
  /** Whether the device is currently offline (shows calm inline status line) */
  isOffline?: boolean;
}

const WEEK_TITLES: Record<number, string> = {
  1: 'Tuần 1 · Âm thanh & Nét cơ bản',
  2: 'Tuần 2 · Đổi dấu & Mẫu câu đầu tiên',
  3: 'Tuần 3 · Câu hỏi, Thời gian & Địa điểm',
  4: 'Tuần 4 · Nói tự nhiên & Hội thoại Tháng 1',
  5: 'Tuần 5 · Trạng thái, Kết quả & Khả năng',
  6: 'Tuần 6 · Hướng di chuyển, Câu 把 & Bị động',
  7: 'Tuần 7 · So sánh, Nhấn mạnh & Khoảng cách',
  8: 'Tuần 8 · Câu ghép đời sống & Tốt nghiệp',
};

export const HomePathView: React.FC<HomePathViewProps> = ({
  userName,
  progress,
  days,
  topMistakes = [],
  resumeBookmark = null,
  showFirstTimeTip = true,
  onDismissWelcome,
  weeklyCheckpoints = [],
  monthCapstones = [],
  completedCheckpointDays = [],
  onOpenCheckpoint,
  onOpenCapstone,
  onOpenDay,
  onOpenMistakeReview,
  studiedToday = false,
  isOffline = false,
}) => {
  const safeCurrentDay = Math.max(1, Math.min(60, progress.currentDay || 1));
  const [selectedMonth, setSelectedMonth] = useState<1 | 2>(() => (safeCurrentDay > 30 ? 2 : 1));
  const [dayFilter, setDayFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [dismissedWelcomeLocal, setDismissedWelcomeLocal] = useState(false);
  const [recapModalOpen, setRecapModalOpen] = useState(false);

  // Keep selected month in sync when currentDay advances across the Month 1 -> Month 2 boundary
  useEffect(() => {
    setSelectedMonth(safeCurrentDay > 30 ? 2 : 1);
  }, [safeCurrentDay]);

  const completedSet = useMemo(() => new Set(progress.completedDays), [progress.completedDays]);
  const completedCheckpointSet = useMemo(
    () => new Set(completedCheckpointDays),
    [completedCheckpointDays]
  );
  const checkpointByWeek = useMemo(() => {
    const map = new Map<number, HomePathCheckpointItem>();
    for (const cp of weeklyCheckpoints) {
      if (cp.day !== 209 && cp.day !== 210) {
        map.set(cp.week, cp);
      }
    }
    return map;
  }, [weeklyCheckpoints]);

  const capstoneByMonth = useMemo(() => {
    const map = new Map<1 | 2, HomePathCheckpointItem>();
    const all = [...weeklyCheckpoints, ...monthCapstones];
    for (const cp of all) {
      if (cp.day === 209) map.set(1, cp);
      else if (cp.day === 210) map.set(2, cp);
    }
    return map;
  }, [weeklyCheckpoints, monthCapstones]);

  const activeMonthCapstone = capstoneByMonth.get(selectedMonth) ?? null;
  const activeCapstoneDone = activeMonthCapstone
    ? completedCheckpointSet.has(activeMonthCapstone.day)
    : false;
  const showActiveMonthCapstone = Boolean(
    activeMonthCapstone &&
      (onOpenCapstone || onOpenCheckpoint) &&
      (dayFilter === 'all' ||
        (dayFilter === 'todo' && !activeCapstoneDone) ||
        (dayFilter === 'done' && activeCapstoneDone))
  );
  const completedCount = completedSet.size;
  const lastCompletedDay = useMemo(
    () => (progress.completedDays.length > 0 ? Math.max(...progress.completedDays) : 0),
    [progress.completedDays]
  );
  const totalDays = days.length || 60;
  const overallPercent = Math.min(100, Math.round((completedCount / totalDays) * 100));

  const todayDeck = useMemo(
    () => days.find((d) => d.day === safeCurrentDay) ?? days[0],
    [days, safeCurrentDay]
  );
  const activeResume = useMemo(() => {
    if (
      !resumeBookmark ||
      resumeBookmark.day < 1 ||
      resumeBookmark.day > 60 ||
      resumeBookmark.cardIndex <= 0 ||
      resumeBookmark.totalCards <= 1 ||
      (completedSet.has(resumeBookmark.day) &&
        resumeBookmark.cardIndex >= resumeBookmark.totalCards - 1)
    ) {
      return null;
    }
    const matched = days.find((d) => d.day === resumeBookmark.day);
    if (!matched) return null;
    return {
      deck: matched,
      cardNumber: Math.min(resumeBookmark.cardIndex + 1, resumeBookmark.totalCards),
      totalCards: resumeBookmark.totalCards,
    };
  }, [resumeBookmark, days, completedSet]);

  const heroDeck = activeResume?.deck ?? todayDeck;
  const isTodayCompleted = heroDeck ? completedSet.has(heroDeck.day) : false;
  const shouldShowWelcome = completedCount === 0 && showFirstTimeTip && !dismissedWelcomeLocal;

  const monthDays = useMemo(
    () => days.filter((d) => d.month === selectedMonth).sort((a, b) => a.day - b.day),
    [days, selectedMonth]
  );

  const monthCompletedCount = useMemo(
    () => monthDays.filter((d) => completedSet.has(d.day)).length,
    [monthDays, completedSet]
  );
  const monthPercent =
    monthDays.length > 0 ? Math.min(100, Math.round((monthCompletedCount / monthDays.length) * 100)) : 0;

  const weekSummaryMap = useMemo(() => {
    const map = new Map<number, { done: number; total: number }>();
    for (const d of monthDays) {
      const cur = map.get(d.week) ?? { done: 0, total: 0 };
      cur.total += 1;
      if (completedSet.has(d.day)) cur.done += 1;
      map.set(d.week, cur);
    }
    return map;
  }, [monthDays, completedSet]);

  const filteredMonthDays = useMemo(() => {
    if (dayFilter === 'todo') return monthDays.filter((d) => !completedSet.has(d.day));
    if (dayFilter === 'done') return monthDays.filter((d) => completedSet.has(d.day));
    return monthDays;
  }, [monthDays, dayFilter, completedSet]);

  const weekGroups = useMemo(() => {
    const map = new Map<number, HomePathDayItem[]>();
    for (const d of filteredMonthDays) {
      const existing = map.get(d.week);
      if (existing) existing.push(d);
      else map.set(d.week, [d]);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredMonthDays]);

  const greetingName = userName?.trim();

  return (
    <div className="w-full flex flex-col gap-4 px-4 pt-4 pb-6">
      {/* Warm Greeting & Simple Progress Header */}
      <header className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[24px] font-extrabold leading-tight tracking-tight line-clamp-2 break-words min-w-0">
            {greetingName ? `Chào ${greetingName}!` : 'Chào bạn!'}
          </h1>
          {progress.streakDays > 0 && (
            <span
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold shrink-0"
              style={{
                backgroundColor: 'var(--theme-warning-soft)',
                color: 'var(--theme-warning)',
              }}
            >
              <Flame className="w-3.5 h-3.5" />
              <span className="tabular-nums">{progress.streakDays} ngày</span>
            </span>
          )}
        </div>

        <p className="text-[14px] font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
          Đã học{' '}
          <span className="font-bold tabular-nums" style={{ color: 'var(--theme-ink)' }}>
            {completedCount} / {totalDays} ngày
          </span>{' '}
          ·{' '}
          <span className="font-bold tabular-nums" style={{ color: 'var(--theme-ink)' }}>
            {progress.streakDays} ngày liên tiếp
          </span>
        </p>

        {/* Clean Slim Overall Progress Bar */}
        <div
          className="h-2 w-full rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
          role="progressbar"
          aria-valuenow={overallPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tiến độ 60 ngày học tiếng Trung"
        >
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${Math.max(overallPercent, completedCount > 0 ? 4 : 0)}%`,
              backgroundColor: 'var(--theme-accent)',
            }}
          />
        </div>
      </header>

      {/* Calm Inline Offline Status Pill (zero popups/modals; hidden while online) */}
      {isOffline && (
        <div
          role="status"
          className="rounded-2xl border px-3.5 py-2 flex items-center gap-2.5"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border-strong)',
            color: 'var(--theme-ink)',
          }}
        >
          <WifiOff
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--theme-muted-ink)' }}
            aria-hidden="true"
          />
          <p className="text-[13px] font-semibold leading-snug">
            Đang ngoại tuyến · bài đã mở sẵn vẫn học bình thường
          </p>
        </div>
      )}

      {/* Gentle 1-Tap Dismissible Welcome Strip ONLY for Brand-New Users */}
      {shouldShowWelcome && (
        <div
          role="region"
          aria-label="Hướng dẫn nhanh"
          className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5"
          style={{
            backgroundColor: 'var(--theme-success-soft)',
            borderColor: 'var(--theme-success)',
          }}
        >
          <p className="text-[13.5px] font-semibold leading-snug" style={{ color: 'var(--theme-ink)' }}>
            Cách học rất dễ: chỉ cần bấm qua từng thẻ ngắn, không cần cuộn trang!
          </p>
          <button
            type="button"
            onClick={() => {
              setDismissedWelcomeLocal(true);
              onDismissWelcome?.();
            }}
            aria-label="Ẩn hướng dẫn nhanh"
            className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: 'var(--theme-success)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Warm Daily Goal Completion Reward Pill */}
      {studiedToday && (
        <div
          role="status"
          className="rounded-2xl border px-3.5 py-2.5 flex items-center gap-2.5"
          style={{
            backgroundColor: 'var(--theme-success-soft)',
            borderColor: 'var(--theme-success)',
            color: 'var(--theme-ink)',
          }}
        >
          <span
            className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--theme-success)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <Check className="w-4 h-4" strokeWidth={3} />
          </span>
          <p className="text-[13.5px] font-bold leading-snug">
            Hôm nay bạn đã hoàn thành mục tiêu học — giữ nhịp này nhé!
          </p>
        </div>
      )}

      {/* 60/60 Full-Course Graduation Celebration Banner (zero clutter before Day 60) */}
      {completedCount >= 60 && (
        <section
          role="status"
          aria-label="Chúc mừng hoàn thành lộ trình 60 ngày"
          className="motion-safe:animate-pop-in rounded-[22px] border-2 px-4 py-3.5 flex items-center gap-3"
          style={{
            backgroundColor: 'var(--theme-success-soft)',
            borderColor: 'var(--theme-success)',
            color: 'var(--theme-ink)',
            boxShadow: 'var(--theme-shadow-sm)',
          }}
        >
          <span
            className="w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--theme-warning-soft)',
              borderColor: 'var(--theme-warning)',
              color: 'var(--theme-warning)',
            }}
            aria-hidden="true"
          >
            <Trophy className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div
              className="text-xs font-extrabold tracking-wide uppercase"
              style={{ color: 'var(--theme-success)' }}
            >
              Hoàn thành 60/60 ngày
            </div>
            <p className="text-[14.5px] font-extrabold leading-snug mt-0.5">
              Chúc mừng bạn đã hoàn thành trọn vẹn lộ trình 60 ngày!
            </p>
          </div>
        </section>
      )}

      {/* 1 Giant Hero Card: Today's Lesson or Auto-Resume */}
      {heroDeck && (
        <section
          aria-label={activeResume ? 'Tiếp tục bài đang học dở' : 'Bài học hôm nay'}
          className="rounded-[24px] border p-5 flex flex-col gap-3.5"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            boxShadow: 'var(--theme-shadow-md)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold whitespace-nowrap"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {activeResume
                  ? `Học dở · Ngày ${heroDeck.day}`
                  : `Hôm nay · Ngày ${heroDeck.day}`}
              </span>
            </span>

            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                color: 'var(--theme-muted-ink)',
              }}
            >
              {heroDeck.tag}
            </span>
          </div>

          <div>
            <h2 className="text-[21px] font-extrabold leading-snug">{heroDeck.title}</h2>
            <p className="text-[14.5px] leading-snug mt-1" style={{ color: 'var(--theme-muted-ink)' }}>
              {heroDeck.subtitle}
            </p>
          </div>

          <div
            className="flex items-center gap-3 text-[13.5px] font-semibold"
            style={{ color: 'var(--theme-muted-ink)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
              <span>~{heroDeck.minutes} phút</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
              <span>Lý thuyết + Thực hành</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenDay(heroDeck.day)}
            className="min-h-[54px] w-full rounded-2xl px-4 py-2.5 text-[15.5px] font-bold inline-flex items-center justify-center gap-2 text-center leading-snug transition-transform active:scale-[0.98] cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <span>
              {activeResume
                ? `Đang học dở Ngày ${activeResume.deck.day} (thẻ ${activeResume.cardNumber}/${activeResume.totalCards}) — Học tiếp`
                : isTodayCompleted
                  ? `Học lại Ngày ${heroDeck.day}`
                  : `Bắt đầu học Ngày ${heroDeck.day}`}
            </span>
            <ArrowRight className="w-5 h-5 shrink-0" />
          </button>
        </section>
      )}

      {/* Compact 1-Row Hands-Free Quick Audio Recap Trigger */}
      <button
        type="button"
        onClick={() => setRecapModalOpen(true)}
        className="min-h-[54px] w-full rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-2.5 text-left transition-transform active:scale-[0.985] cursor-pointer"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border-strong)',
          boxShadow: 'var(--theme-shadow-sm)',
          color: 'var(--theme-ink)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--theme-accent-soft)',
              color: 'var(--theme-accent)',
            }}
          >
            <Headphones className="w-4 h-4" />
          </span>
          <span className="text-[14.5px] font-bold leading-snug">
            {lastCompletedDay >= 1
              ? `Nghe nhanh · Ôn Ngày ${lastCompletedDay}`
              : 'Nghe thử · 5 câu đầu tiên'}
          </span>
        </div>
        <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--theme-muted-ink)' }} />
      </button>

      {recapModalOpen && (
        <Suspense fallback={null}>
          <LazyQuickAudioRecapModal
            day={lastCompletedDay}
            onClose={() => setRecapModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Optional Friendly Mistake Review Card (only when user has recorded mistakes) */}
      {topMistakes.length > 0 && onOpenMistakeReview && (
        <section
          aria-label="Ôn nhanh chỗ bạn hay nhầm"
          className="rounded-[22px] border p-4 flex flex-col gap-3"
          style={{
            backgroundColor: 'var(--theme-warning-soft)',
            borderColor: 'var(--theme-warning)',
          }}
        >
          <div className="flex items-start gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--theme-surface)',
                color: 'var(--theme-warning)',
              }}
            >
              <RefreshCw className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-extrabold leading-snug">
                Ôn nhanh chỗ bạn hay nhầm (2 phút)
              </h2>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {topMistakes.slice(0, 3).map((item) => (
                  <span
                    key={item.tag}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      color: 'var(--theme-ink)',
                    }}
                  >
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenMistakeReview}
            className="min-h-[48px] w-full rounded-xl border text-[15px] font-bold inline-flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98] cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-warning)',
              color: 'var(--theme-ink)',
            }}
          >
            <span>Ôn ngay</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Clean Month 1 / Month 2 Segmented Switch */}
      <section aria-label="Lộ trình 60 ngày" className="flex flex-col gap-3 pt-1">
        <div
          role="tablist"
          aria-label="Chọn tháng học"
          className="grid grid-cols-2 p-1 rounded-2xl border gap-1"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          {([1, 2] as const).map((month) => {
            const active = selectedMonth === month;
            return (
              <button
                key={month}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedMonth(month)}
                className="min-h-[46px] rounded-xl px-2 text-[14px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--theme-surface)',
                        color: 'var(--theme-accent)',
                        boxShadow: 'var(--theme-shadow-sm)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--theme-muted-ink)',
                      }
                }
              >
                {month === 1 ? 'Tháng 1 · 1–30' : 'Tháng 2 · 31–60'}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-1.5 px-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold leading-snug min-w-0" style={{ color: 'var(--theme-muted-ink)' }}>
              Chạm vào bất kỳ ngày nào để mở bài
            </span>
            {monthDays.length > 0 && monthCompletedCount === monthDays.length ? (
              <span
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--theme-success-soft)',
                  color: 'var(--theme-success)',
                }}
              >
                <Check className="w-3.5 h-3.5" strokeWidth={3} />
                <span>Xong trọn Tháng {selectedMonth}</span>
              </span>
            ) : (
              <span className="text-xs font-bold tabular-nums shrink-0" style={{ color: 'var(--theme-accent)' }}>
                Xong {monthCompletedCount}/{monthDays.length} ngày
              </span>
            )}
          </div>
          <div
            className="h-1 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
            role="progressbar"
            aria-valuenow={monthPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Tiến độ Tháng ${selectedMonth}`}
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${monthPercent}%`,
                backgroundColor:
                  monthDays.length > 0 && monthCompletedCount === monthDays.length
                    ? 'var(--theme-success)'
                    : 'var(--theme-accent)',
              }}
            />
          </div>
        </div>

        {/* Compact 1-Row Segmented Filter: Tất cả | Chưa học | Đã xong */}
        <div
          role="group"
          aria-label="Lọc danh sách bài học"
          className="grid grid-cols-3 p-1 rounded-2xl border gap-1"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'todo', label: 'Chưa học' },
              { id: 'done', label: 'Đã xong' },
            ] as const
          ).map((opt) => {
            const active = dayFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setDayFilter(opt.id)}
                className="min-h-[42px] rounded-xl px-2 text-[13px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--theme-surface)',
                        color: 'var(--theme-accent)',
                        boxShadow: 'var(--theme-shadow-sm)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--theme-muted-ink)',
                      }
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Tap-Friendly Day List grouped cleanly by Week */}
        {weekGroups.length === 0 && !showActiveMonthCapstone ? (
          <div
            className="rounded-2xl border p-5 text-center flex flex-col items-center gap-2.5"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              boxShadow: 'var(--theme-shadow-sm)',
            }}
          >
            <p className="text-[15px] font-extrabold leading-snug">
              {dayFilter === 'done'
                ? `Bạn chưa học xong bài nào ở Tháng ${selectedMonth}`
                : `Tuyệt vời! Bạn đã hoàn thành hết Tháng ${selectedMonth}!`}
            </p>
            <p className="text-[13.5px] leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
              {dayFilter === 'done'
                ? `Cứ mở Ngày ${selectedMonth === 1 ? 1 : 31} để bắt đầu — xong bài nào sẽ hiện ngay tại đây nhé!`
                : `Bạn có thể ôn lại các bài đã học hoặc chuyển sang Tháng ${selectedMonth === 1 ? 2 : 1}.`}
            </p>
            <button
              type="button"
              onClick={() => setDayFilter(dayFilter === 'done' ? 'all' : 'done')}
              className="min-h-[44px] px-4 rounded-xl border text-[13.5px] font-bold transition-transform active:scale-[0.98] cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                borderColor: 'var(--theme-accent)',
                color: 'var(--theme-accent)',
              }}
            >
              {dayFilter === 'done'
                ? `Xem tất cả bài Tháng ${selectedMonth}`
                : 'Xem lại các bài đã xong'}
            </button>
          </div>
        ) : (
        <div className="flex flex-col gap-4">
          {weekGroups.map(([weekNum, weekDays]) => {
            const weekSummary = weekSummaryMap.get(weekNum) ?? {
              done: weekDays.filter((d) => completedSet.has(d.day)).length,
              total: weekDays.length,
            };
            const weekDoneCount = weekSummary.done;
            const weekTotalCount = weekSummary.total;
            const weekAllDone = weekTotalCount > 0 && weekDoneCount === weekTotalCount;

            return (
              <div key={weekNum} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 px-1">
                  <h3
                    className="text-xs font-extrabold uppercase tracking-wide leading-snug min-w-0"
                    style={{ color: 'var(--theme-muted-ink)' }}
                  >
                    {WEEK_TITLES[weekNum] ?? `Tuần ${weekNum}`}
                  </h3>
                  <span
                    className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums whitespace-nowrap"
                    style={
                      weekAllDone
                        ? {
                            backgroundColor: 'var(--theme-success-soft)',
                            color: 'var(--theme-success)',
                          }
                        : {
                            backgroundColor: 'var(--theme-surface-subtle)',
                            color:
                              weekDoneCount > 0 ? 'var(--theme-ink)' : 'var(--theme-muted-ink)',
                          }
                    }
                  >
                    {weekAllDone && <Check className="w-3 h-3" strokeWidth={3} />}
                    <span>
                      {weekAllDone
                        ? `Đã xong ${weekDoneCount}/${weekTotalCount}`
                        : `${weekDoneCount}/${weekTotalCount} ngày`}
                    </span>
                  </span>
                </div>

              <div className="flex flex-col gap-2.5">
                {weekDays.map((d) => {
                  const done = completedSet.has(d.day);
                  const isCurrent = d.day === safeCurrentDay;
                  const bestScore = progress.dayBestScores[d.day];

                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => onOpenDay(d.day)}
                      className="min-h-[76px] w-full rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-transform active:scale-[0.985] cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: isCurrent
                          ? 'var(--theme-accent)'
                          : done
                            ? 'var(--theme-success)'
                            : 'var(--theme-border)',
                        borderWidth: isCurrent ? '2px' : '1px',
                        boxShadow: 'var(--theme-shadow-sm)',
                      }}
                    >
                      {/* Day number circle */}
                      <div
                        className="w-12 h-12 rounded-2xl flex flex-col items-center justify-center shrink-0"
                        style={{
                          backgroundColor: done
                            ? 'var(--theme-success-soft)'
                            : isCurrent
                              ? 'var(--theme-accent)'
                              : 'var(--theme-surface-subtle)',
                          color: done
                            ? 'var(--theme-success)'
                            : isCurrent
                              ? 'var(--theme-accent-ink)'
                              : 'var(--theme-ink)',
                        }}
                      >
                        {done ? (
                          <CheckCircle2 className="w-6 h-6" />
                        ) : (
                          <>
                            <span className="text-[10.5px] font-bold leading-none">
                              Ngày
                            </span>
                            <span className="text-[17px] font-extrabold leading-tight tabular-nums">
                              {d.day}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Title & Subline */}
                      <div className="flex-1 min-w-0">
                        <div className="text-[15px] font-bold leading-snug line-clamp-2">
                          {done && (
                            <span
                              className="text-xs font-extrabold tabular-nums mr-1"
                              style={{ color: 'var(--theme-success)' }}
                            >
                              Ngày {d.day} ·
                            </span>
                          )}
                          <span>{d.title}</span>
                        </div>

                        <div
                          className="text-[12.5px] font-medium mt-0.5 flex items-center gap-x-1.5 gap-y-0.5 flex-wrap"
                          style={{ color: 'var(--theme-muted-ink)' }}
                        >
                          <span>Lý thuyết &amp; Thực hành</span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">~{d.minutes} phút</span>
                          {done && typeof bestScore === 'number' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className="font-bold tabular-nums"
                                style={{ color: 'var(--theme-success)' }}
                              >
                                {bestScore}%
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Status indicator */}
                      <div className="shrink-0 flex items-center">
                        {done ? (
                          <span
                            className="px-2.5 py-1 rounded-full text-[11px] font-extrabold"
                            style={{
                              backgroundColor: 'var(--theme-success-soft)',
                              color: 'var(--theme-success)',
                            }}
                          >
                            Xong
                          </span>
                        ) : isCurrent ? (
                          <span
                            className="px-2.5 py-1 rounded-full text-[11px] font-extrabold"
                            style={{
                              backgroundColor: 'var(--theme-accent-soft)',
                              color: 'var(--theme-accent)',
                            }}
                          >
                            Hôm nay
                          </span>
                        ) : (
                          <ChevronRight
                            className="w-5 h-5"
                            style={{ color: 'var(--theme-muted-ink)' }}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
                {(() => {
                  const cp = checkpointByWeek.get(weekNum);
                  if (!cp || !onOpenCheckpoint) return null;
                  const cpDone = completedCheckpointSet.has(cp.day);
                  if (dayFilter === 'todo' && cpDone) return null;
                  if (dayFilter === 'done' && !cpDone) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => onOpenCheckpoint(cp.week)}
                      className="min-h-[64px] w-full rounded-2xl border-2 border-dashed p-3.5 text-left flex items-center gap-3 transition-transform active:scale-[0.985] cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: cpDone ? 'var(--theme-success)' : 'var(--theme-accent)',
                        boxShadow: 'var(--theme-shadow-sm)',
                      }}
                    >
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: cpDone
                            ? 'var(--theme-success-soft)'
                            : 'var(--theme-accent-soft)',
                          color: cpDone ? 'var(--theme-success)' : 'var(--theme-accent)',
                        }}
                      >
                        {cpDone ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Award className="w-5 h-5" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="text-[14.5px] font-extrabold leading-snug line-clamp-2">
                          Ôn chốt Tuần {cp.week} · 8 thẻ
                        </div>
                        <div
                          className="text-[12.5px] font-medium mt-0.5 line-clamp-1"
                          style={{ color: 'var(--theme-muted-ink)' }}
                        >
                          {cp.subtitle} · ~{cp.minutes} phút
                        </div>
                      </div>

                      <span
                        className="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 whitespace-nowrap"
                        style={{
                          backgroundColor: cpDone
                            ? 'var(--theme-success-soft)'
                            : 'var(--theme-accent-soft)',
                          color: cpDone ? 'var(--theme-success)' : 'var(--theme-accent)',
                        }}
                      >
                        {cpDone ? 'Đã chốt' : 'Ôn chốt'}
                      </span>
                    </button>
                  );
                })()}
              </div>
            </div>
            );
          })}

          {/* Grand Month-End Capstone Card (day 209 for Month 1, day 210 for Month 2) */}
          {showActiveMonthCapstone && activeMonthCapstone && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between gap-2 px-1">
                <h3
                  className="text-xs font-extrabold uppercase tracking-wide leading-snug"
                  style={{ color: 'var(--theme-accent)' }}
                >
                  Tổng kết Tháng {selectedMonth}
                </h3>
                <span
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold whitespace-nowrap"
                  style={
                    activeCapstoneDone
                      ? {
                          backgroundColor: 'var(--theme-success-soft)',
                          color: 'var(--theme-success)',
                        }
                      : {
                          backgroundColor: 'var(--theme-accent-soft)',
                          color: 'var(--theme-accent)',
                        }
                  }
                >
                  {activeCapstoneDone ? 'Đã tổng kết ✓' : 'Chặng cuối tháng'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (onOpenCapstone) {
                    onOpenCapstone(activeMonthCapstone.day);
                  } else if (onOpenCheckpoint) {
                    onOpenCheckpoint(activeMonthCapstone.week || (selectedMonth === 2 ? 10 : 9));
                  }
                }}
                className="min-h-[78px] w-full rounded-2xl border-2 p-4 text-left flex items-center gap-3.5 transition-transform active:scale-[0.985] cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: activeCapstoneDone ? 'var(--theme-success)' : 'var(--theme-accent)',
                  boxShadow: 'var(--theme-shadow-md)',
                }}
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: activeCapstoneDone
                      ? 'var(--theme-success-soft)'
                      : 'var(--theme-accent)',
                    color: activeCapstoneDone
                      ? 'var(--theme-success)'
                      : 'var(--theme-accent-ink)',
                  }}
                >
                  {activeCapstoneDone ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : (
                    <Award className="w-6 h-6" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-[15.5px] font-extrabold leading-snug line-clamp-2">
                    {activeMonthCapstone.title}
                  </div>
                  <div
                    className="text-[12.5px] font-medium mt-0.5 line-clamp-2"
                    style={{ color: 'var(--theme-muted-ink)' }}
                  >
                    {activeMonthCapstone.subtitle} · ~{activeMonthCapstone.minutes} phút
                  </div>
                </div>

                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 whitespace-nowrap"
                  style={{
                    backgroundColor: activeCapstoneDone
                      ? 'var(--theme-success-soft)'
                      : 'var(--theme-accent-soft)',
                    color: activeCapstoneDone ? 'var(--theme-success)' : 'var(--theme-accent)',
                  }}
                >
                  {activeCapstoneDone ? 'Đã tổng kết ✓' : 'Tổng kết'}
                </span>
              </button>
            </div>
          )}
        </div>
        )}
      </section>
    </div>
  );
};
