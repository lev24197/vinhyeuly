import { useEffect, useState } from 'react';

export type AvatarFrameId =
  | 'classic'
  | 'sakura'
  | 'gold'
  | 'aurora'
  | 'fire'
  | 'diamond'
  | 'saigon_vintage'
  | 'lantern_100';

export const AVATAR_FRAME_STORAGE_KEY = 'gg2d_avatar_frame_v1';
export const AVATAR_FRAME_CHANGE_EVENT = 'gg2d-avatar-frame-change';

export interface AvatarFrameUnlockStats {
  totalMatches?: number;
  uniqueGamesPlayed?: number;
  unlockedBadges?: number;
}

export interface AvatarFrameDef {
  id: AvatarFrameId;
  name: string;
  shortName: string;
  emoji: string;
  unlockLevel: number;
  unlockMatches?: number;
  unlockDistinctGames?: number;
  unlockBadges?: number;
  unlockHint: string;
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
    unlockHint: 'Mở sẵn từ Lv.1',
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
    unlockHint: 'Mở sẵn từ Lv.1',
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
    unlockHint: 'Mở ở Lv.2',
    ringGradient: 'linear-gradient(135deg, #FEF08A 0%, #F59E0B 50%, #D97706 100%)',
    ringShadow: '0 3px 12px rgba(245, 158, 11, 0.42)',
    swatchColor: '#F59E0B',
    description: 'Ánh vàng hoàng gia sang trọng (Mở ở Lv.2)',
  },
  {
    id: 'saigon_vintage',
    name: 'Sài Gòn Cổ Điển',
    shortName: 'Sài Gòn',
    emoji: '☕',
    unlockLevel: 3,
    unlockMatches: 8,
    unlockHint: 'Chơi 8 trận hoặc Lv.3',
    ringGradient: 'linear-gradient(135deg, #FDE68A 0%, #D97706 42%, #78350F 74%, #F59E0B 100%)',
    ringShadow: '0 3px 14px rgba(180, 83, 9, 0.46), inset 0 0 0 1px rgba(254, 243, 199, 0.72)',
    swatchColor: '#B45309',
    description: 'Viền đôi cà phê sữa đá ấm áp (Mở khi chơi >= 8 trận hoặc Lv.3)',
  },
  {
    id: 'aurora',
    name: 'Khung Cực Quang',
    shortName: 'Cực Quang',
    emoji: '🌌',
    unlockLevel: 4,
    unlockHint: 'Mở ở Lv.4',
    ringGradient: 'linear-gradient(135deg, #22D3EE 0%, #10B981 50%, #8B5CF6 100%)',
    ringShadow: '0 3px 12px rgba(6, 182, 212, 0.42)',
    swatchColor: '#06B6D4',
    description: 'Dải cực quang ngọc lục bảo (Mở ở Lv.4)',
  },
  {
    id: 'lantern_100',
    name: 'Đèn Trời #100',
    shortName: 'Đèn Trời',
    emoji: '🏮',
    unlockLevel: 6,
    unlockDistinctGames: 10,
    unlockBadges: 12,
    unlockHint: 'Thử 10 trò, 12 huy hiệu hoặc Lv.6',
    ringGradient: 'linear-gradient(135deg, #FEF08A 0%, #EF4444 38%, #B91C1C 68%, #F59E0B 100%)',
    ringShadow: '0 4px 16px rgba(220, 38, 38, 0.52), inset 0 0 0 1px rgba(254, 240, 138, 0.75)',
    swatchColor: '#DC2626',
    description: 'Viền đôi đỏ-vàng Hội An rực rỡ (Mở khi thử >= 10 trò, >= 12 huy hiệu hoặc Lv.6)',
  },
  {
    id: 'fire',
    name: 'Khung Rực Cháy',
    shortName: 'Rực Cháy',
    emoji: '🔥',
    unlockLevel: 7,
    unlockHint: 'Mở ở Lv.7',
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
    unlockHint: 'Mở ở Lv.10',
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
    value === 'saigon_vintage' ||
    value === 'aurora' ||
    value === 'lantern_100' ||
    value === 'fire' ||
    value === 'diamond'
  );
}

export function getAvatarFrameById(id: string | AvatarFrameId): AvatarFrameDef {
  return AVATAR_FRAMES.find((frame) => frame.id === id) ?? AVATAR_FRAMES[0];
}

export function isAvatarFrameUnlocked(
  id: AvatarFrameId,
  coupleLevel: number,
  stats?: AvatarFrameUnlockStats,
): boolean {
  const frame = getAvatarFrameById(id);
  const safeLevel = Number.isFinite(coupleLevel) ? Math.max(1, Math.floor(coupleLevel)) : 1;
  if (safeLevel >= frame.unlockLevel) return true;
  if (stats) {
    if (
      frame.unlockMatches !== undefined &&
      (stats.totalMatches ?? 0) >= frame.unlockMatches
    ) {
      return true;
    }
    if (
      frame.unlockDistinctGames !== undefined &&
      (stats.uniqueGamesPlayed ?? 0) >= frame.unlockDistinctGames
    ) {
      return true;
    }
    if (
      frame.unlockBadges !== undefined &&
      (stats.unlockedBadges ?? 0) >= frame.unlockBadges
    ) {
      return true;
    }
  }
  return false;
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
