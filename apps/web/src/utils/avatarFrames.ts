import { useEffect, useState } from 'react';

export type AvatarFrameId = 'classic' | 'sakura' | 'gold' | 'aurora' | 'fire' | 'diamond';

export const AVATAR_FRAME_STORAGE_KEY = 'gg2d_avatar_frame_v1';
export const AVATAR_FRAME_CHANGE_EVENT = 'gg2d-avatar-frame-change';

export interface AvatarFrameDef {
  id: AvatarFrameId;
  name: string;
  shortName: string;
  emoji: string;
  unlockLevel: number;
  ringGradient: string;
  ringShadow: string;
  swatchColor: string;
  description: string;
}

export const AVATAR_FRAMES: readonly AvatarFrameDef[] = [
  {
    id: 'classic',
    name: 'Khung Cổ Điển',
    shortName: 'Cổ Điển',
    emoji: '✨',
    unlockLevel: 1,
    ringGradient: 'linear-gradient(135deg, #FDA4AF 0%, #F9A8D4 100%)',
    ringShadow: '0 2px 8px rgba(244, 63, 94, 0.25)',
    swatchColor: '#FDA4AF',
    description: 'Viền hồng nhẹ tinh tế, sẵn dùng ngay',
  },
  {
    id: 'sakura',
    name: 'Khung Anh Đào',
    shortName: 'Anh Đào',
    emoji: '🌸',
    unlockLevel: 1,
    ringGradient: 'linear-gradient(135deg, #FB7185 0%, #EC4899 52%, #FDE047 100%)',
    ringShadow: '0 3px 10px rgba(236, 72, 153, 0.36)',
    swatchColor: '#EC4899',
    description: 'Cánh hoa anh đào rực rỡ sắc xuân',
  },
  {
    id: 'gold',
    name: 'Khung Hoàng Kim',
    shortName: 'Hoàng Kim',
    emoji: '👑',
    unlockLevel: 2,
    ringGradient: 'linear-gradient(135deg, #FEF08A 0%, #F59E0B 50%, #D97706 100%)',
    ringShadow: '0 3px 12px rgba(245, 158, 11, 0.42)',
    swatchColor: '#F59E0B',
    description: 'Ánh vàng hoàng gia sang trọng (Mở ở Lv.2)',
  },
  {
    id: 'aurora',
    name: 'Khung Cực Quang',
    shortName: 'Cực Quang',
    emoji: '🌌',
    unlockLevel: 4,
    ringGradient: 'linear-gradient(135deg, #22D3EE 0%, #10B981 50%, #8B5CF6 100%)',
    ringShadow: '0 3px 12px rgba(6, 182, 212, 0.42)',
    swatchColor: '#06B6D4',
    description: 'Dải cực quang ngọc lục bảo (Mở ở Lv.4)',
  },
  {
    id: 'fire',
    name: 'Khung Rực Cháy',
    shortName: 'Rực Cháy',
    emoji: '🔥',
    unlockLevel: 7,
    ringGradient: 'linear-gradient(135deg, #FDE047 0%, #F97316 48%, #E11D48 100%)',
    ringShadow: '0 3px 14px rgba(239, 68, 68, 0.46)',
    swatchColor: '#F97316',
    description: 'Hào quang lửa chiến thắng bất bại (Mở ở Lv.7)',
  },
  {
    id: 'diamond',
    name: 'Khung Kim Cương',
    shortName: 'Kim Cương',
    emoji: '💎',
    unlockLevel: 10,
    ringGradient: 'linear-gradient(135deg, #E0F2FE 0%, #38BDF8 35%, #C084FC 70%, #F472B6 100%)',
    ringShadow: '0 4px 16px rgba(192, 132, 252, 0.5)',
    swatchColor: '#38BDF8',
    description: 'Hào quang kim cương huyền thoại (Mở ở Lv.10)',
  },
] as const;

export function isValidAvatarFrameId(value: unknown): value is AvatarFrameId {
  return (
    value === 'classic' ||
    value === 'sakura' ||
    value === 'gold' ||
    value === 'aurora' ||
    value === 'fire' ||
    value === 'diamond'
  );
}

export function getAvatarFrameById(id: string | AvatarFrameId): AvatarFrameDef {
  return AVATAR_FRAMES.find((frame) => frame.id === id) ?? AVATAR_FRAMES[0];
}

export function isAvatarFrameUnlocked(id: AvatarFrameId, coupleLevel: number): boolean {
  const frame = getAvatarFrameById(id);
  const safeLevel = Number.isFinite(coupleLevel) ? Math.max(1, Math.floor(coupleLevel)) : 1;
  return safeLevel >= frame.unlockLevel;
}

export function loadSelectedAvatarFrame(): AvatarFrameId {
  try {
    if (typeof localStorage === 'undefined') return 'classic';
    const raw = localStorage.getItem(AVATAR_FRAME_STORAGE_KEY);
    return isValidAvatarFrameId(raw) ? raw : 'classic';
  } catch {
    return 'classic';
  }
}

export function saveSelectedAvatarFrame(id: AvatarFrameId): AvatarFrameId {
  const safe: AvatarFrameId = isValidAvatarFrameId(id) ? id : 'classic';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AVATAR_FRAME_STORAGE_KEY, safe);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<AvatarFrameId>(AVATAR_FRAME_CHANGE_EVENT, { detail: safe }),
    );
  }
  return safe;
}

export function useSelectedAvatarFrame(): readonly [AvatarFrameId, (id: AvatarFrameId) => void] {
  const [frameId, setFrameIdState] = useState<AvatarFrameId>(() => loadSelectedAvatarFrame());

  useEffect(() => {
    const sync = () => setFrameIdState(loadSelectedAvatarFrame());

    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<AvatarFrameId>).detail;
      if (isValidAvatarFrameId(detail)) {
        setFrameIdState(detail);
      } else {
        sync();
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === AVATAR_FRAME_STORAGE_KEY) {
        sync();
      }
    };

    window.addEventListener(AVATAR_FRAME_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(AVATAR_FRAME_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const selectFrame = (id: AvatarFrameId) => {
    const safe = saveSelectedAvatarFrame(id);
    setFrameIdState(safe);
  };

  return [frameId, selectFrame] as const;
}
