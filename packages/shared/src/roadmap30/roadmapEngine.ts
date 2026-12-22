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

function clampDay(day: number): number {
  if (!Number.isFinite(day)) return 1;
  return Math.max(1, Math.min(30, Math.round(day)));
}

function normalizeDayNumberList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const set = new Set<number>();
  for (const d of raw) {
    if (typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 30) {
      set.add(d);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

function normalizeStartedAt(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  // Backwards compatibility with v2.0 ISO/YYYY-MM-DD string startedAt
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Date.parse(raw.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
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

function getFirstIncompleteDay(completedDays: readonly number[]): number {
  const doneSet = new Set(completedDays);
  for (let day = 1; day <= 30; day++) {
    if (!doneSet.has(day)) return day;
  }
  return 30;
}

export function createEmptyPlan30State(startedAt: number | null = null): Plan30ProgressState {
  return {
    startedAt: typeof startedAt === 'number' && Number.isFinite(startedAt) ? startedAt : null,
    currentDay: 1,
    completedTaskIds: [],
    completedDays: [],
    completedTheoryDays: [],
  };
}

export function normalizePlan30State(raw: unknown): Plan30ProgressState {
  const base = createEmptyPlan30State();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const startedAt = normalizeStartedAt(obj.startedAt);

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

  // Preserve explicitly marked completedDays if valid (backwards-compatible with older snapshots)
  const daySet = new Set<number>(computedDays);
  for (const d of normalizeDayNumberList(obj.completedDays)) {
    daySet.add(d);
  }
  const completedDays = Array.from(daySet).sort((a, b) => a - b);

  const completedTheoryDays = normalizeDayNumberList(obj.completedTheoryDays);

  const currentDay =
    typeof obj.currentDay === 'number' && Number.isFinite(obj.currentDay)
      ? clampDay(obj.currentDay)
      : getFirstIncompleteDay(completedDays);

  return {
    startedAt,
    currentDay,
    completedTaskIds,
    completedDays,
    completedTheoryDays,
  };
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

export function isDayTheoryCompleted(state: Plan30ProgressState, day: number): boolean {
  const safeDay = clampDay(day);
  return Array.isArray(state.completedTheoryDays) && state.completedTheoryDays.includes(safeDay);
}

export function markDayTheoryCompleted(
  state: Plan30ProgressState,
  day: number,
  completed = true
): Plan30ProgressState {
  const safe = normalizePlan30State(state);
  const safeDay = clampDay(day);
  const theorySet = new Set<number>(safe.completedTheoryDays);

  if (completed) {
    theorySet.add(safeDay);
  } else {
    theorySet.delete(safeDay);
  }

  const nextTheoryDays = Array.from(theorySet).sort((a, b) => a - b);
  return {
    ...safe,
    startedAt: safe.startedAt ?? (completed ? Date.now() : null),
    completedTheoryDays: nextTheoryDays,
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

  return {
    ...safe,
    startedAt: safe.startedAt ?? (!wasChecked ? Date.now() : null),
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
  const totalTasks = plan.tasks.length;
  const completedTasks = plan.tasks.filter((t) => doneSet.has(t.id)).length;
  const percent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const isComplete =
    (totalTasks > 0 && completedTasks === totalTasks) ||
    state.completedDays.includes(plan.day);
  const theoryDone = isDayTheoryCompleted(state, plan.day);

  return {
    day: plan.day,
    totalTasks,
    completedTasks,
    percent: isComplete ? 100 : percent,
    isComplete,
    theoryDone,
  };
}

export function getWeekCompletionInfo(
  state: Plan30ProgressState,
  week: 1 | 2 | 3 | 4
): WeekCompletionInfo {
  const weekDays = getWeekDays(week);
  let completedDays = 0;
  let completedTasksCount = 0;
  let totalTasksCount = 0;

  for (const dayPlan of weekDays) {
    const info = getDayCompletionInfo(state, dayPlan.day);
    if (info.isComplete) completedDays += 1;
    completedTasksCount += info.completedTasks;
    totalTasksCount += info.totalTasks;
  }

  const totalDays = weekDays.length;
  const percent =
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  return {
    week,
    totalDays,
    completedDays,
    percent,
    isComplete: totalDays > 0 && completedDays === totalDays,
  };
}

export function getOverallPlan30Stats(state: Plan30ProgressState): OverallPlan30Stats {
  let completedDaysCount = 0;
  let completedTasksCount = 0;
  let totalTasksCount = 0;
  let completedTheoryDaysCount = 0;

  for (const dayPlan of PLAN30_DAYS) {
    const info = getDayCompletionInfo(state, dayPlan.day);
    if (info.isComplete) completedDaysCount += 1;
    if (info.theoryDone) completedTheoryDaysCount += 1;
    completedTasksCount += info.completedTasks;
    totalTasksCount += info.totalTasks;
  }

  let completedWeeks = 0;
  for (const weekMeta of PLAN30_WEEKS) {
    if (getWeekCompletionInfo(state, weekMeta.week).isComplete) {
      completedWeeks += 1;
    }
  }

  const percent =
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  return {
    completedDaysCount,
    totalDays: PLAN30_DAYS.length,
    completedTasksCount,
    totalTasksCount,
    completedTheoryDaysCount,
    percent,
    activeDay: getActiveDayNumber(state),
    completedWeeks,
  };
}
