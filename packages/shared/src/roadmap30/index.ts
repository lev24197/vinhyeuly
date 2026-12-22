export const ROADMAP30_MODULE_VERSION = 2 as const;

export * from './types.js';
export { DAYS_WEEK_1_2 } from './daysWeek12.js';
export { DAYS_WEEK_3_4 } from './daysWeek34.js';
export {
  PLAN30_WEEKS,
  PLAN30_DAYS,
  PLAN30_DAY_MAP,
  getDayPlan,
  getWeekMeta,
  getWeekDays,
} from './plan30Data.js';
export {
  createEmptyPlan30State,
  normalizePlan30State,
  togglePlan30Task,
  selectPlan30Day,
  markDayTheoryCompleted,
  isDayTheoryCompleted,
  getActiveDayNumber,
  getDayCompletionInfo,
  getWeekCompletionInfo,
  getOverallPlan30Stats,
} from './roadmapEngine.js';
