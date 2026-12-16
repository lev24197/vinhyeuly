import {
  LANTERN_MAX_CUSTOM_WISH_LEN,
  type LanternColorId,
  type LanternColorMeta,
  type LanternTheme,
  type LanternWishEntry,
  type LanternWishTheme,
} from './types.js';

export interface LanternThemeMeta {
  id: LanternTheme;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
}

export const LANTERN_THEME_META: Record<LanternTheme, LanternThemeMeta> = {
  mix: {
    id: 'mix',
    label: 'Đêm Hội Đủ Ước Nguyện',
    shortLabel: 'Tất Cả',
    emoji: '✨',
    description: 'Trộn ngẫu nhiên 80 điều ước tình yêu, hành trình, tổ ấm & tương lai!',
  },
  love: {
    id: 'love',
    label: 'Tình Yêu',
    shortLabel: 'Tình Yêu',
    emoji: '💕',
    description: '20 ước nguyện ngọt ngào gắn kết trái tim đôi lứa mãi bên nhau.',
  },
  journey: {
    id: 'journey',
    label: 'Hành Trình',
    shortLabel: 'Hành Trình',
    emoji: '✈️',
    description: '20 ước nguyện vi vu biển núi, ngắm sao băng và khám phá thế giới.',
  },
  home: {
    id: 'home',
    label: 'Tổ Ấm',
    shortLabel: 'Tổ Ấm',
    emoji: '🏡',
    description: '20 ước nguyện mái ấm bình yên, bữa cơm ngon và tiếng cười mỗi tối.',
  },
  future: {
    id: 'future',
    label: 'Tương Lai',
    shortLabel: 'Tương Lai',
    emoji: '🌟',
    description: '20 ước nguyện thành công, sức khỏe và trăm năm hạnh phúc viên mãn.',
  },
};

export const LANTERN_WISH_THEMES: readonly LanternWishTheme[] = [
  'love',
  'journey',
  'home',
  'future',
];

export const LANTERN_THEME_ORDER: readonly LanternTheme[] = [
  'mix',
  'love',
  'journey',
  'home',
  'future',
];

export const LANTERN_COLOR_ORDER: readonly LanternColorId[] = [
  'crimson',
  'gold',
  'violet',
  'jade',
];

export const LANTERN_COLORS: Record<LanternColorId, LanternColorMeta> = {
  crimson: {
    id: 'crimson',
    label: 'Hồng Đăng',
    shortLabel: 'Hồng Đăng',
    emoji: '🌸',
    topHex: '#FDA4AF',
    bodyHex: '#E11D48',
    glowHex: '#FB7185',
  },
  gold: {
    id: 'gold',
    label: 'Vàng Hoàng Hôn',
    shortLabel: 'Hoàng Hôn',
    emoji: '🌅',
    topHex: '#FEF08A',
    bodyHex: '#F59E0B',
    glowHex: '#FBBF24',
  },
  violet: {
    id: 'violet',
    label: 'Tím Sao Đêm',
    shortLabel: 'Sao Đêm',
    emoji: '🔮',
    topHex: '#E9D5FF',
    bodyHex: '#7C3AED',
    glowHex: '#A855F7',
  },
  jade: {
    id: 'jade',
    label: 'Ngọc Bích',
    shortLabel: 'Ngọc Bích',
    emoji: '💎',
    topHex: '#99F6E4',
    bodyHex: '#0D9488',
    glowHex: '#2DD4BF',
  },
};

export const LANTERN_WISHES: readonly LanternWishEntry[] = [
  // ======================== LOVE (20) ========================
  { id: 'ls_love_01', theme: 'love', text: 'Mãi nắm tay nhau qua trăm mùa gió đổi', emoji: '💕' },
  { id: 'ls_love_02', theme: 'love', text: 'Mỗi ngày bên nhau đều ngọt như buổi hẹn đầu', emoji: '💖' },
  { id: 'ls_love_03', theme: 'love', text: 'Giận dỗi năm phút rồi lại ôm nhau cười khì', emoji: '😊' },
  { id: 'ls_love_04', theme: 'love', text: 'Thương nhau bằng sự dịu dàng và lắng nghe', emoji: '💗' },
  { id: 'ls_love_05', theme: 'love', text: 'Ánh mắt luôn tìm thấy nhau giữa biển người', emoji: '✨' },
  { id: 'ls_love_06', theme: 'love', text: 'Trăm năm nữa vẫn gọi nhau bằng biệt danh cưng', emoji: '💘' },
  { id: 'ls_love_07', theme: 'love', text: 'Mọi bức thư tay gửi nhau đều tràn đầy yêu thương', emoji: '💌' },
  { id: 'ls_love_08', theme: 'love', text: 'Cùng đón thêm trăm mùa lễ hội đèn hoa rực rỡ', emoji: '🏮' },
  { id: 'ls_love_09', theme: 'love', text: 'Tình yêu đôi ta bền chặt tựa ánh trăng rằm', emoji: '🌕' },
  { id: 'ls_love_10', theme: 'love', text: 'Luôn là điểm tựa bình yên nhất của nhau', emoji: '❤️' },
  { id: 'ls_love_11', theme: 'love', text: 'Mỗi nụ hôn đều chứa cả bầu trời ngọt ngào', emoji: '😘' },
  { id: 'ls_love_12', theme: 'love', text: 'Hiểu nhau không cần nói, thương nhau không cần lý do', emoji: '💞' },
  { id: 'ls_love_13', theme: 'love', text: 'Mùa đông lạnh mấy cũng có vòng tay ấm áp', emoji: '🌹' },
  { id: 'ls_love_14', theme: 'love', text: 'Giữ mãi trái tim rung động như thuở mới yêu', emoji: '💓' },
  { id: 'ls_love_15', theme: 'love', text: 'Đôi ta là tri kỷ định mệnh trọn một kiếp người', emoji: '💍' },
  { id: 'ls_love_16', theme: 'love', text: 'Mỗi buổi tối chúc ngủ ngon đều ấm áp như cái ôm', emoji: '🌙' },
  { id: 'ls_love_17', theme: 'love', text: 'Dù đi tới đâu trái tim vẫn hướng về phía nhau', emoji: '💘' },
  { id: 'ls_love_18', theme: 'love', text: 'Bốn mùa thay đổi nhưng ánh mắt thương chẳng phai', emoji: '🌸' },
  { id: 'ls_love_19', theme: 'love', text: 'Luôn kiên nhẫn lắng nghe và chở che nhau mỗi ngày', emoji: '🤝' },
  { id: 'ls_love_20', theme: 'love', text: 'Tình yêu đôi mình rạng rỡ tựa ngàn ngọn đèn trời', emoji: '✨' },

  // ======================== JOURNEY (20) ========================
  { id: 'ls_jour_01', theme: 'journey', text: 'Cùng săn biển mây bình minh trên đỉnh Đà Lạt', emoji: '☁️' },
  { id: 'ls_jour_02', theme: 'journey', text: 'Dạo phố cổ Hội An thả đèn hoa đăng sông Hoài', emoji: '🏮' },
  { id: 'ls_jour_03', theme: 'journey', text: 'Ngắm hoàng hôn tím lịm trên bãi biển Phú Quốc', emoji: '🏖️' },
  { id: 'ls_jour_04', theme: 'journey', text: 'Cùng nhau ngắm hoa anh đào nở rộ tại Nhật Bản', emoji: '🌸' },
  { id: 'ls_jour_05', theme: 'journey', text: 'Đứng dưới bầu trời cực quang Bắc Cực lung linh', emoji: '🌌' },
  { id: 'ls_jour_06', theme: 'journey', text: 'Chở nhau phượt đèo Hà Giang mùa hoa nở rộ', emoji: '🛵' },
  { id: 'ls_jour_07', theme: 'journey', text: 'Cắm trại dưới ngàn sao nướng bắp nghe nhạc chill', emoji: '🏕️' },
  { id: 'ls_jour_08', theme: 'journey', text: 'Ngồi tàu hỏa xuyên Việt ngắm biển núi hùng vĩ', emoji: '🚂' },
  { id: 'ls_jour_09', theme: 'journey', text: 'Đi hết 63 tỉnh thành lưu giữ trăm tấm ảnh đôi', emoji: '📷' },
  { id: 'ls_jour_10', theme: 'journey', text: 'Food tour oanh tạc mọi quán ngon khắp ba miền', emoji: '🍜' },
  { id: 'ls_jour_11', theme: 'journey', text: 'Đón bình minh trên vịnh Hạ Long trên du thuyền', emoji: '⛵' },
  { id: 'ls_jour_12', theme: 'journey', text: 'Ngắm khinh khí cầu bay rợp bầu trời bình minh', emoji: '🎈' },
  { id: 'ls_jour_13', theme: 'journey', text: 'Đi bộ qua mùa thu lá đỏ lãng mạn ở Hàn Quốc', emoji: '🍁' },
  { id: 'ls_jour_14', theme: 'journey', text: 'Cười tít mắt trên mọi chuyến bay dài cùng nhau', emoji: '✈️' },
  { id: 'ls_jour_15', theme: 'journey', text: 'Biến mỗi cuối tuần thành một cuộc phiêu lưu nhỏ', emoji: '🗺️' },
  { id: 'ls_jour_16', theme: 'journey', text: 'Ngồi thuyền sông Hương nghe điệu ca Huế êm dịu', emoji: '🚣' },
  { id: 'ls_jour_17', theme: 'journey', text: 'Cùng đạp xe dạo quanh bờ biển Quy Nhơn lộng gió', emoji: '🚲' },
  { id: 'ls_jour_18', theme: 'journey', text: 'Ngắm tuyết rơi trắng xóa bên tách cacao nóng hổi', emoji: '❄️' },
  { id: 'ls_jour_19', theme: 'journey', text: 'Săn bình minh rực rỡ trên đồi cát bay Mũi Né', emoji: '🌅' },
  { id: 'ls_jour_20', theme: 'journey', text: 'Đóng dấu hộ chiếu đầy ắp những kỷ niệm khắp năm châu', emoji: '🌍' },

  // ======================== HOME (20) ========================
  { id: 'ls_home_01', theme: 'home', text: 'Có một ngôi nhà nhỏ ngập nắng và tràn tiếng cười', emoji: '🏡' },
  { id: 'ls_home_02', theme: 'home', text: 'Tối nào cũng cùng vào bếp nấu bữa cơm thơm ngon', emoji: '🍳' },
  { id: 'ls_home_03', theme: 'home', text: 'Nuôi một bé cún hoặc bé mèo quấn quýt cả nhà', emoji: '🐱' },
  { id: 'ls_home_04', theme: 'home', text: 'Trồng một ban công đầy hoa thơm và cây xanh mướt', emoji: '🌿' },
  { id: 'ls_home_05', theme: 'home', text: 'Tối thứ Sáu cuộn chăn xem phim ăn bắp rang bơ', emoji: '🎬' },
  { id: 'ls_home_06', theme: 'home', text: 'Sáng Chủ Nhật ngủ nướng rồi nhâm nhi cà phê sữa đá', emoji: '☕' },
  { id: 'ls_home_07', theme: 'home', text: 'Có một góc kệ sách đầy ắp kỷ niệm và ảnh in giấy', emoji: '📖' },
  { id: 'ls_home_08', theme: 'home', text: 'Cười vỡ bụng mỗi tối chơi trăm trò game cùng nhau', emoji: '🎮' },
  { id: 'ls_home_09', theme: 'home', text: 'Chia sẻ mọi việc nhà nhẹ nhàng không bao giờ tị nạnh', emoji: '🤝' },
  { id: 'ls_home_10', theme: 'home', text: 'Mỗi ngày tan làm đều háo hức trở về bên tổ ấm', emoji: '🌅' },
  { id: 'ls_home_11', theme: 'home', text: 'Tự tay nướng bánh sinh nhật thơm lừng tặng nhau', emoji: '🎂' },
  { id: 'ls_home_12', theme: 'home', text: 'Nghe những bản nhạc Lo-Fi dịu êm giữa chiều mưa rơi', emoji: '🎧' },
  { id: 'ls_home_13', theme: 'home', text: 'Phòng khách luôn rộn ràng tiếng nhạc và niềm vui', emoji: '🎵' },
  { id: 'ls_home_14', theme: 'home', text: 'Mâm cơm Tết năm nào cũng sum vầy ấm cúng bên nhau', emoji: '🍲' },
  { id: 'ls_home_15', theme: 'home', text: 'Bình yên giản dị mỗi sớm mai thức dậy thấy người thương', emoji: '☀️' },
  { id: 'ls_home_16', theme: 'home', text: 'Một góc bếp sáng đèn thơm mùi canh chua cá kho tộ', emoji: '🐟' },
  { id: 'ls_home_17', theme: 'home', text: 'Cửa sổ nhỏ tràn nắng sớm và gió mát quanh năm', emoji: '🌻' },
  { id: 'ls_home_18', theme: 'home', text: 'Chiều cuối tuần cùng nhau tưới hoa chăm vườn nhỏ xinh', emoji: '🌷' },
  { id: 'ls_home_19', theme: 'home', text: 'Tủ lạnh luôn đầy ắp trái cây tươi và kem ngon', emoji: '🍓' },
  { id: 'ls_home_20', theme: 'home', text: 'Đi đâu thật xa cũng chỉ mong trở về mái ấm đôi ta', emoji: '💖' },

  // ======================== FUTURE (20) ========================
  { id: 'ls_fut_01', theme: 'future', text: 'Hai đứa luôn khỏe mạnh, bình an và nhiều năng lượng', emoji: '🍀' },
  { id: 'ls_fut_02', theme: 'future', text: 'Sự nghiệp thăng hoa, làm điều mình đam mê hết mình', emoji: '🚀' },
  { id: 'ls_fut_03', theme: 'future', text: 'Tự do tài chính để sống thong dong cùng người thương', emoji: '💎' },
  { id: 'ls_fut_04', theme: 'future', text: 'Mọi mục tiêu trong danh sách ước mơ đều hóa sự thật', emoji: '🌟' },
  { id: 'ls_fut_05', theme: 'future', text: 'Cùng nhau học thêm nhiều kỹ năng mới thật thú vị', emoji: '🎨' },
  { id: 'ls_fut_06', theme: 'future', text: 'Vượt qua mọi thử thách bằng niềm tin vững vàng', emoji: '🏆' },
  { id: 'ls_fut_07', theme: 'future', text: 'Tóc bạc da mồi vẫn dắt tay nhau đi dạo công viên', emoji: '💑' },
  { id: 'ls_fut_08', theme: 'future', text: 'Mỗi năm trôi qua đều là phiên bản rực rỡ hơn', emoji: '✨' },
  { id: 'ls_fut_09', theme: 'future', text: 'Gia đình hai bên luôn mạnh khỏe, thuận hòa hạnh phúc', emoji: '💐' },
  { id: 'ls_fut_10', theme: 'future', text: 'Gặp thật nhiều quý nhân và cơ hội vàng trên đường đời', emoji: '⭐' },
  { id: 'ls_fut_11', theme: 'future', text: 'Giữ mãi tâm hồn trẻ trung, hồn nhiên và lạc quan', emoji: '🌈' },
  { id: 'ls_fut_12', theme: 'future', text: 'Kỷ niệm 10 năm, 20 năm, 50 năm vẫn rạng ngời bên nhau', emoji: '🎉' },
  { id: 'ls_fut_13', theme: 'future', text: 'Đêm nay ước một điều lành, ngày mai đón trăm tin vui', emoji: '🔔' },
  { id: 'ls_fut_14', theme: 'future', text: 'Chắp cánh cho nhau chạm tới những chân trời rực rỡ', emoji: '🦋' },
  { id: 'ls_fut_15', theme: 'future', text: 'Viết tiếp câu chuyện tình yêu đẹp nhất thế gian!', emoji: '👑' },
  { id: 'ls_fut_16', theme: 'future', text: 'Mỗi dự định ấp ủ của hai đứa đều nở hoa rực rỡ', emoji: '🌺' },
  { id: 'ls_fut_17', theme: 'future', text: 'Luôn giữ vững niềm tin và đồng hành qua mọi sóng gió', emoji: '⛵' },
  { id: 'ls_fut_18', theme: 'future', text: 'Tạo nên thật nhiều giá trị tốt đẹp lan tỏa quanh mình', emoji: '☀️' },
  { id: 'ls_fut_19', theme: 'future', text: 'Mỗi cột mốc mới đều có tiếng vỗ tay tự hào của nhau', emoji: '👏' },
  { id: 'ls_fut_20', theme: 'future', text: 'Đêm hội đèn trời hôm nay mở ra trăm năm an vui!', emoji: '🏮' },
];

export function isValidLanternTheme(theme: unknown): theme is LanternTheme {
  return (
    theme === 'mix' ||
    theme === 'love' ||
    theme === 'journey' ||
    theme === 'home' ||
    theme === 'future'
  );
}

export function isValidLanternColorId(colorId: unknown): colorId is LanternColorId {
  return (
    colorId === 'crimson' ||
    colorId === 'gold' ||
    colorId === 'violet' ||
    colorId === 'jade'
  );
}

export function sanitizeLanternCustomWish(input: string): string {
  const cleaned = input
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(cleaned).slice(0, LANTERN_MAX_CUSTOM_WISH_LEN).join('').trim();
}
