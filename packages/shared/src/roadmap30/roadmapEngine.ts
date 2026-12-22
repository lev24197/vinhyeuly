import { PLAN30_DAYS, PLAN30_WEEKS, getDayPlan, getWeekDays } from './plan30Data.js';
import type {
  DayCompletionInfo,
  OverallPlan30Stats,
  Plan30ProgressState,
  WeekCompletionInfo,
} from './types.js';

const ALL_VALID_TASK_IDS = new Set<string>(
  PLAN30_DAYS.flatMap((d) => d.tasks.map((t) => t.id))
);

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function clampDay(day: number): number {
  if (!Number.isFinite(day)) return 1;
  return Math.max(1, Math.min(30, Math.round(day)));
}

function recomputeCompletedDays(completedTaskIds: readonly string[]): number[] {
  const doneSet = new Set(completedTaskIds);
  const days: number[] = [];
  for (const dayPlan of PLAN30_DAYS) {
    if (dayPlan.tasks.length > 0 && dayPlan.tasks.every((t) => doneSet.has(t.id))) {
      days.push(dayPlan.day);
    }
  }
  return days;
}

export function createEmptyPlan30State(startedAt?: string): Plan30ProgressState {
  return {
    startedAt: startedAt && startedAt.trim().length > 0 ? startedAt.trim() : getTodayDateString(),
    currentDay: 1,
    completedTaskIds: [],
    completedDays: [],
  };
}

export function normalizePlan30State(raw: unknown): Plan30ProgressState {
  const base = createEmptyPlan30State();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<Plan30ProgressState>;

  const startedAt =
    typeof obj.startedAt === 'string' && obj.startedAt.trim().length > 0
      ? obj.startedAt.trim()
      : base.startedAt;

  const taskSet = new Set<string>();
  if (Array.isArray(obj.completedTaskIds)) {
    for (const id of obj.completedTaskIds) {
      if (typeof id === 'string' && ALL_VALID_TASK_IDS.has(id)) {
        taskSet.add(id);
      }
    }
  }

  const completedTaskIds = Array.from(taskSet);
  const computedDays = recomputeCompletedDays(completedTaskIds);

  // Also preserve explicitly marked completedDays if valid (in case synced from older snapshot)
  const daySet = new Set<number>(computedDays);
  if (Array.isArray(obj.completedDays)) {
    for (const d of obj.completedDays) {
      if (typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 30) {
        daySet.add(d);
      }
    }
  }
  const completedDays = Array.from(daySet).sort((a, b) => a - b);

  const currentDay =
    typeof obj.currentDay === 'number' && Number.isFinite(obj.currentDay)
      ? clampDay(obj.currentDay)
      : getFirstIncompleteDay(completedDays);

  return {
    startedAt,
    currentDay,
    completedTaskIds,
    completedDays,
  };
}

function getFirstIncompleteDay(completedDays: readonly number[]): number {
  const doneSet = new Set(completedDays);
  for (let day = 1; day <= 30; day++) {
    if (!doneSet.has(day)) return day;
  }
  return 30;
}

export function getActiveDayNumber(state: Plan30ProgressState): number {
  if (
    typeof state.currentDay === 'number' &&
    Number.isInteger(state.currentDay) &&
    state.currentDay >= 1 &&
    state.currentDay <= 30
  ) {
    return state.currentDay;
  }
  return getFirstIncompleteDay(state.completedDays);
}

export function selectPlan30Day(
  state: Plan30ProgressState,
  day: number
): Plan30ProgressState {
  const safe = normalizePlan30State(state);
  const nextDay = clampDay(day);
  if (safe.currentDay === nextDay) return safe;
  return {
    ...safe,
    currentDay: nextDay,
  };
}

export function togglePlan30Task(
  state: Plan30ProgressState,
  day: number,
  taskId: string
): Plan30ProgressState {
  const safe = normalizePlan30State(state);
  const dayPlan = getDayPlan(day);
  const taskExists = dayPlan.tasks.some((t) => t.id === taskId);
  if (!taskExists) return safe;

  const taskSet = new Set(safe.completedTaskIds);
  const wasChecked = taskSet.has(taskId);
  if (wasChecked) {
    taskSet.delete(taskId);
  } else {
    taskSet.add(taskId);
  }

  const nextTaskIds = Array.from(taskSet);
  const nextCompletedDays = recomputeCompletedDays(nextTaskIds);

  // Keep user viewing the day they just interacted with so they see the completion seal stamp cleanly!
  return {
    ...safe,
    currentDay: dayPlan.day,
    completedTaskIds: nextTaskIds,
    completedDays: nextCompletedDays,
  };
}

export function getDayCompletionInfo(
  state: Plan30ProgressState,
  day: number
): DayCompletionInfo {
  const plan = getDayPlan(day);
  const doneSet = new Set(state.completedTaskIds);
  const totalCount = plan.tasks.length;
  const completedCount = plan.tasks.filter((t) => doneSet.has(t.id)).length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const isComplete =
    (totalCount > 0 && completedCount === totalCount) ||
    state.completedDays.includes(plan.day);

  return {
    day: plan.day,
    completedCount,
    totalCount,
    percent: isComplete ? 100 : percent,
    isComplete,
  };
}

export function getWeekCompletionInfo(
  state: Plan30ProgressState,
  week: 1 | 2 | 3 | 4
): WeekCompletionInfo {
  const weekDays = getWeekDays(week);
  let completedDaysCount = 0;
  let completedTasksCount = 0;
  let totalTasksCount = 0;

  for (const dayPlan of weekDays) {
    const info = getDayCompletionInfo(state, dayPlan.day);
    if (info.isComplete) completedDaysCount += 1;
    completedTasksCount += info.completedCount;
    totalTasksCount += info.totalCount;
  }

  const totalDaysCount = weekDays.length;
  const percent =
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  return {
    week,
    completedDaysCount,
    totalDaysCount,
    completedTasksCount,
    totalTasksCount,
    percent,
    isComplete: totalDaysCount > 0 && completedDaysCount === totalDaysCount,
  };
}

export function getOverallPlan30Stats(state: Plan30ProgressState): OverallPlan30Stats {
  let completedDaysCount = 0;
  let completedTasksCount = 0;
  let totalTasksCount = 0;

  for (const dayPlan of PLAN30_DAYS) {
    const info = getDayCompletionInfo(state, dayPlan.day);
    if (info.isComplete) completedDaysCount += 1;
    completedTasksCount += info.completedCount;
    totalTasksCount += info.totalCount;
  }

  const completedWeeks: (1 | 2 | 3 | 4)[] = [];
  for (const weekMeta of PLAN30_WEEKS) {
    if (getWeekCompletionInfo(state, weekMeta.week).isComplete) {
      completedWeeks.push(weekMeta.week);
    }
  }

  const overallPercent =
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  return {
    completedDaysCount,
    totalDays: PLAN30_DAYS.length,
    completedTasksCount,
    totalTasksCount,
    overallPercent,
    activeDay: getActiveDayNumber(state),
    completedWeeks,
    isGraduated: completedDaysCount === PLAN30_DAYS.length,
  };
}
