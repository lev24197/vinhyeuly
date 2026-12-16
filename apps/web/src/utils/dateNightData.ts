import type { GameId } from '@couple-games/shared';

export type DateNightMoodId = 'romantic' | 'laugh' | 'competitive' | 'chill';

export interface DateNightMoodMeta {
  id: DateNightMoodId;
  label: string;
  emoji: string;
  description: string;
  accentFrom: string;
  accentTo: string;
}

export interface DateNightPlan {
  id: string;
  mood: DateNightMoodId;
  title: string;
  subtitle: string;
  emoji: string;
  gameIds: [GameId, GameId, GameId];
  snackIdea: string;
  drinkIdea: string;
  stakeDare: string;
  vibeTip: string;
}

export const DATE_NIGHT_MOODS: readonly DateNightMoodMeta[] = [
  {
    id: 'romantic',
    label: 'Lãng Mạn',
    emoji: '💕',
    description: 'Ngọt ngào, thấu hiểu và đầy những khoảnh khắc rung động',
    accentFrom: '#FB7185',
    accentTo: '#EC4899',
  },
  {
    id: 'laugh',
    label: 'Cười Bể Bụng',
    emoji: '😂',
    description: 'Nhịp độ siêu vui, lầy lội và xả stress hết nấc cùng nhau',
    accentFrom: '#F59E0B',
    accentTo: '#F97316',
  },
  {
    id: 'competitive',
    label: 'Kịch Tính',
    emoji: '🔥',
    description: 'So tài 60fps nảy lửa và đấu trí phân cao thấp cực đã',
    accentFrom: '#E11D48',
    accentTo: '#7C3AED',
  },
  {
    id: 'chill',
    label: 'Thư Giãn',
    emoji: '🍵',
    description: 'Nhẹ nhàng, ấm áp và thong thả chuyện trò suốt buổi tối',
    accentFrom: '#10B981',
    accentTo: '#0EA5E9',
  },
] as const;

export const DATE_NIGHT_PLANS: readonly DateNightPlan[] = [
  // ======================== 1. LÃNG MẠN 💕 (3 plans) ========================
  {
    id: 'rom_sakura',
    mood: 'romantic',
    title: 'Đêm Anh Đào Ngọt Ngào',
    subtitle: 'Đoán ý tâm giao, hòa nhịp giai điệu và mở lòng tâm sự',
    emoji: '🌸',
    gameIds: ['lovematch', 'rhythmtap', 'truthordare'],
    snackIdea: 'Bánh tiramisu mềm mịn & dâu tây tươi',
    drinkIdea: 'Trà đào cam sả mát lạnh',
    stakeDare: 'Người thua nói 3 lời khen ngọt ngào nhất và tặng 1 cái ôm thật chặt 💕',
    vibeTip: 'Bật nhạc nền 🌸 Lo-Fi Anh Đào ở mức 50% để không gian thêm lung linh!',
  },
  {
    id: 'rom_cafe',
    mood: 'romantic',
    title: 'Góc Quán Quen Ấm Áp',
    subtitle: 'Kiểm tra độ ăn ý, giải chữ 5 ô và thử trí nhớ ngọt ngào',
    emoji: '💌',
    gameIds: ['couplequiz', 'wordle', 'memory'],
    snackIdea: 'Bánh quy bơ hình trái tim & sô cô la',
    drinkIdea: 'Cà phê muối béo hoặc cacao nóng',
    stakeDare: 'Người thua viết 1 bức thư tình dán lên Hộp Thư Tình đêm nay 💌',
    vibeTip: 'Chuyển sang giao diện 🌅 Hoàng Hôn Đà Lạt để tăng độ ấm cúng!',
  },
  {
    id: 'rom_starlight',
    mood: 'romantic',
    title: 'Dưới Bầu Trời Đầy Sao',
    subtitle: 'Vẽ nhau cười tít mắt rồi thư thái ghép hoa quả & bắn bóng',
    emoji: '🌙',
    gameIds: ['drawguess', 'suikaduel', 'bubbleshooter'],
    snackIdea: 'Kem bơ mát lạnh hoặc bánh flan caramel',
    drinkIdea: 'Sữa đậu nành nóng thơm lừng',
    stakeDare: 'Người thua khao 1 buổi chụp ảnh photobooth cuối tuần 📸',
    vibeTip: 'Thử giao diện 🌌 Cực Quang Bắc Cực cùng nhạc 🌙 Piano Đêm!',
  },

  // ======================== 2. CƯỜI BỂ BỤNG 😂 (3 plans) ========================
  {
    id: 'laugh_chaos',
    mood: 'laugh',
    title: 'Bữa Tiệc Cười Nghiêng Ngả',
    subtitle: 'Phản xạ tia chớp, đập chuột chũi và tâm lý chiến Kéo Búa Bao',
    emoji: '⚡',
    gameIds: ['reactionduel', 'whackamole', 'rpsls'],
    snackIdea: 'Bánh tráng trộn full trứng cút & xoài bào',
    drinkIdea: 'Trà chanh mật ong mát lạnh',
    stakeDare: 'Người thua phải hát 1 đoạn điệp khúc thật nhập tâm tặng người thắng 🎤',
    vibeTip: 'Bật chế độ Chia Đôi Màn Hình 2P ở Phản Xạ Tia Chớp để cười té ghế!',
  },
  {
    id: 'laugh_street',
    mood: 'laugh',
    title: 'Kèo Vỉa Hè Tấu Hài',
    subtitle: 'Đua chim vỗ cánh lạng lách, họa sĩ siêu lầy và lắc Bầu Cua',
    emoji: '🐥',
    gameIds: ['flappyduel', 'drawguess', 'baucua'],
    snackIdea: 'Cá viên chiên mắm tỏi & nem chua rán',
    drinkIdea: 'Nước mía tắc tươi giải nhiệt',
    stakeDare: 'Người thua khao bữa ăn vặt chiều mai không được chối từ 🍜',
    vibeTip: 'Bật âm thanh SFX 85% để nghe tiếng lắc bát 3D và hiệu ứng siêu vui!',
  },
  {
    id: 'laugh_party',
    mood: 'laugh',
    title: 'Đại Hội Lầy Lội Hai Đứa',
    subtitle: 'Chặt +4 UNO không thương tiếc, quay chai 3D và leo thang hụt chân',
    emoji: '🎉',
    gameIds: ['uno', 'truthordare', 'snakesladders'],
    snackIdea: 'Khoai tây lắc phô mai & gà lắc giòn',
    drinkIdea: 'Trà trái cây nhiệt đới full topping 🍹',
    stakeDare: 'Người thua làm 3 biểu cảm mặt xấu siêu dễ thương chụp ảnh kỷ niệm 📸',
    vibeTip: 'Dùng nút 💬 Nhắn Nhanh thả câu "Nhường đi mà" khi bị dính +4 nhé!',
  },

  // ======================== 3. KỊCH TÍNH 🔥 (3 plans) ========================
  {
    id: 'comp_arena',
    mood: 'competitive',
    title: 'Đấu Trường 60fps Rực Lửa',
    subtitle: 'Sút bóng mini 60fps, xếp gạch gửi rác tim và rắn neon cắt đầu',
    emoji: '🏆',
    gameIds: ['minisoccer', 'tetrisduel', 'snakebattle'],
    snackIdea: 'Gà rán giòn sốt mật ong cay nhẹ',
    drinkIdea: 'Soda chanh bạc hà sảng khoái',
    stakeDare: 'Người thua massage vai 10 phút cho nhà vô địch tối nay 👑',
    vibeTip: 'Xoay ngang điện thoại & giữ chế độ ⚡ Tự động (Mượt 60fps) để phản xạ tối đa!',
  },
  {
    id: 'comp_master',
    mood: 'competitive',
    title: 'Đại Chiến Siêu Trí Tuệ',
    subtitle: 'Cờ Vua 3D đỉnh cao, tính nhanh siêu tốc và phá gạch neon',
    emoji: '👑',
    gameIds: ['chess', 'mathduel', 'brickbreaker'],
    snackIdea: 'Pizza phô mai nóng hổi giòn rụm',
    drinkIdea: 'Cà phê sữa đá tỉnh táo tức thì',
    stakeDare: 'Người thua bao vé xem phim cuối tuần kèm bắp rang bơ 🍿',
    vibeTip: 'Ai bị bí nước cờ có thể bấm 💡 Gợi Ý để học thêm chiến thuật hay!',
  },
  {
    id: 'comp_cards',
    mood: 'competitive',
    title: 'Sòng Bài & Phi Tiêu Hoàng Gia',
    subtitle: 'Chặt heo Tiến Lên, ném phi tiêu 301 chuẩn xác và cân não Poker',
    emoji: '🎯',
    gameIds: ['tienlen', 'darts', 'poker'],
    snackIdea: 'Khô gà lá chanh & hạt điều rang muối',
    drinkIdea: 'Trà tắc khổng lồ mát lạnh',
    stakeDare: 'Người thua rửa bát hoặc dọn góc bàn sau bữa ăn tối nay ✨',
    vibeTip: 'Ghé 🐾 Thú Cưng sau trận để dùng 🍪 Bánh Quy Tim thưởng cho bé nhé!',
  },

  // ======================== 4. THƯ GIÃN 🍵 (3 plans) ========================
  {
    id: 'chill_rain',
    mood: 'chill',
    title: 'Tối Mưa Rả Rích Bình Yên',
    subtitle: 'Ô Ăn Quan dân gian, đoán chữ treo cổ và nối ô chiếm đất nhẹ nhàng',
    emoji: '🌧️',
    gameIds: ['oanquan', 'hangman', 'dotsboxes'],
    snackIdea: 'Bánh bao nóng hổi hoặc chè trôi nước gừng',
    drinkIdea: 'Trà gừng mật ong ấm áp',
    stakeDare: 'Người thua pha 2 ly nước ấm và chọn bộ phim tối nay 🎬',
    vibeTip: 'Bật nhạc nền ☕ Quán Cà Phê để tận hưởng cảm giác chill cuối ngày!',
  },
  {
    id: 'chill_sunday',
    mood: 'chill',
    title: 'Chủ Nhật Thong Thả Dịu Êm',
    subtitle: 'Cờ Caro 5 ô kinh điển, ghép số 2048 và ghi nhớ sắc màu âm nhạc',
    emoji: '🌿',
    gameIds: ['caro', 'game2048', 'simonsays'],
    snackIdea: 'Sữa chua nếp cẩm & trái cây tươi',
    drinkIdea: 'Matcha latte thanh mát',
    stakeDare: 'Người thua dẫn đi dạo công viên và mua 1 cây kem mát lạnh 🍦',
    vibeTip: 'Chuyển giao diện 🍵 Trà Xanh Matcha cho đôi mắt cực kỳ dễ chịu!',
  },
  {
    id: 'chill_retro',
    mood: 'chill',
    title: 'Hoài Niệm Tuổi Thơ Cặp Đôi',
    subtitle: 'Cờ Tỷ Phú 3D mua đất, Cờ Cá Ngựa đá nhau và tung 5 xúc xắc Yahtzee',
    emoji: '🎲',
    gameIds: ['monopoly', 'ludo', 'yahtzee'],
    snackIdea: 'Bắp rang bơ caramel & bánh bông lan',
    drinkIdea: 'Cacao sữa nóng thơm lừng',
    stakeDare: 'Người thua tải Thẻ Kỷ Niệm PNG trong Nhật Ký gửi khoe nửa kia 📸',
    vibeTip: 'Chơi xong cả 3 trò nhớ ghé 📖 Nhật Ký để xem tỉ lệ thắng của hai đứa!',
  },
] as const;

export function getDateNightMoodMeta(mood: DateNightMoodId): DateNightMoodMeta {
  return DATE_NIGHT_MOODS.find((m) => m.id === mood) ?? DATE_NIGHT_MOODS[0];
}

export function getDateNightPlansByMood(mood: DateNightMoodId): DateNightPlan[] {
  return DATE_NIGHT_PLANS.filter((p) => p.mood === mood);
}

export function pickRandomDateNightPlan(
  mood?: DateNightMoodId,
  excludeId?: string,
  randFloat: () => number = Math.random
): DateNightPlan {
  const basePool = mood ? getDateNightPlansByMood(mood) : [...DATE_NIGHT_PLANS];
  const filtered = excludeId ? basePool.filter((p) => p.id !== excludeId) : basePool;
  const pool = filtered.length > 0 ? filtered : basePool;
  const r = Math.min(0.9999999, Math.max(0, Number.isFinite(randFloat()) ? randFloat() : 0));
  return pool[Math.floor(r * pool.length)] ?? DATE_NIGHT_PLANS[0];
}
