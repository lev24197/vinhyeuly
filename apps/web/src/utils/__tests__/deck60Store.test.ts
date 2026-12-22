import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { completeDayDeck } from '@mandarin-studio/shared/deck60';
import {
  DECK60_STORAGE_KEY,
  clearLessonBookmark,
  getCurrentWeekStudyDays,
  loadCompletedSituationDays,
  loadDeck60Progress,
  loadLessonBookmark,
  loadStudyDates,
  loadWelcomeDismissed,
  markSituationDayCompleted,
  recordStudyDate,
  saveDeck60Progress,
  saveLessonBookmark,
  saveWelcomeDismissed,
  updateDeck60Progress,
} from '../deck60Store';
import { setActiveAccountScope } from '../studyStorage';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('deck60Store per-user persistence', () => {
  let memStorage: Storage;

  beforeEach(() => {
    memStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memStorage);
    setActiveAccountScope(null);
  });

  afterEach(() => {
    setActiveAccountScope(null);
    vi.unstubAllGlobals();
  });

  it('persists Deck60Progress isolated per logged-in user under hzs_u_<uid>_deck60_v1', () => {
    // Guest scope starts at day 1
    expect(loadDeck60Progress().currentDay).toBe(1);
    updateDeck60Progress((prev) =>
      completeDayDeck(
        prev,
        {
          day: 1,
          scorePercent: 90,
          durationSec: 600,
          mistakes: ['tone-1-4'],
          writingScores: [{ char: '一', score: 94 }],
          toneScores: [{ key: 'T1', score: 88 }],
        },
        '2026-12-22'
      )
    );
    expect(memStorage.getItem(DECK60_STORAGE_KEY)).toContain('"completedDays":[1]');

    // Switch to User A -> completely clean isolated progress
    setActiveAccountScope('user_a');
    expect(loadDeck60Progress().completedDays).toEqual([]);
    saveDeck60Progress(
      completeDayDeck(
        loadDeck60Progress(),
        { day: 1, scorePercent: 85, durationSec: 420 },
        '2026-12-22'
      )
    );
    saveDeck60Progress(
      completeDayDeck(
        loadDeck60Progress(),
        { day: 2, scorePercent: 95, durationSec: 480 },
        '2026-12-23'
      )
    );
    expect(memStorage.getItem('hzs_u_user_a_deck60_v1')).toContain('"completedDays":[1,2]');
    expect(loadDeck60Progress().streakDays).toBe(2);
    expect(loadDeck60Progress().currentDay).toBe(3);

    // Switch back to Guest -> still only day 1
    setActiveAccountScope(null);
    expect(loadDeck60Progress().completedDays).toEqual([1]);
    expect(loadDeck60Progress().writingBestScores['一']).toBe(94);
    expect(loadDeck60Progress().toneBestScores['T1']).toBe(88);
  });

  it('persists mid-lesson resume bookmark & welcome tip state per user', () => {
    expect(loadLessonBookmark()).toBeNull();
    expect(loadWelcomeDismissed()).toBe(false);

    // Card 0 or out-of-range special decks do not create a resume bookmark
    saveLessonBookmark(2, 0);
    expect(loadLessonBookmark()).toBeNull();
    saveLessonBookmark(101, 4);
    expect(loadLessonBookmark()).toBeNull();

    // Valid day 1..60 card > 0 persists under guest scope
    saveLessonBookmark(5, 4);
    expect(loadLessonBookmark()).toMatchObject({ day: 5, cardIndex: 4 });
    saveWelcomeDismissed(true);
    expect(loadWelcomeDismissed()).toBe(true);

    // Separate logged-in account gets clean bookmark & welcome tip state
    setActiveAccountScope('user_b');
    expect(loadLessonBookmark()).toBeNull();
    expect(loadWelcomeDismissed()).toBe(false);

    saveLessonBookmark(12, 7);
    expect(loadLessonBookmark()).toMatchObject({ day: 12, cardIndex: 7 });
    expect(memStorage.getItem('hzs_u_user_b_bookmark_v1')).toContain('"day":12');

    clearLessonBookmark();
    expect(loadLessonBookmark()).toBeNull();

    // Switching back to Guest preserves Guest bookmark & dismissed state
    setActiveAccountScope(null);
    expect(loadLessonBookmark()).toMatchObject({ day: 5, cardIndex: 4 });
    expect(loadWelcomeDismissed()).toBe(true);

    // Completed situations & weekly checkpoints also persist per user
    expect(loadCompletedSituationDays()).toEqual([]);
    markSituationDayCompleted(101);
    markSituationDayCompleted(201);
    expect(loadCompletedSituationDays()).toEqual([101, 201]);

    setActiveAccountScope('user_b');
    expect(loadCompletedSituationDays()).toEqual([]);
    markSituationDayCompleted(105);
    expect(loadCompletedSituationDays()).toEqual([105]);
    expect(memStorage.getItem('hzs_u_user_b_extra_done_v1')).toBe('[105]');
    setActiveAccountScope(null);
    expect(loadCompletedSituationDays()).toEqual([101, 201]);
  });

  it('tracks per-user studyDates and builds the T2..CN 7-day study strip accurately', () => {
    expect(loadStudyDates()).toEqual([]);
    recordStudyDate('2026-12-21'); // Monday (T2)
    recordStudyDate('2026-12-23'); // Wednesday (T4)
    recordStudyDate('2026-12-21'); // deduplicated
    expect(loadStudyDates()).toEqual(['2026-12-21', '2026-12-23']);

    // Reference date: Wednesday 2026-12-23
    const strip = getCurrentWeekStudyDays(loadStudyDates(), new Date(2026, 11, 23));
    expect(strip.map((d) => d.label)).toEqual(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']);
    expect(strip[0]).toEqual({ label: 'T2', dateStr: '2026-12-21', studied: true, isToday: false });
    expect(strip[1]).toEqual({ label: 'T3', dateStr: '2026-12-22', studied: false, isToday: false });
    expect(strip[2]).toEqual({ label: 'T4', dateStr: '2026-12-23', studied: true, isToday: true });
    expect(strip[6]).toEqual({ label: 'CN', dateStr: '2026-12-27', studied: false, isToday: false });

    // Per-user isolation under hzs_u_<uid>_study_dates_v1
    setActiveAccountScope('user_c');
    expect(loadStudyDates()).toEqual([]);
    recordStudyDate('2026-12-24');
    expect(memStorage.getItem('hzs_u_user_c_study_dates_v1')).toBe('["2026-12-24"]');
    setActiveAccountScope(null);
    expect(loadStudyDates()).toEqual(['2026-12-21', '2026-12-23']);
  });

  it('defensively clears any stale final-card bookmark for an already-completed day (no bookmark resurrection)', () => {
    // Save bookmark at final card (index 12 of 13) of Day 1, then mark Day 1 completed
    saveLessonBookmark(1, 12, 13);
    expect(loadLessonBookmark()).toMatchObject({ day: 1, cardIndex: 12, totalCards: 13 });

    updateDeck60Progress((prev) =>
      completeDayDeck(prev, { day: 1, scorePercent: 100, durationSec: 300 }, '2026-12-23')
    );

    // Even if a stale final-card bookmark existed in storage, loadLessonBookmark ignores & clears it
    expect(loadLessonBookmark()).toBeNull();

    // Replaying a completed day mid-lesson (e.g. card 3 of 13) is still allowed cleanly
    saveLessonBookmark(1, 3, 13);
    expect(loadLessonBookmark()).toMatchObject({ day: 1, cardIndex: 3, totalCards: 13 });
  });

  it('records local calendar day (T4 2026-12-23) at 05:30 AM local time even when UTC is still previous day (T3)', () => {
    vi.useFakeTimers();
    try {
      const earlyMorningLocal = new Date(2026, 11, 23, 5, 30, 0); // Wed 2026-12-23 05:30 local
      vi.setSystemTime(earlyMorningLocal);

      const updated = updateDeck60Progress((prev) =>
        completeDayDeck(prev, { day: 1, scorePercent: 100, durationSec: 240 })
      );
      const dates = recordStudyDate();

      expect(updated.lastStudyDate).toBe('2026-12-23');
      expect(dates).toEqual(['2026-12-23']);

      const strip = getCurrentWeekStudyDays(
        { studyDates: dates, lastStudyDate: updated.lastStudyDate },
        earlyMorningLocal
      );
      const t3 = strip.find((d) => d.label === 'T3');
      const t4 = strip.find((d) => d.label === 'T4');
      expect(t3).toEqual({ label: 'T3', dateStr: '2026-12-22', studied: false, isToday: false });
      expect(t4).toEqual({ label: 'T4', dateStr: '2026-12-23', studied: true, isToday: true });
    } finally {
      vi.useRealTimers();
    }
  });
});
