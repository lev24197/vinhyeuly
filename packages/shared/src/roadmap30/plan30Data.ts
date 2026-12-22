import { DAYS_WEEK_1_2 } from './daysWeek12.js';
import { DAYS_WEEK_3_4 } from './daysWeek34.js';
import type { DayPlan, WeekMeta } from './types.js';

export const PLAN30_WEEKS: readonly WeekMeta[] = [
  {
    week: 1,
    title: 'Tuần 1: Khai Âm & Dựng Nét',
    subtitle: '21 thanh mẫu, 36 vận mẫu, 4 thanh đơn, 8 nét cơ bản & 7 quy tắc bút thuận',
    dayStart: 1,
    dayEnd: 7,
    milestoneLabel: 'Hoàn thành Tuần 1 · Nền Tảng Âm – Nét',
  },
  {
    week: 2,
    title: 'Tuần 2: Biến Điệu, 16 Cặp Thanh & Khung Câu Nền Tảng',
    subtitle: 'Biến điệu 3+3 / 一 / 不, ma trận 16 cặp thanh, 7 bài Ngữ pháp Cấp 1 & 22 bộ thủ',
    dayStart: 8,
    dayEnd: 14,
    milestoneLabel: 'Hoàn thành Tuần 2 · Vững Thanh – Chuẩn Khung',
  },
  {
    week: 3,
    title: 'Tuần 3: Hỏi–Phủ Định, Thời Gian–Địa Điểm & Gõ Pinyin IME',
    subtitle: 'Ngữ pháp Cấp 2–3 (g08–g19), bẫy 不 vs 没, trật tự STPVO & gõ Pinyin thực chiến',
    dayStart: 15,
    dayEnd: 21,
    milestoneLabel: 'Hoàn thành Tuần 3 · Đặt Câu & Gõ Thành Thạo',
  },
  {
    week: 4,
    title: 'Tuần 4: Trạng Thái, Hội Thoại Thực Chiến & Sẵn Sàng HSK 1–2',
    subtitle: 'Ngữ pháp Cấp 4 (g20–g26), hội thoại Shadowing #7–#12, tối ưu điểm yếu & tốt nghiệp',
    dayStart: 22,
    dayEnd: 30,
    milestoneLabel: 'Tốt nghiệp Lộ Trình 30 Ngày · Sẵn Sàng HSK 1–2',
  },
];

export const PLAN30_DAYS: readonly DayPlan[] = [...DAYS_WEEK_1_2, ...DAYS_WEEK_3_4];

export const PLAN30_DAY_MAP: ReadonlyMap<number, DayPlan> = new Map(
  PLAN30_DAYS.map((plan) => [plan.day, plan])
);

export function getDayPlan(day: number): DayPlan {
  const clamped = Math.max(1, Math.min(30, Math.round(day || 1)));
  return PLAN30_DAY_MAP.get(clamped) ?? PLAN30_DAYS[0];
}

export function getWeekMeta(week: 1 | 2 | 3 | 4): WeekMeta {
  return PLAN30_WEEKS.find((w) => w.week === week) ?? PLAN30_WEEKS[0];
}

export function getWeekDays(week: 1 | 2 | 3 | 4): DayPlan[] {
  return PLAN30_DAYS.filter((d) => d.week === week);
}
