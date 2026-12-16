import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BUCKET_LIST_STORAGE_KEY,
  BUCKET_REWARD_TREATS,
  BUCKET_REWARD_XP,
  DEFAULT_BUCKET_ITEMS,
  addCustomBucketItem,
  loadBucketList,
  removeBucketItem,
  resetBucketList,
  toggleBucketItem,
  type BucketCategory,
} from '../bucketListStore';
import { loadCouplePet } from '../couplePetStore';
import { loadCoupleProgress } from '../coupleProgress';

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

describe('bucketListStore (Couple Bucket List + Rewards)', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('loads 20 curated default goals (5 per category) and awards XP + Pet Treats once per goal', () => {
    const initial = loadBucketList();
    expect(initial).toHaveLength(20);
    expect(DEFAULT_BUCKET_ITEMS.length).toBe(20);

    const byCategory = new Map<BucketCategory, number>();
    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    for (const item of initial) {
      expect(seenIds.has(item.id)).toBe(false);
      expect(seenTitles.has(item.title)).toBe(false);
      seenIds.add(item.id);
      seenTitles.add(item.title);
      byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + 1);
      for (const ch of `${item.emoji}${item.title}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
    }
    expect(byCategory.get('travel')).toBe(5);
    expect(byCategory.get('food')).toBe(5);
    expect(byCategory.get('romance')).toBe(5);
    expect(byCategory.get('fun')).toBe(5);

    const beforeXp = loadCoupleProgress().xp;
    const beforeTreats = loadCouplePet().treats;

    // First completion awards +25 Love XP & +2 Pet Treats
    const first = toggleBucketItem('travel_dalat');
    expect(first.rewardAwarded).toBe(true);
    expect(first.xpAwarded).toBe(BUCKET_REWARD_XP);
    expect(first.treatsAwarded).toBe(BUCKET_REWARD_TREATS);
    expect(first.item?.completed).toBe(true);
    expect(first.item?.rewardClaimed).toBe(true);
    expect(loadCoupleProgress().xp).toBe(beforeXp + BUCKET_REWARD_XP);
    expect(loadCouplePet().treats).toBe(beforeTreats + BUCKET_REWARD_TREATS);

    // Unchecking & re-checking must NEVER double-farm rewards
    const unchecked = toggleBucketItem('travel_dalat');
    expect(unchecked.item?.completed).toBe(false);
    expect(unchecked.rewardAwarded).toBe(false);

    const rechecked = toggleBucketItem('travel_dalat');
    expect(rechecked.item?.completed).toBe(true);
    expect(rechecked.rewardAwarded).toBe(false);
    expect(loadCoupleProgress().xp).toBe(beforeXp + BUCKET_REWARD_XP);
    expect(loadCouplePet().treats).toBe(beforeTreats + BUCKET_REWARD_TREATS);
  });

  it('supports adding custom couple goals, deleting custom/default items, and resetting cleanly', () => {
    const added = addCustomBucketItem('Cùng ngắm pháo hoa giao thừa ở Đà Nẵng', 'travel', '🎆');
    expect(added).not.toBeNull();
    expect(added?.isCustom).toBe(true);

    const afterAdd = loadBucketList();
    expect(afterAdd).toHaveLength(21);
    expect(afterAdd[0].title).toBe('Cùng ngắm pháo hoa giao thừa ở Đà Nẵng');

    if (added) {
      const afterRemove = removeBucketItem(added.id);
      expect(afterRemove).toHaveLength(20);
    }

    // Deleting a default goal must stay deleted on subsequent loads until reset
    const afterRemoveDefault = removeBucketItem('travel_hoian');
    expect(afterRemoveDefault).toHaveLength(19);
    expect(loadBucketList().some((item) => item.id === 'travel_hoian')).toBe(false);

    const restored = resetBucketList();
    expect(restored).toHaveLength(20);
    expect(restored.some((item) => item.id === 'travel_hoian')).toBe(true);
  });

  it('seamlessly merges missing new default goals into legacy saved 12-item lists without resetting progress', () => {
    const legacyIds = new Set([
      'travel_dalat',
      'travel_beach',
      'travel_train',
      'food_candle',
      'food_street',
      'food_cake',
      'romance_photo',
      'romance_letter',
      'romance_stars',
      'fun_cinema',
      'fun_cup',
      'fun_picnic',
    ]);
    const legacySaved = [
      {
        id: 'custom_legacy_1',
        title: 'Đi Đà Nẵng ngắm cầu Rồng phun lửa',
        category: 'travel',
        emoji: '🔥',
        completed: true,
        completedAt: 1734000000000,
        rewardClaimed: true,
        isCustom: true,
      },
      ...DEFAULT_BUCKET_ITEMS.filter((i) => legacyIds.has(i.id)).map((item) =>
        item.id === 'travel_dalat' || item.id === 'food_candle'
          ? { ...item, completed: true, completedAt: 1734111111111, rewardClaimed: true }
          : { ...item },
      ),
    ];
    localStorage.setItem(BUCKET_LIST_STORAGE_KEY, JSON.stringify(legacySaved));

    const migrated = loadBucketList();
    expect(migrated).toHaveLength(21); // 1 custom + 12 legacy + 8 newly merged defaults
    expect(migrated[0].id).toBe('custom_legacy_1');
    expect(migrated[0].completed).toBe(true);

    const dalat = migrated.find((i) => i.id === 'travel_dalat');
    expect(dalat?.completed).toBe(true);
    expect(dalat?.rewardClaimed).toBe(true);
    expect(dalat?.completedAt).toBe(1734111111111);

    const candle = migrated.find((i) => i.id === 'food_candle');
    expect(candle?.completed).toBe(true);
    expect(candle?.rewardClaimed).toBe(true);

    for (const newId of [
      'travel_hoian',
      'travel_camp',
      'food_coffee',
      'food_hotpot',
      'romance_lantern',
      'romance_sunrise',
      'fun_bike',
      'fun_boardnight',
    ]) {
      const merged = migrated.find((i) => i.id === newId);
      expect(merged, `Expected merged default goal ${newId}`).toBeDefined();
      expect(merged?.completed).toBe(false);
    }
  });
});
