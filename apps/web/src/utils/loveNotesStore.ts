import { useEffect, useState } from 'react';

export const LOVE_NOTES_STORAGE_KEY = 'gg2d_love_notes_v1';
const LOVE_NOTES_CHANGE_EVENT = 'gg2d-love-notes-change';
export const MAX_LOVE_NOTES = 60;

export type LoveNoteColor = 'rose' | 'amber' | 'sky' | 'mint';

export interface LoveNote {
  id: string;
  text: string;
  author: string;
  color: LoveNoteColor;
  pinned: boolean;
  hearts: number;
  createdAt: number;
}

export interface LoveNoteColorMeta {
  id: LoveNoteColor;
  label: string;
  swatchHex: string;
  lightBg: string;
  lightBorder: string;
  lightInk: string;
  darkBg: string;
  darkBorder: string;
  darkInk: string;
}

export const LOVE_NOTE_COLORS: readonly LoveNoteColorMeta[] = [
  {
    id: 'rose',
    label: 'Hồng Đào',
    swatchHex: '#FB7185',
    lightBg: 'bg-rose-50',
    lightBorder: 'border-rose-200',
    lightInk: 'text-rose-950',
    darkBg: 'bg-rose-950/65',
    darkBorder: 'border-rose-400/40',
    darkInk: 'text-rose-50',
  },
  {
    id: 'amber',
    label: 'Nắng Ấm',
    swatchHex: '#F59E0B',
    lightBg: 'bg-amber-50',
    lightBorder: 'border-amber-200',
    lightInk: 'text-amber-950',
    darkBg: 'bg-amber-950/60',
    darkBorder: 'border-amber-400/40',
    darkInk: 'text-amber-50',
  },
  {
    id: 'sky',
    label: 'Mây Trời',
    swatchHex: '#38BDF8',
    lightBg: 'bg-sky-50',
    lightBorder: 'border-sky-200',
    lightInk: 'text-sky-950',
    darkBg: 'bg-sky-950/65',
    darkBorder: 'border-sky-400/40',
    darkInk: 'text-sky-50',
  },
  {
    id: 'mint',
    label: 'Bạc Hà',
    swatchHex: '#10B981',
    lightBg: 'bg-emerald-50',
    lightBorder: 'border-emerald-200',
    lightInk: 'text-emerald-950',
    darkBg: 'bg-emerald-950/60',
    darkBorder: 'border-emerald-400/40',
    darkInk: 'text-emerald-50',
  },
] as const;

export const LOVE_NOTE_QUICK_IDEAS: readonly string[] = [
  'Tối nay đi ăn bún đậu mắm tôm nhé 💕',
  'Hôm nay em thắng Cờ Vua, anh nợ 1 ly trà đào 🍑',
  'Cuối tuần hai đứa đi dạo phố chụp ảnh kỷ niệm nha 📸',
  'Cảm ơn người thương luôn ở bên cạnh mỗi ngày ❤️',
] as const;

let memoryFallback: string | null = null;

function readStorage(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(LOVE_NOTES_STORAGE_KEY);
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
      localStorage.setItem(LOVE_NOTES_STORAGE_KEY, raw);
    }
  } catch {
    // ignore storage quota errors
  }
}

function broadcastChange(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(LOVE_NOTES_CHANGE_EVENT));
    }
  } catch {
    // ignore in non-DOM environments
  }
}

function isValidColor(color: unknown): color is LoveNoteColor {
  return color === 'rose' || color === 'amber' || color === 'sky' || color === 'mint';
}

export function getLoveNoteColorMeta(color: LoveNoteColor): LoveNoteColorMeta {
  return LOVE_NOTE_COLORS.find((c) => c.id === color) ?? LOVE_NOTE_COLORS[0];
}

function createStarterLoveNotes(): LoveNote[] {
  return [
    {
      id: 'ln_welcome_starter',
      text: 'Chào mừng hai bạn đến với Hộp Thư Tình Hẹn Hò! Hãy lưu lại những lời hứa ngọt ngào, kèo trà sữa và ý tưởng hẹn hò đáng yêu ở đây nhé 💕',
      author: 'Góc Game Hai Đứa',
      color: 'rose',
      pinned: true,
      hearts: 1,
      createdAt: Date.now(),
    },
  ];
}

function sortLoveNotes(notes: readonly LoveNote[]): LoveNote[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt - a.createdAt;
  });
}

function saveLoveNotes(notes: readonly LoveNote[]): LoveNote[] {
  const sorted = sortLoveNotes(notes).slice(0, MAX_LOVE_NOTES);
  writeStorage(JSON.stringify(sorted));
  broadcastChange();
  return sorted;
}

export function loadLoveNotes(): LoveNote[] {
  const raw = readStorage();
  if (raw === null) {
    return saveLoveNotes(createStarterLoveNotes());
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return saveLoveNotes(createStarterLoveNotes());
    }
    const valid: LoveNote[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      if (typeof r.id !== 'string' || typeof r.text !== 'string' || !r.text.trim()) continue;
      valid.push({
        id: r.id.trim(),
        text: r.text.trim().slice(0, 200),
        author:
          typeof r.author === 'string' && r.author.trim()
            ? r.author.trim().slice(0, 24)
            : 'Người thương',
        color: isValidColor(r.color) ? r.color : 'rose',
        pinned: Boolean(r.pinned),
        hearts: Math.max(0, Math.floor(Number(r.hearts) || 0)),
        createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
      });
    }
    return sortLoveNotes(valid);
  } catch {
    return saveLoveNotes(createStarterLoveNotes());
  }
}

export function addLoveNote(input: {
  text: string;
  author: string;
  color?: LoveNoteColor;
}): { ok: boolean; notes: LoveNote[]; note?: LoveNote; error?: string } {
  const current = loadLoveNotes();
  const trimmed = input.text.trim();
  if (!trimmed) {
    return { ok: false, notes: current, error: 'Hãy viết vài dòng ngọt ngào trước khi gửi nhé!' };
  }

  const note: LoveNote = {
    id: `ln_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    text: trimmed.slice(0, 200),
    author: input.author.trim().slice(0, 24) || 'Người thương',
    color: isValidColor(input.color) ? input.color : 'rose',
    pinned: false,
    hearts: 0,
    createdAt: Date.now(),
  };

  const next = saveLoveNotes([note, ...current]);
  return { ok: true, notes: next, note };
}

export function togglePinLoveNote(id: string): LoveNote[] {
  const current = loadLoveNotes();
  const updated = current.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n));
  return saveLoveNotes(updated);
}

export function heartLoveNote(id: string): LoveNote[] {
  const current = loadLoveNotes();
  const updated = current.map((n) => (n.id === id ? { ...n, hearts: n.hearts + 1 } : n));
  return saveLoveNotes(updated);
}

export function deleteLoveNote(id: string): LoveNote[] {
  const current = loadLoveNotes();
  const filtered = current.filter((n) => n.id !== id);
  return saveLoveNotes(filtered);
}

export function resetLoveNotes(): LoveNote[] {
  return saveLoveNotes(createStarterLoveNotes());
}

export function useLoveNotes(): LoveNote[] {
  const [notes, setNotes] = useState<LoveNote[]>(() => loadLoveNotes());

  useEffect(() => {
    const sync = () => setNotes(loadLoveNotes());
    window.addEventListener(LOVE_NOTES_CHANGE_EVENT, sync);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === LOVE_NOTES_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LOVE_NOTES_CHANGE_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return notes;
}
