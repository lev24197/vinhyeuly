import type { GameRulesEntry } from './gameRulesTypes';

export type FolkCoupleGameId =
  // 10 Folk games
  | 'baucua'
  | 'taixiu'
  | 'snakesladders'
  | 'yahtzee'
  | 'rpsls'
  | 'domino'
  | 'farkle'
  | 'xocdia'
  | 'liarsdice'
  | 'vietriddles'
  // 17 Couple games
  | 'drawguess'
  | 'couplequiz'
  | 'memory'
  | 'noitu'
  | 'hangman'
  | 'game2048'
  | 'truthordare'
  | 'lovematch'
  | 'rhythmtap'
  | 'wordle'
  | 'mathduel'
  | 'lovestory'
  | 'thisorthat'
  | 'wordscramble'
  | 'colormatch'
  | 'typinglove'
  | 'lanternsky';

export const FOLK_COUPLE_GAME_RULES: Record<FolkCoupleGameId, GameRulesEntry> = {
  // =========================================================================
  // 10 FOLK GAMES (TRÒ CHƠI DÂN GIAN)
  // =========================================================================

  baucua: {
    gameId: 'baucua',
    diagramKind: 'folk_dice_bet',
    visualCaption:
      'Bàn 6 cửa linh vật Tết Việt Nam (Bầu, Cua, Tôm, Cá, Gà, Nai) kết hợp bát lắc 3 viên xúc xắc 3D nảy thật.',
    visualCallouts: [
      {
        badge: '6 Cửa Linh Vật',
        caption: 'Bầu, Cua, Tôm, Cá, Gà, Nai — chọn nhiều cửa cùng lúc trong giới hạn 500 xu/cửa.',
      },
      {
        badge: 'Lắc 3 Xúc Xắc 3D',
        caption: 'Chốt cược xong bấm Xóc Bát để 3 viên xúc xắc 3D tung và dừng ngẫu nhiên.',
      },
      {
        badge: 'Trúng 2-3 Con ×2 ×3',
        caption: 'Về 1 con ăn 1:1, về 2 con ăn gấp đôi (×2), nổ 3 con giống nhau ăn gấp ba (×3)!',
      },
    ],
    goal: 'Khởi đầu với 1.000 xu, đặt cược khéo léo vào 6 linh vật để gom thật nhiều xu nhất so với người thương hoặc cả nhóm 2–4 người.',
    steps: [
      {
        icon: '💰',
        title: 'Chọn mệnh giá chip cược',
        detail:
          'Chọn phỉnh 20, 50, 100 hoặc 200 xu rồi chạm vào các ô Bầu, Cua, Tôm, Cá, Gà, Nai bạn dự đoán sẽ nổ.',
      },
      {
        icon: '✅',
        title: 'Khóa cược & Xóc Bát 3D',
        detail:
          'Bấm sẵn sàng sau khi đặt xong (hoặc dùng nút Đặt Lại / Xóa Cược). Khi mọi người chốt, 3 viên xúc xắc 3D sẽ lắc trong bát.',
      },
      {
        icon: '🎉',
        title: 'Mở bát & nhận thưởng nhân hệ số',
        detail:
          'Linh vật bạn đặt xuất hiện bao nhiêu mặt trên 3 viên xúc xắc thì nhận thưởng bấy nhiêu lần tiền cược (×1, ×2 hoặc ×3) cộng hoàn vốn.',
      },
    ],
    mobileControl:
      'Chạm chọn chip (20–200 xu), chạm trực tiếp vào ô linh vật để đặt, bấm Xóc Bát để tung 3 xúc xắc 3D.',
    desktopControl:
      'Click chọn mệnh giá chip rồi click từng ô linh vật trên bàn; bấm nút Xóc Bát hoặc Escape để đóng bảng phụ.',
    tips: [
      'Chia vốn rải đều 2–3 cửa thay vì dồn hết một ô để giữ nhịp thắng ổn định và tăng cơ hội chạm thưởng ×2.',
      'Nếu đang dẫn đầu số xu, giảm mệnh giá về 20–50 xu để bảo toàn cách biệt an toàn trước lượt quyết định.',
    ],
    winConditionBadge: 'Nhiều xu nhất bàn Tết',
  },

  taixiu: {
    gameId: 'taixiu',
    diagramKind: 'folk_dice_bet',
    visualCaption:
      'Bàn cược 5 cửa Tài/Xỉu Hoàng Gia với 3 viên xúc xắc 3D tính tổng từ 3 đến 18 điểm.',
    visualCallouts: [
      {
        badge: 'Xỉu 4–10 • Tài 11–17',
        caption: 'Hai cửa chính dễ chơi nhất với tỷ lệ trả thưởng 1:1 khi không ra Bộ Ba.',
      },
      {
        badge: 'Chẵn / Lẻ (×1)',
        caption: 'Đoán tổng 3 viên xúc xắc là số chẵn hay số lẻ — có thể kết hợp kèm Tài/Xỉu.',
      },
      {
        badge: 'Bộ Ba Đồng Nhất ×10',
        caption: 'Ba viên ra cùng một mặt (1-1-1 đến 6-6-6) thắng đậm gấp 10 lần tiền cược!',
      },
    ],
    goal: 'Dự đoán tổng điểm hoặc tính chẵn lẻ của 3 viên xúc xắc 3D từ quỹ 1.000 xu ban đầu để vươn lên đứng đầu bảng giàu nhất.',
    steps: [
      {
        icon: '🎲',
        title: 'Chọn phỉnh & đặt cửa',
        detail:
          'Chọn chip 20, 50, 100 hoặc 200 xu rồi đặt vào Tài (11–17), Xỉu (4–10), Chẵn, Lẻ hoặc Bộ Ba Đồng Nhất (tối đa 500 xu/cửa).',
      },
      {
        icon: '🔥',
        title: 'Xóc 3 viên xúc xắc 3D',
        detail:
          'Chốt cược để bát 3D tung 3 viên xúc xắc và cộng tổng điểm ngay trên bàn Hoàng Gia.',
      },
      {
        icon: '🏆',
        title: 'So cầu & ăn thưởng',
        detail:
          'Đúng Tài/Xỉu hoặc Chẵn/Lẻ nhận thưởng ×1; nổ Bộ Ba Đồng Nhất ăn ngay ×10 (lưu ý: ra Bộ Ba thì cửa Tài/Xỉu thua).',
      },
    ],
    mobileControl:
      'Chạm chọn chip cược ở thanh dưới rồi chạm thẳng các ô Tài, Xỉu, Chẵn, Lẻ hoặc Bộ Ba; bấm Lắc Xúc Xắc.',
    desktopControl:
      'Click chọn mệnh giá chip và click vào cửa cược mong muốn; nhấn Escape để đóng hộp thoại luật hoặc trò chuyện.',
    tips: [
      'Cửa Bộ Ba có tỷ lệ ăn ×10 nhưng xác suất chỉ 1/36 — hãy chỉ lót nhẹ 20 xu kèm cửa chính Tài/Xỉu.',
      'Kết hợp 1 cửa Tài/Xỉu cùng 1 cửa Chẵn/Lẻ cùng mức tiền nhỏ giúp tạo thế cân bằng ít biến động.',
    ],
    winConditionBadge: 'Vua Xu Hoàng Gia',
  },

  snakesladders: {
    gameId: 'snakesladders',
    diagramKind: 'folk_path_stones',
    visualCaption:
      'Bàn cờ hẹn hò 100 ô uốn lượn với 8 Thang Tình Yêu giúp bay vọt và 8 Rắn Hờn Dỗi kéo tụt bậc.',
    visualCallouts: [
      {
        badge: '8 Thang Tình Yêu',
        caption: 'Đáp đúng chân thang (ô 4, 13, 33, 42, 50, 62, 74...) để leo vọt hàng chục ô!',
      },
      {
        badge: '8 Rắn Hờn Dỗi',
        caption: 'Chạm đầu rắn sẽ trượt ngược xuống đuôi — kịch tính đảo ngược đến tận ô 99.',
      },
      {
        badge: 'Bật Lùi Ô 100',
        caption: 'Phải tung vừa khít số bước vào ô 100; tung dư điểm sẽ bật lùi ngược lại đúng số dư.',
      },
    ],
    goal: 'Luân phiên tung xúc xắc 3D đưa quân cờ của bạn từ ô xuất phát leo qua 100 ô hẹn hò để chạm chính xác ô 100 đầu tiên.',
    steps: [
      {
        icon: '🎲',
        title: 'Tung xúc xắc 3D theo lượt',
        detail:
          'Đến lượt mình, bấm nút Tung Xúc Xắc để viên 3D lăn ra số bước từ 1 đến 6 và quân cờ tự động nhảy từng ô.',
      },
      {
        icon: '🚀',
        title: 'Leo Thang hoặc né Rắn',
        detail:
          'Nếu dừng đúng chân Thang Tình Yêu, bạn leo thẳng lên đầu thang; nếu rơi trúng đầu Rắn, bạn bị trượt xuống đuôi rắn.',
      },
      {
        icon: '👑',
        title: 'Chạm khít ô 100 để về đích',
        detail:
          'Khi sát đích (ô 95–99), nếu số xúc xắc vượt quá 100, quân cờ sẽ dội ngược lại số bước thừa — người chạm đúng 100 trước thắng!',
      },
    ],
    mobileControl:
      'Chạm nút Tung Xúc Xắc lớn khi đến lượt; vuốt nhẹ hoặc quan sát toàn bàn 100 ô ngay trên màn hình ngang.',
    desktopControl:
      'Click nút Tung Xúc Xắc ở bảng điều khiển bên phải; nhấn Escape để đóng bảng luật chơi hoặc chat.',
    tips: [
      'Ghi nhớ các mốc thang lớn ở giữa bàn (ô 13→46, 42→63, 74→92) để hò reo cổ vũ hoặc trêu người thương đúng lúc.',
      'Đừng vội bỏ cuộc khi bị tụt ở đoạn cuối — luật bật lùi ô 100 thường tạo cơ hội lội ngược dòng cực bất ngờ!',
    ],
    winConditionBadge: 'Chạm đúng ô 100 trước',
  },

  yahtzee: {
    gameId: 'yahtzee',
    diagramKind: 'folk_dice_bet',
    visualCaption:
      '5 viên xúc xắc 3D với tối đa 3 lần đổ mỗi lượt và bảng điểm 13 hạng mục Thượng/Hạ kèm thưởng +35đ.',
    visualCallouts: [
      {
        badge: 'Giữ & Đổ Lại 3 Lần',
        caption: 'Mỗi lượt được đổ tối đa 3 lần — chạm vào viên đẹp để khóa giữ lại và tung tiếp các viên còn lại.',
      },
      {
        badge: 'Thưởng Phần Trên +35đ',
        caption: 'Tổng 6 ô mặt 1 đến 6 đạt từ 63 điểm trở lên sẽ mở khóa ngay thưởng nóng +35 điểm!',
      },
      {
        badge: 'Yahtzee 5 Giống = 50đ',
        caption: '5 viên cùng một mặt ghi ngay 50 điểm tối đa; Sảnh Lớn 40đ, Cù Lũ 25đ.',
      },
    ],
    goal: 'Hoàn thành đủ 13 hạng mục trên bảng điểm Yahtzee sau 13 lượt để đạt tổng điểm cao nhất bàn (2–4 người).',
    steps: [
      {
        icon: '🎲',
        title: 'Đổ 5 viên xúc xắc lần đầu',
        detail:
          'Bấm Tung Xúc Xắc để lăn cả 5 viên 3D. Xem nhanh các bộ tiềm năng như 3/4 giống nhau, Cù Lũ hay Sảnh.',
      },
      {
        icon: '🔒',
        title: 'Khóa viên đẹp & đổ thêm tối đa 2 lần',
        detail:
          'Chạm vào các viên muốn giữ (hiện viền khóa) rồi bấm Đổ Lại cho các viên còn lại để săn bộ điểm cao hơn.',
      },
      {
        icon: '📋',
        title: 'Ghi điểm vào 1 trong 13 hạng mục',
        detail:
          'Chọn 1 ô trống trên bảng điểm (mỗi ô chỉ ghi duy nhất 1 lần). Hệ thống hiển thị sẵn điểm dự kiến của từng ô.',
      },
      {
        icon: '🏆',
        title: 'Cộng thưởng Phần Trên & phân định',
        detail:
          'Sau 13 lượt khi mọi ô đều đã điền, ai có tổng điểm (gồm cả thưởng +35đ nếu Phần Trên >= 63) cao nhất sẽ thắng.',
      },
    ],
    mobileControl:
      'Chạm nút Tung Xúc Xắc, chạm từng viên xúc xắc để Giữ/Bỏ giữ, rồi chạm thẳng dòng hạng mục muốn ghi điểm.',
    desktopControl:
      'Click nút Tung Xúc Xắc, click vào từng viên để khóa/mở khóa và click dòng hạng mục trên bảng điểm để chốt lượt.',
    tips: [
      'Ưu tiên đạt trung bình 3 viên giống nhau ở các mặt 4, 5, 6 để chắc chắn chạm mốc 63 điểm lấy thưởng +35đ Phần Trên.',
      'Giữ ô Cơ Hội (Chance) làm phao cứu sinh cho những lượt đổ ra toàn mặt cao nhưng không ghép được bộ nào.',
    ],
    winConditionBadge: 'Cao điểm nhất sau 13 lượt',
  },

  rpsls: {
    gameId: 'rpsls',
    diagramKind: 'couple_romance_choice',
    visualCaption:
      'Đấu trường tâm lý Kéo Búa Bao 3 cửa cổ điển hoặc 5 nguyên tố (Kéo, Búa, Bao, Thằn Lằn, Spock) kèm câu đòn gió đánh lạc hướng.',
    visualCallouts: [
      {
        badge: '3 Cửa & 5 Nguyên Tố',
        caption: 'Chọn chế độ Cổ Điển (3 cửa) hoặc Siêu Cấp (5 nguyên tố với 10 cặp khắc chế cân não).',
      },
      {
        badge: 'Tung Hỏa Mù Tâm Lý',
        caption: 'Gửi nhanh câu thoại chọc ghẹo trước khi ra chiêu để đánh lừa suy đoán của đối phương.',
      },
      {
        badge: 'Chạm 3 Thắng (BO5)',
        caption: 'Hai bên chọn kín rồi đồng loạt lật bài — ai thắng đủ 3 ván trước sẽ đăng quang!',
      },
    ],
    goal: 'Đọc vị tâm lý đối phương để ra cửa khắc chế, giành đủ số ván thắng mục tiêu (mặc định 3 điểm) trước.',
    steps: [
      {
        icon: '🎭',
        title: 'Gửi câu đòn gió (tùy chọn)',
        detail:
          'Bấm chọn 1 câu thoại trêu chọc như "Anh ra Búa đó" để tung hỏa mù trước khi đối phương khóa lựa chọn.',
      },
      {
        icon: '✊',
        title: 'Chọn bí mật chiêu thức của bạn',
        detail:
          'Chọn Kéo, Búa, Bao (hoặc thêm Thằn Lằn, Spock ở chế độ 5 nguyên tố). Lựa chọn được giữ kín cho tới khi cả hai chốt.',
      },
      {
        icon: '⚡',
        title: 'Lật chiêu & tính điểm khắc chế',
        detail:
          'Ở chế độ 5 nguyên tố, mỗi cửa thắng 2 cửa và thua 2 cửa (VD: Thằn Lằn ăn Bao & hạ Spock; Spock đập Kéo & hóa hơi Búa).',
      },
    ],
    mobileControl:
      'Chạm vào thẻ chiêu thức muốn ra để khóa lượt; chạm các nút câu đòn gió phía trên để gửi tín hiệu tâm lý.',
    desktopControl:
      'Click chọn thẻ chiêu thức hoặc nhấn Space / Enter để xác nhận vòng tiếp theo sau khi lật kết quả.',
    tips: [
      'Người chơi thường có xu hướng đổi sang cửa vừa đánh bại họ ở ván trước — hãy đón đầu phản xạ đó!',
      'Ở chế độ 5 nguyên tố, Spock và Thằn Lằn thường ít bị đề phòng ở lượt đầu tiên — dùng làm đòn phủ đầu cực hiệu quả.',
    ],
    winConditionBadge: 'Chạm 3 ván thắng trước',
  },

  domino: {
    gameId: 'domino',
    diagramKind: 'folk_path_stones',
    visualCaption:
      'Bàn cờ xanh cổ điển với bộ 28 quân Domino (0–6 chấm), ghép khớp 2 đầu trái/phải của chuỗi bài và kho bốc quân.',
    visualCallouts: [
      {
        badge: '28 Quân • Chia 7 Lá',
        caption: 'Mỗi người khởi đầu 7 quân Domino, 14 quân còn lại nằm trong kho bốc khi hết nước đi.',
      },
      {
        badge: 'Khớp Đầu Trái / Phải',
        caption: 'Đặt quân có số chấm trùng khớp với đầu Trái hoặc đầu Phải hiện tại của chuỗi trên bàn.',
      },
      {
        badge: 'Hết Bài Hoặc Khóa Bàn',
        caption: 'Hết quân trên tay trước thắng ngay; nếu cả hai bị khóa, người có tổng số chấm trên tay nhỏ hơn thắng!',
      },
    ],
    goal: 'Ghép hết 7 quân Domino trên tay xuống chuỗi bàn trước đối thủ, hoặc ép khóa bàn khi bạn cầm tổng số chấm thấp hơn.',
    steps: [
      {
        icon: '🎯',
        title: 'Chọn quân hợp lệ trên tay',
        detail:
          'Mỗi lượt, các quân có đầu chấm trùng với đầu Trái hoặc Phải trên bàn sẽ sáng lên để bạn dễ nhận diện.',
      },
      {
        icon: '🔄',
        title: 'Đặt vào đầu Trái hoặc Phải',
        detail:
          'Chạm quân muốn đánh rồi chọn đầu Trái hay đầu Phải (nếu quân khớp được cả hai đầu, bạn toàn quyền chọn đầu có lợi nhất).',
      },
      {
        icon: '📥',
        title: 'Bốc kho khi không có quân khớp',
        detail:
          'Nếu không có quân hợp lệ, bấm Bốc Quân từ kho đến khi rút được quân đánh được hoặc nhường lượt khi kho đã hết.',
      },
      {
        icon: '🏆',
        title: 'Về nhất hoặc đếm chấm khóa bàn',
        detail:
          'Người hết bài đầu tiên thắng ngay. Nếu cả hai đều bí nước (khóa bàn), ai còn tổng chấm trên tay ít hơn sẽ thắng.',
      },
    ],
    mobileControl:
      'Chạm quân Domino sáng viền trên tay; nếu khớp được cả 2 đầu, chạm chọn nút Đầu Trái hoặc Đầu Phải.',
    desktopControl:
      'Click quân hợp lệ ở khay bài dưới cùng, rồi click vào vị trí đầu Trái/Phải phát sáng trên bàn xanh.',
    tips: [
      'Ưu tiên xả sớm các quân đôi nặng điểm như [6|6], [5|5] để tránh bị ôm điểm cao nếu trận đấu rơi vào thế khóa bàn.',
      'Quan sát số chấm khiến đối thủ phải bốc kho, rồi cố tình giữ đầu chuỗi ở con số đó để ép đối phương bốc tiếp.',
    ],
    winConditionBadge: 'Hết quân hoặc ít chấm nhất',
  },

  farkle: {
    gameId: 'farkle',
    diagramKind: 'folk_dice_bet',
    visualCaption:
      'Đổ 6 viên xí ngầu săn tổ hợp điểm (1=100đ, 5=50đ, Bộ Ba, Sảnh 1-6) — quyết định Cất Điểm an toàn hay Tham Lam đổ tiếp để kích hoạt Hot Dice.',
    visualCallouts: [
      {
        badge: 'Mục Tiêu 3.000 Điểm',
        caption: 'Tích lũy điểm ngân hàng qua các lượt để chạm mốc 3.000đ đầu tiên và giành chiến thắng.',
      },
      {
        badge: 'Hot Dice — Đổ Lại 6 Viên',
        caption: 'Khi cả 6 viên đều ghi điểm, bạn được tung lại nguyên 6 viên mới mà vẫn giữ trọn điểm tạm!',
      },
      {
        badge: 'Farkle Mất Trắng Lượt',
        caption: 'Đổ ra không có viên 1, 5 hay bộ ăn điểm nào sẽ bị Farkle và mất sạch điểm tạm trong lượt đó.',
      },
    ],
    goal: 'Cân bằng giữa sự liều lĩnh và an toàn với 6 viên xí ngầu để chạm mốc 3.000 điểm ngân hàng trước đối thủ.',
    steps: [
      {
        icon: '🎲',
        title: 'Tung 6 viên xí ngầu',
        detail:
          'Bấm Tung Xí Ngầu. Các mặt ghi điểm gồm: lẻ mặt 1 (100đ), lẻ mặt 5 (50đ), Bộ 3 (1-1-1 = 1.000đ, N-N-N = N×100đ), 3 Đôi hoặc Sảnh 1–6 (1.500đ), 6 Giống (3.000đ).',
      },
      {
        icon: '✨',
        title: 'Chọn ít nhất 1 bộ ghi điểm',
        detail:
          'Chạm vào các viên tạo điểm hợp lệ (hoặc dùng nút Chọn Tối Ưu) để cộng vào Quỹ Tạm của lượt hiện tại.',
      },
      {
        icon: '🔥',
        title: 'Cất Điểm an toàn hay Đổ Tiếp?',
        detail:
          'Bấm Cất Điểm để khóa chắc điểm tạm vào tổng điểm, hoặc bấm Đổ Tiếp các viên còn lại. Nếu cả 6 viên đều ăn điểm, kích hoạt Hot Dice tung lại đủ 6 viên!',
      },
    ],
    mobileControl:
      'Chạm từng viên xí ngầu để giữ điểm, rồi chạm Đổ Tiếp hoặc Cất Điểm ngay trên thanh thao tác lớn.',
    desktopControl:
      'Click chọn viên giữ điểm; nhấn R / Space để tung lại, B để Cất Điểm, hoặc H để chọn nhanh tổ hợp tối ưu.',
    tips: [
      'Khi chỉ còn 1–2 viên chưa khóa mà điểm tạm đã từ 400đ trở lên, xác suất Farkle rất cao — hãy Cất Điểm ngay!',
      'Đôi khi chỉ giữ duy nhất 1 viên mặt 1 (100đ) và tung lại 5 viên còn lại sẽ cho tỷ lệ nổ Bộ Ba hoặc Hot Dice cao hơn nhiều.',
    ],
    winConditionBadge: 'Chạm 3.000 điểm trước',
  },

  xocdia: {
    gameId: 'xocdia',
    diagramKind: 'folk_dice_bet',
    visualCaption:
      'Đĩa sứ dân gian ngày Xuân với 4 đồng vị hai mặt Đỏ/Trắng cùng 6 cửa cược Chẵn, Lẻ (1:1), Tam Tài (×3) và Tứ Tử (×12).',
    visualCallouts: [
      {
        badge: 'Chẵn / Lẻ (1:1)',
        caption: 'Chẵn gồm 4 Đỏ, 4 Trắng hoặc 2 Đỏ 2 Trắng; Lẻ gồm 3 Đỏ 1 Trắng hoặc 3 Trắng 1 Đỏ.',
      },
      {
        badge: '3 Đỏ / 3 Trắng (×3)',
        caption: 'Đặt trúng cửa Tam Tài 3 Đỏ hoặc 3 Trắng nhân ngay gấp 3 lần tiền cược!',
      },
      {
        badge: 'Tứ Tử 4 Đỏ / 4 Trắng ×12',
        caption: 'Cửa ăn đậm nhất bàn: cả 4 đồng vị cùng màu thưởng khổng lồ ×12 (mặc định 8 ván).',
      },
    ],
    goal: 'Khởi đầu với 1.000 xu qua 8 ván Xóc Đĩa Tết, đọc cầu và phân bổ phỉnh thông minh để sở hữu số xu cao nhất khi hết trận.',
    steps: [
      {
        icon: '💰',
        title: 'Chọn phỉnh & rải cửa cược',
        detail:
          'Chọn chip 50, 100, 250 hoặc 500 xu rồi đặt vào Chẵn, Lẻ, 3 Đỏ, 3 Trắng, 4 Đỏ hoặc 4 Trắng (cạn vốn sẽ được tiếp tế +100 xu mỗi ván).',
      },
      {
        icon: '🔴',
        title: 'Chốt cược & Xóc Đĩa mở bát',
        detail:
          'Khi cả hai sẵn sàng, bát úp xóc đều 4 đồng vị Đỏ/Trắng rồi mở bát công bố kết quả ngay giữa bàn.',
      },
      {
        icon: '🎊',
        title: 'Nhận thưởng theo hệ số cửa',
        detail:
          'Chẵn/Lẻ trả 1:1, 3 Đỏ/3 Trắng trả ×3 và Tứ Tử 4 Đỏ/4 Trắng trả ×12. Hết 8 ván, ai nhiều xu hơn là người chiến thắng!',
      },
    ],
    mobileControl:
      'Chạm chọn chip (50–500 xu) và chạm vào ô cửa trên bàn; bấm Xóc Bát để mở 4 đồng vị.',
    desktopControl:
      'Click chọn mệnh giá chip và click vào từng ô cửa; nhấn Space hoặc Enter để mở bát / sang ván kế tiếp.',
    tips: [
      'Cửa Chẵn/Lẻ có xác suất cân bằng 50/50 — dùng làm trụ cột giữ vốn, chỉ trích 50 xu săn cửa ×3 hoặc ×12 khi đang dẫn điểm.',
      'Ở ván thứ 7 và 8, hãy nhìn số xu chênh lệch với đối thủ để quyết định đánh chắc 1:1 bảo toàn ngôi đầu hay dốc lực bắt cửa ×3 lật kèo.',
    ],
    winConditionBadge: 'Nhiều xu nhất sau 8 ván',
  },

  liarsdice: {
    gameId: 'liarsdice',
    diagramKind: 'folk_dice_bet',
    visualCaption:
      'Trò chơi lật tẩy cân não (Perudo 2–4 người): mỗi người giấu 4 viên xúc xắc trong cốc, nâng mức cược hoặc hô Nói Dối để mở toàn bộ cốc.',
    visualCallouts: [
      {
        badge: 'Mặt 1★ Đa Năng (Wild)',
        caption: 'Mọi viên xúc xắc mặt 1★ đều được tính là mặt vạn năng — cộng dồn cho bất kỳ mặt 2–6 nào đang cược!',
      },
      {
        badge: 'Nâng Mức Cược Cao Hơn',
        caption: 'Lượt sau phải tăng số lượng viên, hoặc giữ nguyên số lượng nhưng tăng mặt xúc xắc (2→6).',
      },
      {
        badge: 'Lật Tẩy! Mất 1 Viên',
        caption: 'Hô Lật Tẩy để mở tất cả cốc: nếu thực tế ít hơn lời cược, người cược mất 1 viên; ngược lại người bắt bẻ mất 1 viên!',
      },
    ],
    goal: 'Bảo vệ số xúc xắc trong cốc của bạn bằng chiến thuật nâng cược và lật tẩy chuẩn xác để trở thành người cuối cùng còn xúc xắc trên bàn.',
    steps: [
      {
        icon: '👀',
        title: 'Soi kín cốc xúc xắc của mình',
        detail:
          'Mỗi người bắt đầu với 4 viên xúc xắc giấu kín (mặt 1★ là mặt đa năng). Đếm nhanh bạn đang có bao nhiêu viên từng mặt cộng thêm mặt 1★.',
      },
      {
        icon: '🗣️',
        title: 'Đưa ra hoặc nâng mức cược',
        detail:
          'Người đến lượt tuyên bố tổng số viên của 1 mặt (từ 2 đến 6) trên TOÀN BÀN (VD: "5 viên mặt 4"). Lượt tiếp theo phải nâng số lượng hoặc nâng mặt cao hơn.',
      },
      {
        icon: '⚡',
        title: 'Hô Lật Tẩy khi nghi đối thủ nói phét',
        detail:
          'Thay vì nâng cược, bạn có thể bấm Lật Tẩy! Tất cả cốc sẽ mở ra để đếm số viên đúng mặt cộng mặt 1★.',
      },
      {
        icon: '👑',
        title: 'Loại dần xúc xắc đến người sống sót cuối',
        detail:
          'Người thua pha Lật Tẩy mất 1 viên xúc xắc. Mất hết xúc xắc sẽ bị loại — người trụ lại cuối cùng thắng cuộc!',
      },
    ],
    mobileControl:
      'Chạm nút tăng/giảm Số Lượng và chọn Mặt 2–6 rồi bấm Đặt Cược; hoặc chạm nút Lật Tẩy nổi bật để mở cốc.',
    desktopControl:
      'Click chọn Số Lượng & Mặt (hoặc phím mũi tên Trái/Phải), nhấn Enter để chốt cược, R/Space để qua vòng mới.',
    tips: [
      'Với quy tắc mặt 1★ đa năng, trung bình cứ 3 viên xúc xắc trên bàn sẽ có khoảng 1 viên khớp với mặt bạn cần — hãy lấy mốc 1/3 tổng số viên trên bàn để định giá!',
      'Thỉnh thoảng cược mạnh vào mặt bạn thực sự cầm nhiều viên 1★ để dụ đối thủ vội vàng bấm Lật Tẩy và tự mất xúc xắc.',
    ],
    winConditionBadge: 'Người cuối còn xúc xắc',
  },

  vietriddles: {
    gameId: 'vietriddles',
    diagramKind: 'couple_word_chain',
    visualCaption:
      '120 câu đố vui dân gian Việt Nam 4 chủ đề (Dân gian, Ẩm thực, Động vật, Mẹo vui) kèm trắc nghiệm 4 đáp án và quyền trợ giúp 50/50.',
    visualCallouts: [
      {
        badge: '120 Câu Đố Việt Nam',
        caption: 'Tuyển chọn từ kho tàng ca dao tục ngữ, đố mẹo thông minh đến ẩm thực & động vật quê hương.',
      },
      {
        badge: 'Trợ Giúp 50/50 (-20đ)',
        caption: 'Loại bỏ ngay 2 đáp án sai chỉ với 20 điểm khi gặp câu đố mẹo hóc búa.',
      },
      {
        badge: 'Chuỗi Đúng +25đ/Vòng',
        caption: 'Trả lời đúng liên tiếp cộng dồn thưởng chuỗi (+25đ mỗi bậc) sau 8 vòng đấu trí!',
      },
    ],
    goal: 'Giải chính xác các câu đố dân gian Việt Nam nhanh và duy trì chuỗi trả lời đúng dài nhất qua 8 vòng để giành điểm cao nhất.',
    steps: [
      {
        icon: '📖',
        title: 'Đọc kỹ câu đố dân gian',
        detail:
          'Mỗi vòng hiển thị 1 câu đố vần điệu hoặc đố mẹo kèm 4 phương án A, B, C, D để cả hai người chơi cùng chọn kín.',
      },
      {
        icon: '💡',
        title: 'Dùng trợ giúp 50/50 nếu phân vân',
        detail:
          'Bấm nút 50/50 để gạch bỏ 2 đáp án sai (trừ 20đ vào thưởng vòng này) giúp nâng tỷ lệ đúng lên 50%.',
      },
      {
        icon: '🏆',
        title: 'Mở lời giải & cộng thưởng chuỗi',
        detail:
          'Đáp đúng nhận 100đ cơ bản cộng thưởng chuỗi (+25đ mỗi câu đúng liên tiếp) kèm phần giải thích thú vị của câu đố.',
      },
    ],
    mobileControl:
      'Chạm thẳng vào 1 trong 4 thẻ đáp án A/B/C/D; chạm nút 50/50 ở góc trên câu hỏi khi cần loại trừ.',
    desktopControl:
      'Click đáp án hoặc nhấn nhanh phím 1–4 (hoặc A/B/C/D); nhấn phím H để dùng trợ giúp 50/50, Escape để đóng bảng luật.',
    tips: [
      'Với câu đố dân gian Việt Nam, chú ý ẩn dụ hình ảnh quen thuộc như cái nón lá, cây chuối, hạt gạo hay con cua.',
      'Nếu đang giữ chuỗi đúng từ 3 câu trở lên, đừng ngại chi 20đ cho 50/50 — giữ chuỗi sẽ lời hơn nhiều so với bị đứt mạch!',
    ],
    winConditionBadge: 'Tổng điểm cao nhất (8 vòng)',
  },

  // =========================================================================
  // 17 COUPLE GAMES (TRÒ CHƠI CẶP ĐÔI)
  // =========================================================================

  drawguess: {
    gameId: 'drawguess',
    diagramKind: 'couple_draw_guess',
    visualCaption:
      'Bảng vẽ trực tuyến với 280 chủ đề tiếng Việt chia 5 bộ; người vẽ chọn 1 trong 3 từ và người đoán gõ đáp án không cần dấu.',
    visualCallouts: [
      {
        badge: '280 Chủ Đề Việt Nam',
        caption: 'Từ Phở bò, Đà Lạt, Hẹn hò đến thú cưng dễ thương — chọn 1 trong 3 từ mỗi lượt vẽ.',
      },
      {
        badge: 'Đoán Không Cần Dấu',
        caption: 'Gõ "pho bo" vẫn khớp "Phở bò", "da lat" khớp "Đà Lạt", có báo "Gần đúng!" khi lệch <= 2 ký tự.',
      },
      {
        badge: 'Đoán Nhanh 100–250đ',
        caption: 'Đoán càng sớm điểm càng cao (100–250đ), người vẽ cũng nhận thêm +80đ mỗi người đoán trúng!',
      },
    ],
    goal: 'Luân phiên vẽ minh họa và đoán đúng từ khóa bí mật trong 75 giây qua 3 vòng để ghi tổng điểm cao nhất (2–4 người).',
    steps: [
      {
        icon: '🎨',
        title: 'Người vẽ chọn 1 trong 3 từ khóa',
        detail:
          'Khi đến lượt vẽ, chọn 1 trong 3 từ gợi ý hiển thị trên bảng. Các người chơi khác chỉ thấy số ô trống dạng "_ _ _".',
      },
      {
        icon: '✏️',
        title: 'Vẽ gợi ý bằng bảng màu & cọ',
        detail:
          'Dùng 10 màu, 3 cỡ cọ, Cục Tẩy, Hoàn Tác hoặc nút Gợi Ý Chữ (mở dần tối đa 40% số chữ cái) để đồng đội dễ hình dung.',
      },
      {
        icon: '💬',
        title: 'Người đoán nhập đáp án liên tục',
        detail:
          'Gõ đáp án tiếng Việt (có dấu hoặc không dấu đều hợp lệ). Nếu gần đúng, khung chat sẽ báo màu vàng để bạn chỉnh lại ngay!',
      },
      {
        icon: '🏆',
        title: 'Tính điểm tốc độ & đổi lượt vẽ',
        detail:
          'Đoán càng nhanh càng được nhiều điểm (tới 250đ). Hết 3 vòng đầy đủ, ai nhiều điểm nhất sẽ vô địch!',
      },
    ],
    mobileControl:
      'Kéo ngón tay trực tiếp trên khung vẽ (hỗ trợ mượt không bị cuộn trang); người đoán chạm ô nhập chữ bên phải để gửi đáp án.',
    desktopControl:
      'Giữ chuột trái vẽ trên canvas, click chọn màu/cỡ cọ ở thanh công cụ dưới; gõ đáp án và nhấn Enter để gửi.',
    tips: [
      'Đừng vẽ tiểu tiết ngay từ đầu — hãy phác thảo hình dáng đặc trưng nhất trong 10 giây đầu để đối phương nhận ra sớm và lấy tối đa điểm.',
      'Khi gặp từ ghép 2–3 chữ, vẽ từng hình rời nhau kèm dấu "+" hoặc mũi tên giúp người thương đoán trúng trong chớp mắt!',
    ],
    winConditionBadge: 'Cao điểm nhất sau 3 vòng',
  },

  couplequiz: {
    gameId: 'couplequiz',
    diagramKind: 'couple_romance_choice',
    visualCaption:
      '160 câu hỏi trắc nghiệm cặp đôi chia 4 chủ đề (Ăn uống, Thói quen, Du lịch, Tình huống vui) đo độ ăn ý % giữa hai bạn.',
    visualCallouts: [
      {
        badge: '160 Câu Hỏi Cặp Đôi',
        caption: '4 bộ chủ đề gần gũi giúp khám phá gu ăn uống, thói quen sống và ước mơ chung của hai đứa.',
      },
      {
        badge: 'Trùng Đáp Án +100đ',
        caption: 'Hai bạn chọn cùng một phương án sẽ cộng 100đ cộng thêm thưởng chuỗi +25đ mỗi câu khớp liên tiếp!',
      },
      {
        badge: 'Xếp Hạng Độ Tâm Giao',
        caption: 'Tổng kết 10 câu cho ra điểm % Hiểu Nhau cùng danh hiệu cặp đôi cực đáng yêu.',
      },
    ],
    goal: 'Cùng nhau trả lời kín 10 câu hỏi cặp đôi để đạt tỷ lệ trùng khớp % cao nhất và mở khóa danh hiệu Tâm Giao.',
    steps: [
      {
        icon: '💖',
        title: 'Đọc câu hỏi & 4 lựa chọn',
        detail:
          'Mỗi câu hỏi xoay quanh sở thích, thói quen hẹn hò hoặc tình huống hài hước của cặp đôi.',
      },
      {
        icon: '🔒',
        title: 'Chọn kín phương án của mình',
        detail:
          'Cả hai đồng thời bấm chọn 1 trong 4 đáp án mà không thấy lựa chọn của đối phương trước khi khóa.',
      },
      {
        icon: '🎉',
        title: 'Lật kết quả & tính chuỗi đồng điệu',
        detail:
          'Khi cả hai chọn xong, đáp án cùng mở ra: chọn giống nhau nhận +100đ và tích chuỗi ăn ý (+25đ mỗi bậc)!',
      },
    ],
    mobileControl:
      'Chạm vào 1 trong 4 thẻ đáp án lớn trên màn hình; bấm nút Câu Tiếp Theo để chuyển vòng mượt mà.',
    desktopControl:
      'Click vào thẻ đáp án muốn chọn; dùng nút điều hướng hoặc phím Escape để mở/đóng bảng luật chơi.',
    tips: [
      'Hãy chọn thật lòng theo bản năng thay vì cố đoán quá sâu — những câu trả lời bất ngờ mới tạo nên tiếng cười sảng khoái nhất!',
      'Dùng khung chat bên cạnh để tranh luận vui sau mỗi câu lệch pha — đây là gia vị tuyệt vời của buổi hẹn hò online.',
    ],
    winConditionBadge: 'Đạt % Tâm Đầu Ý Hợp cao nhất',
  },

  memory: {
    gameId: 'memory',
    diagramKind: 'board_puzzle_grid',
    visualCaption:
      'Bàn thẻ ký ức 6×4 (12 cặp) hoặc chế độ Khó 6×5 (15 cặp) với biểu tượng du lịch & hẹn hò Việt Nam rực rỡ.',
    visualCallouts: [
      {
        badge: 'Lưới 6×4 & 6×5',
        caption: '12 cặp (chế độ Thường) hoặc 15 cặp (chế độ Khó) mang hình ảnh Hoa Đào, Hội An, Phú Quốc, Hạ Long.',
      },
      {
        badge: 'Đúng Cặp → Đi Tiếp!',
        caption: 'Lật trúng 2 thẻ giống hệt nhau được giữ mở, cộng điểm và thưởng ngay thêm lượt lật kế tiếp!',
      },
      {
        badge: 'Chuỗi Combo Ghi Nhớ',
        caption: 'Lật đúng liên tiếp nhiều cặp trong 1 lượt giúp bứt phá điểm số bỏ xa đối thủ.',
      },
    ],
    goal: 'Ghi nhớ vị trí các lá bài úp để lật được nhiều cặp biểu tượng trùng khớp nhất (2–4 người) khi toàn bộ bàn thẻ được mở hết.',
    steps: [
      {
        icon: '🎴',
        title: 'Lật 2 thẻ bất kỳ trong lượt của bạn',
        detail:
          'Đến lượt, chạm lần lượt 2 thẻ đang úp trên lưới 6×4 (hoặc 6×5) để xem biểu tượng bên dưới.',
      },
      {
        icon: '✨',
        title: 'Khớp cặp để ăn điểm & giữ lượt',
        detail:
          'Nếu 2 thẻ giống nhau, chúng sẽ sáng cố định, bạn nhận điểm cặp và tiếp tục được lật tiếp mà không mất lượt!',
      },
      {
        icon: '🔄',
        title: 'Ghi nhớ thẻ trượt & nhường lượt',
        detail:
          'Nếu 2 thẻ khác nhau, chúng tự úp lại sau thoáng chốc và chuyển lượt sang người kế tiếp — nhớ kỹ vị trí cho vòng sau.',
      },
    ],
    mobileControl:
      'Chạm lần lượt 2 ô thẻ úp trên lưới bàn cờ; theo dõi viền sáng hiển thị người đang cầm lượt.',
    desktopControl:
      'Click chuột vào 2 thẻ muốn lật; nhấn Escape để đóng hộp thoại luật chơi hoặc chat.',
    tips: [
      'Luôn tập trung ghi nhớ cả những thẻ đối thủ vừa lật hụt — rất nhiều cặp ăn liền xuất hiện ngay từ sai lầm của đối phương!',
      'Chia bàn thẻ trong đầu thành 2 vùng Trái/Phải và ưu tiên lật thẻ mới trước rồi mới ghép với thẻ đã biết vị trí.',
    ],
    winConditionBadge: 'Tìm nhiều cặp nhất bàn',
  },

  noitu: {
    gameId: 'noitu',
    diagramKind: 'couple_word_chain',
    visualCaption:
      'Đấu trí Nối Từ Tiếng Việt chuẩn 7.000 từ: lấy tiếng cuối của từ trước làm tiếng đầu của từ mới trong 20 giây.',
    visualCallouts: [
      {
        badge: '7.000 Từ Điển Việt',
        caption: 'Kiểm định chuẩn 7.000 từ ghép 2 tiếng tiếng Việt giàu sắc thái, không nhận từ lặp lại.',
      },
      {
        badge: 'Tiếng Cuối → Tiếng Đầu',
        caption: 'Ví dụ: "Hạnh phúc" → "Phúc hậu" → "Hậu phương" — bắt buộc khớp chuẩn chính tả tiếng nối.',
      },
      {
        badge: '3 Mạng • 2 Gợi Ý • +50đ Từ Độc',
        caption: 'Mỗi người có 3 trái tim và 2 lần Gợi Ý; tung từ bí đường khiến đối thủ bó tay ăn ngay +50đ!',
      },
    ],
    goal: 'Nối liên hoàn các từ ghép tiếng Việt trong 20 giây mỗi lượt, giữ còn trái tim lâu hơn hoặc ghi điểm cao hơn (2–4 người).',
    steps: [
      {
        icon: '🔤',
        title: 'Xem tiếng bắt buộc phải nối',
        detail:
          'Từ hiện tại tô nổi tiếng cuối cùng (VD: "Yêu thương" → bạn phải gõ từ bắt đầu bằng tiếng "thương").',
      },
      {
        icon: '⏱️',
        title: 'Gõ từ ghép hợp lệ trong 20 giây',
        detail:
          'Nhập từ 2 tiếng có nghĩa trong từ điển 7.000 từ và chưa từng xuất hiện trong ván, rồi gửi trước khi hết giờ.',
      },
      {
        icon: '💡',
        title: 'Dùng Gợi Ý khi bí từ',
        detail:
          'Mỗi người có 2 lượt Gợi Ý cứu nguy. Nếu hết 20 giây không nối được sẽ mất 1 trái tim (tối đa 3 mạng).',
      },
      {
        icon: '🏆',
        title: 'Gài bẫy từ khó & giành chiến thắng',
        detail:
          'Nếu bạn tung từ không còn từ nào nối tiếp được trong từ điển, bạn nhận thưởng +50đ Từ Độc và bàn tự khởi động từ hạt giống mới!',
      },
    ],
    mobileControl:
      'Chạm ô nhập đáp án để gõ từ tiếng Việt có dấu rồi bấm Gửi; chạm nút Gợi Ý khi sắp hết 20 giây.',
    desktopControl:
      'Gõ trực tiếp vào ô từ vựng và nhấn Enter để nối từ; nhấn Escape để đóng bảng luật hoặc bảng chat.',
    tips: [
      'Gài đối thủ bằng các tiếng cuối hiếm từ mở đầu như "mực", "bậc", "khớp", "ngọc" để dễ buộc đối phương mất mạng hoặc dùng hết Gợi Ý.',
      'Để dành ít nhất 1 lượt Gợi Ý cho giai đoạn chỉ còn 1 trái tim — lúc đó áp lực thời gian dễ làm bạn quên từ quen thuộc.',
    ],
    winConditionBadge: 'Trụ vững 3 mạng & cao điểm nhất',
  },

  hangman: {
    gameId: 'hangman',
    diagramKind: 'couple_word_chain',
    visualCaption:
      'Đuổi Chữ Tiếng Việt với 360 từ khóa 5 chủ đề — đoán chữ cái không cần dấu với tối đa 6 lần sai mỗi vòng.',
    visualCallouts: [
      {
        badge: '360 Từ Việt • Không Dấu',
        caption: 'Chỉ cần chọn chữ cái cơ bản A–Z — chạm "A" sẽ tự mở hết cả á, à, ả, ã, ạ, ă, â!',
      },
      {
        badge: '6 Mạng Trái Tim',
        caption: 'Mỗi chữ cái đoán trượt sẽ mất 1 trái tim; đoán đúng chữ mở toàn bộ vị trí tương ứng.',
      },
      {
        badge: 'Chế Độ Tự Đặt Từ',
        caption: 'Ngoài kho 360 từ có sẵn, hai bạn có thể bật chế độ Tự Đặt Từ để đố riêng nhau cực vui!',
      },
    ],
    goal: 'Khám phá trọn vẹn từ khóa tiếng Việt ẩn sau các ô gạch ngang trước khi cạn 6 mạng để ghi điểm cao nhất sau 3 vòng.',
    steps: [
      {
        icon: '👀',
        title: 'Xem chủ đề & độ dài cụm từ',
        detail:
          'Đầu mỗi vòng, bảng hiện chủ đề (Ẩm thực, Địa danh, Hẹn hò, Thành ngữ, Đời sống) và cấu trúc số chữ cái của từng tiếng.',
      },
      {
        icon: '🔤',
        title: 'Chạm bàn phím chữ cái A–Z',
        detail:
          'Chọn từng chữ cái không dấu. Nếu đúng, mọi chữ cái gốc (kể cả có dấu thanh hay mũ) lập tức hiện ra trên bảng!',
      },
      {
        icon: '🏆',
        title: 'Hoàn thành từ khóa trước khi hết 6 mạng',
        detail:
          'Giải xong từ khóa giữ càng nhiều mạng thì thưởng càng lớn; kết thúc 3 vòng, người tổng điểm cao hơn sẽ thắng.',
      },
    ],
    mobileControl:
      'Chạm thẳng vào các phím chữ cái A–Z trên bàn phím ảo gọn đẹp ngay dưới khung từ khóa.',
    desktopControl:
      'Click các nút chữ cái trên màn hình hoặc gõ phím A–Z trực tiếp trên bàn phím; Space để qua vòng kế tiếp, Escape đóng bảng phụ.',
    tips: [
      'Trong tiếng Việt, nhóm nguyên âm A, O, E, I, U và phụ âm N, G, H, T, C xuất hiện dày đặc nhất — hãy mở nhóm này trước!',
      'Dựa vào số chữ của từng tiếng (VD: tiếng 5 chữ kết thúc bằng NG hoặc NH) để suy đoán nhanh cả cụm từ chỉ sau 3–4 chữ.',
    ],
    winConditionBadge: 'Giải nhiều từ nhất (3 vòng)',
  },

  game2048: {
    gameId: 'game2048',
    diagramKind: 'board_puzzle_grid',
    visualCaption:
      'Đấu trường 2048 song song 4×4: cả hai cùng trượt gộp các ô số giống nhau trong giới hạn 60 nước đi để chạm ô 2048 hoặc dẫn đầu điểm số.',
    visualCallouts: [
      {
        badge: 'Đua Song Song 4×4',
        caption: 'Hai bàn cờ 4×4 hiện song song giúp bạn vừa gộp ô vừa theo dõi tiến độ của người thương trực tiếp!',
      },
      {
        badge: 'Gộp Ô ×2 (2→4→...→2048)',
        caption: 'Vuốt 4 hướng để dồn mọi ô về cùng phía; 2 ô cùng số đụng nhau sẽ nhập thành ô gấp đôi giá trị.',
      },
      {
        badge: '60 Nước Hoặc Chạm 2048',
        caption: 'Đạt ô 2048 thắng tuyệt đối ngay lập tức, hoặc so tổng điểm khi cả hai đi hết 60 nước!',
      },
    ],
    goal: 'Trượt và gộp các khối số trên bảng 4×4 để trở thành người đầu tiên tạo ra ô 2048 hoặc đạt tổng điểm cao hơn sau 60 nước.',
    steps: [
      {
        icon: '🔢',
        title: 'Vuốt 4 hướng để đẩy toàn bộ bảng',
        detail:
          'Mỗi nước đi (Trái, Phải, Lên, Xuống) dồn tất cả các ô về một cạnh và tự sinh thêm 1 ô mới (2 hoặc 4) vào vị trí trống.',
      },
      {
        icon: '⚡',
        title: 'Gộp các ô đồng giá trị để tăng điểm',
        detail:
          'Hai ô cùng số chạm nhau theo hướng trượt sẽ gộp thành 1 ô lớn gấp đôi (VD: 16+16=32) và cộng ngay 32 điểm vào tổng điểm.',
      },
      {
        icon: '🏆',
        title: 'Về đích 2048 hoặc so điểm sau 60 nước',
        detail:
          'Trận đấu kết thúc khi có người chạm ô 2048 hoặc cả hai hoàn thành 60 nước (hay hết nước đi hợp lệ) — điểm cao hơn thắng!',
      },
    ],
    mobileControl:
      'Vuốt ngón tay Trái / Phải / Lên / Xuống ngay trên bàn cờ 4×4 (hoặc bấm 4 nút mũi tên hỗ trợ).',
    desktopControl:
      'Nhấn các phím mũi tên (↑ ↓ ← →) để trượt siêu nhanh hoặc click 4 nút hướng ngay trên giao diện.',
    tips: [
      'Luôn ghim ô số lớn nhất cố định ở 1 góc duy nhất (VD: góc dưới-phải) và xếp các số giảm dần thành hình rắn dọc theo hàng đáy.',
      'Hạn chế tối đa vuốt ngược ra khỏi góc chính (VD: tránh vuốt Lên nếu góc chính ở hàng đáy) để không bị ô số 2 chen vào phá đội hình!',
    ],
    winConditionBadge: 'Chạm 2048 hoặc cao điểm sau 60 nước',
  },

  truthordare: {
    gameId: 'truthordare',
    diagramKind: 'couple_romance_choice',
    visualCaption:
      'Bàn quay chai 3D lãng mạn với 210 thẻ Thật Lòng & Thử Thách 3 cấp độ cảm xúc (Ngọt Ngào, Hài Hước, Lãng Mạn).',
    visualCallouts: [
      {
        badge: 'Quay Chai 3D Ngẫu Nhiên',
        caption: 'Bấm Quay Chai 3D để chọn ngẫu nhiên người thực hiện lượt (hỗ trợ 2–4 người chơi).',
      },
      {
        badge: '210 Thẻ 3 Sắc Thái',
        caption: 'Chuyển linh hoạt giữa Ngọt Ngào, Hài Hước, Lãng Mạn — hỗ trợ thêm Thẻ Tự Chế riêng của hai đứa!',
      },
      {
        badge: 'Hoàn Thành +10đ • Bỏ Qua -2đ',
        caption: 'Hoàn thành thử thách ăn ngay +10đ dũng cảm; né câu hỏi chỉ bị trừ nhẹ -2đ qua 8 lượt chơi.',
      },
    ],
    goal: 'Quay chai 3D và chinh phục các thẻ Thật Lòng hoặc Thử Thách ngọt ngào qua 8 lượt để tích điểm dũng cảm cao nhất và thêm gắn kết.',
    steps: [
      {
        icon: '🍾',
        title: 'Quay Chai 3D chọn người lên sóng',
        detail:
          'Bấm nút Quay Chai để chai 3D xoay mượt và dừng chỉ thẳng vào người chơi phải nhận thử thách lượt này.',
      },
      {
        icon: '💘',
        title: 'Chọn Thật Lòng hay Thử Thách',
        detail:
          'Người được chọn quyết định bốc thẻ Thật Lòng (trả lời thành thật) hoặc Thử Thách (làm ngay hành động vui) từ kho 210 thẻ.',
      },
      {
        icon: '🌟',
        title: 'Xác nhận hoàn thành & ghi điểm',
        detail:
          'Bấm Đã Hoàn Thành (+10đ) để lưu kỷ niệm vui hoặc Bỏ Qua (-2đ). Có thể bấm Thêm Thẻ Riêng để tạo câu hỏi độc quyền!',
      },
    ],
    mobileControl:
      'Chạm nút Quay Chai 3D, chạm thẻ Thật Lòng hoặc Thử Thách rồi chạm Đã Hoàn Thành / Bỏ Qua.',
    desktopControl:
      'Click nút Quay Chai và các nút lựa chọn thẻ trên màn hình; nhấn Escape để đóng bảng thẻ tự chế hoặc luật chơi.',
    tips: [
      'Khởi động vài vòng đầu bằng sắc thái Ngọt Ngào hoặc Hài Hước rồi mới nâng nhiệt lên Lãng Mạn ở nửa sau cuộc hẹn!',
      'Tận dụng tính năng Thêm Thẻ Tự Chế để bí mật gài vài điều ước nho nhỏ mà bạn muốn người thương làm cho mình.',
    ],
    winConditionBadge: 'Điểm dũng cảm cao nhất (8 lượt)',
  },

  lovematch: {
    gameId: 'lovematch',
    diagramKind: 'couple_romance_choice',
    visualCaption:
      'Thước đo tâm đầu ý hợp với 144 câu hỏi chia 2 chế độ: "Ai Hơn?" (chỉ định người phù hợp hơn) và "Đoán Ý Người Thương".',
    visualCallouts: [
      {
        badge: '144 Câu Hỏi 3 Gói',
        caption: 'Lãng Mạn, Hài Hước và Sâu Sắc — trộn ngẫu nhiên 8 vòng đấu đầy bất ngờ cho hai người.',
      },
      {
        badge: '2 Chế Độ: Ai Hơn & Đoán Ý',
        caption: 'Vừa cùng chỉ ai hay dỗi/lãng mạn hơn, vừa đoán chính xác lựa chọn bí mật của đối phương!',
      },
      {
        badge: 'Thước Đo Tâm Giao 0–100%',
        caption: 'Mỗi vòng khớp ý tăng thanh đồng điệu và mở khóa danh hiệu cặp đôi cực tình cảm khi hết trận.',
      },
    ],
    goal: 'Khớp lựa chọn và đoán trúng suy nghĩ của người thương qua 8 vòng câu hỏi để đẩy Thước Đo Tâm Giao lên mức cao nhất.',
    steps: [
      {
        icon: '💕',
        title: 'Xem chế độ của vòng hiện tại',
        detail:
          'Ở vòng "Ai Hơn?", cả hai cùng chọn 1 trong 2 người phù hợp nhất. Ở vòng "Đoán Ý", bạn chọn đáp án đúng với gu của nửa kia.',
      },
      {
        icon: '🔒',
        title: 'Khóa lựa chọn bí mật',
        detail:
          'Cả hai đồng thời chốt đáp án riêng mà không nhìn thấy nhau để đảm bảo khoảnh khắc lật bài vỡ òa nhất.',
      },
      {
        icon: '🎉',
        title: 'Lật đáp án & nâng thanh Tâm Giao',
        detail:
          'Cả hai cùng nhìn kết quả: khớp ý nhau sẽ cộng điểm đồng điệu và tiến dần đến danh hiệu Cặp Đôi Trời Sinh sau 8 vòng!',
      },
    ],
    mobileControl:
      'Chạm vào thẻ đáp án muốn chọn trên màn hình ngang; chạm nút Vòng Tiếp Theo sau khi xem kết quả lật bài.',
    desktopControl:
      'Click trực tiếp thẻ đáp án hoặc dùng nút điều hướng; nhấn Escape để đóng hộp thoại luật chơi hoặc chat.',
    tips: [
      'Với câu hỏi "Ai Hơn?", hãy nghĩ lại một kỷ niệm thực tế gần đây nhất của hai đứa — hầu hết hai bạn sẽ nhớ cùng một chuyện!',
      'Khi chơi chế độ "Đoán Ý", hãy đặt mình vào thói quen hàng ngày của đối phương thay vì chọn theo sở thích cá nhân bạn.',
    ],
    winConditionBadge: 'Tỷ lệ Tâm Đầu Ý Hợp cao nhất',
  },

  rhythmtap: {
    gameId: 'rhythmtap',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      '4 làn nhạc Neon rực rỡ với 3 bản nhạc độc quyền (Vũ Điệu Anh Đào, Đêm Sao Lấp Lánh, Nhịp Tim Siêu Tốc) — chạm nốt đúng vạch nhịp tim!',
    visualCallouts: [
      {
        badge: '4 Làn Nhạc Neon',
        caption: 'Các nốt tim rơi theo tiết tấu qua 4 làn màu riêng biệt về vạch đón nhịp ở chân màn hình.',
      },
      {
        badge: 'Perfect • Great • Combo',
        caption: 'Chạm chuẩn ngay tâm vạch nhận Perfect điểm tối đa và nhân hệ số khi giữ chuỗi Combo không trượt!',
      },
      {
        badge: '3 Bản Nhạc Từ Êm Đến Cháy',
        caption: 'Luyện tay từ Vũ Điệu Anh Đào nhẹ nhàng đến Nhịp Tim Siêu Tốc đầy kịch tính cho cặp đôi.',
      },
    ],
    goal: 'Chạm chuẩn xác các nốt nhạc rơi xuống vạch nhịp tim qua 4 làn để giữ Combo dài và đạt tổng điểm cao hơn đối thủ khi hết bài.',
    steps: [
      {
        icon: '🎵',
        title: 'Chọn 1 trong 3 bản nhạc & chuẩn bị',
        detail:
          'Chọn giai điệu yêu thích (Vũ Điệu Anh Đào, Đêm Sao Lấp Lánh hoặc Nhịp Tim Siêu Tốc) rồi bấm Bắt Đầu để nhạc nổi lên.',
      },
      {
        icon: '⚡',
        title: 'Chạm đúng khoảnh khắc nốt chạm vạch',
        detail:
          'Quan sát 4 làn rơi từ trên xuống: chạm ngay khi nốt tim đè khít lên vạch sáng để ghi Perfect hoặc Great.',
      },
      {
        icon: '🔥',
        title: 'Giữ mạch Combo đến nốt cuối cùng',
        detail:
          'Mỗi pha đánh chuẩn nối tiếp sẽ nhân điểm thưởng; trượt nốt (Miss) sẽ đặt lại Combo về 0. Hết bài ai cao điểm hơn thắng!',
      },
    ],
    mobileControl:
      'Đặt 2 ngón cái (hoặc 4 đầu ngón tay) chạm trực tiếp vào 4 phím làn nhạc ở mép dưới màn hình ngang.',
    desktopControl:
      'Nhấn 4 phím D, F, J, K (hoặc 4 phím mũi tên ← ↓ ↑ →) tương ứng với 4 làn nhạc từ trái sang phải.',
    tips: [
      'Hướng mắt nhìn lên khoảng giữa làn rơi thay vì dán sát vạch đáy — mắt bạn sẽ kịp đọc trước cụm nốt kép nhanh!',
      'Bật âm thanh nhạc nền và gõ theo nhịp phách tai nghe sẽ giúp tỷ lệ Perfect tăng vọt so với chỉ nhìn bằng mắt.',
    ],
    winConditionBadge: 'Điểm cao nhất khi hết bài nhạc',
  },

  wordle: {
    gameId: 'wordle',
    diagramKind: 'couple_word_chain',
    visualCaption:
      'Wordle Đôi tiếng Việt không dấu (5 chữ cái) với 230 từ chọn lọc — 6 lượt đoán và mã màu Xanh/Vàng/Xám siêu trực quan.',
    visualCallouts: [
      {
        badge: '230 Từ 5 Chữ Không Dấu',
        caption: 'Kho 230 từ tiếng Việt quen thuộc (VD: TRANG, PHOBO, HENHO, TUYET) chia 4 chủ đề gần gũi.',
      },
      {
        badge: 'Xanh • Vàng • Xám',
        caption: 'Xanh lá: đúng chữ & đúng chỗ; Vàng: có trong từ nhưng sai vị trí; Xám: không có chữ đó.',
      },
      {
        badge: '6 Lượt Đoán • Chạm 2 Thắng',
        caption: 'Ai giải ra từ bí mật trước (hoặc dùng ít lượt hơn) thắng ván — thắng 2 ván trước (BO3) là vô địch!',
      },
    ],
    goal: 'Giải mã từ khóa tiếng Việt 5 chữ cái không dấu trong tối đa 6 lần đoán để giành thắng lợi 2 ván (BO3) trước người thương.',
    steps: [
      {
        icon: '🔤',
        title: 'Nhập từ đoán đầu tiên gồm 5 chữ',
        detail:
          'Gõ một từ 5 chữ cái không dấu bất kỳ rồi nhấn Gửi để thu thập manh mối màu sắc đầu tiên.',
      },
      {
        icon: '🔍',
        title: 'Đọc tín hiệu màu của 5 ô chữ',
        detail:
          'Ô Xanh lá giữ nguyên vị trí; ô Vàng phải di chuyển sang cột khác; ô Xám loại bỏ khỏi các lượt đoán tiếp theo.',
      },
      {
        icon: '🏆',
        title: 'Chốt đáp án trong 6 lượt để ăn điểm ván',
        detail:
          'Đoán trúng cả 5 ô Xanh lá trước khi hết 6 hàng để thắng ván; chạm mục tiêu 2 ván thắng (BO3) sẽ đăng quang!',
      },
    ],
    mobileControl:
      'Chạm bàn phím chữ cái A–Z gọn gàng ở phía dưới, bấm nút Xóa để sửa và bấm Gửi khi đủ 5 chữ.',
    desktopControl:
      'Gõ thẳng phím A–Z trên bàn phím, Backspace để xóa, Enter để nộp từ đoán; Escape đóng bảng luật chơi.',
    tips: [
      'Lượt đầu tiên hãy chọn từ giàu nguyên âm và phụ âm phổ biến tiếng Việt (như TRANG, HOANG, THUON) để mở nhiều manh mối cùng lúc.',
      'Nếu lượt 1 mở được ít chữ, dùng lượt 2 thử hoàn toàn 5 chữ cái mới chưa trùng chữ cũ để quét nhanh bảng chữ cái!',
    ],
    winConditionBadge: 'Thắng 2 ván trước (BO3)',
  },

  mathduel: {
    gameId: 'mathduel',
    diagramKind: 'couple_romance_choice',
    visualCaption:
      'Đấu trường 45 giây đua não siêu tốc (tối đa 40 phép tính) với 4 lựa chọn đáp án và hệ số nhân Combo Thần Đồng lên đến ×5!',
    visualCallouts: [
      {
        badge: '45 Giây Đua Não',
        caption: 'Giải liên hoàn phép tính cộng, trừ, nhân, chia cực nhanh trước khi đồng hồ 45 giây về 0.',
      },
      {
        badge: 'Combo Thần Đồng ×5',
        caption: 'Mỗi câu đúng liên tiếp đẩy hệ số điểm lên đến ×5 (50đ/câu); bấm sai sẽ tụt lại ×1!',
      },
      {
        badge: 'Thưởng Về Đích +50đ',
        caption: 'Hoàn thành trọn 40 câu trước khi hết giờ nhận ngay thưởng tốc độ +50 điểm quyết định!',
      },
    ],
    goal: 'Tính nhẩm chính xác và nhanh nhất trong 45 giây, duy trì chuỗi Combo ×5 để đạt tổng điểm cao hơn đối thủ.',
    steps: [
      {
        icon: '🔢',
        title: 'Đọc nhanh phép tính giữa màn hình',
        detail:
          'Mỗi câu hiển thị 1 phép toán và 4 đáp án lựa chọn (chọn độ khó Dễ, Thường hoặc Khó ngay từ sảnh).',
      },
      {
        icon: '⚡',
        title: 'Chọn đáp án chuẩn để nhân Combo',
        detail:
          'Mỗi câu đúng cộng 10đ × hệ số Combo (tăng dần từ ×1 đến tối đa ×5). Chọn nhầm không hết giờ nhưng sẽ mất chuỗi Combo!',
      },
      {
        icon: '🏆',
        title: 'Bứt tốc trong 45 giây & so tổng điểm',
        detail:
          'Giải hết 40 câu sớm nhận thêm +50đ thưởng tốc độ. Khi hết 45 giây, ai tổng điểm cao hơn thắng!',
      },
    ],
    mobileControl:
      'Chạm nhanh bằng 2 ngón cái vào 4 nút đáp án lớn bố trí cân đối ngay dưới biểu thức toán học.',
    desktopControl:
      'Nhấn siêu tốc các phím số 1, 2, 3, 4 tương ứng với 4 ô đáp án hoặc click chuột trực tiếp.',
    tips: [
      'Với phép nhân/cộng 2 chữ số, chỉ cần nhẩm nhanh chữ số hàng đơn vị là thường loại được ngay 3 đáp án nhiễu!',
      'Đừng bấm bừa khi đang giữ Combo ×5 — chậm lại nửa giây để chắc đúng còn lời hơn mất trắng chuỗi nhân điểm.',
    ],
    winConditionBadge: 'Cao điểm nhất sau 45 giây',
  },

  lovestory: {
    gameId: 'lovestory',
    diagramKind: 'couple_romance_choice',
    visualCaption:
      '6 kịch bản truyện tương tác (Đà Lạt, Bếp Rối, Hẹn Đầu, Ốc Vỉa Hè, Trễ Chuyến Bay, Mèo Con) gồm 5 chương cùng viết nên cái kết có 1-0-2!',
    visualCallouts: [
      {
        badge: '6 Kịch Bản × 5 Chương',
        caption: 'Chọn bối cảnh yêu thích rồi cùng nhau đi qua 5 chương tình huống bất ngờ, mỗi chương 4 ngã rẽ.',
      },
      {
        badge: 'Chỉ Số Lãng Mạn & Hài Hước',
        caption: 'Mỗi lựa chọn cộng điểm Lãng Mạn và Hài Hước khác nhau, dẫn tới cái kết riêng cho truyện của hai bạn.',
      },
      {
        badge: 'Xuất Truyện Kỷ Niệm',
        caption: 'Kết thúc 5 chương, toàn bộ câu chuyện ghép hoàn chỉnh để hai bạn đọc lại và lưu kỷ niệm!',
      },
    ],
    goal: 'Cùng người thương lựa chọn các tình tiết bất ngờ qua 5 chương để đồng sáng tác một câu chuyện tình hài hước – lãng mạn độc nhất.',
    steps: [
      {
        icon: '📖',
        title: 'Chọn 1 trong 6 kịch bản hẹn hò',
        detail:
          'Chọn bối cảnh như Chuyến Đi Đà Lạt, Thảm Họa Vào Bếp, Ăn Ốc Vỉa Hè hay Nhặt Mèo Con để mở màn chương 1.',
      },
      {
        icon: '🎭',
        title: 'Cùng bỏ phiếu tình tiết mỗi chương',
        detail:
          'Mỗi chương có 4 hướng rẽ (từ siêu ngọt ngào đến lầy lội khó đỡ). Hai bạn chọn kín rồi hợp nhất thành đoạn truyện chung.',
      },
      {
        icon: '💖',
        title: 'Thưởng thức trọn bộ truyện 5 chương',
        detail:
          'Khi cả hai chọn trùng tình tiết sẽ bùng nổ điểm Ăn Ý. Hết 5 chương, hệ thống tổng hợp thành truyện hoàn chỉnh kèm danh hiệu cái kết!',
      },
    ],
    mobileControl:
      'Chạm vào 1 trong 4 thẻ tình tiết ở mỗi chương; vuốt đọc lại trọn bộ câu chuyện khi hoàn tất 5 chương.',
    desktopControl:
      'Click chọn thẻ tình tiết hoặc dùng nút chuyển chương; nhấn Escape để đóng hộp thoại luật chơi hoặc chat.',
    tips: [
      'Pha trộn 3 chương lãng mạn với 2 chương chọn phương án lầy lội sẽ tạo ra cốt truyện dở khóc dở cười cực kỳ đáng nhớ!',
      'Thử chơi lại cùng 1 kịch bản với những ngã rẽ hoàn toàn ngược lại để khám phá hết các cái kết bí mật.',
    ],
    winConditionBadge: 'Hoàn thành 5 chương & điểm Ăn Ý',
  },

  thisorthat: {
    gameId: 'thisorthat',
    diagramKind: 'couple_romance_choice',
    visualCaption:
      '160 tình huống "Chọn Một Trong Hai" (A hay B) thuộc 4 chủ đề (Tình yêu, Đồ ăn, Du lịch, Vui nhộn) để đo độ cùng gu tức thì!',
    visualCallouts: [
      {
        badge: '160 Tình Huống A hay B',
        caption: 'Trả lời siêu nhanh các câu hỏi kinh điển như "Trà sữa hay Cà phê?", "Đà Lạt hay Phú Quốc?".',
      },
      {
        badge: 'Cùng Gu +100% Đồng Điệu',
        caption: 'Hai bạn cùng chọn A hoặc cùng chọn B sẽ nổ hiệu ứng Khớp Gu và cộng điểm tâm giao.',
      },
      {
        badge: '8 Vòng Nhanh Gọn',
        caption: 'Tiết tấu dồn dập 8 vòng hoàn hảo để làm ấm không khí hoặc phá băng buổi hẹn hò.',
      },
    ],
    goal: 'Chọn thật nhanh giữa 2 phương án A và B qua 8 vòng để xem hai bạn hợp gu nhau bao nhiêu phần trăm.',
    steps: [
      {
        icon: '💕',
        title: 'Xem hai phương án đối lập A & B',
        detail:
          'Mỗi vòng đưa ra 2 lựa chọn hấp dẫn ngang tài ngang sức từ kho 160 tình huống 4 chủ đề.',
      },
      {
        icon: '⚡',
        title: 'Chốt nhanh lựa chọn A hoặc B',
        detail:
          'Chạm thẻ bên Trái (A) hoặc bên Phải (B). Đáp án chỉ lật mở khi cả hai đã bấm xong.',
      },
      {
        icon: '🎉',
        title: 'Xem độ Hợp Gu & sang vòng tiếp',
        detail:
          'Hệ thống thống kê số vòng Khớp Gu / Lệch Gu và trao danh hiệu cặp đôi hợp rơ ở cuối trận 8 vòng!',
      },
    ],
    mobileControl:
      'Chạm thẳng vào thẻ lớn Trái (A) hoặc Phải (B); chạm nút Vòng Tiếp Theo sau khi mở kết quả.',
    desktopControl:
      'Nhấn nhanh phím A / 1 / ← cho lựa chọn Trái, phím B / 2 / → cho lựa chọn Phải; Enter hoặc Space để qua câu tiếp.',
    tips: [
      'Hãy bấm theo phản xạ đầu tiên trong 2 giây — đó là cách vui nhất để khám phá gu thật sự của đối phương!',
      'Dùng kết quả của gói Đồ Ăn hoặc Du Lịch để chốt luôn thực đơn tối nay hoặc điểm hẹn cuối tuần khỏi cần phân vân!',
    ],
    winConditionBadge: 'Đo % Cùng Gu sau 8 vòng',
  },

  wordscramble: {
    gameId: 'wordscramble',
    diagramKind: 'couple_word_chain',
    visualCaption:
      '140 từ khóa tiếng Việt bị xáo trộn các chữ cái qua 4 chủ đề (Tình yêu, Đồ ăn, Du lịch, Đời sống) — sắp xếp lại đúng thứ tự nhanh nhất!',
    visualCallouts: [
      {
        badge: '140 Từ Khóa Việt Nam',
        caption: '4 bộ từ quen thuộc được tách thành từng ô chữ cái rời xáo trộn ngẫu nhiên đầy thử thách.',
      },
      {
        badge: 'Ghép Chữ & Gợi Ý (-15đ)',
        caption: 'Chạm từng ô chữ để ghép theo thứ tự; bí quá có thể mở gợi ý 1 chữ cái đúng vị trí (-15đ).',
      },
      {
        badge: 'Thưởng Tốc Độ 8 Vòng',
        caption: 'Giải đúng nhận 100đ cơ bản cộng thưởng tốc độ — ai nhanh mắt hơn sẽ dẫn đầu sau 8 vòng!',
      },
    ],
    goal: 'Sắp xếp lại các ô chữ cái đang bị đảo lộn thành từ khóa tiếng Việt hoàn chỉnh nhanh hơn đối thủ qua 8 vòng đấu.',
    steps: [
      {
        icon: '🔤',
        title: 'Quan sát chủ đề & khung số chữ mỗi tiếng',
        detail:
          'Mỗi vòng cho biết chủ đề gợi ý và phân tách rõ số ô của từng tiếng (VD: _ _ _   _ _ _) để bạn dễ định hình từ gốc.',
      },
      {
        icon: '✨',
        title: 'Chạm lần lượt các ô chữ cái để ghép từ',
        detail:
          'Chạm từng ô chữ ở hàng đảo lộn để đưa lên khung đáp án (chạm lại ô đã đặt để rút xuống hoặc bấm Xáo Lại để nhìn góc mới).',
      },
      {
        icon: '💡',
        title: 'Dùng Gợi Ý (-15đ) & chốt đáp án',
        detail:
          'Nếu kẹt chữ, bấm Gợi Ý để tự khóa 1 chữ cái đúng chỗ. Ghép xong hệ thống kiểm tra và cộng điểm ngay!',
      },
    ],
    mobileControl:
      'Chạm vào các ô chữ cái để lắp lên khung đáp án; chạm nút Xóa / Xáo Lại / Gợi Ý ở ngay thanh công cụ dưới.',
    desktopControl:
      'Gõ trực tiếp các chữ cái tương ứng trên bàn phím, Backspace để lùi chữ, Enter để nộp hoặc R để xáo lại thứ tự nhìn.',
    tips: [
      'Nhấn nút Xáo Lại mỗi khi bị "đơ mắt" — chỉ cần đổi thứ tự sắp xếp là não bộ thường nhận ra ngay từ khóa quen thuộc!',
      'Dựa vào thanh dấu đặc trưng của chữ cái (như ư, ơ, ă, đ, ế) để định vị ngay nguyên âm trung tâm của từng tiếng.',
    ],
    winConditionBadge: 'Tổng điểm cao nhất (8 vòng)',
  },

  colormatch: {
    gameId: 'colormatch',
    diagramKind: 'couple_romance_choice',
    visualCaption:
      'Thử thách phản xạ hiệu ứng Stroop 12 vòng với 6 màu rực rỡ (Đỏ, Xanh Dương, Xanh Lá, Vàng, Tím, Cam) — chú ý luật vòng yêu cầu Chọn Màu Mực hay Nghĩa Chữ!',
    visualCallouts: [
      {
        badge: 'Luật Đổi Liên Tục: Mực vs Chữ',
        caption: 'Mỗi vòng có thể hỏi "Chọn MÀU MỰC" hoặc "Chọn NGHĨA CHỮ" — đọc kỹ tiêu đề trước khi bấm!',
      },
      {
        badge: '6 Màu + 6 Ký Hiệu Hình Học',
        caption: 'Đỏ ●, X.Dương ▲, X.Lá ■, Vàng ★, Tím ◆, Cam ✚ rõ nét, thân thiện và có phím tắt 1–6.',
      },
      {
        badge: 'Chuỗi +20đ • Dính Bẫy -20đ',
        caption: 'Bấm chuẩn ăn 100đ + thưởng chuỗi (+20đ/vòng); bấm nhầm theo bẫy Stroop bị trừ 20đ!',
      },
    ],
    goal: 'Vượt qua bẫy thị giác Stroop qua 12 vòng liên tục, chọn đúng Màu Mực hoặc Nghĩa Chữ theo yêu cầu để đạt tổng điểm cao nhất.',
    steps: [
      {
        icon: '👀',
        title: 'Đọc ngay nhãn luật ở đầu vòng',
        detail:
          'Kiểm tra xem vòng này yêu cầu "CHỌN MÀU MỰC" (màu sơn của chữ) hay "CHỌN NGHĨA CHỮ" (nội dung chữ viết ra).',
      },
      {
        icon: '⚡',
        title: 'Chọn 1 trong 6 ô màu thật chuẩn',
        detail:
          'Bỏ qua sự đánh lừa của não bộ (VD: chữ "ĐỎ" nhưng tô mực XANH LÁ) và chọn đúng màu theo luật đang hiện.',
      },
      {
        icon: '🏆',
        title: 'Giữ chuỗi 12 vòng không dính bẫy',
        detail:
          'Đúng liên tiếp cộng thêm +20đ mỗi bậc chuỗi; dính bẫy Stroop bị trừ 20đ và mất chuỗi. Hết 12 vòng ai cao điểm hơn thắng!',
      },
    ],
    mobileControl:
      'Chạm nhanh vào 1 trong 6 nút màu sắc kèm ký hiệu hình học rõ ràng phía dưới thẻ chữ Stroop.',
    desktopControl:
      'Nhấn cực nhanh các phím số 1 (Đỏ), 2 (X.Dương), 3 (X.Lá), 4 (Vàng), 5 (Tím), 6 (Cam) hoặc click trực tiếp.',
    tips: [
      'Khi gặp vòng "Chọn MÀU MỰC", hãy hơi nheo mắt nhìn lướt qua nét màu thay vì đọc trọn mặt chữ — bạn sẽ miễn nhiễm bẫy Stroop!',
      'Đừng bấm theo quán tính vòng trước: luật có thể đảo đột ngột giữa Màu Mực và Nghĩa Chữ ngay ở vòng kế tiếp.',
    ],
    winConditionBadge: 'Cao điểm nhất sau 12 vòng',
  },

  typinglove: {
    gameId: 'typinglove',
    diagramKind: 'couple_word_chain',
    visualCaption:
      '140 câu thơ tình, lời yêu và câu chúc ngọt ngào Việt Nam chia 4 gói — thi gõ tốc độ (WPM) chính xác trong 5 vòng cực cháy!',
    visualCallouts: [
      {
        badge: '140 Câu Thơ & Lời Yêu',
        caption: '4 gói Ngọt Ngào, Hài Hước, Thơ Tình, Lời Chúc với nhiều câu thơ tiếng Việt cực tình cảm.',
      },
      {
        badge: 'Đo Tốc Độ WPM & Chuỗi',
        caption: 'Hoàn thành câu nhận 120đ cơ bản cộng thưởng tốc độ WPM và chuỗi thắng (+20đ/vòng).',
      },
      {
        badge: 'Gõ Từng Từ Đỏ/Xanh Trực Tiếp',
        caption: 'Chữ đúng sáng xanh, gõ nhầm báo đỏ tức thì giúp bạn sửa ngay bằng Backspace không mất nhịp!',
      },
    ],
    goal: 'Gõ hoàn chỉnh và chính xác các câu thơ tình tiếng Việt với tốc độ WPM cao nhất qua 5 vòng để giành điểm quán quân.',
    steps: [
      {
        icon: '💌',
        title: 'Đọc câu thơ mục tiêu trên bảng',
        detail:
          'Mỗi vòng hiển thị 1 câu thơ hoặc lời tỏ tình Việt Nam; thanh tiến độ hiển thị trực tiếp vị trí bạn và đối thủ đang gõ.',
      },
      {
        icon: '⌨️',
        title: 'Gõ chuẩn từng chữ cái theo nhịp',
        detail:
          'Gõ nối tiếp từng từ vào ô nhập liệu (nhấn Space để chuyển sang từ kế tiếp, Backspace để sửa ngay khi hiện chữ đỏ).',
      },
      {
        icon: '🏆',
        title: 'Về đích 5 vòng & so điểm WPM',
        detail:
          'Người hoàn thành câu nhanh hơn và giữ độ chính xác cao nhận thưởng tốc độ cùng điểm chuỗi (+20đ/vòng) qua 5 vòng!',
      },
    ],
    mobileControl:
      'Chạm vào khung gõ chữ để mở bàn phím điện thoại (hỗ trợ gõ Telex/VNI mượt mà) và theo dõi thanh tiến độ từng từ.',
    desktopControl:
      'Gõ trực tiếp trên bàn phím máy tính; Space chuyển từ, Backspace sửa lỗi, Enter hoàn tất khi xong từ cuối.',
    tips: [
      'Gõ đều tay ít sai còn nhanh hơn gõ vội rồi phải bấm Backspace xóa đi viết lại cả chữ có dấu!',
      'Đọc trước 1–2 từ tiếp theo trong lúc tay đang gõ từ hiện tại để ngón tay không bị khựng giữa chừng.',
    ],
    winConditionBadge: 'Điểm & WPM cao nhất (5 vòng)',
  },

  lanternsky: {
    gameId: 'lanternsky',
    diagramKind: 'couple_romance_choice',
    visualCaption:
      'Trò chơi kỷ niệm #100 — Đêm Đèn Trời Hội An: 4 sắc đèn hoa đăng, 80 lời chúc 4 chủ đề (hoặc tự viết ước nguyện riêng) thả lên bầu trời đêm!',
    visualCallouts: [
      {
        badge: 'Chọn 4 Sắc Đèn Hội An',
        caption: 'Đỏ Son, Vàng Hoàng Kim, Tím Mộng Mơ, Ngọc Bích — hai bạn chọn trùng màu đèn thưởng ngay +60đ!',
      },
      {
        badge: '80 Lời Chúc & Tự Viết 48 Ký Tự',
        caption: 'Chọn lời chúc có sẵn theo 4 chủ đề (Tình yêu, Hành trình, Mái ấm, Tương lai) hoặc tự viết ước nguyện riêng!',
      },
      {
        badge: 'Đèn Đôi Tâm Giao Tới +240đ',
        caption: 'Mỗi đèn thả +100đ, trùng chủ đề +80đ (+180đ), trùng cả màu lẫn chủ đề bùng nổ +240đ rực sáng bầu trời!',
      },
    ],
    goal: 'Cùng người thương chọn sắc đèn hoa đăng và gửi gắm ước nguyện qua 6 lượt thả đèn để thắp sáng bầu trời kỷ niệm trò chơi thứ #100 với điểm Hòa Hợp cao nhất.',
    steps: [
      {
        icon: '🏮',
        title: 'Chọn sắc màu đèn trời của bạn',
        detail:
          'Chọn 1 trong 4 màu đèn Hội An (Đỏ Son, Vàng Kim, Tím Mơ, Ngọc Bích) — chọn kín để tạo bất ngờ xem hai bạn có trùng màu không!',
      },
      {
        icon: '💌',
        title: 'Chọn chủ đề & viết điều ước',
        detail:
          'Chọn 1 trong 80 lời chúc thuộc 4 chủ đề (Tình yêu, Hành trình, Mái ấm, Tương lai) hoặc tự gõ lời chúc riêng dài tối đa 48 ký tự.',
      },
      {
        icon: '🌟',
        title: 'Cùng thả đèn lên bầu trời đêm',
        detail:
          'Khi cả hai bấm Thả Đèn, đôi đèn hoa đăng cùng bay lên bầu trời sao: +100đ cơ bản, trùng màu +60đ, trùng chủ đề +80đ (tối đa +240đ/vòng)!',
      },
      {
        icon: '👑',
        title: 'Lưu giữ Đêm Hội Đèn Trời 100',
        detail:
          'Sau 6 lượt, bầu trời ngập tràn 12 chiếc đèn ước nguyện của riêng hai bạn cùng tấm thiệp kỷ niệm Trò Chơi Thứ #100!',
      },
    ],
    mobileControl:
      'Chạm chọn 1 trong 4 màu đèn, chọn thẻ lời chúc (hoặc gõ lời ước riêng) rồi chạm nút Thả Đèn Lên Trời.',
    desktopControl:
      'Click chọn màu đèn và thẻ ước nguyện; gõ trực tiếp lời chúc tùy chọn rồi nhấn Enter hoặc click Thả Đèn; Escape đóng bảng phụ.',
    tips: [
      'Mỗi vòng hãy thử đồng bộ tâm ý đoán xem nửa kia sẽ chọn màu đèn hay chủ đề nào để kích hoạt liên hoàn +240đ Đèn Đôi Tâm Giao!',
      'Đừng bỏ qua ô Tự Viết Lời Chúc — ghi một lời hứa nhỏ cho chuyến đi sắp tới của hai đứa sẽ khiến bầu trời cuối trận siêu cảm động.',
    ],
    winConditionBadge: 'Điểm Hòa Hợp Đêm Đèn #100',
  },
};
