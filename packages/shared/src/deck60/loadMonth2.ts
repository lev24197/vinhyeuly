import { MONTH2_DAYS_31_TO_45 } from './month2Days31to45.js';
import { MONTH2_DAYS_46_TO_60 } from './month2Days46to60.js';
import type { DayDeck } from './types.js';

/**
 * Granular Month 2 slice loader (Days 31..60).
 * Intentionally imports ZERO Month 1, Situations, or Checkpoints data.
 */
export const MONTH2_DAYS: readonly DayDeck[] = [
  ...MONTH2_DAYS_31_TO_45,
  ...MONTH2_DAYS_46_TO_60,
];

let month2ByDayCache: Map<number, DayDeck> | null = null;

function getMonth2ByDayMap(): Map<number, DayDeck> {
  if (!month2ByDayCache) {
    month2ByDayCache = new Map<number, DayDeck>(MONTH2_DAYS.map((deck) => [deck.day, deck]));
  }
  return month2ByDayCache;
}

export function getMonth2DayDeck(day: number): DayDeck {
  const safeDay = Number.isFinite(day) ? Math.max(31, Math.min(60, Math.round(day))) : 31;
  return getMonth2ByDayMap().get(safeDay) ?? MONTH2_DAYS[0];
}
