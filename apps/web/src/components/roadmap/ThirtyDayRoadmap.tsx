import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Headphones,
  Keyboard,
  Layers,
  MessageSquare,
  Mic,
  PenTool,
  Shapes,
  Sparkles,
  Target,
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
  onSelectDay: (day: number) => void;
  onLaunchTask: (task: DayTask) => void;
  onLaunchAdaptive?: () => void;
}

const SKILL_TAG_META: Record<
  RoadmapSkillTag,
  { label: string; icon: React.ComponentType<{ className?: string; size?: number }> }
> = {
  pinyin: { label: 'Pinyin', icon: Mic },
  tones: { label: 'Thanh điệu %', icon: Mic },
  writing: { label: 'Viết nét %', icon: PenTool },
  radicals: { label: 'Bộ thủ', icon: Shapes },
  grammar: { label: 'Ngữ pháp', icon: BookOpen },
  listening: { label: 'Tai nghe', icon: Headphones },
  typing: { label: 'Gõ IME', icon: Keyboard },
  dialogue: { label: 'Hội thoại', icon: MessageSquare },
  resources: { label: 'Tài nguyên', icon: Layers },
};

export const ThirtyDayRoadmap: React.FC<ThirtyDayRoadmapProps> = ({
  planState,
  adaptiveBonus = null,
  onToggleTask,
  onSelectDay,
  onLaunchTask,
  onLaunchAdaptive,
}) => {
  const activeDayNumber = getActiveDayNumber(planState);
  const activeDayPlan = useMemo(() => getDayPlan(activeDayNumber), [activeDayNumber]);
  const [selectedWeek, setSelectedWeek] = useState<1 | 2 | 3 | 4>(activeDayPlan.week);

  useEffect(() => {
    setSelectedWeek(activeDayPlan.week);
  }, [activeDayPlan.week]);

  const overallStats = useMemo(() => getOverallPlan30Stats(planState), [planState]);
  const activeDayCompletion = useMemo(
    () => getDayCompletionInfo(planState, activeDayNumber),
    [planState, activeDayNumber]
  );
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

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      {/* Compact Atelier Progress Bar Strip */}
      <section
        aria-label="Tổng quan tiến độ 30 ngày"
        className="studio-card rounded-2xl p-4 sm:p-5"
        style={{ boxShadow: 'var(--theme-shadow-sm)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="studio-seal flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-lg font-bold font-hanzi"
              style={{
                backgroundColor: 'var(--theme-seal-bg)',
                color: 'var(--theme-seal-ink)',
              }}
              aria-hidden="true"
            >
              {overallStats.isGraduated ? '達' : '印'}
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
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--theme-accent-soft)',
                    color: 'var(--theme-accent)',
                  }}
                >
                  Ngày {activeDayNumber}/30
                </span>
              </div>
              <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--theme-muted-ink)' }}>
                100% nhiệm vụ kỹ năng chủ động (không thẻ từ vựng) — thiết kế ghép cặp mượt với Anki hằng ngày.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 tabular-nums">
            <div className="text-right">
              <div className="text-[11px] font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
                Đã đóng triện
              </div>
              <div className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                {overallStats.completedDaysCount}/30 ngày
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
                Tổng hoàn thành
              </div>
              <div className="text-base font-bold" style={{ color: 'var(--theme-accent)' }}>
                {overallStats.overallPercent}%
              </div>
            </div>
          </div>
        </div>

        {/* Clean Progress Track */}
        <div className="mt-3.5">
          <div
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
            role="progressbar"
            aria-valuenow={overallStats.overallPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Tiến độ hoàn thành lộ trình 30 ngày"
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${overallStats.overallPercent}%`,
                backgroundColor: overallStats.isGraduated
                  ? 'var(--theme-success)'
                  : 'var(--theme-accent)',
              }}
            />
          </div>
          <div
            className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums"
            style={{ color: 'var(--theme-muted-ink)' }}
          >
            <span>
              {overallStats.completedTasksCount}/{overallStats.totalTasksCount} nhiệm vụ thực hành đã hoàn thành
            </span>
            <span>{overallStats.completedWeeks.length}/4 chặng tuần đạt mốc</span>
          </div>
        </div>
      </section>

      {/* FIRST-READ OBJECT: Today's Day X / 30 Action Card */}
      <section
        aria-label={`Nhiệm vụ Ngày ${activeDayPlan.day}`}
        className="studio-card rounded-2xl p-4 sm:p-6"
        style={{
          borderColor: activeDayCompletion.isComplete
            ? 'var(--theme-success)'
            : 'var(--theme-border-strong)',
          boxShadow: 'var(--theme-shadow-sm)',
        }}
      >
        {/* Top Eyebrow + Day Stepper */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--theme-border)' }}>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide tabular-nums"
                style={{
                  backgroundColor: activeDayPlan.isMilestone
                    ? 'var(--theme-warning-soft)'
                    : 'var(--theme-accent-soft)',
                  color: activeDayPlan.isMilestone
                    ? 'var(--theme-warning)'
                    : 'var(--theme-accent)',
                }}
              >
                {activeDayPlan.isMilestone ? <Award size={12} /> : <CalendarDays size={12} />}
                {activeDayPlan.isMilestone
                  ? `Cột mốc · Ngày ${activeDayPlan.day}/30`
                  : `Ngày ${activeDayPlan.day}/30 · Tuần ${activeDayPlan.week}`}
              </span>
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums"
                style={{ color: 'var(--theme-muted-ink)' }}
              >
                <Clock size={12} />~{activeDayPlan.estimatedMin} phút
              </span>
              <span
                className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: activeDayCompletion.isComplete
                    ? 'var(--theme-success-soft)'
                    : 'var(--theme-surface-subtle)',
                  color: activeDayCompletion.isComplete
                    ? 'var(--theme-success)'
                    : 'var(--theme-muted-ink)',
                }}
              >
                {activeDayCompletion.completedCount}/{activeDayCompletion.totalCount} xong
              </span>
            </div>

            <h2
              className="text-base sm:text-lg font-bold leading-snug"
              style={{ color: 'var(--theme-ink)' }}
            >
              {activeDayPlan.title}
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
              {activeDayPlan.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeDayCompletion.isComplete && (
              <div
                className="studio-seal flex h-11 w-11 items-center justify-center rounded-md text-xl font-bold font-hanzi"
                style={{
                  backgroundColor: 'var(--theme-seal-bg)',
                  color: 'var(--theme-seal-ink)',
                  animation: 'sealStamp 280ms cubic-bezier(0.2, 0.9, 0.3, 1.1) both',
                }}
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
                className="studio-press inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
                className="studio-press inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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

        {/* Daily Active-Skill Tasks List */}
        <div className="mt-4 space-y-2.5">
          {activeDayPlan.tasks.map((task, idx) => {
            const isDone = completedTaskSet.has(task.id);
            const isPrimaryNext = !isDone && task.id === firstUnfinishedTaskId;
            const skillInfo = SKILL_TAG_META[task.skillTag];
            const SkillIcon = skillInfo.icon;

            return (
              <div
                key={task.id}
                className="flex flex-col gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between"
                style={{
                  backgroundColor: isDone
                    ? 'var(--theme-success-soft)'
                    : isPrimaryNext
                      ? 'var(--theme-surface-subtle)'
                      : 'var(--theme-surface)',
                  borderColor: isDone
                    ? 'var(--theme-success)'
                    : isPrimaryNext
                      ? 'var(--theme-border-strong)'
                      : 'var(--theme-border)',
                }}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isDone}
                    aria-label={`${isDone ? 'Bỏ đánh dấu' : 'Đánh dấu hoàn thành'} nhiệm vụ ${idx + 1}: ${task.title}`}
                    onClick={() => handleToggle(activeDayPlan.day, task.id)}
                    className="studio-press mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isDone ? 'var(--theme-success)' : 'var(--theme-surface)',
                      borderColor: isDone ? 'var(--theme-success)' : 'var(--theme-border-strong)',
                      color: isDone ? 'var(--theme-accent-ink)' : 'transparent',
                    }}
                  >
                    <Check size={18} strokeWidth={2.75} />
                  </button>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--theme-surface)',
                          color: 'var(--theme-muted-ink)',
                          border: '1px solid var(--theme-border)',
                        }}
                      >
                        <SkillIcon size={11} />
                        {skillInfo.label}
                      </span>
                      <span
                        className="text-[11px] font-medium tabular-nums"
                        style={{ color: 'var(--theme-muted-ink)' }}
                      >
                        {task.durationMin} phút
                      </span>
                      {task.targetChar && (
                        <span
                          className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold font-hanzi"
                          style={{
                            backgroundColor: 'var(--theme-accent-soft)',
                            color: 'var(--theme-accent)',
                          }}
                        >
                          Chữ mẫu: {task.targetChar}
                        </span>
                      )}
                      {task.targetLessonId && (
                        <span
                          className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tabular-nums"
                          style={{
                            backgroundColor: 'var(--theme-accent-soft)',
                            color: 'var(--theme-accent)',
                          }}
                        >
                          Bài {task.targetLessonId.toUpperCase()}
                        </span>
                      )}
                    </div>

                    <h3
                      className={`text-sm font-semibold leading-snug ${isDone ? 'line-through opacity-80' : ''}`}
                      style={{ color: 'var(--theme-ink)' }}
                    >
                      {idx + 1}. {task.title}
                    </h3>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--theme-muted-ink)' }}
                    >
                      {task.detail}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end sm:shrink-0 pl-14 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => onLaunchTask(task)}
                    className="studio-press inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                    style={
                      isPrimaryNext
                        ? {
                            backgroundColor: 'var(--theme-accent)',
                            color: 'var(--theme-accent-ink)',
                          }
                        : {
                            backgroundColor: 'var(--theme-surface)',
                            color: 'var(--theme-ink)',
                            border: '1px solid var(--theme-border-strong)',
                          }
                    }
                  >
                    {isDone ? 'Luyện lại' : 'Bắt đầu'}
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Optional Adaptive Bonus Mission from Analytics Engine */}
        {adaptiveBonus && (
          <div
            className="mt-4 flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
            style={{
              backgroundColor: 'var(--theme-accent-soft)',
              borderColor: 'var(--theme-accent)',
            }}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
              >
                <Sparkles size={15} />
              </div>
              <div className="min-w-0">
                <div
                  className="text-[11px] font-semibold uppercase tracking-wide"
                  style={{ color: 'var(--theme-accent)' }}
                >
                  Nhiệm vụ tăng cường từ Phân Tích Điểm Yếu
                </div>
                <div className="text-sm font-semibold" style={{ color: 'var(--theme-ink)' }}>
                  {adaptiveBonus.title}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                  {adaptiveBonus.reason}
                </p>
              </div>
            </div>

            {onLaunchAdaptive && (
              <button
                type="button"
                onClick={onLaunchAdaptive}
                className="studio-press inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
              >
                <Target size={14} />
                Vá điểm yếu ngay
              </button>
            )}
          </div>
        )}

        {/* Vietnamese Trap Tip + Anki Pairing Note */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--theme-warning-soft)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <div
              className="flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--theme-warning)' }}
            >
              <AlertTriangle size={14} />
              Bẫy người Việt cần tránh hôm nay
            </div>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
              {activeDayPlan.tipForViet}
            </p>
          </div>

          <div
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <div
              className="flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--theme-accent)' }}
            >
              <Layers size={14} />
              Gợi ý phối hợp với Anki
            </div>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
              {activeDayPlan.ankiPairingNote}
            </p>
          </div>
        </div>

        {/* Next Day CTA when Today is Complete */}
        {activeDayCompletion.isComplete && activeDayPlan.day < 30 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5" style={{ backgroundColor: 'var(--theme-surface-subtle)', borderColor: 'var(--theme-success)' }}>
            <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--theme-success)' }}>
              Xuất sắc! Bạn đã đóng triện hoàn thành Ngày {activeDayPlan.day}.
            </div>
            <button
              type="button"
              onClick={() => onSelectDay(activeDayPlan.day + 1)}
              className="studio-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
            >
              Chuyển sang Ngày {activeDayPlan.day + 1}
              <ArrowRight size={14} />
            </button>
          </div>
        )}
      </section>

      {/* Calm Atelier Week Milestone Ribbon (when Selected Week is 100% Completed) */}
      {activeWeekCompletion.isComplete && (
        <section
          aria-label={`Chúc mừng hoàn thành Tuần ${selectedWeek}`}
          className="studio-card rounded-2xl p-4 sm:p-5"
          style={{
            borderColor: 'var(--theme-seal-bg)',
            boxShadow: 'var(--theme-shadow-sm)',
          }}
        >
          <div className="flex flex-wrap items-center gap-4">
            <div
              className="studio-seal flex h-12 w-12 shrink-0 items-center justify-center rounded-md text-2xl font-bold font-hanzi"
              style={{
                backgroundColor: 'var(--theme-seal-bg)',
                color: 'var(--theme-seal-ink)',
                animation: 'sealStamp 280ms cubic-bezier(0.2, 0.9, 0.3, 1.1) both',
              }}
              aria-hidden="true"
            >
              {activeWeekMeta.sealChar}
            </div>
            <div className="min-w-0 flex-1">
              <div
                className="text-xs font-semibold uppercase tracking-wide"
                style={{ color: 'var(--theme-accent)' }}
              >
                {activeWeekMeta.milestoneBadge}
              </div>
              <p className="mt-1 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
                {activeWeekMeta.summaryVi}
              </p>
              {/* Pure-SVG Calligraphy Brushstroke Underline (zero chaotic confetti!) */}
              <svg
                viewBox="0 0 260 12"
                className="mt-2 h-3 w-full max-w-[260px]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M 4 7 Q 72 2, 148 6 T 256 5"
                  stroke="var(--theme-seal-bg)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeDasharray="260"
                  style={{
                    animation: 'brushDraw 420ms ease-out both',
                  }}
                />
              </svg>
            </div>
          </div>
        </section>
      )}

      {/* 4-Week Tabs + Interactive 30-Day Calendar Grid */}
      <section
        aria-label="Lịch trình 4 tuần — 30 ngày"
        className="studio-card rounded-2xl p-4 sm:p-5"
        style={{ boxShadow: 'var(--theme-shadow-sm)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
            Bản Đồ 4 Tuần · 30 Ngày
          </h2>
          <span className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
            Bấm vào bất kỳ ngày nào để xem hoặc ôn lại nhiệm vụ
          </span>
        </div>

        {/* 4 Week Tabs */}
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4" role="tablist" aria-label="Chọn tuần học">
          {PLAN30_WEEKS.map((wk) => {
            const wkInfo = getWeekCompletionInfo(planState, wk.week);
            const isSelected = selectedWeek === wk.week;
            return (
              <button
                key={wk.week}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedWeek(wk.week)}
                className="studio-press flex flex-col items-start rounded-xl border p-3 text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                  borderColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <span className="text-xs font-bold tabular-nums">
                    Tuần {wk.week} (N{wk.dayRange[0]}–{wk.dayRange[1]})
                  </span>
                  <span
                    className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
                    style={
                      isSelected
                        ? {
                            backgroundColor: 'var(--theme-surface)',
                            color: 'var(--theme-ink)',
                          }
                        : {
                            backgroundColor: wkInfo.isComplete
                              ? 'var(--theme-success-soft)'
                              : 'var(--theme-surface)',
                            color: wkInfo.isComplete
                              ? 'var(--theme-success)'
                              : 'var(--theme-muted-ink)',
                          }
                    }
                  >
                    {wkInfo.completedDaysCount}/{wkInfo.totalDaysCount}
                  </span>
                </div>
                <div
                  className="mt-1 line-clamp-1 text-[11px] font-medium"
                  style={{
                    color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
                  }}
                >
                  {wk.shortTitle}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Week Description */}
        <div
          className="mt-3 rounded-xl px-3.5 py-2.5 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            color: 'var(--theme-muted-ink)',
          }}
        >
          <span className="font-semibold" style={{ color: 'var(--theme-ink)' }}>
            {activeWeekMeta.title}:{' '}
          </span>
          {activeWeekMeta.subtitle}
        </div>

        {/* Interactive Day Tiles Grid */}
        <div
          className={`mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 ${
            weekDays.length === 9 ? 'lg:grid-cols-5' : 'lg:grid-cols-7'
          }`}
        >
          {weekDays.map((dayPlan) => {
            const info = getDayCompletionInfo(planState, dayPlan.day);
            const isSelected = dayPlan.day === activeDayNumber;

            return (
              <button
                key={dayPlan.day}
                type="button"
                onClick={() => onSelectDay(dayPlan.day)}
                aria-current={isSelected ? 'step' : undefined}
                className="studio-press relative flex min-h-[106px] flex-col justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor: isSelected
                    ? 'var(--theme-accent-soft)'
                    : info.isComplete
                      ? 'var(--theme-surface)'
                      : 'var(--theme-surface)',
                  borderColor: isSelected
                    ? 'var(--theme-accent)'
                    : info.isComplete
                      ? 'var(--theme-success)'
                      : 'var(--theme-border)',
                  borderWidth: isSelected ? '2px' : '1px',
                }}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex flex-col">
                    <span
                      className="text-xs font-bold tabular-nums"
                      style={{
                        color: isSelected ? 'var(--theme-accent)' : 'var(--theme-ink)',
                      }}
                    >
                      Ngày {dayPlan.day}
                    </span>
                    {dayPlan.isMilestone && (
                      <span
                        className="mt-0.5 text-[11px] font-semibold"
                        style={{ color: 'var(--theme-warning)' }}
                      >
                        Tổng kết
                      </span>
                    )}
                  </div>

                  {info.isComplete ? (
                    <span
                      className="studio-seal flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-bold font-hanzi"
                      style={{
                        backgroundColor: 'var(--theme-seal-bg)',
                        color: 'var(--theme-seal-ink)',
                      }}
                      title={`Hoàn thành Ngày ${dayPlan.day}`}
                      aria-label="Đã đóng triện hoàn thành"
                    >
                      印
                    </span>
                  ) : (
                    <span
                      className="text-[11px] font-semibold tabular-nums"
                      style={{ color: 'var(--theme-muted-ink)' }}
                    >
                      {info.completedCount}/{info.totalCount}
                    </span>
                  )}
                </div>

                <p
                  className="mt-2 line-clamp-2 text-[11px] leading-snug font-medium"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  {dayPlan.title}
                </p>

                <div
                  className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${info.percent}%`,
                      backgroundColor: info.isComplete
                        ? 'var(--theme-success)'
                        : 'var(--theme-accent)',
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
