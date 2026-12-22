/**
 * Ultra-lightweight cold-boot metadata summaries for HomePathView & App.tsx.
 * Intentionally imports ZERO deck card arrays so cold-boot bundles never pull
 * full card bodies until the user actually opens a lesson or practice deck.
 */

export interface DeckSummaryItem {
  day: number;
  month: 1 | 2;
  week: number;
  title: string;
  subtitle: string;
  minutes: number;
  tag: string;
}

export const SITUATION_COUNT = 16 as const;

export const DECK_60_SUMMARIES: readonly DeckSummaryItem[] = [
  { day: 1, month: 1, week: 1, title: '6 nguyên âm đơn, 4 dấu giọng & 4 nét đầu', subtitle: 'Mở khẩu hình đúng, nghe rõ độ cao giọng và tập 4 nét viết cơ bản', minutes: 12, tag: 'Phát âm & Nét' },
  { day: 2, month: 1, week: 1, title: 'Âm bật hơi b/p, d/t & 4 nét viết tiếp theo', subtitle: 'Phân biệt âm có hơi và không hơi bằng mẹo tờ giấy, đủ 8 nét cơ bản', minutes: 12, tag: 'Phát âm & Nét' },
  { day: 3, month: 1, week: 1, title: 'Nhóm g/k/h, j/q/x tròn môi & 4 quy tắc thứ tự nét', subtitle: 'Cách cười miệng với j/q/x, mẹo ẩn dấu chấm của ü và thứ tự viết chuẩn', minutes: 13, tag: 'Phát âm & Nét' },
  { day: 4, month: 1, week: 1, title: 'Phân biệt z/c/s với zh/ch/sh/r & 3 quy tắc nét sau', subtitle: 'Uốn lưỡi hay thẳng lưỡi, âm i đặc biệt và quy tắc đóng khung chữ', minutes: 14, tag: 'Phát âm & Nét' },
  { day: 5, month: 1, week: 1, title: 'Vần kép trượt mượt & 3 cách viết gọn', subtitle: 'Nối liền 2 nguyên âm trong một hơi và nhận ra 3 vần rút gọn iu, ui, un', minutes: 12, tag: 'Phát âm & Nét' },
  { day: 6, month: 1, week: 1, title: 'Vần mũi -n với -ng & cách đặt dấu trên chữ', subtitle: 'Phân biệt âm mũi trước và mũi sau, đọc tròn môi üe và nhớ chỗ đặt dấu', minutes: 13, tag: 'Phát âm & Nét' },
  { day: 7, month: 1, week: 1, title: 'Ôn tập Tuần 1 — Vững phát âm & 8 nét chữ', subtitle: 'Chốt chắc 3 nhóm âm dễ nhầm, 4 dấu giọng và 7 quy tắc thứ tự nét', minutes: 14, tag: 'Ôn tập Tuần 1' },
  { day: 8, month: 1, week: 2, title: 'Đổi dấu 3+3 (你好) & mẫu câu S + V + O', subtitle: 'Vì sao 你好 đọc gần như ní hǎo và cách ghép câu ngắn đầu tiên', minutes: 13, tag: 'Đổi dấu & Mẫu câu' },
  { day: 9, month: 1, week: 2, title: 'Đổi dấu 不 & 一, mẫu câu 是 & bộ thủ con người', subtitle: 'Cách đọc mượt chữ 不 và 一, dùng 是 đúng chỗ và nhận diện bộ ghép chữ', minutes: 13, tag: 'Đổi dấu & Mẫu câu' },
  { day: 10, month: 1, week: 2, title: 'Nửa dấu 3 tự nhiên & mẫu câu 很 + tính từ', subtitle: 'Bí quyết nói dấu 3 không bị nặng và vì sao nói "Tôi bận" phải thêm 很', minutes: 13, tag: 'Đổi dấu & Mẫu câu' },
  { day: 11, month: 1, week: 2, title: 'Chữ 的 đảo ngược 180° & nhịp cặp dấu 4', subtitle: 'Cách nói "sách của tôi", "trà mới" ngược thứ tự tiếng Việt và đọc dứt khoát dấu 4', minutes: 13, tag: 'Mẫu câu cốt lõi' },
  { day: 12, month: 1, week: 2, title: 'Cầu nối lượng từ & chữ 这 (này) / 那 (kia)', subtitle: 'Vì sao không nói "三书" mà phải có lượng từ ở giữa số và danh từ', minutes: 13, tag: 'Mẫu câu cốt lõi' },
  { day: 13, month: 1, week: 2, title: 'Có / Không có (有 / 没有) & số 二 với 两', subtitle: 'Vì sao không bao giờ nói "不有" và cách chọn đúng 二 hay 两 cho số 2', minutes: 13, tag: 'Mẫu câu cốt lõi' },
  { day: 14, month: 1, week: 2, title: 'Ôn tập Tuần 2 — Ghép câu vững & làm chủ đổi dấu', subtitle: 'Tổng hợp toàn bộ luật đổi dấu và 6 mẫu câu nền tảng đã học trong Tuần 2', minutes: 14, tag: 'Ôn tập Tuần 2' },
  { day: 15, month: 1, week: 2, title: 'Đặt câu hỏi 3 kiểu: 吗, 呢 và V 不 V', subtitle: 'Chuyển bất kỳ câu nào thành câu hỏi chỉ trong 1 giây không cần đảo ngữ', minutes: 13, tag: 'Đặt câu hỏi' },
  { day: 16, month: 1, week: 3, title: 'Từ để hỏi giữ nguyên chỗ (什么, 谁, 哪儿) & 几 với 多少', subtitle: 'Đặt câu hỏi cái gì, ai, ở đâu và bao nhiêu mà không phải đảo vị trí từ', minutes: 13, tag: 'Đặt câu hỏi' },
  { day: 17, month: 1, week: 3, title: 'Phân biệt 不 với 没(有) & 还是 với 或者', subtitle: 'Tránh bẫy nói "không" ở quá khứ lớn nhất của người Việt và chọn đúng chữ "hay là"', minutes: 13, tag: 'Nói "không" & Lựa chọn' },
  { day: 18, month: 1, week: 3, title: 'Nói thời gian (Lớn → Nhỏ) & đặt trước động từ', subtitle: 'Xếp mốc giờ ngày đúng kiểu Trung và không đẩy thời gian ra cuối câu', minutes: 13, tag: 'Trật tự câu' },
  { day: 19, month: 1, week: 3, title: 'Đặt nơi chốn 在 trước động từ & 6 hướng vị trí', subtitle: 'Công thức đoàn tàu Người → Thời gian → Ở đâu → Làm gì và cách nói trên/dưới/trong/ngoài', minutes: 14, tag: 'Trật tự câu' },
  { day: 20, month: 1, week: 3, title: 'Câu "đi đâu làm gì" (去/来) & lời nhờ lịch sự 吧 / 请', subtitle: 'Nối 2 hành động tự nhiên và cách rủ rê, mời mọc thật thân thiện', minutes: 13, tag: 'Giao tiếp thực tế' },
  { day: 21, month: 1, week: 3, title: 'Tập gõ chữ trên bàn phím (phím v→ü) & 3 dáng chữ Hán', subtitle: 'Mẹo gõ tin nhắn tiếng Trung cực nhanh trên điện thoại và nhìn ra khung bố cục chữ', minutes: 12, tag: 'Tập gõ & Viết' },
  { day: 22, month: 1, week: 3, title: 'Ôn tập Tuần 3 — Câu hỏi, 不/没 & trật tự thời gian', subtitle: 'Chốt chắc toàn bộ kỹ năng đặt câu hỏi, chọn 不/没 và xếp đoàn tàu câu chuẩn', minutes: 14, tag: 'Ôn tập Tuần 3' },
  { day: 23, month: 1, week: 4, title: 'Nói "muốn / biết / có thể": 想, 要, 会, 能, 可以', subtitle: 'Phân biệt sắc thái tinh tế để gọi món, nói kỹ năng và xin phép chuẩn mực', minutes: 14, tag: 'Động từ bày tỏ' },
  { day: 24, month: 1, week: 4, title: 'Việc đang diễn ra: 在 / 正在 + việc + 呢', subtitle: 'Cách nói "tôi đang học", "anh ấy đang ăn" thật mềm mại tự nhiên', minutes: 12, tag: 'Thời gian hành động' },
  { day: 25, month: 1, week: 4, title: 'Việc đã làm xong & sự thay đổi với chữ 了', subtitle: 'Hiểu trọn 2 công dụng cốt lõi của 了 và tránh lỗi "没…了" kinh điển', minutes: 13, tag: 'Thời gian hành động' },
  { day: 26, month: 1, week: 4, title: 'Kể trải nghiệm từng làm với 过 (khác gì với 了?)', subtitle: 'Cách nói "tôi từng đi Trung Quốc", "tôi chưa từng ăn" cực chuẩn', minutes: 13, tag: 'Thời gian hành động' },
  { day: 27, month: 1, week: 4, title: 'Nhận xét cách làm với 得 & so sánh hơn với 比', subtitle: 'Cách khen "bạn nói rất tốt", so sánh "hôm nay lạnh hơn hôm qua" và cấm kỵ chữ 很', minutes: 14, tag: 'Nhận xét & So sánh' },
  { day: 28, month: 1, week: 4, title: 'Câu ghép 2 vế (因为…所以…, 虽然…但是…) & mua đồ', subtitle: 'Nối câu mạch lạc như người lớn và tự tin hỏi giá, mặc cả nhẹ khi mua sắm', minutes: 14, tag: 'Câu ghép & Giao tiếp' },
  { day: 29, month: 1, week: 4, title: 'Hỏi đường thực tế & vá các lỗi hay gặp Tháng 1', subtitle: 'Bộ câu hỏi đường khi đi chơi và rà soát dứt điểm những điểm dễ nhầm nhất', minutes: 14, tag: 'Giao tiếp & Ôn tập' },
  { day: 30, month: 1, week: 4, title: 'Hoàn thành Tháng 1 — Tổng kiểm tra 5 kỹ năng!', subtitle: 'Cột mốc 30 ngày: thử thách tổng hợp Nghe, Hiểu, Ghép câu, Viết chữ và Nói', minutes: 15, tag: 'Tốt nghiệp Tháng 1' },
  { day: 31, month: 2, week: 5, title: 'Trạng thái giữ nguyên với 着', subtitle: 'Phân biệt hành động đang làm (正在) và trạng thái đang giữ (V + 着)', minutes: 14, tag: 'Mẫu câu nâng cao' },
  { day: 32, month: 2, week: 5, title: 'Nhìn thấy, nghe thấy, nghe hiểu', subtitle: 'Chốt kết quả phần 1: phân biệt làm (看/听) và đạt kết quả (看见/听懂)', minutes: 14, tag: 'Mẫu câu nâng cao' },
  { day: 33, month: 2, week: 5, title: 'Làm xong, mua được, viết sai', subtitle: 'Chốt kết quả phần 2: 完 · 到 · 错 · 好 · 着(zháo)', minutes: 14, tag: 'Mẫu câu nâng cao' },
  { day: 34, month: 2, week: 5, title: 'Nói "làm nổi / không làm nổi"', subtitle: 'Chèn 得 hoặc 不 vào giữa: 看得懂 / 看不懂 · 吃得完 / 吃不完', minutes: 14, tag: 'Mẫu câu nâng cao' },
  { day: 35, month: 2, week: 5, title: 'Phân biệt sâu 能 / 会 / 可以 & viết 7–9 nét', subtitle: 'Chọn đúng động từ khả năng trong câu dài và căn tỉ lệ chữ 7–9 nét', minutes: 15, tag: 'Mẫu câu & Viết' },
  { day: 36, month: 2, week: 5, title: 'Luyện tai nghe âm khó & đổi dấu 3 tiếng', subtitle: 'Bắt chuẩn zh/z, ch/c, sh/s, j/q/x tốc độ thật & chuỗi 3 thanh 3 liền nhau', minutes: 14, tag: 'Nghe & Nói tự nhiên' },
  { day: 37, month: 2, week: 5, title: 'Tổng ôn Tuần 5: Trạng thái & Kết quả', subtitle: 'Ghép mạch toàn bộ Tuần 5: 着 · kết quả · 得/不 · 能/会/可以 & viết tự nhớ', minutes: 15, tag: 'Tổng ôn Tuần 5' },
  { day: 38, month: 2, week: 6, title: 'Hướng di chuyển: V + 来 và V + 去', subtitle: 'Chọn 来 hay 去 dựa vào vị trí của chính người đang nói', minutes: 13, tag: 'Mẫu câu nâng cao' },
  { day: 39, month: 2, week: 6, title: 'Hướng lên xuống & ghép động tác', subtitle: 'Dùng thuần thục 上来 / 下去 / 进来 / 出去 / 回来 và mẫu V + hướng', minutes: 14, tag: 'Mẫu câu nâng cao' },
  { day: 40, month: 2, week: 6, title: 'Câu chữ 把 phần 1: Xử lý đồ vật', subtitle: 'Đưa đồ vật lên trước để nói đặt, cất, ăn hết hay làm xong vật đó', minutes: 15, tag: 'Ngữ pháp trọng tâm' },
  { day: 41, month: 2, week: 6, title: 'Câu chữ 把 phần 2: 没把, 别把 & đời sống', subtitle: 'Đặt 没, 别, 想, 可以 đúng vị trí TRƯỚC 把 và luyện 4 động từ hay dùng nhất', minutes: 14, tag: 'Ngữ pháp trọng tâm' },
  { day: 42, month: 2, week: 6, title: 'Câu bị động với 被 (và 让 / 叫)', subtitle: 'Cách nói bị tác động trong tiếng Trung & điểm khác biệt lớn với tiếng Việt', minutes: 14, tag: 'Ngữ pháp trọng tâm' },
  { day: 43, month: 2, week: 6, title: 'Hội thoại: Nhờ giúp đỡ & gửi đồ với 把/被', subtitle: 'Ứng dụng 把 và 被 vào tình huống gửi bưu kiện, nhờ vả và xử lý sự cố', minutes: 14, tag: 'Giao tiếp thực tế' },
  { day: 44, month: 2, week: 6, title: 'Tổng ôn Tuần 6: Xu hướng, 把 & 被', subtitle: 'Kết hợp nhuần nhuyễn hướng di chuyển 来/去 với hai đại gia đình câu 把 và 被', minutes: 15, tag: 'Tổng ôn Tuần 6' },
  { day: 45, month: 2, week: 7, title: 'So sánh "không bằng": A 没有 B + tính từ', subtitle: 'Nửa chặng Tháng 2! Nói A không … bằng B mềm mại và chuẩn bản xứ', minutes: 14, tag: 'Mẫu câu nâng cao' },
  { day: 46, month: 2, week: 7, title: 'Tăng dần: 越来越 và 越 A 越 B', subtitle: 'Nói "càng ngày càng…" và "càng làm A thì càng B" thật tự nhiên', minutes: 14, tag: 'Mẫu câu nâng cao' },
  { day: 47, month: 2, week: 7, title: 'Khung nhấn mạnh 是 … 的', subtitle: 'Hỏi và nhấn mạnh KHI NÀO, Ở ĐÂU, BẰNG CÁCH NÀO của việc đã xảy ra', minutes: 14, tag: 'Ngữ pháp trọng tâm' },
  { day: 48, month: 2, week: 7, title: 'Làm việc trong bao lâu: V + 了 + thời lượng', subtitle: 'Cách nói "học 2 tháng rồi", "chờ 15 phút" và xử lý cụm có đồ vật theo sau', minutes: 14, tag: 'Mẫu câu nâng cao' },
  { day: 49, month: 2, week: 7, title: 'Số lần: 次 vs 遍 & làm mềm câu với 一下', subtitle: 'Phân biệt số lần chung (次), làm trọn từ đầu đến cuối (遍) và nói lịch sự (一下)', minutes: 14, tag: 'Mẫu câu nâng cao' },
  { day: 50, month: 2, week: 7, title: 'Khoảng cách & chỉ đường: 离 · 从…到… · 往', subtitle: 'Nói hai nơi cách nhau bao xa, đi từ A đến B và rẽ trái/phải/thẳng', minutes: 14, tag: 'Mẫu câu & Chỉ đường' },
  { day: 51, month: 2, week: 7, title: 'Tổng ôn Tuần 7: So sánh, Nhấn mạnh & Lộ trình', subtitle: 'Kết nối 5 mẫu câu đắt giá Tuần 7: 没有 · 越来越 · 是…的 · thời lượng · 离/从…到…', minutes: 15, tag: 'Tổng ôn Tuần 7' },
  { day: 52, month: 2, week: 8, title: 'Câu điều kiện: 如果…就… & 只要…就…', subtitle: 'Diễn đạt giả thiết "nếu… thì…" và điều kiện đủ "chỉ cần… là…"', minutes: 14, tag: 'Câu ghép mạch lạc' },
  { day: 53, month: 2, week: 8, title: 'Tăng tiến & loại trừ: 不但…而且… & 除了…以外', subtitle: 'Khen sâu sắc "không những… mà còn…" và phân biệt "ngoài… ra thì đều / còn"', minutes: 14, tag: 'Câu ghép mạch lạc' },
  { day: 54, month: 2, week: 8, title: 'Nói tự nhiên như bản xứ: 不是…吗？ & 一…就…', subtitle: 'Dùng câu hỏi nhấn nhẹ "chẳng phải… sao?" và phản xạ nối tiếp "hễ… là…"', minutes: 14, tag: 'Khẩu ngữ tự nhiên' },
  { day: 55, month: 2, week: 8, title: 'Giao tiếp 1: Đi ăn, gọi món & thanh toán', subtitle: 'Xử lý trọn vẹn bữa ăn tại quán: hỏi món đặc sản, chỉnh khẩu vị, đổi món và tính tiền', minutes: 14, tag: 'Giao tiếp thực tế' },
  { day: 56, month: 2, week: 8, title: 'Giao tiếp 2: Hỏi đường & đi taxi/tàu điện', subtitle: 'Hỏi lộ trình chi tiết, đi tàu điện chuyển tuyến và nói chuyện với tài xế taxi', minutes: 14, tag: 'Giao tiếp thực tế' },
  { day: 57, month: 2, week: 8, title: 'Giao tiếp 3: Hẹn lịch, từ chối khéo & khen ngợi', subtitle: 'Ứng xử tinh tế: rủ đi chơi, hẹn lại lịch khéo léo, khen tự nhiên và đáp lời khen', minutes: 14, tag: 'Giao tiếp thực tế' },
  { day: 58, month: 2, week: 8, title: 'Gõ cụm dài & ghép câu tốc độ phản xạ', subtitle: 'Bí quyết gõ tiếng Trung nhanh gấp 3 lần bằng cụm câu và trật tự thời gian–nơi chốn', minutes: 14, tag: 'Gõ chữ & Phản xạ' },
  { day: 59, month: 2, week: 8, title: 'Tổng ôn điểm hay nhầm Tháng 1 + Tháng 2', subtitle: 'Quét sạch 4 cái bẫy người Việt dễ vấp nhất trước buổi Tốt nghiệp Ngày 60', minutes: 15, tag: 'Tổng ôn 60 ngày' },
  { day: 60, month: 2, week: 8, title: 'Tốt Nghiệp 60 Ngày! Kiểm tra 5 kỹ năng', subtitle: 'Chặng cuối vinh quang: Phát âm · Nghe · Viết chữ % · Ghép câu nâng cao · Giao tiếp', minutes: 16, tag: 'Tốt nghiệp 60 ngày' },
];

export const WEEKLY_CHECKPOINT_SUMMARIES: readonly DeckSummaryItem[] = [
  { day: 201, month: 1, week: 1, title: 'Ôn chốt Tuần 1: Phát âm & Nét chữ', subtitle: 'Kiểm tra nhanh 4 dấu giọng, âm bật hơi, uốn lưỡi, vần mũi và thứ tự nét', minutes: 5, tag: 'Ôn chốt Tuần 1' },
  { day: 202, month: 1, week: 2, title: 'Ôn chốt Tuần 2: Đổi dấu & Câu cơ bản', subtitle: 'Kiểm tra đổi dấu 3+3 / 不 / 一, 是 vs 很, đảo ngược 的, lượng từ và đặt câu hỏi', minutes: 5, tag: 'Ôn chốt Tuần 2' },
  { day: 203, month: 1, week: 3, title: 'Ôn chốt Tuần 3: Hỏi, 不/没 & Vị trí', subtitle: 'Kiểm tra từ để hỏi tại chỗ, 不 vs 没, đoàn tàu thời gian–địa điểm và gõ phím v→ü', minutes: 5, tag: 'Ôn chốt Tuần 3' },
  { day: 204, month: 1, week: 4, title: 'Ôn chốt Tuần 4: Tổng chốt Tháng 1', subtitle: 'Kiểm tra 想/要/会, mốc 在/了/过, miêu tả 得, so sánh 比 và câu ghép 因为/虽然', minutes: 5, tag: 'Ôn chốt Tuần 4' },
  { day: 205, month: 2, week: 5, title: 'Ôn chốt Tuần 5: Trạng thái & Kết quả', subtitle: 'Kiểm tra nhanh V+着 vs 正在, 看见/听懂/做完, V+得/不+kết quả và 能/会/可以', minutes: 5, tag: 'Ôn chốt Tuần 5' },
  { day: 206, month: 2, week: 6, title: 'Ôn chốt Tuần 6: Xu hướng, 把 & 被', subtitle: 'Kiểm tra nhanh 来/去 lấy mình làm tâm, vị trí 没/别 trong 把 và bị động 被', minutes: 5, tag: 'Ôn chốt Tuần 6' },
  { day: 207, month: 2, week: 7, title: 'Ôn chốt Tuần 7: So sánh, 是…的 & Lộ trình', subtitle: 'Kiểm tra 没有, 越来越, khung 是…的, vị trí thời lượng/次/遍 và 离/从…到…/往', minutes: 5, tag: 'Ôn chốt Tuần 7' },
  { day: 208, month: 2, week: 8, title: 'Ôn chốt Tuần 8: Câu ghép & Thực chiến', subtitle: 'Kiểm tra 如果/只要…就…, 不但…而且…, 除了…以外, 不是…吗 và ứng xử đời sống', minutes: 5, tag: 'Ôn chốt Tuần 8' },
];

export const MONTH_CAPSTONE_SUMMARIES: readonly DeckSummaryItem[] = [
  { day: 209, month: 1, week: 9, title: 'Tổng kết Tháng 1 · Sẵn sàng giao tiếp cơ bản', subtitle: 'Chốt trọn 30 ngày đầu: dấu giọng, âm khó, 不/没, 了/过/在, 的, viết chữ 家 và tự giới thiệu', minutes: 7, tag: 'Tổng kết Tháng 1' },
  { day: 210, month: 2, week: 10, title: 'Tổng kết Tháng 2 · Tự tin nói chuyện hằng ngày', subtitle: 'Chốt trọn 60 ngày: câu 把, bị động 被, 比/越来越, 着, câu ghép, viết 把 và nói câu dài', minutes: 7, tag: 'Tổng kết Tháng 2' },
];
