import { beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_CUSTOM_DARE_ITEMS,
  addCustomDare,
  loadCustomDares,
  removeCustomDare,
  resetCustomDares,
  toCustomDareSlices,
} from '../customDareStore';

describe('customDareStore', () => {
  beforeEach(() => {
    resetCustomDares();
  });

  it('adds, persists, converts to wheel slices, and removes custom dares', () => {
    expect(loadCustomDares()).toEqual([]);

    const emptyRes = addCustomDare('   ');
    expect(emptyRes.ok).toBe(false);

    const first = addCustomDare('Khao trà đào cam sả', 'food');
    expect(first.ok).toBe(true);
    expect(first.item?.emoji).toBe('🍜');
    expect(first.item?.category).toBe('food');

    const second = addCustomDare('Massage vai 10 phút', 'romantic', '💖');
    expect(second.ok).toBe(true);
    expect(second.items.length).toBe(2);

    const loaded = loadCustomDares();
    expect(loaded.length).toBe(2);
    expect(toCustomDareSlices(loaded).map((s) => s.text)).toEqual([
      'Massage vai 10 phút',
      'Khao trà đào cam sả',
    ]);

    const del = removeCustomDare(first.item!.id);
    expect(del.ok).toBe(true);
    expect(del.items.length).toBe(1);
    expect(removeCustomDare('missing_id').ok).toBe(false);
  });

  it('enforces max custom dare cap and resets cleanly', () => {
    for (let i = 0; i < MAX_CUSTOM_DARE_ITEMS; i++) {
      const res = addCustomDare(`Thử thách #${i + 1}`, 'funny');
      expect(res.ok).toBe(true);
    }
    const overflow = addCustomDare('Vượt giới hạn', 'reward');
    expect(overflow.ok).toBe(false);
    expect(loadCustomDares().length).toBe(MAX_CUSTOM_DARE_ITEMS);

    expect(resetCustomDares()).toEqual([]);
    expect(loadCustomDares()).toEqual([]);
  });
});
