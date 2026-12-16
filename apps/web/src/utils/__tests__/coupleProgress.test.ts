import { beforeEach, describe, expect, it } from 'vitest';
import type { GameCategory } from '@couple-games/shared';
import {
  DAILY_QUEST_POOL,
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

  it('exposes an enriched 14-template quest pool spanning all 5 game categories with zero tofu emojis', () => {
    expect(DAILY_QUEST_POOL).toHaveLength(14);
    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    const coveredCategories = new Set<GameCategory>();

    for (const tpl of DAILY_QUEST_POOL) {
      expect(seenIds.has(tpl.id)).toBe(false);
      expect(seenTitles.has(tpl.title)).toBe(false);
      seenIds.add(tpl.id);
      seenTitles.add(tpl.title);

      if (tpl.kind === 'play_category') {
        expect(tpl.category).toBeDefined();
        if (tpl.category) coveredCategories.add(tpl.category);
      }

      for (const ch of `${tpl.emoji}${tpl.title}${tpl.description}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f0ce).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
    }

    expect(coveredCategories).toEqual(new Set(['card', 'board', 'folk', 'arcade', 'couple']));

    // Across 60 consecutive dates, all 5 game categories appear in generated daily quests
    const seenGeneratedCategories = new Set<GameCategory>();
    for (let day = 1; day <= 60; day++) {
      const d = new Date(2026, 4, day);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const quests = generateDailyQuests(dateKey);
      expect(quests).toHaveLength(3);
      expect(new Set(quests.map((q) => q.kind)).size).toBe(3);
      for (const q of quests) {
        if (q.kind === 'play_category' && q.category) {
          seenGeneratedCategories.add(q.category);
        }
      }
    }
    expect(seenGeneratedCategories).toEqual(new Set(['card', 'board', 'folk', 'arcade', 'couple']));
  });

  it('generates 3 deterministic distinct-kind daily quests per date', () => {
    const qA = generateDailyQuests('2026-05-10');
    const qB = generateDailyQuests('2026-05-10');
    const qNext = generateDailyQuests('2026-05-11');

    expect(qA).toHaveLength(3);
    expect(qA).toEqual(qB);
    expect(new Set(qA.map((q) => q.kind)).size).toBe(3);
    expect(qNext).toHaveLength(3);
    expect(qNext.map((q) => q.id)).not.toEqual(qA.map((q) => q.id));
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

    // Play games covering all 5 categories so any rolled play_category / try_unique / win_match quest completes
    state = recordGamePlayed('chess', false, day1);
    state = recordGamePlayed('uno', true, day1);
    state = recordGamePlayed('oanquan', false, day1);
    state = recordGamePlayed('airhockey', false, day1);
    state = recordGamePlayed('lanternsky', true, day1);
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

  it('advances play_category quests strictly when a matching GameCategory game is played', () => {
    const sampleByCategory: Record<GameCategory, string> = {
      card: 'spades',
      board: 'caro',
      folk: 'vietriddles',
      arcade: 'crossyroad',
      couple: 'lanternsky',
    };

    for (const targetCategory of ['card', 'board', 'folk', 'arcade', 'couple'] as const) {
      // Find a real date whose deterministic daily quests include this category
      let matchingDate: Date | null = null;
      let matchingQuestId = '';
      let expectedRewardXp = 0;
      for (let offset = 0; offset < 120; offset++) {
        const candidate = new Date(2026, 4, 1 + offset, 12, 0, 0);
        const dateKey = `${candidate.getFullYear()}-${String(candidate.getMonth() + 1).padStart(2, '0')}-${String(candidate.getDate()).padStart(2, '0')}`;
        const found = generateDailyQuests(dateKey).find(
          (q) => q.kind === 'play_category' && q.category === targetCategory,
        );
        if (found) {
          matchingDate = candidate;
          matchingQuestId = found.id;
          expectedRewardXp = found.rewardXp;
          break;
        }
      }
      expect(matchingDate, `Expected a daily quest for category ${targetCategory}`).not.toBeNull();
      if (!matchingDate) continue;

      resetCoupleProgress(matchingDate);

      // Playing a different category must NOT advance the category quest
      const wrongCategory: GameCategory = targetCategory === 'card' ? 'board' : 'card';
      const afterWrong = recordGamePlayed(sampleByCategory[wrongCategory], false, matchingDate);
      const questAfterWrong = afterWrong.dailyQuests.find((q) => q.id === matchingQuestId);
      expect(questAfterWrong?.progress).toBe(0);

      // Playing a matching category MUST complete the category quest
      const afterMatch = recordGamePlayed(sampleByCategory[targetCategory], false, matchingDate);
      const questAfterMatch = afterMatch.dailyQuests.find((q) => q.id === matchingQuestId);
      expect(questAfterMatch?.progress).toBe(1);

      const claimed = claimDailyQuest(matchingQuestId, matchingDate);
      expect(claimed.claimed).toBe(true);
      expect(claimed.rewardXp).toBe(expectedRewardXp);
    }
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
