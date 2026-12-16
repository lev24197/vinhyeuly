import type {
  WordScramblePack,
  WordScramblePromptPack,
  WordScrambleWordEntry,
} from './types.js';

export interface WordScramblePackMeta {
  id: WordScramblePack;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
}

export const WORD_SCRAMBLE_PACK_META: Record<WordScramblePack, WordScramblePackMeta> = {
  mix: {
    id: 'mix',
    label: 'Trộn Đủ Chủ Đề',
    shortLabel: 'Tất Cả',
    emoji: '✨',
    description: 'Trộn ngẫu nhiên toàn bộ 140 từ khóa tiếng Việt siêu thú vị!',
  },
  love: {
    id: 'love',
    label: 'Tình Yêu',
    shortLabel: 'Tình Yêu',
    emoji: '💕',
    description: '35 từ khóa hẹn hò, tỏ tình và kỷ niệm ngọt ngào của cặp đôi.',
  },
  food: {
    id: 'food',
    label: 'Ẩm Thực',
    shortLabel: 'Ẩm Thực',
    emoji: '🍜',
    description: '35 món ngon Việt Nam & đồ uống quốc dân nghe là đói bụng.',
  },
  travel: {
    id: 'travel',
    label: 'Du Lịch',
    shortLabel: 'Du Lịch',
    emoji: '✈️',
    description: '35 danh thắng Việt Nam & trải nghiệm vi vu đáng nhớ.',
  },
  daily: {
    id: 'daily',
    label: 'Đời Thường',
    shortLabel: 'Đời Thường',
    emoji: '🌟',
    description: '35 từ khóa quen thuộc, vui nhộn trong cuộc sống hàng ngày.',
  },
};

export const WORD_SCRAMBLE_PROMPT_PACKS: readonly WordScramblePromptPack[] = [
  'love',
  'food',
  'travel',
  'daily',
];

export const WORD_SCRAMBLE_PACK_ORDER: readonly WordScramblePack[] = [
  'mix',
  'love',
  'food',
  'travel',
  'daily',
];

export function normalizeVietnameseWord(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');
}

export function extractVietnameseLetters(display: string): {
  letters: string[];
  syllableLengths: number[];
} {
  const words = display
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean);
  const letters: string[] = [];
  const syllableLengths: number[] = [];
  for (const w of words) {
    const chars = Array.from(w);
    syllableLengths.push(chars.length);
    letters.push(...chars);
  }
  return { letters, syllableLengths };
}

interface RawWordSeed {
  id: string;
  pack: WordScramblePromptPack;
  display: string;
  hint: string;
  emoji: string;
}

const RAW_WORD_SEEDS: readonly RawWordSeed[] = [
  // ======================== LOVE (35) ========================
  { id: 'ws_love_01', pack: 'love', display: 'HẸN HÒ', hint: 'Buổi gặp gỡ riêng tư đầy lãng mạn của hai đứa', emoji: '💕' },
  { id: 'ws_love_02', pack: 'love', display: 'TỎ TÌNH', hint: 'Nói ra ba chữ thương nhau lần đầu tiên', emoji: '💌' },
  { id: 'ws_love_03', pack: 'love', display: 'NẮM TAY', hint: 'Cử chỉ ấm áp khi đi dạo phố buổi tối', emoji: '🤝' },
  { id: 'ws_love_04', pack: 'love', display: 'HOA HỒNG', hint: 'Loài hoa biểu tượng của tình yêu nồng cháy', emoji: '🌹' },
  { id: 'ws_love_05', pack: 'love', display: 'NHẪN ĐÔI', hint: 'Tín vật lấp lánh đeo trên ngón áp út', emoji: '💍' },
  { id: 'ws_love_06', pack: 'love', display: 'KỶ NIỆM', hint: 'Ngày đặc biệt hai đứa luôn nhớ chúc mừng nhau', emoji: '🎉' },
  { id: 'ws_love_07', pack: 'love', display: 'TRÁI TIM', hint: 'Nhịp đập rộn ràng mỗi khi nhìn thấy người ấy', emoji: '❤️' },
  { id: 'ws_love_08', pack: 'love', display: 'NGỌT NGÀO', hint: 'Cảm giác tan chảy khi nghe lời yêu thương', emoji: '🍬' },
  { id: 'ws_love_09', pack: 'love', display: 'THƯƠNG NHỚ', hint: 'Cảm xúc da diết mỗi lúc phải xa nhau vài ngày', emoji: '🌙' },
  { id: 'ws_love_10', pack: 'love', display: 'CẶP ĐÔI', hint: 'Hai con người luôn đi đâu cũng có nhau', emoji: '💑' },
  { id: 'ws_love_11', pack: 'love', display: 'NỤ HÔN', hint: 'Món quà lãng mạn ngọt hơn cả kẹo bông', emoji: '😘' },
  { id: 'ws_love_12', pack: 'love', display: 'LÃNG MẠN', hint: 'Không gian nến hoa lung linh dưới ánh trăng', emoji: '✨' },
  { id: 'ws_love_13', pack: 'love', display: 'TRI KỶ', hint: 'Người hiểu mình chỉ qua một ánh mắt', emoji: '💖' },
  { id: 'ws_love_14', pack: 'love', display: 'ÁO ĐÔI', hint: 'Trang phục mặc chung nhìn phát biết yêu nhau', emoji: '👕' },
  { id: 'ws_love_15', pack: 'love', display: 'QUÀ TẶNG', hint: 'Chiếc hộp thắt nơ bí mật làm người yêu bất ngờ', emoji: '🎁' },
  { id: 'ws_love_16', pack: 'love', display: 'XEM PHIM', hint: 'Hoạt động cuối tuần có bắp rang và ghế đôi', emoji: '🎬' },
  { id: 'ws_love_17', pack: 'love', display: 'ĐÁM CƯỚI', hint: 'Ngày trọng đại về chung một mái nhà', emoji: '💐' },
  { id: 'ws_love_18', pack: 'love', display: 'GẤU BÔNG', hint: 'Món quà mềm mại hay ôm đi ngủ mỗi tối', emoji: '🐻' },
  { id: 'ws_love_19', pack: 'love', display: 'THƯ TÌNH', hint: 'Những dòng chữ viết tay chứa chan tâm sự', emoji: '📝' },
  { id: 'ws_love_20', pack: 'love', display: 'CHỜ ĐỢI', hint: 'Đứng trước cổng đón người yêu tan làm', emoji: '⏰' },
  { id: 'ws_love_21', pack: 'love', display: 'HẠNH PHÚC', hint: 'Nụ cười rạng rỡ khi được ở cạnh đúng người', emoji: '😊' },
  { id: 'ws_love_22', pack: 'love', display: 'GIẬN DỖI', hint: 'Phồng má làm nũng để được dỗ dành ngay', emoji: '😤' },
  { id: 'ws_love_23', pack: 'love', display: 'LÀM HÒA', hint: 'Mua trà sữa sang ôm cái là hết giận liền', emoji: '🌸' },
  { id: 'ws_love_24', pack: 'love', display: 'TRĂNG MẬT', hint: 'Chuyến du lịch siêu ngọt sau ngày cưới', emoji: '🏝️' },
  { id: 'ws_love_25', pack: 'love', display: 'MÁI ẤM', hint: 'Ngôi nhà nhỏ đầy ắp tiếng cười của hai đứa', emoji: '🏡' },
  { id: 'ws_love_26', pack: 'love', display: 'NHỊP ĐẬP', hint: 'Âm thanh rộn ràng trong lồng ngực khi đứng gần', emoji: '💓' },
  { id: 'ws_love_27', pack: 'love', display: 'ĐÈN TRỜI', hint: 'Ngọn đèn giấy mang điều ước bay cao giữa trời sao', emoji: '🏮' },
  { id: 'ws_love_28', pack: 'love', display: 'BÌNH YÊN', hint: 'Cảm giác nhẹ nhõm dịu dàng nhất khi ở bên người thương', emoji: '🕊️' },
  { id: 'ws_love_29', pack: 'love', display: 'CẦU HÔN', hint: 'Khoảnh khắc quỳ xuống trao nhẫn hứa bên nhau trọn đời', emoji: '💍' },
  { id: 'ws_love_30', pack: 'love', display: 'TỰA VAI', hint: 'Cử chỉ nép đầu thật êm lên vai nhau nghe nhạc chiều', emoji: '💕' },
  { id: 'ws_love_31', pack: 'love', display: 'HÔN TRÁN', hint: 'Cử chỉ nâng niu che chở đầy yêu thương và trân trọng', emoji: '😘' },
  { id: 'ws_love_32', pack: 'love', display: 'VÒNG TAY', hint: 'Chỗ trú ấm áp nhất thế gian vào những ngày đông lạnh', emoji: '🤝' },
  { id: 'ws_love_33', pack: 'love', display: 'TÌNH ĐẦU', hint: 'Rung động trong trẻo ngọt ngào khiến ta nhớ mãi không quên', emoji: '🌸' },
  { id: 'ws_love_34', pack: 'love', display: 'CHUNG ĐÔI', hint: 'Sánh bước bên nhau trên mọi chặng đường dài phía trước', emoji: '💑' },
  { id: 'ws_love_35', pack: 'love', display: 'CẢM ƠN', hint: 'Hai tiếng chân thành bày tỏ sự trân quý dành cho nửa kia', emoji: '💐' },

  // ======================== FOOD (35) ========================
  { id: 'ws_food_01', pack: 'food', display: 'PHỞ BÒ', hint: 'Món nước quốc dân thơm lừng mùi quế hồi', emoji: '🍜' },
  { id: 'ws_food_02', pack: 'food', display: 'BÁNH MÌ', hint: 'Ổ vỏ giòn rụm kẹp pate thịt nướng rau thơm', emoji: '🥖' },
  { id: 'ws_food_03', pack: 'food', display: 'TRÀ SỮA', hint: 'Thức uống gây nghiện thêm trân châu đường đen', emoji: '🥤' },
  { id: 'ws_food_04', pack: 'food', display: 'CƠM TẤM', hint: 'Đĩa sườn bì chả rưới mỡ hành đặc sản Sài Gòn', emoji: '🍗' },
  { id: 'ws_food_05', pack: 'food', display: 'BÚN BÒ', hint: 'Tô bún đậm vị sả ớt nức tiếng đất cố đô', emoji: '🍲' },
  { id: 'ws_food_06', pack: 'food', display: 'CÀ PHÊ', hint: 'Đồ uống sáng giúp tỉnh táo đậm hương vị Việt', emoji: '☕' },
  { id: 'ws_food_07', pack: 'food', display: 'BÁNH XÈO', hint: 'Chiếc bánh vàng giòn cuốn rau sống chấm nước mắm', emoji: '🌮' },
  { id: 'ws_food_08', pack: 'food', display: 'GỎI CUỐN', hint: 'Tôm thịt bún rau cuộn trong bánh tráng thanh mát', emoji: '🍤' },
  { id: 'ws_food_09', pack: 'food', display: 'BÚN CHẢ', hint: 'Thịt nướng than hoa ăn cùng nước mắm đu đủ Hà Nội', emoji: '🍖' },
  { id: 'ws_food_10', pack: 'food', display: 'MÌ QUẢNG', hint: 'Món sợi vàng chan ít nước dùng ăn kèm bánh đa mè', emoji: '🍜' },
  { id: 'ws_food_11', pack: 'food', display: 'BÁNH CUỐN', hint: 'Lớp bột mỏng tráng nóng nhân thịt mộc nhĩ chả quế', emoji: '🥟' },
  { id: 'ws_food_12', pack: 'food', display: 'LẨU THÁI', hint: 'Nồi nước chua cay thơm mùi lá chanh nhúng hải sản', emoji: '🔥' },
  { id: 'ws_food_13', pack: 'food', display: 'HỦ TIẾU', hint: 'Món nước Nam Bộ có tôm thịt trứng cút và tỏi phi', emoji: '🍲' },
  { id: 'ws_food_14', pack: 'food', display: 'XÔI MẶN', hint: 'Gói nếp dẻo thơm ăn kèm lạp xưởng và chả lụa', emoji: '🍚' },
  { id: 'ws_food_15', pack: 'food', display: 'CHẢ GIÒ', hint: 'Cuộn nem chiên giòn tan chấm tương ớt cực cuốn', emoji: '🌯' },
  { id: 'ws_food_16', pack: 'food', display: 'TRÀ ĐÀO', hint: 'Ly trà trái cây mát lạnh thơm lừng sả cam', emoji: '🍑' },
  { id: 'ws_food_17', pack: 'food', display: 'BÁNH BAO', hint: 'Bánh hấp trắng xốp có nhân thịt trứng cút bên trong', emoji: '⚪' },
  { id: 'ws_food_18', pack: 'food', display: 'CHÈ THÁI', hint: 'Ly tráng miệng ngọt mát nhiều thạch và mít thơm', emoji: '🍧' },
  { id: 'ws_food_19', pack: 'food', display: 'KEM TƯƠI', hint: 'Món lạnh tan ngay đầu lưỡi giải nhiệt ngày hè', emoji: '🍦' },
  { id: 'ws_food_20', pack: 'food', display: 'GÀ RÁN', hint: 'Miếng gà bọc bột chiên vàng giòn rụm ai cũng mê', emoji: '🍗' },
  { id: 'ws_food_21', pack: 'food', display: 'BÁNH KEM', hint: 'Chiếc bánh cắm nến không thể thiếu ngày sinh nhật', emoji: '🎂' },
  { id: 'ws_food_22', pack: 'food', display: 'ỐC LUỘC', hint: 'Món ăn vặt buổi tối chấm mắm gừng sả ớt siêu ngon', emoji: '🍋' },
  { id: 'ws_food_23', pack: 'food', display: 'SINH TỐ', hint: 'Trái cây tươi xay mịn cùng sữa đặc mát rượi', emoji: '🍓' },
  { id: 'ws_food_24', pack: 'food', display: 'BẮP RANG', hint: 'Món ăn vặt giòn thơm vị bơ caramel trong rạp phim', emoji: '🍿' },
  { id: 'ws_food_25', pack: 'food', display: 'MÌ TÔM', hint: 'Cứu tinh bụng đói lúc 11 giờ đêm thêm trứng chần', emoji: '🍳' },
  { id: 'ws_food_26', pack: 'food', display: 'BÁNH CHƯNG', hint: 'Món bánh vuông xanh lá dong truyền thống ngày Tết', emoji: '🍙' },
  { id: 'ws_food_27', pack: 'food', display: 'BÚN RIÊU', hint: 'Tô bún đỏ au cà chua với gạch cua đồng thơm béo', emoji: '🍲' },
  { id: 'ws_food_28', pack: 'food', display: 'BÁNH CĂN', hint: 'Bánh nướng khuôn đất nóng hổi chấm xíu mại xứ Đà Lạt', emoji: '🥞' },
  { id: 'ws_food_29', pack: 'food', display: 'BÁNH BÈO', hint: 'Chén bột gạo nhỏ xinh rắc tôm cháy và hành phi thơm', emoji: '🍽️' },
  { id: 'ws_food_30', pack: 'food', display: 'CAO LẦU', hint: 'Món sợi vàng trứ danh phố cổ Hội An kèm thịt xá xíu', emoji: '🍜' },
  { id: 'ws_food_31', pack: 'food', display: 'CƠM LAM', hint: 'Gạo nếp nướng trong ống tre thơm mùi núi rừng Tây Bắc', emoji: '🍚' },
  { id: 'ws_food_32', pack: 'food', display: 'BÁNH TÉT', hint: 'Đòn bánh trụ xanh lá chuối đặc trưng ngày Tết miền Nam', emoji: '🎋' },
  { id: 'ws_food_33', pack: 'food', display: 'KEM BƠ', hint: 'Món tráng miệng béo mịn kết hợp bơ sáp và kem dừa mát', emoji: '🍨' },
  { id: 'ws_food_34', pack: 'food', display: 'CÁ KHO', hint: 'Nồi đất kho tiêu đậm đà thơm phức siêu hao cơm nhà', emoji: '🐟' },
  { id: 'ws_food_35', pack: 'food', display: 'XÔI GẤC', hint: 'Đĩa nếp đỏ cam rực rỡ mang sắc màu may mắn ngày lễ', emoji: '🍒' },

  // ======================== TRAVEL (35) ========================
  { id: 'ws_travel_01', pack: 'travel', display: 'ĐÀ LẠT', hint: 'Thành phố ngàn hoa se lạnh săn mây cực đỉnh', emoji: '☁️' },
  { id: 'ws_travel_02', pack: 'travel', display: 'PHÚ QUỐC', hint: 'Đảo ngọc miền Tây nổi tiếng biển xanh hoàng hôn đẹp', emoji: '🏖️' },
  { id: 'ws_travel_03', pack: 'travel', display: 'HỘI AN', hint: 'Phố cổ lung linh đèn lồng bên dòng sông Hoài', emoji: '🏮' },
  { id: 'ws_travel_04', pack: 'travel', display: 'ĐÀ NẴNG', hint: 'Thành phố đáng sống có cầu Rồng phun lửa cuối tuần', emoji: '🌉' },
  { id: 'ws_travel_05', pack: 'travel', display: 'HẠ LONG', hint: 'Vịnh kỳ quan thiên nhiên với hàng ngàn đảo đá vôi', emoji: '⛵' },
  { id: 'ws_travel_06', pack: 'travel', display: 'HÀ NỘI', hint: 'Thủ đô ngàn năm văn hiến với Hồ Gươm cổ kính', emoji: '🏛️' },
  { id: 'ws_travel_07', pack: 'travel', display: 'SÀI GÒN', hint: 'Thành phố năng động không ngủ bậc nhất phương Nam', emoji: '🏙️' },
  { id: 'ws_travel_08', pack: 'travel', display: 'NHA TRANG', hint: 'Thành phố biển miền Trung nổi tiếng vịnh đẹp và yến sào', emoji: '🌊' },
  { id: 'ws_travel_09', pack: 'travel', display: 'VŨNG TÀU', hint: 'Điểm tắm biển quen thuộc cuối tuần gần Sài Gòn', emoji: '🌴' },
  { id: 'ws_travel_10', pack: 'travel', display: 'HÀ GIANG', hint: 'Cực Bắc hùng vĩ nổi tiếng mùa hoa tam giác mạch', emoji: '⛰️' },
  { id: 'ws_travel_11', pack: 'travel', display: 'CÔN ĐẢO', hint: 'Quần đảo hoang sơ nước biển trong vắt như pha lê', emoji: '🏝️' },
  { id: 'ws_travel_12', pack: 'travel', display: 'NINH BÌNH', hint: 'Vùng đất Tràng An sông nước hữu tình tựa phim cổ trang', emoji: '🚣' },
  { id: 'ws_travel_13', pack: 'travel', display: 'MŨI NÉ', hint: 'Thiên đường đồi cát bay và resort ven biển Bình Thuận', emoji: '🏜️' },
  { id: 'ws_travel_14', pack: 'travel', display: 'CẦN THƠ', hint: 'Thủ phủ miền Tây nổi tiếng chợ nổi Cái Răng sáng sớm', emoji: '🍉' },
  { id: 'ws_travel_15', pack: 'travel', display: 'QUY NHƠN', hint: 'Thành phố biển Bình Định có Kỳ Co và Eo Gió tuyệt đẹp', emoji: '🌅' },
  { id: 'ws_travel_16', pack: 'travel', display: 'MỘC CHÂU', hint: 'Cao nguyên xanh mướt đồi chè và mùa hoa mận trắng', emoji: '🌿' },
  { id: 'ws_travel_17', pack: 'travel', display: 'MÁY BAY', hint: 'Phương tiện đưa hai đứa bay vút qua những tầng mây', emoji: '✈️' },
  { id: 'ws_travel_18', pack: 'travel', display: 'TÀU HỎA', hint: 'Chuyến đi đường ray ngắm biển núi qua khung cửa sổ', emoji: '🚂' },
  { id: 'ws_travel_19', pack: 'travel', display: 'CẮM TRẠI', hint: 'Dựng lều giữa thiên nhiên đốt lửa ngắm bầu trời sao', emoji: '🏕️' },
  { id: 'ws_travel_20', pack: 'travel', display: 'BÌNH MINH', hint: 'Khoảnh khắc mặt trời vừa ló rạng trên mặt biển sáng sớm', emoji: '🌄' },
  { id: 'ws_travel_21', pack: 'travel', display: 'HOÀNG HÔN', hint: 'Ánh nắng chiều cam tím siêu lãng mạn lúc cuối ngày', emoji: '🌇' },
  { id: 'ws_travel_22', pack: 'travel', display: 'BẢN ĐỒ', hint: 'Vật dẫn đường giúp cặp đôi không bao giờ bị lạc', emoji: '🗺️' },
  { id: 'ws_travel_23', pack: 'travel', display: 'VALI KÉO', hint: 'Hành lý chứa đầy trang phục đẹp cho chuyến vi vu', emoji: '🎒' },
  { id: 'ws_travel_24', pack: 'travel', display: 'CHỢ ĐÊM', hint: 'Khu phố náo nhiệt bán đồ ăn vặt và quà lưu niệm buổi tối', emoji: '🎪' },
  { id: 'ws_travel_25', pack: 'travel', display: 'BÃI BIỂN', hint: 'Nơi có cát trắng nắng vàng và tiếng sóng vỗ rì rào', emoji: '🐚' },
  { id: 'ws_travel_26', pack: 'travel', display: 'ĐỈNH NÚI', hint: 'Nơi săn biển mây bồng bềnh sau chặng leo dốc mệt nghỉ', emoji: '🏔️' },
  { id: 'ws_travel_27', pack: 'travel', display: 'LÝ SƠN', hint: 'Hòn đảo núi lửa nước trong xanh nổi tiếng tỏi thơm Quảng Ngãi', emoji: '🏝️' },
  { id: 'ws_travel_28', pack: 'travel', display: 'CÁT BÀ', hint: 'Hòn đảo ngọc xanh mướt thuộc thành phố cảng Hải Phòng', emoji: '⛵' },
  { id: 'ws_travel_29', pack: 'travel', display: 'VĨNH HY', hint: 'Vịnh biển xanh ngọc bích nằm gọn giữa núi rừng Ninh Thuận', emoji: '🌊' },
  { id: 'ws_travel_30', pack: 'travel', display: 'TAM ĐẢO', hint: 'Thị trấn mờ sương gần Hà Nội có bốn mùa trong một ngày', emoji: '☁️' },
  { id: 'ws_travel_31', pack: 'travel', display: 'TÀ XÙA', hint: 'Thiên đường săn mây nổi tiếng với sống lưng khủng long', emoji: '⛰️' },
  { id: 'ws_travel_32', pack: 'travel', display: 'TRÀNG AN', hint: 'Quần thể di sản đi thuyền len qua hang động núi đá vôi', emoji: '🚣' },
  { id: 'ws_travel_33', pack: 'travel', display: 'HẢI ĐĂNG', hint: 'Ngọn tháp đèn soi sáng dẫn lối tàu thuyền ngoài biển đêm', emoji: '🗼' },
  { id: 'ws_travel_34', pack: 'travel', display: 'CÁP TREO', hint: 'Cabin lơ lửng trên cao ngắm trọn núi rừng và biển xanh', emoji: '🚠' },
  { id: 'ws_travel_35', pack: 'travel', display: 'THÁC NƯỚC', hint: 'Dòng nước trắng xóa đổ ầm ầm từ vách đá cao giữa rừng', emoji: '💧' },

  // ======================== DAILY (35) ========================
  { id: 'ws_daily_01', pack: 'daily', display: 'MÈO CON', hint: 'Hoàng thượng bốn chân hay ngủ nướng và kêu meo meo', emoji: '🐱' },
  { id: 'ws_daily_02', pack: 'daily', display: 'CÚN CON', hint: 'Người bạn trung thành vẫy đuôi mừng rơn khi chủ về', emoji: '🐶' },
  { id: 'ws_daily_03', pack: 'daily', display: 'CẦU VỒNG', hint: 'Dải bảy sắc lung linh xuất hiện trên trời sau cơn mưa', emoji: '🌈' },
  { id: 'ws_daily_04', pack: 'daily', display: 'MẶT TRĂNG', hint: 'Vầng sáng dịu dàng treo cao trên bầu trời đêm rằm', emoji: '🌕' },
  { id: 'ws_daily_05', pack: 'daily', display: 'SAO BĂNG', hint: 'Vệt sáng lướt qua bầu trời khiến ai thấy cũng vội ước', emoji: '🌟' },
  { id: 'ws_daily_06', pack: 'daily', display: 'ÂM NHẠC', hint: 'Giai điệu du dương giúp thư giãn sau ngày dài bận rộn', emoji: '🎵' },
  { id: 'ws_daily_07', pack: 'daily', display: 'ĐỌC SÁCH', hint: 'Thói quen lật từng trang giấy mở ra thế giới tri thức', emoji: '📖' },
  { id: 'ws_daily_08', pack: 'daily', display: 'CHƠI GAME', hint: 'Hoạt động giải trí siêu cuốn của hai đứa mỗi tối', emoji: '🎮' },
  { id: 'ws_daily_09', pack: 'daily', display: 'XE MÁY', hint: 'Phương tiện hai bánh phổ biến nhất trên phố Việt Nam', emoji: '🛵' },
  { id: 'ws_daily_10', pack: 'daily', display: 'XE ĐẠP', hint: 'Phương tiện thân thiện môi trường dạo mát công viên', emoji: '🚲' },
  { id: 'ws_daily_11', pack: 'daily', display: 'ĐỒNG HỒ', hint: 'Vật báo giờ giúp bạn không trễ buổi hẹn quan trọng', emoji: '⏰' },
  { id: 'ws_daily_12', pack: 'daily', display: 'MÁY ẢNH', hint: 'Thiết bị bấm tách lưu giữ mọi nụ cười đáng nhớ', emoji: '📷' },
  { id: 'ws_daily_13', pack: 'daily', display: 'TAI NGHE', hint: 'Phụ kiện đeo tai để cùng nhau chia sẻ một bài hát', emoji: '🎧' },
  { id: 'ws_daily_14', pack: 'daily', display: 'BÓNG ĐÁ', hint: 'Môn thể thao vua khiến hàng triệu người reo hò', emoji: '⚽' },
  { id: 'ws_daily_15', pack: 'daily', display: 'CẦU LÔNG', hint: 'Môn thể thao cầm vợt đánh quả cầu bay qua lưới', emoji: '🏸' },
  { id: 'ws_daily_16', pack: 'daily', display: 'MƯA RÀO', hint: 'Cơn mưa bất chợt mùa hạ làm dịu mát cả góc phố', emoji: '🌧️' },
  { id: 'ws_daily_17', pack: 'daily', display: 'MÙA XUÂN', hint: 'Mùa trăm hoa đua nở gắn liền với không khí Tết vui', emoji: '🌸' },
  { id: 'ws_daily_18', pack: 'daily', display: 'MÙA THU', hint: 'Mùa gió heo may dịu nhẹ và lá vàng rơi đầy con đường', emoji: '🍁' },
  { id: 'ws_daily_19', pack: 'daily', display: 'PHÁO HOA', hint: 'Chùm ánh sáng rực rỡ nở bung trên trời đêm giao thừa', emoji: '🎆' },
  { id: 'ws_daily_20', pack: 'daily', display: 'LỒNG ĐÈN', hint: 'Món đồ chơi phát sáng lung linh đêm rằm Trung Thu', emoji: '🏮' },
  { id: 'ws_daily_21', pack: 'daily', display: 'CUỐI TUẦN', hint: 'Hai ngày thứ Bảy và Chủ Nhật ai đi làm cũng mong chờ', emoji: '🎈' },
  { id: 'ws_daily_22', pack: 'daily', display: 'NGỦ NƯỚNG', hint: 'Nằm cuộn tròn trong chăn ấm tới tận trưa mới chịu dậy', emoji: '😴' },
  { id: 'ws_daily_23', pack: 'daily', display: 'NẤU ĂN', hint: 'Cùng nhau vào bếp trổ tài làm bữa tối thơm ngon', emoji: '🍳' },
  { id: 'ws_daily_24', pack: 'daily', display: 'MUA SẮM', hint: 'Dạo trung tâm thương mại hoặc chốt đơn online cực vui', emoji: '🛍️' },
  { id: 'ws_daily_25', pack: 'daily', display: 'TIẾNG CƯỜI', hint: 'Âm thanh vui tươi lan tỏa năng lượng tích cực mỗi ngày', emoji: '😄' },
  { id: 'ws_daily_26', pack: 'daily', display: 'ƯỚC MƠ', hint: 'Điều tốt đẹp hai đứa cùng ấp ủ thực hiện trong tương lai', emoji: '✨' },
  { id: 'ws_daily_27', pack: 'daily', display: 'HEO ĐẤT', hint: 'Chú lợn sứ dễ thương giúp tiết kiệm quỹ đi chơi cuối năm', emoji: '🐷' },
  { id: 'ws_daily_28', pack: 'daily', display: 'GỐI ÔM', hint: 'Vật mềm mại êm ái không thể thiếu trên giường mỗi tối', emoji: '🛏️' },
  { id: 'ws_daily_29', pack: 'daily', display: 'KHĂN LEN', hint: 'Phụ kiện ấm áp quấn cổ mỗi khi gió mùa đông ùa về', emoji: '❄️' },
  { id: 'ws_daily_30', pack: 'daily', display: 'NẾN THƠM', hint: 'Hũ sáp tỏa ánh sáng ấm và hương dịu nhẹ giúp thư giãn', emoji: '🕯️' },
  { id: 'ws_daily_31', pack: 'daily', display: 'CHUÔNG GIÓ', hint: 'Vật treo cửa sổ ngân vang leng keng mỗi khi có gió mát', emoji: '🔔' },
  { id: 'ws_daily_32', pack: 'daily', display: 'CỜ VUA', hint: 'Trò chơi trí tuệ kinh điển trên bàn sáu mươi tư ô đen trắng', emoji: '♟️' },
  { id: 'ws_daily_33', pack: 'daily', display: 'BẮN BI', hint: 'Trò chơi dân gian tuổi thơ với những viên thủy tinh màu', emoji: '🔮' },
  { id: 'ws_daily_34', pack: 'daily', display: 'THẢ DIỀU', hint: 'Niềm vui chiều hè chạy trên đồng cỏ gió lộng ngắm trời xanh', emoji: '🎈' },
  { id: 'ws_daily_35', pack: 'daily', display: 'ĐÈN NGỦ', hint: 'Ánh sáng vàng dịu nhẹ đầu giường mang lại giấc mơ êm', emoji: '🌙' },
];

export const WORD_SCRAMBLE_WORDS: readonly WordScrambleWordEntry[] = RAW_WORD_SEEDS.map(
  (seed) => {
    const { letters, syllableLengths } = extractVietnameseLetters(seed.display);
    return {
      id: seed.id,
      pack: seed.pack,
      display: seed.display,
      letters,
      syllableLengths,
      hint: seed.hint,
      emoji: seed.emoji,
    };
  }
);

export function isValidWordScramblePack(pack: unknown): pack is WordScramblePack {
  return (
    pack === 'mix' ||
    pack === 'love' ||
    pack === 'food' ||
    pack === 'travel' ||
    pack === 'daily'
  );
}
