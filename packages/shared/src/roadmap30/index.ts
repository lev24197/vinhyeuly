export const ROADMAP30_MODULE_VERSION = 1 as const;

export * from './types.js';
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
  getActiveDayNumber,
  getDayCompletionInfo,
  getWeekCompletionInfo,
  getOverallPlan30Stats,
} from './roadmapEngine.js';
