import { beforeEach, describe, expect, it } from 'vitest';
import {
  DAILY_SWEET_PROMPTS,
  DEFAULT_LOVE_MEMORY,
  computeLoveStats,
  getDailyPrompt,
  getDailyPromptIndex,
  getShuffledPrompt,
  loadLoveMemory,
  parseIsoDateParts,
  resetLoveMemory,
  saveLoveMemory,
} from '../loveMemory';

describe('Love Memory Counter & Daily Sweet Prompts', () => {
  beforeEach(() => {
    resetLoveMemory();
  });

  it('computes exact inclusive day counts and milestones across key boundaries', () => {
    // Day 1 (same day as startDate)
    const day1 = computeLoveStats('2025-01-01', new Date(2025, 0, 1));
    expect(day1).not.toBeNull();
    expect(day1!.daysTogether).toBe(1);
    expect(day1!.years).toBe(0);
    expect(day1!.months).toBe(0);
    expect(day1!.remainingDays).toBe(0);
    expect(day1!.isMilestoneToday).toBe(false);
    expect(day1!.nextMilestone).toEqual({ days: 100, label: '100 ngày' });
    expect(day1!.daysUntilNextMilestone).toBe(99);

    // Day 99 (1 day before 100-day milestone)
    const day99 = computeLoveStats('2025-01-01', new Date(2025, 3, 9)); // Jan(31)+Feb(28)+Mar(31)+8 = 98 diff -> Day 99
    expect(day99!.daysTogether).toBe(99);
    expect(day99!.isMilestoneToday).toBe(false);
    expect(day99!.nextMilestone.days).toBe(100);
    expect(day99!.daysUntilNextMilestone).toBe(1);

    // Day 100 (exact milestone!)
    const day100 = computeLoveStats('2025-01-01', new Date(2025, 3, 10));
    expect(day100!.daysTogether).toBe(100);
    expect(day100!.isMilestoneToday).toBe(true);
    expect(day100!.todayMilestoneLabel).toBe('100 ngày');
    expect(day100!.nextMilestone).toEqual({ days: 200, label: '200 ngày' });
    expect(day100!.daysUntilNextMilestone).toBe(100);
    expect(day100!.progressPercent).toBe(100);

    // Day 365 (1 year milestone!)
    const day365 = computeLoveStats('2025-01-01', new Date(2025, 11, 31));
    expect(day365!.daysTogether).toBe(365);
    expect(day365!.isMilestoneToday).toBe(true);
    expect(day365!.todayMilestoneLabel).toBe('365 ngày (1 năm)');
    expect(day365!.nextMilestone).toEqual({ days: 500, label: '500 ngày' });
    expect(day365!.daysUntilNextMilestone).toBe(135);

    // Day 1200 (dynamic 100-day milestone beyond 1000!)
    // 2022-01-01 + 1199 days = 2025-04-14 (2022:365, 2023:365, 2024:366 = 1096; +103 days -> Jan31+Feb28+Mar31=90, +13 -> Apr 14)
    const day1200 = computeLoveStats('2022-01-01', new Date(2025, 3, 14));
    expect(day1200!.daysTogether).toBe(1200);
    expect(day1200!.years).toBe(3);
    expect(day1200!.months).toBe(3);
    expect(day1200!.remainingDays).toBe(13);
    expect(day1200!.isMilestoneToday).toBe(true);
    expect(day1200!.todayMilestoneLabel).toBe('1.200 ngày');
    expect(day1200!.nextMilestone).toEqual({ days: 1300, label: '1.300 ngày' });
    expect(day1200!.daysUntilNextMilestone).toBe(100);
  });

  it('guards against invalid, malformed, non-existent, and future dates', () => {
    expect(parseIsoDateParts('2024-02-29')).not.toBeNull(); // leap year valid
    expect(parseIsoDateParts('2025-02-29')).toBeNull(); // non-leap invalid
    expect(parseIsoDateParts('2025-13-01')).toBeNull();
    expect(parseIsoDateParts('not-a-date')).toBeNull();
    expect(parseIsoDateParts('')).toBeNull();

    expect(computeLoveStats(null, new Date(2025, 5, 1))).toBeNull();
    expect(computeLoveStats('2025-02-30', new Date(2025, 5, 1))).toBeNull();
    expect(computeLoveStats('2026-01-01', new Date(2025, 5, 1))).toBeNull(); // future date
  });

  it('persists partner names and startDate safely with fallback storage', () => {
    expect(loadLoveMemory()).toEqual(DEFAULT_LOVE_MEMORY);

    const saved = saveLoveMemory({
      partnerA: '  Vinh  ',
      partnerB: '  Ly  ',
      startDate: '2024-02-14',
    });
    expect(saved).toEqual({
      partnerA: 'Vinh',
      partnerB: 'Ly',
      startDate: '2024-02-14',
    });

    expect(loadLoveMemory()).toEqual(saved);

    // Invalid date sanitizes to null on save
    saveLoveMemory({ partnerA: 'Anh', partnerB: 'Em', startDate: '2024-99-99' });
    expect(loadLoveMemory().startDate).toBeNull();

    resetLoveMemory();
    expect(loadLoveMemory()).toEqual(DEFAULT_LOVE_MEMORY);
  });

  it('provides 30 unique Vietnamese daily sweet prompts with deterministic date lookup and non-repeating shuffle', () => {
    expect(DAILY_SWEET_PROMPTS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(DAILY_SWEET_PROMPTS).size).toBe(DAILY_SWEET_PROMPTS.length);
    for (const p of DAILY_SWEET_PROMPTS) {
      expect(p.trim().length).toBeGreaterThan(12);
      expect(p).not.toContain('🪙');
    }

    const d1 = new Date(2025, 6, 10);
    const d2 = new Date(2025, 6, 11);
    expect(getDailyPrompt(d1)).toBe(getDailyPrompt(new Date(2025, 6, 10, 22, 30)));
    expect(getDailyPromptIndex(d1)).not.toBe(getDailyPromptIndex(d2));

    const startIdx = getDailyPromptIndex(d1);
    const shuffled = getShuffledPrompt(startIdx, () => 0.42);
    expect(shuffled.index).not.toBe(startIdx);
    expect(shuffled.prompt).toBe(DAILY_SWEET_PROMPTS[shuffled.index]);
  });
});
