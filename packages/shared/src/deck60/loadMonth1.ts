import { MONTH1_DAYS_1_TO_15 } from './month1Days1to15.js';
import { MONTH1_DAYS_16_TO_30 } from './month1Days16to30.js';
import type { DayDeck } from './types.js';

/**
 * Granular Month 1 slice loader (Days 1..30).
 * Intentionally imports ZERO Month 2, Situations, or Checkpoints data.
 */
export const MONTH1_DAYS: readonly DayDeck[] = [
  ...MONTH1_DAYS_1_TO_15,
  ...MONTH1_DAYS_16_TO_30,
];

let month1ByDayCache: Map<number, DayDeck> | null = null;

function getMonth1ByDayMap(): Map<number, DayDeck> {
  if (!month1ByDayCache) {
    month1ByDayCache = new Map<number, DayDeck>(MONTH1_DAYS.map((deck) => [deck.day, deck]));
  }
  return month1ByDayCache;
}

export function getMonth1DayDeck(day: number): DayDeck {
  const safeDay = Number.isFinite(day) ? Math.max(1, Math.min(30, Math.round(day))) : 1;
  return getMonth1ByDayMap().get(safeDay) ?? MONTH1_DAYS[0];
}
