import { beforeEach, describe, expect, it } from 'vitest';
import { COUPLE_GAMES } from '@couple-games/shared';
import {
  COUPLE_FORTUNE_SLIPS,
  FORTUNE_REWARD_TREATS,
  FORTUNE_REWARD_XP,
  FORTUNE_STORAGE_KEY,
  drawTodayFortune,
  getTodayKey,
  loadDailyFortune,
} from '../fortuneStore';
import { loadCouplePet } from '../couplePetStore';
import { loadCoupleProgress } from '../coupleProgress';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) ?? null) : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

function findHighUnicodeTofu(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x1f000 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      hits.push(`U+${cp.toString(16).toUpperCase()}`);
    }
  }
  return hits;
}

describe('Daily Lucky Couple Fortune Store', () => {
  beforeEach(() => {
    const mem = new MemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: mem,
      configurable: true,
      writable: true,
    });
  });

  it('defines 36 unique Vietnamese couple fortune slips with valid GameIds and zero tofu emojis', () => {
    expect(COUPLE_FORTUNE_SLIPS).toHaveLength(36);
    const validIds = new Set(COUPLE_GAMES.map((g) => g.id));
    const seenIds = new Set<string>();
    const seenNumbers = new Set<number>();
    const seenTitles = new Set<string>();
    const seenGames = new Set<string>();

    for (const slip of COUPLE_FORTUNE_SLIPS) {
      expect(seenIds.has(slip.id)).toBe(false);
      expect(seenNumbers.has(slip.number)).toBe(false);
      expect(seenTitles.has(slip.title)).toBe(false);
      seenIds.add(slip.id);
      seenNumbers.add(slip.number);
      seenTitles.add(slip.title);
      seenGames.add(slip.luckyGameId);

      expect(validIds.has(slip.luckyGameId), `Invalid luckyGameId ${slip.luckyGameId}`).toBe(true);
      expect(slip.title.trim().length).toBeGreaterThan(3);
      expect(slip.verse.trim().length).toBeGreaterThan(10);
      expect(slip.advice.trim().length).toBeGreaterThan(10);

      const combined = `${slip.emoji} ${slip.tierLabel} ${slip.title} ${slip.verse} ${slip.advice} ${slip.luckyColor}`;
      expect(findHighUnicodeTofu(combined), `Tofu found in ${slip.id}`).toEqual([]);
    }

    expect(seenGames.size).toBe(36);
    expect(seenGames.has('lanternsky')).toBe(true);
    expect(seenGames.has('crossyroad')).toBe(true);
    expect(seenGames.has('cribbage')).toBe(true);
    expect(seenGames.has('mahjongsol')).toBe(true);
  });

  it('awards +20 Love XP and +2 pet treats once per day, enforces same-day anti-farm lock, and resets next day', () => {
    const day1 = new Date(2026, 11, 17, 10, 0, 0);
    const day2 = new Date(2026, 11, 18, 9, 30, 0);

    expect(getTodayKey(day1)).toBe('2026-12-17');
    expect(getTodayKey(day2)).toBe('2026-12-18');

    const initialState = loadDailyFortune(day1);
    expect(initialState.hasDrawnToday).toBe(false);
    expect(initialState.todaySlip).toBeNull();
    expect(initialState.totalDraws).toBe(0);

    const xpBefore = loadCoupleProgress(day1).xp;
    const treatsBefore = loadCouplePet().treats;

    // First draw on Day 1 awards real XP + pet treats
    const first = drawTodayFortune(day1, () => 0.25);
    expect(first.drawn).toBe(true);
    expect(first.xpAwarded).toBe(FORTUNE_REWARD_XP);
    expect(first.treatsAwarded).toBe(FORTUNE_REWARD_TREATS);
    expect(first.state.hasDrawnToday).toBe(true);
    expect(first.state.todaySlip?.id).toBe(first.slip.id);
    expect(first.state.totalDraws).toBe(1);
    expect(localStorage.getItem(FORTUNE_STORAGE_KEY)).toContain(first.slip.id);

    expect(loadCoupleProgress(day1).xp).toBe(xpBefore + 20);
    expect(loadCouplePet().treats).toBe(treatsBefore + 2);

    // Same-day repeat draw is strictly locked (anti-farming)
    const repeat = drawTodayFortune(day1, () => 0.85);
    expect(repeat.drawn).toBe(false);
    expect(repeat.xpAwarded).toBe(0);
    expect(repeat.treatsAwarded).toBe(0);
    expect(repeat.slip.id).toBe(first.slip.id);
    expect(repeat.state.totalDraws).toBe(1);
    expect(loadCoupleProgress(day1).xp).toBe(xpBefore + 20);
    expect(loadCouplePet().treats).toBe(treatsBefore + 2);

    // Next calendar day unlocks a fresh draw and awards another +20 XP & +2 treats
    const nextDayBefore = loadDailyFortune(day2);
    expect(nextDayBefore.hasDrawnToday).toBe(false);
    expect(nextDayBefore.todaySlip).toBeNull();

    const second = drawTodayFortune(day2, () => 0.25);
    expect(second.drawn).toBe(true);
    expect(second.xpAwarded).toBe(20);
    expect(second.treatsAwarded).toBe(2);
    expect(second.slip.id).not.toBe(first.slip.id);
    expect(second.state.totalDraws).toBe(2);
    expect(loadCoupleProgress(day2).xp).toBe(xpBefore + 40);
    expect(loadCouplePet().treats).toBe(treatsBefore + 4);
  });
});
