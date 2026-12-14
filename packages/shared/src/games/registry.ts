export type GameId =
  | 'monopoly'
  | 'caro'
  | 'tienlen'
  | 'ludo'
  | 'drawguess'
  | 'lieng'
  | 'phom'
  | 'xidach'
  | 'uno'
  | 'battleship'
  | 'couplequiz'
  | 'memory'
  | 'connect4'
  | 'airhockey'
  | 'samloc'
  | 'noitu'
  | 'maubinh'
  | 'poker'
  | 'baicao'
  | 'catte'
  | 'xito'
  | 'baitan';

export const ALL_GAME_IDS: readonly GameId[] = [
  'monopoly',
  'caro',
  'tienlen',
  'ludo',
  'drawguess',
  'lieng',
  'phom',
  'xidach',
  'uno',
  'battleship',
  'couplequiz',
  'memory',
  'connect4',
  'airhockey',
  'samloc',
  'noitu',
  'maubinh',
  'poker',
  'baicao',
  'catte',
  'xito',
  'baitan',
] as const;

export type GameCategory = 'board' | 'card' | 'couple';

export function isGameId(value: unknown): value is GameId {
  return typeof value === 'string' && (ALL_GAME_IDS as readonly string[]).includes(value);
}

export interface CoupleGameMeta {
  id: GameId;
  name: string;
  subtitle: string;
  description: string;
  emoji: string;
  status: 'available' | 'coming_soon';
  playersLabel: string;
  durationLabel: string;
  minPlayers: number;
  maxPlayers: number;
  category: GameCategory;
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
    minPlayers: 2,
    maxPlayers: 4,
    category: 'board',
    accentFrom: '#FF6B8B',
    accentTo: '#FF9A76',
    tags: ['Đầy đủ luật chuẩn', 'Du lịch Việt Nam', 'Online 2-4 người'],
  },
  {
    id: 'caro',
    name: 'Cờ Caro Tim Đôi',
    subtitle: 'Đấu Trí 5 Ô Liên Tiếp',
    description:
      'Bàn cờ caro 15×15 ấm áp với quân tim đỏ – tim xanh, tính năng xin đi lại cặp đôi siêu dễ thương và Bot AI thông minh.',
    emoji: '💝',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'board',
    accentFrom: '#A855F7',
    accentTo: '#EC4899',
    tags: ['Đấu trí 15×15', 'Xin đi lại', 'Nhanh gọn'],
  },
  {
    id: 'tienlen',
    name: 'Tiến Lên Miền Nam',
    subtitle: 'Chặt Heo Cực Cháy',
    description:
      'Đủ luật Tiến Lên Miền Nam chuẩn chỉnh: Đôi thông, Tứ quý chặt Heo, Tới Trắng ăn trọn và sới bài xanh mướt trên điện thoại ngang.',
    emoji: '🎴',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#10B981',
    accentTo: '#059669',
    tags: ['Chặt Heo', 'Tới Trắng', '52 lá chuẩn'],
  },
  {
    id: 'ludo',
    name: 'Cờ Cá Ngựa Hẹn Hò',
    subtitle: 'Đua Ngựa Về Chuồng',
    description:
      'Đổ xí ngầu xuất quân trên 1 & 6, canh ô sao an toàn và đá ngựa về chuồng cực cay cú nhưng cũng cực đáng yêu cho buổi tối cuối tuần.',
    emoji: '🦄',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '15 – 25 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'board',
    accentFrom: '#06B6D4',
    accentTo: '#3B82F6',
    tags: ['Đá ngựa cực cay', 'Ô sao an toàn', 'Vui nhộn'],
  },
  {
    id: 'drawguess',
    name: 'Vẽ & Đoán Ý Nhau',
    subtitle: 'Kiểm Tra Độ Ăn Ý',
    description:
      'Một người trổ tài vẽ tay, một người đoán từ khóa tiếng Việt không cần dấu — cười bể bụng với hơn 170 chủ đề hẹn hò & ẩm thực.',
    emoji: '🎨',
    status: 'available',
    playersLabel: '2 – 4 người',
    durationLabel: '10 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'couple',
    accentFrom: '#F59E0B',
    accentTo: '#EF4444',
    tags: ['170+ từ tiếng Việt', 'Đoán không dấu', 'Sáng tạo'],
  },
  {
    id: 'lieng',
    name: 'Liêng Ba Cây',
    subtitle: 'Tố Căng Não Cực Nhanh',
    description:
      'Chia 3 lá bài tính Sáp, Liêng, Ảnh và Điểm — cân não Tố, Theo, Úp bài hay Tất tay cực gay cấn trên bàn nhung lãng mạn.',
    emoji: '🔥',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#EF4444',
    accentTo: '#F97316',
    tags: ['Sáp • Liêng • Ảnh', 'Tố & Tất tay', 'Cực nhanh'],
  },
  {
    id: 'phom',
    name: 'Phỏm (Tá Lả)',
    subtitle: 'Ăn Chốt Ù Tròn Đỉnh Cao',
    description:
      'Bộ môn bài trí tuệ kinh điển: câu bài, ăn bài tạo phỏm, hạ phỏm & gửi bài khéo léo, săn Ù tròn cực đã tay cùng người thương.',
    emoji: '🂡',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '10 – 20 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#6366F1',
    accentTo: '#8B5CF6',
    tags: ['Ăn bài & Gửi bài', 'Ù tròn • Tránh Móm', 'Chiến thuật'],
  },
  {
    id: 'xidach',
    name: 'Xì Dách',
    subtitle: 'Săn Xì Bàng & Ngũ Linh',
    description:
      'Đấu trí cân não cùng Nhà Cái — rút bài canh 21 điểm, săn Xì Bàng, Xì Dách, Ngũ Linh ăn gấp đôi và đổi phiên Nhà Cái mỗi ván!',
    emoji: '♠️',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#BE123C',
    accentTo: '#E11D48',
    tags: ['Xì Bàng • Xì Dách', 'Ngũ Linh 5 lá', 'Đổi Nhà Cái'],
  },
  {
    id: 'uno',
    name: 'Uno Tình Yêu',
    subtitle: 'Hô UNO Cực Cháy',
    description:
      'Bộ bài 108 lá chuẩn quốc tế: chồng +2 liên hoàn, đổi màu bất ngờ, hô UNO đúng lúc và bắt lỗi đối phương quên hô!',
    emoji: '🃏',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#E11D48',
    accentTo: '#F59E0B',
    tags: ['108 lá chuẩn', 'Chồng +2 • Đổi chiều', 'Bắt lỗi UNO'],
  },
  {
    id: 'battleship',
    name: 'Bắn Tàu Hải Chiến',
    subtitle: 'Đấu Trí Radar 10×10',
    description:
      'Dàn trận 5 tàu chiến trên biển xanh 10×10, dò tọa độ trên radar đối phương — bắn trúng bắn tiếp tới khi đánh chìm toàn bộ hạm đội!',
    emoji: '🚢',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '10 – 15 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'board',
    accentFrom: '#0284C7',
    accentTo: '#2563EB',
    tags: ['2 bản đồ 10×10', '5 tàu chiến', 'Bắn trúng bắn tiếp'],
  },
  {
    id: 'couplequiz',
    name: 'Hiểu Nhau Bao Nhiêu %',
    subtitle: 'Đo Độ Tâm Đầu Ý Hợp',
    description:
      'Cùng khóa đáp án bí mật cho 68 câu hỏi cặp đôi siêu vui & bất ngờ — xem hai đứa ăn ý bao nhiêu phần trăm và nhận chứng nhận tình yêu!',
    emoji: '💘',
    status: 'available',
    playersLabel: '2 – 4 người',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'couple',
    accentFrom: '#EC4899',
    accentTo: '#F43F5E',
    tags: ['68 câu hỏi', 'Khóa đáp án bí mật', 'Chứng nhận %'],
  },
  {
    id: 'memory',
    name: 'Lật Thẻ Ký Ức',
    subtitle: 'Đấu Trí Ghi Nhớ 6×4',
    description:
      'Lật mở từng cặp thẻ ký ức dễ thương, giữ lượt khi lật trúng và tích chuỗi Combo liên hoàn để vượt mặt người thương!',
    emoji: '🧠',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'couple',
    accentFrom: '#8B5CF6',
    accentTo: '#06B6D4',
    tags: ['Lật thẻ 3D', 'Combo liên hoàn', 'Siêu vui'],
  },
  {
    id: 'connect4',
    name: 'Thả Xu 4 Hàng',
    subtitle: 'Connect 4 Trọng Lực 7×6',
    description:
      'Thả quân rơi theo trọng lực xếp 4 hàng ngang – dọc – chéo liên tiếp, đấu trí cực cuốn với Bot Minimax thông minh hoặc người thương!',
    emoji: '🔴',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '3 – 8 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'board',
    accentFrom: '#E11D48',
    accentTo: '#F59E0B',
    tags: ['Bảng 7×6', 'Bot Minimax', 'Nhanh & Gay cấn'],
  },
  {
    id: 'airhockey',
    name: 'Khúc Côn Cầu Bàn',
    subtitle: 'Đa Chạm 60fps Siêu Mượt',
    description:
      'Đấu khúc côn cầu tốc độ cao 60fps ngay trên điện thoại ngang — hỗ trợ 2 ngón đa chạm cùng lúc trên 1 máy hoặc đấu Bot AI siêu phản xạ!',
    emoji: '🏒',
    status: 'available',
    playersLabel: '2 người (Đa chạm / Bot AI)',
    durationLabel: '3 – 6 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'couple',
    accentFrom: '#06B6D4',
    accentTo: '#EC4899',
    tags: ['60fps Đa chạm', 'Phản xạ nhanh', 'Màn hình ngang'],
  },
  {
    id: 'samloc',
    name: 'Sâm Lốc',
    subtitle: '10 Lá Tốc Độ • Báo Sâm x2',
    description:
      'Đánh bài miền Bắc cực cuốn: chia 10 lá, so điểm không phân chất, Báo Sâm ăn gấp đôi, Đền Sâm kịch tính, Tứ quý chặt Heo và Báo 1 lá!',
    emoji: '⚡',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#4F46E5',
    accentTo: '#D97706',
    tags: ['10 lá tốc độ', 'Báo Sâm x2', 'Tứ quý chặt 2'],
  },
  {
    id: 'noitu',
    name: 'Nối Từ Tiếng Việt',
    subtitle: 'Đấu Trí Từ Vựng 2.200+ Từ',
    description:
      'Nối đuôi từ ghép 2 tiếng chuẩn tiếng Việt (Hạnh phúc → Phúc hậu → Hậu đậu...) với hơn 2.200 từ thông dụng, gõ không dấu siêu nhanh, Từ Độc +50 điểm & đấu 3 tim!',
    emoji: '🔤',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'couple',
    accentFrom: '#0EA5E9',
    accentTo: '#6366F1',
    tags: ['2.200+ từ Việt', 'Hỗ trợ không dấu', 'Từ độc +50đ'],
  },
  {
    id: 'maubinh',
    name: 'Mậu Binh',
    subtitle: 'Binh Xập Xám 13 Lá • 3 Chi',
    description:
      'Xếp 13 lá thành 3 chi Đầu – Giữa – Cuối tránh Binh Lủng, săn Mậu Binh Tới Trắng, Sập 3 Chi ăn gấp đôi và nút ✨ Xếp Gợi Ý thông minh 1 chạm!',
    emoji: '🀄',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '8 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#059669',
    accentTo: '#D97706',
    tags: ['13 lá • 3 Chi', '✨ Xếp gợi ý AI', 'Sập 3 chi x2'],
  },
  {
    id: 'poker',
    name: "Poker Hold'em",
    subtitle: "Texas Hold'em 4 Vòng Tố",
    description:
      'Đấu trí Poker quốc tế chuẩn chỉnh qua 4 vòng Pre-Flop, Flop, Turn, River — lật 5 lá bài chung, Tố / Theo / Tất tay Side-Pot và săn Sảnh Chúa đỉnh cao!',
    emoji: '♠️',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '10 – 20 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#047857',
    accentTo: '#111827',
    tags: ['5 lá chung', '4 vòng Tố', 'All-In Side Pot'],
  },
  {
    id: 'baicao',
    name: 'Bài Cào / Ba Cây',
    subtitle: 'Nặn 3 Lá • Sáp x3 • Ba Tây x2',
    description:
      'Chia 3 lá bài Tết nặn từng lá cực hồi hộp! Chọn Cào Rùa ăn trọn Pot hoặc Cào Cái 1v1 so Sáp x3, Ba Tây x2 và 9 Nút siêu nhanh vui!',
    emoji: '🎴',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '3 – 8 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#DC2626',
    accentTo: '#D97706',
    tags: ['Nặn từng lá 3D', 'Cào Rùa & Cào Cái', 'Sáp x3 • Ba Tây x2'],
  },
  {
    id: 'catte',
    name: 'Cát Tê 6 Lá',
    subtitle: 'Sắc Tê Miền Nam • Chưng Bài',
    description:
      'Bộ môn bài 6 lá miền Nam kinh điển: giữ Tồn qua 4 vòng tránh Chết Tùng, cướp quyền Chưng bài vòng 5 và lật lá cuối định đoạt kịch tính!',
    emoji: '🃏',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 12 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#7C3AED',
    accentTo: '#C026D3',
    tags: ['6 lá kinh điển', 'Giữ Tồn • Chưng bài', 'Thắng Trắng'],
  },
  {
    id: 'xito',
    name: 'Xì Tố 5 Lá',
    subtitle: 'Bộ 32 Lá (7–A) • 4 Lá Ngửa',
    description:
      'Cân não Xì Tố chuẩn Việt chỉ dùng 32 lá từ 7 đến Át: 1 lá Tẩy bí mật + 4 lá ngửa dần mỗi vòng, đọc bài đối thủ để Tố hoặc Tất tay!',
    emoji: '♥️',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#1D4ED8',
    accentTo: '#7C3AED',
    tags: ['32 lá (7–A)', '1 Tẩy + 4 Ngửa', 'Tố 4 vòng'],
  },
  {
    id: 'baitan',
    name: 'Bài Tấn',
    subtitle: 'Tấn Công • Đỡ Bài • Chất Chưởng',
    description:
      'Đấu trí Bài Tấn (Durak Việt): chia 8 lá, bốc Chất Chưởng, nối lượt Tấn cùng số cực gắt — ép đối thủ Ôm bài hoặc dọn sạch tay về nhất!',
    emoji: '⚔️',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '8 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#B45309',
    accentTo: '#059669',
    tags: ['8 lá • Chất Chưởng', 'Nối Tấn cùng số', 'Ép Ôm bài'],
  },
];

export function getGameMeta(id: GameId): CoupleGameMeta {
  return COUPLE_GAMES.find((g) => g.id === id) ?? COUPLE_GAMES[0];
}

export function getAvatarById(id: string): AvatarPreset {
  return PLAYER_AVATARS.find((a) => a.id === id) ?? PLAYER_AVATARS[0];
}
