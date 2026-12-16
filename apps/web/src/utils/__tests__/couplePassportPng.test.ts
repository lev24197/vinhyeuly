import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_BUCKET_ITEMS, toggleBucketItem } from '../bucketListStore';
import { adoptCouplePet } from '../couplePetStore';
import { saveSelectedAvatarFrame } from '../avatarFrames';
import { saveLoveMemory } from '../loveMemory';
import { recordMatchResult, resetScoreboard } from '../scoreboard';
import {
  PASSPORT_HEIGHT,
  PASSPORT_STYLES,
  PASSPORT_WIDTH,
  collectCouplePassportData,
  formatPassportBadgeRatio,
  formatPassportDaysLabel,
} from '../couplePassportPng';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('couplePassportPng (1080x600 Couple Gaming Passport)', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    resetScoreboard();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('aggregates live couple stats, top 3 games, pet, bucket list & frame cleanly', () => {
    expect(PASSPORT_WIDTH).toBe(1080);
    expect(PASSPORT_HEIGHT).toBe(600);
    expect(PASSPORT_STYLES.map((s) => s.id)).toEqual(['peach', 'midnight', 'sunset']);

    saveLoveMemory({ partnerA: 'Vinh', partnerB: 'Ly', startDate: '2025-01-01' });
    saveSelectedAvatarFrame('gold');
    adoptCouplePet('mochi_cat', 'Mochi');
    toggleBucketItem('travel_dalat');

    const now = new Date(2026, 0, 1, 12, 0, 0); // 366 days inclusive
    ['chess', 'chess', 'minisoccer', 'wordle'].forEach((id, idx) => {
      recordMatchResult({
        matchKey: `pass_m_${idx}`,
        gameId: id,
        gameName: id === 'chess' ? 'Cờ Vua 3D' : id === 'minisoccer' ? 'Bóng Đá Mini' : 'Đoán Từ',
        winnerName: 'Vinh',
        winnerAvatarId: 'bear',
        participants: [
          { name: 'Vinh', avatarId: 'bear', isBot: false },
          { name: 'Ly', avatarId: 'bunny', isBot: false },
        ],
        summary: 'Win',
        timestamp: now.getTime() - idx * 1000,
      });
    });

    const data = collectCouplePassportData({
      playerName: 'Anh Vinh',
      avatarId: 'bear',
      style: 'midnight',
      now,
    });

    expect(data.partnerA).toBe('Anh Vinh');
    expect(data.partnerB).toBe('Ly');
    expect(data.daysTogether).toBe(366);
    expect(data.frameName).toBe('Khung Hoàng Kim');
    expect(data.totalMatches).toBe(4);
    expect(data.topGames).toHaveLength(3);
    expect(data.topGames[0].gameId).toBe('chess');
    expect(data.topGames[0].playCount).toBe(2);
    expect(data.petLabel).toContain('Mochi');
    expect(data.bucketCompleted).toBe(1);
    expect(data.bucketTotal).toBe(DEFAULT_BUCKET_ITEMS.length);
    expect(data.totalBadges).toBeGreaterThanOrEqual(100);
    expect(data.style).toBe('midnight');
  });

  it('formats days together and badge ratios safely across edge cases', () => {
    expect(formatPassportDaysLabel(null)).toContain('Đang viết tiếp');
    expect(formatPassportDaysLabel(100)).toContain('100');
    expect(formatPassportBadgeRatio(12, 100)).toBe('12/100');
    expect(formatPassportBadgeRatio(150, 100)).toBe('100/100');
  });
});
