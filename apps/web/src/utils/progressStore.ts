import { useCallback, useEffect, useState } from 'react';
import {
  appendAnkiChars,
  createEmptyProgressState,
  normalizeProgressState,
  recordGrammarAttempt,
  recordListeningAttempt,
  recordPracticeAttempt,
  recordToneAttempt,
  recordWritingAttempt,
  removeAnkiChar,
  updateAnkiQueue,
  type StudyProgressState,
} from '@mandarin-studio/shared/progress';
import { STUDY_BACKUP_RESTORED_EVENT } from './studyBackup';
import {
  ACCOUNT_SCOPE_CHANGE_EVENT,
  HZS_STORAGE_KEYS,
  readStorageJson,
  writeStorageJson,
} from './studyStorage';

export const PROGRESS_STORAGE_KEY = HZS_STORAGE_KEYS.PROGRESS;
export const PROGRESS_CHANGE_EVENT = 'hzs:progress-change';

export function loadStudyProgress(): StudyProgressState {
  const raw = readStorageJson<unknown>(PROGRESS_STORAGE_KEY, null);
  return normalizeProgressState(raw);
}

export function saveStudyProgress(state: StudyProgressState): StudyProgressState {
  const normalized = normalizeProgressState(state);
  writeStorageJson(PROGRESS_STORAGE_KEY, normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PROGRESS_CHANGE_EVENT));
  }
  return normalized;
}

export function updateStudyProgress(
  updater: (prev: StudyProgressState) => StudyProgressState
): StudyProgressState {
  const current = loadStudyProgress();
  const next = updater(current);
  return saveStudyProgress(next);
}

export function resetStudyProgress(): StudyProgressState {
  return saveStudyProgress(createEmptyProgressState());
}

export function useStudyProgress() {
  const [progress, setProgress] = useState<StudyProgressState>(() => loadStudyProgress());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => {
      setProgress(loadStudyProgress());
    };
    window.addEventListener(PROGRESS_CHANGE_EVENT, sync);
    window.addEventListener(STUDY_BACKUP_RESTORED_EVENT, sync);
    window.addEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PROGRESS_CHANGE_EVENT, sync);
      window.removeEventListener(STUDY_BACKUP_RESTORED_EVENT, sync);
      window.removeEventListener(ACCOUNT_SCOPE_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const recordWriting = useCallback(
    (payload: { char: string; score: number; weakStrokeTypes?: string[] }) => {
      setProgress(updateStudyProgress((prev) => recordWritingAttempt(prev, payload)));
    },
    []
  );

  const recordTone = useCallback(
    (payload: { tone: 1 | 2 | 3 | 4 | 5; pairKey?: string; score: number; trapId?: string }) => {
      setProgress(updateStudyProgress((prev) => recordToneAttempt(prev, payload)));
    },
    []
  );

  const recordGrammar = useCallback(
    (payload: { lessonId: string; drillScore: number; completed?: boolean }) => {
      setProgress(updateStudyProgress((prev) => recordGrammarAttempt(prev, payload)));
    },
    []
  );

  const recordListening = useCallback(
    (payload: { kind: 'tone' | 'pair' | 'dictation'; key: string; correct: boolean }) => {
      setProgress(updateStudyProgress((prev) => recordListeningAttempt(prev, payload)));
    },
    []
  );

  const recordPractice = useCallback(
    (payload: { kind: 'typing' | 'dialogue'; id: string; score: number }) => {
      setProgress(updateStudyProgress((prev) => recordPracticeAttempt(prev, payload)));
    },
    []
  );

  const setAnkiQueue = useCallback((chars: readonly string[]) => {
    setProgress(updateStudyProgress((prev) => updateAnkiQueue(prev, chars)));
  }, []);

  const addAnkiInput = useCallback((rawInput: string) => {
    setProgress(updateStudyProgress((prev) => appendAnkiChars(prev, rawInput)));
  }, []);

  const deleteAnkiChar = useCallback((char: string) => {
    setProgress(updateStudyProgress((prev) => removeAnkiChar(prev, char)));
  }, []);

  return {
    progress,
    recordWriting,
    recordTone,
    recordGrammar,
    recordListening,
    recordPractice,
    setAnkiQueue,
    addAnkiInput,
    deleteAnkiChar,
  };
}
