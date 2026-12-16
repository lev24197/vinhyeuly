import { useEffect, useState } from 'react';

export const COUPLE_PET_STORAGE_KEY = 'gg2d_couple_pet_v1';
const PET_CHANGE_EVENT = 'gg2d-couple-pet-change';
const MAX_PET_LEVEL = 20;

export type PetSpecies =
  | 'mochi_cat'
  | 'butter_dog'
  | 'cloud_bunny'
  | 'peach_fox'
  | 'matcha_panda'
  | 'cream_penguin';
export type PetStage = 0 | 1 | 2 | 3;

export interface CouplePetState {
  adopted: boolean;
  species: PetSpecies;
  name: string;
  level: number;
  exp: number;
  hunger: number; // 0..100 (100 = no bụng)
  happiness: number; // 0..100 (100 = cực vui)
  treats: number; // 🍪 Bánh Quy Tim earned from games
  lastFedAt: number | null;
  totalPets: number;
}

export interface PetStageInfo {
  stage: PetStage;
  title: string;
  emoji: string;
  level: number;
  expInLevel: number;
  expNeeded: number;
  progressPercent: number;
  nextStageLevel: number | null;
  moodText: string;
}

export interface PetSpeciesMeta {
  id: PetSpecies;
  name: string;
  defaultName: string;
  emoji: string;
  tagline: string;
  accentFrom: string;
  accentTo: string;
}

export const PET_SPECIES_LIST: readonly PetSpeciesMeta[] = [
  {
    id: 'mochi_cat',
    name: 'Mèo Mochi',
    defaultName: 'Mochi',
    emoji: '🐱',
    tagline: 'Mềm mịn hay dụi đầu và mê ngủ nướng',
    accentFrom: '#FB7185',
    accentTo: '#F472B6',
  },
  {
    id: 'butter_dog',
    name: 'Cún Bơ',
    defaultName: 'Bơ Nhỏ',
    emoji: '🐶',
    tagline: 'Trung thành vẫy đuôi cổ vũ mọi ván game',
    accentFrom: '#F59E0B',
    accentTo: '#FB923C',
  },
  {
    id: 'cloud_bunny',
    name: 'Thỏ Mây',
    defaultName: 'Bông Mây',
    emoji: '🐰',
    tagline: 'Tai dài bông xù siêu thích bánh quy tim',
    accentFrom: '#38BDF8',
    accentTo: '#A78BFA',
  },
  {
    id: 'peach_fox',
    name: 'Cáo Đào',
    defaultName: 'Đào Nhỏ',
    emoji: '🦊',
    tagline: 'Tinh nghịch lanh lợi và cực kỳ quấn chủ',
    accentFrom: '#F97316',
    accentTo: '#EC4899',
  },
  {
    id: 'matcha_panda',
    name: 'Gấu Trúc Matcha',
    defaultName: 'Pao Nhỏ',
    emoji: '🐼',
    tagline: 'Tròn ú ôm tre, hiền lành và thích cổ vũ hai bạn',
    accentFrom: '#10B981',
    accentTo: '#14B8A6',
  },
  {
    id: 'cream_penguin',
    name: 'Cánh Cụt Bông',
    defaultName: 'Bông Tuyết',
    emoji: '🐧',
    tagline: 'Lạch bạch đáng yêu, vỗ cánh ăn mừng mỗi ván thắng',
    accentFrom: '#0EA5E9',
    accentTo: '#6366F1',
  },
] as const;

export const PET_STAGE_META: Record<PetStage, { title: string; emoji: string; minLevel: number }> = {
  0: { title: 'Trứng Ấm', emoji: '🥚', minLevel: 1 },
  1: { title: 'Bé Con', emoji: '🐣', minLevel: 2 },
  2: { title: 'Thiếu Niên', emoji: '🌟', minLevel: 5 },
  3: { title: 'Linh Vật Tình Yêu', emoji: '👑', minLevel: 9 },
};

let memoryFallback: string | null = null;

function readStorage(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(COUPLE_PET_STORAGE_KEY);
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
      localStorage.setItem(COUPLE_PET_STORAGE_KEY, raw);
    }
  } catch {
    // ignore storage quota errors
  }
}

function broadcastChange(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(PET_CHANGE_EVENT));
    }
  } catch {
    // ignore in non-browser environments
  }
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function isValidSpecies(s: unknown): s is PetSpecies {
  return (
    s === 'mochi_cat' ||
    s === 'butter_dog' ||
    s === 'cloud_bunny' ||
    s === 'peach_fox' ||
    s === 'matcha_panda' ||
    s === 'cream_penguin'
  );
}

export function getPetSpeciesMeta(species: PetSpecies): PetSpeciesMeta {
  return PET_SPECIES_LIST.find((s) => s.id === species) ?? PET_SPECIES_LIST[0];
}

export function getPetExpNeededForLevel(level: number): number {
  const safe = Math.max(1, Math.min(MAX_PET_LEVEL, Math.floor(level)));
  return 50 + (safe - 1) * 15;
}

export function getPetStageForLevel(level: number): PetStage {
  if (level >= 9) return 3;
  if (level >= 5) return 2;
  if (level >= 2) return 1;
  return 0;
}

export function getPetStageInfo(state: CouplePetState): PetStageInfo {
  const stage = getPetStageForLevel(state.level);
  const meta = PET_STAGE_META[stage];
  const expNeeded = getPetExpNeededForLevel(state.level);
  const isMax = state.level >= MAX_PET_LEVEL;
  const expInLevel = Math.max(0, state.exp);
  const progressPercent = isMax ? 100 : Math.min(100, Math.round((expInLevel / expNeeded) * 100));
  const nextStageLevel = stage === 0 ? 2 : stage === 1 ? 5 : stage === 2 ? 9 : null;

  let moodText = 'Vui vẻ hạnh phúc 💕';
  if (state.hunger < 25) {
    moodText = 'Đang đói bụng, thèm bánh quy 🍪';
  } else if (state.happiness < 35) {
    moodText = 'Muốn được hai bạn vuốt ve 🥺';
  } else if (state.happiness >= 85 && state.hunger >= 75) {
    moodText = 'Siêu năng lượng & ngập tràn yêu thương ✨';
  }

  return {
    stage,
    title: meta.title,
    emoji: meta.emoji,
    level: state.level,
    expInLevel,
    expNeeded,
    progressPercent,
    nextStageLevel,
    moodText,
  };
}

export function getCouplePetSummary(state: CouplePetState): string | null {
  if (!state.adopted) return null;
  const sp = getPetSpeciesMeta(state.species);
  return `${sp.emoji} Lv.${state.level} · 🍪 ${state.treats}`;
}

function createInitialPetState(): CouplePetState {
  return {
    adopted: false,
    species: 'mochi_cat',
    name: 'Mochi',
    level: 1,
    exp: 0,
    hunger: 75,
    happiness: 80,
    treats: 3,
    lastFedAt: null,
    totalPets: 0,
  };
}

export function loadCouplePet(): CouplePetState {
  const raw = readStorage();
  if (!raw) return createInitialPetState();

  try {
    const p = JSON.parse(raw) as Partial<CouplePetState>;
    const species: PetSpecies = isValidSpecies(p.species) ? p.species : 'mochi_cat';
    const meta = getPetSpeciesMeta(species);
    return {
      adopted: Boolean(p.adopted),
      species,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 20) : meta.defaultName,
      level: Math.floor(clamp(Number(p.level) || 1, 1, MAX_PET_LEVEL)),
      exp: Math.max(0, Math.floor(Number(p.exp) || 0)),
      hunger: Math.floor(clamp(Number(p.hunger ?? 75), 0, 100)),
      happiness: Math.floor(clamp(Number(p.happiness ?? 80), 0, 100)),
      treats: Math.max(0, Math.floor(Number(p.treats ?? 3))),
      lastFedAt: typeof p.lastFedAt === 'number' ? p.lastFedAt : null,
      totalPets: Math.max(0, Math.floor(Number(p.totalPets) || 0)),
    };
  } catch {
    return createInitialPetState();
  }
}

function saveCouplePet(state: CouplePetState): void {
  writeStorage(JSON.stringify(state));
  broadcastChange();
}

function applyExpGain(
  state: CouplePetState,
  gain: number
): { state: CouplePetState; leveledUp: boolean } {
  let level = state.level;
  let exp = state.exp + Math.max(0, Math.floor(gain));
  let leveledUp = false;

  while (level < MAX_PET_LEVEL) {
    const needed = getPetExpNeededForLevel(level);
    if (exp < needed) break;
    exp -= needed;
    level += 1;
    leveledUp = true;
  }

  return {
    state: { ...state, level, exp },
    leveledUp,
  };
}

export function resetCouplePet(): CouplePetState {
  const fresh = createInitialPetState();
  saveCouplePet(fresh);
  return fresh;
}

export function adoptCouplePet(species: PetSpecies, name: string): CouplePetState {
  const current = loadCouplePet();
  const safeSpecies: PetSpecies = isValidSpecies(species) ? species : 'mochi_cat';
  const meta = getPetSpeciesMeta(safeSpecies);
  const cleanName = name.trim().slice(0, 20) || meta.defaultName;

  const next: CouplePetState = {
    adopted: true,
    species: safeSpecies,
    name: cleanName,
    level: 1,
    exp: 0,
    hunger: 75,
    happiness: 85,
    treats: Math.max(3, current.treats),
    lastFedAt: Date.now(),
    totalPets: 0,
  };

  saveCouplePet(next);
  return next;
}

export function renameCouplePet(name: string): CouplePetState {
  const current = loadCouplePet();
  const clean = name.trim().slice(0, 20);
  if (!clean) return current;
  const next: CouplePetState = { ...current, name: clean };
  saveCouplePet(next);
  return next;
}

export function awardPetTreats(amount: number): CouplePetState {
  const current = loadCouplePet();
  const delta = Math.max(0, Math.floor(Number(amount) || 0));
  if (delta <= 0) return current;
  const next: CouplePetState = { ...current, treats: current.treats + delta };
  saveCouplePet(next);
  return next;
}

export function feedCouplePet(): {
  state: CouplePetState;
  fed: boolean;
  leveledUp: boolean;
  error?: string;
} {
  const current = loadCouplePet();
  if (!current.adopted) {
    return { state: current, fed: false, leveledUp: false, error: 'Hãy nhận nuôi thú cưng trước nhé!' };
  }
  if (current.treats <= 0) {
    return {
      state: current,
      fed: false,
      leveledUp: false,
      error: 'Hết Bánh Quy Tim rồi — chơi thêm 1 ván để kiếm bánh quy nha! 🍪',
    };
  }

  const fedBase: CouplePetState = {
    ...current,
    treats: current.treats - 1,
    hunger: clamp(current.hunger + 28, 0, 100),
    happiness: clamp(current.happiness + 12, 0, 100),
    lastFedAt: Date.now(),
  };
  const { state: next, leveledUp } = applyExpGain(fedBase, 25);
  saveCouplePet(next);
  return { state: next, fed: true, leveledUp };
}

export function petCouplePet(): { state: CouplePetState; leveledUp: boolean } {
  const current = loadCouplePet();
  if (!current.adopted) {
    return { state: current, leveledUp: false };
  }
  const pattedBase: CouplePetState = {
    ...current,
    happiness: clamp(current.happiness + 8, 0, 100),
    totalPets: current.totalPets + 1,
  };
  const { state: next, leveledUp } = applyExpGain(pattedBase, 5);
  saveCouplePet(next);
  return { state: next, leveledUp };
}

export function playWithCouplePet(): {
  state: CouplePetState;
  played: boolean;
  leveledUp: boolean;
  error?: string;
} {
  const current = loadCouplePet();
  if (!current.adopted) {
    return { state: current, played: false, leveledUp: false, error: 'Hãy nhận nuôi thú cưng trước nhé!' };
  }
  if (current.hunger < 15) {
    return {
      state: current,
      played: false,
      leveledUp: false,
      error: 'Bé đang đói bụng quá, cho ăn Bánh Quy Tim trước khi chơi nhé! 🍪',
    };
  }

  const playedBase: CouplePetState = {
    ...current,
    hunger: clamp(current.hunger - 10, 0, 100),
    happiness: clamp(current.happiness + 18, 0, 100),
  };
  const { state: next, leveledUp } = applyExpGain(playedBase, 15);
  saveCouplePet(next);
  return { state: next, played: true, leveledUp };
}

export function useCouplePet(): CouplePetState {
  const [pet, setPet] = useState<CouplePetState>(() => loadCouplePet());

  useEffect(() => {
    const sync = () => setPet(loadCouplePet());
    window.addEventListener(PET_CHANGE_EVENT, sync);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === COUPLE_PET_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(PET_CHANGE_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return pet;
}
