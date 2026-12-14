export interface CoupleGameMeta {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  emoji: string;
  status: 'available' | 'coming_soon';
  playersLabel: string;
  durationLabel: string;
  accentFrom: string;
  accentTo: string;
  tags: string[];
}

export interface AvatarPreset {
  id: string;
  name: string;
  emoji: string;
  color: string;
  bgColor: string;
}

export const REACTION_EMOJIS = ['❤️', '😂', '😭', '😱', '🔥', '💸', '🎉', '😘'] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export const PLAYER_AVATARS: AvatarPreset[] = [
  { id: 'bear', name: 'Gấu Bông', emoji: '🐻', color: '#E11D48', bgColor: '#FFE4E6' },
  { id: 'bunny', name: 'Thỏ Trắng', emoji: '🐰', color: '#EA580C', bgColor: '#FFEDD5' },
  { id: 'cat', name: 'Mèo Mướp', emoji: '🐱', color: '#2563EB', bgColor: '#DBEAFE' },
  { id: 'fox', name: 'Cáo Nhỏ', emoji: '🦊', color: '#D97706', bgColor: '#FEF3C7' },
  { id: 'panda', name: 'Gấu Trúc', emoji: '🐼', color: '#059669', bgColor: '#D1FAE5' },
  { id: 'duck', name: 'Vịt Vàng', emoji: '🐥', color: '#9333EA', bgColor: '#F3E8FF' },
];

export const BOT_PRESETS: Array<{ name: string; avatarId: string }> = [
  { name: 'Bé Mèo Tỷ Phú', avatarId: 'cat' },
  { name: 'Chú Cáo Du Lịch', avatarId: 'fox' },
  { name: 'Gấu Trúc Thổ Địa', avatarId: 'panda' },
  { name: 'Vịt Vàng Mộng Mơ', avatarId: 'duck' },
];

export const COUPLE_GAMES: CoupleGameMeta[] = [
  {
    id: 'monopoly',
    name: 'Cờ Tỷ Phú',
    subtitle: 'Hành Trình Yêu Thương',
    description:
      'Cùng người yêu du lịch khắp 40 địa danh Việt Nam lãng mạn, mua đất xây resort, đấu giá gay cấn, giao dịch thương lượng và thả tim mỗi lượt đi!',
    emoji: '🏝️',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '20 – 45 phút',
    accentFrom: '#FF6B8B',
    accentTo: '#FF9A76',
    tags: ['Đầy đủ luật chuẩn', 'Du lịch Việt Nam', 'Online 2 người'],
  },
  {
    id: 'caro',
    name: 'Cờ Caro Tim Đôi',
    subtitle: 'Đấu Trí 5 Ô Liên Tiếp',
    description:
      'Bàn cờ caro vô cực với hiệu ứng tim bay, tính giờ lượt đi và chế độ trêu chọc siêu vui.',
    emoji: '💝',
    status: 'coming_soon',
    playersLabel: '2 người',
    durationLabel: '5 – 10 phút',
    accentFrom: '#A855F7',
    accentTo: '#EC4899',
    tags: ['Sắp ra mắt', 'Nhanh gọn'],
  },
  {
    id: 'ludo',
    name: 'Cờ Cá Ngựa Hẹn Hò',
    subtitle: 'Đua Ngựa Về Chuồng',
    description:
      'Đổ xí ngầu đá nhau về chuồng cực cay cú nhưng cũng cực đáng yêu cho buổi tối cuối tuần.',
    emoji: '🦄',
    status: 'coming_soon',
    playersLabel: '2 – 4 người',
    durationLabel: '15 – 25 phút',
    accentFrom: '#06B6D4',
    accentTo: '#3B82F6',
    tags: ['Sắp ra mắt', 'Vui nhộn'],
  },
  {
    id: 'draw-guess',
    name: 'Vẽ & Đoán Ý Nhau',
    subtitle: 'Kiểm Tra Độ Ăn Ý',
    description:
      'Một người vẽ, một người đoán các từ khóa kỷ niệm cặp đôi — cười bể bụng với tài hội họa của nửa kia.',
    emoji: '🎨',
    status: 'coming_soon',
    playersLabel: '2 người',
    durationLabel: '10 – 15 phút',
    accentFrom: '#F59E0B',
    accentTo: '#EF4444',
    tags: ['Sắp ra mắt', 'Sáng tạo'],
  },
];

export function getAvatarById(id: string): AvatarPreset {
  return PLAYER_AVATARS.find((a) => a.id === id) ?? PLAYER_AVATARS[0];
}
