import { useEffect, useState } from 'react';
import { awardPetTreats } from './couplePetStore';
import { COUPLE_PROGRESS_STORAGE_KEY, loadCoupleProgress } from './coupleProgress';

export const DAILY_CHECKIN_STORAGE_KEY = 'gg2d_daily_checkin_v1';
export const DAILY_CHECKIN_CHANGE_EVENT = 'gg2d-daily-checkin-change';
const PROGRESS_CHANGE_EVENT = 'gg2d-couple-progress-change';

export interface DailyCheckinReward {
  day: number; // 1..7
  emoji: string;
  title: string;
  treats: number;
  xp: number;
  isGrandChest?: boolean;
}

export const DAILY_CHECKIN_REWARDS: readonly DailyCheckinReward[] = [
  { day: 1, emoji: '🍪', title: 'Khởi đầu ngọt ngào', treats: 2, xp: 20 },
  { day: 2, emoji: '💕', title: 'Giữ lửa hẹn hò', treats: 2, xp: 30 },
  { day: 3, emoji: '🎁', title: 'Quà nhỏ bất ngờ', treats: 3, xp: 40 },
  { day: 4, emoji: '✨', title: 'Cặp đôi chăm chỉ', treats: 3, xp: 50 },
  { day: 5, emoji: '🌟', title: 'Đồng điệu tâm hồn', treats: 4, xp: 65 },
  { day: 6, emoji: '💖', title: 'Gần chạm đại tiệc', treats: 5, xp: 80 },
  {
    day: 7,
    emoji: '👑',
    title: 'Rương Đại Tiệc Tình Yêu',
    treats: 8,
    xp: 120,
    isGrandChest: true,
  },
] as const;

export interface DailyCheckinState {
  streak: number;
  /** Number of days claimed in current 7-day cycle (0..7). */
  cycleDay: number;
  lastClaimDate: string | null; // YYYY-MM-DD
  totalClaims: number;
  claimedDates: string[];
}

let memoryFallback: string | null = null;

function readStorage(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(DAILY_CHECKIN_STORAGE_KEY);
    }
  } catch {
    // fallback below
  }
  return memoryFallback;
}

function writeStorage(raw: string): void {
  memoryFallback = raw;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DAILY_CHECKIN_STORAGE_KEY, raw);
    }
  } catch {
    // ignore storage quota errors
  }
}

function broadcastChange(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(DAILY_CHECKIN_CHANGE_EVENT));
    }
  } catch {
    // ignore in non-browser environments
  }
}

function grantCoupleLoveXp(amount: number, now: Date): void {
  const delta = Math.max(0, Math.floor(amount));
  if (delta <= 0) return;
  try {
    const progress = loadCoupleProgress(now);
    const updated = { ...progress, xp: progress.xp + delta };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(COUPLE_PROGRESS_STORAGE_KEY, JSON.stringify(updated));
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(PROGRESS_CHANGE_EVENT));
    }
  } catch {
    // safe no-op in restricted runtimes
  }
}

export function formatLocalCheckinDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDateDiffDays(fromIso: string, toIso: string): number {
  const parse = (iso: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  };
  const a = parse(fromIso);
  const b = parse(toIso);
  if (a === null || b === null) return 999;
  return Math.round((b - a) / 86_400_000);
}

function createEmptyCheckinState(): DailyCheckinState {
  return {
    streak: 0,
    cycleDay: 0,
    lastClaimDate: null,
    totalClaims: 0,
    claimedDates: [],
  };
}

function saveDailyCheckin(state: DailyCheckinState): DailyCheckinState {
  writeStorage(JSON.stringify(state));
  broadcastChange();
  return state;
}

export function loadDailyCheckin(now: Date = new Date()): DailyCheckinState {
  const raw = readStorage();
  if (!raw) return createEmptyCheckinState();

  try {
    const p = JSON.parse(raw) as Partial<DailyCheckinState>;
    const lastClaimDate =
      typeof p.lastClaimDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.lastClaimDate)
        ? p.lastClaimDate
        : null;
    const today = formatLocalCheckinDate(now);
    const gap = lastClaimDate ? getDateDiffDays(lastClaimDate, today) : 999;

    const rawStreak = Math.max(0, Math.floor(Number(p.streak) || 0));
    const rawCycle = Math.max(0, Math.min(7, Math.floor(Number(p.cycleDay) || 0)));

    // If the user missed a day (gap > 1), display streak as broken (0) and fresh cycle (0)
    const streak = lastClaimDate && gap <= 1 ? rawStreak : 0;
    const cycleDay =
      lastClaimDate && gap === 0
        ? rawCycle
        : lastClaimDate && gap === 1
        ? rawCycle >= 7
          ? 0
          : rawCycle
        : 0;

    return {
      streak,
      cycleDay,
      lastClaimDate,
      totalClaims: Math.max(0, Math.floor(Number(p.totalClaims) || 0)),
      claimedDates: Array.isArray(p.claimedDates)
        ? p.claimedDates.filter((d): d is string => typeof d === 'string').slice(-30)
        : [],
    };
  } catch {
    return createEmptyCheckinState();
  }
}

export function canClaimTodayCheckin(
  state?: DailyCheckinState,
  now: Date = new Date()
): boolean {
  const resolved = state ?? loadDailyCheckin(now);
  const today = formatLocalCheckinDate(now);
  return resolved.lastClaimDate !== today;
}

export function getNextCheckinRewardDay(
  state?: DailyCheckinState,
  now: Date = new Date()
): number {
  const resolved = state ?? loadDailyCheckin(now);
  if (!canClaimTodayCheckin(resolved, now)) {
    return Math.max(1, Math.min(7, resolved.cycleDay || 1));
  }
  return Math.max(1, Math.min(7, (resolved.cycleDay % 7) + 1));
}

export function claimTodayCheckin(now: Date = new Date()): {
  claimed: boolean;
  state: DailyCheckinState;
  reward: DailyCheckinReward | null;
  error?: string;
} {
  const current = loadDailyCheckin(now);
  const today = formatLocalCheckinDate(now);

  if (current.lastClaimDate === today) {
    return {
      claimed: false,
      state: current,
      reward: null,
      error: 'Hai bạn đã nhận quà điểm danh hôm nay rồi — hẹn ngày mai nhé! 💕',
    };
  }

  const gap = current.lastClaimDate ? getDateDiffDays(current.lastClaimDate, today) : 999;
  const nextStreak = gap === 1 ? current.streak + 1 : 1;
  const nextCycleDay = gap === 1 ? (current.cycleDay % 7) + 1 : 1;
  const reward = DAILY_CHECKIN_REWARDS[nextCycleDay - 1] ?? DAILY_CHECKIN_REWARDS[0];

  const nextState: DailyCheckinState = {
    streak: nextStreak,
    cycleDay: nextCycleDay,
    lastClaimDate: today,
    totalClaims: current.totalClaims + 1,
    claimedDates: [...current.claimedDates.filter((d) => d !== today), today].slice(-30),
  };

  saveDailyCheckin(nextState);
  awardPetTreats(reward.treats);
  grantCoupleLoveXp(reward.xp, now);

  return {
    claimed: true,
    state: nextState,
    reward,
  };
}

export function resetDailyCheckin(): DailyCheckinState {
  return saveDailyCheckin(createEmptyCheckinState());
}

export function useDailyCheckin(): DailyCheckinState {
  const [state, setState] = useState<DailyCheckinState>(() => loadDailyCheckin());

  useEffect(() => {
    const sync = () => setState(loadDailyCheckin());
    window.addEventListener(DAILY_CHECKIN_CHANGE_EVENT, sync);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === DAILY_CHECKIN_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(DAILY_CHECKIN_CHANGE_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return state;
}
