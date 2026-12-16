export type DarePackId = 'romantic' | 'funny' | 'food' | 'custom';

export interface DareSlice {
  id: string;
  text: string;
  emoji: string;
}

export interface DarePackMeta {
  id: DarePackId;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
}

export const CUSTOM_DARES_STORAGE_KEY = 'gg2d_custom_dares_v1';
export const MIN_CUSTOM_DARES = 2;
export const MAX_CUSTOM_DARES = 12;

export const DARE_PACKS: readonly DarePackMeta[] = [
  {
    id: 'romantic',
    label: 'Lãng Mạn',
    shortLabel: 'Lãng Mạn',
    emoji: '💕',
    description: 'Những hành động ngọt ngào hâm nóng tình cảm hai đứa',
  },
  {
    id: 'funny',
    label: 'Thử Thách Vui',
    shortLabel: 'Thử Thách',
    emoji: '😆',
    description: 'Hình phạt đáng yêu cho người thua ván game',
  },
  {
    id: 'food',
    label: 'Hôm Nay Ăn Gì?',
    shortLabel: 'Ăn Gì?',
    emoji: '🍜',
    description: 'Chấm dứt câu hỏi khó nhất mỗi buổi hẹn hò',
  },
  {
    id: 'custom',
    label: 'Tự Tạo',
    shortLabel: 'Tự Tạo',
    emoji: '✏️',
    description: 'Tự thêm thử thách hoặc kèo riêng của hai bạn',
  },
];

export const PRESET_DARE_SLICES: Record<Exclude<DarePackId, 'custom'>, readonly DareSlice[]> = {
  romantic: [
    { id: 'rom_1', text: 'Hôn má 5 giây', emoji: '😘' },
    { id: 'rom_2', text: 'Ôm chặt 15 giây', emoji: '🤗' },
    { id: 'rom_3', text: 'Khen người thương 3 câu thật lòng', emoji: '💌' },
    { id: 'rom_4', text: 'Nắm tay đi dạo tối nay', emoji: '🌙' },
    { id: 'rom_5', text: 'Chụp 1 tấm ảnh đôi dễ thương', emoji: '📸' },
    { id: 'rom_6', text: 'Nhìn vào mắt nhau 10 giây không cười', emoji: '👀' },
    { id: 'rom_7', text: 'Hát tặng 1 đoạn bài hát', emoji: '🎤' },
    { id: 'rom_8', text: 'Viết 1 lời chúc dễ thương', emoji: '✨' },
    { id: 'rom_9', text: 'Gọi tên thân mật suốt 1 tiếng', emoji: '🍯' },
    { id: 'rom_10', text: 'Hứa hẹn 1 buổi đi chơi cuối tuần', emoji: '🌹' },
    { id: 'rom_11', text: 'Nói cảm ơn vì luôn ở bên nhau', emoji: '💖' },
  ],
  funny: [
    { id: 'fun_1', text: 'Người thua khao trà sữa', emoji: '🍵' },
    { id: 'fun_2', text: 'Massage vai 5 phút', emoji: '💆' },
    { id: 'fun_3', text: 'Làm mặt xấu chụp ảnh', emoji: '🤪' },
    { id: 'fun_4', text: 'Nói giọng dễ thương 3 phút', emoji: '🐱' },
    { id: 'fun_5', text: 'Nhảy 1 điệu tự do 15 giây', emoji: '💃' },
    { id: 'fun_6', text: 'Gọi món ăn người thắng chọn', emoji: '🍜' },
    { id: 'fun_7', text: 'Kể 1 bí mật nhỏ hồi xưa', emoji: '🤫' },
    { id: 'fun_8', text: 'Làm theo 1 yêu cầu nhẹ nhàng', emoji: '🎀' },
    { id: 'fun_9', text: 'Bắt chước dáng đi người yêu 10 giây', emoji: '🐧' },
    { id: 'fun_10', text: 'Đọc 1 câu thả thính không được cười', emoji: '😆' },
    { id: 'fun_11', text: 'Chụp ảnh tạo dáng siêu anh hùng', emoji: '⚡' },
  ],
  food: [
    { id: 'food_1', text: 'Lẩu nóng hổi', emoji: '🍲' },
    { id: 'food_2', text: 'Bún bò / Phở', emoji: '🍜' },
    { id: 'food_3', text: 'Đồ nướng BBQ', emoji: '🍖' },
    { id: 'food_4', text: 'Pizza & Gà rán', emoji: '🍕' },
    { id: 'food_5', text: 'Sushi / Đồ Nhật', emoji: '🍣' },
    { id: 'food_6', text: 'Bánh tráng trộn & Trà sữa', emoji: '🍵' },
    { id: 'food_7', text: 'Cơm nhà ấm cúng', emoji: '🍚' },
    { id: 'food_8', text: 'Cà phê & Bánh ngọt', emoji: '🍰' },
    { id: 'food_9', text: 'Bánh mì chảo / Bún đậu', emoji: '🥖' },
    { id: 'food_10', text: 'Kem mát lạnh & Chè ngọt', emoji: '🍨' },
  ],
};

export const DEFAULT_CUSTOM_DARES: readonly DareSlice[] = [
  { id: 'cus_1', text: 'Đi xem phim cuối tuần', emoji: '🎬' },
  { id: 'cus_2', text: 'Cùng nhau nấu một bữa tối', emoji: '🍳' },
  { id: 'cus_3', text: 'Đi uống trà chanh chém gió', emoji: '🍋' },
  { id: 'cus_4', text: 'Tặng 5 cái ôm thật ấm áp', emoji: '💕' },
];

export const CUSTOM_EMOJI_CHOICES: readonly string[] = [
  '💖',
  '🎁',
  '🍵',
  '🍕',
  '🎬',
  '🎤',
  '📸',
  '🌙',
  '⭐',
  '🎉',
];

let memoryCustomDares: DareSlice[] | null = null;

function hasLocalStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch {
    return false;
  }
}

function cloneSlices(slices: ReadonlyArray<DareSlice>): DareSlice[] {
  return slices.map((s) => ({ id: s.id, text: s.text, emoji: s.emoji }));
}

function isValidDareSlice(item: unknown): item is DareSlice {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return (
    typeof rec.id === 'string' &&
    rec.id.trim().length > 0 &&
    typeof rec.text === 'string' &&
    rec.text.trim().length > 0 &&
    typeof rec.emoji === 'string' &&
    rec.emoji.trim().length > 0
  );
}

export function loadCustomDares(): DareSlice[] {
  if (hasLocalStorage()) {
    try {
      const raw = localStorage.getItem(CUSTOM_DARES_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(isValidDareSlice).slice(0, MAX_CUSTOM_DARES);
          if (valid.length >= MIN_CUSTOM_DARES) {
            memoryCustomDares = cloneSlices(valid);
            return cloneSlices(valid);
          }
        }
      }
    } catch {
      // fall through to memory / defaults
    }
  }

  if (memoryCustomDares && memoryCustomDares.length >= MIN_CUSTOM_DARES) {
    return cloneSlices(memoryCustomDares);
  }
  return cloneSlices(DEFAULT_CUSTOM_DARES);
}

export function saveCustomDares(slices: ReadonlyArray<DareSlice>): DareSlice[] {
  const cleaned = slices
    .filter(isValidDareSlice)
    .slice(0, MAX_CUSTOM_DARES)
    .map((s) => ({
      id: s.id.trim(),
      text: s.text.trim().slice(0, 60),
      emoji: s.emoji.trim(),
    }));

  const toPersist = cleaned.length >= MIN_CUSTOM_DARES ? cleaned : cloneSlices(DEFAULT_CUSTOM_DARES);
  memoryCustomDares = cloneSlices(toPersist);

  if (hasLocalStorage()) {
    try {
      localStorage.setItem(CUSTOM_DARES_STORAGE_KEY, JSON.stringify(toPersist));
    } catch {
      // ignore quota / privacy mode errors
    }
  }

  return cloneSlices(toPersist);
}

export function addCustomDare(
  text: string,
  emoji = '💖'
): { ok: boolean; slices: DareSlice[]; error?: string } {
  const current = loadCustomDares();
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, slices: current, error: 'Hãy nhập nội dung ô vòng quay trước nhé!' };
  }
  if (current.length >= MAX_CUSTOM_DARES) {
    return {
      ok: false,
      slices: current,
      error: `Tối đa ${MAX_CUSTOM_DARES} ô trên vòng quay tự tạo!`,
    };
  }

  const next: DareSlice[] = [
    ...current,
    {
      id: `cus_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed.slice(0, 60),
      emoji: emoji.trim() || '💖',
    },
  ];
  return { ok: true, slices: saveCustomDares(next) };
}

export function removeCustomDare(
  id: string
): { ok: boolean; slices: DareSlice[]; error?: string } {
  const current = loadCustomDares();
  if (current.length <= MIN_CUSTOM_DARES) {
    return {
      ok: false,
      slices: current,
      error: `Vòng quay cần ít nhất ${MIN_CUSTOM_DARES} ô để quay!`,
    };
  }
  const filtered = current.filter((s) => s.id !== id);
  if (filtered.length === current.length) {
    return { ok: false, slices: current, error: 'Không tìm thấy ô cần xóa.' };
  }
  return { ok: true, slices: saveCustomDares(filtered) };
}

export function resetCustomDares(): DareSlice[] {
  return saveCustomDares(DEFAULT_CUSTOM_DARES);
}

export function getPackSlices(
  packId: DarePackId,
  customSlices?: ReadonlyArray<DareSlice>
): DareSlice[] {
  if (packId === 'custom') {
    return customSlices ? cloneSlices(customSlices) : loadCustomDares();
  }
  return cloneSlices(PRESET_DARE_SLICES[packId]);
}

export interface SpinOutcome {
  targetIndex: number;
  nextRotationDeg: number;
}

/**
 * Given a wheel whose slices `0..sliceCount-1` start clockwise from 12 o'clock
 * and a fixed top pointer at 0 degrees, returns which slice index sits directly
 * beneath the top pointer after rotating clockwise by `rotationDeg`.
 */
export function getSliceIndexAtRotation(sliceCount: number, rotationDeg: number): number {
  const n = Math.max(1, Math.floor(sliceCount));
  const sliceAngle = 360 / n;
  const pointerAngleOnWheel = (((-rotationDeg) % 360) + 360) % 360;
  return Math.floor(pointerAngleOnWheel / sliceAngle) % n;
}

/**
 * Pure deterministic spin helper: maps `randFloat` in `[0, 1)` to a target slice index
 * and computes a smooth clockwise `nextRotationDeg` (5–6 full revolutions forward from
 * `currentRotationDeg`) so the fixed 12-o'clock pointer lands cleanly inside the target wedge.
 */
export function pickSpinOutcome(
  sliceCount: number,
  currentRotationDeg: number,
  randFloat: number
): SpinOutcome {
  const n = Math.max(1, Math.floor(sliceCount));
  const safeCurrent = Number.isFinite(currentRotationDeg) ? currentRotationDeg : 0;
  const clamped = Math.min(0.999999999, Math.max(0, Number.isFinite(randFloat) ? randFloat : 0));

  const targetIndex = Math.floor(clamped * n);
  const withinSliceFrac = clamped * n - targetIndex; // [0, 1)
  const sliceAngle = 360 / n;

  // Keep landing angle safely inside [20%, 80%] of the target wedge away from divider lines
  const landingAngleOnWheel = targetIndex * sliceAngle + (0.2 + withinSliceFrac * 0.6) * sliceAngle;
  const desiredMod = (360 - (landingAngleOnWheel % 360)) % 360;
  const currentMod = ((safeCurrent % 360) + 360) % 360;
  const deltaMod = (desiredMod - currentMod + 360) % 360;

  const extraTurns = 5 + Math.floor(withinSliceFrac * 2); // 5 or 6 full spins
  const nextRotationDeg = safeCurrent + extraTurns * 360 + deltaMod;

  return {
    targetIndex,
    nextRotationDeg,
  };
}
