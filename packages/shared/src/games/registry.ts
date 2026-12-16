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
  | 'baitan'
  | 'tienlenmb'
  | 'blackjack'
  | 'crazy8'
  | 'cardwar'
  | 'chess'
  | 'xiangqi'
  | 'othello'
  | 'checkers'
  | 'oanquan'
  | 'baucua'
  | 'taixiu'
  | 'snakesladders'
  | 'yahtzee'
  | 'billiards'
  | 'pong'
  | 'minesweeper'
  | 'dotsboxes'
  | 'hangman'
  | 'game2048'
  | 'truthordare'
  | 'minisoccer'
  | 'tetrisduel'
  | 'bubbleshooter'
  | 'lovematch'
  | 'snakebattle'
  | 'suikaduel'
  | 'darts'
  | 'rhythmtap';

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
  'tienlenmb',
  'blackjack',
  'crazy8',
  'cardwar',
  'chess',
  'xiangqi',
  'othello',
  'checkers',
  'oanquan',
  'baucua',
  'taixiu',
  'snakesladders',
  'yahtzee',
  'billiards',
  'pong',
  'minesweeper',
  'dotsboxes',
  'hangman',
  'game2048',
  'truthordare',
  'minisoccer',
  'tetrisduel',
  'bubbleshooter',
  'lovematch',
  'snakebattle',
  'suikaduel',
  'darts',
  'rhythmtap',
] as const;

export type GameCategory = 'card' | 'board' | 'folk' | 'arcade' | 'couple';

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
    category: 'arcade',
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
  {
    id: 'tienlenmb',
    name: 'Tiến Lên Miền Bắc',
    subtitle: 'Đồng Chất • Đồng Màu • Chuẩn Bắc',
    description:
      'Luật Tiến Lên Miền Bắc chuẩn chỉnh: Đôi/Sám đồng màu Đỏ–Đen, Sảnh & Rác đồng chất, Tứ quý & 3 đôi thông chặt Heo, cảnh báo Thối 2 và Tới Trắng!',
    emoji: '🎴',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '8 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#047857',
    accentTo: '#0EA5E9',
    tags: ['Đồng chất đồng màu', 'Chặt Heo', 'Luật chuẩn Bắc'],
  },
  {
    id: 'blackjack',
    name: 'Blackjack 21',
    subtitle: 'Casino 4 Bộ • Double & Split',
    description:
      'Trải nghiệm Blackjack Casino đích thực: hộp 4 bộ bài, cược chip linh hoạt, Gấp Đôi (Double ×2), Tách Đôi (Split 2 tay), Bảo Hiểm khi Nhà Cái lộ Át và thưởng Blackjack 3:2!',
    emoji: '♠️',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 12 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#065F46',
    accentTo: '#D97706',
    tags: ['Double ×2 • Split', 'Bảo hiểm 2:1', 'Blackjack 3:2'],
  },
  {
    id: 'crazy8',
    name: 'Bài Tám Điên',
    subtitle: 'Crazy Eights • Số 8 Đổi Chất',
    description:
      'Đánh nhanh rút gọn cực vui: nối cùng số hoặc cùng chất, lá 8 quyền năng đổi chất tùy ý, lá 2 cộng dồn +2, lá J nhảy lượt và lá Q đảo chiều!',
    emoji: '🎱',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#7C3AED',
    accentTo: '#EC4899',
    tags: ['Số 8 đổi chất', 'Chồng +2 • Đảo chiều', 'Siêu vui'],
  },
  {
    id: 'cardwar',
    name: 'Chiến Trận Bài',
    subtitle: '3 Làn Chiến Thuật • War Cực Cháy',
    description:
      'Cầm 3 lá chiến thuật trên tay, cùng tung 1 lá đọ sức! Gặp hòa lập tức nổ CHIẾN TRANH (WAR) úp bài cược cả kho chiến lợi phẩm cực kịch tính!',
    emoji: '⚔️',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'card',
    accentFrom: '#DC2626',
    accentTo: '#7C3AED',
    tags: ['3 lá chiến thuật', 'Hòa nổ Chiến Tranh', 'Nhanh gọn'],
  },
  {
    id: 'chess',
    name: 'Cờ Vua 3D',
    subtitle: 'Hoàng Gia Three.js • Luật FIDE',
    description:
      'Bàn cờ vua 3D hoàng gia chuẩn FIDE đầy đủ Nhập thành, Bắt tốt qua đường, Phong hậu, Chiếu bí và chuyển đổi 3D / 2D mượt mà cùng Bot AI Alpha-Beta!',
    emoji: '♟️',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '10 – 25 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'board',
    accentFrom: '#92400E',
    accentTo: '#D97706',
    tags: ['Bàn 3D Three.js', 'Đủ luật FIDE', 'Bot Alpha-Beta'],
  },
  {
    id: 'xiangqi',
    name: 'Cờ Tướng',
    subtitle: 'Sở Hà Hán Giới • Đấu Trí Việt',
    description:
      'Bàn Cờ Tướng 9×10 sơn mài chuẩn Việt: Pháo nổ qua ngòi, Mã cản chân, Tượng không qua sông, chống Lộ Mặt Tướng và Bot AI tinh nhuệ!',
    emoji: '🏮',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '10 – 25 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'board',
    accentFrom: '#B91C1C',
    accentTo: '#D97706',
    tags: ['Sở Hà Hán Giới', 'Chuẩn luật Việt', 'Đấu trí sâu'],
  },
  {
    id: 'othello',
    name: 'Cờ Lật Othello',
    subtitle: 'Reversi 8×8 • Lật Quân 3D',
    description:
      'Kẹp góc đảo ngược thế cờ chỉ trong 1 nước đi! Hiệu ứng lật quân 3D cực đã mắt, tự động chuyển lượt khi hết nước và Bot AI săn góc thông minh!',
    emoji: '⚫',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '5 – 12 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'board',
    accentFrom: '#059669',
    accentTo: '#1E293B',
    tags: ['Lật quân 3D', 'Bàn 8×8', 'Lội ngược dòng'],
  },
  {
    id: 'checkers',
    name: 'Cờ Đam Quốc Tế',
    subtitle: 'Ăn Liên Hoàn • Phong Hậu 3D',
    description:
      'Đấu trí Cờ Đam 8×8 với luật bắt buộc ăn quân, chuỗi nhảy ăn liên hoàn nhiều quân, Phong Hậu đi lùi tung hoành và chế độ xem 3D / 2D!',
    emoji: '👑',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '8 – 15 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'board',
    accentFrom: '#B45309',
    accentTo: '#DC2626',
    tags: ['Nhảy liên hoàn', 'Phong Hậu', '3D / 2D'],
  },
  {
    id: 'oanquan',
    name: 'Ô Ăn Quan',
    subtitle: 'Dân Gian Việt Nam • Ăn Chuyền',
    description:
      'Trò chơi tuổi thơ bất hủ trên bàn gỗ ấm áp: chọn ô rải sỏi trái/phải, ăn chuyền liên hoàn, săn 2 Ô Quan 10 điểm và rải lại tự động khi hết dân!',
    emoji: '💎',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '5 – 12 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'board',
    accentFrom: '#D97706',
    accentTo: '#92400E',
    tags: ['Dân gian Việt', 'Ăn chuyền liên hoàn', 'Bàn gỗ ấm áp'],
  },
  {
    id: 'baucua',
    name: 'Bầu Cua Tôm Cá 3D',
    subtitle: '3 Xúc Xắc 3D • Không Khí Tết',
    description:
      'Đặt cược 6 linh vật quen thuộc (Bầu, Cua, Tôm, Cá, Gà, Nai) và tung 3 viên xúc xắc 3D Three.js sống động ăn thưởng 1x / 2x / 3x cực rộn ràng!',
    emoji: '🦀',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '3 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'folk',
    accentFrom: '#DC2626',
    accentTo: '#F59E0B',
    tags: ['3 Xúc xắc 3D', '6 Cửa Tết', 'Thưởng tới ×3'],
  },
  {
    id: 'taixiu',
    name: 'Tài Xỉu 3D Hoàng Gia',
    subtitle: '3 Viên 3D • Tài/Xỉu & Bộ Ba ×10',
    description:
      'Lắc 3 viên xúc xắc 3D Hoàng Gia trên sới nhung tím sang trọng: cược Tài/Xỉu, Chẵn/Lẻ hay săn Bộ Ba Đồng Nhất ăn ×10 kèm bảng lịch sử cầu trực quan!',
    emoji: '🎲',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '3 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'folk',
    accentFrom: '#6D28D9',
    accentTo: '#F59E0B',
    tags: ['3 Xúc xắc 3D', 'Bộ Ba ×10', 'Bảng lịch sử cầu'],
  },
  {
    id: 'snakesladders',
    name: 'Rắn Leo Thang',
    subtitle: '100 Ô Hẹn Hò • Xúc Xắc 3D',
    description:
      'Đua quân từ ô 1 lên 100 cùng xúc xắc 3D Three.js: leo 8 chiếc thang tình yêu vượt tốc và né 8 chú rắn tinh nghịch siêu hài hước cho cặp đôi!',
    emoji: '🐍',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '8 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'folk',
    accentFrom: '#EC4899',
    accentTo: '#10B981',
    tags: ['Bàn 100 ô', 'Xúc xắc 3D', '8 Thang • 8 Rắn'],
  },
  {
    id: 'yahtzee',
    name: 'Xúc Xắc 5 Viên',
    subtitle: 'Yahtzee 3D • 13 Hạng Mục',
    description:
      'Tung 5 viên xúc xắc 3D tối đa 3 lần mỗi lượt, chạm giữ viên đẹp để săn Cù Lũ, Sảnh Lớn, Yahtzee 50 điểm và thưởng +35 điểm bảng trên!',
    emoji: '🎯',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '10 – 15 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'folk',
    accentFrom: '#2563EB',
    accentTo: '#06B6D4',
    tags: ['5 Xúc xắc 3D', 'Giữ viên thông minh', 'Yahtzee 50đ'],
  },
  {
    id: 'billiards',
    name: 'Bi-a 8 Bi Mini',
    subtitle: 'Ngắm Lực Vật Lý • 6 Lỗ Chuẩn',
    description:
      'Kéo ngắm tia dẫn đường phản xạ, chỉnh lực đánh chuẩn xác ăn trọn bộ bi Trơn / Sọc rồi kết liễu bi số 8 với vật lý va chạm mượt mà!',
    emoji: '🎱',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '8 – 15 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'arcade',
    accentFrom: '#059669',
    accentTo: '#0F766E',
    tags: ['Vật lý 8-Ball', 'Tia ngắm phản xạ', 'Đặt bi tự do'],
  },
  {
    id: 'pong',
    name: 'Bóng Bàn Neon',
    subtitle: 'Đa Chạm 60fps • Xoáy Bóng Đỉnh',
    description:
      'Đấu bóng bàn Neon Cyberpunk 60fps cực đã mắt với quỹ đạo sao chổi, đánh xoáy tăng tốc theo chuỗi rally — hỗ trợ 2 ngón đa chạm 1 máy hoặc đấu Bot!',
    emoji: '🏓',
    status: 'available',
    playersLabel: '2 người (Đa chạm / Bot AI)',
    durationLabel: '3 – 6 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'arcade',
    accentFrom: '#06B6D4',
    accentTo: '#A855F7',
    tags: ['60fps Đa chạm', 'Xoáy tăng tốc', 'Neon Cyberpunk'],
  },
  {
    id: 'minesweeper',
    name: 'Dò Mìn Đối Kháng',
    subtitle: 'Bảng 12×8 • So Điểm Chiến Thuật',
    description:
      'Cùng tranh tài mở ô an toàn (+1đ) và cắm cờ chính xác (+3đ) trên chung 1 bãi mìn 12×8! Lượt đầu luôn an toàn, né dính mìn -5đ để vượt mặt người thương!',
    emoji: '💣',
    status: 'available',
    playersLabel: '2 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'arcade',
    accentFrom: '#0284C7',
    accentTo: '#F97316',
    tags: ['Bãi mìn 12×8', 'Mở ô & Cắm cờ', 'Tranh điểm 1v1'],
  },
  {
    id: 'dotsboxes',
    name: 'Nối Ô Chiếm Đất',
    subtitle: 'Dots & Boxes • Chuỗi Ăn Điểm',
    description:
      'Nối từng cạnh tạo ô vuông ghi dấu nhân vật của bạn — đóng kín ô được đi tiếp ngay lập tức tạo chuỗi chiếm đất liên hoàn siêu cuốn!',
    emoji: '🟦',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'arcade',
    accentFrom: '#EC4899',
    accentTo: '#6366F1',
    tags: ['Nối cạnh chiếm ô', 'Chuỗi thưởng lượt', 'Siêu gọn'],
  },
  {
    id: 'hangman',
    name: 'Đuổi Chữ Tiếng Việt',
    subtitle: '240+ Từ Việt • Không Cần Dấu',
    description:
      'Hơn 240 từ khóa tiếng Việt theo 5 chủ đề siêu gần gũi: đoán chữ A tự mở Á/À/Ă/Â, đoán nguyên từ ăn thưởng lớn và tự đặt từ bí mật đố người thương!',
    emoji: '🎋',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 12 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'couple',
    accentFrom: '#F43F5E',
    accentTo: '#F59E0B',
    tags: ['240+ từ Việt', 'Đoán không dấu', 'Tự đặt từ bí mật'],
  },
  {
    id: 'game2048',
    name: 'Đấu Trường 2048',
    subtitle: 'Song Song 4×4 • Đua Điểm Cực Đã',
    description:
      'Hai bàn 2048 chạy song song thời gian thực! Vuốt hoặc bấm phím gộp ô đua điểm trong 60 nước đi (hoặc chạm mốc 2048 trước) — theo dõi trực tiếp bàn đối phương!',
    emoji: '🔢',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'couple',
    accentFrom: '#8B5CF6',
    accentTo: '#F59E0B',
    tags: ['Đấu song song 4×4', 'Vuốt & Phím mũi tên', 'Đua 60 nước'],
  },
  {
    id: 'truthordare',
    name: 'Thật Lòng Hay Thử Thách 3D',
    subtitle: 'Quay Chai 3D • 132+ Thẻ Cặp Đôi',
    description:
      'Quay chai thủy tinh 3D Three.js lãng mạn với hơn 132 thẻ Thật Lòng & Thử Thách 3 cấp độ (Ngọt Ngào, Hài Hước, Lãng Mạn) — tự thêm thẻ bí mật của riêng hai đứa!',
    emoji: '🍾',
    status: 'available',
    playersLabel: '2 – 4 người (có Bot AI)',
    durationLabel: '10 – 25 phút',
    minPlayers: 2,
    maxPlayers: 4,
    category: 'couple',
    accentFrom: '#FF6B8B',
    accentTo: '#A855F7',
    tags: ['Quay chai 3D', '132+ thẻ cặp đôi', 'Tự thêm thẻ riêng'],
  },
  {
    id: 'minisoccer',
    name: 'Bóng Đá Mini 60fps',
    subtitle: 'Sân Cỏ Neon • Sút Mạnh & Tăng Tốc',
    description:
      'Đấu trường bóng đá mini 2 người 60fps siêu mượt! Kéo tay điều khiển tiền đạo, kích hoạt Sút Mạnh ⚡ ghi bàn mãn nhãn và ăn tim 💖 tăng tốc giữa sân!',
    emoji: '⚽',
    status: 'available',
    playersLabel: '2 người (đấu Bot hoặc Online)',
    durationLabel: '2 – 4 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'arcade',
    accentFrom: '#10B981',
    accentTo: '#06B6D4',
    tags: ['60fps siêu mượt', 'Sút Mạnh Dash', 'Vật phẩm tăng tốc'],
  },
  {
    id: 'tetrisduel',
    name: 'Xếp Gạch Đối Kháng 60fps',
    subtitle: '7-Bag • Combo Gửi Gạch Tim',
    description:
      'Xếp gạch 10×20 tốc độ 60fps có ô Giữ (Hold), xem trước 3 khối và bóng rơi chuẩn! Ăn 2–4 hàng cùng lúc để gửi gạch tim hồng sang bàn đối thủ — thắng BO3 siêu kịch tính!',
    emoji: '🧱',
    status: 'available',
    playersLabel: '2 người (đấu Bot hoặc Online)',
    durationLabel: '3 – 6 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'arcade',
    accentFrom: '#EC4899',
    accentTo: '#8B5CF6',
    tags: ['60fps đối kháng', 'Gửi gạch tim', 'Giữ khối & Bóng rơi'],
  },
  {
    id: 'bubbleshooter',
    name: 'Bắn Bóng Đôi 60fps',
    subtitle: 'Lưới Lục Giác • Tia Ngắm Dội Tường',
    description:
      'Kéo ngắm tia laser dội tường siêu chuẩn, nổ chuỗi 3+ bóng kẹo pastel để thả rơi cả mảng bóng và bắn bóng phạt sang sân người thương trong cuộc đua 60fps cực đã!',
    emoji: '🔮',
    status: 'available',
    playersLabel: '2 người (đấu Bot hoặc Online)',
    durationLabel: '3 – 6 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'arcade',
    accentFrom: '#06B6D4',
    accentTo: '#EC4899',
    tags: ['Tia ngắm dội tường', 'Nổ chuỗi rớt bóng', '60fps siêu mượt'],
  },
  {
    id: 'lovematch',
    name: 'Đoán Ý Người Thương',
    subtitle: '84+ Câu Hỏi • Thước Đo Tâm Đầu Ý Hợp',
    description:
      '84 câu hỏi tiếng Việt cực ngọt, hài hước và sâu sắc với 2 chế độ "Ai hay... hơn?" & "Đoán gu người thương"! Chọn bí mật rồi cùng mở khóa độ ăn ý 0–100%!',
    emoji: '💌',
    status: 'available',
    playersLabel: '2 người (đấu Bot hoặc Online)',
    durationLabel: '5 – 10 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'couple',
    accentFrom: '#FF6B8B',
    accentTo: '#F43F5E',
    tags: ['84+ câu hỏi Việt', 'Chọn bí mật', 'Thước đo 100%'],
  },
  {
    id: 'snakebattle',
    name: 'Rắn Neon Đối Kháng 60fps',
    subtitle: 'Đấu Trường Neon • Ăn Sao Bật Khiên',
    description:
      'Đấu trường 2 rắn neon Hồng – Xanh siêu mượt 60fps! Ăn dâu tây tăng chiều dài, săn ngôi sao vàng bật khiên 3 giây xuyên tường, cắt đầu đối thủ thắng BO3 kịch tính!',
    emoji: '🐍',
    status: 'available',
    playersLabel: '2 người (đấu Bot hoặc Online)',
    durationLabel: '2 – 5 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'arcade',
    accentFrom: '#F43F5E',
    accentTo: '#06B6D4',
    tags: ['60fps siêu mượt', 'Khiên Sao 3s', 'Đấu trường 2 rắn'],
  },
  {
    id: 'suikaduel',
    name: 'Ghép Hoa Quả Suika 60fps',
    subtitle: 'Vật Lý 2D • Tiến Hóa Lên Dưa Hấu',
    description:
      'Thả các trái cây kawaii má hồng rơi nảy vật lý 60fps từ Cherry 🍒 đến Dưa Hấu 🍉 khổng lồ! Tạo combo ghép liên hoàn đua điểm 1.500 với người thương siêu cuốn!',
    emoji: '🍉',
    status: 'available',
    playersLabel: '2 người (đấu Bot hoặc Online)',
    durationLabel: '3 – 6 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'arcade',
    accentFrom: '#FB7185',
    accentTo: '#10B981',
    tags: ['Vật lý 60fps', '9 cấp hoa quả', 'Combo Dưa Hấu'],
  },
  {
    id: 'darts',
    name: 'Phi Tiêu 301/501',
    subtitle: 'Canh Tâm 2 Nhịp • Gợi Ý Về Đích',
    description:
      'Bảng phi tiêu giải đấu siêu nét! Chạm 2 nhịp khóa trục Ngang & Dọc phi thẳng vào Hồng Tâm 50 điểm hoặc Triple 20 (+60), tính lộ trình về đích 0 điểm chuẩn quốc tế!',
    emoji: '🎯',
    status: 'available',
    playersLabel: '2 người (đấu Bot hoặc Online)',
    durationLabel: '3 – 6 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'arcade',
    accentFrom: '#E11D48',
    accentTo: '#059669',
    tags: ['Canh tâm 2 nhịp', 'Bullseye 50', 'Luật 301 & 501'],
  },
  {
    id: 'rhythmtap',
    name: 'Giai Điệu Đôi Ta',
    subtitle: '4 Làn Nhạc Neon • Chạm Nhịp Tim',
    description:
      'Đua nhịp điệu 4 làn cực chill 60fps với 3 bản nhạc ngũ cung tươi vui! Chạm đúng vạch tim phát nốt nhạc thật, giữ chuỗi PERFECT combo và mở khóa xếp hạng S cùng người thương!',
    emoji: '🎵',
    status: 'available',
    playersLabel: '2 người (đấu Bot hoặc Online)',
    durationLabel: '2 – 4 phút',
    minPlayers: 2,
    maxPlayers: 2,
    category: 'couple',
    accentFrom: '#EC4899',
    accentTo: '#8B5CF6',
    tags: ['3 bản nhạc hay', 'Âm thanh nốt thật', 'Đua combo 60fps'],
  },
];

export function getGameMeta(id: GameId): CoupleGameMeta {
  return COUPLE_GAMES.find((g) => g.id === id) ?? COUPLE_GAMES[0];
}

export function getAvatarById(id: string): AvatarPreset {
  return PLAYER_AVATARS.find((a) => a.id === id) ?? PLAYER_AVATARS[0];
}
