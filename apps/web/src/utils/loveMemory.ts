export interface LoveMemoryData {
  partnerA: string;
  partnerB: string;
  startDate: string | null; // YYYY-MM-DD
}

export interface LoveMilestone {
  days: number;
  label: string;
}

export interface LoveStats {
  startDate: string;
  daysTogether: number;
  years: number;
  months: number;
  remainingDays: number;
  previousMilestoneDays: number;
  nextMilestone: LoveMilestone;
  daysUntilNextMilestone: number;
  progressPercent: number;
  isMilestoneToday: boolean;
  todayMilestoneLabel: string | null;
}

export const LOVE_MEMORY_STORAGE_KEY = 'gg2d_love_memory_v1';

export const DEFAULT_LOVE_MEMORY: LoveMemoryData = {
  partnerA: 'Vinh',
  partnerB: 'Ly',
  startDate: null,
};

const CORE_MILESTONES: readonly LoveMilestone[] = [
  { days: 100, label: '100 ngày' },
  { days: 200, label: '200 ngày' },
  { days: 365, label: '365 ngày (1 năm)' },
  { days: 500, label: '500 ngày' },
  { days: 730, label: '730 ngày (2 năm)' },
  { days: 1000, label: '1.000 ngày' },
];

export const DAILY_SWEET_PROMPTS: readonly string[] = [
  'Hôm nay điều nhỏ xíu nào làm bạn nhớ tới nửa kia nhất? 💕',
  'Nếu cuối tuần này được đi trốn cùng nhau, bạn chọn Đà Lạt hay Phú Quốc? ✨',
  'Nhớ khen người thương một câu thật ngọt trước khi bắt đầu ván tiếp theo nhé 💕',
  'Bữa ăn ngon nhất mà hai đứa từng ăn cùng nhau là món gì nhỉ? 🍜',
  'Nếu chấm độ dễ thương của nửa kia hôm nay trên thang 10, bạn cho mấy điểm? 🌸',
  'Tối nay thắng game này thì người thua khao một ly trà sữa nhé! 🍵',
  'Kỷ niệm đầu tiên khiến bạn tim đập thình thịch với nửa kia là gì? 💓',
  'Nếu được tặng nhau 15 phút không điện thoại tối nay, hai đứa muốn làm gì? 🌙',
  'Một bài hát nghe lên là nghĩ ngay tới người yêu của bạn? 🎵',
  'Hôm nay nửa kia có mệt không — nhớ gửi một cái ôm thật chặt nha 🤗',
  'Trong 12 trò ở Góc Game Hai Đứa, trò nào hai đứa chơi cười nhiều nhất? 😄',
  'Lần gần nhất hai đứa chụp ảnh chung là ở đâu — sắp tới làm thêm bộ mới nhé 📸',
  'Điều gì ở nửa kia làm bạn thấy yên tâm nhất mỗi khi ở cạnh? 🌷',
  'Nếu hôm nay trời đổ mưa bất chợt, hai đứa đi ăn lẩu hay ở nhà xem phim? 🍲',
  'Nói nhỏ nghe xem: ai là người hay dỗi trước nhưng cũng dễ dỗ nhất? 😉',
  'Một chuyến du lịch trong mơ mà cả hai nhất định phải đi cùng nhau? ✈️',
  'Thử nhìn nửa kia 5 giây không cười — ai cười trước làm theo 1 yêu cầu nhẹ nhàng! 👀',
  'Món quà nhỏ xíu nào nửa kia từng tặng mà bạn vẫn nhớ mãi tới giờ? 🎁',
  'Nếu hai đứa mở chung một quán nhỏ, đó sẽ là quán cà phê hay tiệm bánh? ☕',
  'Hôm nay đã nói câu "Thương em / Thương anh" chưa đấy? 💌',
  'Ai là người thức khuya hơn và ai hay ngủ nướng cuối tuần hơn nào? 😴',
  'Nếu đổi vai cho nhau một ngày, bạn sẽ làm gì đầu tiên? 🎭',
  'Kể tên 3 thói quen đáng yêu nhất của người thương ngay lúc này! ✨',
  'Chiều nay tan làm, hai đứa muốn lượn phố ăn vặt món gì nhất? 🍰',
  'Một lời hứa dễ thương cho tuần mới của hai đứa nhé 🌈',
  'Điều bất ngờ nho nhỏ nào bạn muốn chuẩn bị cho nửa kia sắp tới? 🎀',
  'Nếu thắng ván tới, bạn muốn đổi lấy một cái hôn má hay 5 phút massage vai? 😘',
  'Mùa nào trong năm hai đứa thấy lãng mạn nhất khi nắm tay đi dạo? 🍂',
  'Gửi ngay một icon trái tim cho nửa kia để nạp đầy năng lượng yêu thương ❤️',
  'Cảm ơn vì đã luôn ở bên nhau — chơi thêm một ván thật vui tối nay nhé! 🎉',
];

const MS_PER_DAY = 86_400_000;

// In-memory fallback for Node / Vitest or restricted storage contexts
let memoryFallback: string | null = null;

function readStorage(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(LOVE_MEMORY_STORAGE_KEY);
    }
  } catch {
    // fallback below
  }
  return memoryFallback;
}

function writeStorage(value: string | null): void {
  try {
    if (typeof localStorage !== 'undefined') {
      if (value === null) {
        localStorage.removeItem(LOVE_MEMORY_STORAGE_KEY);
      } else {
        localStorage.setItem(LOVE_MEMORY_STORAGE_KEY, value);
      }
      return;
    }
  } catch {
    // fallback below
  }
  memoryFallback = value;
}

/**
 * Strictly parses a `YYYY-MM-DD` string into UTC midnight timestamp and components.
 * Returns `null` if format or calendar date is invalid (e.g., `2025-02-30`).
 */
export function parseIsoDateParts(
  dateStr: string | null | undefined
): { year: number; month: number; day: number; utcMs: number } | null {
  if (typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]); // 1..12
  const day = Number(match[3]); // 1..31

  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day, utcMs: utcDate.getTime() };
}

export function formatLocalDateIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatVietnameseNumber(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function buildMilestonesUpTo(daysTogether: number): LoveMilestone[] {
  const list: LoveMilestone[] = [...CORE_MILESTONES];
  const targetMax = Math.max(1200, daysTogether + 400);

  const byDays = new Map<number, LoveMilestone>();
  for (const m of list) {
    byDays.set(m.days, m);
  }

  // Add 100-day milestones beyond 1000
  for (let d = 1100; d <= targetMax; d += 100) {
    if (!byDays.has(d)) {
      byDays.set(d, { days: d, label: `${formatVietnameseNumber(d)} ngày` });
    }
  }

  // Add yearly anniversaries from year 3 onward
  for (let yr = 3; yr * 365 <= targetMax; yr++) {
    const d = yr * 365;
    byDays.set(d, {
      days: d,
      label: `${formatVietnameseNumber(d)} ngày (${yr} năm)`,
    });
  }

  return [...byDays.values()].sort((a, b) => a.days - b.days);
}

/**
 * Computes exact inclusive days together (`startDate` = Day 1),
 * calendar years/months/days breakdown, and upcoming milestone progress.
 * Returns `null` if `startDate` is missing, malformed, or in the future relative to `nowDate`.
 */
export function computeLoveStats(
  startDate: string | null | undefined,
  nowDate: Date = new Date()
): LoveStats | null {
  const start = parseIsoDateParts(startDate);
  if (!start) return null;
  if (!(nowDate instanceof Date) || Number.isNaN(nowDate.getTime())) return null;

  const nowYear = nowDate.getFullYear();
  const nowMonth = nowDate.getMonth() + 1;
  const nowDay = nowDate.getDate();
  const nowUtcMs = Date.UTC(nowYear, nowMonth - 1, nowDay);

  const diffDays = Math.floor((nowUtcMs - start.utcMs) / MS_PER_DAY);
  if (diffDays < 0) {
    // Future date is invalid for "days together"
    return null;
  }

  const daysTogether = diffDays + 1;

  // Calendar years / months / remaining days breakdown
  let years = nowYear - start.year;
  let months = nowMonth - start.month;
  let remainingDays = nowDay - start.day;

  if (remainingDays < 0) {
    months -= 1;
    const daysInPrevMonth = new Date(Date.UTC(nowYear, nowMonth - 1, 0)).getUTCDate();
    remainingDays += daysInPrevMonth;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const milestones = buildMilestonesUpTo(daysTogether);
  const todayMilestone = milestones.find((m) => m.days === daysTogether) ?? null;

  let previousMilestoneDays = 0;
  let nextMilestone: LoveMilestone = milestones[milestones.length - 1];
  for (const m of milestones) {
    if (m.days > daysTogether) {
      nextMilestone = m;
      break;
    }
    previousMilestoneDays = m.days;
  }

  const daysUntilNextMilestone = Math.max(1, nextMilestone.days - daysTogether);
  const span = Math.max(1, nextMilestone.days - previousMilestoneDays);
  const progressPercent = todayMilestone
    ? 100
    : Math.min(99, Math.max(1, Math.round(((daysTogether - previousMilestoneDays) / span) * 100)));

  return {
    startDate: `${start.year}-${String(start.month).padStart(2, '0')}-${String(start.day).padStart(2, '0')}`,
    daysTogether,
    years,
    months,
    remainingDays,
    previousMilestoneDays,
    nextMilestone,
    daysUntilNextMilestone,
    progressPercent,
    isMilestoneToday: todayMilestone !== null,
    todayMilestoneLabel: todayMilestone?.label ?? null,
  };
}

export function getDailyPromptIndex(date: Date = new Date()): number {
  const startOfYear = Date.UTC(date.getFullYear(), 0, 1);
  const todayUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const dayOfYear = Math.max(0, Math.floor((todayUtc - startOfYear) / MS_PER_DAY));
  return (date.getFullYear() * 366 + dayOfYear) % DAILY_SWEET_PROMPTS.length;
}

export function getDailyPrompt(date: Date = new Date()): string {
  return DAILY_SWEET_PROMPTS[getDailyPromptIndex(date)];
}

export function getShuffledPrompt(
  currentIndex: number,
  randFloat: () => number = Math.random
): { index: number; prompt: string } {
  const count = DAILY_SWEET_PROMPTS.length;
  if (count <= 1) {
    return { index: 0, prompt: DAILY_SWEET_PROMPTS[0] };
  }
  const safeRand = Math.min(0.9999999, Math.max(0, Number.isFinite(randFloat()) ? randFloat() : 0));
  const step = 1 + Math.floor(safeRand * (count - 1));
  const nextIndex = ((currentIndex % count) + count + step) % count;
  return {
    index: nextIndex,
    prompt: DAILY_SWEET_PROMPTS[nextIndex],
  };
}

export function loadLoveMemory(): LoveMemoryData {
  const raw = readStorage();
  if (!raw) return { ...DEFAULT_LOVE_MEMORY };

  try {
    const parsed = JSON.parse(raw) as Partial<LoveMemoryData>;
    const partnerA =
      typeof parsed.partnerA === 'string' && parsed.partnerA.trim().length > 0
        ? parsed.partnerA.trim().slice(0, 24)
        : DEFAULT_LOVE_MEMORY.partnerA;
    const partnerB =
      typeof parsed.partnerB === 'string' && parsed.partnerB.trim().length > 0
        ? parsed.partnerB.trim().slice(0, 24)
        : DEFAULT_LOVE_MEMORY.partnerB;
    const validStart = parseIsoDateParts(parsed.startDate) ? parsed.startDate!.trim() : null;
    return {
      partnerA,
      partnerB,
      startDate: validStart,
    };
  } catch {
    return { ...DEFAULT_LOVE_MEMORY };
  }
}

export function saveLoveMemory(data: LoveMemoryData): LoveMemoryData {
  const cleaned: LoveMemoryData = {
    partnerA: data.partnerA.trim().slice(0, 24) || DEFAULT_LOVE_MEMORY.partnerA,
    partnerB: data.partnerB.trim().slice(0, 24) || DEFAULT_LOVE_MEMORY.partnerB,
    startDate: parseIsoDateParts(data.startDate) ? data.startDate!.trim() : null,
  };
  writeStorage(JSON.stringify(cleaned));
  return cleaned;
}

export function resetLoveMemory(): void {
  writeStorage(null);
}
