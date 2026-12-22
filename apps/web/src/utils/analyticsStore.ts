import { useCallback, useEffect, useState } from 'react';
import {
  appendSessionEvent,
  normalizeSessionEvents,
  type NewStudySessionEvent,
  type StudySessionEvent,
} from '@mandarin-studio/shared/analytics';
import { AUTH_CHANGE_EVENT, getActiveStorageKey } from '../services/authService';
import { STUDY_BACKUP_RESTORED_EVENT } from './studyBackup';
import { ACCOUNT_SCOPE_CHANGE_EVENT, getLocalStorageSafe } from './studyStorage';

export const ANALYTICS_STORAGE_KEY = 'hzs_analytics_v1';
export const ANALYTICS_CHANGE_EVENT = 'hzs:analytics-change';

function resolveAnalyticsKey(): string {
  return getActiveStorageKey(ANALYTICS_STORAGE_KEY);
}

export function loadAnalyticsEvents(): StudySessionEvent[] {
  const storage = getLocalStorageSafe();
  if (!storage) return [];
  try {
    const raw = storage.getItem(resolveAnalyticsKey());
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return normalizeSessionEvents(parsed);
  } catch {
    return [];
  }
}

export function saveAnalyticsEvents(events: readonly StudySessionEvent[]): StudySessionEvent[] {
  const normalized = normalizeSessionEvents(events);
  const storage = getLocalStorageSafe();
  if (storage) {
    try {
      storage.setItem(resolveAnalyticsKey(), JSON.stringify(normalized));
    } catch {
      // Ignore quota errors gracefully
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ANALYTICS_CHANGE_EVENT));
  }
  return normalized;
}

export function recordStudyEvent(
  event: NewStudySessionEvent,
  nowMs: number = Date.now()
): StudySessionEvent[] {
  const current = loadAnalyticsEvents();
  const next = appendSessionEvent(current, event, nowMs);
  return saveAnalyticsEvents(next);
}

export function clearAnalyticsEvents(): void {
  saveAnalyticsEvents([]);
}

export function useStudyAnalytics() {
  const [events, setEvents] = useState<StudySessionEvent[]>(() => loadAnalyticsEvents());

  const refresh = useCallback(() => {
    setEvents(loadAnalyticsEvents());
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.addEventListener(ANALYTICS_CHANGE_EVENT, refresh);
    window.addEventListener(AUTH_CHANGE_EVENT, refresh);
    window.addEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, refresh);
    window.addEventListener(STUDY_BACKUP_RESTORED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ANALYTICS_CHANGE_EVENT, refresh);
      window.removeEventListener(AUTH_CHANGE_EVENT, refresh);
      window.removeEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, refresh);
      window.removeEventListener(STUDY_BACKUP_RESTORED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [refresh]);

  const recordEvent = useCallback((event: NewStudySessionEvent) => {
    setEvents(recordStudyEvent(event));
  }, []);

  const clearEvents = useCallback(() => {
    clearAnalyticsEvents();
    setEvents([]);
  }, []);

  return {
    events,
    recordEvent,
    clearEvents,
    refresh,
  };
}
