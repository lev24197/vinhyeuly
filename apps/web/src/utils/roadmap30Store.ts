import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createEmptyPlan30State,
  getOverallPlan30Stats,
  markDayTheoryCompleted,
  normalizePlan30State,
  selectPlan30Day,
  togglePlan30Task,
  type Plan30ProgressState,
} from '@mandarin-studio/shared/roadmap30';
import { STUDY_BACKUP_RESTORED_EVENT } from './studyBackup';
import {
  ACCOUNT_SCOPE_CHANGE_EVENT,
  HZS_STORAGE_KEYS,
  readStorageJson,
  writeStorageJson,
} from './studyStorage';

export const PLAN30_STORAGE_KEY = HZS_STORAGE_KEYS.PLAN30;
export const PLAN30_CHANGE_EVENT = 'hzs:plan30-change';

export function loadPlan30State(): Plan30ProgressState {
  const raw = readStorageJson<unknown>(PLAN30_STORAGE_KEY, null);
  return normalizePlan30State(raw);
}

export function savePlan30State(state: Plan30ProgressState): Plan30ProgressState {
  const normalized = normalizePlan30State(state);
  writeStorageJson(PLAN30_STORAGE_KEY, normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PLAN30_CHANGE_EVENT));
  }
  return normalized;
}

export function updatePlan30State(
  updater: (prev: Plan30ProgressState) => Plan30ProgressState
): Plan30ProgressState {
  const current = loadPlan30State();
  const next = updater(current);
  return savePlan30State(next);
}

export function resetPlan30State(): Plan30ProgressState {
  return savePlan30State(createEmptyPlan30State());
}

export function usePlan30Progress() {
  const [planState, setPlanState] = useState<Plan30ProgressState>(() => loadPlan30State());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => {
      setPlanState(loadPlan30State());
    };
    window.addEventListener(PLAN30_CHANGE_EVENT, sync);
    window.addEventListener(STUDY_BACKUP_RESTORED_EVENT, sync);
    window.addEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, sync);
    window.addEventListener('hzs:auth-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PLAN30_CHANGE_EVENT, sync);
      window.removeEventListener(STUDY_BACKUP_RESTORED_EVENT, sync);
      window.removeEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, sync);
      window.removeEventListener('hzs:auth-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const toggleTask = useCallback((day: number, taskId: string) => {
    setPlanState(updatePlan30State((prev) => togglePlan30Task(prev, day, taskId)));
  }, []);

  const selectDay = useCallback((day: number) => {
    setPlanState(updatePlan30State((prev) => selectPlan30Day(prev, day)));
  }, []);

  const markTheoryCompleted = useCallback((day: number, completed = true) => {
    setPlanState(updatePlan30State((prev) => markDayTheoryCompleted(prev, day, completed)));
  }, []);

  const resetPlan = useCallback(() => {
    setPlanState(resetPlan30State());
  }, []);

  const stats = useMemo(() => getOverallPlan30Stats(planState), [planState]);

  return {
    planState,
    stats,
    toggleTask,
    selectDay,
    markTheoryCompleted,
    resetPlan,
  };
}
