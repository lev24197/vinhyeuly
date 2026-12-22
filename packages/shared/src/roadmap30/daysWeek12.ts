import type { DayPlan } from './types.js';

/**
 * Days 1–15 (Tuần 1: Khai Âm & Dựng Nét · Tuần 2: Biến Điệu, 16 Cặp Thanh & Khung Câu · Khởi động Tuần 3)
 * Textbook-grade Vietnamese theory + visual cues + audio examples + conceptual checks + hands-on practice.
 * STRICTLY ZERO vocabulary card-drilling tasks — 100% active skill building designed as an Anki Companion.
 */
export const DAYS_WEEK_1_2: readonly DayPlan[] = [
  // ==================== NGÀY 1 ====================
  {
    day: 1,
    week: 1,
    title: '6 Nguyên Âm Đơn, 4 Thanh Điệu (Chao 1–5) & 4 Nét Đầu Tiên',
    subtitle: 'Khởi động khẩu hình Pinyin gốc, định vị cao độ giọng và cầm bút viết 4 chữ số đầu tiên trên ô 米字格',
    estimatedMin: 20,
    focusPillars: ['Pinyin', 'Thanh điệu %', 'Viết nét %'],
    learningOutcomes: [
      'Phát âm chuẩn khẩu hình 6 nguyên âm đơn (a, o, e, i, u, ü), đặc biệt tách rạch ròi âm e (ưa/ơ) và âm tròn môi ü.',
      'Hiểu bản đồ cao độ Chao 1–5 để phân biệt và tự điều chỉnh 4 thanh điệu tiếng Trung (55 · 35 · 214 · 51) mà không bị trộn với dấu tiếng Việt.',
      'Kéo đúng hướng 4 nét gốc đầu tiên (Chấm 点, Ngang 横, Sổ 竖, Phẩy 撇) và viết cân đối 4 chữ 一, 二, 三, 十 trong ô 米字格.',
    ],
    theorySections: [
      {
        id: 'd01-sec1',
        title: '6 Nguyên Âm Đơn (a, o, e, i, u, ü) — Nền Tảng Của Mọi Vần Pinyin',
        badge: 'Âm học · Khẩu hình',
        summary:
          'Pinyin là hệ phiên âm giúp bạn đọc chuẩn chữ Hán ngay từ ngày đầu. Khác với chữ Quốc ngữ, 6 nguyên âm đơn tiếng Trung đòi hỏi giữ ổn định hình dáng môi và lưỡi từ đầu đến cuối âm — đặc biệt hai âm e và ü là nơi người Việt dễ đọc lệch nhất.',
        bullets: [
          'a (mở rộng miệng hết cỡ) và i (kéo khóe miệng như đang mỉm cười) rất gần tiếng Việt, nhưng hãy phát âm vang và dứt khoát hơn.',
          'o trong tiếng Trung luôn tròn môi gọn (nghe hơi có đệm nhẹ "uô" sau b/p/m/f như bō ≈ buô), không mở bẹt như "o" tiếng Việt.',
          'e khi đứng một mình hoặc sau g/k/h/d/t/z/zh đọc gần giống "ưa" pha "ơ" (lùi lưỡi nhẹ vào trong họng), TUYỆT ĐỐI không đọc thành "ê" hay "e" Việt.',
          'ü (u có hai chấm) là "âm ghép khẩu hình": giữ nguyên lưỡi ở vị trí đọc "i", sau đó chu tròn hai môi chặt như đang huýt sáo chữ "u" — không thả môi ra cho đến khi dứt âm!',
        ],
        table: {
          headers: ['Nguyên âm', 'Khẩu hình môi & lưỡi', 'Mốc gần tiếng Việt', 'Bẫy cần tránh'],
          rows: [
            ['a', 'Mở rộng hàm, lưỡi đặt thấp', 'a (mở vang)', 'Đừng khép miệng quá sớm'],
            ['o', 'Tròn môi gọn, lưỡi lùi sau', 'ô / uô tròn môi', 'Không đọc bẹt thành "o" Việt'],
            ['e', 'Môi thả tự nhiên, kéo lưỡi lùi sau', 'ưa / ơ mở họng', 'Không đọc thành "e" hay "ê"'],
            ['i', 'Mỉm cười dẹt môi, đầu lưỡi sát răng dưới', 'i (rõ, sáng)', 'Riêng sau z/c/s/zh/ch/sh sẽ đổi âm ở Ngày 4'],
            ['u', 'Chu môi tròn nhỏ, lùi cuống lưỡi', 'u (tròn gọn)', 'Giữ tròn môi đều tới cuối'],
            ['ü', 'Lưỡi ở vị trí "i" + môi chu chặt như "u"', 'Không có trong TV', 'Không thả môi thành "uy" hay "i"'],
          ],
        },
        examples: [
          { hanzi: '一', pinyin: 'yī', gloss: 'Số 1 — âm i cười dẹt môi, thanh 1 cao phẳng', speakText: '一', practiceChar: '一' },
          { hanzi: '五', pinyin: 'wǔ', gloss: 'Số 5 — âm u chu tròn môi, thanh 3 trầm', speakText: '五', practiceChar: '五' },
          { hanzi: '女', pinyin: 'nǚ', gloss: 'Nữ — giữ chặt môi tròn ü, KHÔNG trượt sang uy', speakText: '女', practiceChar: '女' },
          { hanzi: '喝', pinyin: 'hē', gloss: 'Uống — âm e đọc gần "ưa/ơ" mở họng', speakText: '喝', practiceChar: '喝' },
        ],
      },
      {
        id: 'd01-sec2',
        title: '4+1 Thanh Điệu Theo Thang Cao Độ Chao (1 = Thấp Nhất · 5 = Cao Nhất)',
        badge: 'Thanh điệu · Chao 1–5',
        summary:
          'Tiếng Trung là ngôn ngữ thanh điệu giống tiếng Việt: đổi thanh điệu là đổi hẳn nghĩa (mā = mẹ, mǎ = ngựa, mà = mắng). Học theo đường cong cao độ Chao 1–5 giúp bạn kiểm soát giọng chuẩn bằng tai và bằng biểu đồ micro thay vì đoán mò theo dấu tiếng Việt.',
        visualId: 'tone-chao-5',
        visualCaption: 'Biểu đồ 4 thanh điệu tiếng Trung trên thang 5 mức cao độ của nhà ngôn ngữ học Triệu Nguyên Nhiệm (Chao).',
        bullets: [
          'Thanh 1 (55 · ngang cao): Bắt đầu ở mức 5 (cao nhất giọng tự nhiên của bạn) và giữ thẳng tắp như một nốt đàn piano ngân đều. Cao hơn thanh ngang tiếng Việt khoảng nửa quãng!',
          'Thanh 2 (35 · đi lên): Bắt đầu từ giữa giọng (mức 3) rồi vút mượt lên đỉnh (mức 5), cảm giác như đang hỏi ngắn "Hả?" bằng giọng nhẹ nhàng, không gắt.',
          'Thanh 3 (214 · trầm thấp): Rơi xuống tận đáy giọng (mức 1 — hơi trầm rè nhẹ ở cổ) rồi mới nhích lên 4 khi đứng một mình hoặc cuối câu. Điểm nhận diện cốt lõi là ĐỘ TRẦM chứ không phải độ cong.',
          'Thanh 4 (51 · rơi dứt khoát): Đứng ngay trên đỉnh cao (mức 5) rồi thả rơi nhanh, gọn, mạnh xuống đáy (mức 1) — ngắn và dứt khoát hơn nhiều so với dấu huyền tiếng Việt.',
          'Thanh nhẹ (không dấu, ví dụ 吗 ma): Đọc nhẹ, ngắn khoảng nửa nhịp và nương cao độ theo âm tiết đứng trước.',
        ],
        table: {
          headers: ['Thanh', 'Ký hiệu', 'Mã Chao', 'Đường giọng', 'Sai lầm phổ biến của người Việt'],
          rows: [
            ['Thanh 1', 'mā', '55', 'Cao & phẳng tắp', 'Đọc thấp như thanh ngang Việt hoặc bị tụt đuôi'],
            ['Thanh 2', 'má', '35', 'Lên mượt từ giữa', 'Đọc gắt như dấu sắc hoặc hạ thấp trước khi lên'],
            ['Thanh 3', 'mǎ', '214', 'Trầm sâu xuống đáy', 'Đọc quá cao như dấu hỏi miền Bắc nên lẫn với T2'],
            ['Thanh 4', 'mà', '51', 'Rơi nhanh, gọn, mạnh', 'Kéo lê trầm buồn như dấu huyền'],
          ],
        },
        examples: [
          { hanzi: '妈', pinyin: 'mā', gloss: 'Mẹ — Thanh 1 (55) cao phẳng đều', speakText: '妈', practiceChar: '妈' },
          { hanzi: '麻', pinyin: 'má', gloss: 'Tê / cây gai — Thanh 2 (35) đi lên mượt', speakText: '麻' },
          { hanzi: '马', pinyin: 'mǎ', gloss: 'Con ngựa — Thanh 3 (214) trầm sâu đáy giọng', speakText: '马' },
          { hanzi: '骂', pinyin: 'mà', gloss: 'Mắng — Thanh 4 (51) rơi nhanh dứt khoát', speakText: '骂' },
        ],
      },
      {
        id: 'd01-sec3',
        title: '4 Nét Gốc Đầu Tiên (点 横 竖 撇) & Cách Căn Tâm Ô 米字格',
        badge: 'Viết chữ · Ô Mễ Tự Cách',
        summary:
          'Mọi chữ Hán dù trông phức tạp đến đâu đều được lắp ghép từ chỉ 8 nét cơ bản. Hôm nay bạn làm chủ 4 nét gốc đầu tiên và học cách đọc các đường trục chữ thập + đường chéo của ô 米字格 (Mễ Tự Cách) để nét chữ tự động cân đối.',
        visualId: 'strokes-8-yong',
        visualCaption: 'Nhận diện 4 nét mở đầu: Chấm (点), Ngang (横), Sổ (竖), Phẩy (撇) cùng cấu trúc ô căn trục 米字格.',
        bullets: [
          'Nét Ngang (横 héng): Luôn kéo từ TRÁI sang PHẢI, hơi chếch lên rất nhẹ (2–3 độ) cho dáng chữ khỏe, không kéo chúc xuống.',
          'Nét Sổ (竖 shù): Luôn kéo từ TRÊN xuống DƯỚI thẳng theo đường trục đứng giữa ô 米字格.',
          'Nét Phẩy (撇 piě): Bắt đầu chắc tay ở góc trên-phải rồi vuốt cong mềm, thon nhọn dần về góc dưới-trái.',
          'Nét Chấm (点 diǎn): Không chấm một dấu tròn tại chỗ! Đặt đầu bút nhẹ rồi ấn nghiêng ngắn xuống phải như hình giọt nước.',
          'Mẹo tỉ lệ chữ số: Ở chữ 二 (2), nét trên ngắn, nét dưới dài; ở chữ 三 (3), nét giữa ngắn nhất và nét đáy dài nhất để tạo thế chân kiềng vững chắc.',
        ],
        examples: [
          { hanzi: '一', pinyin: 'yī', gloss: '1 nét Ngang nằm ngay trục ngang giữa ô', speakText: '一', practiceChar: '一' },
          { hanzi: '二', pinyin: 'èr', gloss: '2 nét Ngang: trên ngắn, dưới dài', speakText: '二', practiceChar: '二' },
          { hanzi: '三', pinyin: 'sān', gloss: '3 nét Ngang: nét giữa ngắn nhất, đáy dài nhất', speakText: '三', practiceChar: '三' },
          { hanzi: '十', pinyin: 'shí', gloss: 'Ngang trước → Sổ thẳng trục giữa sau', speakText: '十', practiceChar: '十' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd01-q1',
        question: 'Để phát âm đúng nguyên âm "ü" (trong chữ 女 nǚ) mà không bị trượt sang "uy", khẩu hình chuẩn là gì?',
        options: [
          'Mở rộng miệng như "a" rồi khép dần thành "u".',
          'Giữ nguyên lưỡi ở vị trí đọc "i", đồng thời chu tròn chặt môi như "u" suốt cả âm.',
          'Đọc nhanh hai âm "u" và "i" nối tiếp nhau thành "uy".',
        ],
        correctIndex: 1,
        explanation:
          'Chính xác! "ü" là một nguyên âm đơn có khẩu hình kép: lưỡi ở vị trí "i" (nâng cao phía trước) còn môi chu tròn chặt như "u" và giữ cố định tới khi hết hơi.',
      },
      {
        id: 'd01-q2',
        question: 'Sự khác biệt quan trọng nhất giữa Thanh 4 tiếng Trung (51, ví dụ mà) và dấu huyền tiếng Việt là gì?',
        options: [
          'Thanh 4 bắt đầu từ đỉnh cao nhất (mức 5) rồi rơi nhanh, dứt khoát và gọn; không kéo lê thấp đều như dấu huyền.',
          'Thanh 4 đọc kéo dài gấp đôi dấu huyền và ngân ở cuối.',
          'Thanh 4 hoàn toàn giống dấu huyền tiếng Việt, chỉ đọc to hơn.',
        ],
        correctIndex: 0,
        explanation:
          'Rất chuẩn! Người Việt đọc Thanh 4 hay bị "trầm và dài" giống dấu huyền. Hãy bắt đầu thật cao (mức 5) rồi thả rơi gọn một nhát xuống đáy (mức 1).',
      },
    ],
    practiceIntro:
      'Bạn đã nắm khẩu hình 6 nguyên âm, bản đồ Chao 1–5 và hướng kéo 4 nét gốc! Bây giờ hãy mở micro đo cao độ thực tế và kéo tay viết 4 chữ đầu tiên trên khung 米字格.',
    tasks: [
      {
        id: 'd01-t1',
        title: 'Nghe & mô phỏng khẩu hình 6 nguyên âm đơn (a o e i u ü)',
        detail: 'Mở Bảng Pinyin, bấm nghe từng nguyên âm đơn ở cả tốc độ 1.0x và 0.65x; chú ý soi gương giữ tròn môi khi đọc "ü" và mở họng khi đọc "e".',
        passCriteria: 'Nghe & lặp lại tròn khẩu hình đủ 6 nguyên âm đơn, tách rõ e ≠ ê và ü ≠ uy',
        targetTab: 'pronunciation',
        targetSubTab: 'pinyin',
        durationMin: 5,
        skillTag: 'Pinyin',
      },
      {
        id: 'd01-t2',
        title: 'Đo cao độ micro 4 thanh đơn (mā, má, mǎ, mà)',
        detail: 'Vào Phòng Thanh Điệu %, quan sát đường cong mục tiêu Chao 55 / 35 / 214 / 51 rồi ghi âm lần lượt cả 4 thanh trên âm tiết "ma".',
        passCriteria: 'Đạt ≥ 75% điểm khớp cao độ ở cả 4 thanh đơn trên âm "ma"',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 7,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd01-t3',
        title: 'Tập viết 4 chữ nền tảng nét Ngang & Sổ (一 二 三 十)',
        detail: 'Vào Phòng Viết, xem hoạt ảnh hướng kéo của từng nét rồi luyện Tô mờ và Tự viết lần lượt 一, 二, 三, 十 trên lưới 米字格.',
        passCriteria: 'Hoàn thành 4 chữ 一 二 三 十, đạt ≥ 80% ở chế độ Gợi ý hoặc Tự viết',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '一',
        durationMin: 8,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Thanh 1 tiếng Trung (55) cao và phẳng hẳn hơn thanh ngang tiếng Việt — đừng để giọng rơi xuống cuối âm. Còn Thanh 4 (51) rơi từ đỉnh cao rất dứt khoát và gọn, tuyệt đối không kéo lê như dấu huyền.',
    ankiPairingNote:
      'Trên Anki hôm nay bạn chỉ cần ôn thẻ đến hạn bình thường; khi gặp các chữ số 一, 二, 三, 十 hoặc chữ có âm "ü" (như 女), hãy kiểm tra nhanh khẩu hình và thứ tự nét ngay trong đầu.',
  },

  // ==================== NGÀY 2 ====================
  {
    day: 2,
    week: 1,
    title: 'Thanh Mẫu Môi (b p m f), Đầu Lưỡi (d t n l) & 4 Nét Sau + Chữ 永',
    subtitle: 'Phá tan bẫy bật hơi của người Việt bằng bài test tờ giấy và hoàn thiện 8 nét thư pháp 永字八法',
    estimatedMin: 22,
    focusPillars: ['Pinyin', 'Viết nét %'],
    learningOutcomes: [
      'Phân biệt dứt khoát cơ chế KHÔNG bật hơi (b, d) vs BẬT HƠI mạnh (p, t) — sửa triệt để thói quen đọc "b" rung cổ và "d" thành "đ" của người Việt.',
      'Nhận diện đúng hướng kéo 4 nét gốc còn lại (Mác 捺, Hất 提, Gập 折, Móc 钩) và không bao giờ nhấc bút tách đôi nét Gập (折).',
      'Viết trọn vẹn chữ mẫu 永 (Vĩnh — 5 nét hội tụ 8 thế bút cổ điển) với tỉ lệ cân đối trên ô 米字格.',
    ],
    theorySections: [
      {
        id: 'd02-sec1',
        title: 'Bẫy Bật Hơi Sống Còn: Nhóm Môi (b p m f) & Đầu Lưỡi Giữa (d t n l)',
        badge: 'Âm học · Bật hơi',
        summary:
          'Đây là quy luật quan trọng nhất của toàn bộ hệ phụ âm Pinyin: tiếng Trung KHÔNG phân biệt rung cổ vs không rung cổ như tiếng Việt/Anh, mà phân biệt KHÔNG BẬT HƠI (khép hơi gọn) vs BẬT HƠI MẠNH (thổi tung luồng gió). Vì ký hiệu viết là b và d, 90% người Việt mới học đọc nhầm sang "b" và "đ" tiếng Việt!',
        visualId: 'mouth-aspiration',
        visualCaption: 'Bài test tờ giấy mỏng trước miệng: b / d giữ tờ giấy đứng yên, còn p / t thổi bật luồng hơi làm giấy bay rõ rệt.',
        bullets: [
          'Cách thử chuẩn 100%: Giơ một tờ giấy ăn mỏng (hoặc lòng bàn tay) cách môi khoảng 3 cm. Khi đọc bā / dā, tờ giấy HẦU NHƯ ĐỨNG YÊN; khi đọc pā / tā, luồng gió phải thổi giấy bay bạt về trước!',
          'b (không bật hơi): Mím hai môi rồi mở nhẹ, KHÔNG rung dây thanh quản như "ba" tiếng Việt — âm nghe rất giống chữ "p" nhẹ không gió (như "pin" tiếng Việt).',
          'p (bật hơi mạnh): Nén hơi sau hai môi rồi bật mạnh một luồng gió lớn ra ngoài (như "ph" không cắn môi, hoặc "p" bật gió cực mạnh).',
          'd (không bật hơi): Đặt đầu lưỡi chạm lợi trên rồi thả nhẹ — âm nghe giống hệt chữ "t" không gió trong tiếng Việt ("ta, tô"), TUYỆT ĐỐI KHÔNG đọc thành "đ" hay "d/gi"!',
          't (bật hơi mạnh): Cùng vị trí lưỡi như d nhưng thổi mạnh luồng hơi ra ngoài — gần giống chữ "th" tiếng Việt nhưng gọn và bật gió mạnh hơn.',
          'm, f, n, l đọc gần như m, ph (răng trên chạm nhẹ môi dưới), n, l tiếng Việt.',
        ],
        table: {
          headers: ['Cặp âm', 'Không bật hơi (giấy đứng yên)', 'Bật hơi mạnh (giấy bay)', 'Bẫy người Việt hay mắc'],
          rows: [
            ['Môi: b vs p', 'b ≈ "p" nhẹ không gió (爸 bà)', 'p ≈ "p" thổi gió mạnh (怕 pà)', 'Đọc b rung cổ như "ba" Việt'],
            ['Môi khác: m, f', 'm ≈ m Việt (妈 mā)', 'f ≈ ph Việt (发 fā)', 'Đọc f lỏng môi quá thành "h"'],
            ['Đầu lưỡi: d vs t', 'd ≈ "t" tiếng Việt (大 dà)', 't ≈ "th" bật gió mạnh (他 tā)', 'Đọc d thành "đ" hoặc "d/gi"!'],
            ['Đầu lưỡi: n, l', 'n ≈ n mũi (你 nǐ)', 'l ≈ l cạnh lưỡi (来 lái)', 'Người miền Bắc hay lẫn l/n'],
          ],
        },
        examples: [
          { hanzi: '爸', pinyin: 'bà', gloss: 'Bố — b không bật hơi, giấy đứng yên, thanh 4 dứt khoát', speakText: '爸', practiceChar: '爸' },
          { hanzi: '大', pinyin: 'dà', gloss: 'To/lớn — d đọc như "t" Việt (≈ ta thanh 4), KHÔNG đọc "đa"!', speakText: '大', practiceChar: '大' },
          { hanzi: '他', pinyin: 'tā', gloss: 'Anh ấy — t bật gió mạnh như "th", giấy bay rõ rệt', speakText: '他', practiceChar: '他' },
          { hanzi: '朋', pinyin: 'péng', gloss: 'Bạn bè — p bật gió mạnh ở hai môi, thanh 2 đi lên', speakText: '朋', practiceChar: '朋' },
        ],
      },
      {
        id: 'd02-sec2',
        title: '4 Nét Gốc Còn Lại (捺 提 折 钩) & Bí Mật Chữ Mẫu 永 (永字八法)',
        badge: 'Thư pháp · 8 Nét',
        summary:
          'Hôm nay bạn hoàn thiện nốt 4 nét gốc còn lại để đủ bộ 8 nét thư pháp kinh điển (永字八法 — Tám phép bút trong chữ Vĩnh 永). Nắm chắc hai nguyên tắc "Gập không nhấc bút" và "Hất ngược lên phải" sẽ giúp bạn không bao giờ bị trừ điểm số nét khi viết các chữ phức tạp về sau.',
        visualId: 'strokes-8-yong',
        visualCaption: 'Giải phẫu 5 nét viết tạo nên chữ 永 (Vĩnh), nơi hội tụ trọn vẹn cả 8 thế chuyển bút cơ bản của chữ Hán.',
        bullets: [
          'Nét Mác (捺 nà): Kéo từ trên-trái xuống dưới-phải, càng xuống dưới càng nhấn đậm dần rồi kéo nhẹ chân ngang ra ngoài (như chiếc thuyền nhỏ ở cuối chữ 人, 大).',
          'Nét Hất (提 tí): Khác hoàn toàn nét Phẩy! Bắt đầu nhấn ở góc DƯỚI-TRÁI rồi hất nhanh, nhọn đầu chếch lên TRÊN-PHẢI (xuất hiện ở bộ 氵, 扌 và phần trái chữ 永).',
          'Nét Gập (折 zhé): Quy tắc vàng KHÔNG NHẤC BÚT! Khi gặp góc vuông (như nét 2 của 口, 日 hay chữ 永), tạm dừng một nhịp nhỏ ở góc rồi đổi hướng kéo tiếp trong CÙNG 1 NÉT LIỀN.',
          'Nét Móc (钩 gōu): Kéo hết thân nét chính, dừng gọn rồi bật nhẹ cổ tay tạo mũi móc ngắn sắc nét (như trục giữa chữ 小, 水, 永).',
          'Chữ 永 (yǒng — vĩnh cửu) chỉ có 5 nét kéo liền (1. Chấm đỉnh → 2. Ngang Gập Sổ Móc → 3. Ngang Phẩy trái → 4. Phẩy ngắn phải → 5. Mác dài) nhưng rèn đủ cả 8 kỹ thuật cầm bút!',
        ],
        table: {
          headers: ['Nét', 'Pinyin · Tên Việt', 'Hướng kéo chuẩn', 'Lỗi cần tránh'],
          rows: [
            ['捺', 'nà · Nét Mác', 'Trên-trái → Dưới-phải, có chân ngang', 'Kéo thẳng đuột mất chân mác'],
            ['提', 'tí · Nét Hất', 'Dưới-trái → Trên-phải (hất nhanh)', 'Kéo ngược từ trên xuống thành Phẩy'],
            ['折', 'zhé · Nét Gập', 'Dừng nhẹ ở góc, chuyển hướng 1 nét liền', 'Nhấc bút tách thành 2 nét rời (sai số nét!)'],
            ['钩', 'gōu · Nét Móc', 'Dừng cuối thân rồi bật móc gọn', 'Móc quá dài hoặc sai chiều móc'],
          ],
        },
        examples: [
          { hanzi: '永', pinyin: 'yǒng', gloss: 'Vĩnh cửu — 5 nét liền hội tụ trọn bộ 8 thế bút gốc', speakText: '永', practiceChar: '永' },
          { hanzi: '人', pinyin: 'rén', gloss: 'Người — luyện ghép Phẩy (trái) + Mác (phải)', speakText: '人', practiceChar: '人' },
          { hanzi: '小', pinyin: 'xiǎo', gloss: 'Nhỏ — luyện trục Sổ Móc (亅) đứng thẳng ở giữa', speakText: '小', practiceChar: '小' },
          { hanzi: '口', pinyin: 'kǒu', gloss: 'Miệng — nét số 2 là Ngang Gập (横折) viết 1 nét liền', speakText: '口', practiceChar: '口' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd02-q1',
        question: 'Khi người bản xứ đọc chữ 大 (dà — to lớn) trước một tờ giấy mỏng, âm đầu "d" nghe giống âm nào và tờ giấy ra sao?',
        options: [
          'Nghe giống chữ "đ" tiếng Việt và tờ giấy rung rất mạnh.',
          'Nghe gần như chữ "t" không gió của tiếng Việt, tờ giấy hầu như đứng yên.',
          'Nghe giống chữ "th" tiếng Việt và luồng gió thổi tờ giấy bay mạnh.',
        ],
        correctIndex: 1,
        explanation:
          'Chính xác! Trong Pinyin, "d" là phụ âm đầu lưỡi KHÔNG bật hơi (tờ giấy đứng yên, nghe rất gần âm "t" tiếng Việt), còn "t" mới là âm bật hơi mạnh như "th"!',
      },
      {
        id: 'd02-q2',
        question: 'Chữ 口 (kǒu — miệng) gồm mấy nét chuẩn theo quy tắc nét Gập (折)?',
        options: [
          '3 nét: Sổ trái (丨) → Ngang Gập liền 1 nét (┐) → Ngang đóng đáy (一).',
          '4 nét: Sổ trái → Ngang trên → Sổ phải tách rời → Ngang đáy.',
          '2 nét: Vẽ tròn một khung vuông rồi gạch đáy.',
        ],
        correctIndex: 0,
        explanation:
          'Quá chuẩn! Góc trên-phải của chữ 口 là nét ghép Ngang Gập (横折) kéo liền 1 nét không nhấc bút, nên chữ 口 chỉ có đúng 3 nét.',
      },
    ],
    practiceIntro:
      'Hãy lấy một mẩu giấy nhỏ hoặc đặt lòng bàn tay trước miệng để kiểm tra độ bật hơi p/t, sau đó hoàn thiện 4 nét sau và thử thách chữ mẫu 永!',
    tasks: [
      {
        id: 'd02-t1',
        title: 'Luyện khẩu hình nhóm môi b p m f & đầu lưỡi d t n l',
        detail: 'Mở Bảng Pinyin, bấm nghe luân phiên các cặp b/p và d/t; dùng lòng bàn tay cách miệng 3 cm kiểm tra b/d không có gió, p/t có luồng gió đập rõ.',
        passCriteria: 'Đọc phân biệt rõ luồng gió ở cả 2 cặp b/p và d/t, không đọc d thành "đ"',
        targetTab: 'pronunciation',
        targetSubTab: 'pinyin',
        durationMin: 6,
        skillTag: 'Pinyin',
      },
      {
        id: 'd02-t2',
        title: 'Học & tô thử 4 nét sau (捺 提 折 钩) trong mục 8 Nét Cơ Bản',
        detail: 'Mở Phòng Viết → 8 Nét Cơ Bản, xem kỹ hoạt ảnh đường bút của Mác (捺), Hất (提), Gập (折) và Móc (钩) cùng nét ghép 横折.',
        passCriteria: 'Nắm đúng chiều kéo 4 nét sau, viết nét Gập (折) liền 1 nét không ngắt',
        targetTab: 'writing',
        targetSubTab: 'strokes',
        durationMin: 6,
        skillTag: 'Viết nét %',
      },
      {
        id: 'd02-t3',
        title: 'Tập viết chấm điểm % chữ mẫu 永 (Vĩnh — 8 thế bút)',
        detail: 'Chuyển sang tab Luyện Viết Chữ 永, hoàn thành chế độ Tô mờ rồi thử chế độ Tự viết để cảm nhận nhịp Chấm → Ngang Gập Móc → Hất Phẩy → Phẩy Mác.',
        passCriteria: 'Viết đúng thứ tự 5 nét chữ 永 và đạt ≥ 75% ở chế độ Gợi ý hoặc Tự viết',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '永',
        durationMin: 10,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Ghi nhớ cặp chuyển đổi thần kỳ cho người Việt: b Pinyin ≈ p nhẹ, p Pinyin ≈ p bật gió; d Pinyin ≈ t Việt, t Pinyin ≈ th bật gió! Mất 5 phút tập bằng tờ giấy hôm nay sẽ giúp giọng bạn nghe "bản xứ" ngay lập tức.',
    ankiPairingNote:
      'Khi ôn Anki gặp chữ 爸 (bà), 大 (dà), 他 (tā), 朋友 (péngyou), hãy đọc to 2 lần kèm kiểm tra luồng gió trước môi để khóa chặt phản xạ bật hơi.',
  },

  // ==================== NGÀY 3 ====================
  {
    day: 3,
    week: 1,
    title: 'Nhóm Cuống Lưỡi (g k h), Mặt Lưỡi (j q x + Quy Tắc ü) & Bút Thuận 1–4',
    subtitle: 'Giải mã quy tắc vàng j q x + ü bỏ hai chấm và 4 quy tắc thứ tự nét nền tảng nhất',
    estimatedMin: 22,
    focusPillars: ['Pinyin', 'Viết nét %'],
    learningOutcomes: [
      'Phát âm chuẩn nhóm cuống lưỡi g / k / h (phân biệt g không rung cổ vs k bật gió mạnh và h xát nhẹ cuống họng).',
      'Làm chủ bộ ba mặt lưỡi j / q / x và quy tắc chính tả bắt buộc: ju, qu, xu, yu bỏ 2 dấu chấm trên giấy nhưng miệng VẪN phải chu môi đọc "ü".',
      'Áp dụng thành thạo 4 quy tắc bút thuận đầu tiên (Ngang→Sổ, Phẩy→Mác, Trên→Dưới, Trái→Phải) khi viết chữ đối xứng và chữ ghép.',
    ],
    theorySections: [
      {
        id: 'd03-sec1',
        title: 'Nhóm Cuống Lưỡi (g, k, h) — Tiếp Tục Quy Luật Không Bật Hơi vs Bật Hơi',
        badge: 'Âm học · Cuống lưỡi',
        summary:
          'Nhóm g, k, h được tạo ra bằng cách nâng phần cuống lưỡi lên chạm vòm mềm ở sâu trong miệng. Cũng giống b/p và d/t, điểm mấu chốt của cặp g/k nằm ở luồng hơi chứ không phải rung cổ.',
        bullets: [
          'g (không bật hơi): Nghe gần hệt chữ "c / k" trong tiếng Việt ("ca, cô"), KHÔNG đọc rung cổ thành "gà, gỗ" tiếng Việt!',
          'k (bật hơi mạnh): Cùng điểm chạm như g nhưng nén hơi và bật luồng gió mạnh ra ngoài — gần như "kh" bật sắc nét, đẩy bay tờ giấy trước miệng.',
          'h (âm xát cuống lưỡi): Đặt cuống lưỡi sát vòm mềm tạo khe hẹp rồi đẩy hơi nhẹ qua khe — nghe hơi có tiếng xát giữa "h" và "kh" nhẹ của tiếng Việt (như 喝 hē, 好 hǎo).',
        ],
        table: {
          headers: ['Thanh mẫu', 'Cơ chế luồng hơi', 'Mốc gần tiếng Việt', 'Ví dụ chuẩn'],
          rows: [
            ['g', 'Cuống lưỡi chạm, KHÔNG bật hơi', 'c / k Việt (không rung cổ)', '哥 gē (anh trai) · 个 gè'],
            ['k', 'Cuống lưỡi chạm, BẬT HƠI mạnh', 'kh bật gió sắc gọn', '看 kàn (xem) · 口 kǒu'],
            ['h', 'Khe hẹp cuống lưỡi, hơi xát nhẹ', 'h pha kh nhẹ ở họng', '喝 hē (uống) · 好 hǎo'],
          ],
        },
        examples: [
          { hanzi: '哥', pinyin: 'gē', gloss: 'Anh trai — g đọc như "c" Việt + e (ưa/ơ), thanh 1 cao phẳng', speakText: '哥', practiceChar: '哥' },
          { hanzi: '看', pinyin: 'kàn', gloss: 'Xem/đọc — k bật gió mạnh từ cuống lưỡi, thanh 4 dứt khoát', speakText: '看', practiceChar: '看' },
          { hanzi: '喝', pinyin: 'hē', gloss: 'Uống — h có tiếng xát nhẹ ấm ở cuống họng', speakText: '喝', practiceChar: '喝' },
          { hanzi: '好', pinyin: 'hǎo', gloss: 'Tốt/khỏe — kết hợp h xát nhẹ + vần ao tròn miệng', speakText: '好', practiceChar: '好' },
        ],
      },
      {
        id: 'd03-sec2',
        title: 'Bộ Ba Mặt Lưỡi (j, q, x) & Quy Tắc Vàng "ü Bỏ Hai Chấm"',
        badge: 'Bẫy chính tả Pinyin',
        summary:
          'Ba âm j, q, x được phát âm bằng mặt lưỡi phẳng áp lên vòm cứng phía trước, đầu lưỡi tì nhẹ sau hàm răng dưới và khóe miệng hơi mỉm cười. Đặc biệt, j, q, x CHỈ đi được với vần i và vần ü — không bao giờ đi với u thường!',
        visualId: 'mouth-u-umlaut',
        visualCaption: 'Vì j, q, x, y không bao giờ ghép với u thường, Pinyin lược bỏ 2 dấu chấm trên mặt chữ (ju, qu, xu, yu) nhưng khẩu hình VẪN giữ nguyên môi tròn "ü".',
        bullets: [
          'j (không bật hơi): Mặt lưỡi áp nhẹ rồi mở ra, gần giống "ch" cười nhẹ của tiếng Việt, KHÔNG có gió bật (家 jiā, 几 jǐ).',
          'q (bật hơi mạnh): Cùng vị trí lưỡi như j nhưng bật luồng gió cực mạnh qua khe cười dẹt môi (去 qù, 七 qī) — hoàn toàn KHÔNG đọc là "qu" tiếng Việt!',
          'x (âm xát): Mặt lưỡi nâng tạo khe hẹp, xì luồng hơi mảnh nhẹ như "x" cười (学 xué, 小 xiǎo).',
          'QUY TẮC VÀNG BỎ CHẤM ü: Sau j, q, x, y, chữ "ü" được viết gọn thành "u" (ju, qu, xu, yu, jue, que, xue, yue) nhưng PHÁT ÂM 100% LÀ "ü" chu môi! Chỉ sau n và l mới phải giữ 2 dấu chấm (nǚ, lǜ) để phân biệt với nu, lu.',
        ],
        table: {
          headers: ['Viết Pinyin', 'Âm đọc thật', 'Chữ mẫu', 'Ghi chú sống còn'],
          rows: [
            ['ju / qu / xu', 'jü / qü / xü', '去 qù (đi) · 需 xū', 'LUÔN chu môi đọc ü, cấm đọc "cu/xu"!'],
            ['jue / que / xue', 'jüe / qüe / xüe', '学 xué (học) · 觉 jué', 'Chu môi ü rồi mở mượt sang ê'],
            ['yu / yue / yuan', 'ü / üe / üan', '月 yuè (tháng) · 远 yuǎn', 'y đứng trước ü cũng bỏ 2 chấm'],
            ['nü / lü', 'nü / lü (giữ chấm!)', '女 nǚ (nữ) · 绿 lǜ (xanh lá)', 'Phải giữ chấm vì n/l có cả nu/lu!'],
          ],
        },
        examples: [
          { hanzi: '去', pinyin: 'qù', gloss: 'Đi — q bật gió + ü chu môi (KHÔNG đọc "cu" hay "qu"!)', speakText: '去', practiceChar: '去' },
          { hanzi: '学', pinyin: 'xué', gloss: 'Học — x cười nhẹ + üe (tròn môi sang ê), thanh 2 đi lên', speakText: '学', practiceChar: '学' },
          { hanzi: '七', pinyin: 'qī', gloss: 'Số 7 — q bật hơi mạnh + i cười dẹt, thanh 1 cao phẳng', speakText: '七', practiceChar: '七' },
          { hanzi: '绿', pinyin: 'lǜ', gloss: 'Màu xanh lá — sau l bắt buộc giữ dấu hai chấm ü', speakText: '绿', practiceChar: '绿' },
        ],
      },
      {
        id: 'd03-sec3',
        title: '4 Quy Tắc Bút Thuận Nền Tảng Đầu Tiên (先横后竖 · 先撇后捺 · 从上到下 · 从左到右)',
        badge: 'Bút thuận 1–4',
        summary:
          'Tại sao không được viết chữ Hán theo kiểu "vẽ đại cho giống hình"? Bởi vì thứ tự nét chuẩn giúp tay di chuyển ngắn nhất, chữ viết nhanh vẫn đẹp cân đối, và giúp các bộ nhận diện nét viết tay (điện thoại, từ điển, chấm điểm %) hiểu đúng chữ của bạn.',
        visualId: 'stroke-rules-7',
        visualCaption: '4 quy tắc bút thuận đầu tiên chi phối hơn 70% chuyển động tay trong mọi chữ Hán cơ bản.',
        bullets: [
          'Quy tắc 1 — Ngang trước, Sổ sau (先横后竖): Khi nét ngang và nét sổ cắt nhau, luôn kéo ngang 一 trước rồi mới sổ 丨 cắt qua (十, 干).',
          'Quy tắc 2 — Phẩy trước, Mác sau (先撇后捺): Với hai nét xiên đối xứng trái–phải, luôn vuốt Phẩy 丿 bên trái trước rồi mới kéo Mác 捺 bên phải (人, 八, 大).',
          'Quy tắc 3 — Trên trước, Dưới sau (从上到下): Các tầng nét xếp chồng theo chiều dọc luôn viết lần lượt từ đỉnh xuống đáy (三, 立).',
          'Quy tắc 4 — Trái trước, Phải sau (从左到右): Chữ chia cột ngang thì hoàn thành trọn bộ phận bên trái rồi mới sang bên phải (川, 好).',
        ],
        examples: [
          { hanzi: '十', pinyin: 'shí', gloss: 'Quy tắc 1: Ngang trước (1) → Sổ sau (2)', speakText: '十', practiceChar: '十' },
          { hanzi: '八', pinyin: 'bā', gloss: 'Quy tắc 2: Phẩy trái trước (1) → Mác phải sau (2)', speakText: '八', practiceChar: '八' },
          { hanzi: '大', pinyin: 'dà', gloss: 'Kết hợp Quy tắc 1 & 2: Ngang → Phẩy → Mác', speakText: '大', practiceChar: '大' },
          { hanzi: '好', pinyin: 'hǎo', gloss: 'Quy tắc 4: Viết trọn bộ 女 bên trái rồi mới viết 子 bên phải', speakText: '好', practiceChar: '好' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd03-q1',
        question: 'Trong câu "我去学汉语" (Wǒ qù xué Hànyǔ), hai âm tiết "qù" và "xué" được đọc bằng nguyên âm gốc nào?',
        options: [
          'Đọc bằng âm "u" thường vì Pinyin không có dấu hai chấm.',
          'Đọc bằng âm "ü" chu môi — dấu hai chấm chỉ được lược bỏ khi viết sau j, q, x, y.',
          '"qù" đọc là "u" thường, còn "xué" mới đọc là "ü".',
        ],
        correctIndex: 1,
        explanation:
          'Hoàn toàn chính xác! Sau j, q, x, y không bao giờ tồn tại vần u thường, nên mọi chữ "u" đi sau 4 âm này ĐỀU đọc bằng khẩu hình tròn môi "ü".',
      },
      {
        id: 'd03-q2',
        question: 'Khi viết chữ 大 (dà — 3 nét), thứ tự bút thuận đúng là gì?',
        options: [
          'Phẩy (丿) → Ngang (一) → Mác (捺).',
          'Ngang (一) → Phẩy (丿) → Mác (捺).',
          'Ngang (一) → Mác (捺) → Phẩy (丿).',
        ],
        correctIndex: 1,
        explanation:
          'Chuẩn xác! Chữ 大 kéo nét Ngang ở trên trước, sau đó áp dụng Quy tắc 2 (Phẩy trước, Mác sau) nên thứ tự là 一 → 丿 → 捺.',
      },
    ],
    practiceIntro:
      'Bạn đã vượt qua bẫy "ju/qu/xu" và nắm 4 quy tắc bút thuận đầu tiên! Hãy thực hành ghép âm trên Bảng Pinyin, xem hoạt ảnh Quy tắc 1–4 và viết 4 chữ đối xứng 人 八 大 小.',
    tasks: [
      {
        id: 'd03-t1',
        title: 'Luyện khẩu hình g k h & bộ ba mặt lưỡi j q x (+ ü bỏ chấm)',
        detail: 'Mở Bảng Pinyin, so sánh g (không gió) vs k (bật gió), sau đó bấm nghe và đọc theo loạt âm ji/qi/xi và ju/qu/xu (giữ tròn môi ü!).',
        passCriteria: 'Đọc rõ bật hơi ở k và q; đọc ju/qu/xu tròn môi thành ü không lẫn u thường',
        targetTab: 'pronunciation',
        targetSubTab: 'pinyin',
        durationMin: 7,
        skillTag: 'Pinyin',
      },
      {
        id: 'd03-t2',
        title: 'Xem hoạt ảnh minh họa Quy tắc Bút thuận 1–4',
        detail: 'Vào Phòng Viết → 7 Quy Tắc, bấm xem cặp chữ mẫu 十/干, 人/八, 三/立, 川/好 để khắc sâu hướng đi tay tự nhiên.',
        passCriteria: 'Xem đủ 4 quy tắc đầu và dự đoán đúng nét đầu tiên của 4 cặp chữ mẫu',
        targetTab: 'writing',
        targetSubTab: 'rules',
        durationMin: 6,
        skillTag: 'Viết nét %',
      },
      {
        id: 'd03-t3',
        title: 'Viết chấm điểm % 4 chữ đối xứng 人 八 大 小',
        detail: 'Tập viết lần lượt 人, 八, 大, 小; chú ý nét Phẩy trái đi trước Mác phải, riêng chữ 小 kéo trục Sổ Móc (亅) ở giữa trước rồi mới chấm hai bên!',
        passCriteria: 'Hoàn thành cả 4 chữ 人 八 大 小 đạt ≥ 80% ở chế độ Gợi ý hoặc Tự viết',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '人',
        durationMin: 9,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Mỗi khi thấy "qu" trong tiếng Trung (như 去 qù), hãy lập tức ngắt phản xạ tiếng Việt "quờ"! Trong Pinyin, q bật gió như "ch" cười mạnh + u đọc là "ü" chu môi — hoàn toàn khác xa chữ "qu" tiếng Việt.',
    ankiPairingNote:
      'Khi ôn Anki gặp các chữ có j/q/x/y (như 去 qù, 学 xué, 月 yuè, 句 jù), hãy kiểm tra nhanh môi có đang chu tròn thành "ü" không trước khi bấm nút Good.',
  },

  // ==================== NGÀY 4 ====================
  {
    day: 4,
    week: 1,
    title: 'Cặp Ác Mộng z c s vs zh ch sh r, Âm i Đặc Biệt & Bút Thuận 5–7',
    subtitle: 'Tách bạch đầu lưỡi phẳng vs uốn lưỡi vòm cứng và hoàn tất trọn bộ 7 quy tắc bút thuận',
    estimatedMin: 24,
    focusPillars: ['Pinyin', 'Luyện nghe', 'Viết nét %'],
    learningOutcomes: [
      'Đặt đúng vị trí đầu lưỡi để tách biệt nhóm đầu lưỡi phẳng (z, c, s) và nhóm uốn lưỡi (zh, ch, sh, r), kết hợp chuẩn quy luật bật hơi.',
      'Hiểu và phát âm đúng nguyên âm "i" biến âm đặc biệt sau z/c/s và zh/ch/sh/r — thoát hoàn toàn lỗi đọc "shì" thành "si" hay "chī" thành "chi".',
      'Chốt nốt 3 quy tắc bút thuận cuối (Quy tắc 5–7: Ngoài→Trong, Vào trong rồi đóng đáy, Giữa→Hai bên) và viết chuẩn bộ khung 口 日 月 山.',
    ],
    theorySections: [
      {
        id: 'd04-sec1',
        title: 'Giải Phẫu Vị Trí Lưỡi: Đầu Lưỡi Phẳng (z, c, s) vs Uốn Lưỡi (zh, ch, sh, r)',
        badge: 'Bẫy lớn nhất VN',
        summary:
          'Đây là 7 thanh mẫu cuối cùng trong bảng 21 thanh mẫu — và cũng là thử thách lớn nhất của người Việt (đặc biệt khi nói nhanh). Tin vui là chỉ cần hiểu đúng hai vị trí đặt đầu lưỡi trên sơ đồ cắt dọc, mọi âm sẽ tự rơi đúng chỗ.',
        visualId: 'mouth-retroflex-vs-flat',
        visualCaption: 'So sánh thiết diện lưỡi: nhóm z/c/s duỗi phẳng đầu lưỡi sau răng cửa; nhóm zh/ch/sh/r cuộn nhẹ đầu lưỡi lên vòm cứng phía sau lợi.',
        bullets: [
          'Nhóm đầu lưỡi phẳng (z, c, s): Duỗi lưỡi thẳng, đầu lưỡi đặt ngay mặt sau răng cửa trên, KHÔNG uốn cong! z (không gió, như "tr/ch" phẳng nhẹ), c (bật luồng gió xát cực mạnh như "ts" thổi gió!), s (xì nhẹ như "x" sắc nét).',
          'Nhóm uốn lưỡi (zh, ch, sh, r): Cuộn nhẹ đầu lưỡi lên chạm/gần chạm phần vòm cứng phía sau lợi trên, hai môi hơi mở tròn nhẹ (không cười dẹt như j/q/x!).',
          'Bên trong nhóm uốn lưỡi vẫn tuân đúng quy luật bật hơi: zh (không gió, giấy đứng yên — như "tr" nặng không hơi), ch (bật gió mạnh — giấy bay!), sh (xì trầm như "s" nặng tiếng Việt), r (uốn lưỡi giống sh nhưng rung nhẹ dây thanh quản, KHÔNG rung bật lưỡi như tiếng Nga/Tây Ban Nha!).',
          'Mẹo phân biệt tai nghe: nhóm z/c/s nghe thanh mảnh, sắc, cao; nhóm zh/ch/sh/r nghe trầm, dày và vang sâu hơn.',
        ],
        table: {
          headers: ['Cơ chế luồng hơi', 'Đầu lưỡi PHẲNG (sau răng)', 'UỐN LƯỠI (lên vòm cứng)', 'Kiểm tra tờ giấy'],
          rows: [
            ['Không bật hơi', 'z (早 zǎo · 字 zì)', 'zh (中 zhōng · 这 zhè)', 'Giấy đứng yên'],
            ['Bật hơi mạnh', 'c (菜 cài · 从 cóng)', 'ch (吃 chī · 茶 chá)', 'Giấy bay mạnh!'],
            ['Âm xát (xì hơi)', 's (四 sì · 三 sān)', 'sh (是 shì · 书 shū)', 'Luồng hơi đều'],
            ['Âm xát hữu thanh', '—', 'r (人 rén · 日 rì · 热 rè)', 'Rung cổ nhẹ, không gõ lưỡi'],
          ],
        },
        examples: [
          { hanzi: '四', pinyin: 'sì', gloss: 'Số 4 — s đầu lưỡi phẳng, âm sắc mảnh', speakText: '四', practiceChar: '四' },
          { hanzi: '十', pinyin: 'shí', gloss: 'Số 10 — sh uốn lưỡi trầm dày, thanh 2 đi lên', speakText: '十', practiceChar: '十' },
          { hanzi: '吃', pinyin: 'chī', gloss: 'Ăn — ch uốn lưỡi + bật gió mạnh, thanh 1 cao phẳng', speakText: '吃', practiceChar: '吃' },
          { hanzi: '日', pinyin: 'rì', gloss: 'Mặt trời/ngày — r uốn lưỡi êm, rung nhẹ dây thanh', speakText: '日', practiceChar: '日' },
        ],
      },
      {
        id: 'd04-sec2',
        title: 'Bí Mật Âm "i" Sau 7 Thanh Mẫu z/c/s & zh/ch/sh/r (Cấm Đọc Thành "i" Cười!)',
        badge: 'Quy tắc vàng',
        summary:
          'Rất nhiều người mới thấy chữ "shì" (是) hay "chī" (吃) liền kéo khóe miệng đọc thành "sì / chi" như tiếng Việt — nghe sẽ hoàn toàn sai! Trong Pinyin, chữ "i" khi đi sau 7 phụ âm z, c, s, zh, ch, sh, r KHÔNG PHẢI nguyên âm "i" cười mà là âm kéo dài nguyên vị trí của lưỡi (nghe gần như "ư" ngắn gọn).',
        bullets: [
          'Cách đọc cực dễ: Giữ nguyên vị trí lưỡi của z/c/s hoặc zh/ch/sh/r rồi phát tiếng ra mà KHÔNG thả lưỡi về chữ "i" cười! Tai người Việt sẽ nghe rất gần âm "ư" ngắn.',
          'Ví dụ thực tế: 是 (shì) nghe gần "sư" uốn lưỡi thanh 4 (≠ si!); 吃 (chī) nghe gần "trư/chư" bật gió uốn lưỡi (≠ chi!); 四 (sì) nghe gần "xư" phẳng lưỡi (≠ xi!).',
          'So sánh đối chiếu 3 cặp dễ nhầm nhất: xī (西 — cười dẹt "xi") ≠ sī (思 — phẳng lưỡi "xư") ≠ shī (师 — uốn lưỡi "sư").',
        ],
        table: {
          headers: ['Nhóm âm + i', 'Vị trí lưỡi khi đọc "i"', 'Cảm giác gần tiếng Việt', 'Ví dụ phân biệt'],
          rows: [
            ['j/q/x + i (và b/d/m...)', 'Cười dẹt môi — nguyên âm i chuẩn', '"i" rõ, sáng', '西 xī (tây) · 七 qī (7)'],
            ['z/c/s + i', 'Giữ đầu lưỡi phẳng sau răng', '"ư" ngắn, phẳng lưỡi', '四 sì (4) · 字 zì (chữ)'],
            ['zh/ch/sh/r + i', 'Giữ đầu lưỡi uốn vòm cứng', '"ư" ngắn, uốn lưỡi trầm', '是 shì (là) · 吃 chī (ăn) · 日 rì'],
          ],
        },
        examples: [
          { hanzi: '字', pinyin: 'zì', gloss: 'Chữ viết — z phẳng lưỡi + âm đầu lưỡi ("ư" ngắn)', speakText: '字', practiceChar: '字' },
          { hanzi: '是', pinyin: 'shì', gloss: 'Là — sh uốn lưỡi + "ư" ngắn trầm, thanh 4 dứt khoát', speakText: '是', practiceChar: '是' },
          { hanzi: '西', pinyin: 'xī', gloss: 'Phía tây — x cười dẹt + nguyên âm i sáng thật sự', speakText: '西', practiceChar: '西' },
          { hanzi: '思', pinyin: 'sī', gloss: 'Suy nghĩ — s phẳng lưỡi + "ư" ngắn, đối chiếu với 西 xī', speakText: '思', practiceChar: '思' },
        ],
      },
      {
        id: 'd04-sec3',
        title: 'Chốt Trọn Bộ 7 Quy Tắc Bút Thuận (Quy Tắc 5, 6, 7 — Đóng Khung & Trục Giữa)',
        badge: 'Bút thuận 5–7',
        summary:
          'Ba quy tắc cuối cùng giải quyết toàn bộ các chữ có khung bao quanh (như 月, 问, 日, 国) và các chữ đối xứng quanh trục đứng (như 小, 水). Hãy thuộc lòng câu khẩu quyết "Vào nhà trước, đóng cửa sau"!',
        visualId: 'stroke-rules-7',
        visualCaption: '3 quy tắc bút thuận cuối cùng: Ngoài→Trong (月, 问), Vào trong rồi đóng đáy (日, 国), và Giữa→Hai bên (小, 水).',
        bullets: [
          'Quy tắc 5 — Ngoài trước, Trong sau (从外到内): Với khung mở dưới hoặc mở một bên (như 冂, 门, 广), dựng khung ngoài trước rồi mới điền các nét bên trong (月, 问, 同).',
          'Quy tắc 6 — Vào trong trước, Đóng cửa sau (先里头后封口): Với khung đóng kín bốn cạnh (囗 như 日, 回, 国), dựng 3 cạnh ngoài (Sổ trái → Ngang Gập) → viết XONG HẾT phần ruột bên trong → cuối cùng mới kéo nét ngang đáy khóa khung!',
          'Quy tắc 7 — Giữa trước, Hai bên sau (先中间后两边): Khi chữ đối xứng hai cánh quanh một trục giữa nổi bật (小, 水), kéo trục đứng giữa trước để lấy tâm cân bằng rồi mới viết cánh trái → cánh phải.',
          'Ngoại lệ nhỏ cần để ý từ sớm: Với chữ 山 (núi), kéo nét Sổ giữa trước rồi viết nét Sổ Gập đáy bên trái và Sổ phải sau cùng.',
        ],
        examples: [
          { hanzi: '月', pinyin: 'yuè', gloss: 'Quy tắc 5: Dựng khung ngoài trước, 2 nét ngang trong sau', speakText: '月', practiceChar: '月' },
          { hanzi: '问', pinyin: 'wèn', gloss: 'Quy tắc 5: Viết cổng 门 bên ngoài trước, chữ 口 ở giữa sau', speakText: '问', practiceChar: '问' },
          { hanzi: '日', pinyin: 'rì', gloss: 'Quy tắc 6: Khung 3 cạnh → nét ngang giữa → đóng đáy cuối!', speakText: '日', practiceChar: '日' },
          { hanzi: '国', pinyin: 'guó', gloss: 'Quy tắc 6: Khung 囗 3 cạnh → viết trọn chữ 玉 trong → đóng đáy!', speakText: '国', practiceChar: '国' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd04-q1',
        question: 'Trong 3 âm tiết 西 (xī), 思 (sī), 师 (shī), âm tiết nào đọc bằng nguyên âm "i" mỉm cười thật sự?',
        options: [
          'Cả ba đều đọc là "i" cười như nhau.',
          'Chỉ có 西 (xī) đọc là "i" cười; còn 思 (sī) và 师 (shī) giữ nguyên vị trí lưỡi thành âm đầu lưỡi (nghe gần "ư" ngắn).',
          'Chỉ có 师 (shī) đọc là "i" cười.',
        ],
        correctIndex: 1,
        explanation:
          'Tuyệt vời! Nguyên âm "i" chỉ giữ âm "i" cười sau j/q/x (và b/p/m/d/t/n/l); còn sau 7 thanh mẫu z/c/s và zh/ch/sh/r, lưỡi giữ nguyên vị trí nên nghe gần âm "ư" ngắn gọn.',
      },
      {
        id: 'd04-q2',
        question: 'Theo Quy tắc 6 (Vào trong trước, Đóng cửa sau), nét nào được viết CUỐI CÙNG trong chữ 日 (rì — 4 nét)?',
        options: [
          'Nét ngang nằm ở giữa khung.',
          'Nét ngang ở đáy dùng để đóng kín khung.',
          'Nét sổ thẳng bên trái.',
        ],
        correctIndex: 1,
        explanation:
          'Chuẩn xác! Chữ 日 viết: 1. Sổ trái → 2. Ngang Gập → 3. Ngang giữa (vào trong) → 4. Ngang đáy (đóng cửa sau cùng)!',
      },
    ],
    practiceIntro:
      'Bạn đã hoàn tất toàn bộ 21 thanh mẫu và 7 quy tắc bút thuận của tiếng Trung! Hãy mở Bảng Pinyin rèn khẩu hình lưỡi, kiểm tra Quy tắc 5–7 và viết 4 chữ khung tượng hình 口 日 月 山.',
    tasks: [
      {
        id: 'd04-t1',
        title: 'So sánh khẩu hình z c s (lưỡi phẳng) vs zh ch sh r (uốn lưỡi)',
        detail: 'Mở Bảng Pinyin, bấm nghe luân phiên từng cặp đối lập z/zh, c/ch, s/sh và đọc to bộ 3 đối chiếu 西 (xī) — 思 (sī) — 师 (shī).',
        passCriteria: 'Phân biệt rõ độ mảnh của z/c/s với độ trầm của zh/ch/sh/r và không đọc shì thành "si"',
        targetTab: 'pronunciation',
        targetSubTab: 'pinyin',
        durationMin: 7,
        skillTag: 'Pinyin',
      },
      {
        id: 'd04-t2',
        title: 'Học Quy tắc Bút thuận 5–7 trong tab 7 Quy Tắc',
        detail: 'Xem hoạt ảnh minh họa 3 cặp chữ mẫu 月/问 (Ngoài→Trong), 日/国 (Vào trong rồi đóng đáy) và 小/水 (Giữa→Hai bên).',
        passCriteria: 'Nắm trọn 7/7 quy tắc bút thuận, không bao giờ đóng đáy chữ 日/国 trước khi viết ruột',
        targetTab: 'writing',
        targetSubTab: 'rules',
        durationMin: 6,
        skillTag: 'Viết nét %',
      },
      {
        id: 'd04-t3',
        title: 'Viết chấm điểm % bộ 4 chữ khung tượng hình 口 日 月 山',
        detail: 'Tập viết lần lượt 口, 日, 月, 山 trên ô 米字格; chú ý kéo liền nét Ngang Gập (横折) và đóng nét đáy cuối cùng ở 口, 日.',
        passCriteria: 'Hoàn thành 4 chữ 口 日 月 山 đạt ≥ 80% điểm bút thuận và hình dáng',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '口',
        durationMin: 11,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Đừng uốn lưỡi quá sâu vào tận cuống họng khi đọc zh/ch/sh/r! Chỉ cần nhấc nhẹ đầu lưỡi lên ngay sau gờ lợi trên (cách răng cửa khoảng 1 cm) là âm đã trầm ấm và cực kỳ tự nhiên.',
    ankiPairingNote:
      'Gặp bộ chữ cực hay xuất hiện trên Anki là 是 (shì), 四 (sì), 十 (shí), 日 (rì), hãy đọc to chuỗi "sì — shí — shì" 3 lần để rèn độ chuyển lưỡi phẳng ↔ uốn cực nhạy.',
  },

  // ==================== NGÀY 5 ====================
  {
    day: 5,
    week: 1,
    title: 'Vận Mẫu Kép (ai ei ao ou ia ie ua uo), 3 Quy Tắc Rút Gọn & Ngũ Hành',
    subtitle: 'Trượt khẩu hình vận mẫu đôi mượt mà, giải mã viết tắt iu/ui/un và viết 4 chữ 木 火 水 土',
    estimatedMin: 22,
    focusPillars: ['Pinyin', 'Luyện nghe', 'Viết nét %'],
    learningOutcomes: [
      'Phát âm đầy đủ độ trượt khẩu hình của 8 vận mẫu kép cốt lõi (ai, ei, ao, ou, ia, ie, ua, uo), không rút gọn thành nguyên âm đơn.',
      'Hiểu bản chất 3 quy tắc rút gọn chính tả (iou → iu, uei → ui, uen → un) và quy tắc thêm y/w khi vận mẫu đứng độc lập.',
      'Phân biệt bằng tai luồng gió bật hơi ở các cặp b/p, d/t, g/k và viết chuẩn 4 chữ tượng hình ngũ hành 木, 火, 水, 土.',
    ],
    theorySections: [
      {
        id: 'd05-sec1',
        title: 'Cơ Chế Trượt Khẩu Hình Của Vận Mẫu Kép & Nguyên Âm Chính Mang Thanh Điệu',
        badge: 'Vận mẫu kép',
        summary:
          'Vận mẫu kép gồm 2 hoặc 3 nguyên âm nối liền trong một âm tiết duy nhất. Bí quyết để đọc hay như người bản xứ là luôn mở rõ nguyên âm chính (to và lâu hơn), sau đó trượt khẩu hình mượt sang nguyên âm phụ — giữ trọn đường cao độ thanh điệu suốt quá trình trượt.',
        visualId: 'tone-chao-5',
        visualCaption: 'Thanh điệu luôn bám lên nguyên âm chính (âm mở miệng rộng nhất) và trượt mượt qua cả tổ hợp vận mẫu kép.',
        bullets: [
          'ai / ei: Giống "ai / ây" tiếng Việt nhưng tròn và rõ hơn (来 lái, 没 méi).',
          'ao / ou: Với "ao", mở miệng rộng ở "a" rồi khép tròn về "ô/u" (好 hǎo); với "ou", bắt đầu tròn môi từ "ô" rồi thu nhỏ về "u" (gần "âu" gọn — 多 duō vs 都 dōu!).',
          'ia / ie: Trượt nhanh từ đệm "i" sang "a" hoặc "ê" (家 jiā, 写 xiě — chú ý "ie" đọc gần "iê", KHÔNG đọc thành "ie" bẹt!).',
          'ua / uo: Trượt nhanh từ đệm tròn môi "u" sang "a" hoặc "ô" (花 huā, 多 duō, 我 wǒ — luôn giữ môi tròn ở đầu để không đọc bẹt "uo" thành "ô" thường!).',
        ],
        table: {
          headers: ['Vận mẫu kép', 'Chuyển động khẩu hình', 'Mốc gần tiếng Việt', 'Ví dụ chuẩn'],
          rows: [
            ['ai / ei', 'a→i · ê→i', 'ai · ây', '来 lái (đến) · 累 lèi (mệt)'],
            ['ao / ou', 'a→u tròn · ô→u gọn', 'ao tròn · âu gọn', '好 hǎo (tốt) · 口 kǒu (miệng)'],
            ['ia / ie', 'i lướt→a · i lướt→ê', 'i-a · i-ê', '家 jiā (nhà) · 写 xiě (viết)'],
            ['ua / uo', 'u tròn→a · u tròn→ô', 'oa · uô tròn môi', '花 huā (hoa) · 多 duō (nhiều)'],
          ],
        },
        examples: [
          { hanzi: '好', pinyin: 'hǎo', gloss: 'Tốt — ao mở rộng ở a rồi thu tròn cuối âm', speakText: '好', practiceChar: '好' },
          { hanzi: '都', pinyin: 'dōu', gloss: 'Đều — ou trượt ô→u gọn, thanh 1 cao phẳng', speakText: '都', practiceChar: '都' },
          { hanzi: '多', pinyin: 'duō', gloss: 'Nhiều — uo giữ tròn môi từ u sang ô, khác hẳn dōu!', speakText: '多', practiceChar: '多' },
          { hanzi: '写', pinyin: 'xiě', gloss: 'Viết — ie trượt i→ê mượt, thanh 3 trầm', speakText: '写', practiceChar: '写' },
        ],
      },
      {
        id: 'd05-sec2',
        title: '3 Quy Tắc Rút Gọn Chính Tả (iu · ui · un) & Biến Đổi Đầu Âm Tiết (y · w)',
        badge: 'Chính tả Pinyin',
        summary:
          'Khi đọc Pinyin, bạn sẽ thường gặp các vần trông rất ngắn như liù (六), duì (对), chūn (春). Thực chất đây là 3 dạng viết tắt của vận mẫu 3 chữ cái khi đứng sau thanh mẫu! Hiểu bản gốc sẽ giúp bạn phát âm cực tròn thay vì đọc cứng ngắc từng chữ cái.',
        bullets: [
          'iou → viết tắt thành iu (六 liù, 九 jiǔ, 休 xiū): Trong miệng vẫn thoảng nhẹ âm "ô" ở giữa (nghe gần "iêu / iâu" tròn môi), đặc biệt rõ khi mang thanh 3 hoặc thanh 4!',
          'uei → viết tắt thành ui (水 shuǐ, 对 duì, 会 huì): Vẫn có âm "ê" ẩn giữa (nghe gần "uây" gọn), KHÔNG đọc cứng thành "ui" như "cái túi" tiếng Việt!',
          'uen → viết tắt thành un (春 chūn, 准 zhǔn): Vẫn có âm "ơ" ẩn giữa (nghe gần "uân"), không đọc là "un" như "bún" tiếng Việt!',
          'Quy tắc mở đầu không thanh mẫu: Vận mẫu bắt đầu bằng i đổi thành y (ia→ya, ie→ye, i→yi); bắt đầu bằng u đổi thành w (ua→wa, uo→wo, u→wu).',
        ],
        table: {
          headers: ['Dạng gốc (đứng riêng)', 'Viết tắt sau phụ âm', 'Cách đọc thực tế', 'Ví dụ sống còn'],
          rows: [
            ['iou → you', '-iu', 'Có âm "ô" lướt giữa (≈ iâu)', '六 liù (6) · 九 jiǔ (9) · 友 yǒu'],
            ['uei → wei', '-ui', 'Có âm "ê" lướt giữa (≈ uây)', '水 shuǐ (nước) · 对 duì (đúng) · 回 huí'],
            ['uen → wen', '-un', 'Có âm "ơ" lướt giữa (≈ uân)', '问 wèn (hỏi) · 论 lùn · 春 chūn'],
          ],
        },
        examples: [
          { hanzi: '六', pinyin: 'liù', gloss: 'Số 6 — viết liù nhưng gốc là liòu (nghe gần "liâu")', speakText: '六', practiceChar: '六' },
          { hanzi: '水', pinyin: 'shuǐ', gloss: 'Nước — viết shuǐ nhưng gốc là shuěi (nghe gần "suây")', speakText: '水', practiceChar: '水' },
          { hanzi: '对', pinyin: 'duì', gloss: 'Đúng — d không bật hơi + uei gọn ("tuây" thanh 4)', speakText: '对', practiceChar: '对' },
          { hanzi: '我', pinyin: 'wǒ', gloss: 'Tôi — gốc là uǒ, đổi u→w khi không có thanh mẫu', speakText: '我', practiceChar: '我' },
        ],
      },
      {
        id: 'd05-sec3',
        title: 'Chữ Tượng Hình Ngũ Hành 4–5 Nét (木 火 水 土) — Chìa Khóa Giải Mã Bộ Thủ Sau Này',
        badge: 'Viết chữ · Tượng hình',
        summary:
          'Bốn chữ 木 (cây), 火 (lửa), 水 (nước), 土 (đất) vừa là 4 chữ độc thể dễ nhớ từ hình vẽ thiên nhiên, vừa là 4 bộ thủ xuất hiện trong hàng trăm chữ ghép HSK 1–2. Viết chắc tay 4 chữ này hôm nay giúp bạn có khung nền vững vàng cho toàn bộ Tuần 2.',
        visualId: 'radical-positions',
        visualCaption: '4 chữ độc thể 木 火 水 土 khi đứng độc lập căn giữa ô, và sẽ thu gọn thành bộ thủ (木, 灬, 氵, 土) trong chữ ghép.',
        bullets: [
          '木 (mù — cây gỗ, 4 nét): Ngang → Sổ giữa → Phẩy trái → Mác phải. Chú ý Phẩy và Mác vươn ra từ giao điểm chữ thập.',
          '火 (huǒ — lửa, 4 nét — HAY VIẾT SAI THỨ TỰ!): Viết hai tia lửa nhỏ hai bên TRƯỚC (1. Chấm trái → 2. Phẩy ngắn phải), rồi mới viết chữ 人 ở giữa (3. Phẩy dài → 4. Mác dài)!',
          '水 (shuǐ — nước, 4 nét): Áp dụng Quy tắc 7 (Giữa→Hai bên): 1. Sổ Móc trục giữa → 2. Ngang Phẩy bên trái (1 nét liền!) → 3. Phẩy ngắn phải → 4. Mác phải.',
          '土 (tǔ — đất, 3 nét): Ngang trên ngắn → Sổ trục giữa → Ngang đáy dài vững chãi.',
        ],
        examples: [
          { hanzi: '木', pinyin: 'mù', gloss: 'Cây/gỗ — 4 nét: Ngang → Sổ → Phẩy → Mác', speakText: '木', practiceChar: '木' },
          { hanzi: '火', pinyin: 'huǒ', gloss: 'Lửa — chấm trái + phẩy ngắn phải trước, chữ 人 ở giữa sau!', speakText: '火', practiceChar: '火' },
          { hanzi: '水', pinyin: 'shuǐ', gloss: 'Nước — Sổ Móc giữa trước, cánh trái 1 nét Ngang Phẩy, rồi cánh phải', speakText: '水', practiceChar: '水' },
          { hanzi: '土', pinyin: 'tǔ', gloss: 'Đất — Ngang ngắn → Sổ giữa → Ngang dài đỡ đáy', speakText: '土', practiceChar: '土' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd05-q1',
        question: 'Tại sao chữ 水 (shuǐ) và 对 (duì) khi người bản xứ đọc lại nghe gần "suây / tuây" thay vì "sui / tui"?',
        options: [
          'Vì người bản xứ nói nhanh bị ngọng âm u.',
          'Vì "-ui" trong Pinyin là dạng viết tắt của vận mẫu gốc "uei", nên âm "e" vẫn vang nhẹ ở giữa.',
          'Vì thanh 3 và thanh 4 tự động đổi chữ "i" thành "ây".',
        ],
        correctIndex: 1,
        explanation:
          'Chính xác! Cả 3 vần iu (← iou), ui (← uei) và un (← uen) đều lược âm giữa trên mặt chữ cho gọn, nhưng khẩu hình vẫn giữ độ trượt mượt qua âm giữa.',
      },
      {
        id: 'd05-q2',
        question: 'Hai nét đầu tiên khi viết đúng bút thuận chữ 火 (huǒ — lửa) là gì?',
        options: [
          'Viết chữ 人 (Phẩy dài + Mác dài) trước rồi mới thêm 2 chấm hai bên.',
          'Chấm bên trái (1) → Phẩy ngắn bên phải (2), sau đó mới viết chữ 人 ở giữa.',
          'Viết từ dưới lên trên như ngọn lửa bốc lên.',
        ],
        correctIndex: 1,
        explanation:
          'Rất chuẩn! Chữ 火 là trường hợp nhiều người mới viết ngược nhất — nhớ câu thần chú "Hai đốm lửa hai bên trước, người (人) đứng giữa sau".',
      },
    ],
    practiceIntro:
      'Giờ hãy luyện đọc mượt các vận mẫu kép, mở Phòng Luyện Tai Nghe để bắt gió bật hơi b/p · d/t · g/k, và chinh phục 4 chữ ngũ hành 木 火 水 土!',
    tasks: [
      {
        id: 'd05-t1',
        title: 'Luyện đọc vận mẫu kép ai ei ao ou, ia ie ua uo & bộ rút gọn iu/ui/un',
        detail: 'Mở Bảng Pinyin, ghép thử âm đầu với vận mẫu kép; đặc biệt nghe đối chiếu 都 (dōu) vs 多 (duō) và nghe độ trượt trong 六 (liù), 水 (shuǐ).',
        passCriteria: 'Đọc rõ độ trượt nguyên âm đôi và giữ được âm ẩn giữa trong iu, ui, un',
        targetTab: 'pronunciation',
        targetSubTab: 'pinyin',
        durationMin: 6,
        skillTag: 'Pinyin',
      },
      {
        id: 'd05-t2',
        title: 'Luyện tai nghe 10 Cặp Âm Dễ Nhầm — trọng tâm b/p, d/t, g/k',
        detail: 'Vào Phòng Luyện Tai Nghe → 10 Cặp Âm Dễ Nhầm, hoàn thành 1 lượt luyện tai tập trung bắt tiếng bật gió ngay đầu âm tiết.',
        passCriteria: 'Hoàn thành 10 câu luyện nghe, đạt chính xác ≥ 7/10 câu cặp bật hơi',
        targetTab: 'listening',
        targetSubTab: 'pairs',
        durationMin: 7,
        skillTag: 'Luyện nghe',
      },
      {
        id: 'd05-t3',
        title: 'Viết chấm điểm % 4 chữ ngũ hành 木 火 水 土',
        detail: 'Chuyển sang Phòng Viết luyện lần lượt 木, 火, 水, 土; kiểm tra kỹ thứ tự nét chữ 火 (chấm trái → phẩy phải → 人) và chữ 水 (trục giữa trước).',
        passCriteria: 'Hoàn thành cả 4 chữ 木 火 水 土 đạt ≥ 80% đúng thứ tự nét',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '木',
        durationMin: 9,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Đừng đọc bẹt "uo" (多 duō, 我 wǒ) thành "ô" đơn thuần như tiếng Việt! Hãy chu tròn môi nhẹ ngay khi bắt đầu để nghe rõ độ mượt "u-ô". Tương tự, "ui" (对 duì) đọc gọn như "tuây", không đọc thành "tui".',
    ankiPairingNote:
      'Khi ôn thẻ Anki có 好 (hǎo), 都 (dōu), 多 (duō), 水 (shuǐ), 六 (liù), hãy nhẩm xem vần đó thuộc vận mẫu kép thường hay dạng viết tắt iu/ui/un.',
  },

  // ==================== NGÀY 6 ====================
  {
    day: 6,
    week: 1,
    title: 'Vận Mẫu Mũi (-n vs -ng), Quy Tắc Đặt Dấu Thanh Điệu & ü / üe',
    subtitle: 'Tách dứt khoát mũi trước -n và mũi sau -ng, thuộc công thức đặt dấu thanh và viết 5 chữ phương hướng',
    estimatedMin: 24,
    focusPillars: ['Pinyin', 'Luyện nghe', 'Viết nét %'],
    learningOutcomes: [
      'Phân biệt rõ vị trí lưỡi của âm mũi trước (-n: đầu lưỡi chạm lợi trên) vs âm mũi sau (-ng: cuống lưỡi nâng, mở họng vang mũi) — khắc phục lỗi trộn -n/-ng phổ biến ở người Việt.',
      'Đặt đúng 100% vị trí dấu thanh điệu theo thang ưu tiên a > o > e > i/u/ü (cùng ngoại lệ iu/ui) và đọc chuẩn nhóm vần tròn môi ü/üe/üan/ün.',
      'Viết chuẩn 5 chữ phương hướng cốt lõi 上, 下, 左, 右, 中 — nắm chắc điểm khác bút thuận hay bị viết ngược giữa 左 và 右.',
    ],
    theorySections: [
      {
        id: 'd06-sec1',
        title: 'Âm Mũi Trước (-n) vs Âm Mũi Sau (-ng) — 16 Vận Mẫu Mũi Hoàn Chỉnh',
        badge: 'Bẫy mũi -n / -ng',
        summary:
          'Nhóm vận mẫu mũi chiếm gần nửa số chữ Hán thông dụng (từ 天 tiān, 人 rén, 新 xīn cho đến 中 zhōng, 忙 máng, 星 xīng). Nếu đọc lẫn -n và -ng, không chỉ người bản xứ hiểu nhầm nghĩa (新 mới ≠ 星 ngôi sao) mà khi gõ Pinyin ở Tuần 3 bạn cũng sẽ không tìm ra chữ Hán!',
        visualId: 'mouth-nasal-n-ng',
        visualCaption: 'So sánh điểm chặn luồng hơi: -n dùng đầu lưỡi chạm sát sau răng cửa trên; -ng thả lỏng đầu lưỡi dưới và nâng cuống lưỡi vang sâu khoang mũi.',
        bullets: [
          'Âm mũi trước (-n: an, en, in, ian, uan, un, üan, ün): Khi kết thúc âm, ĐẦU LƯỠI chạm lên gờ lợi sau răng cửa trên, âm nghe gọn và ở phía trước khoang miệng.',
          'Âm mũi sau (-ng: ang, eng, ing, ong, iang, uang, ueng, iong): Khi kết thúc âm, đầu lưỡi nằm thấp thả lỏng, CUỐNG LƯỠI nâng lên gần vòm mềm và miệng hơi mở để âm vang trầm sâu trong mũi.',
          'Cảnh báo đặc biệt vần "ian" và "üan": Dù viết chữ "a", trong tiếng Trung "ian" đọc gần "iên" (天 tiān ≈ thiên, 年 nián ≈ niên) và "üan" đọc gần "uyên" (远 yuǎn ≈ uyển) — KHÔNG đọc rộng miệng như "i-an"!',
          'Mẹo gõ & đọc "en vs eng" và "in vs ing": Người Việt miền Nam hay kéo in→ing hoặc en→eng. Hãy tự kiểm tra: đọc 新 (xīn) xong đầu lưỡi phải ĐANG CHẠM lợi trên; đọc 星 (xīng) xong miệng hơi hở, lưỡi KHÔNG chạm lợi!',
        ],
        table: {
          headers: ['Cặp đối lập', 'Mũi trước (-n: đầu lưỡi chạm lợi)', 'Mũi sau (-ng: vang sâu cuống lưỡi)', 'Cặp chữ phân biệt'],
          rows: [
            ['an vs ang', 'Mở vừa, chốt đầu lưỡi phía trước', 'Mở rộng hơn, vang sâu phía sau', '班 bān vs 帮 bāng'],
            ['en vs eng', 'Gọn gần "ân"', 'Mở họng gần "âng" vang mũi', '门 mén (cửa) vs 梦 mèng'],
            ['in vs ing', 'Đầu lưỡi chốt ngay sau răng', 'Cảm giác có âm "ơ" mảnh trước ng', '新 xīn (mới) vs 星 xīng (sao)'],
            ['ian vs iang', 'ian đọc gần "iên"!', 'iang mở rộng "i-ang"', '天 tiān (trời) vs 想 xiǎng (nhớ)'],
          ],
        },
        examples: [
          { hanzi: '新', pinyin: 'xīn', gloss: 'Mới — kết thúc -n, đầu lưỡi chạm lợi trên', speakText: '新', practiceChar: '新' },
          { hanzi: '星', pinyin: 'xīng', gloss: 'Ngôi sao — kết thúc -ng, miệng mở nhẹ vang sâu', speakText: '星', practiceChar: '星' },
          { hanzi: '天', pinyin: 'tiān', gloss: 'Trời/ngày — ian đọc gần "iên" (thiên), không đọc "ti-an"', speakText: '天', practiceChar: '天' },
          { hanzi: '忙', pinyin: 'máng', gloss: 'Bận rộn — ang mở rộng vang sâu khoang mũi', speakText: '忙', practiceChar: '忙' },
        ],
      },
      {
        id: 'd06-sec2',
        title: 'Quy Tắc Đặt Dấu Thanh Điệu (a > o > e > i/u/ü) & Nhóm Vần Tròn Môi ü / üe',
        badge: 'Quy tắc chính tả',
        summary:
          'Từ hôm nay trở đi, bất kỳ khi nào nhìn thấy một âm tiết Pinyin hay tự ghi chú phiên âm, bạn sẽ biết ngay dấu thanh điệu phải nằm trên chữ cái nào theo đúng 1 dòng khẩu quyết duy nhất — kèm chốt nốt toàn bộ họ vần tròn môi ü.',
        visualId: 'mouth-u-umlaut',
        visualCaption: 'Giữ tròn môi chặt từ ü rồi mở nhẹ sang e/an/n trong bộ 4 vần ü, üe, üan, ün.',
        bullets: [
          'Khẩu quyết xếp hạng đặt dấu thanh: "Có a không bỏ qua; không a tìm o, e; i và u đứng cạnh nhau thì đội cho chữ ĐỨNG SAU!"',
          'Thứ tự ưu tiên chuẩn: a > o > e > i / u / ü (ví dụ: hǎo đặt trên a, duō đặt trên o, xiě đặt trên e, lǜ đặt trên ü).',
          'Ngoại lệ cặp i & u đi chung (iu và ui): Luôn đặt dấu ở nguyên âm ĐỨNG SAU — liù (trên u), duì (trên i), shuǐ (trên i)!',
          'Lưu ý thẩm mỹ: Khi đặt dấu thanh trên chữ "i", bỏ dấu chấm trên đầu chữ i (nǐ, xīn, míng). Nhưng trên chữ "ü" (nǚ, lǜ) thì PHẢI GIỮ cả hai dấu chấm bên dưới dấu thanh!',
          'Họ 4 vần ü hoàn chỉnh: ü (女 nǚ, 去 qù), üe (月 yuè, 学 xué), üan (远 yuǎn — đọc gần "uyên"), ün (云 yún — đọc gần "uyn" tròn môi).',
        ],
        table: {
          headers: ['Trường hợp', 'Quy tắc đặt dấu', 'Đúng ✅', 'Sai ❌'],
          rows: [
            ['Có chữ a', 'Luôn đặt trên a', 'hǎo, tiān, jiā', 'haǒ, tīan'],
            ['Không a, có o / e', 'Đặt trên o hoặc e', 'duō, xiě, xué', 'dūo, xǐe'],
            ['Cặp iu / ui', 'Đặt trên chữ ĐỨNG SAU', 'liù, jiǔ, shuǐ, duì', 'lìu, shǔi'],
            ['Chữ i mang dấu', 'Bỏ dấu chấm đầu i', 'nǐ, mǐ, xīn', 'nǐ có 2 chấm'],
          ],
        },
        examples: [
          { hanzi: '月', pinyin: 'yuè', gloss: 'Trăng/tháng — üe bỏ 2 chấm sau y, dấu đặt trên e', speakText: '月', practiceChar: '月' },
          { hanzi: '远', pinyin: 'yuǎn', gloss: 'Xa — üan đọc gần "uyên", dấu đặt trên a', speakText: '远', practiceChar: '远' },
          { hanzi: '云', pinyin: 'yún', gloss: 'Mây — ün bỏ 2 chấm sau y, dấu đặt trên u', speakText: '云', practiceChar: '云' },
          { hanzi: '雪', pinyin: 'xuě', gloss: 'Tuyết — x + üe, dấu thanh 3 đặt trên e', speakText: '雪', practiceChar: '雪' },
        ],
      },
      {
        id: 'd06-sec3',
        title: 'Giải Mã Cặp Chữ Hay Viết Ngược Nhất Tuần 1: 左 (Trái) vs 右 (Phải)',
        badge: 'Viết chữ · Phương hướng',
        summary:
          'Năm chữ phương hướng 上 (trên), 下 (dưới), 左 (trái), 右 (phải), 中 (giữa) xuất hiện dày đặc trong giao tiếp lẫn chữ ghép. Riêng cặp 左 và 右 trông giống nhau đến 80% ở khung trên-trái, nhưng thứ tự nét chuẩn lại có quy luật cực kỳ thông minh!',
        bullets: [
          '上 (shàng — 3 nét): Kéo Sổ trục giữa trước → Ngang ngắn bên phải → Ngang dài đáy.',
          '下 (xià — 3 nét): Ngang đỉnh dài → Sổ trục giữa → Chấm phải.',
          '中 (zhōng — 4 nét): Viết khung 口 dẹt trước (3 nét) → Cuối cùng mới kéo nét Sổ trục giữa xuyên dọc từ trên xuống dưới!',
          'Cặp 左 (zuǒ) và 右 (yòu): Mẹo nhớ nghĩa — 左 bên dưới là chữ 工 (công — tay trái cầm thước thợ), 右 bên dưới là chữ 口 (khẩu — tay phải cầm đũa đưa cơm vào miệng!). Cả hai đều kéo Ngang trên rồi Phẩy trái, sau đó mới điền 工 hoặc 口 bên dưới.',
        ],
        examples: [
          { hanzi: '上', pinyin: 'shàng', gloss: 'Trên — Sổ giữa → Ngang ngắn phải → Ngang đáy', speakText: '上', practiceChar: '上' },
          { hanzi: '下', pinyin: 'xià', gloss: 'Dưới — Ngang đỉnh → Sổ giữa → Chấm phải', speakText: '下', practiceChar: '下' },
          { hanzi: '左', pinyin: 'zuǒ', gloss: 'Bên trái — chứa chữ 工 (công) ở dưới-phải', speakText: '左', practiceChar: '左' },
          { hanzi: '右', pinyin: 'yòu', gloss: 'Bên phải — chứa chữ 口 (miệng — tay phải cầm đũa) ở dưới-phải', speakText: '右', practiceChar: '右' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd06-q1',
        question: 'Theo quy tắc đặt dấu thanh điệu Pinyin, cách ghi nào dưới đây ĐÚNG CẢ HAI âm tiết?',
        options: [
          'lìu (số 6) và shǔi (nước).',
          'liù (số 6) và shuǐ (nước).',
          'lìu (số 6) và shuǐ (nước).',
        ],
        correctIndex: 1,
        explanation:
          'Chuẩn xác 100%! Khi "i" và "u" đứng cạnh nhau trong cặp iu / ui, dấu thanh điệu LUÔN đặt trên chữ cái đứng sau: liù (trên u) và shuǐ (trên i).',
      },
      {
        id: 'd06-q2',
        question: 'Điểm khác biệt trực tiếp về vị trí lưỡi khi kết thúc âm 新 (xīn — mới) và 星 (xīng — ngôi sao) là gì?',
        options: [
          'Đọc 新 đầu lưỡi chạm lên gờ lợi sau răng cửa trên; đọc 星 đầu lưỡi thả thấp, cuống lưỡi nâng vang sâu khoang mũi.',
          'Đọc 新 mở miệng rộng hơn đọc 星.',
          'Cả hai phát âm giống hệt nhau, chỉ khác cách viết chữ Hán.',
        ],
        correctIndex: 0,
        explanation:
          'Quá chuẩn! Phân biệt vị trí chốt đầu lưỡi (-n) vs vang cuống lưỡi (-ng) giúp bạn vừa nghe/nói chuẩn vừa gõ Pinyin không bao giờ nhầm.',
      },
    ],
    practiceIntro:
      'Bạn đã đi qua trọn vẹn 36 vận mẫu của bảng Pinyin! Hãy kiểm tra kỹ cặp -n/-ng, luyện tai phân biệt z/zh · c/ch · s/sh · u/ü và viết 5 chữ phương hướng 上 下 左 右 中.',
    tasks: [
      {
        id: 'd06-t1',
        title: 'So sánh khẩu hình mũi trước (-n) vs mũi sau (-ng) & họ vần ü/üe',
        detail: 'Mở Bảng Pinyin, bấm nghe và đọc chậm từng cặp an/ang, en/eng, in/ing, ian/iang và 4 vần ü, üe, üan, ün.',
        passCriteria: 'Cảm nhận rõ đầu lưỡi chạm lợi ở -n và khoang mũi vang mở ở -ng; đọc ian gần "iên"',
        targetTab: 'pronunciation',
        targetSubTab: 'pinyin',
        durationMin: 7,
        skillTag: 'Pinyin',
      },
      {
        id: 'd06-t2',
        title: 'Luyện tai 10 Cặp Âm Dễ Nhầm — trọng tâm z/zh, c/ch, s/sh, u/ü',
        detail: 'Mở Phòng Luyện Tai Nghe → 10 Cặp Âm Dễ Nhầm, hoàn thành 1 lượt 10 câu tập trung nghe độ vang trầm của nhóm uốn lưỡi và độ tròn môi của ü.',
        passCriteria: 'Đạt chính xác ≥ 7/10 câu trên bài luyện tai 10 cặp âm bẫy',
        targetTab: 'listening',
        targetSubTab: 'pairs',
        durationMin: 8,
        skillTag: 'Luyện nghe',
      },
      {
        id: 'd06-t3',
        title: 'Viết chấm điểm % 5 chữ phương hướng 上 下 左 右 中',
        detail: 'Tập viết lần lượt 上, 下, 左, 右, 中 trên ô 米字格; nhớ kéo trục sổ xuyên giữa của chữ 中 sau cùng và phân biệt 工 (左) với 口 (右).',
        passCriteria: 'Hoàn thành cả 5 chữ phương hướng đạt ≥ 80% đúng thứ tự nét',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '上',
        durationMin: 9,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Nếu bạn thấy mình hay trộn lẫn in/ing hoặc en/eng, hãy tập đặt ngón tay chạm nhẹ sống mũi khi đọc -ng: bạn sẽ cảm nhận độ rung vang sâu trong họng và miệng hơi mở nhẹ, khác hẳn cảm giác đóng kín đầu lưỡi của -n.',
    ankiPairingNote:
      'Gặp bất kỳ cặp chữ nào chứa -n/-ng trên Anki (như 新/星, 人/冷, 天/想), hãy đọc to 2 lần và cố tình phóng đại điểm kết thúc đầu lưỡi vs cuống lưỡi.',
  },

  // ==================== NGÀY 7 ====================
  {
    day: 7,
    week: 1,
    title: 'Tổng Kết Tuần 1 — Sát Hạch Âm & Nét, Quy Trình Anki 30 Phút & In Giấy 米字格',
    subtitle: 'Kiểm định vững chắc nền tảng Khai Âm – Dựng Nét và thiết lập nhịp học bền vững cùng Anki',
    estimatedMin: 24,
    focusPillars: ['Thanh điệu %', 'Viết nét %', 'Tài nguyên'],
    learningOutcomes: [
      'Tự kiểm tra và đạt ngưỡng chuẩn Tuần 1: 4 thanh đơn ≥ 80% trên micro và ≥ 8/10 câu Quiz 7 Quy Tắc Bút Thuận.',
      'Hiểu rõ quy trình phân vai vàng 30 phút/ngày giữa Anki (nhớ từ vựng SRS) và Hán Ngữ Studio (rèn 5 kỹ năng chủ động — không trùng lặp việc học thẻ từ).',
      'Xuất được 1 tờ giấy luyện chữ 米字格 chuẩn in A4 để chuyển trí nhớ màn hình thành phản xạ cầm bút thật.',
    ],
    theorySections: [
      {
        id: 'd07-sec1',
        title: 'Bản Đồ Tự Kiểm Tra Cuối Tuần 1 — 4 Mốc Nền Tảng Trước Khi Sang Tuần 2',
        badge: 'Cột mốc Tuần 1',
        summary:
          'Chúc mừng bạn đã đi hết 6 ngày đầu tiên đầy thử thách! Trước khi bước sang Tuần 2 (nối 2 âm tiết thành biến điệu và bắt đầu ghép câu ngữ pháp), Ngày 7 dành trọn cho việc kiểm tra lại 4 trụ cột Khai Âm & Dựng Nét để bảo đảm không có lỗ hổng âm thanh hay bút thuận nào đi theo bạn về sau.',
        visualId: 'stroke-rules-7',
        visualCaption: 'Tổng hợp nhanh 7 quy tắc bút thuận — kim chỉ nam cho toàn bộ 328 chữ và mọi chữ Hán bạn gặp trong tương lai.',
        bullets: [
          'Trụ cột 1 — 21 Thanh mẫu: Đã tách rõ bật hơi (p, t, k, q, c, ch) vs không bật hơi (b, d, g, j, z, zh) và uốn lưỡi (zh, ch, sh, r) vs lưỡi phẳng (z, c, s).',
          'Trụ cột 2 — 36 Vận mẫu: Đã nhớ bỏ chấm ü sau j/q/x/y, đọc "i" biến âm sau z/c/s/zh/ch/sh/r, tách mũi -n vs -ng và đặt dấu thanh theo a > o > e > i/u/ü (iu/ui đặt sau).',
          'Trụ cột 3 — 4 Thanh đơn Chao 1–5: Giữ Thanh 1 cao phẳng (55), Thanh 2 lên mượt (35), Thanh 3 trầm đáy (214), Thanh 4 rơi gọn (51) đạt ≥ 80% khi đo micro.',
          'Trụ cột 4 — 8 Nét chữ 永 & 7 Quy tắc bút thuận: Luôn kéo nét Gập (折) liền 1 nét, viết chữ 火 hai chấm trước, và luôn "Vào nhà trước, đóng cửa sau" ở 日, 国.',
        ],
        table: {
          headers: ['Trụ cột Tuần 1', 'Dấu hiệu đã đạt chuẩn ✅', 'Cách vá nhanh nếu còn yếu'],
          rows: [
            ['Thanh điệu đơn', 'Đo micro 4 thanh đạt ≥ 80% trên 3 âm tiết', 'Nhìn lại biểu đồ Chao 1–5, hạ trầm hơn ở T3'],
            ['Bật hơi & Uốn lưỡi', 'Nghe 10 cặp âm đạt ≥ 7/10 câu', 'Luyện lại bài test tờ giấy 2 phút mỗi sáng'],
            ['7 Quy tắc bút thuận', 'Mini-Quiz 10 câu đạt ≥ 8/10', 'Ôn lại Quy tắc 6 (日/国) và Quy tắc 7 (小/水)'],
            ['Cảm giác cầm bút', 'Viết tay 1 trang giấy 米字格 Chặng 1', 'Dùng bút gel 0.5mm, viết chậm dừng rõ cuối nét'],
          ],
        },
        examples: [
          { hanzi: '永', pinyin: 'yǒng', gloss: 'Chữ tổng hợp 8 thế bút gốc — kiểm tra lại 5 nét liền', speakText: '永', practiceChar: '永' },
          { hanzi: '国', pinyin: 'guó', gloss: 'Kiểm tra Quy tắc 6: đóng nét ngang đáy sau cùng', speakText: '国', practiceChar: '国' },
          { hanzi: '水', pinyin: 'shuǐ', gloss: 'Kiểm tra Quy tắc 7 (trục giữa trước) & vần ui = uei', speakText: '水', practiceChar: '水' },
          { hanzi: '火', pinyin: 'huǒ', gloss: 'Kiểm tra thứ tự 2 chấm lửa trước, chữ 人 ở giữa sau', speakText: '火', practiceChar: '火' },
        ],
      },
      {
        id: 'd07-sec2',
        title: 'Quy Trình Vàng Anki + Hán Ngữ Studio (30 Phút/Ngày) — Học Gọn Mà Chắc',
        badge: 'Chiến lược học',
        summary:
          'Rất nhiều người tự học bỏ cuộc ở tuần 2–3 vì làm trùng việc trên 3–4 app thẻ từ vựng khác nhau nhưng lại không nói được câu nào và quên sạch cách viết. Triết lý của Hán Ngữ Studio là làm "bạn đồng hành kỹ năng chủ động" cho Anki: hai công cụ chia việc rạch ròi, 0% trùng lặp.',
        visualId: 'anki-30min-cycle',
        visualCaption: 'Chu trình 30 phút/ngày cân bằng giữa trí nhớ lặp lại ngắt quãng (Anki) và 5 kỹ năng đầu ra chủ động (Hán Ngữ Studio).',
        bullets: [
          '10–12 phút trên Anki (App ngoài): Chỉ lo ôn Review đến hạn và thêm tối đa 8–12 thẻ mới/ngày để não quen mặt chữ & nghĩa — không cần cố vẽ tay trên điện thoại lúc đang ôn thẻ.',
          '6 phút Khởi động Phát âm & Thanh điệu %: Ghi âm đo cao độ thanh điệu hoặc luyện tai cặp âm theo đúng bài Ngày hôm nay trong Lộ trình 30 Ngày.',
          '6 phút "Kèm Anki" trong Phòng Viết: Copy đúng 3–5 chữ bạn hay bấm "Again" trên Anki dán vào thanh Kèm Anki để tách bộ thủ và viết chấm % chạm mốc ≥ 85%. Một lần viết đúng nét + hiểu bộ thủ bằng 15 lần nhìn lướt thẻ!',
          '6–8 phút Ngữ pháp / Hội thoại / Gõ IME: Đưa từ vựng từ trí nhớ thụ động thành câu nói, câu gõ thực tế. Cuối tuần in 1 tờ giấy 米字格 viết tay 5 phút trên giấy thật để khóa trí nhớ cơ bắp.',
        ],
        table: {
          headers: ['Khung giờ', 'Công cụ', 'Nhiệm vụ duy nhất', 'Lợi ích cốt lõi'],
          rows: [
            ['Phút 1–12', 'Anki (App ngoài)', 'Ôn Review + ≤ 10 thẻ mới', 'Giữ trí nhớ từ vựng dài hạn (SRS)'],
            ['Phút 13–18', 'Phát âm / Tai nghe', 'Đo micro % hoặc nghe cặp âm', 'Sửa giọng & mở tai theo phản hồi số'],
            ['Phút 19–24', 'Phòng Viết (Kèm Anki)', 'Viết % 3–5 chữ hay quên', 'Khắc sâu bộ thủ & thứ tự nét'],
            ['Phút 25–30', 'Ngữ pháp / Hội thoại', 'Xếp câu, tìm lỗi, nhại thoại', 'Biết nói & gõ câu chuẩn thực tế'],
          ],
        },
        examples: [
          { hanzi: '学习', pinyin: 'xuéxí', gloss: 'Học tập — kết hợp nghe (xué = x+üe) và thực hành đều mỗi ngày', speakText: '学习', practiceChar: '学' },
          { hanzi: '写字', pinyin: 'xiězì', gloss: 'Viết chữ — chuyển trí nhớ mặt chữ thành phản xạ cơ tay', speakText: '写字', practiceChar: '写' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd07-q1',
        question: 'Trong chu trình phối hợp 30 phút/ngày giữa Anki và Hán Ngữ Studio, cách xử lý tốt nhất khi bạn gặp 3 chữ Hán cứ bấm "Again" mãi trên Anki là gì?',
        options: [
          'Tăng thêm 30 thẻ mới mỗi ngày trên Anki để học bù.',
          'Dán đúng 3 chữ đó vào chế độ Kèm Anki trong Phòng Viết để tách bộ thủ và tự viết chấm điểm %.',
          'Bỏ qua chữ Hán, chỉ học mỗi Pinyin.',
        ],
        correctIndex: 1,
        explanation:
          'Quá chính xác! Khi não không phân biệt được mặt chữ trên thẻ, việc tách bộ thủ và kéo tay viết đúng bút thuận 2–3 lượt sẽ khóa chặt hình ảnh chữ trong trí nhớ.',
      },
      {
        id: 'd07-q2',
        question: 'Tại sao cuối Tuần 1 bạn nên in 1 tờ giấy ô 米字格 để viết tay 5 phút trên giấy thật?',
        options: [
          'Vì luyện trên giấy giúp cảm nhận lực nhấn bút, điểm dừng góc gập và tạo trí nhớ cơ tay bền hơn hẳn chỉ vuốt màn hình.',
          'Vì bắt buộc phải viết bằng bút lông mới học được HSK 1.',
          'Để thay thế hoàn toàn việc học phát âm và ngữ pháp.',
        ],
        correctIndex: 0,
        explanation:
          'Chính xác! Chỉ cần 5 phút mỗi cuối tuần với bút gel 0.5mm trên giấy ô 米字格, nét chữ của bạn sẽ đẹp và nhớ lâu gấp đôi.',
      },
    ],
    practiceIntro:
      'Hãy hoàn tất 4 nhiệm vụ cột mốc Tuần 1 để đóng triện tuần đầu tiên thật rực rỡ trước khi bước sang Tuần 2: Biến Điệu & Khung Câu!',
    tasks: [
      {
        id: 'd07-t1',
        title: 'Sát hạch 4 thanh đơn bằng micro trên 3 âm tiết (ma / ba / shi)',
        detail: 'Mở Phòng Thanh Điệu %, ghi âm đo cao độ 4 thanh đơn để kiểm định độ ổn định đường cong Chao 55 / 35 / 214 / 51.',
        passCriteria: 'Đạt ≥ 80% trên cả 4 thanh đơn ở ít nhất 2 âm tiết khác nhau',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 7,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd07-t2',
        title: 'Hoàn thành Mini-Quiz 10 câu 7 Quy Tắc Bút Thuận',
        detail: 'Vào Phòng Viết → 7 Quy Tắc và làm trọn bộ câu hỏi trắc nghiệm "Nét nào viết trước?" để chốt vững phản xạ bút thuận.',
        passCriteria: 'Đạt tối thiểu 8/10 câu đúng trong Mini-Quiz 7 Quy Tắc',
        targetTab: 'writing',
        targetSubTab: 'rules',
        durationMin: 6,
        skillTag: 'Viết nét %',
      },
      {
        id: 'd07-t3',
        title: 'In hoặc lưu PDF 1 tờ giấy luyện tay 米字格 Chặng 1',
        detail: 'Mở Thư Viện Tài Nguyên → In Giấy Ô Mễ Tự Cách, chọn bộ "Chặng 1 — 16 Chữ Nét Đơn & Khung Gốc" và lưu PDF hoặc in 1 trang A4.',
        passCriteria: 'Tạo thành công bản in/PDF giấy 米字格 Chặng 1 và viết tay ít nhất 1 hàng mẫu',
        targetTab: 'resources',
        targetSubTab: 'worksheets',
        targetResourceId: 'ws-stage1',
        durationMin: 6,
        skillTag: 'Tài nguyên',
      },
      {
        id: 'd07-t4',
        title: 'Đọc nhanh Hướng dẫn "Quy Trình Vàng Anki + Studio 30 Phút/Ngày"',
        detail: 'Mở mục Hướng Dẫn Học trong Thư Viện Tài Nguyên để chốt lịch học cố định cho Tuần 2 mà không bị quá tải Review.',
        passCriteria: 'Xem đủ 4 bước trong quy trình 30 phút và chọn khung giờ cố định cho tuần tới',
        targetTab: 'resources',
        targetSubTab: 'guides',
        targetResourceId: 'guide-anki-30min',
        durationMin: 5,
        skillTag: 'Tài nguyên',
      },
    ],
    tipForViet:
      'Đừng sốt ruột nếu một vài cặp âm (như zh/z hay -n/-ng) mới đúng 70–80%! Phát âm là kỹ năng cơ miệng — chỉ cần duy trì 5 phút mỗi ngày, sang Tuần 2–3 tai và lưỡi sẽ tự bật nhảy vượt bậc.',
    ankiPairingNote:
      'Tổng kết cuối tuần: mở Sổ Tay Pinyin 1 trang trong Tài Nguyên để rà nhanh 5 từ bạn hay đọc vấp nhất trong Anki tuần qua.',
  },

  // ==================== NGÀY 8 ====================
  {
    day: 8,
    week: 2,
    title: 'Biến Điệu 3+3 → 2+3 (你好), Cặp Thanh Hàng T1 & Ngữ Pháp #1 (S+V+O)',
    subtitle: 'Bắt đầu nối hai âm tiết mượt mà theo quy tắc biến điệu và đặt những câu tiếng Trung đầu tiên',
    estimatedMin: 22,
    focusPillars: ['Thanh điệu %', 'Ngữ pháp'],
    learningOutcomes: [
      'Hiểu và đọc chuẩn quy tắc biến điệu sống còn đầu tiên: Thanh 3 + Thanh 3 → Thanh 2 + Thanh 3 (你好 đọc ní hǎo, 很好 đọc hén hǎo).',
      'Kiểm soát ổn định cao độ Hàng Thanh 1 (1-1, 1-2, 1-3, 1-4) trên Ma trận 16 Cặp Thanh mà không để âm đầu tụt xuống.',
      'Ghép trôi chảy câu trần thuật khung S + V + O với hệ đại từ nhân xưng (我 你 您 他 她 + 们) và tránh bẫy gắn 们 vào đồ vật.',
    ],
    theorySections: [
      {
        id: 'd08-sec1',
        title: 'Biến Điệu Sống Còn #1: Thanh 3 + Thanh 3 → Thanh 2 + Thanh 3 (你好 = ní hǎo!)',
        badge: 'Biến điệu · Sandhi',
        summary:
          'Từ Tuần 2, bạn chuyển từ đọc âm tiết rời sang ghép từ 2 âm tiết và câu hoàn chỉnh. Khi hai Thanh 3 trầm sâu (214 + 214) đứng sát nhau, cổ họng rất mệt nếu phải tụt xuống đáy hai lần liên tiếp — nên người Trung Quốc tự động đổi âm đầu thành Thanh 2 đi lên (35)!',
        visualId: 'sandhi-33-bu-yi',
        visualCaption: 'Khi hai Thanh 3 đi liền nhau, âm thứ nhất nâng thành Thanh 2 (35), âm thứ hai giữ Thanh 3. Lưu ý: Pinyin trên sách vẫn giữ nguyên dấu gốc!',
        bullets: [
          'Công thức vàng: T3 + T3 → đọc như T2 + T3. Ví dụ: 你好 (viết nǐ hǎo → đọc ní hǎo), 很好 (viết hěn hǎo → đọc hén hǎo), 可以 (viết kěyǐ → đọc kéyǐ).',
          'Bẫy sách giáo khoa & Anki: Phiên âm Pinyin trên sách, từ điển và thẻ Anki LUÔN viết dấu gốc (nǐ hǎo), KHÔNG viết thành ní hǎo! Mắt thấy 2 dấu hỏi đi liền nhau, miệng phải tự động đổi âm đầu lên Thanh 2.',
          'Chuỗi 3 thanh ba (3 + 3 + 3): Tách theo cụm nghĩa (1+2 hoặc 2+1). Với câu "Tôi rất khỏe" 我很好 = 我 + (很好) → wǒ hén hǎo (hoặc đọc nhanh thành wó hén hǎo).',
          'Hàng Thanh 1 (1-1, 1-2, 1-3, 1-4): Khi nối từ bắt đầu bằng Thanh 1 (như 咖啡 kāfēi, 中国 Zhōngguó, 开始 kāishǐ, 高兴 gāoxìng), bí quyết là neo chặt âm đầu ở đỉnh 55 phẳng tắp rồi mới chuyển nhịp sang âm 2!',
        ],
        table: {
          headers: ['Chữ Hán', 'Pinyin viết gốc', 'Cách đọc thật (biến điệu)', 'Nghĩa'],
          rows: [
            ['你好', 'nǐ hǎo (3+3)', 'ní hǎo (2+3)', 'Xin chào'],
            ['很好', 'hěn hǎo (3+3)', 'hén hǎo (2+3)', 'Rất tốt / rất khỏe'],
            ['可以', 'kěyǐ (3+3)', 'kéyǐ (2+3)', 'Có thể / được'],
            ['我很好', 'wǒ hěn hǎo (3+3+3)', 'wǒ hén hǎo (bán 3 + 2 + 3)', 'Tôi rất khỏe'],
          ],
        },
        examples: [
          { hanzi: '你好', pinyin: 'nǐ hǎo → ní hǎo', gloss: 'Xin chào — 3+3 biến điệu thành 2+3', speakText: '你好', practiceChar: '你' },
          { hanzi: '很好', pinyin: 'hěn hǎo → hén hǎo', gloss: 'Rất tốt — âm đầu 很 lướt lên như thanh 2', speakText: '很好', practiceChar: '好' },
          { hanzi: '咖啡', pinyin: 'kāfēi (1-1)', gloss: 'Cà phê — hàng T1: hai đỉnh 55 nối phẳng bằng nhau', speakText: '咖啡', practiceChar: '咖' },
          { hanzi: '中国', pinyin: 'Zhōngguó (1-2)', gloss: 'Trung Quốc — T1 cao phẳng rồi hạ nhẹ về 3 và vút lên 5', speakText: '中国', practiceChar: '中' },
        ],
      },
      {
        id: 'd08-sec2',
        title: 'Ngữ Pháp #1: Trật Tự Câu S + V + O & Đại Từ Nhân Xưng (们)',
        badge: 'Ngữ pháp · g01',
        summary:
          'Tin cực vui cho người Việt: khung câu trần thuật cơ bản của tiếng Trung GIỐNG HỆT tiếng Việt — Chủ ngữ (S) + Động từ (V) + Tân ngữ (O) — và động từ tiếng Trung KHÔNG BAO GIỜ chia theo ngôi (I/he/they) hay biến đổi đuôi như tiếng Anh!',
        visualId: 'grammar-svo-vs-de',
        visualCaption: 'Khung xương S + V + O song song hoàn hảo giữa tiếng Việt và tiếng Trung (khác hẳn cụm định ngữ 的 sẽ học ở Ngày 11).',
        bullets: [
          'Đại từ số ít cốt lõi: 我 (wǒ — tôi), 你 (nǐ — bạn), 您 (nín — ngài/thầy cô, lịch sự), 他 (tā — anh ấy), 她 (tā — cô ấy), 它 (tā — nó/đồ vật). Lưu ý 他/她/它 đọc GIỐNG HỆT NHAU là tā, chỉ khác bộ thủ mặt chữ (亻 · 女 · 宀)!',
          'Tạo đại từ số nhiều bằng cách gắn 们 (men — thanh nhẹ): 我们 (chúng tôi), 你们 (các bạn), 他们 (họ — nam hoặc hỗn hợp), 她们 (họ — toàn nữ).',
          'Bẫy cực hay gặp: 们 CHỈ dùng cho đại từ nhân xưng và danh từ chỉ NGƯỜI (như 朋友们 — các bạn, 老师们 — các thầy cô). TUYỆT ĐỐI KHÔNG gắn 们 sau đồ vật (*茶们, *书们 là SAI!) và KHÔNG dùng 们 khi trước danh từ đã có số đếm (*三个学生们 là SAI!).',
        ],
        table: {
          headers: ['Ngôi', 'Số ít', 'Số nhiều (+ 们)', 'Lưu ý quan trọng'],
          rows: [
            ['Ngôi 1', '我 (wǒ — tôi)', '我们 (wǒmen)', 'Không đổi hình thức dù làm S hay O'],
            ['Ngôi 2', '你 (nǐ) · 您 (nín lịch sự)', '你们 (nǐmen)', 'Không có *您们 trong giao tiếp chuẩn'],
            ['Ngôi 3', '他 (anh) · 她 (cô) · 它 (nó)', '他们 · 她们 · 它们', 'Cùng đọc tā, khác bộ thủ mặt chữ'],
          ],
        },
        examples: [
          { hanzi: '我喝茶。', pinyin: 'Wǒ hē chá.', gloss: 'Tôi uống trà (S: 我 + V: 喝 + O: 茶)', speakText: '我喝茶', practiceChar: '喝' },
          { hanzi: '我们看书。', pinyin: 'Wǒmen kàn shū.', gloss: 'Chúng tôi đọc sách (động từ 看 giữ nguyên dạng)', speakText: '我们看书', practiceChar: '书' },
          { hanzi: '她学汉语。', pinyin: 'Tā xué Hànyǔ.', gloss: 'Cô ấy học tiếng Hán (chữ 她 mang bộ Nữ 女)', speakText: '她学汉语', practiceChar: '汉' },
          { hanzi: '他们吃饭。', pinyin: 'Tāmen chī fàn.', gloss: 'Họ ăn cơm (们 gắn sau đại từ chỉ người)', speakText: '他们吃饭', practiceChar: '饭' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd08-q1',
        question: 'Trên thẻ Anki hiện cụm từ "可以 (kěyǐ)" gồm hai Thanh 3 đứng liền nhau. Bạn phải đọc ra miệng thế nào mới chuẩn bản xứ?',
        options: [
          'Đọc trầm cong cả hai âm tiết: kě — yǐ.',
          'Đổi âm tiết đầu lên Thanh 2: kéyǐ (2+3).',
          'Đổi âm tiết sau lên Thanh 2: kěyí (3+2).',
        ],
        correctIndex: 1,
        explanation:
          'Chính xác! Trong quy tắc 3 + 3 → 2 + 3, âm tiết ĐỨNG TRƯỚC luôn đổi thành Thanh 2 (ké), còn âm tiết sau giữ Thanh 3 (yǐ).',
      },
      {
        id: 'd08-q2',
        question: 'Câu nào dưới đây ĐÚNG ngữ pháp tiếng Trung khi muốn nói "Chúng tôi đọc sách"?',
        options: [
          '我 看 书 们。 (Wǒ kàn shū men.)',
          '我们 看 书。 (Wǒmen kàn shū.)',
          '我们 书 看。 (Wǒmen shū kàn.)',
        ],
        correctIndex: 1,
        explanation:
          'Chuẩn xác! Tiếng Trung theo trật tự S + V + O (我们 + 看 + 书), và 们 chỉ gắn sau đại từ/danh từ chỉ người chứ không bao giờ gắn sau đồ vật như 书.',
      },
    ],
    practiceIntro:
      'Hãy mở Lab Biến Điệu để nghe trực tiếp hiệu ứng 3+3 → 2+3, chấm điểm % Hàng Thanh 1 trên Ma trận 16 Cặp Thanh và chinh phục trọn 3 bài tập Ngữ pháp #1!',
    tasks: [
      {
        id: 'd08-t1',
        title: 'Thực hành Biến điệu 3+3 → 2+3 trong Lab Biến Điệu',
        detail: 'Mở Bảng Pinyin → Lab Biến Điệu, nghe và nhẩm đọc chuỗi 你好, 很好, 可以, 我很好 để miệng tự động bật lên Thanh 2 khi thấy 3+3.',
        passCriteria: 'Đọc trôi chảy cả 4 cụm 3+3 thành 2+3 mà không bị khựng hai dấu hỏi liên tiếp',
        targetTab: 'pronunciation',
        targetSubTab: 'pinyin',
        durationMin: 6,
        skillTag: 'Pinyin',
      },
      {
        id: 'd08-t2',
        title: 'Chấm điểm % Ma trận 16 Cặp Thanh — Hàng Thanh 1 (1-1, 1-2, 1-3, 1-4)',
        detail: 'Mở Phòng Thanh Điệu % → Ma trận 16 Cặp Thanh, giữ âm đầu cao phẳng (55) rồi ghi âm chấm điểm lần lượt 4 ô hàng đầu tiên.',
        passCriteria: 'Phủ xanh hoặc đạt ≥ 75% ở cả 4 cặp thanh hàng T1 (1-1, 1-2, 1-3, 1-4)',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 8,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd08-t3',
        title: 'Học & hoàn thành bài tập Ngữ pháp #1: S + V + O & Đại từ (g01)',
        detail: 'Vào Phòng Ngữ Pháp bài g01, làm trọn bộ Xếp câu, Tìm lỗi và Điền khuyết để nắm chắc khung S+V+O và cách dùng 们.',
        passCriteria: 'Hoàn thành 100% bài tập Xếp câu, Tìm lỗi và Điền khuyết của bài g01',
        targetTab: 'grammar',
        targetLessonId: 'g01',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
    ],
    tipForViet:
      'Đừng bao giờ đọc "nǐ hǎo" nặng hai dấu hỏi kề nhau khiến câu nghe đứt quãng! Lướt âm "ní" lên nhẹ nhàng rồi mới hạ trầm sang "hǎo" — chỉ một chi tiết này thôi đã làm câu chào của bạn tự nhiên gấp 5 lần.',
    ankiPairingNote:
      'Từ tuần 2 trở đi, mỗi lần Anki hiện từ ghép 2 âm tiết (như 中国, 老师, 咖啡, 你好), hãy tự gọi tên cặp thanh điệu của nó (1-2, 3-1, 1-1, 3-3→2-3) trước khi đọc to!',
  },

  // ==================== NGÀY 9 ====================
  {
    day: 9,
    week: 2,
    title: 'Biến Điệu 不 & 一, Cặp Thanh Hàng T2, Ngữ Pháp #2 (是) & Bộ Thủ Con Người',
    subtitle: 'Chốt toàn bộ quy tắc biến điệu 不/一, khóa bẫy dịch 是 và giải mã 10 bộ thủ cơ thể người',
    estimatedMin: 24,
    focusPillars: ['Thanh điệu %', 'Ngữ pháp', 'Bộ thủ'],
    learningOutcomes: [
      'Thuộc lòng toàn bộ quy tắc biến điệu của hai chữ tần suất cao nhất tiếng Trung: 不 (bù → bú trước T4) và 一 (yī → yí trước T4; yì trước T1/T2/T3).',
      'Sử dụng chuẩn câu định danh A 是 / 不是 B (chỉ nối hai DANH TỪ!) và tránh tuyệt đối lỗi dịch kiểu tiếng Anh "*我是很忙".',
      'Nhận diện 10 bộ thủ nhóm Con người & Cơ thể (亻 口 女 子 扌 心 目 耳 足 讠) theo âm Hán-Việt để đoán nghĩa và nhớ mặt chữ nhanh gấp 3 lần.',
    ],
    theorySections: [
      {
        id: 'd09-sec1',
        title: 'Biến Điệu Sống Còn #2: Quy Tắc Đổi Thanh Của 不 (bù) và 一 (yī)',
        badge: 'Biến điệu · 不 & 一',
        summary:
          'Bên cạnh biến điệu 3+3, chỉ còn đúng HAI chữ duy nhất trong tiếng Trung có quy tắc đổi thanh đặc biệt là 不 (không) và 一 (một) — nhưng chúng xuất hiện trong gần như mọi câu giao tiếp hằng ngày! Nắm trọn bảng 6 dòng dưới đây là bạn đã hoàn tất 100% biến điệu tiếng Trung.',
        visualId: 'sandhi-33-bu-yi',
        visualCaption: 'Sơ đồ biến điệu 不 và 一: Cả hai đều bật lên Thanh 2 (bú / yí) khi đứng trước Thanh 4; riêng 一 chuyển sang Thanh 4 (yì) trước Thanh 1, 2, 3.',
        bullets: [
          'Chữ 不 (thanh gốc là T4: bù): Đứng một mình, cuối câu hoặc trước T1/T2/T3 thì GIỮ NGUYÊN bù (不吃 bù chī, 不忙 bù máng, 不好 bù hǎo). Chỉ cần đứng TRƯỚC THANH 4 lập tức đổi thành Thanh 2 bú (不是 bú shì, 不对 bú duì, 不客气 bú kèqi)!',
          'Chữ 一 (thanh gốc là T1: yī): Khi đếm số, số thứ tự, ngày tháng, số điện thoại thì GIỮ NGUYÊN yī (一二三, 第一 dì-yī, 星期一).',
          'Khi 一 đi kèm lượng từ hoặc đứng trong cụm từ: Trước THANH 4 đổi thành Thanh 2 yí (一个 yí gè, 一下 yíxià, 一样 yíyàng); trước THANH 1, 2, 3 đổi thành Thanh 4 yì (一天 yì tiān, 一年 yì nián, 一本 yì běn)!',
          'Mẹo nhớ siêu tốc 1 giây: "Trước Thanh 4 → Cả 不 và 一 đều bật lên Thanh 2 (bú / yí)! Riêng 一 trước các thanh còn lại (1, 2, 3) → Rơi xuống Thanh 4 (yì)!"',
        ],
        table: {
          headers: ['Chữ', 'Vị trí / Ngữ cảnh', 'Đọc thành', 'Ví dụ cửa miệng'],
          rows: [
            ['不 (bù)', 'Trước Thanh 1, 2, 3 hoặc đứng riêng', 'Giữ bù (T4)', '不吃 bù chī · 不忙 bù máng · 不好 bù hǎo'],
            ['不 (bù)', 'Trước Thanh 4', 'Đổi bú (T2)', '不是 bú shì · 不对 bú duì · 不客气 bú kèqi'],
            ['一 (yī)', 'Đếm số, thứ tự, số điện thoại', 'Giữ yī (T1)', '一二三 · 第一 dì-yī · 星期一'],
            ['一 (yī)', 'Trước Thanh 4', 'Đổi yí (T2)', '一个 yí gè · 一下 yíxià · 一样 yíyàng'],
            ['一 (yī)', 'Trước Thanh 1, 2, 3', 'Đổi yì (T4)', '一天 yì tiān · 一年 yì nián · 一本 yì běn'],
          ],
        },
        examples: [
          { hanzi: '不是', pinyin: 'bù shì → bú shì', gloss: 'Không phải — 不 trước thanh 4 (shì) đổi thành bú!', speakText: '不是', practiceChar: '是' },
          { hanzi: '一个', pinyin: 'yī gè → yí gè', gloss: 'Một cái — 一 trước thanh 4 (gè) đổi thành yí!', speakText: '一个', practiceChar: '个' },
          { hanzi: '一天', pinyin: 'yī tiān → yì tiān', gloss: 'Một ngày — 一 trước thanh 1 (tiān) đổi thành yì!', speakText: '一天', practiceChar: '天' },
          { hanzi: '星期一', pinyin: 'xīngqīyī', gloss: 'Thứ Hai — số thứ tự nên 一 giữ nguyên thanh 1 yī', speakText: '星期一', practiceChar: '星' },
        ],
      },
      {
        id: 'd09-sec2',
        title: 'Ngữ Pháp #2: Câu Chữ 是 (A 是 / 不是 B) — Quy Tắc Chỉ Nối Hai Danh Từ',
        badge: 'Ngữ pháp · g02',
        summary:
          'Chữ 是 (shì) có nghĩa là "là", dùng để định danh, giới thiệu nghề nghiệp, quốc tịch hoặc tên gọi (A là B). Cạm bẫy kinh điển mà hơn 80% người học tiếng Anh sang tiếng Trung mắc phải là dùng 是 như "am/is/are" đặt trước tính từ!',
        bullets: [
          'Khẳng định: A + 是 + Danh từ B (我是越南人 — Tôi là người Việt Nam; 他是老师 — Anh ấy là giáo viên).',
          'Phủ định: A + 不是 (bú shì!) + Danh từ B (我不是学生 — Tôi không phải học sinh). Nhớ biến điệu bú shì ngay khi đọc!',
          'CẤM TUYỆT ĐỐI: KHÔNG đặt 是 trực tiếp trước tính từ! Không nói *我是很忙 hay *今天是热 (cách nói với tính từ sẽ học trọn vẹn vào Ngày 10 với chữ 很).',
          'Hàng Thanh 2 (2-1, 2-2, 2-3, 2-4): Kết hợp luyện 4 cặp thanh bắt đầu bằng Thanh 2 (明天 míngtiān, 人民 rénmín, 牛奶 niúnǎi, 学习 xuéxí / 回答 huídá) — bắt đầu từ giữa giọng rồi vút lên mượt mà.',
        ],
        examples: [
          { hanzi: '我是越南人。', pinyin: 'Wǒ shì Yuènánrén.', gloss: 'Tôi là người Việt Nam (A + 是 + Danh từ B)', speakText: '我是越南人', practiceChar: '越' },
          { hanzi: '他是老师。', pinyin: 'Tā shì lǎoshī.', gloss: 'Anh ấy là thầy giáo', speakText: '他是老师', practiceChar: '师' },
          { hanzi: '我不是学生。', pinyin: 'Wǒ bú shì xuésheng.', gloss: 'Tôi không phải học sinh (nhớ đọc bú shì!)', speakText: '我不是学生', practiceChar: '学' },
          { hanzi: '这是汉语书。', pinyin: 'Zhè shì Hànyǔ shū.', gloss: 'Đây là sách tiếng Hán', speakText: '这是汉语书', practiceChar: '这' },
        ],
      },
      {
        id: 'd09-sec3',
        title: 'Bản Đồ 10 Bộ Thủ Nhóm Con Người & Cơ Thể — Mượn Thế Mạnh Hán-Việt',
        badge: 'Bộ thủ · Nhóm 1',
        summary:
          'Người Việt có lợi thế khổng lồ khi học chữ Hán nhờ kho từ Hán-Việt! Hơn 80% chữ Hán là chữ hình thanh gồm 1 phần chỉ nghĩa (Bộ thủ) + 1 phần gợi âm. Chỉ cần nắm 10 bộ thủ Con người hôm nay, bạn sẽ nhìn ra ngay logic ẩn sau hàng chục chữ quen thuộc.',
        visualId: 'radical-positions',
        visualCaption: 'Vị trí đặt bộ thủ trong chữ ghép: các bộ Con người (亻, 口, 女, 扌, 讠) thường thu gọn sang 1/3 bên trái ô chữ.',
        bullets: [
          'Nhóm danh tính con người: 亻 (Nhân đứng — 你, 他, 们), 女 (Nữ — 妈, 姐, 好), 子 (Tử/con cái — 字, 学).',
          'Nhóm giác quan & lời nói: 口 (Khẩu/miệng — 吃, 喝, 叫), 讠 (Ngôn/lời nói — 说, 话, 语, 谢), 目 (Mục/mắt — 看, 睡), 耳 (Nhĩ/tai — 听, 耳).',
          'Nhóm tay chân & cảm xúc: 扌 (Thủ/bàn tay — 打, 找, 把), 足 (Túc/chân — 跳, 跟), 心 / 忄 (Tâm/trái tim — 思, 想, 忙).',
          'Mẹo phân tích 1 giây: Chữ 忙 (máng — bận) gồm 忄 (tâm) + 亡 (vong/mất) → "bận đến mất cả tâm trí"! Chữ 话 (huà — lời nói) gồm 讠 (ngôn) + 舌 (lưỡi)!',
        ],
        table: {
          headers: ['Bộ thủ', 'Hán-Việt', 'Ý nghĩa gợi nhớ', 'Chữ ghép quen thuộc'],
          rows: [
            ['人 → 亻', 'Nhân đứng', 'Người / đại từ', '你 (bạn) · 他 (anh) · 们 (số nhiều)'],
            ['口 / 讠', 'Khẩu / Ngôn', 'Miệng ăn uống / Lời nói', '吃 喝 叫 · 说 话 语 谢'],
            ['女 / 子', 'Nữ / Tử', 'Phụ nữ / Con trẻ', '妈 姐 妹 · 好 (Nữ + Tử) · 学'],
            ['扌 / 心(忄)', 'Thủ / Tâm', 'Thao tác tay / Cảm xúc', '打 找 · 思 想 忙 (Tâm đứng)'],
          ],
        },
        examples: [
          { hanzi: '你', pinyin: 'nǐ', gloss: 'Bạn — bộ 亻 (Nhân đứng bên trái) chỉ người', speakText: '你', practiceChar: '你' },
          { hanzi: '吃', pinyin: 'chī', gloss: 'Ăn — bộ 口 (Khẩu) chỉ hành động của miệng', speakText: '吃', practiceChar: '吃' },
          { hanzi: '说', pinyin: 'shuō', gloss: 'Nói — bộ 讠 (Ngôn) xuất hiện trong hầu hết từ về ngôn ngữ', speakText: '说', practiceChar: '说' },
          { hanzi: '想', pinyin: 'xiǎng', gloss: 'Nghĩ/muốn — bộ 心 (Tâm) nằm đỡ bên dưới', speakText: '想', practiceChar: '想' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd09-q1',
        question: 'Trong hai cụm từ "一个 (1 cái)" và "一天 (1 ngày)", chữ 一 lần lượt đọc biến điệu thế nào?',
        options: [
          'Cả hai đều đọc là yī (thanh 1).',
          '一个 đọc yí gè (T2 vì đứng trước T4); 一天 đọc yì tiān (T4 vì đứng trước T1).',
          '一个 đọc yì gè (T4); 一天 đọc yí tiān (T2).',
        ],
        correctIndex: 1,
        explanation:
          'Quá xuất sắc! Nhớ quy tắc đối xứng của 一: trước Thanh 4 → bật lên Thanh 2 (yí gè); trước Thanh 1, 2, 3 → rơi xuống Thanh 4 (yì tiān, yì nián, yì běn).',
      },
      {
        id: 'd09-q2',
        question: 'Câu nào dưới đây MẮC LỖI NGỮ PHÁP với chữ 是?',
        options: [
          '她是我的老师。 (Cô ấy là giáo viên của tôi.)',
          '我是很忙。 (Tôi rất bận.)',
          '我不是中国人。 (Tôi không phải người Trung Quốc.)',
        ],
        correctIndex: 1,
        explanation:
          'Chính xác! "忙" (bận) là TÍNH TỪ nên tuyệt đối không đặt 是 phía trước. Chữ 是 chỉ nối hai danh từ (A là B).',
      },
    ],
    practiceIntro:
      'Bây giờ hãy đo điểm % Hàng Thanh 2 kèm luyện biến điệu 不/一, hoàn thành bài Ngữ pháp #2 (是) và khám phá 10 bộ thủ Con người trong Phòng Viết!',
    tasks: [
      {
        id: 'd09-t1',
        title: 'Chấm điểm % Ma trận Cặp Thanh — Hàng Thanh 2 (2-1..2-4) & Biến điệu 不/一',
        detail: 'Mở Phòng Thanh Điệu %, hoàn thành 4 ô Hàng T2 (2-1, 2-2, 2-3, 2-4) và đọc lại 4 cụm biến điệu 不是 (bú shì), 一个 (yí gè), 一天 (yì tiān), 一本 (yì běn).',
        passCriteria: 'Đạt ≥ 75% ở cả 4 ô hàng T2 và đọc chuẩn biến điệu 不/一 không nhầm',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 8,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd09-t2',
        title: 'Học & hoàn thành bài tập Ngữ pháp #2: Câu chữ 是 (g02)',
        detail: 'Vào Phòng Ngữ Pháp bài g02, hoàn thành Xếp câu, Tìm lỗi và Điền khuyết — chú ý phát hiện bẫy đặt 是 trước tính từ.',
        passCriteria: 'Hoàn thành 100% bài tập g02 và không mắc lỗi dùng 是 với tính từ',
        targetTab: 'grammar',
        targetLessonId: 'g02',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd09-t3',
        title: 'Khám phá 10 Bộ thủ Con người & Cơ thể trong tab 45 Bộ Thủ',
        detail: 'Mở Phòng Viết → 45 Bộ Thủ → lọc nhóm Con người (亻 口 女 子 扌 心 目 耳 足 讠), bấm nghe Hán-Việt và tập viết chữ gốc 人 hoặc 心.',
        passCriteria: 'Xem đủ 10 bộ thủ nhóm Con người và gọi đúng nghĩa gợi nhớ của 亻, 口, 讠, 扌, 心',
        targetTab: 'writing',
        targetSubTab: 'radicals',
        targetChar: '人',
        durationMin: 8,
        skillTag: 'Bộ thủ',
      },
    ],
    tipForViet:
      'Mỗi khi định nói "I am + tính từ" bằng tiếng Trung, hãy tự đặt biển báo DỪNG trước chữ 是! Chỉ dùng 是 khi phía sau là DANH TỪ (người Việt Nam, sinh viên, thầy giáo, quyển sách).',
    ankiPairingNote:
      'Khi ôn thẻ Anki từ hôm nay, bất cứ khi nào thấy bộ 亻 (người), 讠 (lời nói), 口 (miệng) hoặc 忄 (tâm), hãy gọi tên Hán-Việt của bộ thủ đó — bạn sẽ không bao giờ nhầm mặt chữ nữa.',
  },

  // ==================== NGÀY 10 ====================
  {
    day: 10,
    week: 2,
    title: 'Bán Thanh 3 (Half-3rd: 21), Cặp Thanh Hàng T3 & Ngữ Pháp #3 (S + 很 + Adj)',
    subtitle: 'Bí quyết phát âm thanh 3 trôi chảy như người bản xứ và làm chủ câu vị ngữ tính từ (CẤM 是!)',
    estimatedMin: 22,
    focusPillars: ['Thanh điệu %', 'Ngữ pháp', 'Viết nét %'],
    learningOutcomes: [
      'Áp dụng quy tắc Bán Thanh 3 (21 — chỉ hạ trầm, không hất đuôi lên) khi Thanh 3 đứng trước Thanh 1, 2, 4 — biến giọng đọc từ giật cục sang mượt mà tự nhiên.',
      'Chấm xanh Hàng Thanh 3 (3-1, 3-2, 3-3, 3-4) trên Ma trận 16 Cặp Thanh.',
      'Đặt câu miêu tả bằng tính từ đúng chuẩn S + 很 + Adj (hiểu vai trò "cầu nối trung tính" của 很 và cách phủ định S + 不 + Adj).',
    ],
    theorySections: [
      {
        id: 'd10-sec1',
        title: 'Bí Quyết Nói Tự Nhiên Nhất Tiếng Trung: Bán Thanh 3 (Half-3rd: 21)',
        badge: 'Thanh điệu · Bí quyết',
        summary:
          'Tại sao nhiều người học lâu năm vẫn nói tiếng Trung nghe hơi "gượng và giật cục"? Lý do số 1 là cố gắng đọc Thanh 3 cong đủ 214 (xuống rồi hất ngược lên) ở MỌI nơi trong câu! Thực tế, 80% thời gian trong giao tiếp bản xứ, Thanh 3 chỉ đọc nửa đầu trầm thấp (21) gọi là Bán Thanh 3.',
        visualId: 'tone-pair-matrix-visual',
        visualCaption: 'Trên Hàng T3 của Ma trận 16 Cặp Thanh: 3-1, 3-2, 3-4 đều đọc Bán Thanh 3 (hạ trầm 21 rồi sang thẳng âm sau); riêng 3-3 biến điệu thành 2-3!',
        bullets: [
          'Khi nào đọc đủ 214 (có hất đuôi)? CHỈ khi Thanh 3 đứng một mình (đọc từ đơn) hoặc nằm ở cuối câu, trước dấu phẩy dừng nghỉ!',
          'Khi Thanh 3 đứng trước T1, T2, T4 hoặc thanh nhẹ: CHỈ hạ giọng xuống đáy thấp (21) như một nốt trầm ấm rồi phóng thẳng sang âm tiết thứ hai — TUYỆT ĐỐI KHÔNG móc ngược lên 4!',
          'Ví dụ thực tế: 老师 (lǎoshī · 3-1) — hạ trầm "lǎo" xuống đáy rồi bật thẳng lên đỉnh "shī" (55); 语言 (yǔyán · 3-2) — hạ trầm "yǔ" rồi đi lên "yán" (35); 米饭 (mǐfàn · 3-4) — hạ trầm "mǐ" rồi vọt lên 5 thả rơi "fàn" (51).',
          'Nhắc lại ô 3-3: Duy nhất cặp 3-3 (你好, 很好) không dùng Bán Thanh 3 mà biến điệu thành 2-3 (ní hǎo)!',
        ],
        table: {
          headers: ['Cặp Hàng T3', 'Âm 1 đọc thực tế', 'Ví dụ chuẩn', 'Cảm giác nhịp giọng'],
          rows: [
            ['3 - 1', 'Bán Thanh 3 (21)', '老师 lǎoshī · 北京 Běijīng', 'Trầm đáy → bật thẳng lên đỉnh cao phẳng'],
            ['3 - 2', 'Bán Thanh 3 (21)', '语言 yǔyán · 旅游 lǚyóu', 'Trầm đáy → kéo mượt đi lên (35)'],
            ['3 - 3', 'Biến điệu Thanh 2 (35)!', '你好 ní hǎo · 可以 kéyǐ', 'Lên mượt (35) → trầm xuống đáy (214)'],
            ['3 - 4', 'Bán Thanh 3 (21)', '米饭 mǐfàn · 感谢 gǎnxiè', 'Trầm đáy → nhảy đỉnh 5 rơi dứt khoát (51)'],
          ],
        },
        examples: [
          { hanzi: '老师', pinyin: 'lǎoshī (bán 3 + 1)', gloss: 'Giáo viên — hạ trầm "lǎo" (21) rồi bật cao "shī" (55)', speakText: '老师', practiceChar: '老' },
          { hanzi: '语言', pinyin: 'yǔyán (bán 3 + 2)', gloss: 'Ngôn ngữ — trầm đáy "yǔ" rồi đi lên mượt "yán"', speakText: '语言', practiceChar: '语' },
          { hanzi: '米饭', pinyin: 'mǐfàn (bán 3 + 4)', gloss: 'Cơm trắng — trầm đáy "mǐ" rồi rơi dứt khoát "fàn"', speakText: '米饭', practiceChar: '米' },
          { hanzi: '好吃', pinyin: 'hǎochī (bán 3 + 1)', gloss: 'Ngon miệng — giữ "hǎo" thật trầm rồi bật cao "chī"', speakText: '好吃', practiceChar: '吃' },
        ],
      },
      {
        id: 'd10-sec2',
        title: 'Ngữ Pháp #3: Câu Vị Ngữ Tính Từ (S + 很 + Adj) — Tại Sao Phải Có 很 & Cấm 是?',
        badge: 'Ngữ pháp · g03',
        summary:
          'Sau khi đã cấm đặt 是 trước tính từ ở Ngày 9, hôm nay bạn học cấu trúc chuẩn để miêu tả trạng thái, thời tiết và cảm xúc: S + 很 + Tính từ. Điều thú vị nhất là chữ 很 ở đây thường chỉ làm "cầu nối trung tính" để câu tròn nhịp chứ không nhất thiết phải dịch gắt là "rất"!',
        visualId: 'grammar-hen-adj',
        visualCaption: 'So sánh trực quan: S + 很 + Adj là công thức chuẩn (CẤM chèn 是); bỏ 很 vô cớ sẽ vô tình tạo nghĩa so sánh ngầm.',
        bullets: [
          'Công thức khẳng định chuẩn: Chủ ngữ + 很 (hěn) + Tính từ. Ví dụ: 我很好 (Tôi khỏe), 天气很热 (Trời nóng / khá nóng), 他很忙 (Anh ấy bận).',
          'Tại sao không nói trơ "我忙" hay "他高"? Khi bỏ 很 đi, người bản xứ nghe thành câu SO SÁNH NGẦM ("Tôi bận [còn bạn thì rảnh]!", "Anh ấy cao [còn tôi thấp]!"). Muốn miêu tả khách quan tự nhiên, hãy luôn đặt 很 (hoặc 非常 rất, 真 thật là, 太…了 quá…) trước tính từ!',
          'Công thức phủ định: Chủ ngữ + 不 + Tính từ (THAY 很 bằng 不: 我不忙 — Tôi không bận; 今天不冷 — Hôm nay không lạnh). Nếu nói 不很忙 nghĩa là "không bận lắm".',
          'Nhắc lại biến điệu sống còn: Khi 很 (T3) đứng trước tính từ T3 như 好 (hǎo), 冷 (lěng), 早 (zǎo), nhớ đổi thành hén hǎo, hén lěng, hén zǎo!',
        ],
        table: {
          headers: ['Dạng câu', 'Công thức chuẩn', 'Ví dụ đúng ✅', 'Lỗi cần tránh ❌'],
          rows: [
            ['Khẳng định tự nhiên', 'S + 很 + Adj', '今天很热。(Trời nóng.)', '*今天是热。 (dư 是!)'],
            ['Phủ định', 'S + 不 + Adj', '今天不热。(Không nóng.)', '*今天不是热。'],
            ['Nhấn mức độ cao', 'S + 非常 / 很 + Adj', '汉语非常有趣。', '*汉语是很… (dư 是!)'],
            ['Bỏ 很 (so sánh ngầm)', 'A + Adj, B + 不 + Adj', '他高，我矮。(Nó cao, tôi thấp)', 'Nói trơ *我好 khi chào hỏi'],
          ],
        },
        examples: [
          { hanzi: '我很好。', pinyin: 'Wǒ hěn hǎo → Wǒ hén hǎo.', gloss: 'Tôi khỏe — 很 là cầu nối trung tính + biến điệu 3+3!', speakText: '我很好', practiceChar: '很' },
          { hanzi: '今天很热。', pinyin: 'Jīntiān hěn rè.', gloss: 'Hôm nay trời nóng — CẤM chèn 是 trước 热!', speakText: '今天很热', practiceChar: '热' },
          { hanzi: '他很忙。', pinyin: 'Tā hěn máng.', gloss: 'Anh ấy bận — bán thanh 3 ở 很 (21) nối lên máng (35)', speakText: '他很忙', practiceChar: '忙' },
          { hanzi: '我不累。', pinyin: 'Wǒ bú lèi.', gloss: 'Tôi không mệt — phủ định dùng 不 + biến điệu bú lèi!', speakText: '我不累', practiceChar: '累' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd10-q1',
        question: 'Khi đọc từ 老师 (lǎoshī — giáo viên, cặp thanh 3-1) trong câu giao tiếp tự nhiên, âm tiết "lǎo" nên đọc thế nào?',
        options: [
          'Hạ giọng thật trầm (Bán Thanh 3: 21) rồi bật thẳng lên đỉnh "shī" (55), không hất đuôi lên.',
          'Đọc cong thật rõ xuống đáy rồi hất ngược lên cao (214) mới sang "shī".',
          'Đổi "lǎo" thành Thanh 2 (láo) giống quy tắc 3+3.',
        ],
        correctIndex: 0,
        explanation:
          'Quá chính xác! Khi Thanh 3 đứng trước Thanh 1, 2 hoặc 4, ta luôn dùng Bán Thanh 3 (trầm thấp 21) để âm thanh liền mạch, tự nhiên như người bản xứ.',
      },
      {
        id: 'd10-q2',
        question: 'Muốn nói "Hôm nay không lạnh" một cách chuẩn xác, câu nào đúng?',
        options: [
          '今天不是冷。 (Jīntiān bú shì lěng.)',
          '今天不冷。 (Jīntiān bù lěng.)',
          '今天是很不冷。 (Jīntiān shì hěn bù lěng.)',
        ],
        correctIndex: 1,
        explanation:
          'Rất chuẩn! Phủ định câu vị ngữ tính từ chỉ cần đặt 不 ngay trước tính từ (今天不冷) — tuyệt đối không chèn 是.',
      },
    ],
    practiceIntro:
      'Hãy thử cảm giác "thả nhẹ giọng xuống đáy 21" trên Hàng Thanh 3, hoàn thành trọn bài Ngữ pháp #3 (很+Adj) và mở rộng tay viết sang Chặng 2!',
    tasks: [
      {
        id: 'd10-t1',
        title: 'Luyện Bán Thanh 3 (21) & Chấm % Ma trận Cặp Thanh — Hàng Thanh 3 (3-1..3-4)',
        detail: 'Mở Phòng Thanh Điệu % → Ma trận 16 Cặp Thanh, hoàn thành 4 ô Hàng T3 (3-1, 3-2, 3-3, 3-4) — nhớ giữ 3-1, 3-2, 3-4 trầm đáy gọn và đổi 3-3 thành 2-3!',
        passCriteria: 'Đạt ≥ 75% ở cả 4 ô hàng T3, tách bạch Bán Thanh 3 (3-1/3-2/3-4) với biến điệu (3-3)',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 8,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd10-t2',
        title: 'Học & hoàn thành bài tập Ngữ pháp #3: Câu vị ngữ tính từ S + 很 + Adj (g03)',
        detail: 'Vào Phòng Ngữ Pháp bài g03, hoàn thành cả 3 phần Xếp câu, Tìm lỗi và Điền khuyết để khóa phản xạ không dùng 是 trước tính từ.',
        passCriteria: 'Hoàn thành 100% bài tập g03, không còn đặt nhầm 是 trước tính từ',
        targetTab: 'grammar',
        targetLessonId: 'g03',
        durationMin: 7,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd10-t3',
        title: 'Viết chấm điểm % 4 chữ Chặng 2 (天 太 手 四)',
        detail: 'Mở Phòng Viết chọn lần lượt 天, 太, 手, 四; chú ý điểm khác giữa 大/太/天 và nét cong gập gọn trong chữ 四.',
        passCriteria: 'Hoàn thành 4 chữ Chặng 2 đạt ≥ 80% ở chế độ Gợi ý hoặc Tự viết',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '天',
        durationMin: 7,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Nếu bạn từng cảm thấy đọc Thanh 3 "khó thở và chậm chạp", quy tắc Bán Thanh 3 hôm nay chính là nút mở khóa! Cứ để giọng rơi nhẹ, êm và trầm xuống đáy (21) rồi đi tiếp — vừa nhẹ cổ vừa giống bản xứ ngay tức khắc.',
    ankiPairingNote:
      'Gặp các tính từ HSK 1 trên Anki (忙, 累, 热, 冷, 高兴, 贵), hãy tập tự ghép thành cả cụm 3 chữ "很 + Adj" và "不 + Adj" đọc to thay vì chỉ đọc mỗi từ đơn!',
  },

  // ==================== NGÀY 11 ====================
  {
    day: 11,
    week: 2,
    title: 'Cặp Thanh Hàng T4, Ngữ Pháp #4 (的 Đảo Ngược 180°!) & 12 Bộ Thủ Thiên Nhiên',
    subtitle: 'Chinh phục cặp dốc 4-4, đảo ngược tư duy định ngữ tiếng Việt và làm chủ kho bộ thủ tự nhiên',
    estimatedMin: 24,
    focusPillars: ['Thanh điệu %', 'Ngữ pháp', 'Bộ thủ'],
    learningOutcomes: [
      'Phát âm chắc gọn Hàng Thanh 4 (4-1, 4-2, 4-3, 4-4) — đặc biệt biết "nhấc lại đỉnh 5" ở âm tiết thứ hai của cặp 4-4 (再见, 现在) để không tụt hơi.',
      'Làm chủ quy tắc nền móng toàn bộ tiếng Trung: Định ngữ "... 的 + Danh từ chính" đảo ngược 180° so với tiếng Việt (danh từ chính LUÔN nằm cuối cùng!).',
      'Nhận diện 12 bộ thủ Thiên nhiên (日 氵 火/灬 木 土 山 石 雨 钅 艹 ⺮ 田) và biến thể viết gọn của chúng trong chữ HSK 1–2.',
    ],
    theorySections: [
      {
        id: 'd11-sec1',
        title: 'Hàng Thanh 4 (4-1..4-4) — Cách Xử Lý Cặp Dốc Đôi "4-4" Không Tụt Hơi',
        badge: 'Thanh điệu · Hàng T4',
        summary:
          'Hàng Thanh 4 là hàng cuối cùng trong Ma trận 16 Cặp Thanh. Điểm thử thách nhất của hàng này nằm ở ô 4-4 (như 再见 zàijiàn, 现在 xiànzài, 电话 diànhuà): người mới thường rơi hết hơi ở âm 1 khiến âm 2 tụt thấp như thanh nhẹ hoặc dấu huyền.',
        visualId: 'tone-pair-matrix-visual',
        visualCaption: 'Hàng T4 trên Ma trận 16 Cặp Thanh: với cặp 4-4, âm 1 chỉ rơi ngắn khoảng 5→3 rồi nhấc lại lên đỉnh 5 để thả rơi dứt khoát âm 2 (5→1)!',
        bullets: [
          '4-1 (面包 miànbāo, 唱歌 chànggē): Âm 1 rơi gọn xuống đáy rồi nhảy trở lại đỉnh 5 giữ phẳng đều.',
          '4-2 (问题 wèntí, 越南 Yuènán): Rơi nhanh xuống thấp rồi vút lên mượt ở âm 2.',
          '4-3 (电脑 diànnǎo, 汉语 Hànyǔ): Rơi nhanh rồi trượt luôn xuống đáy thấp của Thanh 3.',
          'Bí kíp đặc trị cặp 4-4 (再见 zàijiàn, 现在 xiànzài): Đừng kéo lê âm 1 xuống tận mức 1! Chỉ thả âm 1 ngắn gọn nửa đường (5→3), lấy đà nhấc đỉnh lại mức 5 cho âm 2 rồi mới thả rơi sâu dứt khoát (5→1).',
        ],
        examples: [
          { hanzi: '面包', pinyin: 'miànbāo (4-1)', gloss: 'Bánh mì — rơi nhanh "miàn" rồi bật phẳng cao "bāo"', speakText: '面包', practiceChar: '面' },
          { hanzi: '问题', pinyin: 'wèntí (4-2)', gloss: 'Câu hỏi/vấn đề — rơi gọn "wèn" rồi đi lên "tí"', speakText: '问题', practiceChar: '问' },
          { hanzi: '电脑', pinyin: 'diànnǎo (4-3)', gloss: 'Máy tính — rơi nhanh rồi hạ trầm sâu "nǎo"', speakText: '电脑', practiceChar: '电' },
          { hanzi: '再见', pinyin: 'zàijiàn (4-4)', gloss: 'Tạm biệt — nhấc lại đỉnh 5 cho "jiàn" rồi thả dứt khoát!', speakText: '再见', practiceChar: '再' },
        ],
      },
      {
        id: 'd11-sec2',
        title: 'Ngữ Pháp #4: Sở Hữu & Định Ngữ Với 的 — Đảo Ngược 180° So Với Tiếng Việt!',
        badge: 'Ngữ pháp · g04 (Cực quan trọng)',
        summary:
          'Nếu chỉ được chọn MỘT quy tắc ngữ pháp làm thay đổi toàn bộ tư duy tiếng Trung của người Việt, đó chính là cấu trúc định ngữ 的! Trong tiếng Việt ta nói cái chính trước, cái mô tả sau ("sách của tôi", "trà nóng", "người bạn học tiếng Trung"). Tiếng Trung LẬT NGƯỢC 180°: mọi thứ mô tả đặt TRƯỚC 的, còn DANH TỪ CHÍNH luôn chốt ở CUỐI CÙNG!',
        visualId: 'grammar-svo-vs-de',
        visualCaption: 'So sánh trật tự ngược 180°: Tiếng Việt đặt [Danh từ chính] trước; Tiếng Trung đặt [Phần bổ nghĩa + 的] trước và chốt [Danh từ chính] ở cuối.',
        bullets: [
          'Công thức bất di bất dịch: [Chủ sở hữu / Mô tả] + 的 (de — thanh nhẹ) + [Danh từ chính]. Ví dụ: "sách của tôi" → 我的书 (KHÔNG nói *书的我!); "tên của thầy giáo" → 老师的名字.',
          'Khi tính từ mô tả danh từ: "quyển sách mới" → 新的书 (hoặc nói gọn 新书); "trà rất nóng" → 很热的茶 (khi có phó từ 很/非常, BẮT BUỘC phải giữ 的!).',
          'Khi nào ĐƯỢC PHÉP lược bỏ 的 cho tự nhiên? (1) Quan hệ thân thiết ruột thịt / cơ quan: 我妈妈 (mẹ tôi), 我朋友 (bạn tôi), 我们学校 (trường chúng tôi); (2) Tính từ 1 âm tiết đi thẳng danh từ quen thuộc: 热茶 (trà nóng), 新书 (sách mới), 好朋友 (bạn tốt).',
          'Mẹo dịch câu dài không bao giờ rối: Gặp cụm có chữ 的, hãy tìm DANH TỪ đứng ngay sau 的 cuối cùng để dịch trước — đó chính là "nhân vật chính" của cả cụm!',
        ],
        table: {
          headers: ['Ý tiếng Việt', 'Tiếng Trung chuẩn ✅', 'Lược 的 được không?', 'Bẫy dịch ngược ❌'],
          rows: [
            ['Sách của tôi', '我的书 (wǒ de shū)', 'Thường giữ 的 (đồ vật)', '*书的我'],
            ['Mẹ của tôi', '我妈妈 / 我的妈妈', 'Được lược (ruột thịt)', '*妈妈的我'],
            ['Trà nóng', '热茶 (rè chá)', 'Thường lược (tính từ 1 âm)', '*茶热'],
            ['Trà rất nóng', '很热的茶 (hěn rè de chá)', 'BẮT BUỘC giữ 的 (có 很!)', '*很热茶 / *茶很热 (thành câu!)'],
          ],
        },
        examples: [
          { hanzi: '我的书', pinyin: 'wǒ de shū', gloss: 'Sách của tôi — đảo ngược: [tôi] + 的 + [sách]', speakText: '我的书', practiceChar: '的' },
          { hanzi: '很热的茶', pinyin: 'hěn rè de chá', gloss: 'Trà rất nóng — có 很 nên bắt buộc giữ 的 trước 茶', speakText: '很热的茶', practiceChar: '茶' },
          { hanzi: '我妈妈', pinyin: 'wǒ māma', gloss: 'Mẹ của tôi — quan hệ ruột thịt lược 的 nghe tự nhiên hơn', speakText: '我妈妈', practiceChar: '妈' },
          { hanzi: '好朋友', pinyin: 'hǎo péngyou', gloss: 'Bạn tốt — tính từ 1 âm tiết đứng trực tiếp trước danh từ', speakText: '好朋友', practiceChar: '友' },
        ],
      },
      {
        id: 'd11-sec3',
        title: '12 Bộ Thủ Thiên Nhiên & Các Biến Thể Thu Gọn Thường Gặp',
        badge: 'Bộ thủ · Nhóm 2',
        summary:
          'Khi bước vào chữ ghép, nhiều chữ tượng hình thiên nhiên ở Tuần 1 (như 水, 火, 草, 竹, 金) thu gọn thành biến thể bộ thủ cực kỳ thanh thoát. Nhận diện được 5 cặp biến thể vàng này sẽ giúp bạn giải mã hàng trăm chữ Hán HSK 1–2 ngay từ cái nhìn đầu tiên.',
        bullets: [
          '水 → 氵 (3 chấm thủy, luôn ở bên trái): Liên quan đến nước, chất lỏng, dòng chảy — 汉 (Hán — sông Hán), 没 (chìm/không có), 河 (sông), 汤 (canh).',
          '火 → 灬 (4 chấm hỏa, luôn ở dưới đáy): Liên quan đến lửa, nhiệt độ, nấu nướng — 热 (nóng), 点 (đốt/giờ), 煮 (nấu).',
          '草 → 艹 (thảo đầu, luôn đội trên đỉnh): Liên quan đến cây cỏ, rau củ, hoa trà — 茶 (trà), 菜 (rau/món ăn), 花 (hoa), 苹 (táo).',
          '竹 → ⺮ (trúc đầu, trên đỉnh): Đồ làm từ tre xưa (bút, giấy, trả lời) — 笔 (bút), 笑 (cười), 等 (đợi), 答 (trả lời).',
          '金 → 钅 (kim bên trái): Kim loại, tiền bạc — 钱 (tiền), 钟 (đồng hồ). Cùng các bộ giữ nguyên dáng: 日 (mặt trời/thời gian: 明, 时, 早), 木 (cây: 本, 果, 校), 土 (đất: 在, 坐, 块), 山, 石, 雨 (tuyết 雪, mây), 田 (ruộng: 男, 思, 累).',
        ],
        examples: [
          { hanzi: '汉', pinyin: 'hàn', gloss: 'Tiếng Hán — bộ 氵 (3 chấm thủy) bên trái', speakText: '汉', practiceChar: '汉' },
          { hanzi: '菜', pinyin: 'cài', gloss: 'Rau/món ăn — bộ 艹 (thảo đầu) đội trên đỉnh', speakText: '菜', practiceChar: '菜' },
          { hanzi: '笔', pinyin: 'bǐ', gloss: 'Cây bút — bộ ⺮ (trúc đầu) + 毛 (lông) = bút lông xưa!', speakText: '笔', practiceChar: '笔' },
          { hanzi: '钱', pinyin: 'qián', gloss: 'Tiền — bộ 钅 (kim) bên trái chỉ kim loại/tiền tệ', speakText: '钱', practiceChar: '钱' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd11-q1',
        question: 'Cách dịch ĐÚNG cụm danh từ "quyển sách tiếng Trung rất mới của tôi" theo quy tắc đảo ngược 的 là gì?',
        options: [
          '书汉语我的很新。',
          '我的很新的汉语书。',
          '我书的很新汉语。',
        ],
        correctIndex: 1,
        explanation:
          'Quá xuất sắc! Dù cụm bổ nghĩa dài đến đâu, DANH TỪ CHÍNH (汉语书 — sách tiếng Hán) luôn chốt vững ở cuối cùng: 我的很新的汉语书.',
      },
      {
        id: 'd11-q2',
        question: 'Cả ba chữ 茶 (trà), 菜 (rau/món ăn) và 花 (hoa) đều dùng chung bộ thủ biến thể nào ở trên đỉnh?',
        options: [
          'Bộ ⺮ (Trúc đầu — tre trúc).',
          'Bộ 艹 (Thảo đầu — cỏ cây thực vật).',
          'Bộ 宀 (Miên — mái nhà).',
        ],
        correctIndex: 1,
        explanation:
          'Chuẩn xác! Bộ 艹 (Thảo đầu) xuất hiện trên đỉnh hầu hết các chữ chỉ thực vật, hoa quả, rau cỏ và trà.',
      },
    ],
    practiceIntro:
      'Hãy chốt nốt Hàng Thanh 4 trên Ma trận 16 Cặp Thanh, luyện phản xạ đảo ngược định ngữ 的 ở bài g04 và khám phá trọn 12 bộ thủ Thiên nhiên!',
    tasks: [
      {
        id: 'd11-t1',
        title: 'Chấm điểm % Ma trận Cặp Thanh — Hàng Thanh 4 (4-1, 4-2, 4-3, 4-4)',
        detail: 'Mở Phòng Thanh Điệu % → Ma trận 16 Cặp Thanh, hoàn thành 4 ô Hàng T4; đặc biệt luyện nhấc đỉnh 5 lần hai cho cặp 4-4 (再见, 现在).',
        passCriteria: 'Đạt ≥ 75% ở cả 4 ô hàng T4, cặp 4-4 không bị tụt thành thanh nhẹ ở âm 2',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 7,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd11-t2',
        title: 'Học & hoàn thành bài tập Ngữ pháp #4: Định ngữ 的 đảo ngược (g04)',
        detail: 'Vào Phòng Ngữ Pháp bài g04, hoàn thành trọn bộ Xếp câu, Tìm lỗi và Điền khuyết để rèn phản xạ đặt danh từ chính cuối cùng.',
        passCriteria: 'Hoàn thành 100% bài tập g04, không còn dịch xuôi kiểu tiếng Việt',
        targetTab: 'grammar',
        targetLessonId: 'g04',
        durationMin: 9,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd11-t3',
        title: 'Khám phá 12 Bộ thủ Thiên nhiên trong tab 45 Bộ Thủ',
        detail: 'Mở Phòng Viết → 45 Bộ Thủ → lọc nhóm Thiên nhiên (日 氵 火 木 土 山 石 雨 钅 艹 ⺮ 田) và tập viết chữ 水 hoặc 汉 để thấy sự thu gọn của 氵.',
        passCriteria: 'Nhận diện được 5 cặp biến thể 水→氵, 火→灬, 草→艹, 竹→⺮, 金→钅',
        targetTab: 'writing',
        targetSubTab: 'radicals',
        targetChar: '水',
        durationMin: 8,
        skillTag: 'Bộ thủ',
      },
    ],
    tipForViet:
      'Cẩn thận phân biệt giữa CỤM DANH TỪ ("trà rất nóng" = 很热的茶) và CÂU VỊ NGỮ ("Trà rất nóng." = 茶很热。)! Chỉ cần đổi vị trí và có/không có 的 là chức năng ngữ pháp khác hẳn nhau.',
    ankiPairingNote:
      'Hãy dán 2–3 chữ chứa bộ 氵 hoặc 艹 đang học trên Anki (ví dụ 汉, 茶, 菜, 花) vào thanh Kèm Anki để quan sát bộ thủ thu gọn như thế nào.',
  },

  // ==================== NGÀY 12 ====================
  {
    day: 12,
    week: 2,
    title: 'Ngữ Pháp #5 (这/那 & Hệ Thống Lượng Từ), Nghe 16 Cặp Thanh & Chữ Chặng 2',
    subtitle: 'Làm chủ "cầu nối" lượng từ bắt buộc, rèn tai tách cặp thanh 2 vs thanh 3 và viết chữ mở rộng',
    estimatedMin: 23,
    focusPillars: ['Ngữ pháp', 'Luyện nghe', 'Viết nét %'],
    learningOutcomes: [
      'Luôn ghép đúng cấu trúc bắt buộc [Số đếm / 这 / 那] + [Lượng từ] + [Danh từ] với 6 lượng từ sống còn (个, 本, 杯, 张, 只, 块).',
      'Rèn tai nhận diện chuẩn 16 cặp thanh hai âm tiết và tách rạch ròi cặp dễ nhầm nhất của người Việt: Thanh 2 (đi lên) vs Thanh 3 (trầm đáy).',
      'Viết chuẩn nhóm chữ Chặng 2 mở rộng có nét cong móc (电, 气) và chữ tượng hình quen thuộc (汉, 书, 友, 本).',
    ],
    theorySections: [
      {
        id: 'd12-sec1',
        title: 'Ngữ Pháp #5: Chỉ Thị Từ 这 / 那 & Hệ Thống Lượng Từ Bắt Buộc',
        badge: 'Ngữ pháp · g05',
        summary:
          'Trong tiếng Việt ta hay nói tắt "một người", "ba quyển", hay "quyển sách này". Trong tiếng Trung, hễ có SỐ ĐẾM (1, 2, 3...) hoặc từ chỉ định 这 (zhè — này) / 那 (nà — kia) đứng trước danh từ thì GIỮA CHÚNG GẦN NHƯ BẮT BUỘC PHẢI CÓ LƯỢNG TỪ!',
        visualId: 'grammar-measure-words',
        visualCaption: 'Cây cầu lượng từ: Số đếm hoặc 这/那 không nối trực tiếp vào danh từ — phải đi qua đúng Lượng từ theo hình dáng/chủng loại đồ vật.',
        bullets: [
          'Công thức chuẩn: [Số từ / 这 / 那] + [Lượng từ] + [Danh từ]. Ví dụ: 一个人 (một người), 这本书 (quyển sách này), 那杯茶 (ly trà kia). Không nói *一书, *这人, *那茶!',
          '6 lượng từ sống còn HSK 1: 个 (gè — vạn năng cho người và đồ vật chung), 本 (běn — sách vở đóng gáy), 杯 (bēi — cốc/ly đồ uống), 张 (zhāng — vật phẳng như bàn, giấy, vé, ảnh), 只 (zhī — động vật nhỏ như mèo, chó, chim), 块 (kuài — tiền tệ văn nói "tệ" hoặc miếng/mẩu bánh).',
          'Mẹo khi đứng cùng 这/那 + Số 1: Có thể nói 这本书 (quyển sách này — lược số 1) hoặc 这两本书 (hai quyển sách này — giữ số ≥ 2).',
          'Nhắc nhanh ngoại lệ rất ít gặp không cần lượng từ: 天 (ngày: 一天), 年 (năm: 一年), 岁 (tuổi: 五岁) vì bản thân chúng đã mang tính đơn vị đo!',
        ],
        table: {
          headers: ['Lượng từ', 'Pinyin', 'Dùng cho nhóm đồ vật', 'Cụm mẫu (nhớ biến điệu 一!)'],
          rows: [
            ['个', 'gè', 'Người & đồ vật chung (vạn năng)', '一个人 (yí gè rén) · 这个苹果'],
            ['本', 'běn', 'Sách, vở, từ điển đóng gáy', '一本书 (yì běn shū) · 这本书'],
            ['杯', 'bēi', 'Ly, tách, cốc đồ uống', '一杯茶 (yì bēi chá) · 那杯咖啡'],
            ['张', 'zhāng', 'Vật phẳng (vé, bàn, ảnh, giấy)', '一张票 (yì zhāng piào) · 这张桌子'],
            ['只', 'zhī', 'Động vật nhỏ (mèo, chó, chim)', '一只猫 (yì zhī māo) · 那只狗'],
            ['块', 'kuài', 'Đơn vị tiền tệ (tệ) / miếng', '五块钱 (wǔ kuài qián) · 一块面包'],
          ],
        },
        examples: [
          { hanzi: '一个人', pinyin: 'yí gè rén', gloss: 'Một người — BẮT BUỘC có 个 giữa 一 và 人 (nhớ yí gè!)', speakText: '一个人', practiceChar: '个' },
          { hanzi: '这本书', pinyin: 'zhè běn shū', gloss: 'Quyển sách này — 这 + 本 + 书 (sách luôn dùng 本)', speakText: '这本书', practiceChar: '本' },
          { hanzi: '一杯茶', pinyin: 'yì bēi chá', gloss: 'Một tách trà — 一 trước T1 đọc yì + lượng từ 杯', speakText: '一杯茶', practiceChar: '杯' },
          { hanzi: '一只猫', pinyin: 'yì zhī māo', gloss: 'Một con mèo — động vật nhỏ dùng lượng từ 只', speakText: '一只猫', practiceChar: '猫' },
        ],
      },
      {
        id: 'd12-sec2',
        title: 'Chiến Thuật Luyện Tai 16 Cặp Thanh — Phá Bẫy Thanh 2 (35) vs Thanh 3 (214/21)',
        badge: 'Luyện nghe · 16 Cặp thanh',
        summary:
          'Khi bước từ nghe từng âm đơn sang nghe từ ghép 2 âm tiết thực tế, tai người Việt hay bị "lừa" nhất ở cặp Thanh 2 vs Thanh 3 (ví dụ nghe 买 mǎi mua tưởng thành 埋 mái, hay 明天 míngtiān nghe nhầm 3-1). Dưới đây là 3 dấu hiệu âm học giúp tai bạn chốt đúng ngay trong 0,5 giây!',
        visualId: 'tone-pair-matrix-visual',
        visualCaption: 'Bản đồ 16 cặp thanh 2 âm tiết: tập trung nghe độ cao khởi điểm và điểm rơi trầm ở âm tiết đầu tiên.',
        bullets: [
          'Thanh 2 (35) vs Thanh 3 (21/214): Đừng nghe phần cuối — hãy nghe PHẦN ĐẦU! Thanh 2 đi lên sáng và mượt ngay từ đầu âm tiết; Thanh 3 rơi ngay xuống đáy trầm (thường hơi rè/nghẹn nhẹ ở cổ họng).',
          'Thanh 1 (55) vs Thanh 4 (51): Cả hai đều khởi đầu trên đỉnh cao 5, nhưng Thanh 1 giữ phẳng kéo dài còn Thanh 4 tụt dốc tức thì và ngắn gọn.',
          'Nghe chuỗi 3-1 vs 2-1 (ví dụ 老师 lǎoshī vs 明天 míngtiān): Ở 3-1 bạn nghe khoảng nhảy vực rất sâu (đáy 1 nhảy vọt lên đỉnh 5); còn ở 2-1 âm đầu đã kéo lên gần tới đỉnh nên nối sang âm 2 rất êm.',
          'Chữ mẫu viết Chặng 2 hôm nay: Chú ý nét Sổ Cong Móc (竖弯钩) bo tròn đáy mượt mà ở chữ 电 (điện), nét Nghiêng Cong Móc ở 气 (khí), và phân biệt 木 (cây) vs 本 (gốc/quyển — thêm 1 gạch gốc ở chân cây!).',
        ],
        examples: [
          { hanzi: '明天', pinyin: 'míngtiān (2-1)', gloss: 'Ngày mai — "míng" đi lên sáng mượt rồi nối êm sang "tiān"', speakText: '明天', practiceChar: '明' },
          { hanzi: '水果', pinyin: 'shuǐguǒ (3-3 → 2-3)', gloss: 'Trái cây — biến điệu thành shuíguǒ khi nghe trực tiếp!', speakText: '水果', practiceChar: '果' },
          { hanzi: '电影', pinyin: 'diànyǐng (4-3)', gloss: 'Phim ảnh — rơi nhanh dứt khoát rồi hạ sâu đáy giọng', speakText: '电影', practiceChar: '影' },
          { hanzi: '汉语', pinyin: 'Hànyǔ (4-3)', gloss: 'Tiếng Hán — luyện viết chữ 汉 có bộ 氵 bên trái', speakText: '汉语', practiceChar: '汉' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd12-q1',
        question: 'Bạn muốn nói "quyển sách tiếng Hán kia" trong tiếng Trung. Cách ghép nào ĐÚNG chuẩn?',
        options: [
          '那 汉语书。 (Nà Hànyǔ shū.)',
          '那 本 汉语书。 (Nà běn Hànyǔ shū.)',
          '汉语书 那本。 (Hànyǔ shū nà běn.)',
        ],
        correctIndex: 1,
        explanation:
          'Chính xác! Sau chỉ thị từ 那 (kia) bắt buộc phải có lượng từ phù hợp với danh từ (sách dùng 本) rồi mới tới danh từ: 那本汉语书.',
      },
      {
        id: 'd12-q2',
        question: 'Dấu hiệu âm thanh đáng tin cậy nhất giúp tai bạn phân biệt Thanh 2 (35) và Thanh 3 (21/214) trong giao tiếp thực tế là gì?',
        options: [
          'Thanh 3 luôn nghe dài hơn Thanh 2 gấp đôi.',
          'Thanh 3 có điểm trầm sâu ở đáy giọng (hơi rè nhẹ), còn Thanh 2 đi lên sáng và mượt ngay từ đầu.',
          'Thanh 2 luôn đọc to hơn Thanh 3.',
        ],
        correctIndex: 1,
        explanation:
          'Rất chuẩn! Đừng chờ nghe đuôi móc lên của Thanh 3 (vì Bán Thanh 3 không hề móc lên!) — hãy bắt cảm giác "trầm sâu xuống đáy" là nhận ra ngay Thanh 3.',
      },
    ],
    practiceIntro:
      'Hãy hoàn tất bài Ngữ pháp #5 về Lượng từ, vào Phòng Luyện Tai Nghe thử thách 16 cặp thanh 2 âm tiết và chinh phục 4 chữ Chặng 2 mở rộng!',
    tasks: [
      {
        id: 'd12-t1',
        title: 'Học & hoàn thành bài tập Ngữ pháp #5: 这/那 & 5 Lượng từ cốt lõi (g05)',
        detail: 'Vào Phòng Ngữ Pháp bài g05, luyện chọn đúng lượng từ 个, 本, 杯, 张, 块 và không bao giờ bỏ quên lượng từ giữa số đếm / 这 / 那 và danh từ.',
        passCriteria: 'Hoàn thành 100% bài tập g05, ghép đúng lượng từ với sách, đồ uống, người, vé và tiền',
        targetTab: 'grammar',
        targetLessonId: 'g05',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd12-t2',
        title: 'Luyện tai Nghe Nhận Thanh Điệu (chế độ 2 âm tiết — 16 cặp thanh)',
        detail: 'Mở Phòng Luyện Tai Nghe → Nghe Nhận Thanh Điệu, chọn chế độ 2 âm tiết và hoàn thành ít nhất 10 lượt đoán chuẩn cặp thanh.',
        passCriteria: 'Hoàn thành ≥ 10 lượt nghe nhận cặp thanh, đạt chính xác ≥ 70%',
        targetTab: 'listening',
        targetSubTab: 'tones',
        durationMin: 8,
        skillTag: 'Luyện nghe',
      },
      {
        id: 'd12-t3',
        title: 'Viết chấm điểm % 4 chữ Chặng 2 mở rộng (汉 书 电 本)',
        detail: 'Tập viết 汉, 书, 电, 本 trong Phòng Viết; chú ý nét Sổ Cong Móc bo tròn mượt ở chữ 电 và nét gạch ngang chốt gốc ở chân chữ 本.',
        passCriteria: 'Đạt ≥ 80% trên cả 4 chữ 汉 书 电 本 (hướng tới hạng 良 ≥ 85%)',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '汉',
        durationMin: 7,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Lúc mới nói chưa kịp nhớ lượng từ hiếm của một đồ vật, bạn có thể tạm "chữa cháy" bằng lượng từ vạn năng 个 (gè) để câu không bị ngắt mạch — nhưng với sách (本), cốc đồ uống (杯) và tiền (块) thì dùng mỗi ngày nên hãy thuộc nằm lòng luôn hôm nay!',
    ankiPairingNote:
      'Mỗi khi Anki hiện một danh từ đồ vật (书, 茶, 咖啡, 票, 猫), đừng chỉ đọc trơ danh từ — hãy tự ghép miệng thành "一 + Lượng từ + Danh từ" (一本书, 一杯茶, 一张票, 一只猫)!',
  },

  // ==================== NGÀY 13 ====================
  {
    day: 13,
    week: 2,
    title: 'Ngữ Pháp #6 (有/没有), #7 (二 vs 两) & Thực Chiến Hội Thoại #1–#2',
    subtitle: 'Khóa chặt phủ định 没有, tách bạch 二/两 khi đếm và bắt đầu đóng vai giao tiếp sinh tồn đầu tiên',
    estimatedMin: 25,
    focusPillars: ['Ngữ pháp', 'Hội thoại'],
    learningOutcomes: [
      'Sử dụng thành thạo động từ 有 (có / tồn tại) và quy tắc sắt phủ định bắt buộc 没有 (tuyệt đối không bao giờ nói *不有!).',
      'Đếm trôi chảy số 0–999 và phân biệt chuẩn xác 100% khi nào dùng 二 (èr) vs 两 (liǎng).',
      'Nghe hiểu và đóng vai Shadowing mượt mà Hội thoại #1 (Chào hỏi lần đầu) và #2 (Tên & Quốc tịch) với đúng biến điệu tự nhiên.',
    ],
    theorySections: [
      {
        id: 'd13-sec1',
        title: 'Ngữ Pháp #6: Động Từ 有 (Có / Tồn Tại) & Phủ Định Bắt Buộc 没有',
        badge: 'Ngữ pháp · g06',
        summary:
          'Động từ 有 (yǒu) đảm nhiệm cùng lúc hai chức năng siêu dùng nhiều: chỉ SỞ HỮU ("Tôi có 2 quyển sách") và chỉ TỒN TẠI ở một nơi chốn ("Trên bàn có 1 tách trà"). Điều duy nhất bạn phải khắc cốt ghi tâm là: 有 là động từ DUY NHẤT không bao giờ đi với 不!',
        bullets: [
          'Khẳng định sở hữu: Chủ ngữ + 有 + Tân ngữ (我有很多书 — Tôi có rất nhiều sách; 他有一个弟弟 — Anh ấy có một em trai).',
          'Khẳng định tồn tại: [Nơi chốn] + 有 + [Người/Vật] (家里有三个人 — Trong nhà có ba người; 桌上有一杯茶 — Trên bàn có một tách trà).',
          'QUY TẮC SẮT PHỦ ĐỊNH: Phủ định của 有 LUÔN LÀ 没有 (méiyǒu) hoặc nói gọn 没 (méi)! TUYỆT ĐỐI KHÔNG BAO GIỜ NÓI *不有! Ví dụ: 我没有时间 (Tôi không có thời gian), 我没有钱 (Tôi không có tiền).',
          'Mẹo phân biệt nhỏ: Trong câu phủ định 没有 + Danh từ, KHÔNG thêm số từ 一 trừ khi muốn nhấn mạnh "một cái cũng không có" (nói 我没有书 thay vì *我没有一本书).',
        ],
        examples: [
          { hanzi: '我有很多书。', pinyin: 'Wǒ yǒu hěn duō shū.', gloss: 'Tôi có rất nhiều sách (nhớ bán 3/biến điệu wó yǒu)', speakText: '我有很多书', practiceChar: '多' },
          { hanzi: '我没有时间。', pinyin: 'Wǒ méiyǒu shíjiān.', gloss: 'Tôi không có thời gian — phủ định bắt buộc 没有!', speakText: '我没有时间', practiceChar: '没' },
          { hanzi: '他没有钱。', pinyin: 'Tā méiyǒu qián.', gloss: 'Anh ấy không có tiền — cấm nói *他不有钱!', speakText: '他没有钱', practiceChar: '钱' },
        ],
      },
      {
        id: 'd13-sec2',
        title: 'Ngữ Pháp #7: Số Đếm 0–999 & Tách Bạch Tuyệt Đối 二 (èr) vs 两 (liǎng)',
        badge: 'Ngữ pháp · g07',
        summary:
          'Hệ số đếm tiếng Trung cực kỳ logic — chỉ cần thuộc 0–10 (零 一 二 三 四 五 六 七 八 九 十) cùng 百 (trăm) là bạn ghép được ngay từ 0 đến 999 (ví dụ 25 = 二十五, 108 = 一百零八). Điểm bẫy duy nhất cho người Việt là tiếng Trung có tới HAI chữ cho số 2: 二 và 两!',
        visualId: 'grammar-measure-words',
        visualCaption: 'Quy tắc vàng tách 二 vs 两: Hễ đứng trực tiếp trước Lượng từ (个, 本, 杯, 点...) thì dùng 两; đếm số, số thứ tự và hàng chục/đơn vị dùng 二!',
        bullets: [
          'Dùng 两 (liǎng) khi đứng TRƯỚC LƯỢNG TỪ để chỉ số lượng "hai cái gì đó": 两个人 (2 người), 两本书 (2 quyển sách), 两杯茶 (2 ly trà), 两点 (2 giờ), 两块钱 (2 tệ), 两百 (200 — dùng 两百 hoặc 二百 đều được, khẩu ngữ chuộng 两百).',
          'Dùng 二 (èr) khi: (1) Đếm số 1-2-3 (一、二、三); (2) Số thứ tự, ngày tháng, số nhà, số điện thoại (第二 thứ hai, 二月 tháng 2, 二号 ngày 2); (3) Nằm trong số ghép hàng chục hoặc đơn vị (十二 = 12, 二十 = 20, 二十二 = 22 — TUYỆT ĐỐI KHÔNG nói *两十 hay *十两!).',
          'Mẹo nhớ số 0 (零 líng) ở hàng chục: Khi hàng chục là 0 (ví dụ 105), phải đọc rõ chữ 零 ở giữa: 一百零五 (yì bǎi líng wǔ).',
        ],
        table: {
          headers: ['Ngữ cảnh', 'Dùng 二 hay 两?', 'Ví dụ chuẩn ✅', 'Sai hay gặp ❌'],
          rows: [
            ['Trước Lượng từ (người/vật/giờ)', 'Bắt buộc dùng 两', '两个人 · 两本书 · 两点', '*二个人 · *二本书'],
            ['Đếm số / Số thứ tự / Tháng', 'Bắt buộc dùng 二', '一二三 · 第二 · 二月', '*两月 · *第两'],
            ['Số 12, 20, 22, 32', 'Bắt buộc dùng 二', '十二 (12) · 二十 (20) · 二十二', '*十两 · *两十'],
            ['Hàng trăm (200)', '两百 (phổ biến) / 二百', '两百元 (200 tệ)', 'Chú ý 220 = 两百二十'],
          ],
        },
        examples: [
          { hanzi: '两个人', pinyin: 'liǎng gè rén', gloss: 'Hai người — trước lượng từ 个 bắt buộc dùng 两', speakText: '两个人', practiceChar: '两' },
          { hanzi: '两杯茶', pinyin: 'liǎng bēi chá', gloss: 'Hai ly trà — trước lượng từ 杯 dùng 两', speakText: '两杯茶', practiceChar: '杯' },
          { hanzi: '十二', pinyin: 'shí\'èr', gloss: 'Số 12 — hàng đơn vị của số ghép luôn dùng 二', speakText: '十二', practiceChar: '二' },
          { hanzi: '两百元', pinyin: 'liǎng bǎi yuán', gloss: 'Hai trăm tệ — khẩu ngữ ưa dùng 两百', speakText: '两百元', practiceChar: '百' },
        ],
      },
      {
        id: 'd13-sec3',
        title: 'Giải Mã Hội Thoại Sinh Tồn #1–#2 (Chào Hỏi & Giới Thiệu Quốc Tịch)',
        badge: 'Hội thoại · Thực chiến',
        summary:
          'Sau 12 ngày tích lũy âm thanh, thanh điệu và 7 khung ngữ pháp Cấp 1, hôm nay bạn chính thức ghép tất cả lại thành hai cuộc trò chuyện thật! Hãy nhìn kỹ cấu trúc bộ thủ và các điểm biến điệu ẩn trong lời thoại để khi bấm Shadowing miệng nói ra thật trôi chảy.',
        visualId: 'radical-positions',
        visualCaption: 'Nhìn nhanh bộ thủ quen thuộc trong câu thoại đầu đời: 您 (Nhân + Tâm = tôn trọng), 叫 (Khẩu = gọi tên), 越 (Tẩu = bước qua).',
        bullets: [
          'Chào lịch sự với người lớn tuổi / thầy cô: 您好！(Nín hǎo! — thanh 2 + 3, không biến điệu). Chào bạn bè: 你好！(Nǐ hǎo → đọc ní hǎo!).',
          'Hỏi và giới thiệu tên: 请问，你叫什么名字？(Xin hỏi, bạn tên là gì?) → 我叫… (Tôi tên là…).',
          'Giới thiệu quốc tịch & hỏi lại: 我是越南人。你呢？(Tôi là người Việt Nam. Còn bạn thì sao?) → 我是中国人。(Tôi là người Trung Quốc.)',
          'Cách luyện Shadowing 3 bước: (1) Nghe 1 lượt hiểu ý → (2) Bấm 0.65x đọc đuổi sát nhịp thanh điệu của loa → (3) Đóng vai nhân vật A rồi đổi sang B ở tốc độ 1.0x!',
        ],
        examples: [
          { hanzi: '您好！', pinyin: 'Nín hǎo!', gloss: 'Chào thầy / Chào ngài ạ! (cấu trúc 您 = 你 trên 心)', speakText: '您好', practiceChar: '您' },
          { hanzi: '请问，你叫什么名字？', pinyin: 'Qǐngwèn, nǐ jiào shénme míngzi?', gloss: 'Xin hỏi, bạn tên là gì?', speakText: '请问，你叫什么名字？', practiceChar: '叫' },
          { hanzi: '我是越南人。', pinyin: 'Wǒ shì Yuènánrén.', gloss: 'Tôi là người Việt Nam (áp dụng trực tiếp bài g02)', speakText: '我是越南人', practiceChar: '越' },
          { hanzi: '很高兴认识您！', pinyin: 'Hěn gāoxìng rènshi nín!', gloss: 'Rất vui được làm quen với thầy/cô ạ!', speakText: '很高兴认识您', practiceChar: '高' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd13-q1',
        question: 'Bạn muốn nói "Tôi không có hai quyển sách". Câu nào ĐÚNG cả quy tắc 没有 lẫn 二/两?',
        options: [
          '我不有二本书。',
          '我没有两本书。',
          '我没有二本书。',
        ],
        correctIndex: 1,
        explanation:
          'Hoàn hảo! Phủ định của 有 luôn là 没有 (không bao giờ *不有), và đứng trước lượng từ 本 bắt buộc dùng 两 (两本书).',
      },
      {
        id: 'd13-q2',
        question: 'Trong các cụm từ sau, cụm nào dùng SAI chữ 二 / 两?',
        options: [
          '二十二 (số 22).',
          '两杯咖啡 (hai ly cà phê).',
          '十两 (số 12).',
        ],
        correctIndex: 2,
        explanation:
          'Chính xác! Số 12 phải nói là 十二 (shí\'èr) — ở hàng chục và hàng đơn vị của số ghép (12, 20, 22, 32...) tuyệt đối không dùng 两.',
      },
    ],
    practiceIntro:
      'Hoàn thành 2 bài ngữ pháp cuối của Cấp 1 (g06 & g07), rồi bước ngay vào Phòng Hội Thoại đóng vai giao tiếp #1–#2 bằng chính giọng nói của bạn!',
    tasks: [
      {
        id: 'd13-t1',
        title: 'Học & hoàn thành Ngữ pháp #6: Động từ 有 & Phủ định 没有 (g06)',
        detail: 'Vào Phòng Ngữ Pháp bài g06, làm trọn bộ Xếp câu, Tìm lỗi và Điền khuyết — chốt phản xạ không bao giờ nói *不有.',
        passCriteria: 'Hoàn thành 100% bài tập g06, nhận diện đúng cả nghĩa sở hữu và tồn tại của 有',
        targetTab: 'grammar',
        targetLessonId: 'g06',
        durationMin: 7,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd13-t2',
        title: 'Học & hoàn thành Ngữ pháp #7: Số đếm 0–999 & 二 vs 两 (g07)',
        detail: 'Vào Phòng Ngữ Pháp bài g07, luyện ghép số có chữ 零 và tách bạch 二 (số đếm/thứ tự) vs 两 (trước lượng từ).',
        passCriteria: 'Hoàn thành 100% bài tập g07, chọn chuẩn 100% giữa 二 và 两',
        targetTab: 'grammar',
        targetLessonId: 'g07',
        durationMin: 7,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd13-t3',
        title: 'Nghe & Shadowing Hội thoại #1 (Chào hỏi) và #2 (Tên & Quốc tịch)',
        detail: 'Vào Phòng Gõ & Hội Thoại → 12 Hội Thoại Mini, nghe mẫu, nhại lại theo nhịp thanh điệu rồi đóng vai A/B cho cả Hội thoại #1 và #2.',
        passCriteria: 'Đóng vai trôi chảy cả Hội thoại #1 & #2, nói chuẩn biến điệu 你好 (ní hǎo) và 不是 (bú shì)',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 11,
        skillTag: 'Hội thoại',
      },
    ],
    tipForViet:
      'Một bẫy lệch số cực hay gặp ở người mới: Thứ Hai trong tiếng Trung là 星期一 (số 1 — ngày đầu tuần), Thứ Ba là 星期二 (số 2)! Đừng dịch ngang "Thứ Hai = 星期二" nhé — bạn sẽ học trọn hệ ngày giờ ở Tuần 3!',
    ankiPairingNote:
      'Hãy thêm 3 chữ xuất hiện ngay trong Hội thoại #1–#2 hôm nay (như 您, 越, 南 hoặc 叫) vào thanh Kèm Anki nếu bạn chưa viết đạt ≥ 85%.',
  },

  // ==================== NGÀY 14 ====================
  {
    day: 14,
    week: 2,
    title: 'Tổng Kết Tuần 2 — Phủ Xanh 8/16 Cặp Thanh, Ôn Cấp 1 & Viết Chữ Từ Anki',
    subtitle: 'Chốt vững toàn bộ nền tảng biến điệu, 7 khung câu Cấp 1 và nối trực tiếp với kho chữ Anki của bạn',
    estimatedMin: 24,
    focusPillars: ['Thanh điệu %', 'Ngữ pháp', 'Viết nét %'],
    learningOutcomes: [
      'Đạt cột mốc Tuần 2 trên Ma trận 16 Cặp Thanh: phủ xanh tối thiểu 8/16 ô và biết cách tự vá 4 cặp thanh hay yếu nhất (2-3, 3-2, 4-4, 3-3).',
      'Hệ thống hóa trong 1 bảng duy nhất toàn bộ 7 công thức Ngữ pháp Cấp 1 (g01–g07) cùng 7 bẫy dịch Việt ↔ Trung tương ứng.',
      'Vận dụng thành thạo thanh Kèm Anki để biến 5 chữ khó nhất tuần này trên Anki thành chữ viết chấm xanh ≥ 80%.',
    ],
    theorySections: [
      {
        id: 'd14-sec1',
        title: 'Chiến Lược Phủ Xanh Ma Trận 16 Cặp Thanh — Vá Đúng 4 Điểm Yếu Kinh Điển',
        badge: 'Cột mốc Tuần 2',
        summary:
          'Bạn đã đi qua trọn cả 4 hàng T1, T2, T3, T4 trên Ma trận 16 Cặp Thanh! Ở Ngày tổng kết Tuần 2, mục tiêu không phải luyện dàn trải mà là nhắm thẳng vào những ô đang còn trống hoặc màu vàng/đỏ — đặc biệt 4 ô hay gây lệch giọng nhất cho người Việt.',
        visualId: 'tone-pair-matrix-visual',
        visualCaption: 'Mục tiêu cuối Tuần 2: phủ xanh ≥ 8/16 ô cặp thanh (mỗi hàng tối thiểu 2 ô vững chắc) trước khi tiến tới phủ kín 16/16 vào Tuần 4.',
        bullets: [
          'Ô 3-2 (语言 yǔyán) & 2-3 (牛奶 niúnǎi, 明天/水果): Luôn neo độ trầm đáy 21 cho Thanh 3 và đường đi lên sáng 35 cho Thanh 2 — không đọc cả hai na ná dấu hỏi.',
          'Ô 4-4 (再见 zàijiàn, 现在 xiànzài): Thả ngắn âm 1 (5→3) rồi bật lại lên đỉnh 5 cho âm 2 (5→1), giữ giọng sắc nét tới tận âm cuối.',
          'Ô 3-3 (你好 ní hǎo, 很好 hén hǎo): Kiểm tra xem miệng có tự động đổi thành 2-3 mà không cần dừng lại suy nghĩ hay chưa.',
          'Cách vá 60 giây cho mỗi ô yếu: Nghe mẫu 0.65x 2 lần → Ước lượng hình đường cong bằng tay trong không khí → Ghi âm chấm điểm % 2 lượt liên tiếp.',
        ],
        examples: [
          { hanzi: '老师', pinyin: 'lǎoshī (3-1)', gloss: 'Ô 3-1 mẫu mực: Bán Thanh 3 (21) bật thẳng lên đỉnh 55', speakText: '老师', practiceChar: '老' },
          { hanzi: '明天', pinyin: 'míngtiān (2-1)', gloss: 'Ô 2-1 mẫu mực: Lên mượt 35 nối êm sang 55', speakText: '明天', practiceChar: '明' },
          { hanzi: '现在', pinyin: 'xiànzài (4-4)', gloss: 'Ô 4-4 mẫu mực: Nhấc lại đỉnh 5 cho âm tiết thứ hai', speakText: '现在', practiceChar: '现' },
          { hanzi: '学习', pinyin: 'xuéxí (2-2)', gloss: 'Ô 2-2 mẫu mực: Hai nhịp đi lên rõ rệt, không gộp phẳng', speakText: '学习', practiceChar: '学' },
        ],
      },
      {
        id: 'd14-sec2',
        title: 'Bản Tóm Tắt Vàng 7 Công Thức Cấp 1 (g01–g07) & Cầu Nối Kèm Anki Cuối Tuần',
        badge: 'Tổng ôn Cấp 1',
        summary:
          'Chỉ trong 7 ngày của Tuần 2, bạn đã nắm trọn 7 khung câu xương sống của tiếng Trung sơ cấp (Cấp 1: g01–g07). Hãy rà nhanh bảng đối chiếu 7 bẫy Việt ↔ Trung dưới đây — nếu bạn tự cười nhận ra ngay lỗi sai ở cột cuối, tức là nền ngữ pháp Cấp 1 của bạn đã cực kỳ chắc chắn!',
        visualId: 'anki-30min-cycle',
        visualCaption: 'Kết nối Anki cuối Tuần 2: lấy 5 chữ hay quên nhất trong tuần dán vào Phòng Viết để tách bộ thủ & chốt điểm % ≥ 80%.',
        bullets: [
          'g01 (S+V+O & 们): 们 chỉ gắn sau người (我们, 他们), tuyệt đối không gắn sau vật (*书们).',
          'g02 (A 是 B) vs g03 (S + 很 + Adj): 是 chỉ nối DANH TỪ; tính từ đi với 很 (khẳng định) hoặc 不 (phủ định) — CẤM *我是很忙!',
          'g04 (... 的 + N): Đảo ngược 180° — DANH TỪ CHÍNH luôn nằm cuối cùng (我的汉语书, 很热的茶).',
          'g05 (这/那 & Lượng từ): Luôn đặt cầu nối lượng từ (个 本 杯 张 只 块) giữa Số / 这 / 那 và Danh từ.',
          'g06 (有 / 没有) & g07 (二 vs 两): Phủ định của 有 luôn là 没有 (CẤM *不有!); trước lượng từ dùng 两 (两个人), đếm số và số ghép dùng 二 (十二, 二十).',
        ],
        table: {
          headers: ['Bài', 'Công thức cốt lõi', 'Câu chuẩn ✅', 'Bẫy VN cần né ❌'],
          rows: [
            ['g01', 'S + V + O (+ 们 cho người)', '我们喝茶。', '*我喝茶们'],
            ['g02', 'A + 是 / 不是 + Danh từ B', '我是越南人。', '*我是很忙'],
            ['g03', 'S + 很 / 不 + Tính từ', '今天很热。', '*今天是热'],
            ['g04', '[Bổ nghĩa] + 的 + [Danh từ chính]', '我的汉语书', '*书的我'],
            ['g05', 'Số / 这 / 那 + Lượng từ + N', '一本书 · 两杯茶', '*一书 · *这茶'],
            ['g06', 'S + 有 / 没有 + O', '我没有时间。', '*我不有时间'],
            ['g07', '两 + Lượng từ vs 二 (đếm/ghép)', '两个人 · 十二', '*二个人 · *十两'],
          ],
        },
        examples: [
          { hanzi: '我们喝茶。', pinyin: 'Wǒmen hē chá.', gloss: 'Ôn g01: S + V + O với đại từ số nhiều', speakText: '我们喝茶', practiceChar: '茶' },
          { hanzi: '我的汉语书', pinyin: 'wǒ de Hànyǔ shū', gloss: 'Ôn g04: Cụm định ngữ đảo ngược hoàn chỉnh', speakText: '我的汉语书', practiceChar: '语' },
          { hanzi: '我没有时间。', pinyin: 'Wǒ méiyǒu shíjiān.', gloss: 'Ôn g06: Phủ định chuẩn 没有', speakText: '我没有时间', practiceChar: '时' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd14-q1',
        question: 'Trong 4 câu sau (tổng hợp g01–g07), câu nào ĐÚNG NGỮ PHÁP 100%?',
        options: [
          '我是很累，我不有时间。',
          '我有两个好朋友，他们都很忙。',
          '这茶很热的是我妈妈的。',
        ],
        correctIndex: 1,
        explanation:
          'Xuất sắc! "我有两个好朋友，他们都很忙。" chuẩn cả 4 điểm: 两 trước lượng từ 个, 好朋友 lược 的 tự nhiên, 他们 dùng 们 cho người, và 很忙 không chèn 是!',
      },
      {
        id: 'd14-q2',
        question: 'Cặp biến điệu nào sau đây ĐÚNG CẢ BA cụm từ?',
        options: [
          '你好 (ní hǎo) · 不是 (bú shì) · 一天 (yì tiān).',
          '你好 (nǐ háo) · 不是 (bù shì) · 一天 (yí tiān).',
          '你好 (ní hǎo) · 不是 (bù shì) · 一天 (yī tiān).',
        ],
        correctIndex: 0,
        explanation:
          'Tuyệt vời! Bạn đã làm chủ trọn vẹn cả 3 quy tắc biến điệu lớn của tiếng Trung: 3+3→2+3 (ní hǎo), 不 trước T4→T2 (bú shì), và 一 trước T1→T4 (yì tiān)!',
      },
    ],
    practiceIntro:
      'Hoàn tất 3 thử thách tổng kết Tuần 2 để đóng triện chặng 14/30 ngày — nửa chặng đường đầu tiên đầy tự hào!',
    tasks: [
      {
        id: 'd14-t1',
        title: 'Phủ xanh tối thiểu 8/16 ô trên Ma trận 16 Cặp Thanh',
        detail: 'Mở Phòng Thanh Điệu % → Ma trận 16 Cặp Thanh, chọn những ô còn trống hoặc điểm thấp để ghi âm nâng mốc ≥ 75% cho ít nhất 8/16 ô.',
        passCriteria: 'Đạt tối thiểu 8/16 ô xanh (≥ 75%) trải đều trên 4 hàng T1–T4',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 9,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd14-t2',
        title: 'Tổng ôn 7 công thức Cấp 1 (g01–g07) trong Sổ Tay 26 Công Thức Ngữ Pháp',
        detail: 'Mở Thư Viện Tài Nguyên → Sổ Tay 26 Công Thức Ngữ Pháp, rà kỹ mục Cấp 1 (g01–g07) và tự đặt 1 câu mẫu miệng cho mỗi công thức.',
        passCriteria: 'Đặt trôi chảy 7 câu mẫu đúng ngữ pháp không nhìn đáp án cho g01–g07',
        targetTab: 'resources',
        targetSubTab: 'cheatsheets',
        targetResourceId: 'cs-grammar',
        durationMin: 6,
        skillTag: 'Tài nguyên',
      },
      {
        id: 'd14-t3',
        title: 'Dán 5 chữ Hán từ Anki vào thanh Kèm Anki & viết chấm điểm %',
        detail: 'Mở Phòng Viết, dùng thanh Kèm Anki dán 5 chữ bạn hay quên mặt chữ tuần này (hoặc chọn bộ mẫu 好, 汉, 是, 很, 茶) và luyện viết đạt ≥ 80%.',
        passCriteria: 'Hoàn thành viết chấm điểm % cho 5 chữ với điểm trung bình ≥ 80%',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '好',
        durationMin: 9,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Đi hết Ngày 14 là bạn đã vượt qua "bức tường bỏ cuộc" lớn nhất của người tự học tiếng Trung! Từ Tuần 3, bạn sẽ bắt đầu đặt đủ mọi loại câu hỏi, gõ phím Pinyin thực chiến và nghe hiểu câu hoàn chỉnh.',
    ankiPairingNote:
      'Cuối tuần 2: kiểm tra nhanh số thẻ mới/ngày trên Anki — nếu số Review mỗi ngày đang vượt 15 phút, hãy hạ thẻ mới xuống 6–8 thẻ/ngày để giữ nhịp 30 phút thật nhẹ nhàng!',
  },

  // ==================== NGÀY 15 ====================
  {
    day: 15,
    week: 3,
    title: 'Ngữ Pháp #8 (吗/呢), #9 (Hỏi V不V), Nhập Môn Gõ Pinyin (v→ü) & Chữ Trái–Phải ⿰',
    subtitle: 'Khởi động Tuần 3: Mở khóa hai kiểu hỏi Có/Không, gõ tiếng Trung siêu tốc và tỉ lệ vàng 1/3 : 2/3',
    estimatedMin: 25,
    focusPillars: ['Ngữ pháp', 'Gõ IME', 'Viết nét %'],
    learningOutcomes: [
      'Đặt thành thạo 3 mẫu hỏi cơ bản: câu hỏi Có/Không với 吗, câu hỏi nối mạch ngắn gọn với 呢 ("Còn ... thì sao?"), và câu hỏi chính phản V 不 V / Adj 不 Adj (tuyệt đối KHÔNG kèm 吗!).',
      'Nắm vững cơ chế bộ gõ Pinyin IME trên mọi thiết bị: gõ không dấu thanh, gõ liền cả cụm, và quy tắc vàng dùng phím "v" thay cho "ü" (nv → 女, lv → 绿).',
      'Căn chuẩn tỉ lệ vàng Trái–Phải (⿰: 1/3 trái nhường chỗ cho 2/3 phải) khi viết nhóm chữ ghép Chặng 3 (你 他 她 们 妈 好).',
    ],
    theorySections: [
      {
        id: 'd15-sec1',
        title: 'Ngữ Pháp #8 (吗 / 呢) & #9 (Câu Hỏi Chính Phản V 不 V / Adj 不 Adj)',
        badge: 'Ngữ pháp · g08 & g09',
        summary:
          'Bước sang Tuần 3 (Cấp 2: Câu Hỏi & Phủ Định), bạn sẽ thấy đặt câu hỏi tiếng Trung dễ bất ngờ: KHÔNG cần đảo trợ động từ như tiếng Anh ("Do you... / Are you...")! Chỉ cần gắn 吗 vào cuối câu trần thuật, hoặc lặp dạng khẳng–phủ định V 不 V là có ngay câu hỏi tự nhiên.',
        visualId: 'grammar-question-forms',
        visualCaption: 'Hai cách hỏi Có/Không song hành: (1) Câu trần thuật + 吗？ hoặc (2) Lặp V 不 V / Adj 不 Adj？ — Tuyệt đối KHÔNG gộp cả hai!',
        bullets: [
          'Mẫu #1 — Trợ từ nghi vấn 吗 (ma — thanh nhẹ): Giữ nguyên 100% trật tự câu khẳng định rồi gắn 吗 vào cuối! Ví dụ: 你是学生。(Bạn là học sinh) → 你是学生吗？(Bạn là học sinh phải không?).',
          'Mẫu #2 — Trợ từ hỏi lại 呢 (ne — thanh nhẹ): Gắn ngay sau danh từ/đại từ để hỏi ngược lại cùng ngữ cảnh ("Còn ... thì sao?"): 我很好，你呢？(Tôi rất khỏe, còn bạn thì sao?), 我的书呢？(Sách của tôi đâu rồi?).',
          'Mẫu #3 — Câu hỏi chính phản (V 不 V / Adj 不 Adj): Đặt dạng khẳng định và phủ định cạnh nhau (bỏ 很 trước tính từ!). Ví dụ: 你忙不忙？(Bạn có bận không?), 你喝不喝茶？(Bạn có uống trà không?), 你有没有钱？(Với 有 phải dùng 有没有!).',
          'QUY TẮC CẤM SỐ 1: Đã hỏi dạng chính phản (V 不 V / Adj 不 Adj) thì TUYỆT ĐỐI KHÔNG thêm 吗 ở cuối câu! (*你忙不忙吗？ là SAI hoàn toàn!). Khi động từ/tính từ 2 âm tiết (như 喜欢), có thể rút gọn thành 喜不喜欢 hoặc 喜欢不喜欢.',
        ],
        table: {
          headers: ['Kiểu hỏi', 'Công thức chuẩn', 'Ví dụ đúng ✅', 'Bẫy cần tránh ❌'],
          rows: [
            ['Hỏi 吗', 'Câu trần thuật + 吗？', '你喝茶吗？ / 你忙吗？', 'Quên hạ giọng thanh nhẹ ma'],
            ['Hỏi lại 呢', 'Danh từ / Đại từ + 呢？', '我是越南人，你呢？', 'Dùng 吗 thay cho "còn bạn?"'],
            ['Chính phản V不V', 'S + V 不 V (+ O)？', '你去不去？ / 你喝不喝茶？', '*你去不去吗？ (dư 吗!)'],
            ['Chính phản với 有', 'S + 有没有 + O？', '你有没有汉语书？', '*你有不有书？ (cấm 不有!)'],
          ],
        },
        examples: [
          { hanzi: '你是学生吗？', pinyin: 'Nǐ shì xuésheng ma?', gloss: 'Bạn là học sinh phải không? (gắn 吗 cuối câu trần thuật)', speakText: '你是学生吗？', practiceChar: '吗' },
          { hanzi: '我很好，你呢？', pinyin: 'Wǒ hěn hǎo, nǐ ne?', gloss: 'Tôi khỏe, còn bạn thì sao? (呢 hỏi nối mạch cực gọn)', speakText: '我很好，你呢？', practiceChar: '呢' },
          { hanzi: '你忙不忙？', pinyin: 'Nǐ máng bu máng?', gloss: 'Bạn có bận không? (chính phản bỏ 很 và KHÔNG thêm 吗!)', speakText: '你忙不忙？', practiceChar: '忙' },
          { hanzi: '你喝不喝茶？', pinyin: 'Nǐ hē bu hē chá?', gloss: 'Bạn có uống trà không? (不 ở giữa đọc thanh nhẹ bu)', speakText: '你喝不喝茶？', practiceChar: '喝' },
        ],
      },
      {
        id: 'd15-sec2',
        title: 'Nhập Môn Gõ Pinyin IME — Không Cần Dấu Thanh, Gõ Cả Cụm & Phím v → ü',
        badge: 'Gõ IME · Thực chiến',
        summary:
          'Trên thực tế hiện đại, 95% thời gian dùng chữ Hán trên điện thoại và máy tính là GÕ PINYIN (IME). Gõ Pinyin cũng là công cụ luyện phát âm miễn phí tốt nhất: hễ bạn gõ không ra chữ mình muốn, 90% là do bạn đang nhớ nhầm -n/-ng, zh/z hoặc quên quy tắc phím v!',
        visualId: 'ime-keyboard-flow',
        visualCaption: 'Luồng gõ Pinyin IME chuẩn: Gõ chữ cái không dấu → Dùng phím v thay cho ü (sau n/l) → Gõ liền cả cụm → Chọn chữ bằng Space hoặc phím số.',
        bullets: [
          'Quy tắc 1 — Gõ 100% KHÔNG dấu thanh: Muốn gõ 你好, chỉ gõ liền "nihao" rồi bấm Space để chọn ứng viên #1 (hoặc bấm phím số 1–5).',
          'Quy tắc 2 — Phím "v" thay thế cho "ü": Vì bàn phím QWERTY không có phím ü, mọi bộ gõ tiếng Trung (Windows, macOS, iOS, Android) dùng phím "v": gõ "nv" → 女 (nǚ), "lv" → 绿 (lǜ), "lve" → 略! Riêng sau j, q, x, y cứ gõ "u" bình thường ("qu" → 去, "xue" → 学, "yue" → 月).',
          'Quy tắc 3 — Gõ liền CẢ CỤM từ (đừng gõ lẻ từng chữ!): Gõ "woxihuanhecha" → máy tự khớp chính xác 我喜欢喝茶, giảm 80% thời gian phải dò từ đồng âm!',
          'Quy tắc 4 — Dấu nháy đơn (\') tách ranh giới âm tiết: Dùng khi âm tiết sau bắt đầu bằng a, o, e để tránh máy ghép nhầm — ví dụ gõ "xi\'an" → 西安 (Tây An) khác "xian" → 先 (trước); gõ "nv\'er" → 女儿 (con gái).',
        ],
        table: {
          headers: ['Chữ Hán muốn gõ', 'Phím cần bấm trên IME', 'Lý do / Mẹo'],
          rows: [
            ['你好', 'nihao + Space', 'Gõ liền cụm không dấu thanh'],
            ['女 / 绿', 'nv / lv', 'Sau n, l bắt buộc dùng phím "v" thay cho ü'],
            ['去 / 学 / 月', 'qu / xue / yue', 'Sau j, q, x, y gõ thẳng phím "u"'],
            ['西安 / 女儿', 'xi\'an / nv\'er', 'Dùng dấu \' tách khi âm sau mở bằng a, o, e'],
          ],
        },
        examples: [
          { hanzi: '女', pinyin: 'nǚ (gõ: nv)', gloss: 'Phụ nữ — dùng phím v thay cho ü sau chữ n', speakText: '女', practiceChar: '女' },
          { hanzi: '绿', pinyin: 'lǜ (gõ: lv)', gloss: 'Màu xanh lá — dùng phím v thay cho ü sau chữ l', speakText: '绿', practiceChar: '绿' },
          { hanzi: '去', pinyin: 'qù (gõ: qu)', gloss: 'Đi — sau q gõ thẳng u (không cần bấm v)', speakText: '去', practiceChar: '去' },
          { hanzi: '你好', pinyin: 'nǐ hǎo (gõ: nihao)', gloss: 'Xin chào — gõ liền 2 âm tiết không dấu rồi bấm Space', speakText: '你好', practiceChar: '你' },
        ],
      },
      {
        id: 'd15-sec3',
        title: 'Tỉ Lệ Vàng Chữ Kết Cấu Trái–Phải (⿰) — Nhường Chỗ 1/3 : 2/3',
        badge: 'Viết chữ · Chặng 3 (⿰)',
        summary:
          'Từ Chặng 3, bạn bắt đầu viết các chữ ghép Trái–Phải (⿰) chiếm hơn 60% tổng số chữ Hán! Sai lầm lớn nhất của người mới là chia đôi ô 50/50 khiến chữ bị tách rời như hai chữ đứng cạnh nhau. Bí quyết viết đẹp ngay lập tức là quy tắc "Trái thon gọn 1/3, Phải rộng rãi 2/3"!',
        bullets: [
          'Các bộ thủ bên trái (亻 Nhân đứng, 女 Nữ, 口 Khẩu, 讠 Ngôn, 氵 Thủy) phải viết THON DỌC, ép gọn trong khoảng 1/3 chiều ngang bên trái ô 米字格.',
          'Mẹo biến đổi nét khi đứng bên trái: Nét Ngang của bộ 女 (trong 妈, 好) hay 土 khi đứng bên trái sẽ hơi HẤT LÊN (提) và thu ngắn bên phải để KHÔNG đâm sang phần chữ bên phải!',
          'Luôn tuân Quy tắc 4 (Trái trước, Phải sau): hoàn tất trọn vẹn bộ bên trái rồi mới chuyển sang viết phần bên phải ôm sát vào tâm ô.',
        ],
        examples: [
          { hanzi: '你', pinyin: 'nǐ', gloss: 'Bạn — bộ 亻 thon gọn 1/3 trái, nhường 2/3 cho 尔', speakText: '你', practiceChar: '你' },
          { hanzi: '他', pinyin: 'tā', gloss: 'Anh ấy — bộ 亻 (trái) + 也 (phải, kéo cong móc rộng)', speakText: '他', practiceChar: '他' },
          { hanzi: '们', pinyin: 'men', gloss: 'Số nhiều — bộ 亻 (trái) + 门 (phải, cổng rộng rãi)', speakText: '们', practiceChar: '们' },
          { hanzi: '妈', pinyin: 'mā', gloss: 'Mẹ — bộ 女 (trái thon gọn) + 马 (phải gợi âm mǎ!)', speakText: '妈', practiceChar: '妈' },
        ],
      },
    ],
    theoryCheck: [
      {
        id: 'd15-q1',
        question: 'Bạn muốn hỏi "Bạn có thích uống trà không?" bằng dạng câu hỏi chính phản. Câu nào ĐÚNG chuẩn?',
        options: [
          '你喝不喝茶吗？',
          '你喝不喝茶？',
          '你很喝不喝茶？',
        ],
        correctIndex: 1,
        explanation:
          'Chính xác! Câu hỏi chính phản (V 不 V) tự thân đã mang nghĩa nghi vấn nên TUYỆT ĐỐI KHÔNG gắn thêm 吗 ở cuối câu.',
      },
      {
        id: 'd15-q2',
        question: 'Trên bàn phím Pinyin QWERTY, bạn phải bấm tổ hợp phím nào để gõ ra hai chữ 女 (nǚ) và 学 (xué)?',
        options: [
          'Gõ "nu" và "xve".',
          'Gõ "nv" và "xue".',
          'Gõ "nv" và "xve".',
        ],
        correctIndex: 1,
        explanation:
          'Chuẩn 100%! Phím "v" chỉ cần dùng cho âm ü sau n và l (nv → 女, lv → 绿); còn sau j, q, x, y ta cứ gõ thẳng chữ "u" (xue → 学, qu → 去)!',
      },
    ],
    practiceIntro:
      'Chào mừng bạn bước sang Tuần 3! Hãy làm trọn 2 bài ngữ pháp câu hỏi (g08 & g09), tập gõ thử quy tắc v → ü trên Bộ Gõ IME giả lập và luyện tỉ lệ vàng 1/3 : 2/3 với nhóm chữ Trái–Phải ⿰.',
    tasks: [
      {
        id: 'd15-t1',
        title: 'Học & hoàn thành Ngữ pháp #8: Câu hỏi 吗 & Hỏi lại 呢 (g08)',
        detail: 'Vào Phòng Ngữ Pháp bài g08, hoàn thành Xếp câu, Tìm lỗi và Điền khuyết để sử dụng linh hoạt 吗 và 呢.',
        passCriteria: 'Hoàn thành 100% bài tập g08, phân biệt rõ 吗 (hỏi Có/Không) vs 呢 (hỏi lại)',
        targetTab: 'grammar',
        targetLessonId: 'g08',
        durationMin: 6,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd15-t2',
        title: 'Học & hoàn thành Ngữ pháp #9: Câu hỏi chính phản V 不 V / Adj 不 Adj (g09)',
        detail: 'Vào Phòng Ngữ Pháp bài g09, luyện chuyển câu trần thuật sang dạng chính phản và sửa lỗi thừa 吗 hoặc thừa 很.',
        passCriteria: 'Hoàn thành 100% bài tập g09, tuyệt đối không thêm 吗 sau V 不 V',
        targetTab: 'grammar',
        targetLessonId: 'g09',
        durationMin: 6,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd15-t3',
        title: 'Luyện Gõ Pinyin IME — Chặng 1 & Thử thách phím v → ü',
        detail: 'Mở Phòng Gõ & Hội Thoại → Gõ Pinyin IME, luyện gõ không dấu thanh, gõ liền cụm và gõ thuần thục nv → 女, lv → 绿, qu → 去.',
        passCriteria: 'Hoàn thành trọn Chặng 1 Gõ IME với độ chính xác ≥ 85%, không nhầm phím v/u',
        targetTab: 'practice',
        targetSubTab: 'typing',
        durationMin: 6,
        skillTag: 'Gõ IME',
      },
      {
        id: 'd15-t4',
        title: 'Viết Chặng 3 cấu trúc Trái–Phải (⿰): 你 他 们 妈',
        detail: 'Mở Phòng Viết luyện 4 chữ ghép Trái–Phải 你, 他, 们, 妈; giữ bộ 亻 và 女 thon gọn khoảng 1/3 bên trái ô 米字格.',
        passCriteria: 'Đạt ≥ 80% cho cả 4 chữ 你 他 们 妈 với tỉ lệ Trái–Phải cân đối',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '你',
        durationMin: 7,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Mẹo kiểm tra phát âm siêu nhanh từ hôm nay: cài sẵn bàn phím "Chinese (Simplified) — Pinyin QWERTY" trên điện thoại. Mỗi khi gõ một từ mà không hiện chữ Hán, hãy dừng lại xem mình đang sai -n/-ng, zh/z hay quên chữ v!',
    ankiPairingNote:
      'Thử dùng bàn phím Pinyin trên điện thoại để tìm kiếm từ trong Anki thay vì copy-paste — chỉ 1 phút/ngày thôi mà khả năng nhận diện mặt chữ của bạn sẽ tăng vọt.',
  },
];
