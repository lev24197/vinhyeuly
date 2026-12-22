import { useCallback, useEffect, useState } from 'react';
import {
  completeDayDeck,
  createEmptyDeck60Progress,
  normalizeDeck60Progress,
  recordMistakeTag,
  type DayDeckCompletionResult,
  type Deck60Progress,
} from '@mandarin-studio/shared/deck60/summaries';
import { STUDY_BACKUP_RESTORED_EVENT } from './studyBackup';
import {
  ACCOUNT_SCOPE_CHANGE_EVENT,
  HZS_STORAGE_KEYS,
  readStorageBoolean,
  readStorageJson,
  removeStorageKey,
  writeStorageBoolean,
  writeStorageJson,
} from './studyStorage';

export const DECK60_STORAGE_KEY = HZS_STORAGE_KEYS.DECK60;
export const DECK60_BOOKMARK_STORAGE_KEY = HZS_STORAGE_KEYS.BOOKMARK;
export const DECK60_STUDY_DATES_STORAGE_KEY = HZS_STORAGE_KEYS.STUDY_DATES;
export const DECK60_CHANGE_EVENT = 'hzs:deck60-change';
export const DECK60_BOOKMARK_CHANGE_EVENT = 'hzs:bookmark-change';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAY_LABELS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export interface WeekStudyDayItem {
  label: string;
  dateStr: string;
  studied: boolean;
  isToday: boolean;
}

function formatLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadStudyDates(): string[] {
  const raw = readStorageJson<unknown>(DECK60_STUDY_DATES_STORAGE_KEY, []);
  if (!Array.isArray(raw)) return [];
  const valid = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && ISO_DATE_RE.test(item.trim())) {
      valid.add(item.trim());
    }
  }
  return Array.from(valid).sort();
}

export function recordStudyDate(isoDate?: string): string[] {
  const target =
    typeof isoDate === 'string' && ISO_DATE_RE.test(isoDate.trim())
      ? isoDate.trim()
      : formatLocalDateStr(new Date());
  const set = new Set<string>(loadStudyDates());
  set.add(target);
  const next = Array.from(set).sort().slice(-365);
  writeStorageJson(DECK60_STUDY_DATES_STORAGE_KEY, next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DECK60_CHANGE_EVENT));
  }
  return next;
}

export function getCurrentWeekStudyDays(
  source?:
    | Deck60Progress
    | readonly string[]
    | { studyDates?: readonly string[]; lastStudyDate?: string | null },
  referenceDate: Date = new Date()
): WeekStudyDayItem[] {
  const studiedSet = new Set<string>();
  if (Array.isArray(source)) {
    for (const d of source) {
      if (typeof d === 'string' && ISO_DATE_RE.test(d)) studiedSet.add(d);
    }
  } else {
    for (const d of loadStudyDates()) {
      studiedSet.add(d);
    }
    if (source && typeof source === 'object') {
      if ('studyDates' in source && Array.isArray(source.studyDates)) {
        for (const d of source.studyDates) {
          if (typeof d === 'string' && ISO_DATE_RE.test(d)) studiedSet.add(d);
        }
      }
      if (
        'lastStudyDate' in source &&
        typeof source.lastStudyDate === 'string' &&
        ISO_DATE_RE.test(source.lastStudyDate)
      ) {
        studiedSet.add(source.lastStudyDate);
      }
    }
  }

  const todayStr = formatLocalDateStr(referenceDate);
  const dow = referenceDate.getDay(); // 0=Sun..6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + offsetToMonday
  );

  return WEEKDAY_LABELS_VI.map((label, idx) => {
    const cellDate = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + idx
    );
    const dateStr = formatLocalDateStr(cellDate);
    return {
      label,
      dateStr,
      studied: studiedSet.has(dateStr),
      isToday: dateStr === todayStr,
    };
  });
}

export interface LessonBookmark {
  day: number;
  cardIndex: number;
  totalCards: number;
  updatedAt: number;
}

export function loadLessonBookmark(): LessonBookmark | null {
  const raw = readStorageJson<unknown>(DECK60_BOOKMARK_STORAGE_KEY, null);
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const day = typeof obj.day === 'number' && Number.isInteger(obj.day) ? obj.day : 0;
  const cardIndex =
    typeof obj.cardIndex === 'number' && Number.isInteger(obj.cardIndex) ? obj.cardIndex : 0;
  const totalCards =
    typeof obj.totalCards === 'number' && Number.isInteger(obj.totalCards) ? obj.totalCards : 0;
  if (day < 1 || day > 60 || cardIndex <= 0) return null;
  const normalizedTotal = Math.max(cardIndex + 1, totalCards);
  // Defensively ignore/clear any stale final-card bookmark for an already-completed day
  if (cardIndex >= normalizedTotal - 1) {
    const progress = loadDeck60Progress();
    if (progress.completedDays.includes(day)) {
      removeStorageKey(DECK60_BOOKMARK_STORAGE_KEY);
      return null;
    }
  }
  return {
    day,
    cardIndex,
    totalCards: normalizedTotal,
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : Date.now(),
  };
}

export function saveLessonBookmark(
  day: number,
  cardIndex: number,
  totalCards = 0
): LessonBookmark | null {
  if (!Number.isInteger(day) || day < 1 || day > 60 || !Number.isInteger(cardIndex) || cardIndex <= 0) {
    return null;
  }
  const bookmark: LessonBookmark = {
    day,
    cardIndex,
    totalCards: Math.max(cardIndex + 1, Math.round(totalCards)),
    updatedAt: Date.now(),
  };
  writeStorageJson(DECK60_BOOKMARK_STORAGE_KEY, bookmark);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DECK60_BOOKMARK_CHANGE_EVENT));
  }
  return bookmark;
}

export function clearLessonBookmark(): void {
  removeStorageKey(DECK60_BOOKMARK_STORAGE_KEY);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DECK60_BOOKMARK_CHANGE_EVENT));
  }
}

export function loadWelcomeDismissed(): boolean {
  return readStorageBoolean(HZS_STORAGE_KEYS.WELCOME_DISMISSED, false);
}

export function saveWelcomeDismissed(dismissed: boolean): void {
  writeStorageBoolean(HZS_STORAGE_KEYS.WELCOME_DISMISSED, dismissed);
}

export function loadCompletedSituationDays(): number[] {
  const raw = readStorageJson<unknown>(HZS_STORAGE_KEYS.EXTRA_DONE, []);
  if (!Array.isArray(raw)) return [];
  const valid = new Set<number>();
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 101 && item <= 299) {
      valid.add(item);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function markSituationDayCompleted(day: number): number[] {
  if (!Number.isInteger(day) || day < 101 || day > 299) {
    return loadCompletedSituationDays();
  }
  const set = new Set<number>(loadCompletedSituationDays());
  set.add(day);
  const next = Array.from(set).sort((a, b) => a - b);
  writeStorageJson(HZS_STORAGE_KEYS.EXTRA_DONE, next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DECK60_CHANGE_EVENT));
  }
  return next;
}

export function loadDeck60Progress(): Deck60Progress {
  const raw = readStorageJson<unknown>(DECK60_STORAGE_KEY, null);
  return normalizeDeck60Progress(raw);
}

export function saveDeck60Progress(state: Deck60Progress): Deck60Progress {
  const normalized = normalizeDeck60Progress(state);
  writeStorageJson(DECK60_STORAGE_KEY, normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DECK60_CHANGE_EVENT));
  }
  return normalized;
}

export function updateDeck60Progress(
  updater: (prev: Deck60Progress) => Deck60Progress
): Deck60Progress {
  const current = loadDeck60Progress();
  const next = updater(current);
  return saveDeck60Progress(next);
}

export function resetDeck60Progress(): Deck60Progress {
  clearLessonBookmark();
  removeStorageKey(HZS_STORAGE_KEYS.EXTRA_DONE);
  removeStorageKey(DECK60_STUDY_DATES_STORAGE_KEY);
  return saveDeck60Progress(createEmptyDeck60Progress());
}

export function useDeck60Progress() {
  const [deckProgress, setDeckProgress] = useState<Deck60Progress>(() => loadDeck60Progress());
  const [bookmark, setBookmark] = useState<LessonBookmark | null>(() => loadLessonBookmark());
  const [completedSituationDays, setCompletedSituationDays] = useState<number[]>(() =>
    loadCompletedSituationDays()
  );
  const [studyDates, setStudyDates] = useState<string[]>(() => loadStudyDates());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => {
      setDeckProgress(loadDeck60Progress());
      setBookmark(loadLessonBookmark());
      setCompletedSituationDays(loadCompletedSituationDays());
      setStudyDates(loadStudyDates());
    };
    const syncBookmark = () => {
      setBookmark(loadLessonBookmark());
    };
    window.addEventListener(DECK60_CHANGE_EVENT, sync);
    window.addEventListener(DECK60_BOOKMARK_CHANGE_EVENT, syncBookmark);
    window.addEventListener(STUDY_BACKUP_RESTORED_EVENT, sync);
    window.addEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(DECK60_CHANGE_EVENT, sync);
      window.removeEventListener(DECK60_BOOKMARK_CHANGE_EVENT, syncBookmark);
      window.removeEventListener(STUDY_BACKUP_RESTORED_EVENT, sync);
      window.removeEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const completeDay = useCallback((result: DayDeckCompletionResult) => {
    setDeckProgress(updateDeck60Progress((prev) => completeDayDeck(prev, result)));
    setStudyDates(recordStudyDate(result.studyDate));
    if (result.day >= 101 && result.day <= 299) {
      setCompletedSituationDays(markSituationDayCompleted(result.day));
    }
    const currentBm = loadLessonBookmark();
    if (currentBm && currentBm.day === result.day) {
      clearLessonBookmark();
      setBookmark(null);
    }
  }, []);

  const setLessonBookmark = useCallback((day: number, cardIndex: number, totalCards = 0) => {
    const saved = saveLessonBookmark(day, cardIndex, totalCards);
    if (saved) setBookmark(saved);
  }, []);

  const clearBookmark = useCallback(() => {
    clearLessonBookmark();
    setBookmark(null);
  }, []);

  const recordMistake = useCallback((tag: string, delta = 1) => {
    setDeckProgress(updateDeck60Progress((prev) => recordMistakeTag(prev, tag, delta)));
  }, []);

  const recordWritingBest = useCallback((char: string, score: number) => {
    const clean = char.trim();
    if (!clean) return;
    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    setDeckProgress(
      updateDeck60Progress((prev) => ({
        ...prev,
        writingBestScores: {
          ...prev.writingBestScores,
          [clean]: Math.max(prev.writingBestScores[clean] ?? 0, clamped),
        },
      }))
    );
  }, []);

  const recordToneBest = useCallback((key: string, score: number) => {
    const clean = key.trim();
    if (!clean) return;
    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    setDeckProgress(
      updateDeck60Progress((prev) => ({
        ...prev,
        toneBestScores: {
          ...prev.toneBestScores,
          [clean]: Math.max(prev.toneBestScores[clean] ?? 0, clamped),
        },
      }))
    );
  }, []);

  return {
    deckProgress,
    bookmark,
    completedSituationDays,
    studyDates,
    completeDay,
    setLessonBookmark,
    clearBookmark,
    recordMistake,
    recordWritingBest,
    recordToneBest,
    reset: () => {
      setDeckProgress(resetDeck60Progress());
      setBookmark(null);
      setCompletedSituationDays([]);
      setStudyDates([]);
    },
  };
}
