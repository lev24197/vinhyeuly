import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Headphones,
  HelpCircle,
  Keyboard,
  Layers,
  MessageSquare,
  Mic,
  PenTool,
  Shapes,
  Sparkles,
  Target,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  PLAN30_WEEKS,
  getActiveDayNumber,
  getDayCompletionInfo,
  getDayPlan,
  getOverallPlan30Stats,
  getWeekCompletionInfo,
  getWeekDays,
  getWeekMeta,
  type DayTask,
  type Plan30ProgressState,
  type RoadmapSkillTag,
} from '@mandarin-studio/shared/roadmap30';
import { soundManager } from '../../utils/sound';
import { DayVisualDiagram } from './DayVisualDiagram';

export interface AdaptiveBonusMission {
  title: string;
  reason: string;
  targetTab: string;
  targetItem?: string;
}

export interface ThirtyDayRoadmapProps {
  planState: Plan30ProgressState;
  adaptiveBonus?: AdaptiveBonusMission | null;
  onToggleTask: (day: number, taskId: string) => void;
  onMarkTheoryComplete: (day: number, completed?: boolean) => void;
  onSelectDay: (day: number) => void;
  onLaunchTask: (task: DayTask) => void;
  onLaunchAdaptive?: () => void;
  onSpeak?: (text: string, slow?: boolean) => void;
  onJumpToWriting?: (char: string) => void;
}

type LessonStep = 'theory' | 'practice';

function stripLeadingQuizPraise(text: string): string {
  return text
    .replace(
      /^(?:Hoàn toàn chính xác|Quá chính xác|Chính xác|Chuẩn xác(?:\s*100%)?|Chuẩn(?:\s*100%)?|Rất chuẩn|Quá chuẩn|Quá xuất sắc|Xuất sắc|Tuyệt vời|Hoàn hảo|Đúng rồi)[!.:,\s–-]+/i,
      ''
    )
    .trim();
}

const SKILL_TAG_META: Record<
  RoadmapSkillTag,
  { label: string; icon: React.ComponentType<{ className?: string; size?: number }> }
> = {
  Pinyin: { label: 'Pinyin', icon: Mic },
  'Thanh điệu %': { label: 'Thanh điệu %', icon: Mic },
  'Viết nét %': { label: 'Viết nét %', icon: PenTool },
  'Bộ thủ': { label: 'Bộ thủ', icon: Shapes },
  'Ngữ pháp': { label: 'Ngữ pháp', icon: BookOpen },
  'Luyện nghe': { label: 'Luyện nghe', icon: Headphones },
  'Gõ IME': { label: 'Gõ IME', icon: Keyboard },
  'Hội thoại': { label: 'Hội thoại', icon: MessageSquare },
  'Tài nguyên': { label: 'Tài nguyên', icon: Layers },
};

export const ThirtyDayRoadmap: React.FC<ThirtyDayRoadmapProps> = ({
  planState,
  adaptiveBonus = null,
  onToggleTask,
  onMarkTheoryComplete,
  onSelectDay,
  onLaunchTask,
  onLaunchAdaptive,
  onSpeak,
  onJumpToWriting,
}) => {
  const activeDayNumber = getActiveDayNumber(planState);
  const activeDayPlan = useMemo(() => getDayPlan(activeDayNumber), [activeDayNumber]);
  const [selectedWeek, setSelectedWeek] = useState<1 | 2 | 3 | 4>(activeDayPlan.week);
  const lessonCardRef = useRef<HTMLElement | null>(null);

  const activeDayCompletion = useMemo(
    () => getDayCompletionInfo(planState, activeDayNumber),
    [planState, activeDayNumber]
  );

  // Default to Step 1 (Lý thuyết) whenever the selected day's theory is not yet completed!
  const [step, setStep] = useState<LessonStep>(() =>
    activeDayCompletion.theoryDone ? 'practice' : 'theory'
  );
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    setSelectedWeek(activeDayPlan.week);
    setQuizAnswers({});
    setStep(activeDayCompletion.theoryDone ? 'practice' : 'theory');
    // Reset step only when switching days (not when ticking tasks on the same day)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDayNumber]);

  const overallStats = useMemo(() => getOverallPlan30Stats(planState), [planState]);
  const activeWeekMeta = useMemo(() => getWeekMeta(selectedWeek), [selectedWeek]);
  const activeWeekCompletion = useMemo(
    () => getWeekCompletionInfo(planState, selectedWeek),
    [planState, selectedWeek]
  );
  const weekDays = useMemo(() => getWeekDays(selectedWeek), [selectedWeek]);

  const completedTaskSet = useMemo(
    () => new Set(planState.completedTaskIds),
    [planState.completedTaskIds]
  );

  const firstUnfinishedTaskId = useMemo(() => {
    const found = activeDayPlan.tasks.find((t) => !completedTaskSet.has(t.id));
    return found?.id ?? null;
  }, [activeDayPlan.tasks, completedTaskSet]);

  const isMilestoneDay =
    activeDayPlan.day === 7 ||
    activeDayPlan.day === 14 ||
    activeDayPlan.day === 21 ||
    activeDayPlan.day === 30;

  const isGraduated = overallStats.completedDaysCount >= 30;

  const handleToggle = (day: number, taskId: string) => {
    const wasChecked = completedTaskSet.has(taskId);
    if (!wasChecked) {
      const plan = getDayPlan(day);
      const willCompleteDay = plan.tasks.every(
        (t) => t.id === taskId || completedTaskSet.has(t.id)
      );
      if (willCompleteDay) {
        soundManager.playSealStamp();
      } else {
        soundManager.playCorrect();
      }
    }
    onToggleTask(day, taskId);
  };

  const handlePickQuizOption = (itemId: string, optIdx: number, correctIdx: number) => {
    setQuizAnswers((prev) => ({ ...prev, [itemId]: optIdx }));
    if (optIdx === correctIdx) {
      soundManager.playCorrect();
    } else {
      soundManager.playWrong();
    }
  };

  const handleCompleteTheoryAndProceed = () => {
    if (!activeDayCompletion.theoryDone) {
      onMarkTheoryComplete(activeDayPlan.day, true);
    }
    soundManager.playCorrect();
    setStep('practice');
  };

  const correctQuizCount = activeDayPlan.theoryCheck.filter(
    (q) => quizAnswers[q.id] === q.correctIndex
  ).length;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      {/* Compact Atelier Progress Bar + 4-Week Calendar Strip */}
      <section
        aria-label="Tổng quan và lịch 30 ngày"
        className="studio-card rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="studio-seal flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-lg font-bold font-hanzi"
              aria-hidden="true"
            >
              {isGraduated ? '達' : '印'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1
                  className="text-lg sm:text-xl font-bold tracking-tight"
                  style={{ color: 'var(--theme-ink)' }}
                >
                  Lộ Trình 30 Ngày Từ Số 0 → HSK 1–2
                </h1>
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                  style={{
                    backgroundColor: 'var(--theme-accent-soft)',
                    color: 'var(--theme-accent)',
                  }}
                >
                  Ngày {activeDayNumber}/30
                </span>
              </div>
              <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--theme-muted-ink)' }}>
                Mỗi ngày học rõ <strong>Bước 1: Lý thuyết &amp; Hình minh họa</strong> trước →{' '}
                <strong>Bước 2: Thực hành kỹ năng</strong> ngay sau (không trùng thẻ từ vựng Anki).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 tabular-nums">
            <div className="text-right">
              <div className="text-[11px] font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
                Lý thuyết
              </div>
              <div className="text-sm sm:text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                {overallStats.completedTheoryDaysCount}/30
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
                Đóng triện
              </div>
              <div className="text-sm sm:text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                {overallStats.completedDaysCount}/30
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
                Tổng tiến độ
              </div>
              <div className="text-sm sm:text-base font-bold" style={{ color: 'var(--theme-accent)' }}>
                {overallStats.percent}%
              </div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div
          className="h-2 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
          role="progressbar"
          aria-valuenow={overallStats.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tiến độ hoàn thành lộ trình 30 ngày"
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.max(overallStats.percent > 0 ? 4 : 0, overallStats.percent)}%`,
              backgroundColor: isGraduated ? 'var(--theme-success)' : 'var(--theme-accent)',
            }}
          />
        </div>

        {/* 4-Week Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist" aria-label="4 tuần học">
          {PLAN30_WEEKS.map((wk) => {
            const info = getWeekCompletionInfo(planState, wk.week);
            const isSelected = selectedWeek === wk.week;
            return (
              <button
                key={wk.week}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedWeek(wk.week)}
                className="studio-press rounded-xl border px-3 py-2 text-left cursor-pointer"
                style={{
                  backgroundColor: isSelected
                    ? 'var(--theme-accent)'
                    : 'var(--theme-surface-subtle)',
                  borderColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                <div className="flex items-center justify-between gap-1 text-xs font-bold">
                  <span className="truncate">
                    Tuần {wk.week} (N{wk.dayStart}–{wk.dayEnd})
                  </span>
                  <span className="tabular-nums shrink-0 opacity-90">
                    {info.completedDays}/{info.totalDays}
                  </span>
                </div>
                <div
                  className="text-[11px] truncate mt-0.5"
                  style={{
                    color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
                    opacity: isSelected ? 0.9 : 1,
                  }}
                >
                  {wk.title}
                </div>
              </button>
            );
          })}
        </div>

        {/* Calm Atelier Week Milestone Ribbon when week is complete */}
        {activeWeekCompletion.isComplete && (
          <div
            className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--theme-success-soft)',
              borderColor: 'var(--theme-success)',
            }}
          >
            <div className="flex items-center gap-2">
              <Award size={16} style={{ color: 'var(--theme-success)' }} />
              <span className="text-xs font-bold" style={{ color: 'var(--theme-success)' }}>
                Hoàn thành Tuần {activeWeekMeta.week}: {activeWeekMeta.milestoneLabel}
              </span>
            </div>
            <svg viewBox="0 0 120 10" className="w-24 h-2.5" aria-hidden="true">
              <path
                d="M 4 6 Q 60 2 116 6"
                fill="none"
                stroke="var(--theme-success)"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="animate-brush-draw"
              />
            </svg>
          </div>
        )}

        {/* Clickable Day Strip for Selected Week */}
        <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-9 gap-1.5">
          {weekDays.map((d) => {
            const info = getDayCompletionInfo(planState, d.day);
            const isActive = d.day === activeDayPlan.day;
            return (
              <button
                key={d.day}
                type="button"
                onClick={() => onSelectDay(d.day)}
                aria-current={isActive ? 'step' : undefined}
                className="studio-press relative rounded-xl border p-2 text-left flex flex-col justify-between gap-1 cursor-pointer min-h-[64px]"
                style={{
                  backgroundColor: isActive
                    ? 'var(--theme-accent-soft)'
                    : 'var(--theme-surface-subtle)',
                  borderColor: isActive
                    ? 'var(--theme-accent)'
                    : info.isComplete
                      ? 'var(--theme-success)'
                      : 'var(--theme-border)',
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="tabular-nums text-xs font-bold"
                    style={{ color: isActive ? 'var(--theme-accent)' : 'var(--theme-ink)' }}
                  >
                    N{d.day}
                  </span>
                  {info.isComplete ? (
                    <span
                      className="studio-seal w-5 h-5 rounded text-[11px] font-hanzi font-bold flex items-center justify-center shrink-0"
                      title={`Đã hoàn thành Ngày ${d.day}`}
                      aria-label={`Đã đóng dấu Ngày ${d.day}`}
                    >
                      印
                    </span>
                  ) : info.theoryDone ? (
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--theme-success-soft)',
                        color: 'var(--theme-success)',
                      }}
                      title="Đã học xong Lý thuyết"
                      aria-label="Đã học Lý thuyết"
                    >
                      <Check size={10} />
                    </span>
                  ) : null}
                </div>
                <div
                  className="text-[11px] leading-tight line-clamp-2 font-medium"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  {d.title}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SELECTED DAY LESSON STUDIO HERO ("Hôm nay bạn sẽ học gì?") */}
      <section
        ref={lessonCardRef}
        aria-label={`Bài học Ngày ${activeDayPlan.day}`}
        className="studio-card rounded-2xl p-4 sm:p-6 space-y-5"
        style={{
          borderColor: activeDayCompletion.isComplete
            ? 'var(--theme-success)'
            : 'var(--theme-border-strong)',
        }}
      >
        {/* Top Day Header + Prev/Next */}
        <div
          className="flex flex-wrap items-start justify-between gap-3 border-b pb-4"
          style={{ borderColor: 'var(--theme-border)' }}
        >
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide tabular-nums"
                style={{
                  backgroundColor: isMilestoneDay
                    ? 'var(--theme-warning-soft)'
                    : 'var(--theme-accent-soft)',
                  color: isMilestoneDay ? 'var(--theme-warning)' : 'var(--theme-accent)',
                }}
              >
                {isMilestoneDay ? <Award size={12} /> : <CalendarDays size={12} />}
                {isMilestoneDay
                  ? `Cột mốc · Ngày ${activeDayPlan.day}/30`
                  : `Ngày ${activeDayPlan.day}/30 · Tuần ${activeDayPlan.week}`}
              </span>
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums"
                style={{ color: 'var(--theme-muted-ink)' }}
              >
                <Clock size={12} />~{activeDayPlan.estimatedMin} phút
              </span>
              {activeDayCompletion.theoryDone && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--theme-success-soft)',
                    color: 'var(--theme-success)',
                  }}
                >
                  <Check size={11} />
                  Đã hiểu Lý thuyết
                </span>
              )}
              <span
                className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
                style={{
                  backgroundColor: activeDayCompletion.isComplete
                    ? 'var(--theme-success-soft)'
                    : 'var(--theme-surface-subtle)',
                  color: activeDayCompletion.isComplete
                    ? 'var(--theme-success)'
                    : 'var(--theme-muted-ink)',
                }}
              >
                {activeDayCompletion.completedTasks}/{activeDayCompletion.totalTasks} bài thực hành
              </span>
            </div>

            <h2
              className="text-lg sm:text-xl font-bold leading-snug"
              style={{ color: 'var(--theme-ink)' }}
            >
              Ngày {activeDayPlan.day}: {activeDayPlan.title}
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
              {activeDayPlan.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeDayCompletion.isComplete && (
              <div
                className="studio-seal animate-seal-stamp flex h-11 w-11 items-center justify-center rounded-md text-xl font-bold font-hanzi"
                title={`Đã hoàn thành trọn vẹn Ngày ${activeDayPlan.day}`}
                aria-label={`Đã đóng triện hoàn thành Ngày ${activeDayPlan.day}`}
              >
                印
              </div>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSelectDay(Math.max(1, activeDayPlan.day - 1))}
                disabled={activeDayPlan.day <= 1}
                aria-label="Xem ngày trước"
                className="studio-press inline-flex h-10 w-10 items-center justify-center rounded-xl border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: 'var(--theme-border)',
                  color: 'var(--theme-ink)',
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => onSelectDay(Math.min(30, activeDayPlan.day + 1))}
                disabled={activeDayPlan.day >= 30}
                aria-label="Xem ngày tiếp theo"
                className="studio-press inline-flex h-10 w-10 items-center justify-center rounded-xl border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: 'var(--theme-border)',
                  color: 'var(--theme-ink)',
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Dedicated "Hôm nay bạn sẽ học & làm được gì?" Outcomes Box */}
        <div
          className="rounded-xl border p-3.5 sm:p-4 space-y-2"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--theme-accent)' }}>
              <GraduationCap size={15} />
              Hôm nay bạn sẽ học &amp; làm được gì?
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeDayPlan.focusPillars.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--theme-surface)',
                    color: 'var(--theme-muted-ink)',
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <ul className="space-y-1.5">
            {activeDayPlan.learningOutcomes.map((outcome, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed"
                style={{ color: 'var(--theme-ink)' }}
              >
                <CheckCircle2
                  size={15}
                  className="shrink-0 mt-0.5"
                  style={{ color: 'var(--theme-success)' }}
                />
                <span>{outcome}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 2-Step Guided Lesson Flow Switcher: Lý Thuyết Trước → Thực Hành Sau! */}
        <div
          className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl border"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
          role="tablist"
          aria-label="Hai bước học trong ngày"
        >
          <button
            type="button"
            role="tab"
            aria-selected={step === 'theory'}
            onClick={() => setStep('theory')}
            className="studio-press rounded-xl px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
            style={{
              backgroundColor: step === 'theory' ? 'var(--theme-accent)' : 'transparent',
              color: step === 'theory' ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
            }}
          >
            <BookOpen size={15} className="shrink-0" />
            <span className="sm:hidden">B1 · Lý thuyết</span>
            <span className="hidden sm:inline">Bước 1 · Lý Thuyết &amp; Hình Ảnh</span>
            {activeDayCompletion.theoryDone && (
              <Check size={14} className="shrink-0" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={step === 'practice'}
            onClick={() => setStep('practice')}
            className="studio-press rounded-xl px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
            style={{
              backgroundColor: step === 'practice' ? 'var(--theme-accent)' : 'transparent',
              color: step === 'practice' ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
            }}
          >
            <Target size={15} className="shrink-0" />
            <span className="sm:hidden tabular-nums">
              B2 · Thực hành ({activeDayCompletion.completedTasks}/{activeDayCompletion.totalTasks})
            </span>
            <span className="hidden sm:inline tabular-nums">
              Bước 2 · Thực Hành ({activeDayCompletion.completedTasks}/{activeDayCompletion.totalTasks})
            </span>
          </button>
        </div>

        {/* ==================== STEP 1: THEORY & VISUAL LESSON ==================== */}
        {step === 'theory' && (
          <div className="space-y-5 animate-pop-in">
            {activeDayPlan.theorySections.map((sec, sIdx) => (
              <article
                key={sec.id}
                className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                {/* Section Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="tabular-nums w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-ink)',
                      }}
                    >
                      {sIdx + 1}
                    </span>
                    <h3
                      className="text-sm sm:text-base font-bold leading-snug"
                      style={{ color: 'var(--theme-ink)' }}
                    >
                      {sec.title}
                    </h3>
                  </div>
                  {sec.badge && (
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--theme-accent-soft)',
                        color: 'var(--theme-accent)',
                      }}
                    >
                      {sec.badge}
                    </span>
                  )}
                </div>

                {/* Summary Explanation */}
                <p
                  className="text-xs sm:text-sm leading-relaxed"
                  style={{ color: 'var(--theme-ink)' }}
                >
                  {sec.summary}
                </p>

                {/* Bespoke Inline SVG Textbook Visual */}
                {sec.visualId && (
                  <DayVisualDiagram visualId={sec.visualId} caption={sec.visualCaption} />
                )}

                {/* Key Teaching Bullets */}
                {sec.bullets.length > 0 && (
                  <ul className="space-y-1.5 pl-1">
                    {sec.bullets.map((b, bIdx) => (
                      <li
                        key={bIdx}
                        className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed"
                        style={{ color: 'var(--theme-muted-ink)' }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0 mt-2"
                          style={{ backgroundColor: 'var(--theme-accent)' }}
                          aria-hidden="true"
                        />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Responsive Comparison Table */}
                {sec.table && (
                  <div
                    className="overflow-x-auto rounded-xl border"
                    style={{ borderColor: 'var(--theme-border)' }}
                  >
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr style={{ backgroundColor: 'var(--theme-surface-subtle)' }}>
                          {sec.table.headers.map((h, hIdx) => (
                            <th
                              key={hIdx}
                              className="px-3 py-2 font-bold border-b whitespace-nowrap"
                              style={{
                                borderColor: 'var(--theme-border)',
                                color: 'var(--theme-ink)',
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sec.table.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="border-b last:border-b-0"
                            style={{ borderColor: 'var(--theme-border)' }}
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-3 py-2 align-top ${cIdx === 0 ? 'font-semibold' : ''}`}
                                style={{
                                  color: cIdx === 0 ? 'var(--theme-ink)' : 'var(--theme-muted-ink)',
                                }}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Interactive Audio + Writing Examples */}
                {sec.examples && sec.examples.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--theme-muted-ink)' }}
                    >
                      Ví dụ mẫu kèm âm thanh &amp; tập viết nhanh
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {sec.examples.map((ex, eIdx) => {
                        const speakTarget = ex.speakText || ex.hanzi;
                        return (
                          <div
                            key={eIdx}
                            className="rounded-xl border p-3 flex items-start justify-between gap-2"
                            style={{
                              backgroundColor: 'var(--theme-surface-subtle)',
                              borderColor: 'var(--theme-border)',
                            }}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span
                                  className="font-hanzi text-lg font-bold leading-snug"
                                  style={{ color: 'var(--theme-ink)' }}
                                >
                                  {ex.hanzi}
                                </span>
                                <span
                                  className="text-xs sm:text-sm font-bold"
                                  style={{ color: 'var(--theme-accent)' }}
                                >
                                  {ex.pinyin}
                                </span>
                              </div>
                              <div
                                className="text-xs leading-snug"
                                style={{ color: 'var(--theme-muted-ink)' }}
                              >
                                {ex.gloss}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {onSpeak && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onSpeak(speakTarget, false)}
                                    className="studio-press min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                                    style={{
                                      backgroundColor: 'var(--theme-surface)',
                                      borderColor: 'var(--theme-border)',
                                      color: 'var(--theme-accent)',
                                    }}
                                    aria-label={`Nghe mẫu 1.0x: ${ex.hanzi}`}
                                    title="Nghe 1.0x"
                                  >
                                    <Volume2 size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onSpeak(speakTarget, true)}
                                    className="studio-press min-h-[36px] px-2 inline-flex items-center justify-center rounded-lg border text-[11px] font-bold tabular-nums cursor-pointer"
                                    style={{
                                      backgroundColor: 'var(--theme-surface)',
                                      borderColor: 'var(--theme-border)',
                                      color: 'var(--theme-muted-ink)',
                                    }}
                                    aria-label={`Nghe chậm 0.65x: ${ex.hanzi}`}
                                    title="Nghe chậm 0.65x"
                                  >
                                    0.65x
                                  </button>
                                </>
                              )}
                              {onJumpToWriting && ex.practiceChar && (
                                <button
                                  type="button"
                                  onClick={() => onJumpToWriting(ex.practiceChar!)}
                                  className="studio-press min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                                  style={{
                                    backgroundColor: 'var(--theme-surface)',
                                    borderColor: 'var(--theme-border)',
                                    color: 'var(--theme-ink)',
                                  }}
                                  aria-label={`Tập viết chữ ${ex.practiceChar}`}
                                  title={`Tập viết chữ ${ex.practiceChar}`}
                                >
                                  <PenTool size={14} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            ))}

            {/* Side-by-side Vietnamese Trap + Anki Pairing Callouts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div
                className="rounded-xl border p-3.5 space-y-1.5"
                style={{
                  backgroundColor: 'var(--theme-warning-soft)',
                  borderColor: 'var(--theme-warning)',
                }}
              >
                <div
                  className="text-xs font-bold flex items-center gap-1.5"
                  style={{ color: 'var(--theme-warning)' }}
                >
                  <AlertTriangle size={14} />
                  Bẫy người Việt cần tránh hôm nay
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
                  {activeDayPlan.tipForViet}
                </p>
              </div>

              <div
                className="rounded-xl border p-3.5 space-y-1.5"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border-strong)',
                }}
              >
                <div
                  className="text-xs font-bold flex items-center gap-1.5"
                  style={{ color: 'var(--theme-accent)' }}
                >
                  <Layers size={14} />
                  Gợi ý ghép Anki hôm nay
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
                  {activeDayPlan.ankiPairingNote}
                </p>
              </div>
            </div>

            {/* Interactive "Kiểm Tra Hiểu Lý Thuyết Nhanh" Mini-Check */}
            <div
              className="rounded-2xl border p-4 sm:p-5 space-y-4"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border-strong)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3
                    className="text-sm sm:text-base font-bold flex items-center gap-2"
                    style={{ color: 'var(--theme-ink)' }}
                  >
                    <HelpCircle size={16} style={{ color: 'var(--theme-accent)' }} />
                    Kiểm Tra Hiểu Lý Thuyết Nhanh ({activeDayPlan.theoryCheck.length} câu)
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                    Chạm đáp án đúng để chốt chắc kiến thức trước khi bấm sang Bước 2 Thực hành.
                  </p>
                </div>
                <span
                  className="tabular-nums text-xs font-bold px-2.5 py-1 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--theme-surface)',
                    borderColor: 'var(--theme-border)',
                    color:
                      correctQuizCount === activeDayPlan.theoryCheck.length
                        ? 'var(--theme-success)'
                        : 'var(--theme-ink)',
                  }}
                >
                  Đúng {correctQuizCount}/{activeDayPlan.theoryCheck.length}
                </span>
              </div>

              <div className="space-y-3">
                {activeDayPlan.theoryCheck.map((q, qIdx) => {
                  const picked = quizAnswers[q.id];
                  const answered = picked !== undefined;
                  const isCorrect = picked === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border p-3.5 space-y-2.5"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        borderColor: answered
                          ? isCorrect
                            ? 'var(--theme-success)'
                            : 'var(--theme-danger)'
                          : 'var(--theme-border)',
                      }}
                    >
                      <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--theme-ink)' }}>
                        Câu {qIdx + 1}: {q.question}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => {
                          const isPicked = picked === optIdx;
                          const isRight = optIdx === q.correctIndex;
                          let bg = 'var(--theme-surface-subtle)';
                          let border = 'var(--theme-border)';
                          if (answered) {
                            if (isRight) {
                              bg = 'var(--theme-success-soft)';
                              border = 'var(--theme-success)';
                            } else if (isPicked) {
                              bg = 'var(--theme-danger-soft)';
                              border = 'var(--theme-danger)';
                            }
                          }
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() => handlePickQuizOption(q.id, optIdx, q.correctIndex)}
                              className="studio-press rounded-xl border px-3 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer"
                              style={{
                                backgroundColor: bg,
                                borderColor: border,
                                color: 'var(--theme-ink)',
                              }}
                            >
                              <span>{opt}</span>
                              {answered && isRight && (
                                <CheckCircle2 size={15} className="shrink-0" style={{ color: 'var(--theme-success)' }} />
                              )}
                              {answered && isPicked && !isRight && (
                                <XCircle size={15} className="shrink-0" style={{ color: 'var(--theme-danger)' }} />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {answered && (
                        <div
                          className="rounded-lg px-3 py-2 text-xs leading-relaxed border"
                          style={{
                            backgroundColor: isCorrect
                              ? 'var(--theme-success-soft)'
                              : 'var(--theme-warning-soft)',
                            borderColor: isCorrect ? 'var(--theme-success)' : 'var(--theme-warning)',
                            color: 'var(--theme-ink)',
                          }}
                        >
                          <strong>{isCorrect ? 'Chính xác! ' : 'Chưa đúng — ghi nhớ: '}</strong>
                          {stripLeadingQuizPraise(q.explanation)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Primary CTA: Mark Theory Complete -> Transition to Step 2 Practice */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                  {activeDayCompletion.theoryDone
                    ? `Bạn đã đánh dấu nắm vững Lý thuyết Ngày ${activeDayPlan.day}.`
                    : 'Đọc xong các khung kiến thức ở trên? Chuyển sang áp dụng ngay!'}
                </span>
                <button
                  type="button"
                  onClick={handleCompleteTheoryAndProceed}
                  className="studio-press inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                >
                  <span>Đã nắm vững Lý thuyết → Sang Bước 2: Thực hành</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== STEP 2: HANDS-ON PRACTICE ==================== */}
        {step === 'practice' && (
          <div className="space-y-4 animate-pop-in">
            {/* Gentle non-blocking reminder if theory wasn't viewed yet */}
            {!activeDayCompletion.theoryDone && (
              <div
                className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--theme-warning-soft)',
                  borderColor: 'var(--theme-warning)',
                }}
              >
                <span className="text-xs font-medium" style={{ color: 'var(--theme-ink)' }}>
                  Bạn chưa đánh dấu xong phần <strong>Lý thuyết Ngày {activeDayPlan.day}</strong> — nên xem nhanh Bước 1 trước khi thực hành để hiểu gốc vấn đề nhé!
                </span>
                <button
                  type="button"
                  onClick={() => setStep('theory')}
                  className="studio-press px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-surface)',
                    borderColor: 'var(--theme-warning)',
                    color: 'var(--theme-warning)',
                  }}
                >
                  Xem lại Lý thuyết
                </button>
              </div>
            )}

            {/* Practice Bridge Intro */}
            <div
              className="rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            >
              <strong style={{ color: 'var(--theme-accent)' }}>Hướng dẫn thực hành: </strong>
              {activeDayPlan.practiceIntro}
            </div>

            {/* 3–4 Hands-on Practice Tasks with Pass Criteria */}
            <div className="space-y-2.5">
              {activeDayPlan.tasks.map((task) => {
                const done = completedTaskSet.has(task.id);
                const isNextRecommended = !done && task.id === firstUnfinishedTaskId;
                const tagMeta = SKILL_TAG_META[task.skillTag] ?? {
                  label: task.skillTag,
                  icon: Target,
                };
                const TagIcon = tagMeta.icon;

                return (
                  <div
                    key={task.id}
                    className="rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{
                      backgroundColor: done
                        ? 'var(--theme-success-soft)'
                        : 'var(--theme-surface-subtle)',
                      borderColor: done
                        ? 'var(--theme-success)'
                        : isNextRecommended
                          ? 'var(--theme-accent)'
                          : 'var(--theme-border)',
                    }}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={done}
                        aria-label={`Đánh dấu hoàn thành: ${task.title}`}
                        onClick={() => handleToggle(activeDayPlan.day, task.id)}
                        className="studio-press mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 cursor-pointer"
                        style={{
                          backgroundColor: done ? 'var(--theme-success)' : 'var(--theme-surface)',
                          borderColor: done ? 'var(--theme-success)' : 'var(--theme-border-strong)',
                          color: 'var(--theme-surface)',
                        }}
                      >
                        {done && <Check size={14} strokeWidth={3} />}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: 'var(--theme-surface)',
                              color: 'var(--theme-accent)',
                            }}
                          >
                            <TagIcon size={11} />
                            {tagMeta.label}
                          </span>
                          <span
                            className="tabular-nums text-[11px] font-semibold"
                            style={{ color: 'var(--theme-muted-ink)' }}
                          >
                            ~{task.durationMin} phút
                          </span>
                          <span
                            className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: 'var(--theme-surface)',
                              color: 'var(--theme-success)',
                            }}
                          >
                            Mục tiêu đạt: {task.passCriteria}
                          </span>
                        </div>

                        <div
                          className={`text-sm font-bold leading-snug ${done ? 'line-through opacity-75' : ''}`}
                          style={{ color: 'var(--theme-ink)' }}
                        >
                          {task.title}
                        </div>
                        <p
                          className="text-xs leading-relaxed"
                          style={{ color: 'var(--theme-muted-ink)' }}
                        >
                          {task.detail}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLaunchTask(task)}
                      className="studio-press inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer border"
                      style={
                        isNextRecommended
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
                      <span>{done ? 'Luyện lại' : 'Bắt đầu thực hành'}</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Optional Adaptive Bonus Mission from Analytics */}
            {adaptiveBonus && (
              <div
                className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  borderColor: 'var(--theme-accent)',
                }}
              >
                <div className="space-y-1 min-w-0">
                  <div
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--theme-accent)' }}
                  >
                    <Sparkles size={13} />
                    Nhiệm vụ bù điểm yếu cá nhân hóa (từ Phân Tích)
                  </div>
                  <div className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                    {adaptiveBonus.title}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                    {adaptiveBonus.reason}
                  </p>
                </div>
                {onLaunchAdaptive && (
                  <button
                    type="button"
                    onClick={onLaunchAdaptive}
                    className="studio-press inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-ink)',
                    }}
                  >
                    <span>Luyện bù ngay</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            )}

            {/* Day Complete Carved Cinnabar Celebration Footer */}
            {activeDayCompletion.isComplete && (
              <div
                className="rounded-2xl border-2 p-4 flex flex-wrap items-center justify-between gap-3 animate-pop-in"
                style={{
                  backgroundColor: 'var(--theme-success-soft)',
                  borderColor: 'var(--theme-success)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="studio-seal animate-seal-stamp w-11 h-11 rounded-lg flex items-center justify-center font-hanzi text-xl font-bold shrink-0"
                    aria-hidden="true"
                  >
                    印
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                      Xuất sắc! Bạn đã đóng triện hoàn thành Ngày {activeDayPlan.day}/30!
                    </div>
                    <div className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                      {activeDayPlan.day < 30
                        ? `Sẵn sàng mở khóa Lý thuyết & Thực hành của Ngày ${activeDayPlan.day + 1}?`
                        : 'Chúc mừng bạn đã hoàn thành trọn vẹn 30 Ngày 0 → HSK 1–2!'}
                    </div>
                  </div>
                </div>

                {activeDayPlan.day < 30 && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDay(activeDayPlan.day + 1);
                      lessonCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="studio-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-ink)',
                    }}
                  >
                    <span>Chuyển sang Ngày {activeDayPlan.day + 1}</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
