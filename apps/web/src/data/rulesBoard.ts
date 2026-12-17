import type { GameRulesEntry } from './gameRulesTypes';

export type BoardGameId =
  | 'monopoly'
  | 'caro'
  | 'ludo'
  | 'battleship'
  | 'connect4'
  | 'chess'
  | 'xiangqi'
  | 'othello'
  | 'checkers'
  | 'oanquan'
  | 'sudokuduel'
  | 'slidingpuzzle'
  | 'jungleshowdown'
  | 'mancala'
  | 'hexconnect'
  | 'minigo'
  | 'mastermind'
  | 'pikachuconnect'
  | 'nonogram'
  | 'backgammon'
  | 'ninemenmorris'
  | 'mahjongsol';

export const BOARD_GAME_RULES: Record<BoardGameId, GameRulesEntry> = {
  monopoly: {
    gameId: 'monopoly',
    diagramKind: 'monopoly_board',
    visualCaption: 'Vòng du lịch 40 địa danh Việt Nam: tung xúc xắc, gom trọn bộ màu, xây resort và thu tiền thuê!',
    visualCallouts: [
      { badge: 'Khởi Hành +200 Xu', caption: 'Mỗi vòng qua ô xuất phát nhận ngay quỹ du lịch' },
      { badge: 'Mua Đất & Xây Nhà', caption: 'Đủ bộ cùng màu sẽ gấp đôi tiền thuê và mở xây resort' },
      { badge: 'Đấu Giá & Giao Dịch', caption: 'Bỏ qua mua sẽ đấu giá; thương lượng đổi đất giữa cặp đôi' },
    ],
    goal: 'Trở thành tỷ phú cuối cùng trên bản đồ 40 địa danh Việt Nam (khi đối thủ phá sản) hoặc đạt tổng tài sản cao nhất khi hết số vòng ở chế độ Chơi Nhanh.',
    steps: [
      {
        icon: '🎲',
        title: 'Tung 2 xúc xắc & di chuyển',
        detail: 'Đi theo số điểm đổ ra. Nếu tung đôi được đi thêm lượt, nhưng tung đôi 3 lần liên tiếp sẽ bị đưa thẳng ra Đảo Hoang!',
      },
      {
        icon: '🏠',
        title: 'Mua địa danh hoặc mở Đấu Giá',
        detail: 'Dừng trên ô đất trống bạn có thể Mua Ngay để sở hữu, hoặc chuyển sang Đấu Giá để mọi người cùng trả giá kịch tính.',
      },
      {
        icon: '🏨',
        title: 'Gom trọn bộ màu & xây Nhà / Khách Sạn',
        detail: 'Sở hữu đủ các ô cùng nhóm màu giúp tiền thuê nhân đôi và cho phép xây nhà đều nhau tối đa 4 nhà rồi nâng cấp Khách Sạn.',
      },
      {
        icon: '💰',
        title: 'Thu tiền thuê, rút thẻ & xử lý nợ',
        detail: 'Đối thủ đi vào đất của bạn phải trả tiền thuê. Khi thiếu Xu, hãy vào mục Đất & Nhà để bán nhà, thế chấp hoặc gửi Giao Dịch!',
      },
    ],
    mobileControl: 'Chạm nút Tung Xúc Xắc, chạm vào từng ô đất trên bàn để xem bảng giá và mở Đất & Nhà / Giao Dịch ở thanh thao tác.',
    desktopControl: 'Click nút Tung Xúc Xắc, click trực tiếp ô đất để quản lý, nhấn Esc để đóng nhanh các bảng đang mở.',
    tips: [
      'Nhóm màu Cam (Huế – Đà Nẵng – Hội An) và Đỏ (Mộc Châu – Hà Giang – Sa Pa) có tần suất dừng chân cao nhất ngay sau khi rời Đảo Hoang!',
      'Luôn giữ lại tối thiểu 150–250 Xu tiền mặt phòng thẻ Cơ Hội / Khí Vận hoặc thuế bất ngờ để không phải thế chấp đất đẹp.',
    ],
    winConditionBadge: 'Tỷ phú cuối cùng hoặc giàu nhất',
  },

  caro: {
    gameId: 'caro',
    diagramKind: 'board_line_connect',
    visualCaption: 'Bàn cờ 15×15 ấm áp: quân ❤️ đối đầu 💙, nối đủ 5 quân liên tiếp ngang – dọc – chéo!',
    visualCallouts: [
      { badge: '5 Quân Liên Tiếp', caption: 'Thẳng hàng ngang, dọc hoặc chéo để thắng ngay ván đó' },
      { badge: 'Chặn 2 Đầu (Tùy Chọn)', caption: 'Khi bật luật này, chuỗi đúng 5 bị chặn cả 2 đầu chưa tính thắng' },
      { badge: '🥺 Xin Đi Lại Cặp Đôi', caption: 'Lỡ tay đánh nhầm có thể năn nỉ nửa kia (Bot đồng ý tối đa 3 lần)' },
    ],
    goal: 'Tạo thành một hàng 5 quân ❤️ hoặc 💙 liên tiếp theo phương ngang, dọc hoặc chéo trên bàn cờ 15×15 trước đối phương.',
    steps: [
      {
        icon: '❤️',
        title: 'Đánh luân phiên vào ô trống',
        detail: 'Người đi trước cầm ❤️ và người thứ hai cầm 💙 lần lượt đặt quân vào các ô trống trên lưới 15×15.',
      },
      {
        icon: '⚔️',
        title: 'Tạo thế 3 thoáng & 4 mở',
        detail: 'Xây dựng hàng 3 hoặc hàng 4 không bị chặn 2 đầu (nước đôi 3×3 hoặc 4×3) để buộc đối thủ không kịp đỡ.',
      },
      {
        icon: '🔄',
        title: 'Xin đi lại & giữ tỉ số',
        detail: 'Nhấn Xin đi lại nếu bấm nhầm, hoặc bấm Gợi ý để xem nước đánh công – thủ tối ưu nhất của AI.',
      },
    ],
    mobileControl: 'Chạm trực tiếp vào ô trống trên bàn 15×15 để đặt quân; dùng nút Gợi ý, Xin đi lại, Ván mới ở cột bên phải.',
    desktopControl: 'Click chuột chọn ô đánh; nhấn phím H để bật gợi ý chiến thuật, Esc để đóng bảng luật.',
    tips: [
      'Ưu tiên chiếm khu vực trung tâm bàn cờ trong 4 nước đầu để mở rộng tối đa cả 4 hướng tấn công chéo và thẳng.',
      'Đừng bỏ qua hàng 3 thoáng của đối thủ — chặn sớm 1 đầu trước khi họ biến thành nước đôi 4-3 không thể cứu!',
    ],
    winConditionBadge: 'Xếp đủ 5 quân liên tiếp',
  },

  ludo: {
    gameId: 'ludo',
    diagramKind: 'folk_path_stones',
    visualCaption: 'Đường đua Cờ Cá Ngựa quanh bàn: xuất chuồng trên 1 & 6, canh ô sao an toàn và đá ngựa đối thủ!',
    visualCallouts: [
      { badge: 'Đổ 1 hoặc 6 Xuất Quân', caption: 'Cần ra 1 hay 6 để đưa ngựa rời chuồng; đổ 6 được thưởng thêm lượt' },
      { badge: '⭐ Ô Sao An Toàn', caption: 'Ngựa đứng trên ô sao không bao giờ bị đối thủ đá về chuồng' },
      { badge: '💥 Đá Ngựa Về Chuồng', caption: 'Đáp trúng ô thường có ngựa địch sẽ đá họ quay lại vạch xuất phát' },
    ],
    goal: 'Đưa toàn bộ 4 chú ngựa của mình đi trọn 1 vòng đường đua, leo lên bậc thang màu của mình và về chuồng đích trước mọi người chơi khác.',
    steps: [
      {
        icon: '🎲',
        title: 'Tung xúc xắc 3D xuất chuồng',
        detail: 'Đổ ra 1 hoặc 6 để xuất ngựa từ chuồng ra ô khởi hành. Đổ được 6 bạn được thưởng thêm 1 lượt tung ngay lập tức!',
      },
      {
        icon: '🦄',
        title: 'Chạy quanh bàn & né bị đá',
        detail: 'Chạm vào chú ngựa đang phát sáng để di chuyển theo số nút vừa đổ. Tận dụng các ô Sao an toàn để tránh bị đá ngược về chuồng.',
      },
      {
        icon: '⚔️',
        title: 'Canh góc đá ngựa đối phương',
        detail: 'Nếu đáp đúng ô thường đang có ngựa đối thủ, bạn đá bay ngựa đó về chuồng và cản bước đối phương cực gắt!',
      },
      {
        icon: '🏁',
        title: 'Leo bậc thang về đích chính xác',
        detail: 'Sau 1 vòng bàn cờ, ngựa rẽ vào đường thang cùng màu. Đưa đủ 4 quân lên các bậc chuồng đích sẽ giành chiến thắng!',
      },
    ],
    mobileControl: 'Chạm nút Tung Xúc Xắc 3D, sau đó chạm vào chú ngựa đang phát sáng để chọn quân di chuyển.',
    desktopControl: 'Click Tung Xúc Xắc hoặc chọn trực tiếp ngựa sáng trên bàn; nhấn Esc để đóng hộp thoại luật/chat.',
    tips: [
      'Luôn xuất ít nhất 2–3 ngựa ra sân sớm để có nhiều phương án né nguy hiểm và chủ động rượt đá ngựa đối phương.',
      'Giữ một chú ngựa ở ô Sao ngay gần cửa chuồng đối thủ vừa an toàn vừa sẵn sàng săn mồi bất cứ lúc nào!',
    ],
    winConditionBadge: 'Đưa đủ 4 ngựa về chuồng',
  },

  battleship: {
    gameId: 'battleship',
    diagramKind: 'board_puzzle_grid',
    visualCaption: 'Hai vùng biển 10×10: giấu kín 5 chiến hạm, dò radar đối phương và đánh chìm toàn bộ hạm đội!',
    visualCallouts: [
      { badge: '5 Chiến Hạm (5–4–3–3–2)', caption: 'Đặt đủ 5 tàu lên biển của bạn; nhấn xoay Ngang/Dọc tự do' },
      { badge: '🔥 Bắn Trúng Bắn Tiếp', caption: 'Khai hỏa trúng tàu địch sẽ giữ lượt liên hoàn đến khi trượt' },
      { badge: '🎯 Radar Gợi Ý', caption: 'Dùng nút Gợi ý bắn để radar quét tọa độ xác suất cao nhất' },
    ],
    goal: 'Khai hỏa trúng và đánh chìm toàn bộ 5 chiến hạm (17 ô tàu) của đối phương trên lưới Radar 10×10 trước khi hạm đội của bạn bị tiêu diệt.',
    steps: [
      {
        icon: '🚢',
        title: 'Bố trí 5 chiến hạm (10×10)',
        detail: 'Chọn từng tàu ở bảng bên phải rồi chạm lên Biển Của Bạn để đặt (hoặc bấm Xếp Ngẫu Nhiên). Bấm Xoay để đổi hướng Ngang/Dọc.',
      },
      {
        icon: '✅',
        title: 'Xác nhận Sẵn Sàng Chiến Đấu',
        detail: 'Khi xếp đủ 5/5 tàu (Sân Bay 5, Thiết Giáp 4, Tuần Dương 3, Tàu Ngầm 3, Khu Trục 2), nhấn Sẵn Sàng để vào trận.',
      },
      {
        icon: '🎯',
        title: 'Khai hỏa lên Radar đối phương',
        detail: 'Chạm vào ô chưa bắn trên Radar đối phương: 🔥 là trúng tàu (được bắn tiếp!), 💧 là trượt xuống biển và đổi lượt.',
      },
      {
        icon: '🏆',
        title: 'Đánh chìm đủ 5 chiến hạm',
        detail: 'Khi mọi ô của một con tàu đều bốc cháy, chiến hạm đó chìm hẳn (💀). Hạ đủ 5/5 tàu đối thủ sẽ toàn thắng!',
      },
    ],
    mobileControl: 'Chạm ô biển để xếp tàu, chạm nút Ngang/Dọc hoặc Xếp Ngẫu Nhiên; vào trận chạm thẳng ô trên Radar địch để bắn.',
    desktopControl: 'Click chuột xếp tàu và bắn radar; nhấn phím R để xoay hướng tàu khi xếp, H để bật Radar gợi ý, Esc đóng modal.',
    tips: [
      'Bắn theo mô hình bàn cờ ca-rô (cách 1 ô) vì con tàu nhỏ nhất dài 2 ô — chiến thuật này giảm một nửa số phát đạn dò tìm!',
      'Đặt 5 tàu cách rời nhau thay vì dính sát thành cụm để đối thủ không vô tình phát hiện tàu thứ hai khi đang dò tàu thứ nhất.',
    ],
    winConditionBadge: 'Đánh chìm 5/5 chiến hạm',
  },

  connect4: {
    gameId: 'connect4',
    diagramKind: 'board_line_connect',
    visualCaption: 'Khung 7 cột × 6 hàng trọng lực: xu rơi thẳng xuống đáy, xếp 4 xu cùng màu liên tiếp!',
    visualCallouts: [
      { badge: 'Trọng Lực 7×6', caption: 'Chọn 1 trong 7 cột — đồng xu luôn rơi xuống ô trống thấp nhất' },
      { badge: 'Nối 4 Mọi Hướng', caption: '4 xu cùng màu thẳng hàng ngang, dọc hoặc chéo sẽ thắng ngay' },
      { badge: 'Bẫy Hai Đường (7-Trap)', caption: 'Tạo cùng lúc 2 ô thắng xếp chồng khiến đối thủ không thể chặn' },
    ],
    goal: 'Thả đồng xu ❤️ (Hồng) hoặc 💛 (Vàng) vào bảng 7×6 để nối được 4 đồng xu cùng màu liên tiếp theo hàng ngang, cột dọc hoặc đường chéo trước đối phương.',
    steps: [
      {
        icon: '⬇️',
        title: 'Chọn 1 trong 7 cột thả xu',
        detail: 'Chạm vào cột bạn muốn thả; xu sẽ rơi theo trọng lực xuống vị trí trống thấp nhất trong cột đó.',
      },
      {
        icon: '🔴',
        title: 'Kiểm soát trục cột giữa',
        detail: 'Cột thứ 4 ở chính giữa tham gia vào hầu hết các đường nối 4 ngang và chéo — hãy tranh thủ chiếm lợi thế sớm.',
      },
      {
        icon: '🏆',
        title: 'Tạo nối 4 hoặc bẫy kép',
        detail: 'Hoàn thành 4 xu liên tiếp sẽ thắng ngay; nếu đầy đủ 42 ô chưa ai nối 4 thì hòa và ván sau tự đổi người đi trước.',
      },
    ],
    mobileControl: 'Chạm vào bất kỳ ô nào trong cột muốn thả xu; dùng nút Gợi ý hoặc Ván mới ở khung điểm bên phải.',
    desktopControl: 'Di chuột xem bóng rơi trước rồi click để thả xu; nhấn H để nhận gợi ý cột tối ưu, Esc đóng modal.',
    tips: [
      'Tránh thả xu vào ô ngay bên dưới ô thắng của đối thủ — đó là "nước lót đường" giúp họ thả đè lên thắng ngay ở lượt kế tiếp!',
      'Xây dựng mối đe dọa ở 2 hàng chẵn/lẻ xếp chồng trên cùng 1 cột để ép đối phương rơi vào thế không thể đỡ.',
    ],
    winConditionBadge: 'Nối 4 xu thẳng hàng',
  },

  chess: {
    gameId: 'chess',
    diagramKind: 'board_chess_tactics',
    visualCaption: 'Bàn Cờ Vua 3D / 2D Hoàng Gia chuẩn FIDE: Nhập thành, En Passant, Phong Cấp và Chiếu Bí!',
    visualCallouts: [
      { badge: 'Nhập Thành & En Passant', caption: 'Di chuyển Vua 2 ô để Nhập thành; hỗ trợ bắt Tốt qua đường' },
      { badge: '👑 Phong Cấp Tốt', caption: 'Đưa Tốt tới hàng cuối để chọn hóa Hậu, Xe, Tượng hoặc Mã' },
      { badge: '⚔️ Chiếu Bí Vua Địch', caption: 'Vây chặt Vua đối thủ không còn ô thoát sẽ chiến thắng' },
    ],
    goal: 'Tấn công và Chiếu Bí (Checkmate) quân Vua của đối phương theo luật Cờ Vua FIDE chuẩn trên bàn 8×8.',
    steps: [
      {
        icon: '♟️',
        title: 'Quân Trắng đi trước & chọn nước sáng',
        detail: 'Chạm vào quân cờ của bạn — toàn bộ ô hợp lệ sẽ phát sáng ngọc lục bảo (và vòng đỏ ở ô có thể ăn quân).',
      },
      {
        icon: '🏰',
        title: 'Phát triển quân & Nhập Thành bảo vệ Vua',
        detail: 'Đưa Mã, Tượng kiểm soát 4 ô trung tâm rồi di chuyển Vua sang 2 ô về phía Xe (khi chưa từng đi) để Nhập thành an toàn.',
      },
      {
        icon: '👑',
        title: 'Bắt Tốt qua đường & Phong Cấp',
        detail: 'Hỗ trợ đủ luật En Passant khi Tốt đối thủ tiến 2 ô ngang hàng, và mở hộp chọn Phong Cấp khi Tốt chạm hàng cuối.',
      },
      {
        icon: '🏆',
        title: 'Chiếu bí hoặc cẩn thận thế hòa',
        detail: 'Chiếu bí Vua địch sẽ thắng. Lưu ý tránh Stalemate (đối thủ không bị chiếu nhưng hết nước đi) kẻo bị hòa đáng tiếc!',
      },
    ],
    mobileControl: 'Chạm chọn quân rồi chạm ô phát sáng để đi; bấm nút 3D/2D trên thanh tiêu đề để đổi góc nhìn tức thì.',
    desktopControl: 'Click quân cờ và ô đích; nhấn phím H bật gợi ý chiến thuật, Esc hủy chọn hoặc đóng bảng luật/phong cấp.',
    tips: [
      'Đừng đưa Hậu ra quá sớm ở khai cuộc vì dễ bị Mã/Tượng đối phương đuổi đánh làm mất nhịp phát triển quân.',
      'Chuyển sang góc nhìn 2D nếu cần soi nhanh các đòn chiến thuật chiếu đôi (Fork) hoặc ghim quân (Pin) trên đường chéo dài!',
    ],
    winConditionBadge: 'Chiếu bí Vua đối phương',
  },

  xiangqi: {
    gameId: 'xiangqi',
    diagramKind: 'board_chess_tactics',
    visualCaption: 'Bàn Cờ Tướng 9×10 Sở Hà Hán Giới: Pháo nổ qua ngòi, Mã cản chân, Tượng giữ sân nhà!',
    visualCallouts: [
      { badge: '🏯 Cung 3×3 & Lộ Mặt Tướng', caption: 'Tướng & Sĩ đi trong cung; 2 Tướng không được nhìn thẳng nhau' },
      { badge: '💣 Pháo Nhảy Qua 1 Ngòi', caption: 'Pháo đi thẳng như Xe nhưng ăn quân phải bắc qua đúng 1 ngòi' },
      { badge: '🐎 Mã Cản Chân & Tốt Qua Sông', caption: 'Mã bị chặn nếu có quân sát cạnh; Tốt sang sông đi thêm ngang' },
    ],
    goal: 'Chiếu bí hoặc dồn đối thủ vào thế khốn bí (không còn nước đi hợp lệ) trên bàn Cờ Tướng 9×10 chuẩn luật Việt Nam.',
    steps: [
      {
        icon: '🏮',
        title: 'Quân Đỏ đi trước trên 90 giao điểm',
        detail: 'Chạm quân của bạn để hiện các điểm đi hợp lệ trên bàn gỗ sơn mài 9 cột × 10 hàng chia đôi bởi Sông Sở Hà – Hán Giới.',
      },
      {
        icon: '🐎',
        title: 'Nắm chuẩn luật đi từng loại quân',
        detail: 'Xe đi thẳng tự do; Pháo nhảy đúng 1 ngòi để ăn; Mã đi chữ L (tránh cản chân); Tượng đi chéo 2 ô không sang sông; Tốt qua sông được đi ngang.',
      },
      {
        icon: '⚔️',
        title: 'Tận dụng Lộ Mặt Tướng & Pháo đầu',
        detail: 'Hai Tướng không bao giờ được nhìn mặt nhau trên cột trống — hãy dùng chính Tướng mình khóa cột trung lộ để hỗ trợ Xe/Pháo chiếu bí!',
      },
    ],
    mobileControl: 'Chạm quân cờ rồi chạm vào giao điểm phát sáng để di chuyển; dùng nút Gợi ý để xem đòn công thủ mạnh nhất.',
    desktopControl: 'Click chọn quân và giao điểm đích; nhấn phím H mở gợi ý nước đi, Esc hủy chọn hoặc đóng bảng luật/chat.',
    tips: [
      'Xuất Xe sớm ra các đường thông thoáng (lộ 2, lộ 8 hoặc lộ 4, lộ 6) vì Xe là chủ lực mạnh nhất chiếm gần nửa sức mạnh bàn cờ.',
      'Luôn kiểm tra kỹ chân Mã và mắt Tượng của mình trước khi tiến công kẻo bị Pháo trống chiếu bí bất ngờ!',
    ],
    winConditionBadge: 'Chiếu bí hoặc khốn bí Tướng',
  },

  othello: {
    gameId: 'othello',
    diagramKind: 'board_line_connect',
    visualCaption: 'Bàn Reversi 8×8 xanh lục bảo: kẹp chặt quân địch 8 hướng để lật màu, tranh đoạt 4 góc vàng!',
    visualCallouts: [
      { badge: 'Kẹp Quân Lật 8 Hướng', caption: 'Mỗi nước đi phải kẹp và lật ít nhất 1 quân địch theo ngang/dọc/chéo' },
      { badge: '👑 4 Góc Bất Khả Xâm Phạm', caption: 'Quân chiếm được góc bàn cờ sẽ không bao giờ bị lật lại' },
      { badge: '⏭️ Hết Nước Tự Chuyển Lượt', caption: 'Nếu bên nào không có chấm sáng hợp lệ, lượt tự nhường đối thủ' },
    ],
    goal: 'Kết thúc trận đấu (khi đầy bàn 64 ô hoặc cả 2 bên hết nước đi) với số lượng quân Đen ⚫ hoặc Trắng ⚪ nhiều hơn đối thủ.',
    steps: [
      {
        icon: '⚫',
        title: 'Quân Đen đi trước vào ô chấm sáng',
        detail: 'Các ô hợp lệ luôn hiển thị chấm sáng. Di chuột hoặc chạm để xem trước số quân sẽ lật sang màu của bạn!',
      },
      {
        icon: '🔄',
        title: 'Kẹp quân địch theo 8 hướng',
        detail: 'Đặt quân sao cho tạo thành đường thẳng (ngang, dọc hoặc chéo) kẹp các quân đối phương ở giữa — tất cả quân bị kẹp sẽ lật màu!',
      },
      {
        icon: '🏆',
        title: 'Tranh 4 góc & chốt tỷ số',
        detail: 'Nếu hết nước đi, hệ thống tự động nhường lượt. Khi cả 2 bên hết nước, ai có nhiều quân hơn trên thanh tỷ số sẽ chiến thắng.',
      },
    ],
    mobileControl: 'Chạm vào ô có chấm sáng để thả và lật quân; bấm nút 3D/2D để chuyển góc nhìn và nút Gợi ý khi cần.',
    desktopControl: 'Di chuột lên ô chấm sáng để xem số quân lật rồi click đặt; nhấn H để bật gợi ý, Esc đóng modal.',
    tips: [
      'Đừng ham lật nhiều quân ở đầu trận — càng ít quân ở giai đoạn đầu bạn càng có nhiều lựa chọn di chuyển (mobility) và ép đối thủ hở góc!',
      'Tránh đặt quân vào 3 ô kề sát góc trống (ô X và ô C) trừ khi chắc chắn đối thủ không thể nhảy vào ăn góc ngay sau đó.',
    ],
    winConditionBadge: 'Nhiều quân hơn khi kết thúc',
  },

  checkers: {
    gameId: 'checkers',
    diagramKind: 'board_chess_tactics',
    visualCaption: 'Bàn Cờ Đam 8×8 gỗ óc chó: bắt buộc ăn quân, nhảy liên hoàn nhiều bước và Phong Vua đi 4 chiều!',
    visualCallouts: [
      { badge: '⚔️ Bắt Buộc Ăn Quân', caption: 'Khi có thế nhảy ăn quân địch, bạn bắt buộc thực hiện cú ăn quân' },
      { badge: '⚡ Nhảy Ăn Liên Hoàn', caption: 'Ăn xong nếu còn quân địch kề tiếp phải nhảy ăn liên tiếp trong 1 lượt' },
      { badge: '👑 Phong Vua Đi 4 Hướng', caption: 'Chạm hàng cuối bên địch sẽ đội vương miện — đi và ăn lùi tự do' },
    ],
    goal: 'Ăn sạch toàn bộ 12 quân của đối thủ hoặc khóa kín khiến đối thủ không còn nước đi hợp lệ nào trên bàn Cờ Đam 8×8.',
    steps: [
      {
        icon: '🔴',
        title: 'Đi chéo 1 ô trên các ô tối',
        detail: 'Chạm vào quân của bạn để xem các ô chéo phía trước hợp lệ. Quân Đỏ đi trước, di chuyển tiến về phía đối thủ.',
      },
      {
        icon: '⚔️',
        title: 'Nhảy qua quân địch để ăn liên hoàn',
        detail: 'Nếu quân địch đứng chéo kề và ô sau nó trống, bạn bắt buộc nhảy qua để ăn. Có thể nhảy tiếp sẽ kích hoạt Nhảy Liên Hoàn!',
      },
      {
        icon: '👑',
        title: 'Phong Vua tại hàng cuối',
        detail: 'Đưa quân thường chạm hàng cuối đối diện để phong Vua 👑 — từ đó quân Vua được đi chéo và săn mồi cả tiến lẫn lùi!',
      },
    ],
    mobileControl: 'Chạm quân cần đi rồi chạm ô phát sáng; bấm 3D/2D để đổi chế độ hiển thị và 💡 Gợi ý ở thanh bên.',
    desktopControl: 'Click quân và ô đích trên bàn 8×8; nhấn phím H nhận gợi ý nước tối ưu, Esc bỏ chọn hoặc đóng modal.',
    tips: [
      'Giữ vững hàng quân cuối cùng bên nhà mình lâu nhất có thể để ngăn đối thủ dễ dàng Phong Vua.',
      'Hãy chủ động "nhử mồi" 1 quân để dụ đối thủ dính luật bắt buộc ăn, mở ra cú nhảy liên hoàn ăn ngược 2–3 quân!',
    ],
    winConditionBadge: 'Ăn sạch hoặc khóa hết nước địch',
  },

  oanquan: {
    gameId: 'oanquan',
    diagramKind: 'folk_path_stones',
    visualCaption: 'Bàn gỗ Ô Ăn Quan dân gian: 10 ô dân & 2 Ô Quan bán nguyệt — rải sỏi, ăn chuyền liên hoàn!',
    visualCallouts: [
      { badge: '💎 2 Ô Quan (10đ / Quan)', caption: 'Hai đầu bán nguyệt chứa Quan lớn trị giá 10 điểm mỗi Quan' },
      { badge: '👈 Rải Trái / Rải Phải 👉', caption: 'Chạm ô dân bên mình rồi chọn hướng rải từng viên lần lượt' },
      { badge: '✨ Ăn Chuyền Qua Ô Trống', caption: 'Viên cuối gặp ô trống + ô kế có sỏi sẽ ăn trọn và ăn liên hoàn!' },
    ],
    goal: 'Thu thập tổng điểm cao hơn đối thủ (mỗi viên dân = 1 điểm, mỗi Ô Quan = 10 điểm) khi cả 2 Ô Quan đã bị ăn hết.',
    steps: [
      {
        icon: '👉',
        title: 'Chọn 1 trong 5 ô dân & hướng rải',
        detail: 'Chạm vào một ô dân có quân ở hàng của bạn, rồi bấm Rải Trái hoặc Rải Phải để rải lần lượt mỗi ô 1 viên.',
      },
      {
        icon: '🔄',
        title: 'Bốc rải tiếp hoặc ăn chuyền',
        detail: 'Rải hết viên cuối: nếu ô kế tiếp là ô dân có quân thì tự bốc rải tiếp; nếu là 1 ô trống rồi đến ô có quân thì ĂN TRỌN (ăn liên tiếp nếu lặp lại mẫu Trống – Có Quân)!',
      },
      {
        icon: '💎',
        title: 'Dừng lượt & tự rải lại khi hết dân',
        detail: 'Gặp Ô Quan có quân hoặc 2 ô trống liền nhau sẽ dừng lượt. Nếu 5 ô bên mình trống trơn khi tới lượt, hệ thống tự lấy 5 điểm rải lại 5 ô dân.',
      },
      {
        icon: '🏆',
        title: 'Tàn cuộc & cộng điểm dân còn lại',
        detail: 'Khi cả 2 Ô Quan đều đã bị ăn hết, ván cờ kết thúc — toàn bộ quân còn lại trên 5 ô bên nào thuộc về người đó!',
      },
    ],
    mobileControl: 'Chạm ô dân bên bạn rồi bấm nút Rải Trái / Rải Phải bật ngay giữa bàn; bấm 💡 Gợi ý nếu muốn AI tính giùm.',
    desktopControl: 'Click chọn ô dân và hướng rải; nhấn H bật gợi ý nước ăn đậm nhất, Esc hủy chọn hoặc đóng luật chơi.',
    tips: [
      'Đếm nhẩm số sỏi trong ô (nhất là ô có 4, 5 hoặc 6 viên) để căn viên cuối rơi đúng trước 1 ô trống sát Ô Quan và ăn trọn 10+ điểm!',
      'Đừng để ô ngay sát Ô Quan bị trống hớ hênh khi đến lượt đối thủ — hãy rải chèn 1 viên vào lấp lỗ hổng ngay.',
    ],
    winConditionBadge: 'Cao điểm hơn khi hết 2 Quan',
  },

  sudokuduel: {
    gameId: 'sudokuduel',
    diagramKind: 'board_puzzle_grid',
    visualCaption: 'Đấu trường Sudoku Mini 6×6: điền số 1–6 không trùng hàng, cột và khung 2×3 trước đối thủ!',
    visualCallouts: [
      { badge: 'Lưới 6×6 (Khối 2×3)', caption: 'Mỗi hàng, cột và hộp 2×3 chứa đúng các số 1 đến 6 không lặp' },
      { badge: '❤️ 3 Mạng Tim & Bút Chì', caption: 'Bật Ghi Chú để nháp số khả dĩ — tránh điền sai mất tim' },
      { badge: '⚡ Đua Tiến Độ Trực Tiếp', caption: 'Cả hai giải chung đề; hoàn thành chuẩn xác trước sẽ thắng' },
    ],
    goal: 'Hoàn thành chính xác toàn bộ các ô trống trên bảng Sudoku 6×6 nhanh hơn đối phương (cùng chung một bảng đề) trước khi cạn 3 mạng tim.',
    steps: [
      {
        icon: '🔢',
        title: 'Chọn ô trống & điền số 1–6',
        detail: 'Chạm vào ô trống rồi bấm số 1–6 trên bàn phím số. Mỗi hàng ngang, cột dọc và khối chữ nhật 2×3 chỉ được chứa mỗi số 1 lần.',
      },
      {
        icon: '✏️',
        title: 'Bật chế độ Ghi Chú (Bút Chì)',
        detail: 'Ở mức Vừa/Khó, bật nút Ghi Chú để đánh dấu nháp nhiều ứng viên trong 1 ô mà không sợ bị trừ mạng tim.',
      },
      {
        icon: '💡',
        title: 'Dùng Gợi Ý & bảo vệ 3 mạng tim',
        detail: 'Điền sai sẽ mất 1 tim ❤️ (hết 3 tim là thua ngay). Dùng nút Gợi ý khi bí để mở chuẩn 1 ô khó và giữ nhịp dẫn đầu!',
      },
    ],
    mobileControl: 'Chạm ô trống rồi chạm bàn phím số 1–6 ở bên cạnh; bật nút Ghi Chú hoặc Gợi ý ngay trên bảng điều khiển.',
    desktopControl: 'Click ô cần điền rồi bấm phím số 1–6 (hoặc click bàn phím số), phím Delete/Backspace để xóa nháp.',
    tips: [
      'Luôn quét những hàng, cột hoặc khối 2×3 chỉ còn thiếu 1–2 ô trống đầu tiên — đây là điểm bứt tốc cực nhanh!',
      'Khi nhìn 1 số xuất hiện ở 4–5 khối, hãy quét nốt khối cuối cùng còn thiếu số đó (kỹ thuật Cross-Hatching).',
    ],
    winConditionBadge: 'Giải xong Sudoku 6×6 trước',
  },

  slidingpuzzle: {
    gameId: 'slidingpuzzle',
    diagramKind: 'board_puzzle_grid',
    visualCaption: 'Bảng trượt cầu vồng 3×3 & 4×4: chạm trượt từng ô hoặc cả hàng/cột về đúng thứ tự 1 → N!',
    visualCallouts: [
      { badge: 'Trượt Cả Hàng / Cột', caption: 'Chạm ô thẳng hàng với ô trống để đẩy liền cả dãy siêu mượt' },
      { badge: '3×3 Nhanh & 4×4 Cổ Điển', caption: 'Hai chế độ kích thước cùng đua chung 1 đề xáo công bằng' },
      { badge: '💡 Gợi Ý Bước Tối Ưu', caption: 'Theo dõi thanh % đối thủ và bấm Gợi ý khi bị kẹt góc' },
    ],
    goal: 'Sắp xếp tất cả các ô số theo thứ tự tăng dần từ trái sang phải, trên xuống dưới (1 → 8 ở 3×3 hoặc 1 → 15 ở 4×4) nhanh hơn đối phương.',
    steps: [
      {
        icon: '🎯',
        title: 'Chạm ô cùng hàng hoặc cột với ô trống',
        detail: 'Mọi ô nằm thẳng hàng ngang hoặc dọc với ô trống đều trượt được ngay — chạm ô ở xa sẽ trượt cả cụm một lúc cực nhanh!',
      },
      {
        icon: '📐',
        title: 'Xếp xong từng hàng trên cùng trước',
        detail: 'Hoàn thiện trọn vẹn Hàng 1, sau đó đến Hàng 2 rồi mới giải 2 hàng cuối cùng bằng cách xoay vòng các ô.',
      },
      {
        icon: '🏆',
        title: 'Đua % hoàn thành về đích',
        detail: 'Quan sát thanh tiến độ trực tiếp của đối thủ và dùng nút Gợi ý nếu bị vướng ở 2 ô cuối của một hàng!',
      },
    ],
    mobileControl: 'Chạm trực tiếp vào ô số thẳng hàng với ô trống để trượt 1 ô hoặc cả dãy ô cùng lúc.',
    desktopControl: 'Click chuột lên ô số muốn trượt hoặc dùng các phím Mũi Tên / WASD để trượt nhanh.',
    tips: [
      'Để đặt 2 ô cuối của một hàng (ví dụ 3 và 4 ở 4×4), hãy đẩy ô 4 vào góc ô 3 trước, đặt ô 3 ngay dưới nó rồi xoay cả cặp vào khớp!',
      'Tận dụng thao tác trượt nhiều ô cùng lúc thay vì bấm lẻ từng ô để tiết kiệm hàng chục bước di chuyển.',
    ],
    winConditionBadge: 'Xếp đúng thứ tự 1 → N trước',
  },

  jungleshowdown: {
    gameId: 'jungleshowdown',
    diagramKind: 'board_chess_tactics',
    visualCaption: 'Cờ Thú 9×7 tuổi thơ Việt: Voi > Sư Tử > Hổ > Báo > Sói > Chó > Mèo > Chuột, nhưng Chuột 1 ăn Voi 8!',
    visualCallouts: [
      { badge: '🐭 Chuột Ăn Voi & Bơi Sông', caption: 'Chuột bậc 1 khắc tinh Voi bậc 8 và là thú duy nhất lội sông' },
      { badge: '🦁 Hổ & Sư Tử Nhảy Sông', caption: 'Phi thẳng qua sông ngang/dọc nếu không có Chuột chắn giữa dòng' },
      { badge: '🕳️ Bẫy & Hang Địch', caption: 'Thú địch vào Bẫy bị hạ về bậc 0; bước vào Hang Địch thắng ngay!' },
    ],
    goal: 'Đưa bất kỳ quân thú nào của bạn bước vào Hang Địch (giữa hàng cuối đối phương) hoặc ăn sạch toàn bộ 8 quân thú của đối thủ.',
    steps: [
      {
        icon: '🐘',
        title: 'Nhớ bảng cấp bậc 8 linh thú',
        detail: 'Thứ tự mạnh dần: Chuột (1) < Mèo (2) < Chó (3) < Sói (4) < Báo (5) < Hổ (6) < Sư Tử (7) < Voi (8). Ngoại lệ kinh điển: Chuột (1) trên cạn ăn được Voi (8)!',
      },
      {
        icon: '🌊',
        title: 'Khai thác 2 hồ sông giữa bàn',
        detail: 'Chỉ Chuột được bơi xuống sông (và không được từ dưới nước nhảy lên ăn Voi). Sư Tử & Hổ được nhảy vọt qua sông theo đường thẳng nếu không có Chuột chắn.',
      },
      {
        icon: '🕳️',
        title: 'Tận dụng 3 ô Bẫy quanh Hang',
        detail: 'Quân đối thủ bước vào 3 ô Bẫy nhà bạn sẽ mất hết sức mạnh — bất kỳ quân nào của bạn kể cả Chuột cũng ăn được nó!',
      },
      {
        icon: '🏆',
        title: 'Đột nhập Hang Địch thắng ngay',
        detail: 'Quân của bạn không được tự vào Hang nhà mình. Chỉ cần 1 quân đặt chân vào Hang Địch là giành chiến thắng lập tức!',
      },
    ],
    mobileControl: 'Chạm quân thú của bạn rồi chạm vào ô đích sáng trên lưới 9×7; bấm 💡 Gợi ý nếu cần AI soi đòn.',
    desktopControl: 'Click chọn thú và ô di chuyển; nhấn Esc để hủy chọn hoặc đóng hộp thoại luật chơi.',
    tips: [
      'Dùng Chuột bơi xuống giữa sông để "chặn cầu" khóa đường nhảy sông bất ngờ của Sư Tử và Hổ đối phương!',
      'Đừng bỏ trống 3 ô Bẫy trước Hang khi Sư Tử hoặc Báo đối phương đã áp sát — luôn giữ 1 thú bảo kê gần Hang nhà.',
    ],
    winConditionBadge: 'Vào Hang Địch hoặc ăn sạch thú',
  },

  mancala: {
    gameId: 'mancala',
    diagramKind: 'board_chess_tactics',
    visualCaption: 'Bàn gỗ Mancala Kalah 6×2 với 48 viên ngọc: rải ngược chiều kim đồng hồ, vào Kho được Thêm Lượt!',
    visualCallouts: [
      { badge: '💎 Vào Kho → Thêm Lượt', caption: 'Viên cuối rơi đúng vào Kho lớn bên phải sẽ được đi tiếp ngay!' },
      { badge: '⚡ Hốt Kho Đối Diện', caption: 'Viên cuối rơi vào hố trống bên mình sẽ hốt trọn hố đối diện!' },
      { badge: '🏆 Vượt 25/48 Viên Ngọc', caption: 'Gom nhiều ngọc vào Kho hơn đối thủ khi 1 bên hết sạch 6 hố' },
    ],
    goal: 'Thu thập nhiều viên ngọc vào Kho lớn của mình hơn đối phương (từ 25/48 viên trở lên) khi một bên đã hết sạch ngọc ở cả 6 hố nhỏ.',
    steps: [
      {
        icon: '💎',
        title: 'Chọn 1 trong 6 hố nhỏ bên bạn',
        detail: 'Bốc toàn bộ ngọc trong hố đó và rải từng viên ngược chiều kim đồng hồ qua các hố kế tiếp và Kho lớn bên phải của bạn (bỏ qua Kho đối thủ).',
      },
      {
        icon: '🔄',
        title: 'Nối chuỗi Thêm Lượt liên tiếp',
        detail: 'Nếu viên ngọc cuối cùng rơi đúng vào Kho lớn của bạn, bạn được thưởng ngay thêm 1 lượt rải nữa!',
      },
      {
        icon: '⚔️',
        title: 'Rơi vào hố trống để Hốt Kho',
        detail: 'Nếu viên cuối rơi vào một hố đang trống bên phía bạn và hố đối diện bên địch có ngọc, bạn hốt sạch cả hai hố về Kho mình!',
      },
      {
        icon: '🏆',
        title: 'Kết thúc & gom ngọc còn lại',
        detail: 'Khi cả 6 hố của một người đều trống, người kia gom toàn bộ ngọc còn trên phía mình về Kho rồi đếm tổng phân thắng bại.',
      },
    ],
    mobileControl: 'Chạm vào hố ngọc bên hàng của bạn để rải tự động; bấm 💡 Gợi ý để AI tính chuỗi thêm lượt đẹp nhất.',
    desktopControl: 'Click chọn hố ngọc hàng dưới để rải; nhấn Esc để đóng bảng luật hoặc khung trò chuyện.',
    tips: [
      'Nước mở màn chuẩn nhất là hố thứ 3 (tính từ trái, 4 viên) để viên cuối rơi đúng vào Kho và giành ngay lượt thứ 2!',
      'Đừng vội quét sạch hố quá sớm nếu đối phương còn nhiều ngọc — vì người còn ngọc khi ván kết thúc sẽ được gom hết phần còn lại!',
    ],
    winConditionBadge: 'Nhiều ngọc trong Kho hơn (≥25)',
  },

  hexconnect: {
    gameId: 'hexconnect',
    diagramKind: 'board_line_connect',
    visualCaption: 'Cờ tổ ong Hex 7×7 (0% hòa!): Đỏ nối bờ Trên ↔ Dưới, Xanh nối bờ Trái ↔ Phải thành cầu liền mạch!',
    visualCallouts: [
      { badge: '🔴 Đỏ: Bờ Trên ↔ Dưới', caption: 'Tạo chuỗi ô lục giác đỏ nối liền cạnh trên xuống cạnh dưới' },
      { badge: '💙 Xanh: Bờ Trái ↔ Phải', caption: 'Tạo chuỗi ô lục giác xanh nối liền cạnh trái sang cạnh phải' },
      { badge: '🌉 Kỹ Thuật Cầu 2 Nhịp', caption: 'Đặt cách 1 ô theo đường nối kép để đối thủ không thể cắt đứt' },
    ],
    goal: 'Xây dựng một dải ô lục giác cùng màu nối thông hoàn toàn hai bờ đối diện mang màu của bạn trên bàn tổ ong 7×7 (trò chơi toán học không bao giờ hòa!).',
    steps: [
      {
        icon: '🔷',
        title: 'Luân phiên đặt quân lên ô tổ ong trống',
        detail: 'Người Đỏ nối 2 viền Trên ↔ Dưới; người Xanh nối 2 viền Trái ↔ Phải. Mỗi ô tổ ong có tới 6 ô lân cận chạm cạnh.',
      },
      {
        icon: '🌉',
        title: 'Dựng các nhịp cầu ảo (Bridge)',
        detail: 'Đặt 2 quân cùng màu chia sẻ đúng 2 ô trống ở giữa: nếu đối thủ chặn 1 ô, bạn lập tức điền ô còn lại để nối cầu bất khả phá!',
      },
      {
        icon: '🏆',
        title: 'Nối thông 2 bờ giành chiến thắng',
        detail: 'Ngay khi có một đường đi liên tục gồm các quân cùng màu nối hai viền của bạn, dải cầu sẽ phát sáng vàng và bạn thắng ngay!',
      },
    ],
    mobileControl: 'Chạm trực tiếp vào ô lục giác trống trên bàn 7×7 để đặt quân; bấm 💡 Gợi ý khi muốn soi điểm nối cầu.',
    desktopControl: 'Click chuột chọn ô lục giác để đánh; nhấn Esc để đóng hộp thoại luật hoặc chat.',
    tips: [
      'Tranh giành trung tâm ở những nước đầu giúp bạn vừa mở cầu tấn công vừa bẻ gãy trục nối chính của đối phương.',
      'Hãy tư duy theo các "Cầu 2 Nhịp" (hai quân cách nhau 1 bước chéo) thay vì đặt dính liền từng ô — bạn sẽ vươn tới bờ nhanh gấp đôi!',
    ],
    winConditionBadge: 'Nối thông 2 bờ cùng màu',
  },

  minigo: {
    gameId: 'minigo',
    diagramKind: 'board_chess_tactics',
    visualCaption: 'Bàn gỗ Kaya 9×9 Cờ Vây Mini: vây khí ăn quân, cấm tự sát, luật Ko và Komi +5.5 không hòa!',
    visualCallouts: [
      { badge: '⚫ Vây Hết Khí Để Ăn Quân', caption: 'Chặn hết các đường trống ngang/dọc kề nhóm quân địch sẽ ăn trọn' },
      { badge: '🚫 Luật Cấm Tự Sát & Ko', caption: 'Không đặt quân hết khí; không ăn cướp lại ngay cùng thế cờ (Ko)' },
      { badge: '📐 Tính Đất +5.5 Komi', caption: 'Cả 2 Bỏ Lượt sẽ tính tổng quân + lãnh thổ (Trắng được +5.5 Komi)' },
    ],
    goal: 'Chiếm được tổng điểm (số quân sống + số giao điểm lãnh thổ bao quanh) cao hơn đối phương trên bàn Cờ Vây 9×9 (Trắng được cộng +5.5 Komi nên không bao giờ hòa).',
    steps: [
      {
        icon: '⚫',
        title: 'Quân Đen đi trước trên giao điểm',
        detail: 'Đặt quân lên các giao điểm lưới 9×9. Mỗi quân hoặc cụm quân liên kết ngang/dọc cần ít nhất 1 giao điểm trống kề bên (gọi là Khí) để sống.',
      },
      {
        icon: '⚔️',
        title: 'Vây chặt khí ăn quân & nhớ luật Ko',
        detail: 'Đánh vào điểm khí cuối cùng (Atari) sẽ nhấc toàn bộ nhóm quân địch khỏi bàn. Khi xảy ra thế cướp Ko, phải đi 1 nước chỗ khác trước khi ăn lại.',
      },
      {
        icon: '✅',
        title: 'Bỏ Lượt kết thúc & tính đất Trung Hoa',
        detail: 'Khi lãnh thổ đã phân định rõ và không còn nước lợi, nhấn Bỏ Lượt. Cả 2 bên Bỏ Lượt liên tiếp sẽ tự động tính đất +5.5 Komi công bố người thắng!',
      },
    ],
    mobileControl: 'Chạm giao điểm trên Goban 9×9 để đặt quân; dùng nút Bỏ Lượt khi hết đất tranh chấp và 💡 Gợi ý khi cần.',
    desktopControl: 'Click giao điểm để đặt quân; dùng nút Bỏ Lượt và Gợi ý ở bảng điều khiển, Esc đóng bảng luật.',
    tips: [
      'Khai cuộc ở các điểm gần góc (tọa độ 3-3, 3-4 hoặc 4-4) dễ khoanh đất hơn nhiều so với đánh giữa bàn ngay từ đầu!',
      'Để một cụm quân sống bất tử không thể bị ăn, hãy tạo cho nó ít nhất 2 "mắt thật" (2 ô trống tách biệt bên trong cụm quân).',
    ],
    winConditionBadge: 'Tổng đất + quân lớn hơn (+5.5 Komi)',
  },

  mastermind: {
    gameId: 'mastermind',
    diagramKind: 'board_puzzle_grid',
    visualCaption: 'Đua suy luận Mastermind 6 viên ngọc: đọc chốt Đen / Trắng phá mật mã 4 màu trong tối đa 8 lượt!',
    visualCallouts: [
      { badge: '⚫ Chốt Đen: Đúng Màu & Vị Trí', caption: 'Số viên ngọc vừa đúng màu vừa nằm đúng ô mật mã bí mật' },
      { badge: '⚪ Chốt Trắng: Đúng Màu Sai Chỗ', caption: 'Viên ngọc có trong mật mã nhưng đang đặt nhầm vị trí' },
      { badge: '🔐 8 Lượt Phá Két Sắt', caption: 'Ai giải đúng cả 4 chốt Đen trong ít lượt hơn sẽ chiến thắng' },
    ],
    goal: 'Suy luận chính xác chuỗi mật mã 4 viên ngọc bí mật (chọn từ 6 màu sắc & hình khối rõ nét) trong tối đa 8 lượt với số lượt ít hơn đối thủ.',
    steps: [
      {
        icon: '💎',
        title: 'Chọn 4 viên ngọc thử mật mã',
        detail: 'Chạm vào bảng 6 viên ngọc để điền đủ 4 vị trí cho lượt đoán hiện tại (có thể lặp màu tùy mã két).',
      },
      {
        icon: '🔍',
        title: 'Bấm Kiểm Tra & đọc chốt phản hồi',
        detail: 'Mỗi Chốt Đen ⚫ báo 1 viên đúng cả màu lẫn vị trí; mỗi Chốt Trắng ⚪ báo 1 viên đúng màu nhưng sai vị trí.',
      },
      {
        icon: '🏆',
        title: 'Lọc dần khả năng & mở khóa két',
        detail: 'Kết hợp manh mối qua từng hàng để loại trừ mã sai. Đạt đủ 4 Chốt Đen ⚫⚫⚫⚫ trong ít lượt hơn đối thủ sẽ thắng!',
      },
    ],
    mobileControl: 'Chạm chọn màu ngọc để điền 4 ô, chạm ô để đổi lại, bấm Kiểm Tra hoặc 💡 Gợi ý lọc mã.',
    desktopControl: 'Click chọn màu ngọc và bấm Kiểm Tra; nhấn Esc đóng hộp thoại luật chơi hoặc chat.',
    tips: [
      'Lượt đầu tiên hãy thử mẫu 2 cặp màu (ví dụ Đỏ – Đỏ – Xanh – Xanh): bạn sẽ biết rất nhanh lượng màu xuất hiện và loại bỏ nửa bộ màu!',
      'Khi nhận được 0 chốt Đen và 0 chốt Trắng, hãy gạch bỏ ngay tất cả các màu vừa thử khỏi danh sách suy luận.',
    ],
    winConditionBadge: 'Phá mật mã 4 ngọc ít lượt hơn',
  },

  pikachuconnect: {
    gameId: 'pikachuconnect',
    diagramKind: 'board_puzzle_grid',
    visualCaption: 'Onet Pikachu 6×10 (30 cặp): nối 2 ô giống nhau bằng đường tia sét tối đa 2 góc gập!',
    visualCallouts: [
      { badge: '⚡ Tối Đa 3 Đoạn (2 Góc)', caption: 'Đường nối 2 ô chỉ được rẽ tối đa 2 lần qua vùng trống hoặc viền ngoài' },
      { badge: '🔗 60 Ô (30 Cặp Dễ Thương)', caption: 'Xóa sạch 30 cặp hình giống nhau nhanh hơn đối thủ' },
      { badge: '🔀 Tự Xáo Khi Bí Đường', caption: 'Hết nước nối bảng tự động xáo vị trí; có nút 💡 Gợi ý siêu nhanh' },
    ],
    goal: 'Tìm và nối xóa sạch toàn bộ 30 cặp ô giống nhau trên bảng 6×10 nhanh hơn (hoặc đạt điểm combo cao hơn) đối thủ.',
    steps: [
      {
        icon: '🔗',
        title: 'Chạm 2 ô có hình giống hệt nhau',
        detail: 'Chọn ô thứ nhất rồi chọn ô thứ hai cùng biểu tượng. Nếu nối được bằng tối đa 3 đoạn thẳng không vướng ô khác, tia sét vàng sẽ bùng sáng và xóa cặp đó!',
      },
      {
        icon: '⚡',
        title: 'Tận dụng 4 cạnh viền ngoài bảng',
        detail: 'Hai ô cùng nằm ở mép viền ngoài (trên, dưới, trái hoặc phải) luôn nối vòng qua ngoài bảng được ngay trong 1 tích tắc!',
      },
      {
        icon: '🏆',
        title: 'Giữ nhịp combo & dùng Gợi Ý',
        detail: 'Xóa liên tiếp để tăng tốc vượt thanh tiến độ đối thủ. Nếu hết cặp hợp lệ bảng sẽ tự xáo lại để luôn giải được 100%!',
      },
    ],
    mobileControl: 'Chạm lần lượt 2 ô cùng hình để bắn tia sét nối; bấm nút 💡 Gợi ý nếu bị hoa mắt tìm cặp.',
    desktopControl: 'Click chuột lần lượt 2 ô giống nhau; dùng nút Gợi ý hoặc Xáo khi cần.',
    tips: [
      'Luôn dọn sạch các cặp đứng sát cạnh nhau và dọc theo 4 đường viền ngoài trước để mở toang lối đi cho các ô nằm sâu bên trong!',
      'Đừng dán mắt vào 1 góc quá 3 giây — hãy quét mắt theo từng loại màu nổi bật để bắt cặp nhanh gấp đôi.',
    ],
    winConditionBadge: 'Xóa sạch 30 cặp nhanh nhất',
  },

  nonogram: {
    gameId: 'nonogram',
    diagramKind: 'board_puzzle_grid',
    visualCaption: 'Tranh Mật Mã Picross 5×5 (20 bức tranh pixel): đọc số gợi ý hàng & cột để tô lộ tranh ẩn!',
    visualCallouts: [
      { badge: '🔢 Đọc Chuỗi Số Đầu Hàng/Cột', caption: 'VD: "2 1" nghĩa là có nhóm 2 ô liền, cách ≥1 ô trống rồi 1 ô' },
      { badge: '✏️ Chế Độ Tô Ô & Đánh X', caption: 'Chuyển nút Tô / Đánh X để khoanh vùng chắc chắn ô trống' },
      { badge: '🖼️ 20 Tranh Pixel Đáng Yêu', caption: 'Hoàn thiện chính xác bức tranh 5×5 nhanh hơn đối thủ để thắng' },
    ],
    goal: 'Giải mã logic các con số gợi ý đầu hàng và cột để tô chính xác toàn bộ bức tranh pixel 5×5 nhanh hơn đối thủ.',
    steps: [
      {
        icon: '🔢',
        title: 'Đọc gợi ý số trên mỗi hàng & cột',
        detail: 'Mỗi con số cho biết độ dài một nhóm ô liên tiếp cần tô màu. Nếu có nhiều số (như "1 3"), giữa hai nhóm bắt buộc có ít nhất 1 ô trống.',
      },
      {
        icon: '✏️',
        title: 'Tô ô chắc chắn & đánh dấu X loại trừ',
        detail: 'Chuyển đổi giữa bút Tô Màu và bút Đánh Dấu X để đánh dấu các ô chắc chắn trống — giúp suy luận các hàng cắt ngang dễ dàng.',
      },
      {
        icon: '🖼️',
        title: 'Lộ diện bức tranh pixel 5×5',
        detail: 'Khi mọi hàng và cột đều khớp đúng dãy số, bức tranh ẩn (Trái Tim, Mèo, Cà Phê...) sẽ bừng sáng màu sắc và bạn hoàn thành vòng đua!',
      },
    ],
    mobileControl: 'Chạm nút Tô / Đánh X để chọn công cụ, sau đó chạm trực tiếp vào từng ô trên lưới 5×5.',
    desktopControl: 'Click trái để tô/xóa ô theo công cụ đang chọn, click nút Gợi ý để mở nhanh 1 ô chính xác.',
    tips: [
      'Bắt đầu ngay bằng các hàng/cột có số "5" (tô cả 5 ô), "0" (đánh X cả 5 ô), "3 1" / "1 3" / "2 2" (chỉ có duy nhất 1 cách xếp vừa khít 5 ô)!',
      'Với hàng có số "4" hoặc "3", ô ở chính giữa (cột 3) CHẮC CHẮN luôn được tô màu bất kể cụm đó lệch trái hay lệch phải!',
    ],
    winConditionBadge: 'Hoàn thành tranh 5×5 trước',
  },

  backgammon: {
    gameId: 'backgammon',
    diagramKind: 'board_chess_tactics',
    visualCaption: 'Bàn gỗ Backgammon 24 đỉnh với 10 quân: tung đôi đi 4 bước, đá quân đơn lên Bar và đưa hết quân về đích!',
    visualCallouts: [
      { badge: '🎲 Đôi Nhân 4 Nước Đi', caption: 'Tung ra 2 mặt giống nhau (VD: 5-5) được đi tới 4 lần con số đó!' },
      { badge: '💥 Đá Quân Đơn (Blot)', caption: 'Đáp lên đỉnh chỉ có 1 quân địch sẽ đá nó lên Thanh Chắn (Bar)' },
      { badge: '🏁 Gom Nhà & Bear Off', caption: 'Đưa đủ 10 quân vào 6 đỉnh nhà mình rồi đẩy hết ra ngoài trước!' },
    ],
    goal: 'Di chuyển toàn bộ 10 quân cờ của bạn vòng quanh 24 đỉnh vào khu vực nhà (6 đỉnh cuối) rồi đưa hết 10/10 quân thoát khỏi bàn (Bear Off) trước đối thủ.',
    steps: [
      {
        icon: '🎲',
        title: 'Tung 2 xúc xắc & chọn quân đi',
        detail: 'Bấm Tung Xúc Xắc để nhận 2 bước đi (tung Đôi được đi 4 bước!). Chạm quân sáng rồi chạm đỉnh đích được đánh dấu.',
      },
      {
        icon: '🛡️',
        title: 'Xếp 2+ quân khóa đỉnh & đá quân đơn',
        detail: 'Đỉnh có từ 2 quân cùng màu là điểm an toàn bất khả xâm phạm. Đỉnh chỉ có 1 quân địch có thể bị bạn đáp trúng đá lên Bar!',
      },
      {
        icon: '🔄',
        title: 'Ưu tiên giải cứu quân trên Bar',
        detail: 'Nếu bị đá quân lên Thanh Chắn (Bar), bạn bắt buộc phải đổ xúc xắc đưa quân đó quay lại vùng sân đối phương trước khi đi quân khác.',
      },
      {
        icon: '🏁',
        title: 'Đưa hết 10 quân về nhà & Bear Off',
        detail: 'Khi toàn bộ 10 quân đã tập kết trong 6 đỉnh sân nhà, bạn có thể đẩy quân ra khỏi bàn theo số xúc xắc — ai hết 10 quân trước thắng!',
      },
    ],
    mobileControl: 'Chạm nút Tung Xúc Xắc, chạm đỉnh có quân của bạn rồi chạm đỉnh đích phát sáng (hoặc khay Đưa Về Đích).',
    desktopControl: 'Click Tung Xúc Xắc, click chọn quân và đỉnh đích; dùng 💡 Gợi ý nếu cần xem nước tối ưu.',
    tips: [
      'Cố gắng dựng liên tiếp 3–4 đỉnh đôi (2+ quân mỗi đỉnh) tạo "Bức Tường Prime" khiến quân đối thủ trên Bar hoặc phía sau bị kẹt cứng!',
      'Hạn chế để quân đứng lẻ loi một mình (Blot) trong tầm 1–6 bước trước mặt quân đối phương.',
    ],
    winConditionBadge: 'Đưa hết 10 quân về đích trước',
  },

  ninemenmorris: {
    gameId: 'ninemenmorris',
    diagramKind: 'board_chess_tactics',
    visualCaption: 'Bàn gỗ 3 vòng đồng tâm 24 điểm giao: đặt 9 quân, nối hàng 3 tạo Cối Xay bắt quân địch và Bay Tự Do!',
    visualCallouts: [
      { badge: '🔷 Nối 3 Thành Cối Xay', caption: 'Xếp 3 quân thẳng hàng trên đường kẻ để bắt ngay 1 quân đối thủ!' },
      { badge: '🔄 3 Giai Đoạn Chiến Thuật', caption: '1. Đặt 9 quân → 2. Trượt nút kề → 3. Còn 3 quân được Bay Tự Do' },
      { badge: '🏆 Hạ Địch Còn 2 Quân', caption: 'Bắt đối thủ xuống còn 2 quân hoặc khóa cứng không còn lối đi' },
    ],
    goal: 'Giảm số quân đối phương xuống chỉ còn 2 quân (không thể tạo Cối Xay nữa) hoặc vây kín khiến đối thủ không còn nước đi hợp lệ.',
    steps: [
      {
        icon: '📍',
        title: 'Giai đoạn 1: Luân phiên đặt 9 quân',
        detail: 'Lần lượt đặt từng viên ngọc trong 9 quân của mình lên bất kỳ nút trống nào trong 24 giao điểm trên 3 hình vuông đồng tâm.',
      },
      {
        icon: '⚔️',
        title: 'Tạo Cối Xay (3 thẳng hàng) để bắt quân',
        detail: 'Mỗi khi hoàn thành 3 quân thẳng hàng, bạn được chọn xóa 1 quân bất kỳ của địch (ưu tiên quân ngoài Cối Xay của họ trước).',
      },
      {
        icon: '🔷',
        title: 'Giai đoạn 2 & 3: Trượt kề và Bay Tự Do',
        detail: 'Đặt hết 9 quân sẽ chuyển sang trượt quân tới nút trống nối liền. Khi chỉ còn đúng 3 quân, bạn mở khóa kỹ năng Bay Tự Do tới mọi ô trống!',
      },
    ],
    mobileControl: 'Chạm nút trống để đặt quân; vào giai đoạn trượt chạm quân mình rồi chạm nút sáng; khi tạo Cối Xay chạm quân địch phát đỏ để bắt.',
    desktopControl: 'Click nút giao điểm trên bàn 3 vòng để đặt/trượt/bắt quân; dùng 💡 Gợi ý nếu cần hỗ trợ chiến thuật.',
    tips: [
      'Chiếm 4 nút ngã tư (nằm giữa cạnh vòng giữa, nối tới 4 nhánh) giúp quân bạn cực kỳ cơ động và dễ tạo thế Cối Xay Đôi!',
      'Thiết lập "Cối Xay Mở – Đóng": chỉ cần trượt qua lại 1 quân giữa 2 hàng là mỗi lượt bạn đều tạo Cối Xay mới để bắt liên tục!',
    ],
    winConditionBadge: 'Hạ địch còn 2 quân hoặc khóa cứng',
  },

  mahjongsol: {
    gameId: 'mahjongsol',
    diagramKind: 'board_puzzle_grid',
    visualCaption: 'Kim tự tháp 36 quân Mạt Chược xếp nổi 2 tầng (18 cặp): ghép cặp thoáng cạnh, nối chuỗi combo điểm!',
    visualCallouts: [
      { badge: '🏯 36 Quân 2 Tầng (100% Giải Được)', caption: '18 cặp quân ngà – ngọc bích tạo hình đối xứng có lời giải đảm bảo' },
      { badge: '👈 Thoáng Trái hoặc Phải 👉', caption: 'Chỉ chọn được quân không bị tầng trên đè và trống ít nhất 1 bên Trái/Phải' },
      { badge: '🔥 Combo Điểm & Xáo Bài', caption: 'Ghép liên tiếp tăng hệ số thưởng; có nút Gợi ý và Xáo khi kẹt' },
    ],
    goal: 'Tìm và ghép xóa sạch toàn bộ 18 cặp quân Mạt Chược (36 quân) trên bàn nhanh hơn và đạt điểm combo cao hơn đối thủ.',
    steps: [
      {
        icon: '🏯',
        title: 'Nhận diện các quân đang Mở (Thoáng)',
        detail: 'Một quân có thể chọn khi không có quân tầng 2 đè lên trên VÀ có ít nhất cạnh bên Trái hoặc bên Phải hoàn toàn trống.',
      },
      {
        icon: '✨',
        title: 'Chạm 2 quân giống nhau để xóa cặp',
        detail: 'Chọn lần lượt 2 quân Mở có biểu tượng trùng khớp để loại bỏ chúng khỏi tháp và mở khóa các quân ẩn phía dưới.',
      },
      {
        icon: '🏆',
        title: 'Giữ chuỗi Combo & dùng Gợi Ý / Xáo',
        detail: 'Ghép nhanh liên tiếp để nhân điểm combo vượt đối thủ. Nếu bị kẹt không còn cặp Mở, bấm Xáo Lại để sắp xếp tiếp và về đích!',
      },
    ],
    mobileControl: 'Chạm lần lượt 2 quân Mạt Chược đang sáng giống nhau để ghép cặp; bấm 💡 Gợi ý hoặc 🔀 Xáo khi cần.',
    desktopControl: 'Click chọn 2 quân giống nhau trên bàn 2 tầng; dùng nút Gợi ý hoặc Xáo trên thanh công cụ.',
    tips: [
      'Ưu tiên ghép các cặp nằm ở Tầng 2 (trên cao) và hai đầu hàng dài nhất trước để giải phóng càng nhiều quân ẩn bên dưới càng tốt!',
      'Nếu thấy 3 quân giống nhau cùng đang Mở, hãy chọn ghép 2 quân nào mở khóa được nhiều ô kề bên hoặc tầng dưới nhất.',
    ],
    winConditionBadge: 'Xóa sạch 18 cặp nhanh nhất',
  },
};
