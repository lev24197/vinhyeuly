import type { GameRulesEntry } from './gameRulesTypes';

export type ArcadeGameId =
  | 'airhockey'
  | 'billiards'
  | 'pong'
  | 'minesweeper'
  | 'dotsboxes'
  | 'minisoccer'
  | 'tetrisduel'
  | 'bubbleshooter'
  | 'snakebattle'
  | 'suikaduel'
  | 'darts'
  | 'whackamole'
  | 'flappyduel'
  | 'simonsays'
  | 'reactionduel'
  | 'brickbreaker'
  | 'archeryduel'
  | 'heartcatcher'
  | 'spaceinvaders'
  | 'stacktower'
  | 'minigolf'
  | 'bowling2d'
  | 'tanks2d'
  | 'plinko'
  | 'miniracer'
  | 'fruitninja'
  | 'pinball'
  | 'basketball'
  | 'doodlejump'
  | 'crossyroad';

export const ARCADE_GAME_RULES: Record<ArcadeGameId, GameRulesEntry> = {
  airhockey: {
    gameId: 'airhockey',
    diagramKind: 'arcade_paddle_goal',
    visualCaption:
      'Kéo gậy đẩy trong nửa sân của bạn để chặn đĩa neon và đánh bật vào khung thành đối phương.',
    visualCallouts: [
      { badge: '⚡ Đánh Bật Bờ', caption: 'Sút đĩa chéo dội thành băng để đánh lừa hướng thủ môn.' },
      { badge: '👆 Đa Chạm 2 Người', caption: 'Chơi 2 người chung 1 điện thoại ngang cực mượt.' },
      { badge: '🎯 Chạm 7 Bàn', caption: 'Người ghi đủ số bàn mục tiêu trước giành chiến thắng!' },
    ],
    goal: 'Điều khiển gậy đẩy mượt 60fps để sút đĩa phát sáng lọt vào khung thành đối thủ và cán mốc điểm mục tiêu trước.',
    steps: [
      {
        icon: '🏒',
        title: 'Bắt đầu & giữ nửa sân',
        detail: 'Bấm Bắt Đầu Trận Đấu để thả đĩa ở giữa sân; mỗi người chỉ di chuyển gậy trong nửa sân của mình.',
      },
      {
        icon: '⚡',
        title: 'Đỡ đĩa và phản công nhanh',
        detail: 'Đẩy mạnh gậy vào đĩa khi đĩa lại gần để truyền vận tốc tối đa và tạo tia lửa neon.',
      },
      {
        icon: '🎯',
        title: 'Dứt điểm chéo góc',
        detail: 'Tận dụng 2 thành băng trên–dưới để sút góc hẹp khiến đối thủ hoặc Bot khó kịp cản phá.',
      },
      {
        icon: '🏆',
        title: 'Chạm mốc thắng ván',
        detail: 'Ai ghi đủ số bàn thắng mục tiêu (mặc định 7 bàn) trước sẽ nâng cúp vô địch!',
      },
    ],
    mobileControl: 'Chạm và kéo gậy trực tiếp trong nửa sân của bạn (hỗ trợ 2 ngón cùng lúc ở chế độ 2 người).',
    desktopControl: 'Di chuyển chuột hoặc nhấn giữ kéo chuột trên nửa sân của bạn để đánh đĩa.',
    tips: [
      'Đừng lao gậy quá sát vạch giữa — luôn chừa khoảng lùi trước khung thành để kịp đỡ cú bật ngược.',
      'Chạm đĩa theo góc 45 độ vào thành băng trên/dưới sẽ tạo quỹ đạo chữ V cực khó đoán!',
    ],
    winConditionBadge: 'Chạm 7 bàn thắng trước',
  },

  billiards: {
    gameId: 'billiards',
    diagramKind: 'arcade_aim_physics',
    visualCaption:
      'Kéo ngắm tia phản xạ đánh đúng nhóm Bi Trơn (1–7) hoặc Bi Sọc (9–15), sau đó kết liễu Bi số 8.',
    visualCallouts: [
      { badge: '🎯 Tia Ngắm Chuẩn', caption: 'Hiển thị hướng đi bi mục tiêu & lực đánh trực quan.' },
      { badge: '🎱 Bi Trơn / Bi Sọc', caption: 'Ăn bi hợp lệ đầu tiên sẽ chốt nhóm bi của bạn.' },
      { badge: '📍 Đặt Bi Tự Do', caption: 'Đối thủ phạm lỗi sẽ trao quyền đặt Bi Trắng tùy ý.' },
    ],
    goal: 'Đưa toàn bộ 7 bi thuộc nhóm của mình (Trơn 1–7 hoặc Sọc 9–15) vào lỗ rồi đánh Bi số 8 vào lỗ hợp lệ để thắng.',
    steps: [
      {
        icon: '🎯',
        title: 'Khai cuộc & phân nhóm bi',
        detail: 'Kéo trực tiếp trên mặt bàn để xoay cơ ngắm & căn lực, thả tay (hoặc bấm Đánh Bi!) để phát bi.',
      },
      {
        icon: '🎱',
        title: 'Ăn sạch nhóm bi của bạn',
        detail: 'Đưa bi hợp lệ vào lỗ giúp bạn giữ lượt đánh liên tiếp; nhớ chạm trúng bi nhóm mình trước.',
      },
      {
        icon: '📍',
        title: 'Né phạm lỗi mất lượt',
        detail: 'Để Bi Trắng rơi lỗ hoặc đánh hụt bi nhóm mình sẽ trao quyền Đặt Bi Tự Do (Ball in Hand) cho đối thủ.',
      },
      {
        icon: '🏆',
        title: 'Kết liễu Bi số 8',
        detail: 'Khi hết 7 bi nhóm mình, đánh Bi số 8 vào lỗ để thắng (đánh rơi Bi 8 sớm khi còn bi sẽ thua ngay!).',
      },
    ],
    mobileControl: 'Kéo trực tiếp trên bàn để xoay cơ & chỉnh lực, hoặc chạm ngắm rồi chọn lực Nhẹ/Vừa/Mạnh và bấm Đánh Bi!',
    desktopControl: 'Nhấn giữ kéo chuột trên mặt bàn để ngắm và thả ra để bắn, hoặc dùng thanh trượt lực bên phải.',
    tips: [
      'Dùng lực Nhẹ–Vừa (35%–65%) cho các cú bi gần lỗ để tránh Bi Trắng lăn quá đà rơi lỗ.',
      'Nếu bị đối thủ che góc, hãy ngắm bật băng nhẹ chạm bi nhóm mình thay vì đánh mạnh dễ phạm lỗi.',
    ],
    winConditionBadge: 'Dọn nhóm bi + ăn Bi số 8',
  },

  pong: {
    gameId: 'pong',
    diagramKind: 'arcade_paddle_goal',
    visualCaption:
      'Trượt vợt neon đón quả bóng sao chổi, đánh bằng mép vợt để tạo độ xoáy tăng tốc chuỗi Rally!',
    visualCallouts: [
      { badge: '🔥 Chuỗi Rally', caption: 'Càng đánh qua lại lâu, bóng càng bay nhanh rực lửa!' },
      { badge: '⚡ Đánh Xoáy Mép Vợt', caption: 'Đón bóng ở rìa vợt tạo góc bật sắc lẹm.' },
      { badge: '🤖 3 Cấp Bot AI', caption: 'Chạm nút Bot góc trên để đổi Nhẹ / Chuẩn / Pro.' },
    ],
    goal: 'Di chuyển thanh vợt đón bóng neon và đánh vượt qua vợt đối thủ để ghi đủ điểm mục tiêu trước.',
    steps: [
      {
        icon: '🏓',
        title: 'Khởi động trận đấu',
        detail: 'Bấm Bắt Đầu Ngay! để giao bóng neon từ vạch giữa sân hướng về một phía.',
      },
      {
        icon: '⚡',
        title: 'Đón bóng & tạo xoáy',
        detail: 'Đánh bóng bằng mép trên hoặc mép dưới của vợt để đổi góc bay đột ngột và ép đối thủ di chuyển xa.',
      },
      {
        icon: '🔥',
        title: 'Tăng tốc theo chuỗi Rally',
        detail: 'Mỗi pha đỡ thành công đẩy tốc độ bóng cao hơn; giữ tập trung để phá kỷ lục Rally dài nhất!',
      },
      {
        icon: '🏆',
        title: 'Chạm mốc chiến thắng',
        detail: 'Mỗi lần đối phương đánh hụt bạn được +1 điểm — ai chạm điểm mục tiêu trước sẽ vô địch!',
      },
    ],
    mobileControl: 'Trượt ngón tay lên/xuống bên nửa sân của bạn (hỗ trợ 2 ngón đa chạm khi đấu 2 người trên 1 máy).',
    desktopControl: 'Rê chuột lên/xuống trên sân hoặc bấm phím W/S (trái) và ↑/↓ (phải).',
    tips: [
      'Khi bóng tăng tốc cao ở Rally 10+, hãy đưa vợt về gần tâm sân sau mỗi cú đánh để dễ đón cả hai góc.',
      'Vừa trượt vợt theo hướng bóng vừa chạm bóng sẽ truyền thêm lực xoáy khiến đối thủ rất khó đọc đường bóng!',
    ],
    winConditionBadge: 'Ghi đủ điểm mục tiêu trước',
  },

  minesweeper: {
    gameId: 'minesweeper',
    diagramKind: 'board_puzzle_grid',
    visualCaption:
      'Cùng tranh điểm trên bãi mìn chung 12×8: mở ô an toàn (+1đ), cắm cờ đúng mìn (+3đ) và né kích nổ (-5đ)!',
    visualCallouts: [
      { badge: '⛏️ Mở Ô (+1đ)', caption: 'Cú mở đầu luôn an toàn & loang rộng vùng số 0.' },
      { badge: '🚩 Cắm Cờ (+3đ)', caption: 'Đánh dấu chuẩn vị trí mìn để ăn điểm thưởng lớn.' },
      { badge: '💣 Né Mìn (-5đ)', caption: 'Chạm nhầm mìn bị trừ điểm và mất lượt ngay!' },
    ],
    goal: 'Đọc các con số gợi ý trên bãi mìn chung 12×8 (16 quả mìn) để mở ô an toàn, cắm cờ chuẩn xác và đạt tổng điểm cao hơn.',
    steps: [
      {
        icon: '⛏️',
        title: 'Mở ô đọc manh mối',
        detail: 'Mỗi con số (1–8) cho biết chính xác có bao nhiêu quả mìn nằm trong 8 ô bao quanh nó.',
      },
      {
        icon: '🚩',
        title: 'Bật chế độ Cắm Cờ săn +3đ',
        detail: 'Khi chắc chắn ô nào có mìn, chuyển sang chế độ Cắm Cờ 🚩 để khóa mìn và nhận ngay +3 điểm.',
      },
      {
        icon: '💣',
        title: 'Tránh giẫm mìn -5đ',
        detail: 'Mở trúng mìn khiến mìn nổ và trừ ngay 5 điểm — đừng đoán mò khi còn manh mối chắc chắn!',
      },
      {
        icon: '🏆',
        title: 'Hết bãi mìn phân thắng bại',
        detail: 'Khi mọi ô an toàn hoặc toàn bộ mìn được giải quyết, người có tổng điểm cao hơn sẽ thắng!',
      },
    ],
    mobileControl: 'Chạm nút chuyển đổi Mở Ô / Cắm Cờ rồi chạm trực tiếp vào ô trên bãi mìn 12×8.',
    desktopControl: 'Click trái để mở ô, click phải (hoặc chuyển chế độ Cắm Cờ) để đánh dấu mìn.',
    tips: [
      'Ưu tiên săn ô mìn chắc chắn 100% để cắm cờ lấy +3đ trước khi đối thủ kịp chiếm mất!',
      'Các góc có số 1 tiếp giáp đúng 1 ô chưa mở luôn là mìn — cắm cờ ngay để bứt tốc điểm số.',
    ],
    winConditionBadge: 'Cao điểm hơn khi sạch bãi mìn',
  },

  dotsboxes: {
    gameId: 'dotsboxes',
    diagramKind: 'board_line_connect',
    visualCaption:
      'Nối các cạnh giữa hai chấm liền kề — hoàn thành cạnh thứ 4 của ô vuông để chiếm đất và đi tiếp ngay!',
    visualCallouts: [
      { badge: '✏️ Nối 1 Cạnh', caption: 'Mỗi lượt vẽ 1 đoạn thẳng ngang hoặc dọc giữa 2 chấm.' },
      { badge: '🔄 Đóng Ô Đi Tiếp', caption: 'Chiếm được ô vuông sẽ được thưởng thêm lượt ngay!' },
      { badge: '⚡ Chuỗi Ăn Liên Hoàn', caption: 'Dẫn đối thủ mở chuỗi để gom liền nhiều ô trong 1 lượt.' },
    ],
    goal: 'Hoàn thành cạnh thứ 4 để chiếm nhiều ô vuông mang màu nhân vật của bạn hơn đối thủ khi bảng kín cạnh.',
    steps: [
      {
        icon: '✏️',
        title: 'Chọn cạnh chưa nối',
        detail: 'Đến lượt bạn, chạm vào khoảng trống giữa hai chấm liền kề để nối một cạnh màu của bạn.',
      },
      {
        icon: '🎯',
        title: 'Đóng kín ô vuông',
        detail: 'Nếu đoạn thẳng đó khép kín đủ 4 cạnh của 1 (hoặc 2!) ô vuông, ô đó thuộc về bạn và cộng điểm.',
      },
      {
        icon: '🔄',
        title: 'Nhận lượt thưởng liên hoàn',
        detail: 'Mỗi khi chiếm được ô, bạn tiếp tục đi ngay lập tức cho đến khi nước đi không đóng thêm ô nào.',
      },
      {
        icon: '🏆',
        title: 'Tổng kết chiếm đất',
        detail: 'Khi toàn bộ các ô trên bảng được đóng kín, người sở hữu nhiều ô vuông nhất sẽ thắng!',
      },
    ],
    mobileControl: 'Chạm trực tiếp vào khe nối giữa hai chấm liền kề trên bàn cờ để vẽ cạnh.',
    desktopControl: 'Di chuột xem trước đoạn nối phát sáng và click trái để chốt cạnh.',
    tips: [
      'Tránh vẽ cạnh thứ 3 của một ô vuông trừ khi buộc phải mở — đó là món quà dâng sẵn cho đối thủ!',
      'Cuối ván, hãy hy sinh 2 ô nhỏ ở chuỗi ngắn để ép đối thủ phải mở chuỗi dài 5–6 ô cho bạn gom trọn.',
    ],
    winConditionBadge: 'Chiếm nhiều ô vuông nhất',
  },

  minisoccer: {
    gameId: 'minisoccer',
    diagramKind: 'arcade_paddle_goal',
    visualCaption:
      'Điều khiển tiền đạo mượt 60fps tranh bóng, ăn Tim 💖 tăng tốc và tung cú Sút Mạnh ⚡ cháy lưới!',
    visualCallouts: [
      { badge: '⚽ Dẫn Bóng 60fps', caption: 'Kéo tay dẫn tiền đạo cắt góc và cướp bóng đối thủ.' },
      { badge: '⚡ Sút Mạnh (Space)', caption: 'Tung cú sút uy lực khi ở gần bóng để xuyên thủng khung thành.' },
      { badge: '💖 Tim Tăng Tốc', caption: 'Nhặt Tim trên sân giúp chạy bứt tốc trong vài giây!' },
    ],
    goal: 'Đưa quả bóng vào khung thành đối phương nhiều hơn trong thời gian thi đấu (hoặc chạm mốc bàn thắng trước).',
    steps: [
      {
        icon: '⚽',
        title: 'Tranh bóng giao bóng',
        detail: 'Điều khiển cầu thủ của bạn áp sát bóng ở giữa sân, che chắn hướng sút của đối phương.',
      },
      {
        icon: '💖',
        title: 'Săn Tim tăng tốc',
        detail: 'Nhặt các biểu tượng Tim xuất hiện ngẫu nhiên giữa sân để kích hoạt tăng tốc vượt mặt đối thủ.',
      },
      {
        icon: '⚡',
        title: 'Kích hoạt Sút Mạnh',
        detail: 'Khi áp sát bóng đúng hướng khung thành, bấm Sút Mạnh ⚡ (hoặc Space) để tung cú sút cực căng!',
      },
      {
        icon: '🏆',
        title: 'Nâng cúp sân cỏ mini',
        detail: 'Ai chạm mốc bàn thắng mục tiêu trước hoặc dẫn bàn khi hết giờ sẽ giành chiến thắng!',
      },
    ],
    mobileControl: 'Kéo ngón tay trực tiếp trên sân (hỗ trợ 2 ngón cùng lúc khi đấu 2 người 1 máy) và bấm nút ⚡ Sút Mạnh.',
    desktopControl: 'Di chuyển bằng WASD / phím mũi tên (↑↓←→) và bấm Space hoặc Shift để tung cú Sút Mạnh.',
    tips: [
      'Đừng đuổi theo bóng sát góc kẹt một cách mù quáng — đứng chắn đường bóng bật tường sẽ dễ phản công hơn.',
      'Giữ chiêu Sút Mạnh ⚡ để dứt điểm ngay khi đối thủ vừa băng lên quá nửa sân bỏ trống gôn!',
    ],
    winConditionBadge: 'Chạm mốc bàn thắng trước',
  },

  tetrisduel: {
    gameId: 'tetrisduel',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Xếp gạch 10×20 tốc độ 60fps: xóa 2–4 hàng cùng lúc để bắn Hàng Tim 💖 sang ép bàn đối thủ chạm trần!',
    visualCallouts: [
      { badge: '💖 Bắn Hàng Tim', caption: 'Xóa 2/3/4 hàng gửi ngay +1/+2/+4 hàng rác tim sang địch!' },
      { badge: '📦 Ô Giữ & Bóng Rơi', caption: 'Lưu khối dài chữ I vào ô Giữ để chờ ăn TETRIS 4 hàng.' },
      { badge: '⚡ Rơi Nhanh & Chặn Đòn', caption: 'Xóa hàng kịp lúc để trung hòa hàng tim sắp dâng lên.' },
    ],
    goal: 'Xếp gạch gọn gàng, xóa nhiều hàng liên tiếp để đẩy hàng tim sang ép đối thủ tràn trần và thắng BO3 trước.',
    steps: [
      {
        icon: '💠',
        title: 'Di chuyển, xoay & thả gạch',
        detail: 'Canh theo bóng mờ (ghost piece) dưới đáy, xoay khớp khe trống và bấm ⚡ Rơi Nhanh để khóa khối tức thì.',
      },
      {
        icon: '📦',
        title: 'Tận dụng ô Giữ (Hold)',
        detail: 'Bấm Giữ (phím C/Shift) để cất tạm thanh I dài hoặc đổi khối phù hợp hơn cho mặt bàn hiện tại.',
      },
      {
        icon: '💖',
        title: 'Gửi & chặn Hàng Tim',
        detail: 'Xóa từ 2 hàng trở lên hoặc nối chuỗi Combo sẽ bắn hàng tim sang đối thủ, đồng thời trừ bớt hàng tim sắp đẩy lên bàn bạn.',
      },
      {
        icon: '🏆',
        title: 'Vô địch BO3 Xếp Gạch',
        detail: 'Khi gạch đối thủ tràn lên đỉnh bạn thắng 1 ván — thắng trước số ván mục tiêu (BO3) là vô địch!',
      },
    ],
    mobileControl: 'Dùng cụm nút cảm ứng tốc độ cao bên phải: ◀ ▶ (giữ để trượt nhanh), ↻ Xoay, ⬇ Mềm, 📦 Giữ, ⚡ Rơi Nhanh!',
    desktopControl: 'Phím ←/→ (hoặc A/D) di chuyển, ↑/W/X xoay, ↓/S rơi mềm, Space rơi nhanh, C/Shift giữ khối.',
    tips: [
      'Luôn chừa 1 cột trống ngoài cùng bên phải (hoặc trái) và cất thanh I vào ô Giữ để xả cú TETRIS +4 💖 bất ngờ!',
      'Đừng bỏ qua chuỗi Combo xóa 1–2 hàng liên tiếp: Combo x3 trở lên gửi hàng tim cực gắt và rất dễ phòng thủ.',
    ],
    winConditionBadge: 'Thắng BO3 (ép đối thủ chạm trần)',
  },

  bubbleshooter: {
    gameId: 'bubbleshooter',
    diagramKind: 'arcade_aim_physics',
    visualCaption:
      'Ngắm tia laser dội tường, ghép 3+ bóng cùng màu để làm rụng cả mảng bóng treo và gửi bóng phạt sang đối thủ!',
    visualCallouts: [
      { badge: '🎯 Tia Laser Dội Tường', caption: 'Ngắm phản xạ qua 2 thành bên để luồn bóng lên tầng cao.' },
      { badge: '💥 Thả Rụng Mảng Lớn', caption: 'Cắt đứt gốc treo khiến toàn bộ chùm bóng bên dưới rơi nổ!' },
      { badge: '🔄 Đổi Màu Bóng', caption: 'Bấm đổi bóng hiện tại với bóng dự bị khi lệch màu.' },
    ],
    goal: 'Phá nổ bóng màu nhanh tay, tạo cụm rụng lớn để ghi điểm cao hơn hoặc ép sân bóng đối thủ chạm vạch đáy trước.',
    steps: [
      {
        icon: '🎯',
        title: 'Kéo ngắm tia dẫn đường',
        detail: 'Kéo tay trên sân bóng để điều chỉnh góc bắn; tia đứt nét sẽ hiện chính xác đường dội tường.',
      },
      {
        icon: '✨',
        title: 'Nổ cụm 3+ bóng cùng màu',
        detail: 'Thả tay để bắn: khi 3 bóng cùng màu trở lên chạm nhau, cả cụm nổ tung và cộng điểm thưởng.',
      },
      {
        icon: '💥',
        title: 'Thả rụng & bắn bóng phạt',
        detail: 'Phá các bóng neo phía trên để thả rụng hàng loạt bóng khác màu — rụng càng nhiều gửi bóng phạt sang đối thủ càng mạnh!',
      },
      {
        icon: '🏆',
        title: 'Trụ vững & vượt điểm',
        detail: 'Giữ hàng bóng không chạm vạch đỏ đáy sân để giành chiến thắng trước đối thủ!',
      },
    ],
    mobileControl: 'Kéo tay trực tiếp trên bàn để căn tia laser rồi thả tay bắn; bấm nút Đổi Bóng khi cần chuyển màu.',
    desktopControl: 'Rê chuột ngắm & click bắn, hoặc dùng ←/→ (A/D) chỉnh góc, Space/↑/W bắn, C/S đổi bóng.',
    tips: [
      'Luôn nhìn lên hàng bóng trên cùng: 1 phát dội tường cắt đúng 2 bóng neo có thể kéo sập nửa màn hình!',
      'Chủ động bấm Đổi Bóng (C) nếu viên dự bị giúp bạn hoàn thành ngay cụm 3 màu thay vì bắn tạm làm dày trần.',
    ],
    winConditionBadge: 'Dọn sạch bóng / vượt điểm trước',
  },

  snakebattle: {
    gameId: 'snakebattle',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Lái rắn neon Hồng – Xanh ăn Dâu Tây 🍓 tăng dài, săn Sao Vàng ⭐ bật Khiên 3 giây xuyên tường & cắt đầu đối thủ!',
    visualCallouts: [
      { badge: '🍓 Dâu Tây (+10đ)', caption: 'Ăn dâu giúp rắn dài thêm 1 đốt và tăng điểm nhanh.' },
      { badge: '⭐ Khiên Sao 3 Giây', caption: 'Xuyên tường & xuyên thân an toàn, thắng cả pha đâm trực diện!' },
      { badge: '⚡ Cắt Đầu Đối Thủ', caption: 'Khép góc khiến đối thủ đâm vào thân rắn của bạn.' },
    ],
    goal: 'Điều khiển rắn neon ăn vật phẩm tăng chiều dài, giữ sinh tồn và ép rắn đối thủ va tường hoặc thân rắn để thắng BO3.',
    steps: [
      {
        icon: '🐍',
        title: 'Chuyển hướng mượt 4 chiều',
        detail: 'Dẫn đầu rắn không đâm vào tường viền, thân mình hay thân đối thủ (không thể quay ngược 180 độ tức thì).',
      },
      {
        icon: '🍓',
        title: 'Tranh Dâu Tây & Sao Vàng',
        detail: 'Ăn 🍓 Dâu Tây (+10đ, +1 đốt) để mạnh hơn trong pha đối đầu và tranh ⭐ Sao Vàng (+25đ + Khiên 3 giây).',
      },
      {
        icon: '⚡',
        title: 'Ép góc & đánh trực diện',
        detail: 'Khi hai đầu rắn chạm nhau cùng lúc, rắn đang có Khiên ⭐ (hoặc rắn dài hơn) sẽ thắng ngay lập tức!',
      },
      {
        icon: '🏆',
        title: 'Giành cúp BO3 Rắn Neon',
        detail: 'Người sống sót thắng ván; chạm đủ số ván thắng mục tiêu trước để vô địch!',
      },
    ],
    mobileControl: 'Vuốt trực tiếp 4 hướng trên sàn đấu HOẶC bấm cụm phím ▲ ◀ ▶ ▼ tốc độ cao bên phải.',
    desktopControl: 'Phím WASD hoặc mũi tên ↑↓←→ (chế độ 2 người 1 máy: P1 dùng WASD, P2 dùng ↑↓←→).',
    tips: [
      'Khi thấy Sao Vàng ⭐ xuất hiện, hãy lao tới giành trước — 3 giây Khiên giúp bạn tự tin lao thẳng cắt đầu đối thủ!',
      'Đừng chạy sát mép tường liên tục khi đối thủ ở gần vì rất dễ bị ép kín lối thoát.',
    ],
    winConditionBadge: 'Thắng BO3 (ép rắn địch va chạm)',
  },

  suikaduel: {
    gameId: 'suikaduel',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Thả hoa quả rơi nảy vật lý 60fps — ghép 2 quả giống nhau để tiến hóa 9 cấp từ Cherry 🍒 lên Dưa Hấu 🍉 (+400đ)!',
    visualCallouts: [
      { badge: '🍒→🍉 9 Cấp Tiến Hóa', caption: '2 quả cùng cấp chạm nhau hợp thành quả lớn hơn.' },
      { badge: '⚡ Ghép Dây Chuyền', caption: 'Sắp xếp bậc thang lớn→nhỏ để kích nổ liên hoàn nhiều cấp!' },
      { badge: '⚠️ Né Vạch Đỏ Tràn Thùng', caption: 'Để quả tràn qua vạch đỏ trên đỉnh sẽ kết thúc ván sớm!' },
    ],
    goal: 'Thả và ghép các loại hoa quả cùng cấp để tiến hóa tới Dưa Hấu khổng lồ, đua đạt điểm mục tiêu (1.500đ) trước đối thủ.',
    steps: [
      {
        icon: '🍒',
        title: 'Ngắm vị trí & thả quả',
        detail: 'Quan sát quả đang cầm và quả tiếp theo, di chuyển đường gióng thẳng rồi thả quả rơi vào thùng.',
      },
      {
        icon: '🍉',
        title: 'Ghép 2 quả cùng loại',
        detail: 'Khi 2 quả giống hệt chạm nhau, chúng hòa làm 1 quả cấp cao hơn (🍒→🍓→🍇→🍊→🍑→🍎→🍐→🍍→🍉) và cộng điểm lớn.',
      },
      {
        icon: '⚠️',
        title: 'Giữ thùng không tràn vạch đỏ',
        detail: 'Cẩn thận khi thùng đầy dần: quả chất vượt quá vạch đỏ cảnh báo quá lâu sẽ tính tràn thùng!',
      },
      {
        icon: '🏆',
        title: 'Đua điểm thắng BO3',
        detail: 'Ai chạm điểm mục tiêu trước hoặc khiến đối thủ tràn thùng trước sẽ thắng ván!',
      },
    ],
    mobileControl: 'Kéo chạm trên thùng gỗ để ngắm rồi thả tay rơi quả, hoặc bấm nút ◀ ▶ và nút Thả Quả! bên phải.',
    desktopControl: 'Di chuyển chuột trên thùng & click để thả, hoặc dùng phím ←/→ (A/D) chỉnh và Space/Enter/↓ thả quả.',
    tips: [
      'Luôn dồn những quả to nhất về một góc đáy thùng và xếp quả nhỏ kế cận theo thứ tự bậc thang để dễ nổ chuỗi!',
      'Tránh thả quả nhỏ lọt xuống khe sâu bên dưới quả lớn — khe kẹt sẽ khiến thùng đầy lên rất nhanh.',
    ],
    winConditionBadge: 'Chạm 1.500đ hoặc ép địch tràn thùng',
  },

  darts: {
    gameId: 'darts',
    diagramKind: 'arcade_aim_physics',
    visualCaption:
      'Khóa trục Ngang rồi trục Dọc đúng nhịp 2 chạm để phóng phi tiêu cắm thẳng Hồng Tâm (50đ) hoặc Triple 20 (+60đ)!',
    visualCallouts: [
      { badge: '🎯 Khóa 2 Nhịp X → Y', caption: 'Nhịp 1 chốt trục ngang, nhịp 2 chốt trục dọc phóng tiêu.' },
      { badge: '🔥 Triple 20 (+60đ)', caption: 'Vành trong ×3 ô 20 là mỏ điểm nhanh nhất bàn phi tiêu!' },
      { badge: '🏁 Về Đúng 0 Điểm', caption: 'Ném quá số điểm còn lại sẽ bị Bust (hủy lượt 3 tiêu).' },
    ],
    goal: 'Từ mốc điểm khởi đầu (301 hoặc 501), mỗi lượt ném 3 phi tiêu trừ điểm dần để chạm chính xác mốc 0 điểm trước đối thủ.',
    steps: [
      {
        icon: '🎯',
        title: 'Nhịp 1: Khóa trục Ngang',
        detail: 'Quan sát vạch ngắm quét ngang qua tâm bảng và chạm nút (hoặc bấm Space) đúng lúc đi qua cột mục tiêu.',
      },
      {
        icon: '⚡',
        title: 'Nhịp 2: Khóa trục Dọc & Ném',
        detail: 'Ngay sau đó vạch quét dọc chuyển động — chạm lần 2 chuẩn xác để phóng phi tiêu cắm thẳng vào ô mong muốn!',
      },
      {
        icon: '🔥',
        title: 'Tận dụng vành Double / Triple',
        detail: 'Vành ngoài cùng nhân ×2, vành hẹp giữa nhân ×3, vòng xanh tâm +25đ và Hồng Tâm đỏ +50đ.',
      },
      {
        icon: '🏆',
        title: 'Chốt đúng 0 điểm không Bust',
        detail: 'Nếu cú ném làm điểm âm (vượt quá số điểm còn lại), lượt đó bị tính Bust và điểm quay về đầu lượt.',
      },
    ],
    mobileControl: 'Chạm trực tiếp lên bảng phi tiêu hoặc bấm nút lớn Khóa / Ném Tiêu 2 nhịp liên tiếp.',
    desktopControl: 'Click chuột trên bảng hoặc nhấn phím Space / Enter theo 2 nhịp khóa trục X rồi trục Y.',
    tips: [
      'Giai đoạn đầu hãy nhắm thẳng vùng Triple 20 (phía trên tâm 1 chút) để kéo điểm xuống cực nhanh.',
      'Khi còn dưới 50 điểm, ưu tiên ô đơn an toàn hoặc Hồng Tâm vừa đủ để tránh bị Bust mất oan cả lượt!',
    ],
    winConditionBadge: 'Về chính xác 0 điểm trước',
  },

  whackamole: {
    gameId: 'whackamole',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Đập thật nhanh các chú Chuột Chũi nhô lên từ 9 hang cỏ — săn Chuột Vương Miện (+30đ), né Chuột Bom và bùng nổ Fever ×2!',
    visualCallouts: [
      { badge: '👑 Chuột Vàng (+30đ)', caption: 'Đội vương miện lấp lánh, cộng điểm gấp 3 lần chuột thường!' },
      { badge: '💣 Né Chuột Bom', caption: 'Đập nhầm bom bị trừ điểm và đứt ngay chuỗi Combo!' },
      { badge: '🔥 12s Cuối Fever ×2', caption: 'Tất cả điểm đập trúng nhân đôi trong 12 giây nước rút!' },
    ],
    goal: 'Đập trúng càng nhiều chuột chũi và chuột vương miện càng tốt trong thời gian quy định để ghi điểm cao hơn đối thủ.',
    steps: [
      {
        icon: '🐹',
        title: 'Canh 9 hang cỏ 60fps',
        detail: 'Chạm tức thì vào hang ngay khi chú chuột nhô lên để ghi +10đ và nối dài chuỗi Combo.',
      },
      {
        icon: '👑',
        title: 'Ưu tiên Chuột Vương Miện Vàng',
        detail: 'Chuột Vàng nhô lên chớp nhoáng mang thưởng +30đ — phản xạ nhanh để bỏ xa đối thủ!',
      },
      {
        icon: '💣',
        title: 'Tuyệt đối né Chuột Bom',
        detail: 'Phát hiện bom đen đang xì khói thì thả tay ngay: đập nhầm bom mất điểm và xóa chuỗi Combo.',
      },
      {
        icon: '🔥',
        title: 'Bùng nổ Fever ×2 cuối trận',
        detail: '12 giây cuối tốc độ hang tăng mạnh và mọi cú đập đúng đều được nhân ×2 điểm — lật kèo cực đã!',
      },
    ],
    mobileControl: 'Chạm trực tiếp bằng cả hai ngón tay cái lên 9 hang chuột trên màn hình ngang.',
    desktopControl: 'Click chuột nhanh trực tiếp vào từng hang chuột vừa xuất hiện.',
    tips: [
      'Giữ chuỗi Combo liên tục thay vì đập vội trúng bom — mất Combo ngay trước giờ Fever ×2 rất tiếc điểm!',
      'Đặt tầm mắt vào ô hang chính giữa để bao quát cả 8 hang xung quanh bằng tầm nhìn ngoại vi.',
    ],
    winConditionBadge: 'Cao điểm nhất khi hết giờ',
  },

  flappyduel: {
    gameId: 'flappyduel',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Hai chú chim Hồng – Xanh cùng bay song song qua hàng ống kẹo 60fps: ăn Xu Tim 💖 (+2đ) và cán đích 20 ống trước!',
    visualCallouts: [
      { badge: '🐥 Vỗ Cánh Đều Nhịp', caption: 'Mỗi cú chạm nâng chim bay lên mượt mà qua khe ống.' },
      { badge: '💖 Xu Tim Vàng (+2đ)', caption: 'Gom xu treo giữa khe ống để cộng điểm vượt đối thủ.' },
      { badge: '🏁 Đích 20 Ống (BO3)', caption: 'Về đích trước hoặc sống sót lâu hơn sẽ thắng ván!' },
    ],
    goal: 'Vỗ cánh giữ thăng bằng vượt qua chuỗi ống kẹo, thu thập Xu Tim và chạm mốc 20 ống (hoặc sống sót sau cùng) để thắng BO3.',
    steps: [
      {
        icon: '🐥',
        title: 'Chạm nhịp đầu để cất cánh',
        detail: 'Chạm sân chơi, bấm nút 🐥 Vỗ Cánh! hoặc nhấn Space để bắt đầu đường bay song song cùng đối thủ.',
      },
      {
        icon: '🎯',
        title: 'Vượt qua từng khe ống',
        detail: 'Nhấp vỗ cánh đều tay theo nhịp ngắn — vượt mỗi cặp ống nhận +1 điểm.',
      },
      {
        icon: '💖',
        title: 'Săn Xu Tim giữa không trung',
        detail: 'Canh độ cao hợp lý để ăn thêm Xu Tim Vàng (+2 điểm) treo ở các khoảng hở thuận lợi.',
      },
      {
        icon: '🏆',
        title: 'Cán đích 20 ống thắng BO3',
        detail: 'Nếu đối thủ va ống/đất trước hoặc bạn cán mốc 20 ống cao điểm hơn, bạn thắng ván!',
      },
    ],
    mobileControl: 'Chạm bất kỳ vị trí nào trên khung bầu trời hoặc bấm nút lớn 🐥 Vỗ Cánh! bên phải (2 người: chạm nửa trái/phải).',
    desktopControl: 'Nhấn Space / W / ↑ để vỗ cánh (2 người 1 máy: P1 dùng Space/W, P2 dùng ↑ hoặc phím K).',
    tips: [
      'Luôn nhấp vỗ cánh khi chim sắp ngang mép dưới của ống kế tiếp — bay thấp rồi nhấc lên an toàn hơn là lao từ trên xuống!',
      'Đừng quá ham Xu Tim đặt sát mép ống trên nếu đang dẫn trước — giữ mạng sống luôn là ưu tiên số 1.',
    ],
    winConditionBadge: 'Cán đích 20 ống / thắng BO3',
  },

  simonsays: {
    gameId: 'simonsays',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Ghi nhớ chuỗi ánh sáng & nốt nhạc phát ra từ 4 phím neon Hồng – Vàng – Xanh – Tím rồi bấm lại chuẩn từng bước!',
    visualCallouts: [
      { badge: '🎵 4 Phím 4 Cao Độ', caption: 'Hồng (C4), Vàng (E4), Xanh (G4), Tím (C5) dễ nhớ theo giai điệu.' },
      { badge: '⚡ Chuỗi Dài Dần', caption: 'Mỗi vòng thêm 1 nốt mới và tốc độ phát tăng dần.' },
      { badge: '🔄 Quyền Xem Lại', caption: 'Dùng trợ giúp Xem Lại khi lỡ quên nhịp quan trọng!' },
    ],
    goal: 'Ghi nhớ và lặp lại chính xác chuỗi sắc màu âm nhạc dài hơn đối thủ qua từng vòng tăng tốc.',
    steps: [
      {
        icon: '👀',
        title: 'Quan sát & lắng nghe chuỗi mẫu',
        detail: 'Chờ 4 phím neon phát sáng lần lượt kèm cao độ âm thanh riêng biệt ở đầu mỗi vòng.',
      },
      {
        icon: '🎵',
        title: 'Bấm lặp lại đúng thứ tự',
        detail: 'Chạm từng ô màu đúng chuẩn từ đầu đến cuối trước khi hết thời gian của lượt.',
      },
      {
        icon: '🔄',
        title: 'Dùng Xem Lại đúng lúc',
        detail: 'Khi chuỗi dài 6–8 nốt và bạn chưa chắc chắn, hãy bấm nút Xem Lại để máy chiếu lại chuỗi một lần.',
      },
      {
        icon: '🏆',
        title: 'Trụ vững qua vòng tốc độ cao',
        detail: 'Bấm sai màu sẽ kết thúc lượt — người nhớ được chuỗi dài hơn và đạt điểm cao hơn sẽ thắng!',
      },
    ],
    mobileControl: 'Chạm trực tiếp vào 4 phím màu neon lớn trên màn hình (❤️ Hồng, ⭐ Vàng, 💎 Xanh, 🎵 Tím).',
    desktopControl: 'Click chuột lên 4 phím màu hoặc gõ nhanh các phím số 1, 2, 3, 4 trên bàn phím.',
    tips: [
      'Hãy bật âm thanh! Nhớ bằng giai điệu (Đô–Mi–Sol–Đô) kết hợp nhóm từng cụm 3 màu dễ thuộc gấp đôi chỉ nhìn bằng mắt.',
      'Đọc thầm tên vị trí (Trái–Phải–Trên–Dưới) thay vì chỉ nhớ tên màu để phản xạ nhanh khi tốc độ tăng.',
    ],
    winConditionBadge: 'Nhớ chuỗi dài & cao điểm nhất',
  },

  reactionduel: {
    gameId: 'reactionduel',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Giữ bình tĩnh lúc Đèn Đỏ 🔴, tuyệt đối né Đèn Vàng Bẫy 🟡 và bấm cực tốc ngay khi Đèn Xanh 🟢 bùng nổ!',
    visualCallouts: [
      { badge: '🟢 Xanh: Bấm Ngay!', caption: 'Đo tốc độ phản xạ chính xác đến từng miligiây (ms)!' },
      { badge: '🟡 Vàng: Bẫy Lừa!', caption: 'Đừng mắc lừa đèn vàng — bấm sớm sẽ bị tính phạm lỗi ngay.' },
      { badge: '📱 Chia Đôi 2 Người', caption: 'Đấu 2 người trực tiếp 2 bên màn hình trên cùng 1 điện thoại!' },
    ],
    goal: 'Bấm nhanh hơn đối thủ ngay khi tín hiệu Đèn Xanh bật sáng (không bấm phạm lỗi lúc Đèn Đỏ/Vàng) để thắng các hiệp đấu.',
    steps: [
      {
        icon: '🔴',
        title: 'Tập trung chờ tín hiệu',
        detail: 'Bấm Bắt Đầu để bước vào giai đoạn chờ ngẫu nhiên từ 1,5 đến 4 giây.',
      },
      {
        icon: '🟡',
        title: 'Cảnh giác Đèn Vàng bẫy tâm lý',
        detail: 'Thỉnh thoảng màn hình sẽ nhá Đèn Vàng lừa phản xạ — giữ tay bất động để không bị xử thua hiệp!',
      },
      {
        icon: '🟢',
        title: 'Chạm tức thì khi Đèn Xanh bật',
        detail: 'Ngay khoảnh khắc chuyển sang Xanh lá rực sáng, chạm màn hình nhanh nhất có thể (dưới 250ms là siêu đỉnh!).',
      },
      {
        icon: '🏆',
        title: 'Thắng chuỗi hiệp phản xạ',
        detail: 'Ai đạt số hiệp thắng mục tiêu trước (và giữ kỷ lục ms thấp nhất) sẽ giành chiến thắng!',
      },
    ],
    mobileControl: 'Chạm vùng nút phản xạ của bạn (ở chế độ 2 người, mỗi người đặt tay sẵn ở một nửa màn hình).',
    desktopControl: 'Click chuột lên vùng phản xạ hoặc bấm phím kích hoạt được hiển thị trên màn hình.',
    tips: [
      'Thả lỏng ngón tay cách màn hình khoảng 1 cm thay vì gồng cứng — bạn sẽ giảm được 30–50ms thời gian phản hồi!',
      'Phản ứng theo màu xanh lục đậm thay vì chỉ thấy “màn hình đổi màu” để không bao giờ dính bẫy Đèn Vàng 🟡.',
    ],
    winConditionBadge: 'Thắng nhiều hiệp phản xạ nhanh nhất',
  },

  brickbreaker: {
    gameId: 'brickbreaker',
    diagramKind: 'arcade_paddle_goal',
    visualCaption:
      'Trượt thanh đỡ bắn bóng phá tường gạch neon 6×8 và hứng vật phẩm ×3 Bóng, Thanh Dài, Tim +50đ để càn quét cả bàn!',
    visualCallouts: [
      { badge: '⚡ ×3 Bóng Đa Đạn', caption: 'Nhân 3 bóng cùng lúc phá sạch tường gạch siêu nhanh!' },
      { badge: '📏 Thanh Đỡ Mở Rộng', caption: 'Kéo dài bề rộng thanh đỡ giúp đỡ bóng an toàn tuyệt đối.' },
      { badge: '💖 Hứng Tim +50đ', caption: 'Vật phẩm rơi từ gạch vỡ cộng thẳng điểm lớn vượt đối thủ!' },
    ],
    goal: 'Đỡ bóng phá hết tường gạch neon 6×8 và gom vật phẩm thưởng để đạt điểm cao hơn hoặc dọn sạch bàn trước đối thủ (BO3).',
    steps: [
      {
        icon: '🚀',
        title: 'Phóng bóng khai cuộc',
        detail: 'Chạm màn hình (hoặc bấm Space) để phóng quả bóng neon lên bức tường gạch 6×8.',
      },
      {
        icon: '🎯',
        title: 'Chỉnh góc bật bằng vị trí thanh đỡ',
        detail: 'Đón bóng ở mép thanh đỡ để lái bóng bay chéo góc xuyên lên phía trên tường gạch.',
      },
      {
        icon: '✨',
        title: 'Hứng vật phẩm rơi xuống',
        detail: 'Chủ động đón các viên Power-up: ×3 Bóng, Thanh Dài và Tim +50đ để tăng tốc ghi điểm.',
      },
      {
        icon: '🏆',
        title: 'Dọn gạch & thắng BO3',
        detail: 'Phá sạch bàn hoặc đạt tổng điểm cao hơn khi hết bóng/hết giờ để giành chiến thắng!',
      },
    ],
    mobileControl: 'Kéo ngón tay trực tiếp trên sân để trượt thanh đỡ mượt 60fps; chạm nhanh để phóng bóng.',
    desktopControl: 'Di chuyển chuột hoặc phím ←/→ (A/D) lái thanh đỡ; nhấn Space / ↑ / W để phóng bóng.',
    tips: [
      'Hãy khoan 1 đường hầm ở cột biên trái hoặc phải để đẩy bóng luồn lên nóc tường — bóng tự dội phá sạch hàng trên cực nhanh!',
      'Khi đang có ×3 Bóng, đừng cố cứu quả bóng quá xa góc nếu phải đánh đổi mất cả 2 quả còn lại ở trung tâm.',
    ],
    winConditionBadge: 'Phá sạch gạch / cao điểm nhất BO3',
  },

  archeryduel: {
    gameId: 'archeryduel',
    diagramKind: 'arcade_aim_physics',
    visualCaption:
      'Kéo căng dây cung vàng hồng, đọc hướng gió cánh hoa đào 🌬️ và thả mũi tên cắm chuẩn Hồng Tâm 10 điểm!',
    visualCallouts: [
      { badge: '🏹 Kéo Căng & Thả', caption: 'Căng dây càng mạnh đường bay mũi tên càng thẳng và nhanh.' },
      { badge: '🌬️ Đọc Hướng Gió', caption: 'Gió thổi cánh hoa đào làm lệch mũi tên — nhớ bù góc ngắm!' },
      { badge: '🎯 Hồng Tâm +10đ', caption: 'Bắn chuẩn giữa bia ghi trọn 10 điểm tối đa mỗi mũi tên.' },
    ],
    goal: 'Căn chỉnh góc bắn và bù trừ sức gió chính xác qua từng lượt tên để đạt tổng điểm bắn cung cao hơn đối thủ.',
    steps: [
      {
        icon: '🌬️',
        title: 'Kiểm tra tốc độ & hướng gió',
        detail: 'Nhìn mũi tên gió phía trên sân và hướng bay của cánh hoa đào trước khi giương cung.',
      },
      {
        icon: '🏹',
        title: 'Kéo dây căn góc & lực bắn',
        detail: 'Kéo lùi tay về sau để điều chỉnh góc nâng và độ căng dây theo đường ngắm chấm mờ.',
      },
      {
        icon: '🎯',
        title: 'Thả tên trúng vòng điểm cao',
        detail: 'Thả tay để bắn: Hồng Tâm vàng +10đ, vòng đỏ +8đ, xanh +6đ, vòng ngoài +4/+2đ.',
      },
      {
        icon: '🏆',
        title: 'Tổng điểm sau các lượt bắn',
        detail: 'Sau đủ số mũi tên quy định, cung thủ đạt tổng điểm cao nhất sẽ chiến thắng!',
      },
    ],
    mobileControl: 'Nhấn giữ kéo lùi trên khung bắn để chỉnh góc & lực cung, rồi thả tay để phóng mũi tên.',
    desktopControl: 'Nhấn giữ kéo chuột để ngắm & bắn, hoặc dùng ↑/↓ chỉnh góc, ←/→ chỉnh lực và Space/Enter bắn.',
    tips: [
      'Khi gió ngược mạnh, nâng góc bắn cao hơn bình thường 1–2 nấc và kéo lực gần tối đa (85%–95%) để mũi tên ít bị trôi.',
      'Ghi nhớ cảm giác lực của mũi tên đầu tiên để hiệu chỉnh chuẩn xác ngay cho các mũi tên tiếp theo!',
    ],
    winConditionBadge: 'Tổng điểm cao nhất sau các lượt tên',
  },

  heartcatcher: {
    gameId: 'heartcatcher',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Lướt giỏ mây picnic mượt 60fps hứng dâu tây 🍓, bánh kem 🍰, Tim Vàng 💖, né Bom 💣 và bùng nổ 12 giây cuối Mưa Tim ×2!',
    visualCallouts: [
      { badge: '💖 Tim Vàng +30đ', caption: 'Vật phẩm siêu giá trị giúp bứt phá điểm số tức thì!' },
      { badge: '💣 Né Bom Tinh Nghịch', caption: 'Hứng nhầm bom bị trừ điểm và mất chuỗi Combo hứng.' },
      { badge: '✨ 12s Mưa Tim ×2', caption: 'Bầu trời pastel đổ mưa tim nhân đôi điểm ở chặng nước rút!' },
    ],
    goal: 'Di chuyển giỏ mây hứng thật nhiều bánh ngọt, dâu tây và Tim Vàng trong thời gian giới hạn để vượt điểm đối thủ.',
    steps: [
      {
        icon: '🍓',
        title: 'Lướt giỏ đón quà từ trời',
        detail: 'Trượt giỏ mây qua trái/phải hứng dâu tây, bánh kem và trái tim rơi xuống bầu trời pastel.',
      },
      {
        icon: '💖',
        title: 'Săn Tim Vàng & giữ Combo',
        detail: 'Hứng liên tiếp không bỏ lỡ vật phẩm quý và ưu tiên đón Tim Vàng (+30đ) để nhân điểm cực nhanh.',
      },
      {
        icon: '💣',
        title: 'Lách nhanh né Bom rơi',
        detail: 'Quan sát bom đen rơi xen kẽ giữa bánh ngọt — né sớm để bảo toàn điểm và nhịp di chuyển.',
      },
      {
        icon: '🔥',
        title: 'Bứt tốc 12s Mưa Tim ×2',
        detail: '12 giây cuối kích hoạt Mưa Tim ×2 điểm — gom liên tục để chốt chiến thắng ngoạn mục!',
      },
    ],
    mobileControl: 'Kéo ngón tay trực tiếp trên sân chơi (hoặc bấm nút ◀ ▶) để trượt giỏ mây mượt 60fps.',
    desktopControl: 'Di chuyển chuột ngang trên sân hoặc dùng phím ←/→ (A/D) điều khiển giỏ mây.',
    tips: [
      'Nhìn lên nửa trên màn hình thay vì chỉ nhìn sát mép giỏ — bạn sẽ chọn được tuyến hứng 2–3 vật phẩm trong 1 cú lướt!',
      'Nếu một quả Tim Vàng rơi sát bên cạnh quả Bom, dùng mép ngoài của giỏ để chạm Tim mà không chạm tâm Bom.',
    ],
    winConditionBadge: 'Cao điểm nhất sau 45 giây',
  },

  spaceinvaders: {
    gameId: 'spaceinvaders',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Lái phi thuyền bắn hạ đội hình ngoài hành tinh 4×8, hạ UFO Vàng 🛸 (+50đ) nhặt Đạn Đôi Laser và né tia đạn địch!',
    visualCallouts: [
      { badge: '👾 Đội Hình 4×8', caption: 'Quét sạch từng hàng địch trước khi chúng tiến sát đáy.' },
      { badge: '🛸 UFO Vàng (+50đ)', caption: 'Bắn hạ đĩa bay đỉnh màn hình ăn điểm lớn & Đạn Đôi Laser!' },
      { badge: '⚡ Khiên & Né Đạn', caption: 'Di chuyển liên tục né đạn tím địch bắn xuống.' },
    ],
    goal: 'Tiêu diệt đội hình người ngoài hành tinh và UFO Vàng để ghi điểm cao hơn đối thủ qua các đợt sóng không gian.',
    steps: [
      {
        icon: '🚀',
        title: 'Di chuyển & xả đạn liên tục',
        detail: 'Lái phi thuyền qua trái/phải và bấm Bắn để hạ từng hàng quái ngoài hành tinh đang tiến xuống.',
      },
      {
        icon: '🛸',
        title: 'Săn đĩa bay UFO Vàng',
        detail: 'Khi đĩa bay UFO Vàng lướt ngang phía trên, tranh thủ bắn hạ ngay để nhận +50đ và nâng cấp Đạn Đôi Laser!',
      },
      {
        icon: '⚡',
        title: 'Né tia laser phản công',
        detail: 'Luôn để ý tia đạn địch rơi xuống giữa các đợt bắn để không bị mất tim/gián đoạn chuỗi điểm.',
      },
      {
        icon: '🏆',
        title: 'Vượt sóng & thắng điểm',
        detail: 'Dọn sạch đợt sóng để sang màn mới thưởng thêm điểm — ai cao điểm hơn khi kết thúc sẽ thắng!',
      },
    ],
    mobileControl: 'Kéo tay trực tiếp trên sân hoặc bấm nút ◀ ▶ và nút 🚀 Bắn Laser bên phải.',
    desktopControl: 'Phím ←/→ (A/D) di chuyển phi thuyền, bấm Space / ↑ / W để bắn laser.',
    tips: [
      'Ưu tiên quét bớt 2 cột ngoài cùng trước — đội hình địch sẽ mất nhiều thời gian chạm mép hơn nên tiến xuống chậm hơn hẳn!',
      'Khi đã có Đạn Đôi Laser từ UFO, hãy quét ngang liên tục giữa 2 hàng để ăn điểm kép cực nhanh.',
    ],
    winConditionBadge: 'Cao điểm nhất qua các đợt sóng',
  },

  stacktower: {
    gameId: 'stacktower',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Canh nhịp thả tầng tháp cầu vồng khớp khít tâm để kích hoạt Hoàn Hảo ✨ giữ nguyên bề rộng và nối chuỗi mở rộng tháp!',
    visualCallouts: [
      { badge: '✨ Thả Hoàn Hảo', caption: 'Khớp khít mép tầng dưới giúp không bị cắt hụt bề rộng!' },
      { badge: '🌈 Chuỗi 3+ Mở Rộng', caption: 'Đạt chuỗi 3 Hoàn Hảo liên tiếp giúp tầng tháp rộng trở lại!' },
      { badge: '🏆 Đua Tầng Cao Nhất', caption: 'Xây cao hơn đối thủ mà không thả trượt ra ngoài.' },
    ],
    goal: 'Canh nhịp chính xác để thả chồng các tầng tháp cầu vồng cao nhất có thể và đạt điểm/số tầng vượt đối thủ.',
    steps: [
      {
        icon: '🌈',
        title: 'Theo dõi khối đang trượt ngang',
        detail: 'Mỗi tầng tháp mới trượt qua lại phía trên đỉnh tháp — canh lúc 2 mép trùng khít hoàn toàn.',
      },
      {
        icon: '👆',
        title: 'Chạm 1 nhịp để thả khối',
        detail: 'Phần dư tràn ra ngoài sẽ bị cắt rơi khiến bề mặt tầng sau nhỏ lại và khó canh hơn.',
      },
      {
        icon: '✨',
        title: 'Kích hoạt chuỗi Hoàn Hảo',
        detail: 'Thả khớp tâm giữ nguyên 100% bề rộng; nối chuỗi 3 lần Hoàn Hảo liên tiếp còn nới rộng lại khối tháp!',
      },
      {
        icon: '🏆',
        title: 'Chạm đỉnh kỷ lục vượt đối thủ',
        detail: 'Thả trượt hoàn toàn ra ngoài sẽ kết thúc lượt — ai xây cao hơn & điểm cao hơn sẽ thắng!',
      },
    ],
    mobileControl: 'Chạm bất kỳ vị trí nào trên tháp hoặc bấm nút lớn 🌈 Thả Tầng! đúng nhịp.',
    desktopControl: 'Click chuột lên sân chơi hoặc bấm phím Space / Enter / ↓ để thả tầng.',
    tips: [
      'Tập trung nhìn vào MỘT mép duy nhất (ví dụ mép trái của tầng dưới) thay vì nhìn cả khối — độ chính xác tăng vọt!',
      'Giữ nhịp thở đều theo chu kỳ trượt qua–lại của khối thay vì bấm vội ở lượt đổi hướng.',
    ],
    winConditionBadge: 'Xếp tháp cao & nhiều điểm nhất',
  },

  minigolf: {
    gameId: 'minigolf',
    diagramKind: 'arcade_aim_physics',
    visualCaption:
      'Kéo lùi ngắm đường đánh qua 6 hố gôn thủ công có Cối Xay Gió, Hố Cát & Cầu Vồng Tăng Tốc — ít gậy nhất giành cúp!',
    visualCallouts: [
      { badge: '⛳ 6 Hố Gôn Thủ Công', caption: 'Mỗi hố có địa hình, dốc trượt và chướng ngại riêng.' },
      { badge: '🌈 Thảm Tăng Tốc & Cát', caption: 'Đẩy tốc trên cầu vồng và tránh sa lầy vào hố cát vàng.' },
      { badge: '🏆 Ít Gậy Nhất Thắng', caption: 'Đưa bóng vào lỗ với tổng số gậy thấp nhất sau 6 hố!' },
    ],
    goal: 'Đưa bóng gôn vào lỗ qua đủ 6 hố địa hình đặc sắc với tổng số gậy thấp hơn đối thủ.',
    steps: [
      {
        icon: '⛳',
        title: 'Quan sát địa hình hố gôn',
        detail: 'Xem hướng quay cánh Cối Xay Gió, vị trí Hố Cát làm chậm và Thảm Cầu Vồng tăng tốc trước khi đánh.',
      },
      {
        icon: '🎯',
        title: 'Kéo lùi chỉnh hướng & lực gậy',
        detail: 'Chạm vào bóng (hoặc khu vực quanh bóng), kéo ngược về sau để căn lực mạnh/nhẹ theo tia ngắm.',
      },
      {
        icon: '✨',
        title: 'Thả tay gạt bóng vào lỗ',
        detail: 'Tận dụng tường chắn dội góc để né chướng ngại và săn Hole-in-One 1 gậy cực đỉnh!',
      },
      {
        icon: '🏆',
        title: 'Tổng kết 6 hố gôn',
        detail: 'Sau khi hoàn tất cả 6 hố, người có tổng số gậy ít nhất sẽ nâng cúp vô địch!',
      },
    ],
    mobileControl: 'Chạm và kéo ngược trên sân gôn để căn hướng + lực đánh rồi thả tay (hoặc bấm nút Đánh).',
    desktopControl: 'Nhấn giữ kéo ngược chuột trên sân để ngắm & thả ra để đánh (hỗ trợ Space đánh nhanh).',
    tips: [
      'Khi bóng gần miệng lỗ, chỉ kéo lực nhẹ vừa đủ — đánh quá mạnh bóng sẽ bật qua miệng lỗ mất thêm 1 gậy!',
      'Ở hố Cối Xay Gió, hãy thả bóng ngay lúc cánh quạt vừa quét qua tâm để bóng lọt trọn vào khe hở.',
    ],
    winConditionBadge: 'Tổng số gậy ít nhất sau 6 hố',
  },

  bowling2d: {
    gameId: 'bowling2d',
    diagramKind: 'arcade_aim_physics',
    visualCaption:
      'Chọn vị trí ném, chỉnh góc & độ xoáy bóng trên sàn gỗ phong neon để đánh đổ rào rào 10 ki — săn Strike (X) & Spare (/)!',
    visualCallouts: [
      { badge: '🎳 Strike (X) Cả 10 Ki', caption: 'Hạ sạch 10 ki ngay cú đầu để nhân thưởng điểm cú sau!' },
      { badge: '🔄 Độ Xoáy Hook', caption: 'Tạo độ xoáy nhẹ giúp bóng ăn đúng rãnh giữa ki 1–3.' },
      { badge: '🏆 Đua 5 Lượt Chuẩn', caption: 'Tính điểm Strike/Spare chuẩn quốc tế qua 5 khung đấu!' },
    ],
    goal: 'Căn góc ném, độ xoáy và lực đẩy chính xác qua 5 lượt (frame) để đạt tổng điểm Bowling cao hơn đối thủ.',
    steps: [
      {
        icon: '📍',
        title: 'Chọn vị trí & góc ném',
        detail: 'Di chuyển bóng sang trái/phải vạch ném và xoay mũi tên hướng vào điểm ngọt giữa ki số 1 và ki số 3.',
      },
      {
        icon: '🔄',
        title: 'Thêm xoáy (Spin) & lực ném',
        detail: 'Chỉnh nhẹ độ xoáy cong để bóng cuốn mạnh vào tâm cụm ki thay vì đi thẳng dễ bị chẻ đôi (Split).',
      },
      {
        icon: '🎳',
        title: 'Săn Strike (X) & Spare (/)',
        detail: 'Đổ đủ 10 ki ngay bóng 1 là Strike (+ thưởng 2 bóng kế), dọn sạch 10 ki ở bóng 2 là Spare (+ thưởng 1 bóng kế).',
      },
      {
        icon: '🏆',
        title: 'Chốt điểm sau 5 lượt',
        detail: 'Hoàn thành đủ 5 lượt ném — tay ném có tổng bảng điểm cao nhất sẽ chiến thắng!',
      },
    ],
    mobileControl: 'Kéo căn hướng & vuốt thả trên đường băng (hoặc chỉnh thanh góc/xoáy và bấm nút 🎳 Ném Bóng!).',
    desktopControl: 'Phím ←/→ (A/D) chỉnh vị trí/góc, nhấn Space hoặc Enter (hoặc click nút Ném Bóng) để tung bóng.',
    tips: [
      'Đừng ném thẳng chính diện ki số 1 với độ xoáy 0 — rất dễ tạo thế tách đôi (7–10 Split) khó dọn!',
      'Lệch nhẹ sang phải 1 chút và thêm chút xoáy trái (hoặc ngược lại) là công thức vàng để ăn Strike liên hoàn!',
    ],
    winConditionBadge: 'Tổng điểm cao nhất sau 5 lượt',
  },

  tanks2d: {
    gameId: 'tanks2d',
    diagramKind: 'arcade_aim_physics',
    visualCaption:
      'Đại chiến pháo binh đồi hoàng hôn: chỉnh Góc & Lực pháo theo Gió 🌬️ đổi từng lượt, dùng Đạn Đôi & Siêu Pháo Tim phá giáp địch!',
    visualCallouts: [
      { badge: '🎯 Góc & Lực Pháo', caption: 'Tính quỹ đạo parabol vượt đỉnh đồi trúng xe tăng địch.' },
      { badge: '🌬️ Gió Đổi Mỗi Lượt', caption: 'Gió xuôi đẩy đạn bay xa hơn, gió ngược kéo đạn ngắn lại.' },
      { badge: '💥 Đạn Đặc Biệt', caption: 'Chọn Đạn Đôi / Siêu Pháo Tim khoét hố gây sát thương lớn!' },
    ],
    goal: 'Canh góc bắn, lực pháo và chọn loại đạn chiến thuật theo hướng gió để hạ cạn thanh máu xe tăng đối thủ trước.',
    steps: [
      {
        icon: '🌬️',
        title: 'Đọc hướng gió & vị trí đồi',
        detail: 'Mỗi lượt gió sẽ thay đổi cường độ — quan sát thanh Gió ở giữa màn hình trước khi đặt lực bắn.',
      },
      {
        icon: '🎯',
        title: 'Chỉnh góc nòng & lực bắn',
        detail: 'Nâng góc cao (55°–75°) để cầu vồng qua ngọn đồi, hoặc bắn tầm thấp khi đường ngắm thoáng.',
      },
      {
        icon: '💥',
        title: 'Chọn loại đạn chiến thuật',
        detail: 'Dùng đạn thường dò tầm bắn trước, khi đã chuẩn góc hãy tung Đạn Đôi hoặc Siêu Pháo Tim dứt điểm!',
      },
      {
        icon: '🏆',
        title: 'Hạ gục xe tăng đối phương',
        detail: 'Đưa thanh HP của đối thủ về 0 (khoét địa hình cũng làm lệch thế đứng địch) để giành chiến thắng!',
      },
    ],
    mobileControl: 'Chỉnh thanh trượt Góc / Lực, chọn loại đạn rồi bấm nút lớn 💥 Khai Hỏa! (có thể di chuyển xe tăng nhẹ).',
    desktopControl: 'Phím ↑/↓ (W/S) chỉnh góc, ←/→ (A/D) chỉnh lực/di chuyển, bấm Space để Khai Hỏa.',
    tips: [
      'Ghi nhớ cặp Góc + Lực của phát bắn trước: nếu đạn rơi ngắn 1 đoạn nhỏ, giữ nguyên góc và chỉ tăng thêm 5%–8% lực!',
      'Đạn bắn góc cao (65°+) chịu ảnh hưởng gió mạnh hơn rất nhiều so với đạn bắn góc thấp (~35°–45°).',
    ],
    winConditionBadge: 'Hạ cạn HP xe tăng đối thủ',
  },

  plinko: {
    gameId: 'plinko',
    diagramKind: 'arcade_aim_physics',
    visualCaption:
      'Chọn vị trí thả bi trên đỉnh tháp 10 hàng đinh neon — nghe từng cú nảy kịch tính và săn hố Jackpot 10× (+1.000đ) ở hai biên!',
    visualCallouts: [
      { badge: '💎 Hố Jackpot 10×', caption: 'Hai hố ngoài cùng thưởng cực khủng lên tới +1.000 điểm!' },
      { badge: '⚡ Thả Bi Liên Thanh', caption: 'Chạm nhanh thả nhiều viên bi cùng lúc tạo cơn mưa điểm.' },
      { badge: '🎯 10 Hàng Đinh Neon', caption: 'Vị trí thả đỉnh tháp quyết định xác suất lệch biên hay giữa.' },
    ],
    goal: 'Thả hết số bi trong lượt vào các vị trí chiến lược trên đỉnh tháp Plinko để gom tổng điểm cao hơn đối thủ.',
    steps: [
      {
        icon: '📍',
        title: 'Chọn điểm thả trên đỉnh tháp',
        detail: 'Di chuyển con trỏ thả bi sang trái, giữa hoặc sát mép phải trên đỉnh tháp 10 hàng đinh.',
      },
      {
        icon: '✨',
        title: 'Thả bi & theo dõi quỹ đạo nảy',
        detail: 'Bấm Thả Bi (hoặc chạm trực tiếp vào thanh đỉnh) để thả viên bi phát sáng nảy qua các chốt đinh.',
      },
      {
        icon: '💎',
        title: 'Săn hố hệ số cao ở rìa',
        detail: 'Các hố giữa an toàn cho hệ số vừa phải, trong khi 2 hố góc ngoài chứa Jackpot 10× bứt phá tức thì!',
      },
      {
        icon: '🏆',
        title: 'Tổng kết điểm cuối ván',
        detail: 'Khi cả hai thả xong toàn bộ bi, người đạt tổng điểm cao nhất sẽ giành chiến thắng!',
      },
    ],
    mobileControl: 'Chạm trực tiếp vào vị trí muốn thả trên đỉnh tháp hoặc bấm nút ◀ ▶ và nút ✨ Thả Bi!.',
    desktopControl: 'Click vào vùng thả đỉnh tháp, hoặc dùng ←/→ (A/D) di chuyển và Space/Enter/↓ để thả bi.',
    tips: [
      'Nếu đang dẫn điểm sát nút ở những viên cuối, hãy thả gần vùng giữa để lấy điểm chắc chắn thay vì mạo hiểm.',
      'Khi đang bị dẫn xa, thả liên tục gần 2 mép trái/phải để tối đa hóa cơ hội bi trượt vào hố Jackpot 10× lật ngược thế cờ!',
    ],
    winConditionBadge: 'Tổng điểm cao nhất khi hết bi',
  },

  miniracer: {
    gameId: 'miniracer',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Đua xe Drift góc nhìn từ trên xuống 60fps: ôm cua mượt để lại vệt lốp, cán thảm tăng tốc vàng và xả Nitro ⚡ vượt qua 3 vòng!',
    visualCallouts: [
      { badge: '🏎️ Ôm Cua Drift', caption: 'Bẻ lái sớm trước góc cua để giữ tốc độ đỉnh không va rào.' },
      { badge: '⚡ Thảm Tăng Tốc & Nitro', caption: 'Cán mũi tên vàng trên đường và bấm Nitro ở đoạn thẳng!' },
      { badge: '🏁 Hoàn Tất 3 Vòng Đua', caption: 'Về đích đủ 3 vòng nhanh nhất để nâng cúp vô địch!' },
    ],
    goal: 'Điều khiển xe đua drift vượt qua các khúc cua, tận dụng thảm tăng tốc & Nitro để hoàn thành 3 vòng đua trước đối thủ.',
    steps: [
      {
        icon: '🏎️',
        title: 'Tăng tốc & lái vào cua',
        detail: 'Xe tự động tăng tốc mượt — tập trung bẻ lái Trái/Phải chuẩn nhịp để ôm sát mép trong khúc cua.',
      },
      {
        icon: '⚡',
        title: 'Cán thảm vàng & xả Nitro',
        detail: 'Chủ động lái qua các dải tăng tốc vàng trên đường và kích hoạt bình Nitro khi ra khỏi cua vào đoạn thẳng.',
      },
      {
        icon: '⚠️',
        title: 'Tránh cọ rào giảm tốc',
        detail: 'Đâm mạnh vào rào chắn bên đường khiến xe mất đà rõ rệt — nhả nhẹ tay lái khi mũi xe đã thẳng làn.',
      },
      {
        icon: '🏁',
        title: 'Cán đích sau 3 vòng đua',
        detail: 'Người hoàn thành đủ 3 vòng đua nhanh hơn sẽ giành ngôi vô địch đường đua!',
      },
    ],
    mobileControl: 'Nhấn giữ nút ◀ Rẽ Trái / ▶ Rẽ Phải và bấm nút ⚡ Nitro ngay trên cụm điều khiển cảm ứng.',
    desktopControl: 'Phím ←/→ (hoặc A/D) bẻ lái, bấm Space / ↑ / W để kích hoạt tăng tốc Nitro.',
    tips: [
      'Đừng xả Nitro ngay giữa khúc cua gấp vì xe dễ văng vào rào — luôn bật Nitro ngay khi mũi xe vừa thoát cua!',
      'Ôm sát lề trong ở các khúc cua chữ U giúp rút ngắn tới 20% quãng đường mỗi vòng đua.',
    ],
    winConditionBadge: 'Về đích 3 vòng nhanh nhất',
  },

  fruitninja: {
    gameId: 'fruitninja',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Vuốt đường kiếm ánh hồng chém đôi hoa quả tung tóe nước ép — săn Khế Sao Vàng ⭐ (+30đ), Combo ×3 và né Bom Đen 💣!',
    visualCallouts: [
      { badge: '⚡ Combo ×3 Một Nhát', caption: 'Chém trúng 3+ quả trong 1 đường vuốt nhận thưởng lớn!' },
      { badge: '⭐ Khế Sao Vàng (+30đ)', caption: 'Quả vàng lấp lánh cho điểm gấp 3 lần quả thường!' },
      { badge: '💣 Né Bom (-1 ♥)', caption: 'Chém nhầm Bom mất ngay 1 tim — hết tim dừng ván sớm!' },
    ],
    goal: 'Chém thật nhiều hoa quả và tạo chuỗi Combo lớn trong 45 giây mà không chém trúng Bom để đạt điểm cao hơn đối thủ.',
    steps: [
      {
        icon: '🍉',
        title: 'Vuốt kiếm chém hoa quả',
        detail: 'Vuốt trực tiếp trên bảng gỗ võ đường (hoặc bấm ⚔️ Chém Nhanh) để chém đôi dưa hấu, cam, dâu (+10đ/quả).',
      },
      {
        icon: '⚡',
        title: 'Săn Combo ×3 trở lên',
        detail: 'Chờ các quả bay lên đỉnh vòng cung tụ thành cụm rồi vuốt 1 đường dài chém gọn 3–5 quả nhận thưởng ⚡ COMBO!',
      },
      {
        icon: '⭐',
        title: 'Chớp cơ hội Khế Sao Vàng',
        detail: 'Ưu tiên chém ngay Khế Sao Vàng (+30đ) bay nhanh ngang màn hình để bứt điểm.',
      },
      {
        icon: '💣',
        title: 'Tuyệt đối tránh Bom Đen',
        detail: 'Chém nhầm Bom mất ngay 1 tim ♥ (hết 3 tim sẽ dừng cuộc chơi sớm) — ai cao điểm hơn sau 45s sẽ thắng!',
      },
    ],
    mobileControl: 'Vuốt ngón tay trực tiếp trên bảng gỗ võ đường để chém, hoặc bấm nút ⚔️ Chém Nhanh bên phải.',
    desktopControl: 'Nhấn giữ kéo chuột ngang màn hình để chém hoa quả, hoặc nhấn phím Space để tung ⚔️ Chém Nhanh.',
    tips: [
      'Đợi 0,3 giây cho cả đợt quả bay gần đỉnh quỹ đạo chậm lại rồi mới vuốt 1 đường chéo — cực dễ ăn Combo ×4 ×5!',
      'Khi thấy Bom bay lên lẫn giữa chùm quả, chém những quả ở rìa bằng nét vuốt ngắn thay vì quẹt ngang cả bảng.',
    ],
    winConditionBadge: 'Cao điểm nhất sau 45 giây',
  },

  pinball: {
    gameId: 'pinball',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Bấm 2 cần gạt trái–phải cực nhạy giữ bi vũ trụ trên bàn, đánh trúng 3 cản nảy neon & mục tiêu nâng hệ số nhân ×4!',
    visualCallouts: [
      { badge: '⚡ 3 Cản Nảy Neon', caption: 'Khu vực trên bàn nảy bi liên hoàn bơm điểm siêu nhanh!' },
      { badge: '✨ Hệ Số Nhân ×4', caption: 'Chạm đủ 3 mục tiêu sáng đèn để nhân điểm toàn bàn lên ×4!' },
      { badge: '🎮 2 Cần Gạt Nhạy Bén', caption: 'Điều khiển cần gạt Trái / Phải tách biệt giữ bi qua 3 lượt.' },
    ],
    goal: 'Giữ viên bi Pinball trên bàn lâu nhất có thể qua 3 lượt bi, kích hoạt hệ số nhân ×4 để đạt điểm cao hơn đối thủ.',
    steps: [
      {
        icon: '🚀',
        title: 'Phóng bi vào vũ trụ',
        detail: 'Bấm nút Phóng Bi (hoặc phím Space/Enter) để bắn viên bi từ ống phóng lên đỉnh bàn cản nảy.',
      },
      {
        icon: '⚡',
        title: 'Gạt bi chính xác bằng 2 cần',
        detail: 'Bấm cần gạt Trái hoặc Phải đúng khoảnh khắc bi lăn vào đầu cần để bắn mạnh lên lại tầng trên.',
      },
      {
        icon: '✨',
        title: 'Nâng hệ số nhân điểm',
        detail: 'Đánh trúng dãy mục tiêu sáng để nâng hệ số thưởng (×2 → ×3 → ×4) và kiếm hàng nghìn điểm mỗi cú nảy!',
      },
      {
        icon: '🏆',
        title: 'Lập kỷ lục qua 3 lượt bi',
        detail: 'Sau khi hoàn thành đủ 3 lượt bi, tay chơi có điểm số cao nhất sẽ chiến thắng!',
      },
    ],
    mobileControl: 'Chạm nút Cần Trái / Cần Phải (hoặc chạm trực tiếp nửa trái/phải mặt bàn) và bấm nút 🚀 Phóng Bi.',
    desktopControl: 'Phím ← / A / Z gạt Cần Trái, → / D / M / / gạt Cần Phải, Space / ↑ / Enter để Phóng Bi.',
    tips: [
      'Đừng bấm cả 2 cần gạt cùng lúc liên tục — hãy đợi bi lăn tới nửa ngoài của cần rồi mới gạt để nhắm chuẩn đường lên cản nảy!',
      'Đôi khi giữ nguyên cần gạt ở trạng thái nâng lên giúp bạn “đỡ dừng” viên bi trước khi ngắm lại đường bắn.',
    ],
    winConditionBadge: 'Cao điểm nhất qua 3 lượt bi',
  },

  basketball: {
    gameId: 'basketball',
    diagramKind: 'arcade_aim_physics',
    visualCaption:
      'Kéo thả ngắm đường cong parabol ném bóng rổ hoàng hôn — săn cú Swish (+3đ) không chạm vành và Bóng Vàng nhân đôi (+6đ)!',
    visualCallouts: [
      { badge: '🔥 Swish (+3đ)', caption: 'Bóng lọt thẳng lưới không chạm vành nhận ngay +3 điểm!' },
      { badge: '⭐ Bóng Vàng ×2 (+6đ)', caption: 'Mỗi lượt thứ 5 là Bóng Vàng nhân đôi toàn bộ điểm cú ném!' },
      { badge: '🏀 Rổ Lắc Lư', caption: 'Rổ bắt đầu di chuyển ở các lượt sau — canh nhịp thả tay!' },
    ],
    goal: 'Kéo thả ném bóng vào rổ chuẩn xác, săn cú Swish và Bóng Vàng nhân đôi để ghi điểm cao hơn đối thủ.',
    steps: [
      {
        icon: '🏀',
        title: 'Kéo ngắm đường cong parabol',
        detail: 'Chạm và kéo ngược từ quả bóng để xem trước đường bay chấm mờ hướng lên miệng rổ.',
      },
      {
        icon: '🔥',
        title: 'Thả tay săn cú Swish +3đ',
        detail: 'Bóng vào rổ bình thường ghi +2đ; nếu bay cầu vồng rơi thẳng giữa lưới không chạm vành ghi +3đ Swish!',
      },
      {
        icon: '⭐',
        title: 'Tận dụng Bóng Vàng mỗi lượt 5',
        detail: 'Mỗi quả bóng thứ 5 là Bóng Vàng lấp lánh nhân đôi điểm (+4đ vào rổ, +6đ Swish) — đừng bỏ lỡ!',
      },
      {
        icon: '🏆',
        title: 'Chinh phục bảng rổ chuyển động',
        detail: 'Khi điểm tăng lên rổ sẽ lắc lư qua lại — căn sớm 1 nhịp để ném trúng và thắng trận!',
      },
    ],
    mobileControl: 'Nhấn giữ kéo trên sân để căn đường cong ném bóng rồi thả tay (hoặc bấm nút Ném Nhanh).',
    desktopControl: 'Nhấn giữ kéo chuột để ngắm parabol & thả ra để ném, hoặc nhấn Space để ném nhanh.',
    tips: [
      'Ném bóng theo đường cầu vồng cao rơi xuống từ trên đỉnh sẽ dễ ăn cú Swish +3đ hơn nhiều so với ném ngang thấp!',
      'Khi rổ bắt đầu di chuyển, hãy thả bóng ngay lúc bảng rổ vừa đổi chiều ở biên để dễ ước lượng vị trí đón bóng.',
    ],
    winConditionBadge: 'Cao điểm nhất sau loạt ném rổ',
  },

  doodlejump: {
    gameId: 'doodlejump',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Lái chú Gấu Bông nhún nhảy vượt từng tầng mây pastel 60fps — bật Lò Xo Vàng, xuyên biên trái–phải và gom Sao Tim (+30đ)!',
    visualCallouts: [
      { badge: '⚡ Lò Xo Vàng Siêu Cao', caption: 'Đáp trúng lò xo phóng vút qua hàng loạt tầng mây!' },
      { badge: '🔄 Xuyên Biên Trái–Phải', caption: 'Nhảy qua mép trái sẽ hiện ngay ở mép phải cực linh hoạt.' },
      { badge: '⭐ Sao Tim (+30đ)', caption: 'Gom sao lơ lửng trên không để cộng điểm bứt phá đối thủ!' },
    ],
    goal: 'Điều khiển nhân vật bật nhảy lên tầng mây cao nhất, gom Sao Tim và tránh rơi xuống đáy để vượt điểm đối thủ.',
    steps: [
      {
        icon: '☁️',
        title: 'Tự động bật nhảy khi chạm mây',
        detail: 'Nhân vật tự bật lên mỗi khi đáp trúng bệ mây — bạn chỉ cần lái ngang sang trái hoặc phải.',
      },
      {
        icon: '⚡',
        title: 'Săn Lò Xo Vàng & Sao Tim',
        detail: 'Nhắm thẳng vào bệ có Lò Xo Vàng để bay vút lên cao và gom Sao Tim (+30đ) dọc đường bay.',
      },
      {
        icon: '⚠️',
        title: 'Nhận diện mây di động & mây vỡ',
        detail: 'Mây xanh dương trượt qua lại còn mây nâu nứt sẽ vỡ ngay sau 1 lần chạm — luôn nhìn trước bậc kế tiếp!',
      },
      {
        icon: '🏆',
        title: 'Leo cao hơn vượt đối thủ',
        detail: 'Trụ vững càng lâu, độ cao càng lớn điểm càng cao — ai đạt tổng điểm cao nhất sẽ chiến thắng!',
      },
    ],
    mobileControl: 'Chạm giữ nút ◀ / ▶ hoặc kéo ngón tay trực tiếp trên khung trời để lái nhân vật qua trái/phải.',
    desktopControl: 'Phím ←/→ (hoặc A/D) di chuyển trái/phải mượt mà trên không trung.',
    tips: [
      'Tận dụng kỹ thuật xuyên biên (wrap-around): khi bệ mây kế tiếp nằm tận mép bên kia, lao xuyên tường biên sẽ tới nhanh gấp đôi!',
      'Đừng lao xuống quá sâu để nhặt 1 ngôi sao nếu bên dưới chỉ toàn mây vỡ nâu.',
    ],
    winConditionBadge: 'Leo cao & đạt tổng điểm cao nhất',
  },

  crossyroad: {
    gameId: 'crossyroad',
    diagramKind: 'arcade_action_lane',
    visualCaption:
      'Nhảy tiến qua từng làn đường đầy xe cộ 🚗, bật lên khúc gỗ trôi trên sông 🌊 và gom Sao Tim ⭐ (+20đ) để đi xa hơn đối thủ!',
    visualCallouts: [
      { badge: '🚗 Né Xe Đường Nhựa', caption: 'Chờ khoảng trống an toàn giữa các làn xe rồi nhảy dứt khoát.' },
      { badge: '🌊 Nhảy Lên Khúc Gỗ', caption: 'Trên sông xanh phải đứng trên gỗ trôi và đừng để trôi khỏi mép!' },
      { badge: '⭐ Sao Tim (+20đ)', caption: 'Tiến mỗi làn +10đ, gom mỗi Sao Tim cộng thêm +20đ!' },
    ],
    goal: 'Nhảy tiến qua càng nhiều làn đường nhựa và dòng sông càng tốt trong 45 giây, gom Sao Tim để đạt tổng điểm cao hơn đối thủ.',
    steps: [
      {
        icon: '🐥',
        title: 'Chạm hoặc bấm tiến từng làn',
        detail: 'Chạm thẳng vào sân (hoặc bấm ▲ Tiến / Space) để nhảy lên 1 làn mới (+10đ mỗi làn tiến xa nhất).',
      },
      {
        icon: '🚗',
        title: 'Canh nhịp né xe trên đường nhựa',
        detail: 'Quan sát tốc độ và hướng chạy của xe trên từng làn; có thể nhảy ngang ◀ ▶ hoặc lùi ▼ né kịp thời.',
      },
      {
        icon: '🌊',
        title: 'Băng qua sông trên khúc gỗ nổi',
        detail: 'Nhảy chuẩn lên thân gỗ trôi ngang mặt nước và nhanh chóng bật tiếp sang khúc kế trước khi gỗ trôi ra khỏi rìa!',
      },
      {
        icon: '🏆',
        title: 'Đua tổng điểm vượt đối thủ',
        detail: 'Gom thêm Sao Tim ⭐ (+20đ) dọc đường — ai có tổng điểm cao hơn khi hết giờ/kết thúc chặng sẽ vô địch!',
      },
    ],
    mobileControl: 'Chạm sân để tiến lên, vuốt 4 hướng trên sân, HOẶC bấm cụm D-pad ▲ Tiến · ◀ · ▼ · ▶ bên phải.',
    desktopControl: 'Phím ↑↓←→, WASD hoặc bấm Space để nhảy tiến nhanh qua từng làn.',
    tips: [
      'Đứng trên khúc gỗ hãy luôn dịch về phía ngược chiều dòng nước 1–2 bước để có thêm thời gian canh khúc gỗ kế tiếp!',
      'Ở các làn cỏ xanh an toàn giữa đường nhựa, dừng 0,5 giây nhìn trước 2–3 làn xe phía trên sẽ giúp bạn băng qua 1 mạch không bị kẹt.',
    ],
    winConditionBadge: 'Đi xa & cao điểm nhất sau 45s',
  },
};
