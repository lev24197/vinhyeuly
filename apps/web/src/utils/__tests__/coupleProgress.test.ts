import { beforeEach, describe, expect, it } from 'vitest';
import {
  claimDailyQuest,
  generateDailyQuests,
  getCoupleRankInfo,
  getUnclaimedQuestCount,
  getXpRequiredForLevel,
  loadCoupleProgress,
  recordGamePlayed,
  recordReactionSent,
  recordTournamentWon,
  resetCoupleProgress,
} from '../coupleProgress';

describe('coupleProgress — Love XP, Ranks, Streaks & Daily Quests', () => {
  const day1 = new Date(2026, 4, 10, 12, 0, 0);
  const day2 = new Date(2026, 4, 11, 14, 0, 0);
  const day4 = new Date(2026, 4, 13, 18, 0, 0);

  beforeEach(() => {
    resetCoupleProgress(day1);
  });

  it('generates 3 deterministic distinct-kind daily quests per date', () => {
    const qA = generateDailyQuests('2026-05-10');
    const qB = generateDailyQuests('2026-05-10');
    const qNext = generateDailyQuests('2026-05-11');

    expect(qA).toHaveLength(3);
    expect(qA).toEqual(qB);
    expect(new Set(qA.map((q) => q.kind)).size).toBe(3);
    expect(qNext).toHaveLength(3);
    expect(qNext[0].id).not.toBe(qA[0].id);
  });

  it('calculates levels (1..50) and Vietnamese Couple Rank titles accurately', () => {
    const lv1 = getCoupleRankInfo(0);
    expect(lv1.level).toBe(1);
    expect(lv1.title).toBe('Đôi Bạn Mới Quen');
    expect(lv1.progressPercent).toBe(0);

    const lv2 = getCoupleRankInfo(getXpRequiredForLevel(1));
    expect(lv2.level).toBe(2);
    expect(lv2.currentLevelXp).toBe(0);

    const lvMid = getCoupleRankInfo(4500);
    expect(lvMid.level).toBeGreaterThanOrEqual(12);
    expect(lvMid.level).toBeLessThan(50);

    const lvMax = getCoupleRankInfo(500_000);
    expect(lvMax.level).toBe(50);
    expect(lvMax.isMaxLevel).toBe(true);
    expect(lvMax.title).toBe('Huyền Thoại Tình Yêu');
  });

  it('tracks game plays, reactions, tournament wins, and prevents double-claiming daily quests', () => {
    let state = recordGamePlayed('caro', true, day1);
    expect(state.totalMatches).toBe(1);
    expect(state.totalWins).toBe(1);
    expect(state.streakDays).toBe(1);
    expect(state.xp).toBe(25);

    state = recordGamePlayed('chess', false, day1);
    state = recordGamePlayed('uno', true, day1);
    for (let i = 0; i < 5; i++) {
      state = recordReactionSent(day1);
    }

    // All 3 daily quests should now be complete and claimable
    expect(getUnclaimedQuestCount(state)).toBe(3);

    const firstQuest = state.dailyQuests[0];
    const claim1 = claimDailyQuest(firstQuest.id, day1);
    expect(claim1.claimed).toBe(true);
    expect(claim1.rewardXp).toBe(firstQuest.rewardXp);
    expect(claim1.state.xp).toBe(state.xp + firstQuest.rewardXp);
    expect(getUnclaimedQuestCount(claim1.state)).toBe(2);

    // Claiming the same quest a second time MUST be a safe no-op
    const claimAgain = claimDailyQuest(firstQuest.id, day1);
    expect(claimAgain.claimed).toBe(false);
    expect(claimAgain.rewardXp).toBe(0);
    expect(claimAgain.state.xp).toBe(claim1.state.xp);

    const afterCup = recordTournamentWon(day1);
    expect(afterCup.totalTournamentsWon).toBe(1);
    expect(afterCup.xp).toBe(claim1.state.xp + 80);
  });

  it('increments streak on consecutive days, resets on missed day, and rolls over daily quests cleanly', () => {
    recordGamePlayed('caro', true, day1);
    const s2 = recordGamePlayed('oanquan', true, day2);
    expect(s2.streakDays).toBe(2);
    expect(s2.dailyDate).toBe('2026-05-11');
    expect(s2.dailyUniqueGames).toEqual(['oanquan']);
    expect(s2.dailyQuests.every((q) => !q.claimed)).toBe(true);

    // Skipping day 3 resets streak back to 1 on day 4 while keeping XP & totals
    const xpBeforeDay4 = s2.xp;
    const loadedDay4 = loadCoupleProgress(day4);
    expect(loadedDay4.dailyDate).toBe('2026-05-13');
    expect(loadedDay4.xp).toBe(xpBeforeDay4);

    const s4 = recordGamePlayed('hangman', false, day4);
    expect(s4.streakDays).toBe(1);
    expect(s4.totalMatches).toBe(3);
  });
});
