import type { LoveMatchPack, LoveMatchPrompt, LoveMatchPromptPack } from './types.js';

export const LOVE_MATCH_PACK_META: Record<
  LoveMatchPack,
  { label: string; emoji: string; description: string }
> = {
  mix: {
    label: 'Trộn Ngẫu Nhiên',
    emoji: '✨',
    description: 'Đủ mọi sắc thái lãng mạn, hài hước và sâu sắc',
  },
  romantic: {
    label: 'Ngọt Ngào Lãng Mạn',
    emoji: '💕',
    description: 'Những câu hỏi tan chảy trái tim của hai đứa',
  },
  funny: {
    label: 'Tấu Hài Cực Mạnh',
    emoji: '😂',
    description: 'Bóc phốt thói quen dễ thương khiến cả hai cười xỉu',
  },
  deep: {
    label: 'Thấu Hiểu Sâu Sắc',
    emoji: '🌙',
    description: 'Chạm tới suy nghĩ, ước mơ và tương lai chung',
  },
};

export const LOVE_MATCH_PROMPT_PACKS: readonly LoveMatchPromptPack[] = [
  'romantic',
  'funny',
  'deep',
] as const;

const WHO_MORE_BASE_OPTIONS: readonly string[] = [
  'Người 1',
  'Người 2',
  'Cả hai giống nhau! 💕',
];

const RAW_PROMPTS: ReadonlyArray<Omit<LoveMatchPrompt, 'id'>> = [
  // ======================== 1. ROMANTIC 💕 (28 prompts: 14 who_more + 14 guess_partner) ========================
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay nhắn tin chúc ngủ ngon trước mỗi tối hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay chủ động nắm tay khi đi dạo ngoài phố hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay nhớ rõ từng ngày kỷ niệm nhỏ xíu của hai đứa hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay làm nũng và đòi ôm nhiều hơn khi mệt mỏi?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay chụp lén những khoảnh khắc dễ thương của nửa kia hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người dễ bị đỏ mặt hơn khi nghe lời khen ngọt ngào?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay chuẩn bị những món quà bất ngờ nho nhỏ hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay ghen tuông dễ thương hơn khi thấy nửa kia được khen?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay gọi điện chỉ để nghe giọng nhau một chút rồi mới yên tâm?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay nhường miếng ngon cuối cùng trên đĩa cho đối phương hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay nói câu "Thương quá đi" nhiều lần trong ngày hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người hay lưu lại tin nhắn dễ thương của nhau để thỉnh thoảng đọc lại?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người rung động trước ngay từ lần đầu gặp gỡ?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'romantic',
    question: 'Ai là người giỏi dỗ dành khiến đối phương hết giận chỉ trong 3 phút?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Buổi hẹn hò tối thứ Bảy hoàn hảo nhất trong lòng hai đứa là gì?',
    options: [
      'Đi ăn lẩu/nướng rồi dạo phố đêm 🍲',
      'Xem phim rạp ôm bắp rang bơ 🍿',
      'Nấu cơm ở nhà rồi chơi game cùng nhau 🎮',
      'Ngồi quán cà phê yên tĩnh ngắm thành phố ☕',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Chuyến du lịch lãng mạn tiếp theo hai đứa muốn xách vali đi ngay là đâu?',
    options: [
      'Đà Lạt săn mây se lạnh 🌸',
      'Phú Quốc ngắm hoàng hôn biển 🌅',
      'Phố cổ Hội An thả đèn hoa đăng 🏮',
      'Sa Pa chạm mây núi Tây Bắc 🏔️',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Cử chỉ yêu thương nhỏ nào khiến tim cả hai tan chảy ngay lập tức?',
    options: [
      'Một cái ôm thật chặt từ phía sau 🤗',
      'Nắm tay đan ngón khi qua đường 💕',
      'Xoa đầu dịu dàng kèm nụ cười ✨',
      'Mua sẵn đồ ăn uống đúng gu không cần nhắc 🍰',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Nếu tặng nhau món quà kỷ niệm, kiểu quà nào chạm tim nhất?',
    options: [
      'Thư viết tay kèm ảnh kỷ niệm 💌',
      'Đồ đôi nhỏ xinh (nhẫn/vòng/áo) 💍',
      'Một chuyến đi chơi ngắn ngày cuối tuần ✈️',
      'Món đồ thiết thực nửa kia đang thầm thích 🎁',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Khi trời bất chợt đổ cơn mưa rào, hai đứa thích làm gì nhất?',
    options: [
      'Trùm chăn xem một bộ phim ấm áp 🎬',
      'Đi ăn ngay một nồi lẩu nóng hổi 🍲',
      'Pha trà nóng ngồi nghe tiếng mưa rơi 🍵',
      'Chơi liền mấy ván game đua điểm 🔥',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Thời điểm nào trong ngày hai đứa cảm thấy gần gũi và vui nhất?',
    options: [
      'Sáng cuối tuần lười biếng uống cà phê ☀️',
      'Chiều hoàng hôn lượn phố ăn vặt 🌇',
      'Buổi tối ăn xong tâm sự đủ chuyện 🌙',
      'Đêm muộn nhắn tin trước khi ngủ ✨',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Bản nhạc nền hợp nhất cho câu chuyện tình yêu của hai đứa thuộc thể loại nào?',
    options: [
      'Ballad ngọt ngào sâu lắng 🎹',
      'Acoustic guitar dịu êm chill chill 🎸',
      'Pop sôi động tươi sáng vui vẻ 🎵',
      'Lo-Fi nhẹ nhàng ấm áp như quán quen 🌸',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Nếu hai đứa cùng nuôi một thú cưng chung, em bé nào sẽ được chọn đầu tiên?',
    options: [
      'Mèo mướp béo tròn hay ngủ nướng 🐱',
      'Cún con trung thành vẫy đuôi suốt ngày 🐶',
      'Thỏ trắng tai dài mềm như mây 🐰',
      'Một bể cá cảnh mini đầy sắc màu 🐟',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Món tráng miệng ngọt ngào hai đứa thích chia nhau ăn chung nhất?',
    options: [
      'Kem tươi mát lạnh đủ vị 🍦',
      'Trà sữa hoặc trà trái cây full topping 🍹',
      'Bánh ngọt tiramisu / bánh kem mềm 🍰',
      'Chè Việt Nam mát rượi ngày nắng 🍧',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Kiểu chụp ảnh đôi nào khiến hai đứa thích ngắm lại nhất?',
    options: [
      'Photobooth làm mặt dễ thương 4 ô 📸',
      'Ảnh chụp tự nhiên lúc đang cười thả ga 😄',
      'Ảnh ngược nắng hoàng hôn siêu thơ 🌅',
      'Selfie nhí nhố mỗi lần đi ăn ngon 🍜',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Nếu có một ngày nghỉ bất ngờ giữa tuần, hai đứa chọn lịch trình nào?',
    options: [
      'Ngủ nướng tới trưa rồi đi ăn món ngon 😴',
      'Chạy xe đi ngoại ô đổi gió cả ngày 🛵',
      'Đi workshop làm gốm / vẽ tranh cùng nhau 🎨',
      'Ở nhà nấu nướng, xem phim và chơi game 🏠',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Điều gì khiến cả hai thấy tự hào nhất khi kể về nửa kia?',
    options: [
      'Luôn ấm áp, kiên nhẫn và biết lắng nghe 💗',
      'Hài hước làm mình cười mỗi ngày 😂',
      'Chăm chỉ, có trách nhiệm và đáng tin cậy ⭐',
      'Cực kỳ chiều chuộng và tinh tế từng chút ✨',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Mùa nào trong năm mang lại cảm giác hẹn hò lãng mạn nhất?',
    options: [
      'Mùa xuân ngập tràn sắc hoa tươi 🌸',
      'Mùa hè rực nắng đi biển xanh 🌊',
      'Mùa thu gió mát hương hoa dịu nhẹ 🍂',
      'Mùa đông se lạnh nắm tay sưởi ấm ❄️',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'romantic',
    question: 'Nếu viết một dòng khắc lên đồ đôi, hai đứa thích thông điệp nào nhất?',
    options: [
      'Ngày kỷ niệm bắt đầu bên nhau 📅',
      'Tên viết tắt của hai đứa + trái tim 💕',
      'Câu "Bình yên là có nhau" ✨',
      'Ký hiệu bí mật chỉ hai đứa mới hiểu 🔒',
    ],
  },

  // ======================== 2. FUNNY 😂 (28 prompts: 14 who_more + 14 guess_partner) ========================
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người trả lời "Ăn gì cũng được" nhưng gợi ý 5 quán vẫn lắc đầu?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người hay bấm báo thức "ngủ thêm 5 phút" rồi ngủ luôn 1 tiếng?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người dễ lạc đường hơn ngay cả khi đang mở Google Maps?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người hay kêu "đang giảm cân" nhưng 10 giờ tối lại rủ ăn khuya?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người cay cú nhất mỗi khi thua một ván game sát nút?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người chuẩn bị lâu hơn trước khi bước chân ra khỏi nhà?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người dễ bị dụ chốt đơn săn sale lúc nửa đêm hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người hay kể chuyện cười rồi tự cười trước khi kể hết câu?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người hay quên đồ lặt vặt như chìa khóa, kính hay sạc điện thoại hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người ngủ gật đầu tiên mỗi khi hai đứa mở phim xem buổi tối?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người chụp 50 tấm ảnh cho nửa kia mới chọn được 1 tấm ưng ý?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người hay "ăn vụng" đồ ăn của đối phương với câu "cho thử 1 miếng thôi"?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người hay nói câu "làm thêm 1 ván cuối rồi đi ngủ" nhưng chơi thêm 5 ván?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'funny',
    question: 'Ai là người có biểu cảm hài hước nhất lúc đang tập trung cao độ?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: '11 giờ đêm bụng đói cồn cào, món cứu đói chân ái sẽ là gì?',
    options: [
      'Mì tôm trứng xúc xích huyền thoại 🍜',
      'Bánh mì thịt giòn rụm đầy pate 🥖',
      'Đặt ngay xiên bẩn / gà rán nóng hổi 🍗',
      'Nhịn anh dũng rồi uống ly nước đi ngủ 💧',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Nếu bất ngờ trúng số 10 tỷ sáng mai, việc đầu tiên hai đứa làm là gì?',
    options: [
      'Đi ăn một bữa hải sản buffet ngập tràn 🦀',
      'Đặt vé bay đi du lịch sang chảnh ngay ✈️',
      'Mua nhà/gửi tiết kiệm cho tương lai 🏠',
      'Cười ngất 10 phút xem có phải đang mơ không 😂',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Nếu hai đứa cùng lạc lên hoang đảo, vai trò chia nhau hợp lý nhất là gì?',
    options: [
      'Một người dựng lều, một người đi hái dừa 🏝️',
      'Cả hai ngồi bàn xem tối nay ăn gì trước 🤔',
      'Thử bắt cá nhưng cuối cùng ăn trái cây 🍌',
      'Kêu cứu thật to rồi nằm ngắm sao trời ⭐',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Siêu năng lực hài hước nào hai đứa muốn sở hữu ngay lập tức?',
    options: [
      'Ăn bao nhiêu cũng không bao giờ béo 🍰',
      'Dịch chuyển tức thời khỏi cảnh kẹt xe ⚡',
      'Đọc suy nghĩ lúc nửa kia bảo "không có gì" 🔮',
      'Ngủ 5 phút tỉnh táo như ngủ 8 tiếng 😴',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Nếu được chọn một hình phạt siêu dễ thương cho người thua game hôm nay?',
    options: [
      'Khao một ly đồ uống yêu thích 🍹',
      'Massage vai 10 phút không được kêu mỏi 💆',
      'Nói 5 lời khen sến rện không được cười 💖',
      'Hát 1 đoạn nhạc chế tặng người thắng 🎤',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Trong quán ăn, món Việt Nam nào hai đứa gọi 10 lần hết 9 lần đồng ý ngay?',
    options: [
      'Phở bò hoặc Bún bò Huế nóng hổi 🍜',
      'Bún đậu mắm tôm full topping 🥢',
      'Cơm tấm sườn bì chả thơm phức 🍛',
      'Lẩu Thái chua cay xì xụp 🍲',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Thói quen siêu đặc trưng lúc đi siêu thị của hai đứa là gì?',
    options: [
      'Định mua 2 món nhưng đẩy nguyên xe đầy 🛒',
      'Đứng rất lâu trước quầy snack và bánh kẹo 🍪',
      'Tính tiền xong mới nhớ quên món cần mua nhất 😅',
      'Lập danh sách rõ ràng rồi... mua thêm đồ ngoài list 📝',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Nếu điện thoại hết sạch pin trong 3 tiếng đi chơi, phản ứng sẽ là gì?',
    options: [
      'Tuyệt vời! Nói chuyện thả ga không bị làm phiền 💬',
      'Hơi bồn chồn vì không chụp được ảnh sống ảo 📸',
      'Lo tìm ngay quán cà phê có ổ cắm cứu nguy 🔌',
      'Nhớ ra 100 thứ cần tra Google đúng lúc mất mạng 😂',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Nếu hai đứa đổi cơ thể cho nhau đúng 24 giờ, việc đầu tiên là gì?',
    options: [
      'Soi gương tạo 100 kiểu biểu cảm lầy lội 😜',
      'Mặc thử ngay tủ đồ của đối phương 👕',
      'Ăn thử món mình thích bằng vị giác của người kia 🍜',
      'Trải nghiệm một ngày làm việc/học tập của nhau 💼',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Phong cách chơi game của hai đứa khi đấu với nhau là kiểu nào?',
    options: [
      'Tấu hài là chính, thắng thua tính sau 😂',
      'Hứa chơi vui nhưng vào ván nghiêm túc 200% 🔥',
      'Thả tim động viên liên tục dù đang bị dẫn điểm 💕',
      'Thua là lập tức đòi "tái đấu gỡ gạc ngay!" 🔄',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Lúc chọn phim để xem chung, hai đứa thường mất bao lâu?',
    options: [
      'Chọn cái rụp trong 2 phút 🎬',
      'Lướt trailer 30 phút rồi xem lại phim cũ 😂',
      'Mỗi người 1 gu nên oẳn tù tì quyết định ✊',
      'Chốt xong phim thì đồ ăn đã ăn hết nửa hộp 🍿',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Phản ứng quen thuộc khi bất ngờ gặp lại người yêu sau ngày dài bận rộn?',
    options: [
      'Kể liên thanh đủ chuyện trên trời dưới biển 🗣️',
      'Ôm ngay một cái sạc pin không cần nói gì 🤗',
      'Hỏi câu kinh điển: "Hôm nay ăn gì ngon?" 🍜',
      'Trêu chọc nhau vài câu rồi cười khanh khách 😄',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Trong các trò chơi ở Góc Game Hai Đứa, thể loại nào làm hai đứa hét nhiều nhất?',
    options: [
      'Game Bài (Tiến Lên, UNO, Phỏm...) 🎴',
      'Cờ & Chiến Thuật (Caro, Cờ Vua, Ô Ăn Quan...) ♟️',
      'Arcade 60fps (Bóng Đá Mini, Khúc Côn Cầu, Bóng Bàn...) ⚽',
      'Trò Cặp Đôi & Từ Vựng (Vẽ Đoán, Nối Từ, Thật Thách...) 💌',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'funny',
    question: 'Nếu tự đặt tên cho đội hai đứa khi đi thi gameshow, tên nào chất nhất?',
    options: [
      'Song Kiếm Hợp Bích ⚔️',
      'Cặp Đôi Bất Bại 🏆',
      'Hội Ăn Ngon Ngủ Kỹ 🍜',
      'Team Mãi Keo Không Rời 💕',
    ],
  },

  // ======================== 3. DEEP 🌙 (28 prompts: 14 who_more + 14 guess_partner) ========================
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người giữ bình tĩnh tốt hơn khi cả hai gặp chuyện khó khăn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người giỏi lắng nghe những tâm sự thầm kín của đối phương hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người hay suy nghĩ kỹ và lo xa cho tương lai của hai đứa hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người hay chủ động nói lời xin lỗi trước sau khi bất đồng quan điểm?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người giàu cảm xúc và dễ xúc động trước phim hay chuyện đời hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người truyền năng lượng tích cực giỏi hơn mỗi khi nửa kia áp lực?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người thiên về lý trí khi đưa ra các quyết định quan trọng?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người giỏi đọc vị tâm trạng đối phương chỉ qua ánh mắt hay giọng nói?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người hay mơ mộng về ngôi nhà nhỏ ấm cúng trong tương lai hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người có nhiều kỷ luật và kiên trì theo đuổi mục tiêu dài hạn hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người hay giấu mệt mỏi trong lòng để không làm đối phương lo lắng?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người dễ thích nghi nhanh nhất khi thay đổi môi trường mới?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người trân trọng những buổi trò chuyện sâu sắc lúc đêm muộn hơn?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'who_more',
    pack: 'deep',
    question: 'Ai là người đã giúp đối phương trưởng thành và vui vẻ hơn rất nhiều?',
    options: [...WHO_MORE_BASE_OPTIONS],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Ngôn ngữ tình yêu nào quan trọng nhất giúp tình cảm luôn bền chặt?',
    options: [
      'Dành thời gian chất lượng bên nhau ⏳',
      'Lời nói khẳng định, động viên chân thành 💬',
      'Hành động quan tâm, chăm sóc mỗi ngày 🍲',
      'Sự gần gũi ấm áp qua cái ôm, nắm tay 🤗',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Khi xảy ra bất đồng nhỏ, cách giải quyết nào tốt nhất cho hai đứa?',
    options: [
      'Ngồi xuống nói thẳng nhẹ nhàng ngay lúc đó 💬',
      'Cho nhau 15 phút hạ hỏa rồi ôm làm hòa 🤗',
      'Viết tin nhắn bày tỏ thật lòng nếu ngại nói 💌',
      'Đi ăn một bữa ngon rồi từ từ gỡ rối 🍜',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Điều gì khiến hai đứa cảm thấy "bình yên" nhất khi ở cạnh nhau?',
    options: [
      'Được là chính mình không cần giả vờ ✨',
      'Im lặng ngồi cạnh nhau vẫn thấy thoải mái 🌙',
      'Luôn có người đứng về phía mình và lắng nghe 🛡️',
      'Cười vô tư mọi chuyện nhỏ nhặt mỗi ngày 😄',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Trong 5 năm tới, cột mốc đẹp nhất hai đứa muốn cùng nhau chinh phục là gì?',
    options: [
      'Cùng đi du lịch qua ít nhất 5 vùng đất mới 🌍',
      'Xây dựng tổ ấm nhỏ ấm cúng của riêng mình 🏠',
      'Cả hai cùng vững vàng sự nghiệp và tài chính 🌟',
      'Luôn khỏe mạnh, bình an và giữ nguyên sự ngọt ngào 💕',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Góc yêu thích nhất trong ngôi nhà mơ ước tương lai của hai đứa sẽ là gì?',
    options: [
      'Ban công nhiều cây xanh uống trà ngắm nắng 🌿',
      'Gian bếp ấm cúng cùng nhau nấu bữa tối 🍳',
      'Phòng khách sofa êm để xem phim & chơi game 🎮',
      'Góc đọc sách và trưng bày ảnh kỷ niệm 📚',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Một thói quen nhỏ hai đứa muốn giữ mãi kể cả 10 năm sau là gì?',
    options: [
      'Vẫn nắm tay nhau mỗi lần ra đường 💕',
      'Mỗi tuần dành 1 buổi hẹn hò riêng không công việc 📅',
      'Luôn chúc nhau ngủ ngon dù bận tới đâu 🌙',
      'Cùng chơi game và cười đùa như hồi mới quen 🎮',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Khi nửa kia đang gặp một ngày cực kỳ áp lực, điều họ cần nhất là gì?',
    options: [
      'Chỉ cần lắng nghe và ôm chặt, chưa cần khuyên vội 🤗',
      'Cùng phân tích tìm hướng giải quyết nhẹ nhàng 💡',
      'Đưa đi ăn món ngon hoặc giải trí quên sầu 🍰',
      'Một lời nhắn khẳng định "Có mình ở đây rồi" 💌',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Giá trị cốt lõi nào tạo nên một cặp đôi hạnh phúc lâu dài?',
    options: [
      'Sự tin tưởng và chân thành tuyệt đối 💎',
      'Tôn trọng không gian và ước mơ của nhau 🌱',
      'Biết nhường nhịn và chia sẻ mọi niềm vui nỗi buồn 🤝',
      'Không ngừng làm mới cảm xúc bằng những điều nhỏ bé ✨',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Nếu gửi một lời nhắn cho hai đứa của 1 năm sau, câu nào ý nghĩa nhất?',
    options: [
      '"Cảm ơn vì vẫn chọn nắm tay nhau mỗi ngày!" 💕',
      '"Hy vọng hai đứa đã đi thêm thật nhiều chuyến đi đẹp!" ✈️',
      '"Nhớ giữ sức khỏe và đừng quên cười thật nhiều nha!" ☀️',
      '"Dù bận rộn thế nào, tối cuối tuần vẫn phải chơi game cùng nhau!" 🎮',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Điều đáng quý nhất mà tình yêu này đã dạy cho hai đứa là gì?',
    options: [
      'Biết kiên nhẫn và bao dung hơn mỗi ngày 🌸',
      'Biết trân trọng những khoảnh khắc bình dị nhất ✨',
      'Mạnh dạn mở lòng chia sẻ cảm xúc thật 💗',
      'Sống tích cực và cố gắng trở thành phiên bản tốt hơn 🌟',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Nếu được sống lại trọn vẹn một khoảnh khắc đẹp của hai đứa, bạn chọn lúc nào?',
    options: [
      'Buổi hẹn hò đầu tiên đầy ngại ngùng 💕',
      'Khoảnh khắc chính thức nhận lời yêu nhau 💘',
      'Chuyến đi chơi xa đáng nhớ nhất cùng nhau 🏖️',
      'Chính khoảnh khắc hiện tại ấm áp ngay bây giờ ✨',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Phong cách sống lý tưởng mà hai đứa đều hướng tới là gì?',
    options: [
      'Bình yên, chậm rãi, tận hưởng từng bữa cơm nhà 🍲',
      'Năng động, thích khám phá những vùng đất mới 🗺️',
      'Cân bằng giữa sự nghiệp bứt phá và thời gian bên nhau ⚖️',
      'Sáng tạo, ấm áp và đầy ắp tiếng cười mỗi ngày 🌈',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Khi nghĩ về từ "Gia đình nhỏ", cảm xúc đầu tiên hiện lên là gì?',
    options: [
      'Ánh đèn vàng ấm áp và mùi cơm ngon mỗi tối 🏠',
      'Tiếng cười rộn rã và những ngày cuối tuần bên nhau 😄',
      'Chỗ dựa bình yên nhất sau mọi giông bão ngoài kia 🛡️',
      'Hành trình đồng hành cùng nhau đến tận lúc già đi 💕',
    ],
  },
  {
    mode: 'guess_partner',
    pack: 'deep',
    question: 'Một điều ước giản dị nhất cho hai đứa trong năm nay là gì?',
    options: [
      'Luôn khỏe mạnh, bình an và công việc hanh thông 🍀',
      'Ít giận dỗi, nhiều tiếng cười và thêm nhiều kỷ niệm 💕',
      'Cùng nhau thực hiện được chuyến du lịch mơ ước ✈️',
      'Mỗi ngày trôi qua đều yêu thương nhau hơn hôm qua 💖',
    ],
  },
];

export const LOVE_MATCH_PROMPTS: readonly LoveMatchPrompt[] = RAW_PROMPTS.map((item, idx) => ({
  id: `lm_${idx + 1}`,
  ...item,
}));
