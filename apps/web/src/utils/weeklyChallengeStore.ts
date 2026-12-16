import { useEffect, useState } from 'react';
import { awardPetTreats } from './couplePetStore';
import { COUPLE_PROGRESS_STORAGE_KEY, loadCoupleProgress } from './coupleProgress';
import { loadScoreboard, type MatchRecord } from './scoreboard';

export const WEEKLY_CHALLENGE_STORAGE_KEY = 'gg2d_weekly_challenge_v1';
export const WEEKLY_CHALLENGE_CHANGE_EVENT = 'gg2d-weekly-challenge-change';
const PROGRESS_CHANGE_EVENT = 'gg2d-couple-progress-change';

export const WEEKLY_MISSION_XP = 60;
export const WEEKLY_MISSION_TREATS = 4;
export const WEEKLY_GRAND_XP = 100;
export const WEEKLY_GRAND_TREATS = 6;

export type WeeklyMissionKind = 'play_matches' | 'win_matches' | 'unique_games';

export interface WeeklyMission {
  id: string;
  kind: WeeklyMissionKind;
  emoji: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardXp: number;
  rewardTreats: number;
  claimed: boolean;
}

export interface WeeklyChallengeState {
  weekKey: string;
  weekNumber: number;
  daysLeft: number;
  missions: WeeklyMission[];
  claimedMissionIds: string[];
  grandTrophyClaimed: boolean;
  totalMissionsClaimedEver: number;
  totalTrophiesClaimedEver: number;
  updatedAt: number;
}

export interface ClaimWeeklyResult {
  claimed: boolean;
  xpAwarded: number;
  treatsAwarded: number;
  state: WeeklyChallengeState;
}

interface StoredWeeklyRecord {
  weekKey: string;
  claimedMissionIds: string[];
  grandTrophyClaimed: boolean;
  totalMissionsClaimedEver: number;
  totalTrophiesClaimedEver: number;
  updatedAt: number;
}

interface WeeklyMissionTemplate {
  id: string;
  kind: WeeklyMissionKind;
  emoji: string;
  title: string;
  description: string;
  target: number;
}

const PLAY_TEMPLATES: readonly Omit<WeeklyMissionTemplate, 'id' | 'kind'>[] = [
  {
    emoji: '🎮',
    title: 'Chơi 5 ván cùng nhau',
    description: 'Hoàn thành 5 trận bất kỳ trong tuần này',
    target: 5,
  },
  {
    emoji: '💕',
    title: 'Hẹn hò 5 trận vui vẻ',
    description: 'Cùng nhau chơi đủ 5 ván trong tuần',
    target: 5,
  },
  {
    emoji: '🔥',
    title: 'Khởi động 5 trận đối kháng',
    description: 'Tích lũy 5 trận đấu đôi tuần này',
    target: 5,
  },
];

const WIN_TEMPLATES: readonly Omit<WeeklyMissionTemplate, 'id' | 'kind'>[] = [
  {
    emoji: '🏆',
    title: 'Thắng 3 ván bất kỳ',
    description: 'Ghi nhận 3 chiến thắng ngọt ngào trong tuần',
    target: 3,
  },
  {
    emoji: '👑',
    title: 'Chinh phục 3 chiến thắng',
    description: 'Giành 3 trận thắng ở bất kỳ trò chơi nào',
    target: 3,
  },
  {
    emoji: '⚡',
    title: 'Bùng nổ 3 trận thắng',
    description: 'Đạt 3 ván thắng cùng người thương tuần này',
    target: 3,
  },
];

const UNIQUE_TEMPLATES: readonly Omit<WeeklyMissionTemplate, 'id' | 'kind'>[] = [
  {
    emoji: '🌟',
    title: 'Thử 3 trò chơi khác nhau',
    description: 'Khám phá ít nhất 3 tựa game riêng biệt tuần này',
    target: 3,
  },
  {
    emoji: '🎯',
    title: 'Đổi gió 3 tựa game mới',
    description: 'Chơi tối thiểu 3 trò khác nhau trong tuần',
    target: 3,
  },
  {
    emoji: '✨',
    title: 'Sưu tầm 3 bàn chơi đa dạng',
    description: 'Trải nghiệm 3 thể loại/trò chơi khác nhau tuần này',
    target: 3,
  },
];

function getIsoWeekParts(now: Date): { isoYear: number; weekNumber: number; isoDay: number } {
  const local = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const jsDay = local.getDay(); // 0=Sun..6=Sat
  const isoDay = jsDay === 0 ? 7 : jsDay; // 1=Mon..7=Sun

  // Shift to Thursday of this ISO week to find exact ISO week-year
  const thursday = new Date(local);
  thursday.setDate(local.getDate() + (4 - isoDay));
  const isoYear = thursday.getFullYear();

  const jan1 = new Date(isoYear, 0, 1);
  const diffDays = Math.round((thursday.getTime() - jan1.getTime()) / 86_400_000);
  const weekNumber = Math.floor(diffDays / 7) + 1;

  return { isoYear, weekNumber, isoDay };
}

export function getCurrentIsoWeekKey(now: Date = new Date()): string {
  const { isoYear, weekNumber } = getIsoWeekParts(now);
  return `${isoYear}-W${String(weekNumber).padStart(2, '0')}`;
}

export function getDaysLeftInIsoWeek(now: Date = new Date()): number {
  const { isoDay } = getIsoWeekParts(now);
  return Math.max(1, 8 - isoDay);
}

export function getIsoWeekWindowMs(now: Date = new Date()): { startMs: number; endMs: number } {
  const { isoDay } = getIsoWeekParts(now);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (isoDay - 1), 0, 0, 0, 0);
  const startMs = monday.getTime();
  return {
    startMs,
    endMs: startMs + 7 * 86_400_000,
  };
}

function readStoredRecord(): StoredWeeklyRecord | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(WEEKLY_CHALLENGE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredWeeklyRecord>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.weekKey !== 'string') {
      return null;
    }
    return {
      weekKey: parsed.weekKey,
      claimedMissionIds: Array.isArray(parsed.claimedMissionIds)
        ? parsed.claimedMissionIds.filter((x): x is string => typeof x === 'string')
        : [],
      grandTrophyClaimed: Boolean(parsed.grandTrophyClaimed),
      totalMissionsClaimedEver:
        typeof parsed.totalMissionsClaimedEver === 'number' &&
        Number.isFinite(parsed.totalMissionsClaimedEver)
          ? Math.max(0, Math.floor(parsed.totalMissionsClaimedEver))
          : 0,
      totalTrophiesClaimedEver:
        typeof parsed.totalTrophiesClaimedEver === 'number' &&
        Number.isFinite(parsed.totalTrophiesClaimedEver)
          ? Math.max(0, Math.floor(parsed.totalTrophiesClaimedEver))
          : 0,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : Date.now(),
    };
  } catch {
    return null;
  }
}

function writeStoredRecord(record: StoredWeeklyRecord): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WEEKLY_CHALLENGE_STORAGE_KEY, JSON.stringify(record));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WEEKLY_CHALLENGE_CHANGE_EVENT));
  }
}

function grantCoupleProgressXp(amount: number): void {
  if (amount <= 0) return;
  try {
    const progress = loadCoupleProgress();
    const updated = {
      ...progress,
      xp: progress.xp + amount,
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(COUPLE_PROGRESS_STORAGE_KEY, JSON.stringify(updated));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(PROGRESS_CHANGE_EVENT));
    }
  } catch {
    // Safe fallback
  }
}

function isHumanWinRecord(match: MatchRecord): boolean {
  const winner = (match.winnerName ?? '').trim();
  if (!winner) return false;
  if (winner.toLowerCase().includes('hòa')) return false;
  if (!Array.isArray(match.participants) || match.participants.length === 0) {
    return true;
  }
  const hasHuman = match.participants.some((p) => !p.isBot);
  if (!hasHuman) return false;
  return match.participants.some((p) => !p.isBot && p.name === winner);
}

function buildWeeklyState(now: Date): WeeklyChallengeState {
  const { weekNumber } = getIsoWeekParts(now);
  const weekKey = getCurrentIsoWeekKey(now);
  const daysLeft = getDaysLeftInIsoWeek(now);
  const { startMs, endMs } = getIsoWeekWindowMs(now);

  const stored = readStoredRecord();
  const isSameWeek = stored !== null && stored.weekKey === weekKey;

  const claimedMissionIds = isSameWeek ? stored.claimedMissionIds : [];
  const grandTrophyClaimed = isSameWeek ? stored.grandTrophyClaimed : false;
  const totalMissionsClaimedEver = stored?.totalMissionsClaimedEver ?? 0;
  const totalTrophiesClaimedEver = stored?.totalTrophiesClaimedEver ?? 0;

  // Compute live weekly progress directly from matches played in this ISO week
  const sb = loadScoreboard();
  const weekMatches = sb.matches.filter(
    (m) => typeof m.timestamp === 'number' && m.timestamp >= startMs && m.timestamp < endMs,
  );
  const playedCount = weekMatches.length;
  const wonCount = weekMatches.filter(isHumanWinRecord).length;
  const uniqueGamesCount = new Set(weekMatches.map((m) => m.gameId)).size;

  const variant = weekNumber % 3;
  const playTpl = PLAY_TEMPLATES[variant];
  const winTpl = WIN_TEMPLATES[variant];
  const uniqTpl = UNIQUE_TEMPLATES[variant];

  const claimedSet = new Set(claimedMissionIds);

  const missions: WeeklyMission[] = [
    {
      id: `${weekKey}_play`,
      kind: 'play_matches',
      emoji: playTpl.emoji,
      title: playTpl.title,
      description: playTpl.description,
      target: playTpl.target,
      progress: Math.min(playTpl.target, playedCount),
      rewardXp: WEEKLY_MISSION_XP,
      rewardTreats: WEEKLY_MISSION_TREATS,
      claimed: claimedSet.has(`${weekKey}_play`),
    },
    {
      id: `${weekKey}_win`,
      kind: 'win_matches',
      emoji: winTpl.emoji,
      title: winTpl.title,
      description: winTpl.description,
      target: winTpl.target,
      progress: Math.min(winTpl.target, wonCount),
      rewardXp: WEEKLY_MISSION_XP,
      rewardTreats: WEEKLY_MISSION_TREATS,
      claimed: claimedSet.has(`${weekKey}_win`),
    },
    {
      id: `${weekKey}_unique`,
      kind: 'unique_games',
      emoji: uniqTpl.emoji,
      title: uniqTpl.title,
      description: uniqTpl.description,
      target: uniqTpl.target,
      progress: Math.min(uniqTpl.target, uniqueGamesCount),
      rewardXp: WEEKLY_MISSION_XP,
      rewardTreats: WEEKLY_MISSION_TREATS,
      claimed: claimedSet.has(`${weekKey}_unique`),
    },
  ];

  // Auto-persist ISO week rollover cleanly if previous stored week expired
  if (stored && !isSameWeek) {
    writeStoredRecord({
      weekKey,
      claimedMissionIds: [],
      grandTrophyClaimed: false,
      totalMissionsClaimedEver,
      totalTrophiesClaimedEver,
      updatedAt: now.getTime(),
    });
  }

  return {
    weekKey,
    weekNumber,
    daysLeft,
    missions,
    claimedMissionIds,
    grandTrophyClaimed,
    totalMissionsClaimedEver,
    totalTrophiesClaimedEver,
    updatedAt: stored?.updatedAt ?? now.getTime(),
  };
}

export function loadWeeklyChallenge(now: Date = new Date()): WeeklyChallengeState {
  return buildWeeklyState(now);
}

export function getWeeklyClaimableCount(state: WeeklyChallengeState): number {
  let count = 0;
  for (const m of state.missions) {
    if (m.progress >= m.target && !m.claimed) {
      count++;
    }
  }
  const allMissionsClaimed =
    state.missions.length > 0 && state.missions.every((m) => m.claimed);
  if (allMissionsClaimed && !state.grandTrophyClaimed) {
    count++;
  }
  return count;
}

export function claimWeeklyMission(
  missionId: string,
  now: Date = new Date(),
): ClaimWeeklyResult {
  const current = buildWeeklyState(now);
  const target = current.missions.find((m) => m.id === missionId);

  if (!target || target.claimed || target.progress < target.target) {
    return {
      claimed: false,
      xpAwarded: 0,
      treatsAwarded: 0,
      state: current,
    };
  }

  const nextClaimedIds = [...current.claimedMissionIds, target.id];
  writeStoredRecord({
    weekKey: current.weekKey,
    claimedMissionIds: nextClaimedIds,
    grandTrophyClaimed: current.grandTrophyClaimed,
    totalMissionsClaimedEver: current.totalMissionsClaimedEver + 1,
    totalTrophiesClaimedEver: current.totalTrophiesClaimedEver,
    updatedAt: now.getTime(),
  });

  grantCoupleProgressXp(WEEKLY_MISSION_XP);
  awardPetTreats(WEEKLY_MISSION_TREATS);

  return {
    claimed: true,
    xpAwarded: WEEKLY_MISSION_XP,
    treatsAwarded: WEEKLY_MISSION_TREATS,
    state: buildWeeklyState(now),
  };
}

export function claimWeeklyGrandTrophy(now: Date = new Date()): ClaimWeeklyResult {
  const current = buildWeeklyState(now);
  const allClaimed =
    current.missions.length > 0 && current.missions.every((m) => m.claimed);

  if (!allClaimed || current.grandTrophyClaimed) {
    return {
      claimed: false,
      xpAwarded: 0,
      treatsAwarded: 0,
      state: current,
    };
  }

  writeStoredRecord({
    weekKey: current.weekKey,
    claimedMissionIds: current.claimedMissionIds,
    grandTrophyClaimed: true,
    totalMissionsClaimedEver: current.totalMissionsClaimedEver,
    totalTrophiesClaimedEver: current.totalTrophiesClaimedEver + 1,
    updatedAt: now.getTime(),
  });

  grantCoupleProgressXp(WEEKLY_GRAND_XP);
  awardPetTreats(WEEKLY_GRAND_TREATS);

  return {
    claimed: true,
    xpAwarded: WEEKLY_GRAND_XP,
    treatsAwarded: WEEKLY_GRAND_TREATS,
    state: buildWeeklyState(now),
  };
}

export function useWeeklyChallenge(): WeeklyChallengeState {
  const [state, setState] = useState<WeeklyChallengeState>(() => loadWeeklyChallenge());

  useEffect(() => {
    const sync = () => setState(loadWeeklyChallenge());

    const handleStorage = (event: StorageEvent) => {
      if (
        !event.key ||
        event.key === WEEKLY_CHALLENGE_STORAGE_KEY ||
        event.key === 'gg2d_couple_scoreboard_v1'
      ) {
        sync();
      }
    };

    window.addEventListener(WEEKLY_CHALLENGE_CHANGE_EVENT, sync);
    window.addEventListener(PROGRESS_CHANGE_EVENT, sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(WEEKLY_CHALLENGE_CHANGE_EVENT, sync);
      window.removeEventListener(PROGRESS_CHANGE_EVENT, sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return state;
}
