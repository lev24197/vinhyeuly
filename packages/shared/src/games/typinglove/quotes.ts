import type {
  TypingLovePack,
  TypingLovePromptPack,
  TypingLoveQuoteEntry,
} from './types.js';

export interface TypingLovePackMeta {
  id: TypingLovePack;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
}

export const TYPING_LOVE_PACK_META: Record<TypingLovePack, TypingLovePackMeta> = {
  mix: {
    id: 'mix',
    label: 'Trộn Đủ Tuyển Tập',
    shortLabel: 'Tất Cả',
    emoji: '✨',
    description: 'Trộn ngẫu nhiên 120 câu thơ tình, lời ngọt, câu hài và lời chúc đôi ta!',
  },
  sweet: {
    id: 'sweet',
    label: 'Ngọt Ngào',
    shortLabel: 'Ngọt Ngào',
    emoji: '💕',
    description: '30 câu tỏ tình ngọt lịm nghe xong chỉ muốn ôm nhau ngay.',
  },
  funny: {
    id: 'funny',
    label: 'Hài Hước',
    shortLabel: 'Hài Hước',
    emoji: '😂',
    description: '30 câu thả thính lầy lội cười bể bụng chuẩn gu cặp đôi.',
  },
  poem: {
    id: 'poem',
    label: 'Thơ Tình',
    shortLabel: 'Thơ Tình',
    emoji: '🌸',
    description: '30 câu thơ lục bát & thơ ngắn gieo vần siêu lãng mạn.',
  },
  wishes: {
    id: 'wishes',
    label: 'Lời Chúc',
    shortLabel: 'Lời Chúc',
    emoji: '🌟',
    description: '30 lời chúc ấm áp buổi sáng, ngủ ngon & kỷ niệm ngọt ngào.',
  },
};

export const TYPING_LOVE_PROMPT_PACKS: readonly TypingLovePromptPack[] = [
  'sweet',
  'funny',
  'poem',
  'wishes',
];

export const TYPING_LOVE_PACK_ORDER: readonly TypingLovePack[] = [
  'mix',
  'sweet',
  'funny',
  'poem',
  'wishes',
];

export function normalizeTypingToken(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

interface RawQuoteSeed {
  id: string;
  pack: TypingLovePromptPack;
  text: string;
  emoji: string;
}

const RAW_QUOTE_SEEDS: readonly RawQuoteSeed[] = [
  // ======================== SWEET (35) ========================
  { id: 'tl_sweet_01', pack: 'sweet', text: 'Gặp được em là điều tuyệt vời nhất', emoji: '💕' },
  { id: 'tl_sweet_02', pack: 'sweet', text: 'Chỉ cần có anh mọi ngày đều bình yên', emoji: '💖' },
  { id: 'tl_sweet_03', pack: 'sweet', text: 'Nụ cười của em làm nắng sớm thêm rực rỡ', emoji: '☀️' },
  { id: 'tl_sweet_04', pack: 'sweet', text: 'Nắm chặt tay nhau đi hết chặng đường dài', emoji: '🤝' },
  { id: 'tl_sweet_05', pack: 'sweet', text: 'Thế giới rộng lớn nhưng anh chỉ thấy mình em', emoji: '🌍' },
  { id: 'tl_sweet_06', pack: 'sweet', text: 'Mỗi buổi sáng thức dậy đều nhớ đến anh', emoji: '🌅' },
  { id: 'tl_sweet_07', pack: 'sweet', text: 'Cảm ơn em đã luôn dịu dàng bên cạnh', emoji: '🌸' },
  { id: 'tl_sweet_08', pack: 'sweet', text: 'Ở bên nhau ngày mưa cũng hóa thành nắng đẹp', emoji: '🌈' },
  { id: 'tl_sweet_09', pack: 'sweet', text: 'Tim anh lỡ nhịp từ ánh mắt đầu tiên', emoji: '💘' },
  { id: 'tl_sweet_10', pack: 'sweet', text: 'Hạnh phúc đơn giản là ăn cơm cùng người thương', emoji: '🍚' },
  { id: 'tl_sweet_11', pack: 'sweet', text: 'Trăm năm nữa anh vẫn chọn yêu mình em', emoji: '💍' },
  { id: 'tl_sweet_12', pack: 'sweet', text: 'Giọng nói của anh là giai điệu em thích nhất', emoji: '🎵' },
  { id: 'tl_sweet_13', pack: 'sweet', text: 'Dù bận rộn mấy vẫn dành thời gian cho nhau', emoji: '⏰' },
  { id: 'tl_sweet_14', pack: 'sweet', text: 'Mỗi kỷ niệm bên em đều đáng giá ngàn vàng', emoji: '✨' },
  { id: 'tl_sweet_15', pack: 'sweet', text: 'Em là ngôi sao sáng nhất trên bầu trời anh', emoji: '🌟' },
  { id: 'tl_sweet_16', pack: 'sweet', text: 'Một cái ôm ấm áp xua tan mọi mệt mỏi', emoji: '❤️' },
  { id: 'tl_sweet_17', pack: 'sweet', text: 'Có người cùng chia sẻ niềm vui thật diệu kỳ', emoji: '🎈' },
  { id: 'tl_sweet_18', pack: 'sweet', text: 'Đi đâu cũng được miễn là đi cùng với nhau', emoji: '✈️' },
  { id: 'tl_sweet_19', pack: 'sweet', text: 'Anh thương em nhiều hơn cả hôm qua một chút', emoji: '💌' },
  { id: 'tl_sweet_20', pack: 'sweet', text: 'Cùng nhau già đi trong ngôi nhà đầy tiếng cười', emoji: '🏡' },
  { id: 'tl_sweet_21', pack: 'sweet', text: 'Chỉ một ánh nhìn thôi tim đã rung rinh', emoji: '💘' },
  { id: 'tl_sweet_22', pack: 'sweet', text: 'Bên cạnh em mọi ưu phiền đều nhẹ tênh', emoji: '🌸' },
  { id: 'tl_sweet_23', pack: 'sweet', text: 'Anh luôn giữ sẵn một chỗ ấm cho em', emoji: '❤️' },
  { id: 'tl_sweet_24', pack: 'sweet', text: 'Bàn tay nhỏ bé của em ấm lạ thường', emoji: '🤝' },
  { id: 'tl_sweet_25', pack: 'sweet', text: 'Yêu nhau là cùng lắng nghe điều giản dị', emoji: '💕' },
  { id: 'tl_sweet_26', pack: 'sweet', text: 'Dù ngoài kia mưa gió vẫn có anh chờ', emoji: '☔' },
  { id: 'tl_sweet_27', pack: 'sweet', text: 'Em mang mùa xuân đến bên đời của anh', emoji: '🌺' },
  { id: 'tl_sweet_28', pack: 'sweet', text: 'Chỉ cần thấy em cười mọi mệt mỏi tan', emoji: '😊' },
  { id: 'tl_sweet_29', pack: 'sweet', text: 'Đôi ta là hai mảnh ghép vừa khít nhau', emoji: '💎' },
  { id: 'tl_sweet_30', pack: 'sweet', text: 'Cảm ơn duyên số đã đưa hai đứa gặp', emoji: '✨' },
  { id: 'tl_sweet_31', pack: 'sweet', text: 'Có em bên cạnh ngày giông bão hóa êm', emoji: '🌈' },
  { id: 'tl_sweet_32', pack: 'sweet', text: 'Từng cái nắm tay nhỏ làm tim ấm lạ', emoji: '💕' },
  { id: 'tl_sweet_33', pack: 'sweet', text: 'Chỉ cần nghe giọng em mọi âu lo tan', emoji: '🎵' },
  { id: 'tl_sweet_34', pack: 'sweet', text: 'Thương em từ những điều nhỏ bé mỗi ngày', emoji: '🌸' },
  { id: 'tl_sweet_35', pack: 'sweet', text: 'Góc nhỏ của hai đứa luôn ngập tiếng cười', emoji: '🏡' },

  // ======================== FUNNY (35) ========================
  { id: 'tl_funny_01', pack: 'funny', text: 'Anh ơi trà sữa ngon nhưng không ngọt bằng em', emoji: '🥤' },
  { id: 'tl_funny_02', pack: 'funny', text: 'Giận thì giận nhưng mua đồ ăn là hết ngay', emoji: '🍗' },
  { id: 'tl_funny_03', pack: 'funny', text: 'Hôm nay ăn gì câu hỏi khó nhất vũ trụ', emoji: '🍜' },
  { id: 'tl_funny_04', pack: 'funny', text: 'Bụng đói meo rồi mau chở em đi ăn nướng', emoji: '🍖' },
  { id: 'tl_funny_05', pack: 'funny', text: 'Ai thua ván này phải bao trà sữa full topping', emoji: '🎮' },
  { id: 'tl_funny_06', pack: 'funny', text: 'Yêu em không khó miễn là anh chịu rửa bát', emoji: '🍳' },
  { id: 'tl_funny_07', pack: 'funny', text: 'Ngủ nướng thêm năm phút nữa thôi hứa đấy nhé', emoji: '😴' },
  { id: 'tl_funny_08', pack: 'funny', text: 'Em không béo chỉ hơi thừa sự dễ thương thôi', emoji: '🐻' },
  { id: 'tl_funny_09', pack: 'funny', text: 'Đừng hỏi em thích gì cứ mua cả hai đi', emoji: '🛍️' },
  { id: 'tl_funny_10', pack: 'funny', text: 'Chụp trăm tấm ảnh phải chọn được một tấm đẹp', emoji: '📸' },
  { id: 'tl_funny_11', pack: 'funny', text: 'Tim em yếu lắm đừng thả thính mạnh quá nha', emoji: '😆' },
  { id: 'tl_funny_12', pack: 'funny', text: 'Tối nay cày phim hay chơi game cùng nhau đây', emoji: '🎬' },
  { id: 'tl_funny_13', pack: 'funny', text: 'Nửa đêm bụng réo hai đứa úp ngay mì tôm', emoji: '🍲' },
  { id: 'tl_funny_14', pack: 'funny', text: 'Đi lạc đường cũng vui miễn là không hết pin', emoji: '📱' },
  { id: 'tl_funny_15', pack: 'funny', text: 'Anh là cục sạc dự phòng cho tâm trạng em', emoji: '⚡' },
  { id: 'tl_funny_16', pack: 'funny', text: 'Nhớ em quá trời ơi mau về ôm một cái', emoji: '😂' },
  { id: 'tl_funny_17', pack: 'funny', text: 'Trời lạnh thế này đi ăn lẩu Thái là nhất', emoji: '🔥' },
  { id: 'tl_funny_18', pack: 'funny', text: 'Cười nhiều lên nhé vì anh thích ngắm em vui', emoji: '😄' },
  { id: 'tl_funny_19', pack: 'funny', text: 'Tuy hay cãi nhau nhưng xa một tiếng đã nhớ', emoji: '😜' },
  { id: 'tl_funny_20', pack: 'funny', text: 'Chốt kèo cuối tuần đi Đà Lạt săn mây liền', emoji: '☁️' },
  { id: 'tl_funny_21', pack: 'funny', text: 'Bụng em kêu rột rột báo hiệu cần trà sữa', emoji: '🥤' },
  { id: 'tl_funny_22', pack: 'funny', text: 'Hứa giảm cân từ mai còn hôm nay ăn hết', emoji: '🍰' },
  { id: 'tl_funny_23', pack: 'funny', text: 'Gặp người yêu là tự nhiên thấy đói bụng liền', emoji: '🍜' },
  { id: 'tl_funny_24', pack: 'funny', text: 'Đừng giận nữa nhé anh bao kem hai viên ngay', emoji: '🍦' },
  { id: 'tl_funny_25', pack: 'funny', text: 'Bản đồ chỉ bên trái nhưng em thích rẽ phải', emoji: '🗺️' },
  { id: 'tl_funny_26', pack: 'funny', text: 'Tối nay rửa bát oẳn tù tì ba ván nha', emoji: '✊' },
  { id: 'tl_funny_27', pack: 'funny', text: 'Chốt đơn săn sale xong nhớ giấu hóa đơn kỹ', emoji: '🛍️' },
  { id: 'tl_funny_28', pack: 'funny', text: 'Mắt nhắm mắt mở vẫn bật dậy khi nghe ăn', emoji: '😴' },
  { id: 'tl_funny_29', pack: 'funny', text: 'Ai thắng ván này được quyền chọn quán tối nay', emoji: '🏆' },
  { id: 'tl_funny_30', pack: 'funny', text: 'Yêu em phải biết chụp ảnh đẹp không rung tay', emoji: '📸' },
  { id: 'tl_funny_31', pack: 'funny', text: 'Thua ván này nhớ khao ly trà đào nha', emoji: '🍑' },
  { id: 'tl_funny_32', pack: 'funny', text: 'Đừng giận nữa mà mua bánh kem ngay đây', emoji: '🍰' },
  { id: 'tl_funny_33', pack: 'funny', text: 'Chơi nốt một ván rồi đi ngủ thật nhé', emoji: '🎮' },
  { id: 'tl_funny_34', pack: 'funny', text: 'Yêu nhau là phải chia nửa đĩa đồ nướng', emoji: '🍖' },
  { id: 'tl_funny_35', pack: 'funny', text: 'Bụng kêu rột rột rồi đi ăn ốc thôi', emoji: '🍲' },

  // ======================== POEM (35) ========================
  { id: 'tl_poem_01', pack: 'poem', text: 'Trăng lên đỉnh núi trăng tà yêu em mãi nhé', emoji: '🌙' },
  { id: 'tl_poem_02', pack: 'poem', text: 'Gió đưa cành trúc la đà thương nhau mấy núi', emoji: '🍃' },
  { id: 'tl_poem_03', pack: 'poem', text: 'Hoa hồng nở rộ ban mai riêng anh thương mỗi', emoji: '🌹' },
  { id: 'tl_poem_04', pack: 'poem', text: 'Mây bay theo gió về ngàn lòng anh chỉ nhớ', emoji: '☁️' },
  { id: 'tl_poem_05', pack: 'poem', text: 'Sóng vỗ bờ cát dịu êm như tình đôi lứa', emoji: '🌊' },
  { id: 'tl_poem_06', pack: 'poem', text: 'Mùa xuân hoa nở đầy sân có em bên cạnh', emoji: '🌸' },
  { id: 'tl_poem_07', pack: 'poem', text: 'Thu sang lá rụng bên thềm nắm tay bước nhẹ', emoji: '🍁' },
  { id: 'tl_poem_08', pack: 'poem', text: 'Đêm khuya sao sáng ngập trời gửi trao nỗi nhớ', emoji: '⭐' },
  { id: 'tl_poem_09', pack: 'poem', text: 'Nắng vàng trải nhẹ phố quen bóng hai đứa nhỏ', emoji: '🌇' },
  { id: 'tl_poem_10', pack: 'poem', text: 'Cơn mưa rả rích chiều rơi trú chung chiếc ô', emoji: '☔' },
  { id: 'tl_poem_11', pack: 'poem', text: 'Ngàn lời thơ viết chưa vơi tình yêu gửi tặng', emoji: '📖' },
  { id: 'tl_poem_12', pack: 'poem', text: 'Biển xanh cát trắng nắng hồng mình cùng dạo bước', emoji: '🏖️' },
  { id: 'tl_poem_13', pack: 'poem', text: 'Đèn lồng thắp sáng phố xưa lời thương trao vội', emoji: '🏮' },
  { id: 'tl_poem_14', pack: 'poem', text: 'Chim kêu hót gọi bình minh chào ngày mới đẹp', emoji: '🐦' },
  { id: 'tl_poem_15', pack: 'poem', text: 'Cà phê đắng nhẹ đầu môi thêm em thành ngọt', emoji: '☕' },
  { id: 'tl_poem_16', pack: 'poem', text: 'Đường xa vạn dặm chẳng sờn miễn ta chung lối', emoji: '🗺️' },
  { id: 'tl_poem_17', pack: 'poem', text: 'Vầng trăng tròn sáng đêm rằm soi đường hạnh phúc', emoji: '🌕' },
  { id: 'tl_poem_18', pack: 'poem', text: 'Cánh hoa đào thắm sắc xuân đôi mình sánh bước', emoji: '🌺' },
  { id: 'tl_poem_19', pack: 'poem', text: 'Hương đêm thoang thoảng dịu êm khúc ca tình ái', emoji: '🎸' },
  { id: 'tl_poem_20', pack: 'poem', text: 'Sông sâu biển rộng chẳng bằng lòng son hai đứa', emoji: '💎' },
  { id: 'tl_poem_21', pack: 'poem', text: 'Gió chiều khẽ hát bên sông thương nhau mãi nhé', emoji: '🍃' },
  { id: 'tl_poem_22', pack: 'poem', text: 'Sớm mai nắng dịu qua rèm gọi tên người thương', emoji: '☀️' },
  { id: 'tl_poem_23', pack: 'poem', text: 'Hồ xanh soi bóng mây trôi đôi ta chung nhịp', emoji: '🌊' },
  { id: 'tl_poem_24', pack: 'poem', text: 'Đêm rằm đèn sáng phố hoa trao nhau lời hẹn', emoji: '🏮' },
  { id: 'tl_poem_25', pack: 'poem', text: 'Cánh chim bay giữa trời cao tình mình bền vững', emoji: '🕊️' },
  { id: 'tl_poem_26', pack: 'poem', text: 'Hương trà thơm ngát chiều mưa ngồi nghe em kể', emoji: '🍵' },
  { id: 'tl_poem_27', pack: 'poem', text: 'Dòng sông lấp lánh ánh sao gửi trao ước nguyện', emoji: '⭐' },
  { id: 'tl_poem_28', pack: 'poem', text: 'Nụ hồng hé nở ban mai lòng anh rạng rỡ', emoji: '🌹' },
  { id: 'tl_poem_29', pack: 'poem', text: 'Mùa đông gió bấc ngoài hiên nắm tay thật ấm', emoji: '❄️' },
  { id: 'tl_poem_30', pack: 'poem', text: 'Trăm năm gắn bó keo sơn một lòng son sắt', emoji: '💍' },
  { id: 'tl_poem_31', pack: 'poem', text: 'Đèn trời bay cao giữa đêm ngàn sao sáng', emoji: '🏮' },
  { id: 'tl_poem_32', pack: 'poem', text: 'Hoàng hôn buông nhẹ bên bờ biển xanh êm', emoji: '🌅' },
  { id: 'tl_poem_33', pack: 'poem', text: 'Cơn gió thu về mang theo hương hoa sữa', emoji: '🍂' },
  { id: 'tl_poem_34', pack: 'poem', text: 'Trăng rằm chiếu sáng con đường đôi ta đi', emoji: '🌕' },
  { id: 'tl_poem_35', pack: 'poem', text: 'Nắng mai rực rỡ gọi tình yêu thức giấc', emoji: '☀️' },

  // ======================== WISHES (35) ========================
  { id: 'tl_wishes_01', pack: 'wishes', text: 'Chúc em buổi sáng thật nhiều năng lượng vui tươi', emoji: '☀️' },
  { id: 'tl_wishes_02', pack: 'wishes', text: 'Ngủ thật ngon nhé và mơ những giấc mơ đẹp', emoji: '🌙' },
  { id: 'tl_wishes_03', pack: 'wishes', text: 'Chúc hai đứa luôn mạnh khỏe bình an mỗi ngày', emoji: '🍀' },
  { id: 'tl_wishes_04', pack: 'wishes', text: 'Mọi ước mơ đôi ta sẽ sớm thành hiện thực', emoji: '🌟' },
  { id: 'tl_wishes_05', pack: 'wishes', text: 'Chúc em ngày mới làm việc suôn sẻ gặp may', emoji: '✨' },
  { id: 'tl_wishes_06', pack: 'wishes', text: 'Cuối tuần hãy nghỉ ngơi thư giãn thật thoải mái', emoji: '🌴' },
  { id: 'tl_wishes_07', pack: 'wishes', text: 'Chúc mừng ngày kỷ niệm ngọt ngào của đôi mình', emoji: '🎉' },
  { id: 'tl_wishes_08', pack: 'wishes', text: 'Mong nụ cười rạng rỡ mãi nở trên môi em', emoji: '😊' },
  { id: 'tl_wishes_09', pack: 'wishes', text: 'Chúc chuyến du lịch sắp tới tràn ngập ảnh đẹp', emoji: '📷' },
  { id: 'tl_wishes_10', pack: 'wishes', text: 'Hôm nay thật tuyệt vời vì có em đồng hành', emoji: '💑' },
  { id: 'tl_wishes_11', pack: 'wishes', text: 'Chúc anh luôn vững vàng và thành công rực rỡ', emoji: '🏆' },
  { id: 'tl_wishes_12', pack: 'wishes', text: 'Mong tình yêu đôi ta mãi bền chặt năm tháng', emoji: '💞' },
  { id: 'tl_wishes_13', pack: 'wishes', text: 'Nhớ uống đủ nước và ăn trưa đúng giờ nhé', emoji: '💧' },
  { id: 'tl_wishes_14', pack: 'wishes', text: 'Chúc buổi tối ấm áp ngập tràn tiếng cười vui', emoji: '🕯️' },
  { id: 'tl_wishes_15', pack: 'wishes', text: 'Chúc mừng sinh nhật người thương đáng yêu nhất đời', emoji: '🎂' },
  { id: 'tl_wishes_16', pack: 'wishes', text: 'Tháng mới rực rỡ niềm vui và nhiều may mắn', emoji: '🎁' },
  { id: 'tl_wishes_17', pack: 'wishes', text: 'Cố lên nhé anh luôn đứng sau cổ vũ em', emoji: '🔥' },
  { id: 'tl_wishes_18', pack: 'wishes', text: 'Mong mọi muộn phiền hôm nay tan biến thật nhanh', emoji: '🌈' },
  { id: 'tl_wishes_19', pack: 'wishes', text: 'Chúc đôi ta có trăm chuyến phiêu lưu tuyệt đẹp', emoji: '🚀' },
  { id: 'tl_wishes_20', pack: 'wishes', text: 'Yêu thương hôm nay nở hoa rực rỡ ngày mai', emoji: '💐' },
  { id: 'tl_wishes_21', pack: 'wishes', text: 'Chúc hai đứa luôn giữ trọn nụ cười hồn nhiên', emoji: '😄' },
  { id: 'tl_wishes_22', pack: 'wishes', text: 'Mong mỗi bước đường em đi đều ngập hoa hồng', emoji: '🌷' },
  { id: 'tl_wishes_23', pack: 'wishes', text: 'Chúc tuần mới thật hanh thông và nhiều tin vui', emoji: '🍀' },
  { id: 'tl_wishes_24', pack: 'wishes', text: 'Mong đêm nay giấc ngủ êm đềm không mộng mị', emoji: '🌙' },
  { id: 'tl_wishes_25', pack: 'wishes', text: 'Chúc đôi mình sớm ghé thăm mọi vùng đất đẹp', emoji: '✈️' },
  { id: 'tl_wishes_26', pack: 'wishes', text: 'Mong căn nhà nhỏ mãi đầy ắp tiếng cười vui', emoji: '🏡' },
  { id: 'tl_wishes_27', pack: 'wishes', text: 'Chúc người thương hôm nay thật nhiều may mắn nhé', emoji: '🌟' },
  { id: 'tl_wishes_28', pack: 'wishes', text: 'Mong mọi thử thách rồi sẽ hóa thành quả ngọt', emoji: '🍓' },
  { id: 'tl_wishes_29', pack: 'wishes', text: 'Chúc bữa tối nay thật ngon miệng và ấm cúng', emoji: '🍲' },
  { id: 'tl_wishes_30', pack: 'wishes', text: 'Mong trăm mùa lễ hội vẫn nắm tay nhau nhé', emoji: '🎆' },
  { id: 'tl_wishes_31', pack: 'wishes', text: 'Chúc hai đứa năm nay du lịch thật nhiều', emoji: '✈️' },
  { id: 'tl_wishes_32', pack: 'wishes', text: 'Mong mỗi buổi sáng đều tràn đầy năng lượng', emoji: '☀️' },
  { id: 'tl_wishes_33', pack: 'wishes', text: 'Chúc người thương công việc thuận lợi suôn sẻ', emoji: '🌟' },
  { id: 'tl_wishes_34', pack: 'wishes', text: 'Mong tình mình luôn ngọt ngào như thuở đầu', emoji: '💖' },
  { id: 'tl_wishes_35', pack: 'wishes', text: 'Chúc cuối tuần của đôi mình thật bình yên', emoji: '🍀' },
];

export const TYPING_LOVE_QUOTES: readonly TypingLoveQuoteEntry[] = RAW_QUOTE_SEEDS.map((seed) => ({
  id: seed.id,
  pack: seed.pack,
  text: seed.text,
  words: seed.text.trim().split(/\s+/).filter(Boolean),
  emoji: seed.emoji,
}));

export function isValidTypingLovePack(pack: unknown): pack is TypingLovePack {
  return (
    pack === 'mix' ||
    pack === 'sweet' ||
    pack === 'funny' ||
    pack === 'poem' ||
    pack === 'wishes'
  );
}
