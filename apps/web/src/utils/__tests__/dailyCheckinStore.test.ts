import { beforeEach, describe, expect, it } from 'vitest';
import { loadCouplePet, resetCouplePet } from '../couplePetStore';
import {
  DAILY_CHECKIN_REWARDS,
  canClaimTodayCheckin,
  claimTodayCheckin,
  getNextCheckinRewardDay,
  loadDailyCheckin,
  resetDailyCheckin,
} from '../dailyCheckinStore';

describe('dailyCheckinStore', () => {
  beforeEach(() => {
    resetDailyCheckin();
    resetCouplePet();
  });

  it('has 7 ascending daily rewards with zero tofu emojis and awards real pet treats idempotently per day', () => {
    expect(DAILY_CHECKIN_REWARDS).toHaveLength(7);
    expect(DAILY_CHECKIN_REWARDS[6].isGrandChest).toBe(true);
    expect(DAILY_CHECKIN_REWARDS[6].treats).toBe(8);
    expect(DAILY_CHECKIN_REWARDS[6].xp).toBe(120);

    for (const r of DAILY_CHECKIN_REWARDS) {
      for (const ch of `${r.emoji} ${r.title}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa70).toBe(false);
      }
    }

    const day1 = new Date(2026, 11, 10, 9, 0, 0);
    expect(canClaimTodayCheckin(undefined, day1)).toBe(true);
    expect(getNextCheckinRewardDay(undefined, day1)).toBe(1);

    const treatsBefore = loadCouplePet().treats;
    const res1 = claimTodayCheckin(day1);
    expect(res1.claimed).toBe(true);
    expect(res1.state.streak).toBe(1);
    expect(res1.state.cycleDay).toBe(1);
    expect(res1.reward?.day).toBe(1);
    expect(loadCouplePet().treats).toBe(treatsBefore + 2);

    // Second claim on same date is idempotently rejected
    expect(canClaimTodayCheckin(res1.state, day1)).toBe(false);
    const dup = claimTodayCheckin(day1);
    expect(dup.claimed).toBe(false);
    expect(loadCouplePet().treats).toBe(treatsBefore + 2);
  });

  it('progresses cleanly across 7 consecutive days to Grand Chest and resets cycle on missed day', () => {
    for (let i = 0; i < 7; i++) {
      const d = new Date(2026, 11, 10 + i, 10, 0, 0);
      const res = claimTodayCheckin(d);
      expect(res.claimed).toBe(true);
      expect(res.state.streak).toBe(i + 1);
      expect(res.state.cycleDay).toBe(i + 1);
      expect(res.reward?.day).toBe(i + 1);
    }

    // Day 8 consecutive wraps cycle back to Day 1 while preserving streak=8!
    const day8 = new Date(2026, 11, 17, 10, 0, 0);
    const res8 = claimTodayCheckin(day8);
    expect(res8.claimed).toBe(true);
    expect(res8.state.streak).toBe(8);
    expect(res8.state.cycleDay).toBe(1);

    // Skipping 2 days resets streak to 0/1 cleanly
    const day11 = new Date(2026, 11, 20, 10, 0, 0);
    const loadedAfterSkip = loadDailyCheckin(day11);
    expect(loadedAfterSkip.streak).toBe(0);
    expect(loadedAfterSkip.cycleDay).toBe(0);
    const res11 = claimTodayCheckin(day11);
    expect(res11.claimed).toBe(true);
    expect(res11.state.streak).toBe(1);
    expect(res11.state.cycleDay).toBe(1);
  });
});
