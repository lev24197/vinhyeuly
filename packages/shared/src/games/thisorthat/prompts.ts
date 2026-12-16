import type {
  ThisOrThatPack,
  ThisOrThatPrompt,
  ThisOrThatPromptPack,
  ThisOrThatRankInfo,
} from './types.js';

export interface ThisOrThatPackMeta {
  id: ThisOrThatPack;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
}

export const THIS_OR_THAT_PACK_META: Record<ThisOrThatPack, ThisOrThatPackMeta> = {
  mix: {
    id: 'mix',
    label: 'Trộn Đủ Gu',
    shortLabel: 'Tất Cả',
    emoji: '✨',
    description: 'Trộn ngẫu nhiên 104 kèo tình yêu, ẩm thực, du lịch và siêu hài!',
  },
  love: {
    id: 'love',
    label: 'Tình Yêu',
    shortLabel: 'Tình Yêu',
    emoji: '💕',
    description: '26 kèo hẹn hò ngọt ngào, thói quen yêu thương & tâm lý cặp đôi.',
  },
  food: {
    id: 'food',
    label: 'Ăn Uống',
    shortLabel: 'Ăn Uống',
    emoji: '🍜',
    description: '26 kèo ẩm thực Việt Nam & đồ uống kinh điển gây tranh cãi nhất.',
  },
  travel: {
    id: 'travel',
    label: 'Du Lịch',
    shortLabel: 'Du Lịch',
    emoji: '✈️',
    description: '26 kèo vi vu biển núi, phong cách xê dịch và điểm đến trong mơ.',
  },
  funny: {
    id: 'funny',
    label: 'Siêu Hài',
    shortLabel: 'Siêu Hài',
    emoji: '😂',
    description: '26 kèo xoắn não cười bể bụng để thử xem hai đứa có cùng tần số.',
  },
};

export const THIS_OR_THAT_PROMPT_PACKS: readonly ThisOrThatPromptPack[] = [
  'love',
  'food',
  'travel',
  'funny',
];

export const THIS_OR_THAT_PACK_ORDER: readonly ThisOrThatPack[] = [
  'mix',
  'love',
  'food',
  'travel',
  'funny',
];

export const THIS_OR_THAT_PROMPTS: readonly ThisOrThatPrompt[] = [
  // ======================== LOVE (26) ========================
  {
    id: 'tot_love_01',
    pack: 'love',
    title: 'Buổi hẹn tối thứ Sáu lý tưởng?',
    optionA: { label: 'Nấu ăn ở nhà & xem phim', emoji: '🎬' },
    optionB: { label: 'Lên đồ đi ăn nhà hàng lung linh', emoji: '🥂' },
  },
  {
    id: 'tot_love_02',
    pack: 'love',
    title: 'Nhận quà bất ngờ dịp kỷ niệm?',
    optionA: { label: 'Quà tự tay làm & thư viết tay', emoji: '💌' },
    optionB: { label: 'Món đồ đúng wishlist bấy lâu', emoji: '🎁' },
  },
  {
    id: 'tot_love_03',
    pack: 'love',
    title: 'Ngôn ngữ yêu thương làm bạn tan chảy?',
    optionA: { label: 'Ôm ấp nắm tay mọi lúc mọi nơi', emoji: '💕' },
    optionB: { label: 'Lời khen ngọt ngào & câu chúc mỗi ngày', emoji: '💬' },
  },
  {
    id: 'tot_love_04',
    pack: 'love',
    title: 'Khi đang giận dỗi nhau, bạn chọn?',
    optionA: { label: 'Nói thẳng ngay lập tức cho nhẹ lòng', emoji: '⚡' },
    optionB: { label: 'Im lặng 15 phút hạ hỏa rồi mới tâm sự', emoji: '🌙' },
  },
  {
    id: 'tot_love_05',
    pack: 'love',
    title: 'Đi dạo buổi tối lãng mạn hơn ở đâu?',
    optionA: { label: 'Dạo bộ ven hồ mát rượi dưới đèn vàng', emoji: '🌃' },
    optionB: { label: 'Chở nhau lượn xe máy hóng gió phố đêm', emoji: '🛵' },
  },
  {
    id: 'tot_love_06',
    pack: 'love',
    title: 'Chụp ảnh đôi kiểu nào khiến bạn mê?',
    optionA: { label: 'Chụp trộm tự nhiên, cười tít mắt', emoji: '📸' },
    optionB: { label: 'Tạo dáng ngầu lòi như chụp tạp chí', emoji: '😎' },
  },
  {
    id: 'tot_love_07',
    pack: 'love',
    title: 'Ngày mưa rả rích cuối tuần cùng nhau?',
    optionA: { label: 'Trùm chăn ngủ nướng nghe tiếng mưa', emoji: '🌧️' },
    optionB: { label: 'Ra quán cà phê nhạc acoustic ngắm phố', emoji: '☕' },
  },
  {
    id: 'tot_love_08',
    pack: 'love',
    title: 'Món quà hoa kiểu nào ghi điểm hơn?',
    optionA: { label: 'Một bó hoa tươi rực rỡ thật to', emoji: '💐' },
    optionB: { label: 'Một bó hoa đồ ăn vặt ăn được luôn', emoji: '🍫' },
  },
  {
    id: 'tot_love_09',
    pack: 'love',
    title: 'Tối trước khi ngủ hai đứa thích làm gì?',
    optionA: { label: 'Gọi video tâm sự đủ chuyện trên đời', emoji: '📱' },
    optionB: { label: 'Nhắn tin chúc ngủ ngon dài thật dài', emoji: '✨' },
  },
  {
    id: 'tot_love_10',
    pack: 'love',
    title: 'Phong cách đồ đôi bạn ưng ý hơn?',
    optionA: { label: 'Áo đôi giống hệt nhau nhìn phát biết ngay', emoji: '💑' },
    optionB: { label: 'Phối cùng tông màu tinh tế nhẹ nhàng', emoji: '🎨' },
  },
  {
    id: 'tot_love_11',
    pack: 'love',
    title: 'Buổi sáng thức dậy cạnh người thương?',
    optionA: { label: 'Được hôn trán đánh thức siêu dịu dàng', emoji: '😘' },
    optionB: { label: 'Mùi bữa sáng thơm phức chờ sẵn trên bàn', emoji: '🍳' },
  },
  {
    id: 'tot_love_12',
    pack: 'love',
    title: 'Nếu cùng nuôi thú cưng chung nhà?',
    optionA: { label: 'Một bé cún quấn chủ mừng rơn mỗi ngày', emoji: '🐶' },
    optionB: { label: 'Một bé mèo chảnh dễ thương ngủ trọn ngày', emoji: '🐱' },
  },
  {
    id: 'tot_love_13',
    pack: 'love',
    title: 'Hẹn hò ở rạp chiếu phim chọn thể loại nào?',
    optionA: { label: 'Phim tình cảm hài cười rung cả rạp', emoji: '😄' },
    optionB: { label: 'Phim kinh dị để có cớ nắm chặt tay nhau', emoji: '👻' },
  },
  {
    id: 'tot_love_14',
    pack: 'love',
    title: 'Kỷ niệm 1 năm yêu nhau bạn thích kiểu nào?',
    optionA: { label: 'Bữa tối riêng tư nến hoa ấm cúng', emoji: '🌹' },
    optionB: { label: 'Chuyến đi chơi 2 ngày 1 đêm đổi gió', emoji: '🚗' },
  },
  {
    id: 'tot_love_15',
    pack: 'love',
    title: 'Khi đối phương mệt mỏi vì công việc?',
    optionA: { label: 'Lắng nghe im lặng và ôm thật lâu', emoji: '💖' },
    optionB: { label: 'Đặt ngay món ngon & rủ đi giải stress', emoji: '🎉' },
  },
  {
    id: 'tot_love_16',
    pack: 'love',
    title: 'Đặt biệt danh cho nhau kiểu gì dễ thương hơn?',
    optionA: { label: 'Tên động vật siêu cưng (Gấu, Thỏ, Mèo)', emoji: '🐻' },
    optionB: { label: 'Gọi kiểu ngọt lịm (Bé yêu, Cục cưng)', emoji: '💘' },
  },
  {
    id: 'tot_love_17',
    pack: 'love',
    title: 'Cùng đi chơi công viên giải trí cuối tuần?',
    optionA: { label: 'Chơi tàu lượn siêu tốc hét khản cổ', emoji: '🎢' },
    optionB: { label: 'Ngồi vòng đu quay ngắm hoàng hôn chill', emoji: '🎡' },
  },
  {
    id: 'tot_love_18',
    pack: 'love',
    title: 'Khoảnh khắc lãng mạn trong mơ của bạn?',
    optionA: { label: 'Ngắm sao băng trên đồi vắng giữa đêm', emoji: '🌟' },
    optionB: { label: 'Ngồi bãi biển nghe sóng vỗ lúc bình minh', emoji: '🌅' },
  },
  {
    id: 'tot_love_19',
    pack: 'love',
    title: 'Khi cùng nghe nhạc lúc đi xe đường dài?',
    optionA: { label: 'Nhạc ballad nhẹ nhàng tình cảm', emoji: '🎧' },
    optionB: { label: 'Nhạc sôi động hát karaoke ầm ĩ trên xe', emoji: '🎤' },
  },
  {
    id: 'tot_love_20',
    pack: 'love',
    title: 'Công khai chuyện tình yêu trên mạng xã hội?',
    optionA: { label: 'Khoe ảnh ngọt ngào cho cả thế giới biết', emoji: '❤️' },
    optionB: { label: 'Yêu kín đáo bình yên, lâu lâu mới thả nhẹ', emoji: '🌸' },
  },
  {
    id: 'tot_love_21',
    pack: 'love',
    title: 'Ngôi nhà mơ ước tương lai của hai đứa?',
    optionA: { label: 'Căn hộ chung cư cao tầng view thành phố', emoji: '🏙️' },
    optionB: { label: 'Ngôi nhà nhỏ có sân vườn trồng đầy hoa', emoji: '🏡' },
  },
  {
    id: 'tot_love_22',
    pack: 'love',
    title: 'Cùng nhau học một hoạt động mới dịp cuối tuần?',
    optionA: { label: 'Workshop làm gốm hoặc vẽ tranh cặp đôi', emoji: '🎨' },
    optionB: { label: 'Lớp học làm bánh ngọt thơm lừng', emoji: '🍰' },
  },
  {
    id: 'tot_love_23',
    pack: 'love',
    title: 'Cách làm hòa sau trận giận dỗi hiệu quả nhất?',
    optionA: { label: 'Mua đúng món người kia thèm mang tận nơi', emoji: '🍓' },
    optionB: { label: 'Làm mặt dễ thương ôm cái là tan chảy', emoji: '😊' },
  },
  {
    id: 'tot_love_24',
    pack: 'love',
    title: 'Bất ngờ buổi hẹn hò không báo trước?',
    optionA: { label: 'Thích cực! Càng bí mật càng hồi hộp', emoji: '🎈' },
    optionB: { label: 'Nói trước địa điểm để còn chọn đồ đẹp', emoji: '👗' },
  },
  {
    id: 'tot_love_25',
    pack: 'love',
    title: 'Chơi game cùng người yêu kiểu nào vui hơn?',
    optionA: { label: 'Chung đội phối hợp ăn ý cùng thắng', emoji: '🤝' },
    optionB: { label: 'Solo đối đầu ai thua phải khao trà sữa', emoji: '🎮' },
  },
  {
    id: 'tot_love_26',
    pack: 'love',
    title: 'Giữ kỷ niệm yêu nhau bằng cách nào?',
    optionA: { label: 'In album ảnh giấy lật xem từng trang', emoji: '📖' },
    optionB: { label: 'Dựng clip ngắn vlog lưu giữ từng chuyến đi', emoji: '🎥' },
  },

  // ======================== FOOD (26) ========================
  {
    id: 'tot_food_01',
    pack: 'food',
    title: 'Đỉnh cao bữa sáng quốc dân Việt Nam?',
    optionA: { label: 'Phở bò tái nạm nước dùng ngọt thanh', emoji: '🍜' },
    optionB: { label: 'Bún bò Huế đậm đà thơm mùi sả ớt', emoji: '🍲' },
  },
  {
    id: 'tot_food_02',
    pack: 'food',
    title: 'Chiều buồn miệng gọi ngay món uống nào?',
    optionA: { label: 'Trà sữa full topping trân châu đường đen', emoji: '🥤' },
    optionB: { label: 'Cà phê sữa đá đậm vị tỉnh táo tức thì', emoji: '☕' },
  },
  {
    id: 'tot_food_03',
    pack: 'food',
    title: 'Tối cuối tuần tụ tập ăn gì cho đã?',
    optionA: { label: 'Nướng BBQ xèo xèo thơm nức mũi', emoji: '🍖' },
    optionB: { label: 'Lẩu Thái chua cay nhúng thả ga', emoji: '🔥' },
  },
  {
    id: 'tot_food_04',
    pack: 'food',
    title: 'Bữa sáng nhanh gọn mang đi làm?',
    optionA: { label: 'Bánh mì pate thịt nướng giòn rụm', emoji: '🥖' },
    optionB: { label: 'Xôi mặn chả lụa trứng cút no căng', emoji: '🍚' },
  },
  {
    id: 'tot_food_05',
    pack: 'food',
    title: 'Cơm trưa dân văn phòng chọn đĩa nào?',
    optionA: { label: 'Cơm tấm sườn bì chả mỡ hành', emoji: '🍗' },
    optionB: { label: 'Bún đậu mắm tôm chả cốm đậu mơ', emoji: '🍤' },
  },
  {
    id: 'tot_food_06',
    pack: 'food',
    title: 'Cuộc chiến ăn vặt vỉa hè bất phân thắng bại?',
    optionA: { label: 'Bánh tráng trộn bò khô xoài xanh', emoji: '🥗' },
    optionB: { label: 'Bánh tráng nướng giòn rụm trứng hành', emoji: '🍕' },
  },
  {
    id: 'tot_food_07',
    pack: 'food',
    title: 'Đêm khuya 11 giờ bụng réo inh ỏi?',
    optionA: { label: 'Úp ngay gói mì tôm hai trứng xúc xích', emoji: '🍳' },
    optionB: { label: 'Đặt ship gà rán giòn tan chấm tương ớt', emoji: '🍟' },
  },
  {
    id: 'tot_food_08',
    pack: 'food',
    title: 'Phe ăn cay bạn đứng về đội nào?',
    optionA: { label: 'Cay xé lưỡi mới thấy ngon đỉnh cao', emoji: '🌶️' },
    optionB: { label: 'Không cay hoặc chỉ phớt nhẹ cho thơm', emoji: '🥛' },
  },
  {
    id: 'tot_food_09',
    pack: 'food',
    title: 'Đồ tráng miệng ngọt ngào sau bữa tối?',
    optionA: { label: 'Kem mát lạnh đủ vị béo thơm', emoji: '🍦' },
    optionB: { label: 'Chè khúc bạch, chè thái nhiều thạch', emoji: '🍧' },
  },
  {
    id: 'tot_food_10',
    pack: 'food',
    title: 'Bữa ăn chuẩn gu ẩm thực Á Đông?',
    optionA: { label: 'Sushi & sashimi cá hồi tươi rói', emoji: '🍣' },
    optionB: { label: 'Dimsum & há cảo nóng hổi hấp xửng', emoji: '🥟' },
  },
  {
    id: 'tot_food_11',
    pack: 'food',
    title: 'Món Âu hẹn hò lãng mạn bạn chọn?',
    optionA: { label: 'Pizza nướng lò kéo sợi béo ngậy', emoji: '🍕' },
    optionB: { label: 'Mì Ý sốt kem nấm & bít tết mềm tan', emoji: '🥩' },
  },
  {
    id: 'tot_food_12',
    pack: 'food',
    title: 'Team hành ngò trong tô phở/bún?',
    optionA: { label: 'Nhiều hành nhiều rau thơm mới chuẩn vị', emoji: '🌿' },
    optionB: { label: 'Không hành không ngò, xin để riêng nhé!', emoji: '🙅' },
  },
  {
    id: 'tot_food_13',
    pack: 'food',
    title: 'Món nước giải khát ngày nắng nóng 38 độ?',
    optionA: { label: 'Trà đào cam sả mát lạnh thơm lừng', emoji: '🍑' },
    optionB: { label: 'Nước dừa tươi hoặc sinh tố trái cây', emoji: '🥥' },
  },
  {
    id: 'tot_food_14',
    pack: 'food',
    title: 'Đi ăn ốc đêm hai đứa khoái vị nào hơn?',
    optionA: { label: 'Ốc xào bơ tỏi chấm bánh mì béo thơm', emoji: '🍞' },
    optionB: { label: 'Ốc luộc sả ớt chấm mắm gừng đậm đà', emoji: '🍋' },
  },
  {
    id: 'tot_food_15',
    pack: 'food',
    title: 'Bánh ngọt cho buổi trà chiều sang chảnh?',
    optionA: { label: 'Tiramisu vị cacao mềm mịn tan miệng', emoji: '🍰' },
    optionB: { label: 'Croissant bơ giòn rụm mới ra lò', emoji: '🥐' },
  },
  {
    id: 'tot_food_16',
    pack: 'food',
    title: 'Ăn đồ ăn kèm xem phim rạp?',
    optionA: { label: 'Bắp rang bơ vị caramel ngọt lịm', emoji: '🍿' },
    optionB: { label: 'Khoai tây chiên & xúc xích nóng hổi', emoji: '🌭' },
  },
  {
    id: 'tot_food_17',
    pack: 'food',
    title: 'Cuộc chiến trái cây nhiệt đới cực gắt?',
    optionA: { label: 'Sầu riêng béo ngậy thơm nồng nàn', emoji: '👑' },
    optionB: { label: 'Xoài chua chấm muối tôm cay ngọt', emoji: '🍋' },
  },
  {
    id: 'tot_food_18',
    pack: 'food',
    title: 'Hải sản cuối tuần bạn mê món nào trước?',
    optionA: { label: 'Tôm hùm, cua ghẹ hấp chấm muối tiêu chanh', emoji: '🍤' },
    optionB: { label: 'Hàu nướng mỡ hành & mực nướng sa tế', emoji: '🐙' },
  },
  {
    id: 'tot_food_19',
    pack: 'food',
    title: 'Món đặc sản miền Trung làm bạn thèm?',
    optionA: { label: 'Mì Quảng tôm thịt bánh tráng mè giòn', emoji: '🍜' },
    optionB: { label: 'Bánh xèo giòn rụm cuốn rau sống mắm nêm', emoji: '🌮' },
  },
  {
    id: 'tot_food_20',
    pack: 'food',
    title: 'Vị kem yêu thích nhất mọi thời đại?',
    optionA: { label: 'Sô-cô-la đắng ngọt quyến rũ', emoji: '🍫' },
    optionB: { label: 'Matcha trà xanh hoặc dâu tây thanh mát', emoji: '🍓' },
  },
  {
    id: 'tot_food_21',
    pack: 'food',
    title: 'Cơm nhà chiều cuối tuần nấu món gì?',
    optionA: { label: 'Thịt kho tàu trứng vịt & canh chua cá', emoji: '🍲' },
    optionB: { label: 'Cá hồi áp chảo & salad bơ trứng healthy', emoji: '🥑' },
  },
  {
    id: 'tot_food_22',
    pack: 'food',
    title: 'Ăn phở hay ăn bún kiểu chấm nước nào?',
    optionA: { label: 'Quẩy nóng chấm nước dùng giòn mềm', emoji: '🥖' },
    optionB: { label: 'Thêm trứng chần béo ngậy đỉnh chóp', emoji: '🍳' },
  },
  {
    id: 'tot_food_23',
    pack: 'food',
    title: 'Khám phá quán ăn theo phong cách nào?',
    optionA: { label: 'Quán vỉa hè lâu năm ngon nức tiếng', emoji: '🏮' },
    optionB: { label: 'Quán đẹp decor xịn sò chụp ảnh mê ly', emoji: '✨' },
  },
  {
    id: 'tot_food_24',
    pack: 'food',
    title: 'Bánh truyền thống Tết không thể thiếu?',
    optionA: { label: 'Bánh chưng rán giòn rụm ăn kèm dưa hành', emoji: '🍙' },
    optionB: { label: 'Bánh tét nhân đậu xanh thịt mỡ béo bùi', emoji: '🎋' },
  },
  {
    id: 'tot_food_25',
    pack: 'food',
    title: 'Đồ uống buổi tối chill cùng người thương?',
    optionA: { label: 'Cocktail trái cây nhẹ nhàng lung linh', emoji: '🍹' },
    optionB: { label: 'Bia lạnh cụng ly nhắm đồ nướng cực đã', emoji: '🍻' },
  },
  {
    id: 'tot_food_26',
    pack: 'food',
    title: 'Khi gọi món chung ở nhà hàng mới?',
    optionA: { label: 'Gọi món tủ quen thuộc chắc chắn ngon', emoji: '⭐' },
    optionB: { label: 'Thử món lạ nhất menu cho bất ngờ', emoji: '🎲' },
  },

  // ======================== TRAVEL (26) ========================
  {
    id: 'tot_travel_01',
    pack: 'travel',
    title: 'Kỳ nghỉ 3 ngày 2 đêm chốt kèo đi đâu?',
    optionA: { label: 'Đà Lạt se lạnh săn mây uống cà phê', emoji: '☁️' },
    optionB: { label: 'Phú Quốc nắng vàng biển xanh cát trắng', emoji: '🏖️' },
  },
  {
    id: 'tot_travel_02',
    pack: 'travel',
    title: 'Phong cách du lịch chuẩn gu của bạn?',
    optionA: { label: 'Nghỉ dưỡng resort ăn ngủ thư giãn tối đa', emoji: '🌴' },
    optionB: { label: 'Đi phượt khám phá check-in kín lịch trình', emoji: '🛵' },
  },
  {
    id: 'tot_travel_03',
    pack: 'travel',
    title: 'Du lịch miền Bắc chọn mùa nào đẹp nhất?',
    optionA: { label: 'Sa Pa sương mù, ruộng bậc thang hùng vĩ', emoji: '🏔️' },
    optionB: { label: 'Vịnh Hạ Long du thuyền ngắm kỳ quan', emoji: '⛵' },
  },
  {
    id: 'tot_travel_04',
    pack: 'travel',
    title: 'Miền Trung thân thương dừng chân ở đâu?',
    optionA: { label: 'Phố cổ Hội An lung linh đèn lồng đêm', emoji: '🏮' },
    optionB: { label: 'Đà Nẵng năng động cầu Rồng & Bà Nà Hills', emoji: '🌉' },
  },
  {
    id: 'tot_travel_05',
    pack: 'travel',
    title: 'Chỗ ở mơ ước trong chuyến đi cặp đôi?',
    optionA: { label: 'Homestay gỗ ấm cúng view rừng thông', emoji: '🏡' },
    optionB: { label: 'Khách sạn 5 sao có hồ bơi vô cực', emoji: '🏨' },
  },
  {
    id: 'tot_travel_06',
    pack: 'travel',
    title: 'Phương tiện di chuyển đường dài bạn thích?',
    optionA: { label: 'Máy bay nhanh gọn giữ sức đi chơi', emoji: '✈️' },
    optionB: { label: 'Tàu hỏa ngắm cảnh biển núi qua khung cửa', emoji: '🚂' },
  },
  {
    id: 'tot_travel_07',
    pack: 'travel',
    title: 'Trên máy bay bạn luôn chọn ghế nào?',
    optionA: { label: 'Ghế cửa sổ ngắm mây trời chụp ảnh đẹp', emoji: '☁️' },
    optionB: { label: 'Ghế lối đi thoải mái duỗi chân di chuyển', emoji: '🚶' },
  },
  {
    id: 'tot_travel_08',
    pack: 'travel',
    title: 'Thời khắc vàng khi đi du lịch?',
    optionA: { label: 'Dậy từ 5 giờ sáng đón bình minh trong lành', emoji: '🌅' },
    optionB: { label: 'Ngủ đã giấc rồi chiều ra ngắm hoàng hôn', emoji: '🌇' },
  },
  {
    id: 'tot_travel_09',
    pack: 'travel',
    title: 'Chuyến xuất ngoại đầu tiên cùng nhau?',
    optionA: { label: 'Nhật Bản mùa hoa anh đào lãng mạn', emoji: '🌸' },
    optionB: { label: 'Hàn Quốc mùa thu lá đỏ & đồ ăn đường phố', emoji: '🍁' },
  },
  {
    id: 'tot_travel_10',
    pack: 'travel',
    title: 'Trải nghiệm thiên nhiên hoang dã hấp dẫn hơn?',
    optionA: { label: 'Cắm trại glamping đốt lửa nướng thịt', emoji: '🏕️' },
    optionB: { label: 'Chèo kayak & lặn ngắm san hô dưới biển', emoji: '🐠' },
  },
  {
    id: 'tot_travel_11',
    pack: 'travel',
    title: 'Đi chơi Đông Nam Á nhanh gọn cuối tuần?',
    optionA: { label: 'Thái Lan thiên đường mua sắm & ẩm thực', emoji: '🛍️' },
    optionB: { label: 'Singapore hiện đại, xanh sạch lung linh', emoji: '🏙️' },
  },
  {
    id: 'tot_travel_12',
    pack: 'travel',
    title: 'Chuẩn bị hành lý trước chuyến đi?',
    optionA: { label: 'Lập checklist & xếp vali gọn gàng từ trước 3 ngày', emoji: '📋' },
    optionB: { label: 'Tối sát giờ bay mới cuống cuồng nhét đồ', emoji: '🏃' },
  },
  {
    id: 'tot_travel_13',
    pack: 'travel',
    title: 'Khám phá vùng đất mới theo kiểu nào?',
    optionA: { label: 'Lên lịch trình chi tiết từng giờ từng quán', emoji: '🗺️' },
    optionB: { label: 'Tới đâu hay tới đó, tùy hứng rẽ ngang', emoji: '🎲' },
  },
  {
    id: 'tot_travel_14',
    pack: 'travel',
    title: 'Chuyến đi Châu Âu trong mơ của bạn?',
    optionA: { label: 'Paris hoa lệ ngắm tháp Eiffel lấp lánh', emoji: '🗼' },
    optionB: { label: 'Thụy Sĩ tuyết trắng & thảo nguyên xanh mướt', emoji: '❄️' },
  },
  {
    id: 'tot_travel_15',
    pack: 'travel',
    title: 'Khi đi du lịch biển bạn làm gì nhiều nhất?',
    optionA: { label: 'Bơi lội, lướt sóng chơi thể thao nước', emoji: '🌊' },
    optionB: { label: 'Nằm ghế dài uống cocktail đọc sách chill', emoji: '🍹' },
  },
  {
    id: 'tot_travel_16',
    pack: 'travel',
    title: 'Chinh phục cung đường nào khiến bạn phấn khích?',
    optionA: { label: 'Hà Giang mùa hoa tam giác mạch đèo Mã Pí Lèng', emoji: '⛰️' },
    optionB: { label: 'Côn Đảo hoặc Lý Sơn biển trong vắt như ngọc', emoji: '🏝️' },
  },
  {
    id: 'tot_travel_17',
    pack: 'travel',
    title: 'Buổi tối ở thành phố du lịch bạn chọn?',
    optionA: { label: 'Lượn chợ đêm ăn vặt & mua quà lưu niệm', emoji: '🎪' },
    optionB: { label: 'Lên rooftop bar ngắm toàn cảnh thành phố', emoji: '🍸' },
  },
  {
    id: 'tot_travel_18',
    pack: 'travel',
    title: 'Mang hành lý đi du lịch 4 ngày?',
    optionA: { label: 'Gọn nhẹ một chiếc balo xách tay đi muôn nơi', emoji: '🎒' },
    optionB: { label: 'Vali size đại mang hẳn 10 bộ đồ sống ảo', emoji: '👗' },
  },
  {
    id: 'tot_travel_19',
    pack: 'travel',
    title: 'Kỳ nghỉ mùa đông lý tưởng hơn?',
    optionA: { label: 'Lên xứ lạnh mặc áo len uống cacao nóng', emoji: '☃️' },
    optionB: { label: 'Trốn rét bay thẳng tới hòn đảo nhiệt đới', emoji: '☀️' },
  },
  {
    id: 'tot_travel_20',
    pack: 'travel',
    title: 'Trải nghiệm văn hóa đặc sắc bạn mê hơn?',
    optionA: { label: 'Tham quan bảo tàng, cố đô và kiến trúc cổ', emoji: '🏰' },
    optionB: { label: 'Food tour oanh tạc 10 quán ngon bản địa', emoji: '🍜' },
  },
  {
    id: 'tot_travel_21',
    pack: 'travel',
    title: 'Du lịch Tây Nam Bộ hay Tây Nguyên?',
    optionA: { label: 'Miền Tây đi ghe chợ nổi ăn trái cây miệt vườn', emoji: '🍉' },
    optionB: { label: 'Tây Nguyên đại ngàn cà phê & thác nước hùng vĩ', emoji: '🌲' },
  },
  {
    id: 'tot_travel_22',
    pack: 'travel',
    title: 'Lưu giữ ký ức mỗi chuyến đi bằng?',
    optionA: { label: 'Hàng trăm tấm ảnh máy phim / điện thoại', emoji: '📷' },
    optionB: { label: 'Sưu tầm nam châm tủ lạnh & bưu thiếp địa phương', emoji: '💌' },
  },
  {
    id: 'tot_travel_23',
    pack: 'travel',
    title: 'Thuê xe tự lái vi vu ở điểm đến mới?',
    optionA: { label: 'Thuê xe máy luồn lách khắp hẻm nhỏ', emoji: '🛵' },
    optionB: { label: 'Thuê ô tô mát lạnh mở nhạc chạy dọc bờ biển', emoji: '🚗' },
  },
  {
    id: 'tot_travel_24',
    pack: 'travel',
    title: 'Đi du lịch cùng hội bạn thân hay chỉ riêng 2 đứa?',
    optionA: { label: 'Chỉ riêng 2 đứa tự do lãng mạn hết nấc', emoji: '💑' },
    optionB: { label: 'Đi nhóm đông vui ồn ào chơi boardgame thâu đêm', emoji: '🎉' },
  },
  {
    id: 'tot_travel_25',
    pack: 'travel',
    title: 'Kỳ nghỉ trăng mật trong mơ?',
    optionA: { label: 'Bungalow trên mặt nước xanh biếc ở Maldives', emoji: '🐬' },
    optionB: { label: 'Roadtrip xuyên vùng nông thôn lãng mạn ở Ý', emoji: '🍷' },
  },
  {
    id: 'tot_travel_26',
    pack: 'travel',
    title: 'Nếu được chọn một kỳ quan thiên nhiên để thấy tận mắt?',
    optionA: { label: 'Cực quang Bắc Cực lung linh giữa bầu trời đêm', emoji: '🌌' },
    optionB: { label: 'Khinh khí cầu bay rợp trời bình minh Cappadocia', emoji: '🎈' },
  },

  // ======================== FUNNY (26) ========================
  {
    id: 'tot_funny_01',
    pack: 'funny',
    title: 'Đồng hồ sinh học thật sự của bạn?',
    optionA: { label: 'Cú đêm 2 giờ sáng vẫn mắt tròn xoe lướt mạng', emoji: '🦉' },
    optionB: { label: 'Chim sớm 6 giờ dậy phơi phới đón nắng', emoji: '🐦' },
  },
  {
    id: 'tot_funny_02',
    pack: 'funny',
    title: 'Nếu bắt buộc phải chọn một siêu năng lực?',
    optionA: { label: 'Dịch chuyển tức thời không bao giờ kẹt xe', emoji: '⚡' },
    optionB: { label: 'Đọc được suy nghĩ xem người yêu muốn ăn gì', emoji: '🔮' },
  },
  {
    id: 'tot_funny_03',
    pack: 'funny',
    title: 'Phân chia việc nhà công bằng nhất hệ mặt trời?',
    optionA: { label: 'Đứng bếp nấu ăn nhưng cấm bắt rửa bát', emoji: '🍳' },
    optionB: { label: 'Rửa cả núi bát cũng được miễn không phải nấu', emoji: '💧' },
  },
  {
    id: 'tot_funny_04',
    pack: 'funny',
    title: 'Phong cách đặt báo thức buổi sáng của bạn?',
    optionA: { label: 'Đặt đúng 1 cái reo phát bật dậy ngay lập tức', emoji: '⏰' },
    optionB: { label: 'Đặt 10 cái cách nhau 5 phút rồi vẫn tắt ngủ tiếp', emoji: '😴' },
  },
  {
    id: 'tot_funny_05',
    pack: 'funny',
    title: 'Nếu trúng độc đắc 10 tỷ ngay hôm nay?',
    optionA: { label: 'Đi du lịch vòng quanh thế giới liền tay', emoji: '🚀' },
    optionB: { label: 'Mua nhà, gửi tiết kiệm rồi nghỉ hưu sớm chill chill', emoji: '💰' },
  },
  {
    id: 'tot_funny_06',
    pack: 'funny',
    title: 'Cuộc chiến điều hòa ban đêm trong phòng ngủ?',
    optionA: { label: 'Bật 20 độ lạnh run rồi trùm chăn dày thật sướng', emoji: '❄️' },
    optionB: { label: '27 độ hoặc quạt thoang thoảng cho đỡ khô mũi', emoji: '☀️' },
  },
  {
    id: 'tot_funny_07',
    pack: 'funny',
    title: 'Điện thoại còn 10% pin lúc đang đi chơi?',
    optionA: { label: 'Hoảng loạn tìm ngay ổ cắm hoặc sạc dự phòng', emoji: '😱' },
    optionB: { label: 'Bình tĩnh dùng tiếp tới khi còn 1% vẫn sống tốt', emoji: '😎' },
  },
  {
    id: 'tot_funny_08',
    pack: 'funny',
    title: 'Thói quen nhắn tin kinh điển của bạn?',
    optionA: { label: 'Gõ một đoạn dài đủ ý rồi gửi một lần', emoji: '📝' },
    optionB: { label: 'Bắn liên thanh 10 tin nhắn mỗi tin 2 chữ', emoji: '💥' },
  },
  {
    id: 'tot_funny_09',
    pack: 'funny',
    title: 'Nếu cả đời chỉ được chọn một kiểu thời tiết?',
    optionA: { label: 'Trời mát lạnh quanh năm tha hồ diện áo khoác', emoji: '🍂' },
    optionB: { label: 'Nắng ấm chan hòa không lo mưa ướt giày', emoji: '🕶️' },
  },
  {
    id: 'tot_funny_10',
    pack: 'funny',
    title: 'Xem một bộ phim dài tập đang siêu cuốn?',
    optionA: { label: 'Cày một lèo hết cả mùa tới sáng mới chịu ngủ', emoji: '📺' },
    optionB: { label: 'Mỗi tối xem đúng 1 tập để dành thưởng thức dần', emoji: '🍿' },
  },
  {
    id: 'tot_funny_11',
    pack: 'funny',
    title: 'Nếu được du hành thời gian một lần duy nhất?',
    optionA: { label: 'Quay về quá khứ xem hồi bé mình ngố cỡ nào', emoji: '⏪' },
    optionB: { label: 'Bay tới 50 năm sau xem thế giới có ô tô bay chưa', emoji: '⏩' },
  },
  {
    id: 'tot_funny_12',
    pack: 'funny',
    title: 'Kịch bản tận thế zombie xảy ra thật?',
    optionA: { label: 'Lập team sinh tồn anh dũng chiến đấu tới cùng', emoji: '🔥' },
    optionB: { label: 'Trốn trong siêu thị ăn hết kho snack cho đỡ tiếc', emoji: '🛒' },
  },
  {
    id: 'tot_funny_13',
    pack: 'funny',
    title: 'Phong cách mua sắm online lúc nửa đêm?',
    optionA: { label: 'Chốt đơn thần tốc miễn có mã freeship là quất', emoji: '💳' },
    optionB: { label: 'Cho 50 món vào giỏ ngắm cả tháng rồi... xóa hết', emoji: '🤔' },
  },
  {
    id: 'tot_funny_14',
    pack: 'funny',
    title: 'Gặp một con gián biết bay trong phòng?',
    optionA: { label: 'Cầm dép lên làm anh hùng dẹp loạn ngay', emoji: '👟' },
    optionB: { label: 'Nhường luôn căn phòng cho nó, chạy trước tính sau', emoji: '🏃' },
  },
  {
    id: 'tot_funny_15',
    pack: 'funny',
    title: 'Thà mất món nào trong vòng 1 tuần còn đỡ khổ hơn?',
    optionA: { label: 'Không có Internet & Wi-Fi (nhưng vẫn ăn ngon)', emoji: '📵' },
    optionB: { label: 'Chỉ được ăn cơm trắng với rau luộc (vẫn có Wi-Fi)', emoji: '📶' },
  },
  {
    id: 'tot_funny_16',
    pack: 'funny',
    title: 'Khi bị lạc đường giữa thành phố lạ?',
    optionA: { label: 'Tin tuyệt đối vào bản đồ Google Maps', emoji: '📱' },
    optionB: { label: 'Tấp vào hỏi cô bán nước mía là chuẩn nhất', emoji: '🗣️' },
  },
  {
    id: 'tot_funny_17',
    pack: 'funny',
    title: 'Hát karaoke với bạn bè bạn thuộc hệ nào?',
    optionA: { label: 'Ôm chặt micro hát từ đầu buổi tới cuối buổi', emoji: '🎤' },
    optionB: { label: 'Ngồi góc ăn trái cây và vỗ tay cổ vũ nhiệt tình', emoji: '🍉' },
  },
  {
    id: 'tot_funny_18',
    pack: 'funny',
    title: 'Nếu thú cưng nhà bạn bỗng nhiên biết nói tiếng người?',
    optionA: { label: 'Quá vui! Có thêm tri kỷ tám chuyện mỗi tối', emoji: '🐶' },
    optionB: { label: 'Nguy hiểm! Nó biết hết bí mật ngố tàu của mình', emoji: '😳' },
  },
  {
    id: 'tot_funny_19',
    pack: 'funny',
    title: 'Bóp tuýp kem đánh răng theo trường phái nào?',
    optionA: { label: 'Bóp gọn gàng từ đuôi tuýp đẩy dần lên', emoji: '✨' },
    optionB: { label: 'Bóp thẳng giữa thân tuýp cho lẹ đời', emoji: '😜' },
  },
  {
    id: 'tot_funny_20',
    pack: 'funny',
    title: 'Khi nghe một bài hát cực dính tai?',
    optionA: { label: 'Bật replay liên tục 50 lần tới khi chán mới thôi', emoji: '🔁' },
    optionB: { label: 'Để chế độ phát ngẫu nhiên cho đỡ nhanh chán', emoji: '🔀' },
  },
  {
    id: 'tot_funny_21',
    pack: 'funny',
    title: 'Nếu được chọn một kỹ năng đỉnh cao không cần học?',
    optionA: { label: 'Nói lưu loát 10 ngoại ngữ như người bản xứ', emoji: '🌍' },
    optionB: { label: 'Chơi điêu luyện mọi loại nhạc cụ cực ngầu', emoji: '🎸' },
  },
  {
    id: 'tot_funny_22',
    pack: 'funny',
    title: 'Đi ăn buffet bạn thuộc chiến thuật nào?',
    optionA: { label: 'Nhịn đói từ sáng để vào ăn lấy lại vốn', emoji: '🍖' },
    optionB: { label: 'Ăn vừa đủ ngon rồi chuyển qua quầy tráng miệng', emoji: '🍨' },
  },
  {
    id: 'tot_funny_23',
    pack: 'funny',
    title: 'Tư thế ngủ chân ái giúp bạn ngon giấc nhất?',
    optionA: { label: 'Ôm chặt gối ôm gác chân như gấu koala', emoji: '🐨' },
    optionB: { label: 'Nằm dang tay chân chiếm trọn cả chiếc giường', emoji: '⭐' },
  },
  {
    id: 'tot_funny_24',
    pack: 'funny',
    title: 'Cuối tuần được thưởng thêm 3 tiếng đồng hồ miễn phí?',
    optionA: { label: 'Dùng toàn bộ để ngủ thêm cho đã mắt', emoji: '🛏️' },
    optionB: { label: 'Cày game hoặc xem nốt bộ phim còn dang dở', emoji: '🎮' },
  },
  {
    id: 'tot_funny_25',
    pack: 'funny',
    title: 'Giả sử sáng mai thức dậy bị hoán đổi thân xác với người yêu?',
    optionA: { label: 'Tranh thủ mua hết món mình thích rồi chụp ảnh dìm', emoji: '😈' },
    optionB: { label: 'Hoảng hồn gọi điện họp khẩn tìm cách đổi lại ngay', emoji: '😂' },
  },
  {
    id: 'tot_funny_26',
    pack: 'funny',
    title: 'Nếu đời bạn được dựng thành một bộ phim?',
    optionA: { label: 'Phim hài tình cảm ngọt ngào cười không ngớt', emoji: '🎬' },
    optionB: { label: 'Phim phiêu lưu hành động kịch tính bất ngờ', emoji: '🏆' },
  },
];

export function isValidThisOrThatPack(pack: unknown): pack is ThisOrThatPack {
  return (
    pack === 'mix' ||
    pack === 'love' ||
    pack === 'food' ||
    pack === 'travel' ||
    pack === 'funny'
  );
}

export function getThisOrThatSyncRank(syncPct: number): ThisOrThatRankInfo {
  const safe = Math.max(0, Math.min(100, Math.round(syncPct)));
  if (safe >= 88) {
    return {
      title: 'Cùng Gu Định Mệnh 100%',
      emoji: '💘',
      description: 'Hai bạn như hai mảnh ghép sinh ra để dành cho nhau — chọn đâu trúng đó!',
    };
  }
  if (safe >= 70) {
    return {
      title: 'Cặp Đôi Đồng Điệu Cực Đỉnh',
      emoji: '💕',
      description: 'Độ hợp gu cực cao — đi ăn hay đi du lịch đều chốt kèo cái rụp!',
    };
  }
  if (safe >= 50) {
    return {
      title: 'Ăn Ý Ngọt Ngào',
      emoji: '🌸',
      description: 'Có nhiều điểm chung thú vị lẫn những nét riêng đáng yêu để khám phá!',
    };
  }
  if (safe >= 30) {
    return {
      title: 'Trái Dấu Hút Nhau',
      emoji: '✨',
      description: 'Mỗi người một gu độc đáo — bù trừ cho nhau nên cuộc vui càng thêm màu sắc!',
    };
  }
  return {
    title: 'Đôi Bạn Trái Ngược Siêu Hài',
    emoji: '😄',
    description: 'Khác gu hoàn toàn nhưng chính sự trái ngược lại tạo nên trăm trận cười!',
  };
}
