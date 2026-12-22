import { useCallback, useEffect, useState } from 'react';
import {
  completeDayDeck,
  createEmptyDeck60Progress,
  normalizeDeck60Progress,
  recordMistakeTag,
  type DayDeckCompletionResult,
  type Deck60Progress,
} from '@mandarin-studio/shared/deck60';
import { STUDY_BACKUP_RESTORED_EVENT } from './studyBackup';
import {
  ACCOUNT_SCOPE_CHANGE_EVENT,
  HZS_STORAGE_KEYS,
  readStorageJson,
  writeStorageJson,
} from './studyStorage';

export const DECK60_STORAGE_KEY = HZS_STORAGE_KEYS.DECK60;
export const DECK60_CHANGE_EVENT = 'hzs:deck60-change';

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
  return saveDeck60Progress(createEmptyDeck60Progress());
}

export function useDeck60Progress() {
  const [deckProgress, setDeckProgress] = useState<Deck60Progress>(() => loadDeck60Progress());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => {
      setDeckProgress(loadDeck60Progress());
    };
    window.addEventListener(DECK60_CHANGE_EVENT, sync);
    window.addEventListener(STUDY_BACKUP_RESTORED_EVENT, sync);
    window.addEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(DECK60_CHANGE_EVENT, sync);
      window.removeEventListener(STUDY_BACKUP_RESTORED_EVENT, sync);
      window.removeEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const completeDay = useCallback((result: DayDeckCompletionResult) => {
    setDeckProgress(updateDeck60Progress((prev) => completeDayDeck(prev, result)));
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
    completeDay,
    recordMistake,
    recordWritingBest,
    recordToneBest,
    reset: () => setDeckProgress(resetDeck60Progress()),
  };
}
