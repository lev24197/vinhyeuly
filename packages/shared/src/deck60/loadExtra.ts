import { REAL_LIFE_SITUATIONS } from './situations.js';
import { MONTH_CAPSTONES, WEEKLY_CHECKPOINTS } from './weeklyCheckpoints.js';
import type { DayDeck } from './types.js';

/**
 * Granular Extra slice loader (20 Real-Life Situations, 8 Weekly Checkpoints, 2 Month Capstones).
 * Intentionally imports ZERO Month 1 or Month 2 daily lesson decks.
 */
export { REAL_LIFE_SITUATIONS, WEEKLY_CHECKPOINTS, MONTH_CAPSTONES };

let situationByDayCache: Map<number, DayDeck> | null = null;
let checkpointByWeekCache: Map<number, DayDeck> | null = null;
let checkpointByDayCache: Map<number, DayDeck> | null = null;
let capstoneByMonthCache: Map<number, DayDeck> | null = null;
let capstoneByWeekCache: Map<number, DayDeck> | null = null;
let capstoneByDayCache: Map<number, DayDeck> | null = null;

function getSituationByDayMap(): Map<number, DayDeck> {
  if (!situationByDayCache) {
    situationByDayCache = new Map<number, DayDeck>(REAL_LIFE_SITUATIONS.map((deck) => [deck.day, deck]));
  }
  return situationByDayCache;
}

function getCheckpointByWeekMap(): Map<number, DayDeck> {
  if (!checkpointByWeekCache) {
    checkpointByWeekCache = new Map<number, DayDeck>(WEEKLY_CHECKPOINTS.map((deck) => [deck.week, deck]));
  }
  return checkpointByWeekCache;
}

function getCheckpointByDayMap(): Map<number, DayDeck> {
  if (!checkpointByDayCache) {
    checkpointByDayCache = new Map<number, DayDeck>(WEEKLY_CHECKPOINTS.map((deck) => [deck.day, deck]));
  }
  return checkpointByDayCache;
}

function getCapstoneByMonthMap(): Map<number, DayDeck> {
  if (!capstoneByMonthCache) {
    capstoneByMonthCache = new Map<number, DayDeck>(MONTH_CAPSTONES.map((deck) => [deck.month, deck]));
  }
  return capstoneByMonthCache;
}

function getCapstoneByWeekMap(): Map<number, DayDeck> {
  if (!capstoneByWeekCache) {
    capstoneByWeekCache = new Map<number, DayDeck>(MONTH_CAPSTONES.map((deck) => [deck.week, deck]));
  }
  return capstoneByWeekCache;
}

function getCapstoneByDayMap(): Map<number, DayDeck> {
  if (!capstoneByDayCache) {
    capstoneByDayCache = new Map<number, DayDeck>(MONTH_CAPSTONES.map((deck) => [deck.day, deck]));
  }
  return capstoneByDayCache;
}

export function getSituationDeck(id: number | string): DayDeck | undefined {
  if (typeof id === 'number' && Number.isInteger(id)) {
    const map = getSituationByDayMap();
    if (map.has(id)) return map.get(id);
    if (id >= 1 && id <= REAL_LIFE_SITUATIONS.length) {
      return REAL_LIFE_SITUATIONS[id - 1];
    }
    return undefined;
  }
  if (typeof id === 'string') {
    const trimmed = id.trim();
    if (!trimmed) return undefined;
    const digits = trimmed.replace(/^s/i, '');
    if (/^\d+$/.test(digits)) {
      return getSituationDeck(Number(digits));
    }
    return REAL_LIFE_SITUATIONS.find((deck) =>
      deck.cards.some((c) => c.id === trimmed || c.id.startsWith(`${trimmed}-`))
    );
  }
  return undefined;
}

export function getMonthCapstone(monthOrDay: number): DayDeck | undefined {
  if (!Number.isInteger(monthOrDay)) return undefined;
  return (
    getCapstoneByMonthMap().get(monthOrDay) ??
    getCapstoneByWeekMap().get(monthOrDay) ??
    getCapstoneByDayMap().get(monthOrDay)
  );
}

export function getWeeklyCheckpoint(week: number): DayDeck | undefined {
  if (!Number.isInteger(week)) return undefined;
  return (
    getCheckpointByWeekMap().get(week) ??
    getCheckpointByDayMap().get(week) ??
    getCapstoneByWeekMap().get(week) ??
    getCapstoneByDayMap().get(week)
  );
}

export function getExtraDeckByDay(day: number): DayDeck | undefined {
  if (!Number.isInteger(day)) return undefined;
  return (
    getSituationByDayMap().get(day) ??
    getCheckpointByDayMap().get(day) ??
    getCapstoneByDayMap().get(day)
  );
}
