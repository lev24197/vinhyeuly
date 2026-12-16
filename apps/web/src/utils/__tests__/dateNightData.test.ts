import { describe, expect, it } from 'vitest';
import { ALL_GAME_IDS } from '@couple-games/shared';
import {
  DATE_NIGHT_MOODS,
  DATE_NIGHT_PLANS,
  getDateNightPlansByMood,
  pickRandomDateNightPlan,
} from '../dateNightData';

describe('dateNightData curated couple playlists', () => {
  it('provides 18 unique curated 3-game date-night plans across all 4 moods with valid GameIds and zero strict tofu emojis', () => {
    expect(DATE_NIGHT_MOODS).toHaveLength(4);
    expect(DATE_NIGHT_PLANS).toHaveLength(18);

    const validGameIds = new Set<string>(ALL_GAME_IDS);
    const seenIds = new Set<string>();

    for (const mood of DATE_NIGHT_MOODS) {
      const moodPlans = getDateNightPlansByMood(mood.id);
      expect(moodPlans.length).toBeGreaterThanOrEqual(4);
      for (const ch of `${mood.emoji} ${mood.label} ${mood.description}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f09f).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
    }

    for (const plan of DATE_NIGHT_PLANS) {
      expect(seenIds.has(plan.id)).toBe(false);
      seenIds.add(plan.id);
      expect(plan.gameIds).toHaveLength(3);
      expect(new Set(plan.gameIds).size).toBe(3);

      for (const gid of plan.gameIds) {
        expect(validGameIds.has(gid)).toBe(true);
      }

      const allText = `${plan.emoji} ${plan.title} ${plan.subtitle} ${plan.snackIdea} ${plan.drinkIdea} ${plan.stakeDare} ${plan.vibeTip}`;
      for (const ch of allText) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f09f).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
    }
  });

  it('picks non-repeating plans cleanly within a mood', () => {
    const romPlans = getDateNightPlansByMood('romantic');
    const first = romPlans[0];
    const next = pickRandomDateNightPlan('romantic', first.id, () => 0.1);
    expect(next.mood).toBe('romantic');
    expect(next.id).not.toBe(first.id);
  });
});
