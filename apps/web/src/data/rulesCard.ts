import type { GameRulesEntry } from './gameRulesTypes';

export type CardGameId =
  | 'tienlen'
  | 'lieng'
  | 'phom'
  | 'xidach'
  | 'uno'
  | 'samloc'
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
  | 'ginrummy'
  | 'hearts'
  | 'spades'
  | 'solitaireduel'
  | 'cribbage';

export const CARD_GAME_RULES: Record<CardGameId, GameRulesEntry> = {
  tienlen: {
    gameId: 'tienlen',
    diagramKind: 'card_shed',
    visualCaption: 'Chặn bộ mạnh hơn theo thứ tự 3 → A → 2 (♠ < ♣ < ♦ < ♥), dùng Hàng để Chặt Heo!',
    visualCallouts: [
      { badge: 'Sảnh 3-4-5', caption: 'Bộ 3+ lá liên tiếp (không có 2), so lá lớn nhất' },
      { badge: '3 Đôi Thông', caption: '3 đôi liên tiếp chặt được 1 lá Heo (2) bất kỳ' },
      { badge: 'Chặt Heo 2♠', caption: 'Tứ Quý & 4 Đôi Thông chặt Đôi 2, ăn điểm cực đậm' },
    ],
    goal: 'Đánh hết 13 lá bài trên tay sớm nhất để về Nhất; săn Tới Trắng (Sảnh Rồng 3→A, 6 Đôi, 5 Đôi Thông, Tứ Quý 2) để thắng ngay khi vừa chia!',
    steps: [
      {
        icon: '🎴',
        title: 'Chia 13 lá & Đi đầu',
        detail: 'Mỗi người nhận 13 lá tự động xếp gọn. Vòng 1 người giữ lá nhỏ nhất (3♠ ở bàn 4 người) phải đánh kèm lá đó; từ vòng 2 người thắng ván trước đi tự do.',
      },
      {
        icon: '⚡',
        title: 'Đánh bộ hợp lệ & Chặn bài',
        detail: 'Đánh Rác, Đôi, Sám, Sảnh (≥3 lá không gồm 2), Tứ Quý hoặc Đôi Thông. Người sau phải ra cùng loại & cùng độ dài có lá lớn nhất mạnh hơn theo chất ♠ < ♣ < ♦ < ♥.',
      },
      {
        icon: '🔥',
        title: 'Chặt Heo & Giành lượt',
        detail: '3 Đôi Thông chặt 1 Heo; Tứ Quý chặt 1–2 Heo hoặc 3 Đôi Thông; 4 Đôi Thông chặt cả Tứ Quý. Ai bỏ lượt sẽ nhường vòng cho tới khi bàn trống và người thắng vòng đi tự do.',
      },
      {
        icon: '🏆',
        title: 'Về Nhất & Tính điểm',
        detail: 'Hết bài đầu tiên giành chiến thắng. Giữ nhịp đẩy bài rác nhỏ ở đầu ván để tránh bị cóng hoặc thối Heo cuối trận.',
      },
    ],
    mobileControl: 'Chạm từng lá để chọn (nổi lên viền vàng), bấm Đánh bài!, Bỏ lượt, Xếp bài hoặc Gợi ý ngay thanh dưới.',
    desktopControl: 'Click chọn bài, nhấn Enter để đánh ngay, Esc để bỏ chọn nhanh, bấm các nút thao tác cuối bàn.',
    tips: [
      'Đừng vội xả Heo (2) sớm khi đối thủ còn trên 7 lá — hãy dò xem họ có 3 Đôi Thông hoặc Tứ Quý đang rình Chặt Heo không.',
      'Ưu tiên ghép Sảnh dài và Đôi lớn để giữ cái (quyền đi tự do), đẩy hết các lá rác lẻ nhỏ trước khi vào tàn cuộc.',
    ],
    winConditionBadge: 'Hết 13 lá đầu tiên',
  },

  tienlenmb: {
    gameId: 'tienlenmb',
    diagramKind: 'card_shed',
    visualCaption: 'Luật Miền Bắc chuẩn khắt khe: Rác & Sảnh bắt buộc Đồng Chất, Đôi & Sám bắt buộc Đồng Màu!',
    visualCallouts: [
      { badge: 'Đồng Chất ♠/♥', caption: 'Lá lẻ và Sảnh chỉ bị chặn bởi lá/sảnh cùng chất lớn hơn' },
      { badge: 'Đồng Màu Đỏ/Đen', caption: 'Đôi & Sám Đỏ (♥♦) chỉ chặn Đỏ, Đen (♠♣) chỉ chặn Đen' },
      { badge: 'Tránh Thối 2', caption: 'Tứ Quý & 3 Đôi Thông chặt Heo; không giữ 2 về cuối' },
    ],
    goal: 'Vận dụng tư duy đồng chất — đồng màu để đánh hết 13 lá bài đầu tiên mà không bị Thối 2 hay dính Tới Trắng.',
    steps: [
      {
        icon: '♠️',
        title: 'Chia 13 lá & Mở lượt 3♠',
        detail: 'Mỗi người cầm 13 lá. Vòng đầu tiên ai giữ 3♠ bắt buộc mở ván kèm lá 3♠; từ vòng sau người thắng ván trước dẫn bàn tự do.',
      },
      {
        icon: '♥️',
        title: 'Chặn đúng Đồng Chất / Đồng Màu',
        detail: 'Đánh Lẻ hoặc Sảnh phải chặn cùng chất (ví dụ 5♥ chỉ bị chặn bởi lá ♥ lớn hơn hoặc 2♥). Đôi và Sám phải cùng màu (Đỏ ♥♦ hoặc Đen ♠♣).',
      },
      {
        icon: '🔥',
        title: 'Chặt Heo & Ăn vòng mới',
        detail: '3 Đôi Thông chặt 1 Heo; Tứ Quý chặt 1 Heo, Đôi Heo hoặc 3 Đôi Thông. Khi tất cả đối thủ bỏ lượt, bàn xóa sạch để bạn dẫn chất/bộ mới.',
      },
      {
        icon: '👑',
        title: 'Về Nhất & Tới Trắng',
        detail: 'Đánh sạch 13 lá trước để thắng ván; tránh để 2 làm lá cuối kẻo phạt Thối 2. Sở hữu Tứ Quý 2, Sảnh Rồng hoặc 6 Đôi đồng màu sẽ Tới Trắng ngay!',
      },
    ],
    mobileControl: 'Chạm chọn các lá cùng chất/màu (nhãn kiểm tra hợp lệ hiện trực tiếp), bấm Đánh bài!, Bỏ lượt hoặc Gợi ý.',
    desktopControl: 'Click chọn lá trên quạt bài, nhấn Enter đánh bộ hợp lệ, Esc bỏ chọn hoặc bấm phím nút xếp theo chất.',
    tips: [
      'Hãy chuyển chế độ xếp bài theo Chất để nhìn rõ các Sảnh đồng chất và cặp Đôi đồng màu ngay từ lượt đầu.',
      'Ghi nhớ các lá A và 2 của từng chất đã ra — trong Miền Bắc, lá K đồng chất còn lại có thể trở thành "vua bất khả chiến bại"!',
    ],
    winConditionBadge: 'Hết 13 lá chuẩn Bắc',
  },

  samloc: {
    gameId: 'samloc',
    diagramKind: 'card_shed',
    visualCaption: '10 lá tốc độ cao — Chỉ so số không so chất, Báo Sâm đầu ván cược ×2 cực kịch tính!',
    visualCallouts: [
      { badge: 'Chỉ So Số', caption: '4♠ chặn được 3♥, nhưng 3♥ không chặn được 3♠' },
      { badge: '⚡ Báo Sâm ×2', caption: 'Đi trước đánh hết 10 lá ăn +6đ; bị chặn phải Đền Sâm' },
      { badge: '🚨 Báo 1 Lá', caption: 'Còn 1 lá sẽ báo toàn bàn chặn; hỗ trợ sảnh A-2-3' },
    ],
    goal: 'Tốc chiến đánh hết 10 lá bài đầu tiên — hoặc tự tin hô Báo Sâm đầu ván để đi một mạch không ai chặn nổi và nhận thưởng ×2!',
    steps: [
      {
        icon: '⚡',
        title: 'Xét Báo Sâm đầu ván',
        detail: 'Sau khi chia 10 lá, mỗi người có quyền bấm Báo Sâm! để giành quyền đi trước cược ×2, hoặc Bỏ Qua để chơi bình thường.',
      },
      {
        icon: '🃏',
        title: 'Đánh bộ không phân biệt chất',
        detail: 'Chặn Lẻ, Đôi, Sám, Tứ Quý và Sảnh ≥3 lá (hỗ trợ cả sảnh thấp A-2-3 và 2-3-4) bằng bộ có số lớn hơn hẳn. Tứ Quý chặt được 1 lá Heo (2).',
      },
      {
        icon: '🚨',
        title: 'Cảnh báo Báo 1 Lá & Đền Sâm',
        detail: 'Khi còn đúng 1 lá hệ thống bật còi Báo 1 Lá để đối thủ dồn lá cao nhất chặn lại. Người Báo Sâm bị chặn bất kỳ lượt nào sẽ Đền Sâm ngay lập tức!',
      },
      {
        icon: '👑',
        title: 'Về Nhất hoặc Tới Trắng',
        detail: 'Hết 10 lá trước để thắng điểm (tránh giữ Heo cuối ván bị Thối 2). Sảnh 10 lá, Tứ Quý 2, 10 lá đồng màu hoặc 5 Đôi ăn Tới Trắng +6đ!',
      },
    ],
    mobileControl: 'Chạm lá chọn bộ, bấm Báo Sâm! / Bỏ Qua đầu ván, rồi dùng nút Số/Chất/Bộ, Gợi ý và Đánh bài! cuối màn hình.',
    desktopControl: 'Click chọn bài, nhấn Enter để đánh nhanh, Esc bỏ chọn, bấm nút Báo Sâm / Bỏ lượt trực tiếp.',
    tips: [
      'Chỉ nên Báo Sâm khi bài có ít nhất 1–2 bộ lớn chắc chắn giữ cái và không còn lá rác quá nhỏ dễ bị chặn lẻ.',
      'Khi đối thủ nhấp nháy 🚨 Báo 1 Lá, hãy tung lá lẻ lớn nhất trên tay để cắt lượt, tuyệt đối đừng nhả rác nhỏ!',
    ],
    winConditionBadge: 'Hết 10 lá / Báo Sâm ×2',
  },

  uno: {
    gameId: 'uno',
    diagramKind: 'card_shed',
    visualCaption: 'Khớp Màu hoặc khớp Số với lá giữa bàn — tung +2, +4 Đổi Màu và nhớ bấm nút UNO! kịp lúc!',
    visualCallouts: [
      { badge: 'Cùng Màu / Số', caption: 'Đánh lá trùng màu, trùng số hoặc lá Đổi Màu 🌈/+4' },
      { badge: 'Chồng +2 / +4', caption: 'Cộng dồn phạt rút bài (+4, +6...) sang đối thủ' },
      { badge: '🔥 Hô UNO!', caption: 'Còn 1–2 lá nhớ bấm UNO! kẻo bị Bắt Lỗi phạt +2 lá' },
    ],
    goal: 'Đánh sạch toàn bộ bài trên tay đầu tiên, gom điểm từ các lá còn lại của đối thủ (Số 0–9đ, Chức năng 20đ, Đổi Màu 50đ).',
    steps: [
      {
        icon: '🌈',
        title: 'Đánh lá khớp Màu hoặc Số',
        detail: 'Mỗi người cầm 7 lá. Đến lượt, chọn lá cùng màu hoặc cùng số/ký hiệu với lá trên bàn; lá Wild 🌈 hoặc Wild +4 đánh được mọi lúc.',
      },
      {
        icon: '🔄',
        title: 'Tung lá chức năng đảo chiều',
        detail: 'Lá Cấm Lượt (🚫) khiến đối thủ mất lượt; Đổi Chiều (🔄) ở bàn 2 người hoạt động như Cấm Lượt cho bạn đi tiếp; lá +2 dồn phạt rút bài.',
      },
      {
        icon: '🔔',
        title: 'Hô UNO! & Bắt Lỗi đối thủ',
        detail: 'Khi sắp còn 1 lá hãy bấm nút UNO! để báo hiệu. Nếu đối thủ quên hô UNO, bấm ngay Bắt Lỗi UNO! 😈 để phạt họ rút thêm 2 lá!',
      },
      {
        icon: '🏆',
        title: 'Hết bài & Ghi điểm',
        detail: 'Không có lá khớp thì bấm Nọc rút 1 lá (đánh ngay được nếu khớp). Người hết bài đầu tiên thắng ván và ăn điểm toàn bộ bài dư của bàn.',
      },
    ],
    mobileControl: 'Chạm lá sáng viền để đánh ngay, chạm Nọc rút bài, chọn màu trên bảng Wild 4 màu và bấm nút UNO! nổi bật.',
    desktopControl: 'Click lá hợp lệ để đánh, click Nọc để rút bài, bấm Esc đóng bảng luật/chat và nút Gợi ý khi cần.',
    tips: [
      'Hãy giữ lại ít nhất 1 lá +2 hoặc Đổi Màu (🌈) làm vũ khí phòng thủ để phản đòn khi đối thủ chỉ còn 1–2 lá.',
      'Ở bàn 2 người, hãy xâu chuỗi các lá 🔄 Đổi Chiều và 🚫 Cấm Lượt cùng màu để xả liên tiếp 3–4 lá trong một hơi!',
    ],
    winConditionBadge: 'Hết bài & Hô UNO!',
  },

  crazy8: {
    gameId: 'crazy8',
    diagramKind: 'card_shed',
    visualCaption: 'Bài Tám Điên (Crazy Eights): Khớp Chất hoặc Số — Lá 8 Wild đổi chất tự do, Lá 2 chồng phạt +2!',
    visualCallouts: [
      { badge: '🎱 Lá 8 WILD', caption: 'Đánh mọi lúc (khi không bị +2) để đổi sang Chất tùy chọn' },
      { badge: '⚡ Lá 2 (+2)', caption: 'Cộng phạt +2 lá cho người sau — chồng thêm 2 dồn +4, +6' },
      { badge: '🔄 Q / ⏭️ J', caption: 'Lá Q đảo chiều (2 người đi tiếp), lá J bỏ lượt đối thủ' },
    ],
    goal: 'Xả hết 7 lá bài trên tay đầu tiên bằng cách nối chất, đổi chất bằng lá 8 Điên và tung chuỗi phạt 2 / J / Q thông minh.',
    steps: [
      {
        icon: '🎱',
        title: 'Đánh lá trùng Chất hoặc Số',
        detail: 'Mỗi người nhận 7 lá. Đánh lá cùng chất (♠/♣/♦/♥) hoặc cùng số với lá giữa bàn; không có lá hợp lệ thì bấm Nọc rút 1 lá.',
      },
      {
        icon: '✨',
        title: 'Dùng Lá 8 Điên đổi Chất',
        detail: 'Lá 8 đánh được lên bất kỳ chất nào (trừ lúc đang phải đỡ phạt +2) và mở bảng 4 chất lớn để bạn chuyển sang chất mình giữ nhiều nhất.',
      },
      {
        icon: '⚡',
        title: 'Kích hoạt chuỗi 2, J và Q',
        detail: 'Lá 2 ép đối thủ rút +2 lá (có thể chồng thêm lá 2 để cộng dồn); lá J làm người sau mất lượt; lá Q đảo chiều vòng đánh.',
      },
      {
        icon: '🏆',
        title: 'Hết bài giành chiến thắng',
        detail: 'Người hết bài đầu tiên thắng ván và được cộng điểm thưởng từ tổng các lá còn lại trên tay đối thủ.',
      },
    ],
    mobileControl: 'Chạm trực tiếp lá sáng viền để đánh, chạm Nọc rút bài, chọn chất mới trên bảng Lá 8 Điên hoặc bấm Gợi ý.',
    desktopControl: 'Click vào lá bài hợp lệ, click chọn chất trên popup Lá 8, nhấn Esc đóng modal chọn chất/luật chơi.',
    tips: [
      'Đừng vội xài lá 8 Điên ở đầu ván — hãy để dành nó để xoay sang chất bạn có nhiều lá J/Q hoặc chốt hạ ở 2 lá cuối.',
      'Khi đối thủ còn 2 lá, hãy ưu tiên chuyển sang chất mà họ vừa phải rút bài ở lượt trước để ép họ bốc thêm!',
    ],
    winConditionBadge: 'Hết bài đầu tiên',
  },

  baitan: {
    gameId: 'baitan',
    diagramKind: 'card_shed',
    visualCaption: 'Bài Tấn (Durak): 8 lá + Chất Chưởng ★ — Tấn theo số trên bàn, Thủ bằng cùng chất lớn hơn hoặc Chưởng!',
    visualCallouts: [
      { badge: '★ Chất Chưởng', caption: 'Lá ngửa đáy Nọc là Chất Chưởng, chặn mọi lá khác chất' },
      { badge: '⚔️ Tấn & Tấn Thêm', caption: 'Tung lá mở công rồi nhồi thêm các lá trùng số trên bàn' },
      { badge: '🛡️ Đỡ / Ôm Bài', caption: 'Đỡ sạch để đổi lượt tấn; không đỡ nổi phải Ôm Bài!' },
    ],
    goal: 'Dồn ép đối thủ Ôm Bài liên tục và trở thành người đầu tiên đánh hết sạch bài trên tay sau khi Nọc đã rút cạn!',
    steps: [
      {
        icon: '★',
        title: 'Chia 8 lá & Lật Chất Chưởng',
        detail: 'Mỗi người nhận 8 lá (2 nhỏ nhất → A lớn nhất). Lá dưới cùng của Nọc lật ngửa làm Chất Chưởng (★) có quyền chặt mọi lá khác chất.',
      },
      {
        icon: '⚔️',
        title: 'Tấn công & Tấn thêm',
        detail: 'Người Tấn đánh 1 lá bất kỳ. Sau khi đối thủ đỡ, bạn có thể nhồi thêm các lá trùng số với bất kỳ lá nào đang nằm trên bàn (tối đa 6 lá) hoặc bấm Thôi Tấn.',
      },
      {
        icon: '🛡️',
        title: 'Đỡ bài hoặc Ôm Bài',
        detail: 'Người Thủ phải chặn bằng lá cùng chất lớn hơn hoặc dùng Chất Chưởng ★. Đỡ hết sẽ bỏ bài bàn, bốc bù đủ 8 lá và đổi vai Tấn; không đỡ nổi phải Ôm Bài và mất lượt.',
      },
      {
        icon: '🏆',
        title: 'Vét Nọc & Về đích',
        detail: 'Khi Nọc về 0 lá không còn bốc bù, người nào đánh sạch toàn bộ bài trên tay đầu tiên sẽ giành chiến thắng chung cuộc!',
      },
    ],
    mobileControl: 'Chạm chọn lá hợp lệ để Tấn hoặc Đỡ cặp bài tương ứng, bấm Thôi Tấn hoặc Ôm Bài ngay thanh thao tác.',
    desktopControl: 'Click chọn bài để tấn/đỡ, bấm các nút Thôi Tấn / Ôm Bài / Xếp bài trên thanh điều khiển.',
    tips: [
      'Đầu ván hãy tấn bằng các lá số nhỏ và cặp trùng số để bào mòn Chất Chưởng (★) của đối thủ trước khi Nọc hết.',
      'Khi Nọc sắp cạn, đôi lúc chủ động Ôm Bài sớm để gom thêm Chưởng hoặc lá cao có thể giúp bạn khóa chết đối thủ ở tàn cuộc!',
    ],
    winConditionBadge: 'Hết bài khi Nọc cạn',
  },

  phom: {
    gameId: 'phom',
    diagramKind: 'card_meld',
    visualCaption: 'Phỏm (Tá Lả): Ăn bài chốt ghép Sáp/Sảnh qua 4 vòng — Hạ Phỏm, Gửi Bài và săn Ù 0 điểm rác!',
    visualCallouts: [
      { badge: 'Ăn Bài Chốt', caption: 'Ăn lá đối thủ vừa đánh để ghép thành Phỏm ngay trên tay' },
      { badge: 'Phỏm Sáp / Sảnh', caption: '3–4 lá cùng số hoặc ≥3 lá liên tiếp cùng chất' },
      { badge: 'Gửi Bài & Ù', caption: 'Vòng 4 hạ Phỏm & gửi rác; đủ 3 Phỏm (0 rác) thắng Ù!' },
    ],
    goal: 'Ghép tối đa các bộ Phỏm (Sáp hoặc Sảnh đồng chất) qua 4 lượt để Ù ngay (0 lá rác) hoặc đạt tổng điểm bài rác thấp nhất khi hạ bài!',
    steps: [
      {
        icon: '📥',
        title: 'Bốc Nọc hoặc Ăn bài đối thủ',
        detail: 'Người đi đầu cầm 10 lá (người sau 9 lá). Mỗi lượt bạn chọn Ăn lá đối thủ vừa bỏ nếu ghép được Phỏm mới, hoặc Bốc 1 lá từ Nọc.',
      },
      {
        icon: '📤',
        title: 'Đánh 1 lá rác mỗi lượt',
        detail: 'Sau khi bốc/ăn, chọn 1 lá ít kết nối nhất để đánh xuống bàn. Cẩn thận đừng nhả lá dễ bị đối thủ ăn thành Phỏm (đặc biệt lá chốt vòng 4!).',
      },
      {
        icon: '✨',
        title: 'Vòng 4: Hạ Phỏm & Gửi Bài',
        detail: 'Đến lượt thứ 4, hạ toàn bộ Phỏm đã ghép xuống bàn và Gửi thêm các lá rác nối tiếp được vào Phỏm của người đã hạ trước để giảm điểm.',
      },
      {
        icon: '👑',
        title: 'Ù thắng trắng hoặc So điểm rác',
        detail: 'Xếp gọn tất cả 9 lá vào Phỏm sẽ Ù thắng ngay! Nếu không ai Ù, tính tổng bài rác (A=1, 2–10=số, J=11, Q=12, K=13) — ít điểm nhất thắng (không có Phỏm bị Móm!).',
      },
    ],
    mobileControl: 'Chạm Bốc Nọc hoặc Ăn bài, chạm lá muốn xả rồi bấm Đánh lá; ở vòng 4 bấm Hạ Phỏm / Gửi bài nhanh.',
    desktopControl: 'Click chọn Bốc/Ăn, click chọn lá rác để đánh, dùng nút Gợi ý hoặc Xếp bài để nhìn rõ các cạ Phỏm.',
    tips: [
      'Ưu tiên giữ các cạ đôi (ví dụ 7♠-7♥) và cạ sảnh 2 đầu (7♥-8♥) thay vì giữ lá J/Q/K lẻ dễ cộng tới 11–13 điểm rác.',
      'Quan sát kỹ các lá đối thủ đã đánh ra để đoán họ đang câu cạ gì, tránh bị ăn cây chốt ở vòng 4!',
    ],
    winConditionBadge: 'Ù 0 rác / Ít điểm nhất',
  },

  maubinh: {
    gameId: 'maubinh',
    diagramKind: 'card_meld',
    visualCaption: 'Xếp 13 lá thành 3 Chi tăng dần (Chi Đầu 3 lá ≤ Chi Giữa 5 lá ≤ Chi Cuối 5 lá) tránh Binh Lủng!',
    visualCallouts: [
      { badge: 'Chi Đầu (3 Lá)', caption: 'Chi yếu nhất (Sám Cô, Đôi hoặc Mậu Thầu); Sám Đầu +3 chi' },
      { badge: 'Chi Giữa (5 Lá)', caption: 'Mạnh hơn Chi Đầu, yếu hơn Chi Cuối; Cù Lũ Giữa +2 chi' },
      { badge: 'Chi Cuối (5 Lá)', caption: 'Chi mạnh nhất (Thùng Phá Sảnh, Tứ Quý, Cù Lũ, Thùng...)' },
    ],
    goal: 'Sắp xếp 13 lá bài thành 3 Chi hợp lệ sao cho thắng nhiều Chi nhất trước đối thủ, săn Sập 3 Chi (×2) hoặc Mậu Binh Tới Trắng!',
    steps: [
      {
        icon: '🎴',
        title: 'Chạm 2 lá để đổi vị trí',
        detail: 'Chạm 2 lá bất kỳ giữa 3 hàng Chi Đầu (3 lá), Chi Giữa (5 lá) và Chi Cuối (5 lá) để hoán đổi; hoặc bấm Tự Xếp Mạnh Nhất để máy tối ưu giúp.',
      },
      {
        icon: '⚠️',
        title: 'Kiểm tra luật Chi Cuối ≥ Giữa ≥ Đầu',
        detail: 'Thứ hạng từ mạnh tới yếu: Thùng Phá Sảnh > Tứ Quý > Cù Lũ > Thùng > Sảnh > Sám Cô > Thú > Đôi > Mậu Thầu. Xếp ngược thứ tự sẽ báo Binh Lủng và thua trắng!',
      },
      {
        icon: '✅',
        title: 'Chốt bài & Mở Showdown',
        detail: 'Bấm Xong — So Bài! khi hài lòng. Hệ thống lần lượt so từng Chi giữa tất cả người chơi trên bàn.',
      },
      {
        icon: '🔥',
        title: 'Ăn Thưởng Đặc Biệt & Sập 3 Chi',
        detail: 'Thắng cả 3 chi trước 1 đối thủ ăn Sập 3 Chi (×2). Sảnh Rồng 2–A (+12 chi), 6 Đôi, 3 Thùng hoặc 3 Sảnh (+6 chi) thắng Tới Trắng ngay!',
      },
    ],
    mobileControl: 'Chạm lần lượt 2 lá để đổi chỗ giữa 3 Chi, bấm Tự Xếp Mạnh Nhất rồi bấm Xong — So Bài! ở cột phải.',
    desktopControl: 'Click 2 lá để hoán đổi nhanh, nhấn Esc bỏ chọn lá đang giữ, bấm Tự Xếp Mạnh Nhất hoặc Xong — So Bài!.',
    tips: [
      'Không phải lúc nào dồn hết vào Chi Cuối cũng hay — đôi khi tách thành 2 Chi Giữa & Đầu thật chắc sẽ ăn 2/3 chi đều đặn!',
      'Luôn để mắt tới nhãn xanh Hợp lệ (và cảnh báo đỏ Binh Lủng) trên đầu 3 Chi trước khi bấm chốt bài.',
    ],
    winConditionBadge: 'Thắng nhiều Chi nhất',
  },

  ginrummy: {
    gameId: 'ginrummy',
    diagramKind: 'card_meld',
    visualCaption: 'Gin Rummy 10 Lá: Tự động nhóm Sáp/Sảnh — giữ bài Rác ≤ 10đ để Gõ Bài hoặc 0đ để Ù GIN (+25đ)!',
    visualCallouts: [
      { badge: 'Sáp & Sảnh', caption: '3–4 lá cùng số hoặc 3+ lá liên tiếp cùng chất không tính rác' },
      { badge: '🔔 Gõ Bài (≤10đ)', caption: 'Rác ≤ 10đ được Gõ Bài so rác; coi chừng bị Undercut +25đ' },
      { badge: '🏆 Ù GIN (+25đ)', caption: 'Đạt 0 điểm bài rác thắng Ù GIN cộng thẳng 25đ thưởng!' },
    ],
    goal: 'Bốc bài và bỏ rác hợp lý để ghép Sáp/Sảnh làm giảm tổng điểm bài rác xuống ≤ 10đ (Gõ Bài) hoặc 0đ (Ù GIN +25đ thưởng)!',
    steps: [
      {
        icon: '📥',
        title: 'Bước 1: Bốc 1 lá từ Bộ Bài hoặc Bài Đánh',
        detail: 'Mỗi người cầm 10 lá (A=1đ, 2–10=số, J/Q/K=10đ). Đến lượt, bốc 1 lá úp từ Bộ Bài hoặc nhặt lá ngửa trên tụ Bài Đánh.',
      },
      {
        icon: '📤',
        title: 'Bước 2: Chọn & Bỏ 1 lá rác',
        detail: 'Chạm 1 lá để chọn rồi chạm lần 2 (hoặc bấm Đánh Lá) để bỏ xuống bàn. Lưu ý: không được bỏ lại ngay lá vừa nhặt từ tụ Bài Đánh!',
      },
      {
        icon: '🔔',
        title: 'Gõ Bài (Knock) hoặc Ù GIN',
        detail: 'Hệ thống tự tách Sáp/Sảnh và đếm Rác tức thì. Khi 10 lá còn lại có Rác ≤ 10đ, nút 🔔 Gõ Bài sẽ sáng lên để bạn hạ bài so điểm!',
      },
      {
        icon: '⚡',
        title: 'So điểm & Luật Undercut',
        detail: 'Người ít điểm rác hơn ăn hiệu số điểm. Nếu bạn Gõ Bài mà đối thủ có rác thấp hơn hoặc bằng, đối thủ sẽ phản công Undercut +25đ!',
      },
    ],
    mobileControl: 'Chạm Bộ Bài hoặc Bài Đánh để bốc, chạm 2 lần vào 1 lá rác để bỏ ngay, bấm 💡 Gợi ý hoặc 🔔 Gõ Bài cột phải.',
    desktopControl: 'Click tụ bài để bốc, click đúp lá muốn bỏ (hoặc click + Đánh Lá), nhấn Esc hủy chọn lá.',
    tips: [
      'Xả sớm các lá hình J, Q, K rời rạc (10đ/lá) để tránh dính điểm nặng nếu đối thủ bất ngờ Gõ Bài sớm!',
      'Đừng Gõ Bài khi rác còn 9–10đ nếu đối thủ liên tục nhặt lá từ tụ Bài Đánh — rất dễ dính đòn phản công Undercut +25đ.',
    ],
    winConditionBadge: 'Cán mốc điểm / Ù GIN',
  },

  cribbage: {
    gameId: 'cribbage',
    diagramKind: 'card_meld',
    visualCaption: 'Cribbage 61 Điểm: Gửi 2 lá vào Crib, Đếm 31 (Pegging) rồi Chấm Điểm tổ hợp 15, Đôi & Sảnh!',
    visualCallouts: [
      { badge: '📥 Gửi 2 Lá Crib', caption: 'Chọn 2 lá gửi Crib nhà cái rồi lật Lá Cắt (J = +2đ!)' },
      { badge: '⚡ Đếm 31 (Pegging)', caption: 'Đánh chạm 15 (+2đ), 31 (+2đ), Đôi/Sảnh & Go (+1đ)' },
      { badge: '🏆 Chấm 15 & Sảnh', caption: 'A=1, 2–10=số, J/Q/K=10; chạm 61 điểm thắng ngay lập tức!' },
    ],
    goal: 'Tích lũy điểm qua pha Đếm 31 (Pegging) và pha Chấm Điểm (Show + Crib) để cán mốc 61 điểm trên bảng chốt gỗ trước đối thủ!',
    steps: [
      {
        icon: '📥',
        title: 'Pha 1: Chọn 2 lá gửi Crib & Lật Lá Cắt',
        detail: 'Mỗi người nhận 6 lá, chọn 2 lá bỏ vào Crib của Người Chia bài (Dealer). Sau đó lật 1 Lá Cắt chung — nếu ra lá J, Người Chia nhận ngay +2đ!',
      },
      {
        icon: '⚡',
        title: 'Pha 2: Đếm 31 (Pegging)',
        detail: 'Lần lượt đánh từng lá sao cho tổng không vượt 31 (J/Q/K = 10, A = 1). Chạm đúng 15 (+2đ), 31 (+2đ), Đôi/Sám/Tứ (+2/+6/+12đ), Sảnh 3+ (+3..5đ), Go/lá cuối (+1đ).',
      },
      {
        icon: '✨',
        title: 'Pha 3: Chấm Điểm Show & Crib',
        detail: 'Mỗi người kết hợp 4 lá trên tay cùng Lá Cắt để tính mọi tổ hợp cộng bằng 15 (+2đ), Đôi (+2đ), Sảnh (+1đ/lá), Đồng chất (+4/+5đ) và J trùng chất Lá Cắt (+1đ).',
      },
      {
        icon: '🏆',
        title: 'Cán mốc 61 điểm thắng tức thì',
        detail: 'Người không chia bài được chấm Show trước, rồi đến Người Chia (cộng thêm Crib). Ai đạt 61 điểm đầu tiên thắng ngay không cần chờ hết pha!',
      },
    ],
    mobileControl: 'Chạm chọn 2 lá gửi Crib, chạm lá hợp lệ trong pha Đếm 31, bấm Gợi ý hoặc theo dõi thanh chốt gỗ 61 điểm.',
    desktopControl: 'Click chọn bài gửi Crib và đánh trong Pegging, bấm nút Go khi không còn lá ≤31, nhấn Esc đóng luật/chat.',
    tips: [
      'Cặp 5 kết hợp với 10/J/Q/K là "mỏ vàng" cộng 15 — tuyệt đối đừng ném lá 5 vào Crib của đối thủ!',
      'Trong pha Đếm 31, tránh đánh lá 5 đầu tiên (đối thủ tung 10/J/Q/K ăn ngay 15 +2đ) và giữ lá nhỏ (A, 2, 3) để tranh điểm 31 hoặc Go cuối chuỗi.',
    ],
    winConditionBadge: 'Đạt 61 điểm trước',
  },

  xidach: {
    gameId: 'xidach',
    diagramKind: 'card_21_bet',
    visualCaption: 'Xì Dách Việt Nam: Rút bài sát 21 điểm (đủ 16 mới dằn) — săn Xì Bàng (A-A), Xì Dách & Ngũ Linh ×2!',
    visualCallouts: [
      { badge: '🔥 Xì Bàng A-A', caption: '2 lá Át thắng tuyệt đối ăn ×2 ngay sau khi chia' },
      { badge: '⚡ Xì Dách 21', caption: 'Át + 10/J/Q/K ngay 2 lá đầu, thưởng lớn ×2 cược' },
      { badge: '🌟 Ngũ Linh 5 Lá', caption: 'Rút đủ 5 lá mà tổng ≤ 21 điểm, tổng nhỏ hơn lại thắng!' },
    ],
    goal: 'Rút bài thông minh đạt tổng từ 16 đến 21 điểm cao hơn Nhà Cái mà không bị Quắc (>21), săn các tay bài đặc biệt ăn ×2 xu!',
    steps: [
      {
        icon: '💰',
        title: 'Đặt cược & Chia 2 lá đầu',
        detail: 'Nhà Con chọn mức Xu cược và nhận 2 lá bài. Nếu có Xì Bàng (A-A) hoặc Xì Dách (A + 10/J/Q/K) sẽ được xét thưởng đặc biệt ×2!',
      },
      {
        icon: '🃏',
        title: 'Rút Bài hoặc Dằn Bài (đủ 16đ)',
        detail: 'Với 2–3 lá, Át tính linh hoạt 11/10/1; với 4–5 lá, Át tính 1 điểm để săn Ngũ Linh. Nhà Con cần đạt tối thiểu 16 điểm mới được Dằn bài (tối đa 5 lá).',
      },
      {
        icon: '👑',
        title: 'Lượt Nhà Cái rút & Xét bài',
        detail: 'Nhà Cái cần ít nhất 15 điểm mới được quyền Xét từng Nhà Con hoặc xét toàn bàn. Có thể rút thêm để lật kèo nhưng vượt 21 sẽ bị Quắc!',
      },
      {
        icon: '🤝',
        title: 'So hạng & Luân phiên làm Cái',
        detail: 'Thứ hạng: Xì Bàng > Xì Dách > Ngũ Linh (5 lá ≤21) > 21..16đ > Quắc. Cả hai cùng Quắc tính Hòa; ván sau đổi vai Nhà Cái cho cả bàn cùng vui!',
      },
    ],
    mobileControl: 'Chạm chọn chip Xu đặt cược, bấm Rút bài / Dằn bài (hoặc Xét bài khi làm Nhà Cái) ngay thanh dưới.',
    desktopControl: 'Click chọn chip cược và các nút Rút / Dằn / Xét bài, dùng nút Gợi ý hoặc Esc đóng hộp thoại.',
    tips: [
      'Khi đã có 4 lá với tổng 15–17 điểm, hãy cân nhắc rút lá thứ 5 săn 🌟 Ngũ Linh ×2 vì mọi lá từ A đến 4 đều giúp bạn ăn đậm!',
      'Khi cầm 18–20 điểm hãy Dằn bài ngay để tạo áp lực ép Nhà Cái phải mạo hiểm rút thêm dễ Quắc.',
    ],
    winConditionBadge: 'Gần 21 / Ngũ Linh ×2',
  },

  blackjack: {
    gameId: 'blackjack',
    diagramKind: 'card_21_bet',
    visualCaption: 'Blackjack 21 Casino: Đấu trực diện Nhà Cái dừng mọi 17 — có Double ×2, Split tách bài & Bảo Hiểm 2:1!',
    visualCallouts: [
      { badge: '👑 Blackjack 3:2', caption: 'Át + 10/J/Q/K ngay 2 lá đầu trả thưởng 3:2 cực đã' },
      { badge: '×2 Nhân Đôi', caption: 'Gấp đôi tiền cược, rút thêm đúng 1 lá và tự dừng' },
      { badge: '✂️ Tách Bài (Split)', caption: '2 lá đầu cùng giá trị tách thành 2 tay đấu độc lập' },
    ],
    goal: 'Đạt tổng điểm gần 21 hơn Nhà Cái (Dealer) mà không Quắc (>21), tối ưu lợi nhuận bằng chiến thuật Rút, Dừng, Nhân Đôi và Tách Bài!',
    steps: [
      {
        icon: '💰',
        title: 'Chọn chip Xu & Chia bài',
        detail: 'Chọn mức cược (20–250 hoặc Tối đa) rồi bấm Đặt Xu & Chia Bài. Mỗi người nhận 2 lá ngửa, Nhà Cái 1 lá ngửa và 1 lá úp.',
      },
      {
        icon: '🛡️',
        title: 'Bảo Hiểm (khi Nhà Cái lật Át)',
        detail: 'Nếu lá ngửa của Nhà Cái là Át, bạn có quyền đặt nửa cược mua Bảo Hiểm (trả 2:1 nếu Nhà Cái có Blackjack) hoặc bỏ qua.',
      },
      {
        icon: '⚡',
        title: 'Rút, Dừng, Nhân Đôi hoặc Tách Bài',
        detail: 'Chọn Rút Bài (Hit), Dừng (Stand), Nhân Đôi (×2 cược, rút 1 lá) hoặc Tách Bài (Split khi 2 lá đầu bằng giá trị). Bấm 💡 Gợi ý để xem Basic Strategy chuẩn!',
      },
      {
        icon: '🏆',
        title: 'Nhà Cái lật bài & Trả thưởng',
        detail: 'Nhà Cái rút đến tối thiểu 17 rồi dừng mọi 17. Cao điểm hơn ăn 1:1, Blackjack tự nhiên trả 3:2, bằng điểm Hòa (Push) hoàn tiền cược.',
      },
    ],
    mobileControl: 'Chạm chip chọn mức cược, sau đó bấm nút Rút, Dừng, ×2 Đôi, Tách hoặc 💡 Gợi ý ở thanh điều khiển đáy.',
    desktopControl: 'Click chọn chip Xu và các nút Hit / Stand / Double / Split, nhấn Esc đóng bảng luật hoặc trò chuyện.',
    tips: [
      'Khi tổng 11 điểm (hoặc 10 điểm gặp lá ngửa yếu 2–9 của Nhà Cái), hãy bấm ×2 Nhân Đôi để tối đa hóa lợi nhuận!',
      'Luôn Tách Bài (Split) đôi A-A và 8-8; ngược lại đừng bao giờ tách đôi 10-10 vì 20 điểm đã cực kỳ chắc thắng!',
    ],
    winConditionBadge: 'Thắng Dealer / BJ 3:2',
  },

  poker: {
    gameId: 'poker',
    diagramKind: 'card_21_bet',
    visualCaption: 'Texas Hold\'em: Ghép 2 lá Tẩy + 5 lá Chung (Flop → Turn → River) qua 4 vòng Tố đấu trí!',
    visualCallouts: [
      { badge: '5 Lá Chung', caption: 'Mở dần 3 lá Flop → 1 lá Turn → 1 lá River giữa bàn' },
      { badge: 'Tố / Theo / Tất Tay', caption: 'Đọc bài đối thủ, tố ép bỏ bài hoặc All-in lật ngửa' },
      { badge: '👑 Sảnh Chúa', caption: '10-J-Q-K-A đồng chất mạnh nhất trên Thùng Phá Sảnh' },
    ],
    goal: 'Ghép 2 lá bài tẩy bí mật cùng 5 lá bài chung để tạo tay 5 lá mạnh nhất ăn trọn Pot — hoặc tố bản lĩnh khiến đối thủ phải Úp bỏ!',
    steps: [
      {
        icon: '🎴',
        title: 'Chia 2 lá Tẩy & Đặt Blind',
        detail: 'Mỗi người nhận 2 lá tẩy chỉ mình thấy. Hai người đặt mù nhỏ/lớn (Small/Big Blind) tạo Pot khởi đầu cho vòng Pre-Flop.',
      },
      {
        icon: '💰',
        title: '4 Vòng Cược: Pre-Flop → Flop → Turn → River',
        detail: 'Ở mỗi vòng bạn chọn Xem (Check), Theo (Call), Tố (Raise), Tất Tay (All-in) hoặc Úp Bỏ (Fold). Sau mỗi vòng lần lượt mở 3 lá Flop, lá Turn và lá River.',
      },
      {
        icon: '💎',
        title: 'Thứ hạng bộ 5 lá mạnh → yếu',
        detail: 'Sảnh Chúa > Thùng Phá Sảnh > Tứ Quý > Cù Lũ > Thùng > Sảnh > Sám Cô > Hai Đôi > Một Đôi > Mậu Thầu.',
      },
      {
        icon: '🏆',
        title: 'Lật bài (Showdown) gom trọn Pot',
        detail: 'Ai còn trụ lại sau River sẽ lật bài so tay 5 lá mạnh nhất để hốt sạch Pot. Nếu hết xu ở ván mới, hệ thống tự tiếp sức 1.000 Xu miễn phí!',
      },
    ],
    mobileControl: 'Chạm thanh trượt/nút chọn mức Tố, bấm Úp / Xem-Theo / Tố / Tất Tay ngay thanh đáy màn hình ngang.',
    desktopControl: 'Click các nút hành động và nút chọn mức Raise nhanh (Min / ½ Pot / Pot / All-in), Esc đóng modal.',
    tips: [
      'Đừng theo mọi ván bài yếu ở Pre-Flop — hãy chọn lọc bài đôi, 2 lá hình cao hoặc 2 lá đồng chất liên tiếp để tố chủ động.',
      'Chú ý mặt bàn có 3–4 lá đồng chất hoặc liên tiếp: dù cầm Đôi Át vẫn cần cảnh giác đối thủ đã ghép Thùng hoặc Sảnh!',
    ],
    winConditionBadge: 'Thắng Pot / Showdown',
  },

  xito: {
    gameId: 'xito',
    diagramKind: 'card_21_bet',
    visualCaption: 'Xì Tố 5 Lá Việt Nam (32 lá từ 7 → A): 1 lá Tẩy úp + 4 lá ngửa — Đọc bài lộ & Tố qua 4 vòng!',
    visualCallouts: [
      { badge: 'Bộ 32 Lá (7→A)', caption: 'Chỉ dùng các lá từ 7 đến A — dễ ra Cù Lũ, Thùng, Tứ Quý' },
      { badge: '1 Tẩy + 4 Ngửa', caption: 'Lá Tẩy giấu kín; 4 lá ngửa mở dần, bài ngửa cao đi trước' },
      { badge: 'Chất ♠<♣<♦<♥', caption: 'Cùng bộ 5 lá xét lá lớn nhất rồi so chất (♥ mạnh nhất)' },
    ],
    goal: 'Tận dụng 1 lá Tẩy bí mật kết hợp 4 lá ngửa mở dần để đọc vị bài lộ của đối thủ, tố hợp lý và gom trọn Pot sau 4 vòng!',
    steps: [
      {
        icon: '🃏',
        title: 'Chia 1 lá Tẩy úp + 1 lá ngửa',
        detail: 'Dùng bộ bài rút gọn 32 lá (7, 8, 9, 10, J, Q, K, A). Mỗi người nhận 1 lá Tẩy giấu kín và 1 lá ngửa công khai cho cả bàn quan sát.',
      },
      {
        icon: '💰',
        title: 'Chia dần tới 5 lá qua 4 vòng tố',
        detail: 'Mỗi vòng hệ thống chia thêm 1 lá ngửa (tối đa 5 lá). Người đang lộ phần bài ngửa mạnh nhất giành quyền đi trước ở vòng tố đó.',
      },
      {
        icon: '⚡',
        title: 'So bộ 5 lá chuẩn Xì Tố Việt',
        detail: 'Thứ hạng: Thùng Phá Sảnh > Tứ Quý > Cù Lũ > Thùng > Sảnh (7→A) > Sám Cô > Thú (2 đôi) > Đôi > Mậu Thầu. Cùng bộ so lá cao nhất và chất ♠ < ♣ < ♦ < ♥.',
      },
      {
        icon: '🏆',
        title: 'Ép bỏ bài hoặc Lật lá Tẩy ăn Pot',
        detail: 'Tố khiến đối thủ Úp bỏ để ăn ngay, hoặc lật lá Tẩy cuối ván để phân thắng bại. Hết xu tự động được tiếp sức miễn phí!',
      },
    ],
    mobileControl: 'Chạm các nút Úp / Theo / Tố / Tất Tay và thanh mức cược ngay hàng đáy; chạm biểu tượng ? xem bảng hạng bộ.',
    desktopControl: 'Click các nút hành động cược (Check/Call/Raise/Fold/All-in), nhấn Esc đóng bảng luật và chat.',
    tips: [
      'Vì bộ 32 lá chỉ có từ 7 đến A, xác suất ghép Thùng, Sảnh và Cù Lũ cao hơn hẳn Poker thường — hãy đọc kỹ 4 lá ngửa của đối thủ!',
      'Giấu sức mạnh ở lá Tẩy (ví dụ có đôi ẩn trùng lá ngửa) giúp bạn dụ đối thủ theo cược sâu đến tận lá thứ 5.',
    ],
    winConditionBadge: 'Thắng 5 lá / Ăn Pot',
  },

  lieng: {
    gameId: 'lieng',
    diagramKind: 'card_21_bet',
    visualCaption: 'Liêng 3 Lá Đấu Trí: So hạng Sáp > Liêng > Ảnh (Ba Tây) > 9..0 Điểm — Tố tâm lý ăn trọn Gà!',
    visualCallouts: [
      { badge: '🔥 Sáp (3 Cùng Số)', caption: 'Mạnh nhất bàn (Sáp A đứng đầu → Sáp 2)' },
      { badge: '⚡ Liêng (3 Liên Tiếp)', caption: 'Q-K-A mạnh nhất → 2-3-4 → A-2-3 nhỏ nhất' },
      { badge: '👑 Ảnh & 9 Điểm', caption: '3 lá J/Q/K gọi là Ảnh; còn lại tính tổng 3 lá lấy hàng đơn vị' },
    ],
    goal: 'Tố bản lĩnh hoặc lật bài 3 lá cao điểm hơn tất cả đối thủ còn lại trên bàn để gom trọn tiền Gà giữa bàn!',
    steps: [
      {
        icon: '💰',
        title: 'Đặt tiền sàn & Chia 3 lá kín',
        detail: 'Mọi người góp tiền sàn vào Pot giữa bàn và nhận 3 lá bài úp kín. Chỉ riêng bạn nhìn thấy bài mình.',
      },
      {
        icon: '🔥',
        title: 'Vòng Tố tâm lý (Úp / Theo / Tố / Tất Tay)',
        detail: 'Lần lượt chọn Úp bỏ nếu bài yếu, Theo để giữ chân, hoặc Tố / Tất Tay gây sức ép tâm lý lên đối thủ.',
      },
      {
        icon: '✨',
        title: 'Tính điểm 3 lá chuẩn Việt',
        detail: 'Sáp > Liêng > Ảnh (3 lá J/Q/K) > Điểm (A=1, 2–9=đúng số, 10/J/Q/K=0, lấy hàng đơn vị từ 9 xuống 0).',
      },
      {
        icon: '🏆',
        title: 'Hạ bài gom trọn Pot',
        detail: 'Nếu bằng điểm, hệ thống xét lá bài cao nhất rồi đến chất (♠ < ♣ < ♦ < ♥) để tìm ra người thắng tuyệt đối!',
      },
    ],
    mobileControl: 'Chạm các nút Úp bỏ, Theo, Tố hoặc Tất Tay ở thanh dưới; chọn nhanh các mức tố đặt sẵn bằng 1 chạm.',
    desktopControl: 'Click các nút hành động cược và nút mức tố nhanh, theo dõi Pot trực tiếp ở tâm bàn.',
    tips: [
      'Bài 8–9 nút có chất ♥ cao đã rất mạnh ở bàn 2–3 người — hãy tố vừa tay để kéo đối thủ theo thay vì Tất Tay quá sớm.',
      'Thỉnh thoảng giữ nhịp tố tự tin với bài trung bình để đối thủ khó đoán khi nào bạn thực sự cầm Sáp hay Liêng!',
    ],
    winConditionBadge: 'Bài 3 lá lớn nhất / Ăn Pot',
  },

  baicao: {
    gameId: 'baicao',
    diagramKind: 'card_21_bet',
    visualCaption: 'Bài Cào / Ba Cây Tết Việt: Nặn từng lá hồi hộp — Sáp ×3 > Ba Tây ×2 > 9 Nút → 0 Nút (Bù)!',
    visualCallouts: [
      { badge: '🔥 Sáp (×3 Thưởng)', caption: '3 lá cùng số mạnh nhất, nhân ba tiền thưởng!' },
      { badge: '👑 Ba Tây (×2)', caption: 'Cả 3 lá đều là hình J, Q, K — thắng nhân đôi cược' },
      { badge: '👆 Nặn Từng Lá', caption: 'Chạm từng lá úp để lật mở từ từ cực hồi hộp!' },
    ],
    goal: 'Lật 3 lá bài đạt số nút cao nhất (tối đa 9 Nút, Ba Tây ×2, Sáp ×3) để hốt trọn Gà (Cào Rùa) hoặc thắng Nhà Cái (Cào Cái)!',
    steps: [
      {
        icon: '🎴',
        title: 'Chọn chế độ Cào Rùa hoặc Cào Cái',
        detail: 'Cào Rùa: mọi người góp Gà vào giữa, bài lớn nhất gom sạch. Cào Cái: luân phiên làm Nhà Cái so điểm 1v1 từng Nhà Con.',
      },
      {
        icon: '👆',
        title: 'Nặn từng lá hoặc Lật Hết 3 Lá',
        detail: 'Chạm từng lá bài úp để nặn mở từ từ tăng cảm giác hồi hộp ngày Tết, hoặc bấm Lật Hết 3 Lá để mở nhanh tức thì.',
      },
      {
        icon: '✨',
        title: 'Cách tính Nút & Hệ số thưởng',
        detail: 'Át = 1, 2–9 = đúng số, 10/J/Q/K = 0. Cộng 3 lá lấy hàng đơn vị (0 nút là Bù, 9 nút cao nhất). Thứ hạng: Sáp (×3) > Ba Tây (×2) > 9..0 Nút.',
      },
      {
        icon: '🏆',
        title: 'So lá cao & Chất khi bằng Nút',
        detail: 'Nếu hai người bằng nút, hệ thống tự xét lá lớn nhất và chất (♠ < ♣ < ♦ < ♥) để phân thắng bại rạch ròi!',
      },
    ],
    mobileControl: 'Chạm từng lá bài úp để nặn mở hoặc bấm nút Lật Hết 3 Lá; chọn chế độ Cào Rùa / Cào Cái và Ván Mới ngay đáy.',
    desktopControl: 'Click từng lá để lật nặn, click nút Lật Hết 3 Lá và Chia Ván Mới, Esc đóng luật/chat.',
    tips: [
      'Hãy thử chế độ Cào Cái để hai người luân phiên làm Nhà Cái — cảm giác ăn ×2 Ba Tây và ×3 Sáp cực kỳ bùng nổ!',
      'Nặn 2 lá đầu trước rồi mở lá thứ 3 cuối cùng để tận hưởng trọn vẹn không khí Bài Cào ngày Tết.',
    ],
    winConditionBadge: 'Cao Nút nhất / Sáp ×3',
  },

  catte: {
    gameId: 'catte',
    diagramKind: 'card_trick_solitaire',
    visualCaption: 'Cát Tê 6 Lá Nam Bộ: 4 vòng Săn Tồn (tránh Chết Tùng) → Vòng 5 Chưng Bài → Vòng 6 Lật Lá Cuối!',
    visualCallouts: [
      { badge: 'Vòng 1–4 Săn Tồn', caption: 'Đánh lá cùng chất lớn hơn để giữ Tồn, hoặc Úp bài (🙈)' },
      { badge: '💀 Tránh Chết Tùng', caption: 'Sau 4 vòng không ăn được vòng nào sẽ bị loại Chết Tùng' },
      { badge: '👑 Vòng 5–6 Chưng', caption: 'Thắng vòng 5 dẫn chất lá thứ 6 — cao nhất thắng cả ván!' },
    ],
    goal: 'Giữ được ít nhất 1 Tồn trong 4 vòng đầu để vào vòng Chưng, rồi thắng vòng 6 quyết định (hoặc săn Thắng Trắng ngay khi chia 6 lá)!',
    steps: [
      {
        icon: '👑',
        title: 'Chia 6 lá & Xét Thắng Trắng',
        detail: 'Mỗi người cầm 6 lá (2 nhỏ nhất → A lớn nhất). Có Tứ Quý, 6 lá đồng chất hoặc 5+ lá nhỏ hơn 6 sẽ Thắng Trắng ngay lập tức!',
      },
      {
        icon: '⚔️',
        title: 'Vòng 1–4: Đánh lớn hơn hoặc Úp bài',
        detail: 'Người đi đầu ra 1 lá chọn chất. Người sau phải đánh lá cùng chất lớn hơn để cướp Tồn, hoặc chọn 🙈 Úp 1 lá bất kỳ xuống bàn.',
      },
      {
        icon: '💀',
        title: 'Xét Chết Tùng & Thắng Tùng',
        detail: 'Kết thúc Vòng 4, ai không giữ được Tồn nào sẽ Chết Tùng (bị loại). Nếu chỉ còn duy nhất 1 người sống sót → Thắng Tùng ăn trọn!',
      },
      {
        icon: '🏆',
        title: 'Vòng 5 Chưng Bài & Vòng 6 Quyết Định',
        detail: 'Người thắng Vòng 4 dẫn lá Chưng ở Vòng 5 (chỉ người giữ Tồn mới được đánh). Người thắng Vòng 5 dẫn chất cho lá cuối cùng — ai cao nhất cùng chất vô địch ván!',
      },
    ],
    mobileControl: 'Chạm chọn 1 lá trên tay rồi bấm Đánh Bài (nếu cùng chất lớn hơn) hoặc 🙈 Úp Bài khi không muốn/không thể đè.',
    desktopControl: 'Click chọn 1 lá trong 6 lá trên tay, bấm nút Đánh / Úp bài ở thanh dưới, Esc đóng luật/chat.',
    tips: [
      'Đừng dùng hết bài lớn ở Vòng 1–2! Chỉ cần ăn chắc 1 Tồn trong 4 vòng đầu và giấu 1 lá A/K chất lạ cho Vòng 5–6 Chưng Bài.',
      'Khi đã có Tồn an toàn ở Vòng 1–2, hãy tận dụng lượt sau để Úp bỏ các lá nhỏ khác chất nhằm giữ lại hai lá mạnh nhất cho chung kết.',
    ],
    winConditionBadge: 'Thắng Vòng 6 / Thắng Tùng',
  },

  cardwar: {
    gameId: 'cardwar',
    diagramKind: 'card_trick_solitaire',
    visualCaption: 'Chiến Trận Bài 3 Làn: Cầm 3 lá chiến thuật chọn 1 lá xuất trận — Hòa điểm kích hoạt WAR cược +2 lá!',
    visualCallouts: [
      { badge: '3 Lá Chiến Thuật', caption: 'Luôn cầm 3 lá trên tay, bí mật chọn 1 lá đấu đồng thời' },
      { badge: '2 → A Mạnh Nhất', caption: 'Lá cao điểm nhất thắng hiệp và thu toàn bộ bài trên bàn' },
      { badge: '⚔️ CHIẾN TRANH WAR', caption: 'Hòa điểm cao nhất: úp cược 2 lá rồi đấu quyết định gom kho!' },
    ],
    goal: 'Đọc tâm lý đối thủ khi chọn 1 trong 3 lá bài mỗi hiệp để thắng đủ số hiệp mục tiêu hoặc thắng áp đảo khi kích hoạt Chiến Trận WAR!',
    steps: [
      {
        icon: '🃏',
        title: 'Chia đều 52 lá & Cầm 3 lá trên tay',
        detail: 'Bộ bài 52 lá chia đều cho các người chơi. Mỗi lượt bạn luôn có 3 lá chiến thuật trên tay để cân nhắc thay vì chỉ lật ngẫu nhiên.',
      },
      {
        icon: '🎯',
        title: 'Bí mật chọn 1 lá xuất trận',
        detail: 'Tất cả người chơi đồng thời chọn 1 lá bài tung ra đấu sức mạnh (2 yếu nhất → A mạnh nhất). Ai cao nhất thắng hiệp và gom bài trên bàn.',
      },
      {
        icon: '⚔️',
        title: 'Bùng nổ CHIẾN TRANH (WAR) khi Hòa',
        detail: 'Khi 2+ người ra cùng số cao nhất, hệ thống kích hoạt WAR: mỗi người đặt cược thêm 2 lá úp rồi chọn lá quyết chiến — người thắng gom SẠCH cả kho!',
      },
      {
        icon: '🏆',
        title: 'Chạm mốc hiệp thắng để Vô Địch',
        detail: 'Người đạt đủ số hiệp thắng mục tiêu đầu tiên (hoặc thắng nhiều hiệp nhất khi hết lượt / đối thủ cạn bài) sẽ nâng cúp vô địch!',
      },
    ],
    mobileControl: 'Chạm trực tiếp vào 1 trong 3 lá bài chiến thuật trên tay để chốt xuất trận ngay lập tức.',
    desktopControl: 'Click vào 1 trong 3 lá bài chiến thuật ở hàng dưới để ra quân, nhấn Esc đóng bảng luật/chat.',
    tips: [
      'Đừng xả hết các lá J/Q/K/A liên tiếp — hãy dùng lá nhỏ làm "mồi nhử" thí hiệp khi đoán đối thủ sắp tung lá A!',
      'Luôn giữ lại ít nhất 1 lá thật cao (Q, K hoặc A) trên tay để tung ra ngay khi trận đấu rơi vào vòng ⚔️ WAR ăn đậm!',
    ],
    winConditionBadge: 'Đạt mốc hiệp thắng trước',
  },

  hearts: {
    gameId: 'hearts',
    diagramKind: 'card_trick_solitaire',
    visualCaption: 'Bắt Tim Tránh Q♠ (Hearts): Né mọi lá Cơ ♥ (+1đ) & Đầm Bích Q♠ (+10/13đ) — hoặc Bắn Trăng ăn ngược!',
    visualCallouts: [
      { badge: '♥️ Cơ = +1đ Phạt', caption: 'Mỗi lá Cơ ăn vào cộng 1 điểm phạt — càng ít càng tốt' },
      { badge: '♠️ Q♠ = +10/13đ', caption: 'Đầm Bích cực nguy hiểm! Canh lúc hết chất để nhét đối thủ' },
      { badge: '🌙 Bắn Trăng', caption: 'Ăn TRỌN toàn bộ lá phạt sẽ được 0đ, dồn hết phạt cho đối thủ!' },
    ],
    goal: 'Tránh ăn lá Cơ (♥) và đặc biệt là Đầm Bích (Q♠) để giữ tổng điểm phạt THẤP NHẤT — hoặc liều lĩnh Bắn Trăng ăn sạch toàn bộ lá phạt!',
    steps: [
      {
        icon: '♣️',
        title: 'Đánh theo đúng chất mở vòng',
        detail: 'Người đi trước đánh 1 lá dẫn chất; bạn bắt buộc đánh cùng chất nếu trên tay có. Ai đánh lá cao nhất cùng chất sẽ ăn vòng đó.',
      },
      {
        icon: '💔',
        title: 'Xả lá phạt khi hết chất',
        detail: 'Khi không còn lá cùng chất, bạn được xả bất kỳ lá nào — đây là cơ hội vàng để nhét Q♠ hoặc A♥/K♥ sang cho đối thủ!',
      },
      {
        icon: '🚫',
        title: 'Luật Mở Cơ (Breaking Hearts)',
        detail: 'Không được mở đầu vòng bằng lá ♥ cho đến khi Cơ đã bị xả trước đó (trừ trường hợp trên tay bạn chỉ còn toàn lá Cơ).',
      },
      {
        icon: '🌙',
        title: 'Tính điểm phạt & Bắn Trăng',
        detail: 'Mỗi lá ♥ = +1đ, Q♠ = +10đ (2 người) hoặc +13đ (3–4 người). Ai ăn trọn 100% lá phạt trong ván sẽ 🌙 Bắn Trăng: nhận 0đ và đẩy toàn bộ điểm phạt sang đối thủ!',
      },
    ],
    mobileControl: 'Chạm vào lá bài sáng hợp lệ trên quạt bài để đánh ra vòng; bấm 💡 Gợi ý để tránh ăn Q♠.',
    desktopControl: 'Click chọn lá hợp lệ theo chất đang dẫn, theo dõi biểu tượng Cơ đã mở và điểm phạt ở thanh trên.',
    tips: [
      'Hãy chủ động làm rỗng sớm 1 chất (ví dụ đánh hết ♦ hoặc ♣) để tạo khoảng trống xả ngay Q♠ và các lá Cơ cao sang đối thủ!',
      'Tránh cầm K♠ hoặc A♠ nếu chưa thấy Q♠ xuất hiện — hãy xả chúng thật sớm ngay khi có cơ hội hết chất.',
    ],
    winConditionBadge: 'Ít điểm phạt nhất',
  },

  spades: {
    gameId: 'spades',
    diagramKind: 'card_trick_solitaire',
    visualCaption: 'Đấu Thầu Bích (Spades): Dự đoán số vòng ăn (hoặc cược NIL 0đ) — Bích ♠ là Chất Chưởng tối thượng!',
    visualCallouts: [
      { badge: '🎯 Đấu Thầu (Bid)', caption: 'Đoán đúng số vòng thắng ăn Thầu × 10đ; thiếu thầu bị trừ nặng' },
      { badge: '🔥 NIL (0 Vòng)', caption: 'Cược thắng đúng 0 vòng ăn thưởng nóng +50đ (lỡ ăn 1 bị -50đ)' },
      { badge: '♠️ Bích Là Chưởng', caption: 'Hết chất được dùng ♠ chặt thắng vòng; mở Bích khi đã vỡ' },
    ],
    goal: 'Đấu thầu chính xác số vòng thắng rồi dùng chiến thuật chặt Bích (♠) hoàn thành thầu để chạm mốc điểm thắng trước đối thủ!',
    steps: [
      {
        icon: '🎯',
        title: 'Bước 1: Xem bài & Đấu Thầu (Bid)',
        detail: 'Đánh giá số lá Át/K và số lá Bích trên tay để chốt thầu số vòng bạn sẽ ăn — hoặc mạnh dạn chọn 🔥 NIL (0 vòng) để săn +50đ thưởng!',
      },
      {
        icon: '♠️',
        title: 'Bước 2: Đánh đúng chất & Chặt Bích',
        detail: 'Bắt buộc theo đúng chất người đi đầu nếu có. Khi hết chất, bạn có thể tung Bích ♠ (Chưởng) để chặt thắng vòng! Không mở vòng bằng ♠ trước khi Bích đã xuất hiện.',
      },
      {
        icon: '💰',
        title: 'Bước 3: Tính điểm Thầu & Vòng dư',
        detail: 'Đạt hoặc vượt thầu nhận Thầu × 10 + 1đ mỗi vòng dư; nếu thiếu thầu bị trừ nặng -Thầu × 10! Hoàn thành NIL ăn +50đ, hỏng NIL trừ -50đ.',
      },
      {
        icon: '🏆',
        title: 'Chạm mốc điểm vô địch',
        detail: 'Người đạt điểm mục tiêu trước hoặc giữ tổng điểm cao nhất sau đủ số ván sẽ giành chiến thắng chung cuộc!',
      },
    ],
    mobileControl: 'Chạm chọn con số Đấu Thầu (hoặc NIL 0) đầu ván, sau đó chạm lá hợp lệ để đánh từng vòng và bấm 💡 Gợi ý nếu cần.',
    desktopControl: 'Click chọn mức Bid/NIL và click đánh từng lá bài trên quạt tay, theo dõi số vòng ăn/thầu trực tiếp trên bảng.',
    tips: [
      'Đếm số lá Bích cao (A♠, K♠, Q♠) và các lá Át chất khác trước khi chốt thầu — thà thầu vừa tay để ăn chắc còn hơn thiếu 1 vòng bị âm điểm!',
      'Chỉ nên chọn 🔥 NIL (0 vòng) khi trên tay không có A♠/K♠ và rất ít lá A/K chất lẻ dễ bị ép ăn vòng ngoài ý muốn.',
    ],
    winConditionBadge: 'Hoàn thành Thầu & Cao điểm',
  },

  solitaireduel: {
    gameId: 'solitaireduel',
    diagramKind: 'card_trick_solitaire',
    visualCaption: 'Xếp Bài Klondike Tốc Độ (28 lá A→7): Đua cùng thế bài công bằng — Gom 4 Quỹ chất +15đ/lá & thưởng +100đ!',
    visualCallouts: [
      { badge: '4 Quỹ Chất A→7', caption: 'Xếp cùng chất tăng dần A → 2 → ... → 7 (+15đ mỗi lá)' },
      { badge: '5 Cột Xen Màu', caption: 'Xếp giảm dần xen kẽ Đỏ/Đen (6♥ lên 7♠); cột trống nhận 7' },
      { badge: '⚡ Lên Quỹ & +100đ', caption: 'Mở lá úp +10đ, phá đảo đủ 28/28 lá thưởng nóng +100đ!' },
    ],
    goal: 'Đua tốc độ trên cùng một thế bài 28 lá công bằng: xếp sạch toàn bộ lá lên 4 Quỹ chất A→7 để gom điểm cao hơn đối thủ trước khi hết giờ!',
    steps: [
      {
        icon: '🎴',
        title: 'Thế bài tốc độ 28 lá (A → 7)',
        detail: 'Gồm 5 cột bài (1+2+3+4+5 = 15 lá) và 13 lá Bộ Rút. Cả hai người chơi cùng giải đúng một bộ bài chia giống hệt nhau nên cực kỳ công bằng!',
      },
      {
        icon: '👆',
        title: 'Chạm 1 chạm xếp nhanh hoặc Lật Bộ Rút',
        detail: 'Chạm trực tiếp vào bất kỳ lá mở nào để tự xếp về Quỹ chất (cùng chất A→7) hoặc chuyển sang cột hợp lệ (giảm dần xen màu Đỏ/Đen; cột trống chỉ nhận lá 7).',
      },
      {
        icon: '⚡',
        title: 'Dùng ⚡ Lên Quỹ & 💡 Gợi ý bứt tốc',
        detail: 'Mỗi lá lên Quỹ cộng +15đ, mở mỗi lá bài úp cộng +10đ. Bấm ⚡ Lên Quỹ để đẩy nhanh các lá đủ điều kiện lên thẳng 4 Quỹ chất!',
      },
      {
        icon: '🏆',
        title: 'Phá đảo 28/28 lá (+100đ) hoặc Hết giờ',
        detail: 'Xếp xong toàn bộ 28 lá thưởng nóng +100đ! Khi hết đồng hồ hoặc cả hai bấm 🏁 Chốt Điểm, người điểm cao hơn chiến thắng!',
      },
    ],
    mobileControl: 'Chạm trực tiếp 1 chạm lên lá mở để tự xếp, chạm Bộ Rút lật lá mới, bấm ⚡ Lên Quỹ / 💡 Gợi ý / 🏁 Chốt Điểm.',
    desktopControl: 'Click 1 chạm vào lá cần di chuyển hoặc Bộ Rút, dùng nút ⚡ Lên Quỹ để rút ngắn thời gian hoàn thành.',
    tips: [
      'Ưu tiên di chuyển các cột có nhiều lá bài úp nhất trước — mở sớm lá úp vừa ăn +10đ vừa giải phóng các lá Át & 2 bị kẹt!',
      'Chỉ bấm 🏁 Chốt Điểm khi chắc chắn không còn nước mở lá úp hay đẩy thêm lá lên 4 Quỹ chất nào nữa.',
    ],
    winConditionBadge: 'Điểm cao nhất / Đủ 28 lá',
  },
};
