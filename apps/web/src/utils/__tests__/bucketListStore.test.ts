import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BUCKET_REWARD_TREATS,
  BUCKET_REWARD_XP,
  DEFAULT_BUCKET_ITEMS,
  addCustomBucketItem,
  loadBucketList,
  removeBucketItem,
  toggleBucketItem,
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

  it('loads 12 curated default goals across all 4 categories and awards XP + Pet Treats once per goal', () => {
    const initial = loadBucketList();
    expect(initial).toHaveLength(12);
    expect(DEFAULT_BUCKET_ITEMS.length).toBe(12);
    expect(new Set(initial.map((i) => i.category))).toEqual(
      new Set(['travel', 'food', 'romance', 'fun']),
    );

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

  it('supports adding custom couple goals and deleting items cleanly', () => {
    const added = addCustomBucketItem('Cùng ngắm pháo hoa giao thừa ở Đà Nẵng', 'travel', '🎆');
    expect(added).not.toBeNull();
    expect(added?.isCustom).toBe(true);

    const afterAdd = loadBucketList();
    expect(afterAdd).toHaveLength(13);
    expect(afterAdd[0].title).toBe('Cùng ngắm pháo hoa giao thừa ở Đà Nẵng');

    if (added) {
      const afterRemove = removeBucketItem(added.id);
      expect(afterRemove).toHaveLength(12);
    }
  });
});
