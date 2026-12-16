import { describe, expect, it } from 'vitest';
import { COUPLE_GAMES } from '@couple-games/shared';
import {
  BUCKET_CATEGORIES,
  DEFAULT_BUCKET_ITEMS,
} from '../bucketListStore';
import {
  CUSTOM_EMOJI_CHOICES,
  DARE_PACKS,
  DEFAULT_CUSTOM_DARES,
  PRESET_DARE_SLICES,
} from '../dares';
import {
  DATE_NIGHT_MOODS,
  DATE_NIGHT_PLANS,
} from '../dateNightData';
import { COUPLE_FORTUNE_SLIPS } from '../fortuneStore';
import { DAILY_SWEET_PROMPTS } from '../loveMemory';

function normalizeKey(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function findStrictTofu(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x1f000 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      hits.push(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return hits;
}

const VALID_GAME_IDS = new Set<string>(COUPLE_GAMES.map((g) => g.id));

describe('Permanent Romantic Couple Copy & Cross-Reference CI Guard', () => {
  it('1. DAILY_SWEET_PROMPTS (loveMemory.ts) >= 40 unique heartwarming Vietnamese prompts, 0 stale counts, strict tofu=0', () => {
    expect(DAILY_SWEET_PROMPTS.length).toBeGreaterThanOrEqual(40);

    const seen = new Set<string>();
    const tofuHits: string[] = [];

    for (let i = 0; i < DAILY_SWEET_PROMPTS.length; i++) {
      const prompt = DAILY_SWEET_PROMPTS[i];
      const norm = normalizeKey(prompt);
      expect(seen.has(norm), `Duplicate sweet prompt #${i}: ${prompt}`).toBe(false);
      seen.add(norm);

      expect(prompt.trim().length).toBeGreaterThanOrEqual(18);
      expect(prompt).not.toMatch(/\b12 trò\b|\b50 trò\b/i);

      for (const hit of findStrictTofu(prompt)) {
        tofuHits.push(`prompt_${i}:${hit}`);
      }
    }

    expect(tofuHits).toEqual([]);
  });

  it('2. PRESET_DARE_SLICES & DEFAULT_CUSTOM_DARES (dares.ts) >= 32 unique curated dares, strict tofu=0', () => {
    const allPresetSlices = [
      ...PRESET_DARE_SLICES.romantic,
      ...PRESET_DARE_SLICES.funny,
      ...PRESET_DARE_SLICES.food,
    ];
    expect(allPresetSlices.length).toBeGreaterThanOrEqual(32);

    const seenIds = new Set<string>();
    const seenTexts = new Set<string>();
    const tofuHits: string[] = [];

    for (const slice of [...allPresetSlices, ...DEFAULT_CUSTOM_DARES]) {
      const normId = normalizeKey(slice.id);
      const normText = normalizeKey(slice.text);
      expect(seenIds.has(normId), `Duplicate dare id: ${slice.id}`).toBe(false);
      expect(seenTexts.has(normText), `Duplicate dare text: ${slice.text}`).toBe(false);
      seenIds.add(normId);
      seenTexts.add(normText);

      expect(slice.text.trim().length).toBeGreaterThan(3);
      expect(slice.emoji.trim().length).toBeGreaterThan(0);

      for (const hit of findStrictTofu(`${slice.emoji} ${slice.text}`)) {
        tofuHits.push(`${slice.id}:${hit}`);
      }
    }

    for (const pack of DARE_PACKS) {
      for (const hit of findStrictTofu(`${pack.emoji} ${pack.label} ${pack.shortLabel} ${pack.description}`)) {
        tofuHits.push(`pack_${pack.id}:${hit}`);
      }
    }
    for (const emoji of CUSTOM_EMOJI_CHOICES) {
      for (const hit of findStrictTofu(emoji)) {
        tofuHits.push(`emoji_${emoji}:${hit}`);
      }
    }

    expect(tofuHits).toEqual([]);
  });

  it('3. DATE_NIGHT_PLANS (dateNightData.ts) has 18 unique BO3 plans with 100% valid GameIds and strict tofu=0', () => {
    expect(DATE_NIGHT_MOODS).toHaveLength(4);
    expect(DATE_NIGHT_PLANS).toHaveLength(18);

    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    const tofuHits: string[] = [];

    for (const mood of DATE_NIGHT_MOODS) {
      for (const hit of findStrictTofu(`${mood.emoji} ${mood.label} ${mood.description}`)) {
        tofuHits.push(`mood_${mood.id}:${hit}`);
      }
    }

    for (const plan of DATE_NIGHT_PLANS) {
      const normId = normalizeKey(plan.id);
      const normTitle = normalizeKey(plan.title);
      expect(seenIds.has(normId), `Duplicate date plan id: ${plan.id}`).toBe(false);
      expect(seenTitles.has(normTitle), `Duplicate date plan title: ${plan.title}`).toBe(false);
      seenIds.add(normId);
      seenTitles.add(normTitle);

      expect(plan.gameIds).toHaveLength(3);
      expect(new Set(plan.gameIds).size, `Duplicate gameIds inside plan ${plan.id}`).toBe(3);
      for (const gid of plan.gameIds) {
        expect(VALID_GAME_IDS.has(gid), `Invalid GameId "${gid}" in date plan "${plan.id}"`).toBe(true);
      }

      expect(plan.subtitle.trim().length).toBeGreaterThan(8);
      expect(plan.snackIdea.trim().length).toBeGreaterThan(4);
      expect(plan.drinkIdea.trim().length).toBeGreaterThan(4);
      expect(plan.stakeDare.trim().length).toBeGreaterThan(8);
      expect(plan.vibeTip.trim().length).toBeGreaterThan(8);

      const combined = `${plan.emoji} ${plan.title} ${plan.subtitle} ${plan.snackIdea} ${plan.drinkIdea} ${plan.stakeDare} ${plan.vibeTip}`;
      for (const hit of findStrictTofu(combined)) {
        tofuHits.push(`${plan.id}:${hit}`);
      }
    }

    expect(tofuHits).toEqual([]);
  });

  it('4. COUPLE_FORTUNE_SLIPS (fortuneStore.ts) has 36 unique poetic slips with 36 valid GameIds and strict tofu=0', () => {
    expect(COUPLE_FORTUNE_SLIPS).toHaveLength(36);

    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    const seenVerses = new Set<string>();
    const seenNumbers = new Set<number>();
    const tofuHits: string[] = [];

    for (const slip of COUPLE_FORTUNE_SLIPS) {
      expect(seenIds.has(slip.id), `Duplicate fortune id: ${slip.id}`).toBe(false);
      expect(seenNumbers.has(slip.number), `Duplicate fortune number: ${slip.number}`).toBe(false);
      expect(seenTitles.has(normalizeKey(slip.title)), `Duplicate fortune title: ${slip.title}`).toBe(false);
      expect(seenVerses.has(normalizeKey(slip.verse)), `Duplicate fortune verse: ${slip.verse}`).toBe(false);

      seenIds.add(slip.id);
      seenNumbers.add(slip.number);
      seenTitles.add(normalizeKey(slip.title));
      seenVerses.add(normalizeKey(slip.verse));

      expect(VALID_GAME_IDS.has(slip.luckyGameId), `Invalid luckyGameId "${slip.luckyGameId}" in ${slip.id}`).toBe(true);
      expect(slip.luckyColorHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(slip.verse.trim().length).toBeGreaterThan(12);
      expect(slip.advice.trim().length).toBeGreaterThan(12);

      const combined = `${slip.emoji} ${slip.tierLabel} ${slip.title} ${slip.verse} ${slip.advice} ${slip.luckyColor}`;
      for (const hit of findStrictTofu(combined)) {
        tofuHits.push(`${slip.id}:${hit}`);
      }
    }

    expect(tofuHits).toEqual([]);
  });

  it('5. DEFAULT_BUCKET_ITEMS (bucketListStore.ts) has 20 unique dreams (5 per category) and strict tofu=0', () => {
    expect(DEFAULT_BUCKET_ITEMS).toHaveLength(20);
    expect(BUCKET_CATEGORIES).toHaveLength(4);

    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    const byCategory = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const cat of BUCKET_CATEGORIES) {
      for (const hit of findStrictTofu(`${cat.emoji} ${cat.label}`)) {
        tofuHits.push(`cat_${cat.id}:${hit}`);
      }
    }

    for (const item of DEFAULT_BUCKET_ITEMS) {
      const normId = normalizeKey(item.id);
      const normTitle = normalizeKey(item.title);
      expect(seenIds.has(normId), `Duplicate bucket id: ${item.id}`).toBe(false);
      expect(seenTitles.has(normTitle), `Duplicate bucket title: ${item.title}`).toBe(false);
      seenIds.add(normId);
      seenTitles.add(normTitle);

      expect(item.title.trim().length).toBeGreaterThan(8);
      expect(item.emoji.trim().length).toBeGreaterThan(0);
      byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + 1);

      for (const hit of findStrictTofu(`${item.emoji} ${item.title}`)) {
        tofuHits.push(`${item.id}:${hit}`);
      }
    }

    for (const cat of BUCKET_CATEGORIES) {
      expect(byCategory.get(cat.id)).toBe(5);
    }
    expect(tofuHits).toEqual([]);
  });
});
