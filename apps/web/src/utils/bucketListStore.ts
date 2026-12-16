import { useEffect, useState } from 'react';
import { awardPetTreats } from './couplePetStore';
import { COUPLE_PROGRESS_STORAGE_KEY, loadCoupleProgress } from './coupleProgress';

export const BUCKET_LIST_STORAGE_KEY = 'gg2d_bucket_list_v1';
export const BUCKET_LIST_DISMISSED_KEY = 'gg2d_bucket_list_dismissed_v1';
export const BUCKET_LIST_CHANGE_EVENT = 'gg2d-bucket-list-change';
const PROGRESS_CHANGE_EVENT = 'gg2d-couple-progress-change';

export const BUCKET_REWARD_XP = 25;
export const BUCKET_REWARD_TREATS = 2;
export const MAX_BUCKET_ITEMS = 60;

export type BucketCategory = 'travel' | 'food' | 'romance' | 'fun';

export interface BucketCategoryMeta {
  id: BucketCategory;
  label: string;
  emoji: string;
}

export const BUCKET_CATEGORIES: readonly BucketCategoryMeta[] = [
  { id: 'travel', label: 'Du Lịch', emoji: '✈️' },
  { id: 'food', label: 'Ẩm Thực', emoji: '🍜' },
  { id: 'romance', label: 'Lãng Mạn', emoji: '💕' },
  { id: 'fun', label: 'Vui Chơi', emoji: '🎉' },
] as const;

export interface BucketItem {
  id: string;
  title: string;
  category: BucketCategory;
  emoji: string;
  completed: boolean;
  completedAt: number | null;
  rewardClaimed: boolean;
  isCustom: boolean;
}

export interface ToggleBucketResult {
  items: BucketItem[];
  item: BucketItem | null;
  rewardAwarded: boolean;
  xpAwarded: number;
  treatsAwarded: number;
}

export const DEFAULT_BUCKET_ITEMS: readonly BucketItem[] = [
  {
    id: 'travel_dalat',
    title: 'Đi săn mây Đà Lạt cùng nhau',
    category: 'travel',
    emoji: '☁️',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'travel_beach',
    title: 'Đi biển ngắm hoàng hôn tay trong tay',
    category: 'travel',
    emoji: '🌅',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'travel_train',
    title: 'Cùng đi một chuyến tàu hỏa ngắm cảnh đẹp',
    category: 'travel',
    emoji: '🚂',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'travel_hoian',
    title: 'Dạo phố cổ Hội An thả đèn hoa đăng đêm rằm',
    category: 'travel',
    emoji: '🏮',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'travel_camp',
    title: 'Cắm trại qua đêm giữa rừng thông đón bình minh',
    category: 'travel',
    emoji: '⛺',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'food_candle',
    title: 'Nấu một bữa tối tự làm dưới ánh nến',
    category: 'food',
    emoji: '🕯️',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'food_street',
    title: 'Đi ăn hết 5 quán ăn vặt yêu thích',
    category: 'food',
    emoji: '🍜',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'food_cake',
    title: 'Tự tay làm một chiếc bánh ngọt tặng nhau',
    category: 'food',
    emoji: '🍰',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'food_coffee',
    title: 'Ngồi quán cà phê rooftop trò chuyện suốt buổi chiều',
    category: 'food',
    emoji: '☕',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'food_hotpot',
    title: 'Quây quần bên nồi lẩu nóng hổi vào một tối trời mưa',
    category: 'food',
    emoji: '🍲',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'romance_photo',
    title: 'Chụp bộ ảnh kỷ niệm đôi thật đẹp',
    category: 'romance',
    emoji: '📸',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'romance_letter',
    title: 'Viết thư tay gửi nhau, 1 năm sau mở đọc',
    category: 'romance',
    emoji: '💌',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'romance_stars',
    title: 'Ngắm sao đêm và kể đủ chuyện trên trời',
    category: 'romance',
    emoji: '🌟',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'romance_lantern',
    title: 'Cùng thả đèn trời ước nguyện cho chặng đường sắp tới',
    category: 'romance',
    emoji: '✨',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'romance_sunrise',
    title: 'Thức dậy thật sớm ngắm bình minh và ôm nhau thật chặt',
    category: 'romance',
    emoji: '☀️',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'fun_cinema',
    title: 'Cùng đi xem phim suất chiếu đêm muộn',
    category: 'fun',
    emoji: '🎬',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'fun_cup',
    title: 'Tổ chức một mùa Cúp BO5 siêu kịch tính',
    category: 'fun',
    emoji: '🏆',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'fun_picnic',
    title: 'Đi picnic công viên ăn dâu & nghe nhạc chill',
    category: 'fun',
    emoji: '🍓',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'fun_bike',
    title: 'Đạp xe dạo quanh hồ lúc chiều mát cùng nghe nhạc',
    category: 'fun',
    emoji: '🚲',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
  {
    id: 'fun_boardnight',
    title: 'Tổ chức đêm chơi board game thâu đêm đầy tiếng cười',
    category: 'fun',
    emoji: '🎲',
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: false,
  },
] as const;

function isValidCategory(value: unknown): value is BucketCategory {
  return value === 'travel' || value === 'food' || value === 'romance' || value === 'fun';
}

export function getBucketCategoryEmoji(category: BucketCategory): string {
  const found = BUCKET_CATEGORIES.find((c) => c.id === category);
  return found ? found.emoji : '✨';
}

const DEFAULT_BUCKET_ID_SET: ReadonlySet<string> = new Set(
  DEFAULT_BUCKET_ITEMS.map((item) => item.id),
);

function cloneDefaultItems(): BucketItem[] {
  return DEFAULT_BUCKET_ITEMS.map((item) => ({ ...item }));
}

function loadDismissedDefaultIds(): Set<string> {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = localStorage.getItem(BUCKET_LIST_DISMISSED_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((id): id is string => typeof id === 'string' && DEFAULT_BUCKET_ID_SET.has(id)),
    );
  } catch {
    return new Set();
  }
}

function saveDismissedDefaultIds(ids: ReadonlySet<string>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (ids.size === 0) {
      localStorage.removeItem(BUCKET_LIST_DISMISSED_KEY);
    } else {
      localStorage.setItem(BUCKET_LIST_DISMISSED_KEY, JSON.stringify(Array.from(ids)));
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function normalizeItems(raw: unknown, dismissedDefaults: ReadonlySet<string>): {
  items: BucketItem[];
  mergedNewDefaults: boolean;
} {
  if (!Array.isArray(raw)) {
    return { items: cloneDefaultItems(), mergedNewDefaults: false };
  }
  const seen = new Set<string>();
  const out: BucketItem[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<BucketItem>;
    if (typeof obj.id !== 'string' || !obj.id.trim()) continue;
    if (typeof obj.title !== 'string' || !obj.title.trim()) continue;
    const cleanId = obj.id.trim();
    if (seen.has(cleanId)) continue;
    seen.add(cleanId);
    const category: BucketCategory = isValidCategory(obj.category) ? obj.category : 'romance';
    out.push({
      id: cleanId,
      title: obj.title.trim().slice(0, 120),
      category,
      emoji:
        typeof obj.emoji === 'string' && obj.emoji.trim().length > 0
          ? obj.emoji.trim().slice(0, 4)
          : getBucketCategoryEmoji(category),
      completed: Boolean(obj.completed),
      completedAt:
        typeof obj.completedAt === 'number' && Number.isFinite(obj.completedAt)
          ? obj.completedAt
          : null,
      rewardClaimed: Boolean(obj.rewardClaimed),
      isCustom: Boolean(obj.isCustom),
    });
    if (out.length >= MAX_BUCKET_ITEMS) break;
  }

  // Seamlessly merge newly introduced default goals without resetting existing progress
  let mergedNewDefaults = false;
  for (const def of DEFAULT_BUCKET_ITEMS) {
    if (out.length >= MAX_BUCKET_ITEMS) break;
    if (seen.has(def.id) || dismissedDefaults.has(def.id)) continue;
    seen.add(def.id);
    out.push({ ...def });
    mergedNewDefaults = true;
  }

  return { items: out, mergedNewDefaults };
}

function persistBucketList(items: BucketItem[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BUCKET_LIST_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<BucketItem[]>(BUCKET_LIST_CHANGE_EVENT, { detail: items }));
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
    // Safe fallback if storage unavailable
  }
}

export function loadBucketList(): BucketItem[] {
  try {
    if (typeof localStorage === 'undefined') return cloneDefaultItems();
    const raw = localStorage.getItem(BUCKET_LIST_STORAGE_KEY);
    if (!raw) return cloneDefaultItems();
    const dismissed = loadDismissedDefaultIds();
    const { items, mergedNewDefaults } = normalizeItems(JSON.parse(raw), dismissed);
    if (mergedNewDefaults) {
      try {
        localStorage.setItem(BUCKET_LIST_STORAGE_KEY, JSON.stringify(items));
      } catch {
        // Ignore storage write errors during passive merge
      }
    }
    return items;
  } catch {
    return cloneDefaultItems();
  }
}

export function toggleBucketItem(id: string): ToggleBucketResult {
  const current = loadBucketList();
  let updatedItem: BucketItem | null = null;
  let rewardAwarded = false;

  const next = current.map((item) => {
    if (item.id !== id) return item;
    const nowCompleted = !item.completed;
    const shouldGrantReward = nowCompleted && !item.rewardClaimed;
    if (shouldGrantReward) {
      rewardAwarded = true;
    }
    updatedItem = {
      ...item,
      completed: nowCompleted,
      completedAt: nowCompleted ? Date.now() : null,
      rewardClaimed: item.rewardClaimed || shouldGrantReward,
    };
    return updatedItem;
  });

  if (!updatedItem) {
    return {
      items: current,
      item: null,
      rewardAwarded: false,
      xpAwarded: 0,
      treatsAwarded: 0,
    };
  }

  persistBucketList(next);

  if (rewardAwarded) {
    grantCoupleProgressXp(BUCKET_REWARD_XP);
    awardPetTreats(BUCKET_REWARD_TREATS);
  }

  return {
    items: next,
    item: updatedItem,
    rewardAwarded,
    xpAwarded: rewardAwarded ? BUCKET_REWARD_XP : 0,
    treatsAwarded: rewardAwarded ? BUCKET_REWARD_TREATS : 0,
  };
}

export function addCustomBucketItem(
  title: string,
  category: BucketCategory,
  emoji?: string,
): BucketItem | null {
  const cleanTitle = title.trim().slice(0, 120);
  if (!cleanTitle) return null;

  const current = loadBucketList();
  if (current.length >= MAX_BUCKET_ITEMS) return null;

  const safeCategory: BucketCategory = isValidCategory(category) ? category : 'romance';
  const item: BucketItem = {
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle,
    category: safeCategory,
    emoji:
      emoji && emoji.trim().length > 0
        ? emoji.trim().slice(0, 4)
        : getBucketCategoryEmoji(safeCategory),
    completed: false,
    completedAt: null,
    rewardClaimed: false,
    isCustom: true,
  };

  const next = [item, ...current];
  persistBucketList(next);
  return item;
}

export function removeBucketItem(id: string): BucketItem[] {
  const current = loadBucketList();
  const next = current.filter((item) => item.id !== id);
  if (next.length !== current.length) {
    if (DEFAULT_BUCKET_ID_SET.has(id)) {
      const dismissed = loadDismissedDefaultIds();
      dismissed.add(id);
      saveDismissedDefaultIds(dismissed);
    }
    persistBucketList(next);
  }
  return next;
}

export function resetBucketList(): BucketItem[] {
  saveDismissedDefaultIds(new Set());
  const fresh = cloneDefaultItems();
  persistBucketList(fresh);
  return fresh;
}

export function useBucketList(): BucketItem[] {
  const [items, setItems] = useState<BucketItem[]>(() => loadBucketList());

  useEffect(() => {
    const sync = () => setItems(loadBucketList());

    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<BucketItem[]>).detail;
      if (Array.isArray(detail)) {
        setItems(detail);
      } else {
        sync();
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === BUCKET_LIST_STORAGE_KEY) {
        sync();
      }
    };

    window.addEventListener(BUCKET_LIST_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(BUCKET_LIST_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return items;
}
