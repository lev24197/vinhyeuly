import { useEffect, useState } from 'react';
import type { DareSlice } from './dares';

export const CUSTOM_DARE_STORE_KEY = 'gg2d_custom_dares_v2';
const CUSTOM_DARE_CHANGE_EVENT = 'gg2d-custom-dares-change';
export const MAX_CUSTOM_DARE_ITEMS = 16;

export type CustomDareCategory = 'romantic' | 'funny' | 'food' | 'reward';

export interface CustomDareItem {
  id: string;
  text: string;
  emoji: string;
  category: CustomDareCategory;
  createdAt: number;
}

export interface CustomDareCategoryMeta {
  id: CustomDareCategory;
  label: string;
  emoji: string;
}

export const CUSTOM_DARE_CATEGORIES: readonly CustomDareCategoryMeta[] = [
  { id: 'romantic', label: 'Lãng mạn', emoji: '💕' },
  { id: 'funny', label: 'Hình phạt vui', emoji: '😆' },
  { id: 'food', label: 'Kèo ăn uống', emoji: '🍜' },
  { id: 'reward', label: 'Phần thưởng', emoji: '🎁' },
] as const;

let memoryFallback: string | null = null;

function readStorage(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(CUSTOM_DARE_STORE_KEY);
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
      localStorage.setItem(CUSTOM_DARE_STORE_KEY, raw);
    }
  } catch {
    // ignore storage quota errors
  }
}

function broadcastChange(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(CUSTOM_DARE_CHANGE_EVENT));
    }
  } catch {
    // ignore in Node/non-DOM environments
  }
}

function isValidCategory(cat: unknown): cat is CustomDareCategory {
  return cat === 'romantic' || cat === 'funny' || cat === 'food' || cat === 'reward';
}

export function getCustomDareCategoryEmoji(category: CustomDareCategory): string {
  return CUSTOM_DARE_CATEGORIES.find((c) => c.id === category)?.emoji ?? '💖';
}

function isValidItem(raw: unknown): raw is CustomDareItem {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.trim().length > 0 &&
    typeof r.text === 'string' &&
    r.text.trim().length > 0
  );
}

export function loadCustomDares(): CustomDareItem[] {
  const raw = readStorage();
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidItem)
      .slice(0, MAX_CUSTOM_DARE_ITEMS)
      .map((item) => {
        const category: CustomDareCategory = isValidCategory(item.category)
          ? item.category
          : 'funny';
        return {
          id: item.id.trim(),
          text: item.text.trim().slice(0, 60),
          emoji:
            typeof item.emoji === 'string' && item.emoji.trim().length > 0
              ? item.emoji.trim()
              : getCustomDareCategoryEmoji(category),
          category,
          createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        };
      });
  } catch {
    return [];
  }
}

function saveCustomDares(items: readonly CustomDareItem[]): CustomDareItem[] {
  const cleaned = items.slice(0, MAX_CUSTOM_DARE_ITEMS);
  writeStorage(JSON.stringify(cleaned));
  broadcastChange();
  return cleaned;
}

export function addCustomDare(
  text: string,
  category: CustomDareCategory = 'funny',
  emoji?: string
): { ok: boolean; items: CustomDareItem[]; item?: CustomDareItem; error?: string } {
  const current = loadCustomDares();
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, items: current, error: 'Hãy nhập nội dung hình phạt / kèo trước nhé!' };
  }
  if (current.length >= MAX_CUSTOM_DARE_ITEMS) {
    return {
      ok: false,
      items: current,
      error: `Đã đạt tối đa ${MAX_CUSTOM_DARE_ITEMS} kèo tự tạo!`,
    };
  }

  const safeCategory: CustomDareCategory = isValidCategory(category) ? category : 'funny';
  const item: CustomDareItem = {
    id: `cd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    text: trimmed.slice(0, 60),
    emoji: emoji?.trim() || getCustomDareCategoryEmoji(safeCategory),
    category: safeCategory,
    createdAt: Date.now(),
  };

  const next = saveCustomDares([item, ...current]);
  return { ok: true, items: next, item };
}

export function removeCustomDare(id: string): {
  ok: boolean;
  items: CustomDareItem[];
  error?: string;
} {
  const current = loadCustomDares();
  const filtered = current.filter((item) => item.id !== id);
  if (filtered.length === current.length) {
    return { ok: false, items: current, error: 'Không tìm thấy kèo cần xóa.' };
  }
  return { ok: true, items: saveCustomDares(filtered) };
}

export function resetCustomDares(): CustomDareItem[] {
  return saveCustomDares([]);
}

/**
 * Converts stored CustomDareItems into DareSlice wedges for the wheel.
 */
export function toCustomDareSlices(items: readonly CustomDareItem[]): DareSlice[] {
  return items.map((item) => ({
    id: item.id,
    text: item.text,
    emoji: item.emoji,
  }));
}

export function useCustomDares(): CustomDareItem[] {
  const [items, setItems] = useState<CustomDareItem[]>(() => loadCustomDares());

  useEffect(() => {
    const sync = () => setItems(loadCustomDares());
    window.addEventListener(CUSTOM_DARE_CHANGE_EVENT, sync);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === CUSTOM_DARE_STORE_KEY) {
        sync();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CUSTOM_DARE_CHANGE_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return items;
}
