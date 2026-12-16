import { useEffect, useState } from 'react';
import { COUPLE_GAMES, type GameCategory } from '@couple-games/shared';

export const COUPLE_PROGRESS_STORAGE_KEY = 'gg2d_couple_progress_v1';
const PROGRESS_CHANGE_EVENT = 'gg2d-couple-progress-change';
const MAX_COUPLE_LEVEL = 50;

export type CoupleQuestKind =
  | 'play_matches'
  | 'try_unique'
  | 'send_reactions'
  | 'win_match'
  | 'play_category';

export interface CoupleQuest {
  id: string;
  kind: CoupleQuestKind;
  category?: GameCategory;
  title: string;
  description: string;
  emoji: string;
  target: number;
  progress: number;
  rewardXp: number;
  claimed: boolean;
}

export interface CoupleRankInfo {
  level: number;
  maxLevel: number;
  title: string;
  emoji: string;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
  isMaxLevel: boolean;
}

export interface CoupleProgressState {
  xp: number;
  totalMatches: number;
  totalWins: number;
  totalReactions: number;
  totalTournamentsWon: number;
  streakDays: number;
  lastPlayedDate: string | null;
  dailyDate: string;
  dailyUniqueGames: string[];
  dailyQuests: CoupleQuest[];
}

export interface QuestTemplate {
  id: string;
  kind: CoupleQuestKind;
  category?: GameCategory;
  title: string;
  description: string;
  emoji: string;
  target: number;
  rewardXp: number;
}

const GAME_CATEGORY_BY_ID: ReadonlyMap<string, GameCategory> = new Map(
  COUPLE_GAMES.map((game) => [game.id, game.category]),
);

function isValidGameCategory(value: unknown): value is GameCategory {
  return (
    value === 'card' ||
    value === 'board' ||
    value === 'folk' ||
    value === 'arcade' ||
    value === 'couple'
  );
}

function isValidQuestKind(value: unknown): value is CoupleQuestKind {
  return (
    value === 'play_matches' ||
    value === 'try_unique' ||
    value === 'send_reactions' ||
    value === 'win_match' ||
    value === 'play_category'
  );
}

export const DAILY_QUEST_POOL: readonly QuestTemplate[] = [
  {
    id: 'play_2_matches',
    kind: 'play_matches',
    title: 'Chơi 2 ván cùng nhau',
    description: 'Hoàn thành 2 ván bất kỳ để hâm nóng tình cảm',
    emoji: '🎮',
    target: 2,
    rewardXp: 40,
  },
  {
    id: 'try_2_unique',
    kind: 'try_unique',
    title: 'Thử 2 trò chơi khác nhau',
    description: 'Khám phá 2 tựa game khác nhau trong hôm nay',
    emoji: '🌈',
    target: 2,
    rewardXp: 50,
  },
  {
    id: 'send_3_reactions',
    kind: 'send_reactions',
    title: 'Gửi 3 biểu cảm yêu thương',
    description: 'Thả 3 icon cảm xúc cổ vũ nhau trong trận đấu',
    emoji: '💖',
    target: 3,
    rewardXp: 30,
  },
  {
    id: 'win_1_match',
    kind: 'win_match',
    title: 'Thắng 1 ván bất kỳ',
    description: 'Giành ít nhất 1 chiến thắng thật ngọt ngào hôm nay',
    emoji: '🏆',
    target: 1,
    rewardXp: 45,
  },
  {
    id: 'play_3_matches',
    kind: 'play_matches',
    title: 'Đêm hẹn hò 3 ván vui',
    description: 'Chơi trọn vẹn 3 ván game bất kỳ cùng nhau',
    emoji: '🔥',
    target: 3,
    rewardXp: 55,
  },
  {
    id: 'send_5_reactions',
    kind: 'send_reactions',
    title: 'Mưa thả tim 5 lần',
    description: 'Gửi 5 biểu cảm vui nhộn khuấy động không khí',
    emoji: '🥰',
    target: 5,
    rewardXp: 40,
  },
  {
    id: 'try_3_unique',
    kind: 'try_unique',
    title: 'Khám phá 3 tựa game mới',
    description: 'Thử sức 3 trò chơi khác nhau trong kho 100 game hôm nay',
    emoji: '🌟',
    target: 3,
    rewardXp: 65,
  },
  {
    id: 'win_2_matches',
    kind: 'win_match',
    title: 'Song kiếm hợp bích — thắng 2 ván',
    description: 'Ghi dấu ấn với 2 chiến thắng rực rỡ trong ngày',
    emoji: '👑',
    target: 2,
    rewardXp: 65,
  },
  {
    id: 'win_love_duel',
    kind: 'win_match',
    title: 'Chinh phục 1 chiến thắng ngọt ngào',
    description: 'Thắng 1 trận giao lưu vui vẻ bất kỳ cùng nửa kia',
    emoji: '🎉',
    target: 1,
    rewardXp: 45,
  },
  {
    id: 'cat_card',
    kind: 'play_category',
    category: 'card',
    title: 'Đấu 1 ván Game Bài',
    description: 'Chơi 1 ván thuộc mục Game Bài (Tiến Lên, UNO, Phỏm, Bài Bích...)',
    emoji: '♠️',
    target: 1,
    rewardXp: 45,
  },
  {
    id: 'cat_board',
    kind: 'play_category',
    category: 'board',
    title: 'Thử tài 1 ván Cờ & Trí Tuệ',
    description: 'Hoàn thành 1 ván mục Cờ & Trí Tuệ (Caro, Cờ Vua, Cờ Tướng, Othello...)',
    emoji: '♟️',
    target: 1,
    rewardXp: 45,
  },
  {
    id: 'cat_folk',
    kind: 'play_category',
    category: 'folk',
    title: 'Chơi 1 trò Dân Gian Việt',
    description: 'Trải nghiệm 1 ván mục Dân Gian (Ô Ăn Quan, Bầu Cua, Đố Vui, Xóc Đĩa...)',
    emoji: '🏮',
    target: 1,
    rewardXp: 45,
  },
  {
    id: 'cat_arcade',
    kind: 'play_category',
    category: 'arcade',
    title: 'Quẩy 1 ván Arcade tốc độ',
    description: 'Chơi 1 ván mục Arcade (Air Hockey, Ném Rổ, Nhảy Lên Trời, Qua Đường...)',
    emoji: '🚀',
    target: 1,
    rewardXp: 45,
  },
  {
    id: 'cat_couple',
    kind: 'play_category',
    category: 'couple',
    title: 'Hẹn hò 1 trò Cặp Đôi',
    description: 'Thử ngay 1 trò mục Cặp Đôi (Đèn Trời Ước Nguyện, Trắc Nghiệm, Vẽ & Đoán...)',
    emoji: '💕',
    target: 1,
    rewardXp: 45,
  },
];

interface RankTier {
  minLevel: number;
  title: string;
  emoji: string;
}

const RANK_TIERS: readonly RankTier[] = [
  { minLevel: 42, title: 'Huyền Thoại Tình Yêu', emoji: '✨' },
  { minLevel: 31, title: 'Cặp Đôi Vàng', emoji: '👑' },
  { minLevel: 21, title: 'Tri Kỷ Game Thủ', emoji: '🎮' },
  { minLevel: 12, title: 'Cặp Đôi Ăn Ý', emoji: '💕' },
  { minLevel: 5, title: 'Tia Nắng Nhỏ', emoji: '☀️' },
  { minLevel: 1, title: 'Đôi Bạn Mới Quen', emoji: '🌱' },
];

let memoryFallback: string | null = null;

function readStorage(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(COUPLE_PROGRESS_STORAGE_KEY);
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
      localStorage.setItem(COUPLE_PROGRESS_STORAGE_KEY, raw);
    }
  } catch {
    // ignore storage quota errors
  }
}

function broadcastChange(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(PROGRESS_CHANGE_EVENT));
    }
  } catch {
    // ignore in non-browser environments
  }
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPreviousDateKey(date: Date): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

function hashDateString(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministically picks 3 distinct-kind daily couple quests for a given local YYYY-MM-DD date.
 */
export function generateDailyQuests(dateKey: string): CoupleQuest[] {
  let seed = hashDateString(dateKey);
  const indices = DAILY_QUEST_POOL.map((_, idx) => idx);

  // Deterministic Fisher-Yates shuffle (using high LCG bits to avoid low-bit parity bias)
  for (let i = indices.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 0x100000000) * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  const picked: CoupleQuest[] = [];
  const usedKinds = new Set<CoupleQuestKind>();

  for (const idx of indices) {
    const tpl = DAILY_QUEST_POOL[idx];
    if (usedKinds.has(tpl.kind)) continue;
    usedKinds.add(tpl.kind);
    picked.push({
      ...tpl,
      id: `${dateKey}_${tpl.id}`,
      progress: 0,
      claimed: false,
    });
    if (picked.length === 3) break;
  }

  return picked;
}

function toFiniteNonNegInt(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.floor(n));
}

export function getXpRequiredForLevel(level: number): number {
  const finiteLevel = Number.isFinite(level) ? level : 1;
  const safeLevel = Math.max(1, Math.min(MAX_COUPLE_LEVEL - 1, Math.floor(finiteLevel)));
  return 100 + (safeLevel - 1) * 25;
}

export function getCoupleRankInfo(totalXp: number): CoupleRankInfo {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));
  let level = 1;
  let remaining = safeXp;

  while (level < MAX_COUPLE_LEVEL) {
    const needed = getXpRequiredForLevel(level);
    if (remaining < needed) {
      const tier = RANK_TIERS.find((t) => level >= t.minLevel) ?? RANK_TIERS[RANK_TIERS.length - 1];
      return {
        level,
        maxLevel: MAX_COUPLE_LEVEL,
        title: tier.title,
        emoji: tier.emoji,
        totalXp: safeXp,
        currentLevelXp: remaining,
        nextLevelXp: needed,
        progressPercent: Math.min(100, Math.round((remaining / needed) * 100)),
        isMaxLevel: false,
      };
    }
    remaining -= needed;
    level += 1;
  }

  const maxTier = RANK_TIERS[0];
  return {
    level: MAX_COUPLE_LEVEL,
    maxLevel: MAX_COUPLE_LEVEL,
    title: maxTier.title,
    emoji: maxTier.emoji,
    totalXp: safeXp,
    currentLevelXp: remaining,
    nextLevelXp: getXpRequiredForLevel(MAX_COUPLE_LEVEL - 1),
    progressPercent: 100,
    isMaxLevel: true,
  };
}

function createFreshProgress(dateKey: string): CoupleProgressState {
  return {
    xp: 0,
    totalMatches: 0,
    totalWins: 0,
    totalReactions: 0,
    totalTournamentsWon: 0,
    streakDays: 0,
    lastPlayedDate: null,
    dailyDate: dateKey,
    dailyUniqueGames: [],
    dailyQuests: generateDailyQuests(dateKey),
  };
}

function sanitizeQuests(raw: unknown, dateKey: string): CoupleQuest[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return generateDailyQuests(dateKey);
  }
  const valid: CoupleQuest[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const q = item as Partial<CoupleQuest>;
    if (typeof q.id !== 'string' || typeof q.title !== 'string' || !isValidQuestKind(q.kind)) {
      continue;
    }
    const target = Math.max(1, toFiniteNonNegInt(q.target, 1));
    const progress = Math.max(0, Math.min(target, toFiniteNonNegInt(q.progress, 0)));
    const category = isValidGameCategory(q.category) ? q.category : undefined;
    if (q.kind === 'play_category' && !category) {
      continue;
    }
    valid.push({
      id: q.id,
      kind: q.kind,
      ...(category ? { category } : {}),
      title: q.title,
      description: typeof q.description === 'string' ? q.description : '',
      emoji: typeof q.emoji === 'string' ? q.emoji : '💖',
      target,
      progress,
      rewardXp: Math.max(5, toFiniteNonNegInt(q.rewardXp, 30)),
      claimed: Boolean(q.claimed),
    });
  }
  return valid.length === 3 ? valid : generateDailyQuests(dateKey);
}

export function loadCoupleProgress(now: Date = new Date()): CoupleProgressState {
  const todayKey = getLocalDateKey(now);
  const raw = readStorage();
  if (!raw) {
    return createFreshProgress(todayKey);
  }

  try {
    const parsedRaw = JSON.parse(raw) as unknown;
    if (!parsedRaw || typeof parsedRaw !== 'object' || Array.isArray(parsedRaw)) {
      return createFreshProgress(todayKey);
    }
    const parsed = parsedRaw as Partial<CoupleProgressState>;
    const sameDay = parsed.dailyDate === todayKey;

    const base: CoupleProgressState = {
      xp: toFiniteNonNegInt(parsed.xp, 0),
      totalMatches: toFiniteNonNegInt(parsed.totalMatches, 0),
      totalWins: toFiniteNonNegInt(parsed.totalWins, 0),
      totalReactions: toFiniteNonNegInt(parsed.totalReactions, 0),
      totalTournamentsWon: toFiniteNonNegInt(parsed.totalTournamentsWon, 0),
      streakDays: toFiniteNonNegInt(parsed.streakDays, 0),
      lastPlayedDate: typeof parsed.lastPlayedDate === 'string' ? parsed.lastPlayedDate : null,
      dailyDate: todayKey,
      dailyUniqueGames:
        sameDay && Array.isArray(parsed.dailyUniqueGames)
          ? parsed.dailyUniqueGames.filter((g): g is string => typeof g === 'string')
          : [],
      dailyQuests: sameDay
        ? sanitizeQuests(parsed.dailyQuests, todayKey)
        : generateDailyQuests(todayKey),
    };

    if (!sameDay) {
      saveCoupleProgress(base, false);
    }

    return base;
  } catch {
    return createFreshProgress(todayKey);
  }
}

function saveCoupleProgress(state: CoupleProgressState, notify = true): void {
  writeStorage(JSON.stringify(state));
  if (notify) {
    broadcastChange();
  }
}

export function resetCoupleProgress(now: Date = new Date()): CoupleProgressState {
  const fresh = createFreshProgress(getLocalDateKey(now));
  saveCoupleProgress(fresh, true);
  return fresh;
}

export function recordGamePlayed(
  gameId: string,
  won: boolean,
  now: Date = new Date()
): CoupleProgressState {
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getPreviousDateKey(now);
  const current = loadCoupleProgress(now);

  let nextStreak = current.streakDays;
  if (current.lastPlayedDate === todayKey) {
    nextStreak = Math.max(1, current.streakDays);
  } else if (current.lastPlayedDate === yesterdayKey) {
    nextStreak = current.streakDays + 1;
  } else {
    nextStreak = 1;
  }

  const cleanGameId = typeof gameId === 'string' ? gameId.trim() : '';
  const playedCategory = cleanGameId ? GAME_CATEGORY_BY_ID.get(cleanGameId) : undefined;
  const nextUniqueGames =
    cleanGameId && !current.dailyUniqueGames.includes(cleanGameId)
      ? [...current.dailyUniqueGames, cleanGameId]
      : current.dailyUniqueGames;

  const nextQuests = current.dailyQuests.map((q) => {
    if (q.claimed) return q;
    if (q.kind === 'play_matches') {
      return { ...q, progress: Math.min(q.target, q.progress + 1) };
    }
    if (q.kind === 'try_unique') {
      return { ...q, progress: Math.min(q.target, nextUniqueGames.length) };
    }
    if (q.kind === 'win_match' && won) {
      return { ...q, progress: Math.min(q.target, q.progress + 1) };
    }
    if (q.kind === 'play_category' && q.category && playedCategory === q.category) {
      return { ...q, progress: Math.min(q.target, q.progress + 1) };
    }
    return q;
  });

  const xpEarned = 15 + (won ? 10 : 0);
  const next: CoupleProgressState = {
    ...current,
    xp: current.xp + xpEarned,
    totalMatches: current.totalMatches + 1,
    totalWins: current.totalWins + (won ? 1 : 0),
    streakDays: nextStreak,
    lastPlayedDate: todayKey,
    dailyDate: todayKey,
    dailyUniqueGames: nextUniqueGames,
    dailyQuests: nextQuests,
  };

  saveCoupleProgress(next, true);
  return next;
}

export function recordReactionSent(now: Date = new Date()): CoupleProgressState {
  const current = loadCoupleProgress(now);
  const nextQuests = current.dailyQuests.map((q) => {
    if (q.claimed || q.kind !== 'send_reactions') return q;
    return { ...q, progress: Math.min(q.target, q.progress + 1) };
  });

  const next: CoupleProgressState = {
    ...current,
    xp: current.xp + 2,
    totalReactions: current.totalReactions + 1,
    dailyQuests: nextQuests,
  };

  saveCoupleProgress(next, true);
  return next;
}

export function recordTournamentWon(now: Date = new Date()): CoupleProgressState {
  const current = loadCoupleProgress(now);
  const next: CoupleProgressState = {
    ...current,
    xp: current.xp + 80,
    totalTournamentsWon: current.totalTournamentsWon + 1,
  };

  saveCoupleProgress(next, true);
  return next;
}

export function claimDailyQuest(
  questId: string,
  now: Date = new Date()
): { state: CoupleProgressState; claimed: boolean; rewardXp: number } {
  const current = loadCoupleProgress(now);
  const target = current.dailyQuests.find((q) => q.id === questId);

  if (!target || target.claimed || target.progress < target.target) {
    return { state: current, claimed: false, rewardXp: 0 };
  }

  const nextQuests = current.dailyQuests.map((q) =>
    q.id === questId ? { ...q, claimed: true } : q
  );
  const next: CoupleProgressState = {
    ...current,
    xp: current.xp + target.rewardXp,
    dailyQuests: nextQuests,
  };

  saveCoupleProgress(next, true);
  return { state: next, claimed: true, rewardXp: target.rewardXp };
}

export function getUnclaimedQuestCount(state?: CoupleProgressState): number {
  const resolved = state ?? loadCoupleProgress();
  let count = 0;
  for (const q of resolved.dailyQuests) {
    if (!q.claimed && q.progress >= q.target) {
      count += 1;
    }
  }
  return count;
}

export function useCoupleProgress(): CoupleProgressState {
  const [progress, setProgress] = useState<CoupleProgressState>(() => loadCoupleProgress());

  useEffect(() => {
    const sync = () => setProgress(loadCoupleProgress());
    window.addEventListener(PROGRESS_CHANGE_EVENT, sync);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === COUPLE_PROGRESS_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(PROGRESS_CHANGE_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return progress;
}
