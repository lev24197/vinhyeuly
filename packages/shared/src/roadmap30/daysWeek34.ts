import type { DayPlan } from './types.js';

/**
 * Days 16–30 (Weeks 3 & 4): Textbook-grade Vietnamese theory + visual diagram cues +
 * audio examples + conceptual checks + hands-on practice tasks.
 * STRICTLY ZERO vocabulary flashcards & ZERO strict-tofu emojis.
 */
export const DAYS_WEEK_3_4: readonly DayPlan[] = [
  // ==================== NGÀY 16 ====================
  {
    day: 16,
    week: 3,
    title: 'Từ Để Hỏi Tại Chỗ (什么 / 谁 / 哪儿), 几 vs 多少 & 11 Bộ Thủ Đời Sống',
    subtitle: 'Đặt câu hỏi giữ nguyên trật tự câu trả lời và giải mã bộ thủ nhà cửa, tiền bạc, ăn uống',
    estimatedMin: 25,
    focusPillars: ['Ngữ pháp', 'Bộ thủ', 'Hội thoại'],
    learningOutcomes: [
      'Đặt trôi chảy câu hỏi với 什么 (gì), 谁 (ai), 哪 (nào), 哪儿 (ở đâu) mà không đảo từ lên đầu câu như tiếng Anh.',
      'Phân biệt dứt khoát 几 (+ lượng từ, số nhỏ < 10) với 多少 (số lớn / hỏi giá, có thể bỏ lượng từ).',
      'Nhận diện nhanh 11 bộ thủ nhóm Đời sống (宀, 广, 门, 囗, 车, 饣, 衤, 贝, 纟, 王) để bóc tách chữ mới trên Anki.',
    ],
    theorySections: [
      {
        id: 'd16-sec1',
        title: '1. Nguyên tắc vàng "Đặt từ hỏi đúng chỗ câu trả lời"',
        badge: 'Ngữ pháp #10 & #11',
        summary:
          'Tiếng Trung không đảo ngữ khi hỏi! Bạn chỉ cần hình dung câu trả lời hoàn chỉnh, rồi thay đúng phần thông tin còn thiếu bằng 什么 / 谁 / 哪 / 哪儿 — và TUYỆT ĐỐI không gắn thêm 吗 ở cuối câu.',
        bullets: [
          'Câu trả lời: 我叫阿明 → Thay 阿明 bằng 什么名字 → 你叫什么名字？ (Bạn tên gì?).',
          'Câu trả lời: 他是我的老师 → Thay 我的老师 bằng 谁 → 他是谁？ (Anh ấy là ai?).',
          '几 (jǐ): hỏi số lượng nhỏ ước chừng dưới 10 (hoặc giờ, tháng, ngày), BẮT BUỘC đi kèm lượng từ: 几个人, 几本书, 几点.',
          '多少 (duōshao): hỏi số lượng lớn, chưa rõ nhiều ít hoặc hỏi giá tiền (多少钱?), có thể lược lượng từ: 多少学生 / 多少个学生.',
        ],
        table: {
          headers: ['Từ hỏi', 'Pinyin', 'Hỏi về', 'Ví dụ chuẩn', 'Lưu ý quan trọng'],
          rows: [
            ['什么', 'shénme', 'Cái gì / Gì', '你吃什么？', 'Có thể kèm danh từ: 什么书 (sách gì)'],
            ['谁', 'shéi', 'Ai', '他是谁？', 'Làm chủ ngữ hoặc tân ngữ đều được'],
            ['哪 + Lượng từ', 'nǎ', 'Cái nào / Nước nào', '你是哪国人？', 'Thanh 3 (nǎ), khác 那 (nà — kia)!'],
            ['哪儿 / 哪里', 'nǎr / nǎlǐ', 'Ở đâu', '你去哪儿？', '哪儿 phổ biến miền Bắc, 哪里 phổ biến miền Nam'],
            ['几 + Lượng từ', 'jǐ', 'Mấy (< 10)', '你家有几口人？', 'KHÔNG ĐƯỢC thiếu lượng từ (*几人 là sai)'],
            ['多少', 'duōshao', 'Bao nhiêu', '这个多少钱？', 'Hỏi giá luôn dùng 多少钱 (không dùng *几钱)'],
          ],
        },
        examples: [
          {
            hanzi: '你叫什么名字？',
            pinyin: 'Nǐ jiào shénme míngzi?',
            gloss: 'Bạn tên là gì? (Từ hỏi giữ nguyên sau động từ 叫)',
            speakText: '你叫什么名字？',
            practiceChar: '什',
          },
          {
            hanzi: '你是哪国人？',
            pinyin: 'Nǐ shì nǎ guó rén?',
            gloss: 'Bạn là người nước nào? (Chú ý 哪 thanh 3 khác 那 thanh 4)',
            speakText: '你是哪国人？',
            practiceChar: '哪',
          },
          {
            hanzi: '这个多少钱？',
            pinyin: 'Zhège duōshao qián?',
            gloss: 'Cái này bao nhiêu tiền? (Hỏi giá luôn dùng 多少)',
            speakText: '这个多少钱？',
            practiceChar: '钱',
          },
        ],
        visualId: 'grammar-question-forms',
        visualCaption: 'Sơ đồ đặt từ để hỏi tại đúng vị trí câu trả lời & phân tách 吗 / V不V / từ hỏi.',
      },
      {
        id: 'd16-sec2',
        title: '2. 11 Bộ thủ Đời sống & Vật dụng giúp nhớ mặt chữ cực nhanh',
        badge: 'Bộ thủ Đời sống',
        summary:
          'Mỗi chữ Hán phức tạp đều là lắp ghép của các bộ thủ gợi nghĩa. Nhóm Đời sống chuyên biểu thị nhà cửa, thức ăn, quần áo, xe cộ và tiền bạc.',
        bullets: [
          '宀 (Miên — mái nhà): nằm trên đỉnh chữ (⿱) — 家 (nhà), 字 (chữ), 客 (khách), 室 (phòng).',
          '门 (Môn — cổng hai cánh) & 囗 (Vi — biên giới): bao khung bên ngoài (⿴) — 问 (hỏi), 间 (gian phòng), 国 (nước), 回 (về).',
          '饣 (Thực — đồ ăn) & 衤 (Y — quần áo): nén gọn bên trái (⿰) — 饭 (cơm), 馆 (quán ăn), 衬/被 (áo/chăn).',
          '贝 (Bối — vỏ sò tiền cổ) & 钅 (Kim — kim loại): cứ thấy 贝 hoặc 钅 là liên quan giá trị, mua bán — 贵 (đắt), 买 (mua), 卖 (bán), 钱 (tiền).',
        ],
        examples: [
          {
            hanzi: '家',
            pinyin: 'jiā',
            gloss: 'Mái nhà 宀 che phía trên + 豕 bên dưới → Gia đình / Nhà',
            speakText: '我家有四口人。',
            practiceChar: '家',
          },
          {
            hanzi: '饭馆',
            pinyin: 'fànguǎn',
            gloss: 'Cả hai chữ đều mang bộ Thực 饣 bên trái → Quán ăn / Nhà hàng',
            speakText: '我们去饭馆吃饭。',
            practiceChar: '饭',
          },
          {
            hanzi: '贵',
            pinyin: 'guì',
            gloss: 'Đáy chữ có bộ Bối 贝 (tiền tệ cổ) → Đắt đỏ / Quý giá',
            speakText: '这个太贵了。',
            practiceChar: '贵',
          },
        ],
        visualId: 'radical-positions',
        visualCaption: 'Bản đồ vị trí phổ biến của bộ thủ (Trái ⿰, Trên/Dưới ⿱, Bao quanh ⿴/⿺).',
      },
    ],
    theoryCheck: [
      {
        id: 'd16-qc1',
        question: 'Câu nào hỏi đúng ngữ pháp cho nghĩa "Bạn uống gì?"',
        options: ['你喝什么吗？', '什么你喝？', '你喝什么？'],
        correctIndex: 2,
        explanation:
          'Từ hỏi 什么 đứng ngay vị trí tân ngữ sau động từ 喝 (你喝茶 → 你喝什么？) và TUYỆT ĐỐI không gắn thêm 吗 ở cuối.',
      },
      {
        id: 'd16-qc2',
        question: 'Khi muốn hỏi "Bạn có mấy quyển sách tiếng Hán?" (số nhỏ), chọn cách nói đúng:',
        options: ['你有几汉语书？', '你有几本汉语书？', '你有几钱汉语书？'],
        correctIndex: 1,
        explanation:
          'Sau 几 bắt buộc phải có lượng từ phù hợp (sách dùng 本 → 几本汉语书).',
      },
    ],
    practiceIntro:
      'Bạn đã nắm nguyên tắc đặt từ hỏi tại chỗ và 11 bộ thủ Đời sống. Bây giờ hãy áp dụng trực tiếp vào bài tập Ngữ pháp #10–#11, tra nhanh bộ thủ và đóng vai Hội thoại lịch sự #3–#4.',
    tasks: [
      {
        id: 'd16-t1',
        title: 'Hoàn thành bài tập Ngữ pháp #10 (什么 / 谁 / 哪儿)',
        detail: 'Làm đủ 3 dạng Xếp câu, Tìm lỗi và Điền khuyết để sửa triệt để thói quen gắn thừa 吗.',
        passCriteria: 'Hoàn thành ≥ 80% các câu bài tập Ngữ pháp g10',
        targetTab: 'grammar',
        targetLessonId: 'g10',
        durationMin: 7,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd16-t2',
        title: 'Hoàn thành bài tập Ngữ pháp #11 (几 vs 多少 & Hỏi tuổi)',
        detail: 'Luyện chọn lượng từ đi kèm 几 và câu hỏi giá 多少钱.',
        passCriteria: 'Hoàn thành ≥ 80% các câu bài tập Ngữ pháp g11',
        targetTab: 'grammar',
        targetLessonId: 'g11',
        durationMin: 6,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd16-t3',
        title: 'Mở Tab 45 Bộ Thủ nhóm Đời sống & viết chấm % chữ 家',
        detail: 'Nhìn kỹ vị trí mái nhà 宀 phía trên và tỉ lệ chữ 家 đạt ≥ 80%.',
        passCriteria: 'Xem đủ bộ thủ Đời sống & viết chữ 家 đạt ≥ 80%',
        targetTab: 'writing',
        targetSubTab: 'radicals',
        targetChar: '家',
        durationMin: 6,
        skillTag: 'Bộ thủ',
      },
      {
        id: 'd16-t4',
        title: 'Nghe & Shadowing Hội thoại #3 (Cảm ơn/Xin lỗi) và #4 (Hỏi thăm)',
        detail: 'Chú ý biến điệu thực tế 不客气 (bú kèqi), 一下 (yíxià) và câu hỏi 忙不忙.',
        passCriteria: 'Nghe và đóng vai trọn vẹn ít nhất 1 trong 2 hội thoại #3–#4',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 6,
        skillTag: 'Hội thoại',
      },
    ],
    tipForViet:
      'Người Việt hay nhầm 哪 (nǎ — thanh 3, có bộ Khẩu 口 bên trái, nghĩa "nào?") với 那 (nà — thanh 4, nghĩa "kia/đó"). Mẹo: miệng 口 mở ra để HỎI → 哪!',
    ankiPairingNote:
      'Gặp chữ 买 (mǎi — mua) và 卖 (mài — bán) trên Anki, hãy để ý nét 十 trên đỉnh chữ 卖: có thêm hàng (十) đem ra bán!',
  },

  // ==================== NGÀY 17 ====================
  {
    day: 17,
    week: 3,
    title: 'Bẫy Lớn Nhất VN: Phủ Định 不 vs 没(有) & Câu Hỏi Lựa Chọn 还是 vs 或者',
    subtitle: 'Dứt điểm nhầm lẫn phủ định hiện tại–ý chí với quá khứ khách quan và cách nói "hay / hoặc"',
    estimatedMin: 24,
    focusPillars: ['Ngữ pháp', 'Luyện nghe'],
    learningOutcomes: [
      'Chọn đúng 100% giữa 不 (ý chí, thói quen, hiện tại/tương lai, tính từ, 是) và 没(有) (quá khứ khách quan, động từ 有).',
      'Phân biệt rạch ròi 还是 (dùng trong câu HỎI lựa chọn) và 或者 (dùng trong câu TRẦN THUẬT).',
      'Nghe và gắn đúng dấu thanh điệu cho 5 câu ngắn HSK 1 có từ phủ định & trợ từ.',
    ],
    theorySections: [
      {
        id: 'd17-sec1',
        title: '1. Phân biệt 不 vs 没(有) — Hai trục tư duy hoàn toàn khác nhau',
        badge: 'Ngữ pháp #12 · Bẫy số 1 VN',
        summary:
          'Tiếng Việt dùng chung một chữ "không" cho hầu hết mọi câu ("Hôm qua tôi không đi", "Ngày mai tôi không đi", "Tôi không thích"), nhưng tiếng Trung tách thành 不 (chủ quan / hiện tại / thói quen) và 没 (khách quan đã chưa xảy ra trong quá khứ).',
        bullets: [
          'Dùng 不 cho: (1) Thói quen / sở thích (我不喝咖啡), (2) Ý chí hiện tại–tương lai (明天我不去), (3) Mọi tính từ (不忙, 不热), (4) Động từ 是 (不是).',
          'Dùng 没(有) cho: (1) Hành động ĐÃ KHÔNG / CHƯA xảy ra trong quá khứ (昨天我没去), (2) Phủ định duy nhất của động từ 有 (没有钱 — CẤM nói *不有!).',
          'Cẩn thận biến điệu: 不 trước thanh 4 đọc bú (不是 bú shì, 不去 bú qù); 没 luôn đọc méi (thanh 2).',
        ],
        table: {
          headers: ['Tình huống', 'Từ đúng', 'Câu chuẩn tiếng Trung', 'Lỗi người Việt hay nói'],
          rows: [
            ['Phủ định 有 (có)', '没有', '我没有时间。', '*我不有时间。(SAI)'],
            ['Quá khứ khách quan', '没(有) + V', '昨天我没吃饭。', '*昨天我不吃饭。(SAI)'],
            ['Thói quen / Không thích', '不 + V', '我不吃辣的。', 'Dùng 没 sẽ thành "hôm đó chưa ăn"'],
            ['Dự định tương lai', '不 + V', '明天我不上班。', '*明天我没上班。(SAI)'],
            ['Tính từ / 是', '不 + Adj / 不是', '今天不太冷。我不是老师。', '*今天没冷 / *我没是老师。(SAI)'],
          ],
        },
        examples: [
          {
            hanzi: '昨天我没去学校。',
            pinyin: 'Zuótiān wǒ méi qù xuéxiào.',
            gloss: 'Hôm qua tôi đã không đến trường. (Quá khứ khách quan → 没)',
            speakText: '昨天我没去学校。',
            practiceChar: '没',
          },
          {
            hanzi: '明天我不去，我很忙。',
            pinyin: 'Míngtiān wǒ bú qù, wǒ hěn máng.',
            gloss: 'Ngày mai tôi không đi, tôi rất bận. (Tương lai + ý chí → 不)',
            speakText: '明天我不去，我很忙。',
            practiceChar: '不',
          },
          {
            hanzi: '我平时不喝咖啡。',
            pinyin: 'Wǒ píngshí bù hē kāfēi.',
            gloss: 'Bình thường tôi không uống cà phê. (Thói quen → 不)',
            speakText: '我平时不喝咖啡。',
            practiceChar: '喝',
          },
        ],
        visualId: 'grammar-bu-vs-mei',
        visualCaption: 'Sơ đồ hai nhánh quyết định chọn 不 (Ý chí / Hiện tại / Adj) vs 没 (Quá khứ / 有).',
      },
      {
        id: 'd17-sec2',
        title: '2. Câu hỏi lựa chọn A 还是 B vs Trần thuật A 或者 B',
        badge: 'Ngữ pháp #13',
        summary:
          'Tiếng Việt thường nói "hay là / hoặc là", nhưng tiếng Trung phân vai cực rõ theo mục đích câu: HỎI thì dùng 还是, KỂ/ĐỀ XUẤT thì dùng 或者.',
        bullets: [
          'A 还是 B？(háishi): dùng trong câu HỎI để người nghe chọn một phương án. Ví dụ: 你喝茶还是喝咖啡？ (Bạn uống trà hay uống cà phê?).',
          'KHÔNG gắn thêm 吗 ở cuối câu 还是! Vì bản thân 还是 đã mang chức năng hỏi lựa chọn.',
          'A 或者 B (huòzhě): dùng trong câu TRẦN THUẬT mang nghĩa "hoặc A hoặc B đều được". Ví dụ: 我喝茶或者喝水都可以。',
        ],
        examples: [
          {
            hanzi: '你喝茶还是喝咖啡？',
            pinyin: 'Nǐ hē chá háishi hē kāfēi?',
            gloss: 'Bạn uống trà hay uống cà phê? (Câu hỏi lựa chọn → 还是)',
            speakText: '你喝茶还是喝咖啡？',
            practiceChar: '还',
          },
          {
            hanzi: '今天或者明天都可以。',
            pinyin: 'Jīntiān huòzhě míngtiān dōu kěyǐ.',
            gloss: 'Hôm nay hoặc ngày mai đều được. (Câu trần thuật → 或者)',
            speakText: '今天或者明天都可以。',
            practiceChar: '或',
          },
        ],
        visualId: 'grammar-question-forms',
        visualCaption: 'So sánh vị trí của 还是 trong họ câu hỏi tiếng Trung (không đi cùng 吗).',
      },
    ],
    theoryCheck: [
      {
        id: 'd17-qc1',
        question: 'Dịch đúng câu "Sáng nay tôi chưa/không ăn sáng" (việc đã qua):',
        options: ['今天早上我不吃早饭。', '今天早上我没吃早饭。', '今天早上我不是吃早饭。'],
        correctIndex: 1,
        explanation:
          'Sự việc "sáng nay" đã trôi qua, mang tính khách quan không/chưa xảy ra nên bắt buộc dùng 没 (没吃早饭).',
      },
      {
        id: 'd17-qc2',
        question: 'Bạn muốn hỏi bạn bè "Bạn đi bằng tàu điện hay đi xe buýt?", chọn từ nối đúng:',
        options: ['或者 (huòzhě)', '还是 (háishi)', '和 (hé)'],
        correctIndex: 1,
        explanation:
          'Câu hỏi lựa chọn giữa hai phương án luôn dùng 还是; 或者 chỉ dùng trong câu kể trần thuật.',
      },
    ],
    practiceIntro:
      'Lý thuyết 不 vs 没 và 还是 vs 或者 đã rõ ràng. Hãy bước sang làm bài tập bắt lỗi Ngữ pháp #12–#13 và luyện tai chép dấu thanh câu ngắn để chốt phản xạ.',
    tasks: [
      {
        id: 'd17-t1',
        title: 'Chinh phục Ngữ pháp #12: Phân biệt phủ định 不 vs 没(有)',
        detail: 'Đặc biệt chú ý các câu Tìm lỗi sai bẫy quá khứ (*昨天我不去) và *不有.',
        passCriteria: 'Đạt ≥ 85% bài tập Ngữ pháp g12',
        targetTab: 'grammar',
        targetLessonId: 'g12',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd17-t2',
        title: 'Hoàn thành Ngữ pháp #13: Câu hỏi lựa chọn A 还是 B vs 或者',
        detail: 'Hoàn thành trọn bộ 3 dạng bài để không bao giờ trộn lẫn 还是 với 或者.',
        passCriteria: 'Đạt ≥ 80% bài tập Ngữ pháp g13',
        targetTab: 'grammar',
        targetLessonId: 'g13',
        durationMin: 7,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd17-t3',
        title: 'Luyện nghe Chép Phiên Âm Ngắn (Sentence Dictation)',
        detail: 'Nghe 5 câu ngắn HSK 1 trong Phòng Luyện Tai Nghe và gắn chuẩn thanh điệu cho từng chữ.',
        passCriteria: 'Hoàn thành tối thiểu 5 câu chép phiên âm đạt ≥ 80%',
        targetTab: 'listening',
        targetSubTab: 'dictation',
        durationMin: 9,
        skillTag: 'Luyện nghe',
      },
    ],
    tipForViet:
      'Mẹo kiểm tra nhanh trong 1 giây: nếu dịch sang tiếng Việt có thể thay "không" bằng "CHƯA / ĐÃ KHÔNG" (hôm qua, sáng nay), hãy dùng 没! Nếu nói về tính cách, thói quen, dự định hoặc tính từ, dùng 不!',
    ankiPairingNote:
      'Khi ôn mỗi động từ trên Anki hôm nay (吃, 喝, 去, 看, 买), hãy tự đọc thành tiếng 1 cặp đối lập: 我不V (tôi không muốn) vs 我没V (tôi đã không làm).',
  },

  // ==================== NGÀY 18 ====================
  {
    day: 18,
    week: 3,
    title: 'Thời Gian Lớn → Nhỏ, Vị Trí S + Thời Gian + V & Bộ Gõ Pinyin IME',
    subtitle: 'Đảo tư duy nói ngày giờ theo khung rộng → hẹp và tăng tốc gõ cụm từ trên bàn phím Pinyin',
    estimatedMin: 24,
    focusPillars: ['Ngữ pháp', 'Gõ IME'],
    learningOutcomes: [
      'Nói chuẩn ngày, tháng, thứ, buổi và giờ theo thứ tự LỚN → NHỎ (ngược hoàn toàn tiếng Việt) và tránh bẫy lệch số Thứ.',
      'Đặt trạng ngữ thời gian đúng vị trí TRƯỚC động từ (S + Thời gian + V), không bao giờ đẩy ra cuối câu.',
      'Gõ liền cả cụm từ Pinyin 2–4 âm tiết trên bộ gõ IME giả lập và biết dùng dấu tách âm (\') khi cần.',
    ],
    theorySections: [
      {
        id: 'd18-sec1',
        title: '1. Trật tự Thời gian LỚN → NHỎ & Bẫy lệch Thứ của người Việt',
        badge: 'Ngữ pháp #14 & #15',
        summary:
          'Tiếng Việt đi từ nhỏ đến lớn ("8 giờ tối thứ Hai ngày 5 tháng 10"), nhưng tiếng Trung như ống kính máy quay thu dần từ khung lớn nhất xuống nhỏ nhất: Năm → Tháng → Ngày → Thứ → Buổi → Giờ → Phút.',
        bullets: [
          'Bẫy lệch số Thứ cực nguy hiểm: Thứ Hai tiếng Việt là 星期一 (số 1!), Thứ Sáu là 星期五 (số 5!), Thứ Bảy là 星期六 (số 6), Chủ Nhật là 星期天 / 星期日 (KHÔNG có *星期七!).',
          'Đơn vị giờ: 点 (giờ), 分 (phút), 半 (rưỡi / 30 phút). Ví dụ: 7:30 sáng = 早上七点半.',
          'Vị trí trong câu: Mốc thời gian CHỈ đứng ở 2 chỗ — ngay sau Chủ ngữ (我晚上七点吃饭) hoặc đầu câu (晚上七点我吃饭). TUYỆT ĐỐI không vứt ra cuối câu như tiếng Việt (*我吃饭晚上七点 là SAI!).',
          'Không cần giới từ "vào lúc / 在" trước giờ hay buổi: nói thẳng 我七点起床 (không nói *我在七点起床).',
        ],
        table: {
          headers: ['Tiếng Việt (Nhỏ → Lớn)', 'Tiếng Trung (Lớn → Nhỏ)', 'Pinyin'],
          rows: [
            ['Ngày 5 tháng 10', '十月五号 (văn viết: 十月五日)', 'shíyuè wǔ hào'],
            ['8 giờ tối ngày mai', '明天晚上八点', 'míngtiān wǎnshang bā diǎn'],
            ['Thứ Hai / Thứ Năm / Chủ Nhật', '星期一 / 星期四 / 星期天', 'xīngqīyī / xīngqīsì / xīngqītiān'],
            ['Tôi ăn cơm lúc 7 giờ tối', '我晚上七点吃饭。', 'Wǒ wǎnshang qī diǎn chī fàn.'],
          ],
        },
        examples: [
          {
            hanzi: '今天是十月五号，星期一。',
            pinyin: 'Jīntiān shì shíyuè wǔ hào, xīngqīyī.',
            gloss: 'Hôm nay là thứ Hai ngày 5 tháng 10. (Tháng → Ngày → Thứ)',
            speakText: '今天是十月五号，星期一。',
            practiceChar: '星',
          },
          {
            hanzi: '我早上七点半起床。',
            pinyin: 'Wǒ zǎoshang qī diǎn bàn qǐchuáng.',
            gloss: 'Tôi thức dậy lúc 7 giờ rưỡi sáng. (S + Thời gian + V)',
            speakText: '我早上七点半起床。',
            practiceChar: '早',
          },
          {
            hanzi: '明天下午三点见。',
            pinyin: 'Míngtiān xiàwǔ sān diǎn jiàn.',
            gloss: 'Hẹn gặp 3 giờ chiều mai. (Ngày → Buổi → Giờ → Động từ)',
            speakText: '明天下午三点见。',
            practiceChar: '明',
          },
        ],
        visualId: 'grammar-time-place-order',
        visualCaption: 'Khung trục Lớn → Nhỏ và vị trí bắt buộc của Thời gian trước Động từ trong câu tiếng Trung.',
      },
      {
        id: 'd18-sec2',
        title: '2. Tư duy gõ Pinyin IME thực chiến: Gõ cụm, không dấu thanh & dấu (\')',
        badge: 'Gõ Pinyin IME',
        summary:
          'Gõ Pinyin không chỉ để nhắn tin mà còn là bài kiểm tra phát âm miễn phí tốt nhất: hễ bạn nhầm -n/-ng hoặc zh/z là bộ gõ sẽ không hiện đúng chữ Hán.',
        bullets: [
          'Gõ hoàn toàn KHÔNG dấu thanh và gõ liền cả cụm từ 2–4 chữ (ví dụ gõ "mingtianwanshang" → 明天晚上) để bộ gõ tự lọc từ đồng âm chính xác gấp 5 lần gõ lẻ.',
          'Quy tắc phím v → ü: gõ "nv" → 女, "lv" → 绿; riêng sau j/q/x/y vẫn gõ chữ "u" bình thường ("xue" → 学, "qu" → 去).',
          'Dấu phân tách âm tiết (\'): dùng khi âm tiết sau mở đầu bằng a, o, e để tách ranh giới rõ — ví dụ gõ "xi\'an" → 西安 (khác "xian" → 先).',
        ],
        examples: [
          {
            hanzi: '明天见',
            pinyin: 'míngtiān jiàn → gõ liền: mingtianjian',
            gloss: 'Gõ liền 1 chuỗi không cần cách, bấm Space chọn ứng viên #1',
            speakText: '明天见！',
            practiceChar: '见',
          },
          {
            hanzi: '现在八点',
            pinyin: 'xiànzài bā diǎn → gõ: xianzaibadian',
            gloss: 'Bây giờ là 8 giờ — thực hành gõ cả cụm thời gian nhanh',
            speakText: '现在八点。',
            practiceChar: '现',
          },
        ],
        visualId: 'ime-keyboard-flow',
        visualCaption: 'Luồng gõ Pinyin IME: Chuỗi không dấu (v→ü) → Thanh ứng viên 1–5 → Chữ Hán chuẩn.',
      },
    ],
    theoryCheck: [
      {
        id: 'd18-qc1',
        question: 'Hôm nay là Thứ Năm (ngày thứ 4 làm việc trong tuần). Tiếng Trung nói là:',
        options: ['星期五 (xīngqīwǔ)', '星期四 (xīngqīsì)', '四星期 (sì xīngqī)'],
        correctIndex: 1,
        explanation:
          'Luôn trừ 1 so với cách đếm Thứ của tiếng Việt: Thứ Hai = 星期一, Thứ Ba = 星期二, Thứ Tư = 星期三, Thứ Năm = 星期四!',
      },
      {
        id: 'd18-qc2',
        question: 'Câu nào đặt đúng vị trí trạng ngữ thời gian cho nghĩa "Tôi đi ngủ lúc 10 giờ tối"?',
        options: ['我睡觉晚上十点。', '我晚上十点睡觉。', '我十点晚上睡觉。'],
        correctIndex: 1,
        explanation:
          'Buổi (晚上) đứng trước giờ (十点), và toàn bộ cụm thời gian 晚上十点 phải đứng TRƯỚC động từ 睡觉.',
      },
    ],
    practiceIntro:
      'Giờ bạn đã nắm rõ trục thời gian Lớn → Nhỏ và mẹo gõ cụm IME. Hãy thực hành ngay Ngữ pháp #14–#15 rồi luyện tốc độ gõ cụm từ trên Bộ Gõ Pinyin Giả Lập.',
    tasks: [
      {
        id: 'd18-t1',
        title: 'Hoàn thành Ngữ pháp #14: Ngày, Tháng, Thứ, Giờ (Lớn → Nhỏ)',
        detail: 'Cẩn thận các câu bẫy Thứ Hai (星期一) và Chủ Nhật (星期天).',
        passCriteria: 'Đạt ≥ 80% bài tập Ngữ pháp g14',
        targetTab: 'grammar',
        targetLessonId: 'g14',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd18-t2',
        title: 'Hoàn thành Ngữ pháp #15: Vị trí trạng ngữ Thời gian trước Động từ',
        detail: 'Luyện xếp câu S + Thời gian + V và câu hỏi 你几点...?.',
        passCriteria: 'Đạt ≥ 80% bài tập Ngữ pháp g15',
        targetTab: 'grammar',
        targetLessonId: 'g15',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd18-t3',
        title: 'Luyện gõ cụm từ liên tục trên Bộ Gõ Pinyin IME Giả Lập',
        detail: 'Hoàn thành ít nhất 1 chặng gõ từ/cụm câu và rèn phản xạ chọn số ứng viên.',
        passCriteria: 'Hoàn thành 1 lượt luyện gõ IME đạt ≥ 85%',
        targetTab: 'practice',
        targetSubTab: 'typing',
        durationMin: 8,
        skillTag: 'Gõ IME',
      },
    ],
    tipForViet:
      'Mẹo nhớ số Thứ không bao giờ nhầm: trong tiếng Trung, Thứ Hai là ngày LÀM VIỆC SỐ 1 (星期一) → cứ lấy số Thứ tiếng Việt TRỪ ĐI 1 là ra ngay số Trung!',
    ankiPairingNote:
      'Cài sẵn bàn phím Chinese (Simplified) Pinyin QWERTY trên điện thoại theo Sổ Tay #6 để dùng gõ tìm kiếm trực tiếp các thẻ thời gian trong Anki.',
  },

  // ==================== NGÀY 19 ====================
  {
    day: 19,
    week: 3,
    title: 'Công Thức Vàng STPVO (S + 在 + Nơi + V), Phương Vị Từ & Chữ Trên–Dưới (⿱)',
    subtitle: 'Chỉnh tận gốc lỗi đặt địa điểm ở cuối câu và làm chủ tỉ lệ cấu trúc chữ xếp tầng Trên–Dưới',
    estimatedMin: 25,
    focusPillars: ['Ngữ pháp', 'Viết nét %'],
    learningOutcomes: [
      'Áp dụng thuần thục khung vàng STPVO: Chủ ngữ → Thời gian → 在 Địa điểm → Động từ → Tân ngữ.',
      'Đặt đúng 7 phương vị từ (上, 下, 里, 外, 前面, 后面, 旁边) ở phía SAU danh từ mốc (ngược tiếng Việt!).',
      'Viết cân đối các chữ cấu trúc Trên–Dưới (⿱) như 学, 早, 是, 思 theo trục giữa ô 米字格.',
    ],
    theorySections: [
      {
        id: 'd19-sec1',
        title: '1. Công thức vàng STPVO: Địa điểm diễn ra hành động đặt TRƯỚC động từ',
        badge: 'Ngữ pháp #16 · Khung câu tối quan trọng',
        summary:
          'Đây là khác biệt lớn thứ hai giữa tiếng Việt và tiếng Trung: tiếng Việt nói "Tôi ăn cơm Ở NHÀ", nhưng tiếng Trung bắt buộc nói "Tôi Ở NHÀ ăn cơm" — địa điểm diễn ra hành động luôn chen vào giữa Chủ ngữ và Động từ!',
        bullets: [
          'Khung chuẩn 5 ô STPVO: [S Chủ ngữ] + [T Thời gian] + [P 在 + Địa điểm] + [V Động từ] + [O Tân ngữ].',
          'Ví dụ đầy đủ cả 5 ô: 我 (S) 今天晚上 (T) 在饭馆 (P) 吃 (V) 中国菜 (O) — Tối nay tôi ăn món Trung ở nhà hàng.',
          'Câu hỏi địa điểm cũng tuân thủ đúng STPVO: 你在哪儿工作？ (Bạn làm việc ở đâu?), KHÔNG nói *你工作在哪儿？.',
          'Phân biệt: khi 在 đứng một mình làm động từ chính ("đang ở đâu"), không có động từ hành động phía sau → 我在家 (Tôi ở nhà).',
        ],
        table: {
          headers: ['Trật tự sai kiểu tiếng Việt', 'Trật tự chuẩn STPVO', 'Nghĩa tiếng Việt'],
          rows: [
            ['*我吃饭在家里。', '我在家里吃饭。', 'Tôi ăn cơm ở nhà.'],
            ['*他工作在医院。', '他在医院工作。', 'Anh ấy làm việc ở bệnh viện.'],
            ['*你买水果在哪儿？', '你在哪儿买水果？', 'Bạn mua hoa quả ở đâu?'],
          ],
        },
        examples: [
          {
            hanzi: '我在学校学习汉语。',
            pinyin: 'Wǒ zài xuéxiào xuéxí Hànyǔ.',
            gloss: 'Tôi học tiếng Hán ở trường. (S + 在学校 + V + O)',
            speakText: '我在学校学习汉语。',
            practiceChar: '在',
          },
          {
            hanzi: '他中午在饭馆吃饭。',
            pinyin: 'Tā zhōngwǔ zài fànguǎn chī fàn.',
            gloss: 'Buổi trưa anh ấy ăn cơm ở nhà hàng. (Đủ S-T-P-V-O)',
            speakText: '他中午在饭馆吃饭。',
            practiceChar: '晚',
          },
        ],
        visualId: 'grammar-time-place-order',
        visualCaption: 'Khung 5 toa tàu STPVO: Chủ ngữ → Thời gian → 在 Địa điểm → Động từ → Tân ngữ.',
      },
      {
        id: 'd19-sec2',
        title: '2. Phương vị từ (Danh từ + 上/下/里/外/前面/后面/旁边) & Bố cục chữ ⿱',
        badge: 'Ngữ pháp #17 & Chữ Trên–Dưới',
        summary:
          'Cũng giống quy tắc đảo ngược của 的, phương vị từ tiếng Trung đứng SAU danh từ mốc: "trên bàn" = 桌子上 (bàn-trên), "trong phòng" = 房间里 (phòng-trong).',
        bullets: [
          'Mẫu 1 — Hỏi/kể vị trí của 1 vật cụ thể (A ở đâu): A + 在 + B + Phương vị từ (书在桌子上 — Quyển sách ở trên bàn).',
          'Mẫu 2 — Kể sự tồn tại (Ở đâu có cái gì): B + Phương vị từ + 有 + A (桌子上有一本书 — Trên bàn có một quyển sách).',
          'Mẹo viết chữ Trên–Dưới (⿱) đẹp ngay trên ô 米字格: phần trên (như 艹, 宀, 日, 学头) nén dẹt chiếm khoảng 35–40% chiều cao, nhường không gian vững chắc cho phần đế bên dưới (子, 心, 木).',
        ],
        examples: [
          {
            hanzi: '桌子上有一杯茶。',
            pinyin: 'Zhuōzi shàng yǒu yì bēi chá.',
            gloss: 'Trên bàn có một ly trà. (Danh từ 桌子 + 上 + 有)',
            speakText: '桌子上有一杯茶。',
            practiceChar: '桌',
          },
          {
            hanzi: '书店在银行旁边。',
            pinyin: 'Shūdiàn zài yínháng pángbiān.',
            gloss: 'Hiệu sách ở bên cạnh ngân hàng. (A 在 B 旁边)',
            speakText: '书店在银行旁边。',
            practiceChar: '旁',
          },
          {
            hanzi: '学',
            pinyin: 'xué',
            gloss: 'Chữ kết cấu Trên–Dưới (⿱): đầu 3 chấm + 冖 nén gọn phía trên, chữ 子 cân trục giữa bên dưới',
            speakText: '我学习汉语。',
            practiceChar: '学',
          },
        ],
        visualId: 'grammar-location-direction',
        visualCaption: 'Minh họa 7 phương vị từ quanh vật mốc và hai công thức đối xứng A 在 B+Vị trí vs B+Vị trí 有 A.',
      },
    ],
    theoryCheck: [
      {
        id: 'd19-qc1',
        question: 'Sắp xếp đúng chuẩn STPVO cho câu "Tối nay tôi đọc sách ở nhà":',
        options: ['我今天晚上看书在家。', '我今天晚上在家看书。', '我看书今天晚上在家。'],
        correctIndex: 1,
        explanation:
          'Thứ tự vàng STPVO: 我 (S) + 今天晚上 (T) + 在家 (P) + 看书 (VO).',
      },
      {
        id: 'd19-qc2',
        question: 'Cách nói đúng cho "Bên trong phòng có hai chiếc ghế" là:',
        options: ['里房间有两把椅子。', '房间里有两把椅子。', '在里房间有两把椅子。'],
        correctIndex: 1,
        explanation:
          'Phương vị từ 里 (bên trong) luôn đứng SAU danh từ mốc 房间 → 房间里, sau đó nối với 有 (tồn tại).',
      },
    ],
    practiceIntro:
      'Bạn đã nắm khung câu STPVO và 7 phương vị từ ngược tiếng Việt. Bây giờ hãy vào Phòng Ngữ Pháp làm bài #16–#17 và luyện viết Chặng 4 cấu trúc Trên–Dưới (⿱).',
    tasks: [
      {
        id: 'd19-t1',
        title: 'Hoàn thành Ngữ pháp #16: Trạng ngữ Địa điểm (STPVO)',
        detail: 'Luyện ghép đủ 5 thành phần S + T + 在 Nơi + V + O và sửa lỗi đặt 在 ở cuối câu.',
        passCriteria: 'Đạt ≥ 85% bài tập Ngữ pháp g16',
        targetTab: 'grammar',
        targetLessonId: 'g16',
        durationMin: 9,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd19-t2',
        title: 'Hoàn thành Ngữ pháp #17: 7 Phương vị từ & phân biệt 在 vs 有',
        detail: 'Phân biệt chính xác khi nào dùng A 在 B上 và khi nào dùng B上 有 A.',
        passCriteria: 'Đạt ≥ 80% bài tập Ngữ pháp g17',
        targetTab: 'grammar',
        targetLessonId: 'g17',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd19-t3',
        title: 'Viết Chặng 4 cấu trúc Trên–Dưới (⿱): 学 早 是 家 字 思',
        detail: 'Chọn tối thiểu 4 chữ Chặng 4 trong Phòng Viết, căn trục thẳng tâm ô 米字格 đạt ≥ 80%.',
        passCriteria: 'Viết đạt ≥ 80% tối thiểu 4 chữ kết cấu Trên–Dưới (bắt đầu từ 学)',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '学',
        durationMin: 8,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Tóm gọn 1 câu cho cả Ngày 18 & 19: Tiếng Trung luôn dựng bối cảnh (Thời gian → Địa điểm) xong xuôi TRƯỚC rồi nhân vật mới hành động (Động từ → Tân ngữ)!',
    ankiPairingNote:
      'Các chữ mang bộ Tâm 心 ở dưới (思, 想, 忘, 您) xuất hiện rất dày trong Anki HSK 1–2; viết chắc chữ 学 và 思 hôm nay sẽ làm đẹp cả họ chữ Trên–Dưới.',
  },

  // ==================== NGÀY 20 ====================
  {
    day: 20,
    week: 3,
    title: 'Câu Liên Động (去/来 + Nơi + V), Đề Nghị 吧/请 & 10 Bộ Thủ Hành Động',
    subtitle: 'Xếp hành động theo đúng dòng thời gian, giao tiếp mềm mại và hoàn tất trọn bộ 45 bộ thủ',
    estimatedMin: 25,
    focusPillars: ['Ngữ pháp', 'Bộ thủ', 'Hội thoại'],
    learningOutcomes: [
      'Ghép câu liên động đúng thứ tự thời gian: [Phương tiện 坐/骑/开] → [去/来 + Địa điểm] → [Hành động mục đích].',
      'Sử dụng tự nhiên trợ từ đề nghị 吧 (nhé/đi) và từ lịch sự 请 (xin mời / xin hỏi) trong giao tiếp hằng ngày.',
      'Hoàn tất 10 bộ thủ Hành động (辶, 走, 彳, 刂, 力, 立, 见, 寸, 戈, 欠) và thuộc ngoại lệ bút thuận bộ Sước 辶.',
    ],
    theorySections: [
      {
        id: 'd20-sec1',
        title: '1. Câu liên động theo dòng thời gian & Chọn đúng động từ phương tiện',
        badge: 'Ngữ pháp #18 & #19',
        summary:
          'Tiếng Việt nói "Tôi đi Bắc Kinh bằng máy bay", nhưng tiếng Trung xếp đúng trình tự xảy ra ngoài đời thật: bạn phải LÊN MÁY BAY trước (坐飞机) rồi mới ĐẾN BẮC KINH (去北京), rồi mới LÀM GÌ ĐÓ (看朋友)!',
        bullets: [
          'Động từ phương tiện: 坐 (ngồi: máy bay, tàu điện, taxi, xe buýt), 骑 (cưỡi kẹp hai chân: xe đạp, xe máy), 开 (tự cầm vô-lăng lái ô tô), 走路 (đi bộ).',
          'Không cần chữ "để" giữa điểm đến và mục đích: 我去商店买水果 (Tôi đi cửa hàng mua hoa quả).',
          '请 (qǐng) đặt đầu câu để mời hoặc hỏi lịch sự: 请坐 (Mời ngồi), 请喝茶 (Mời uống trà), 请问… (Xin hỏi…).',
          '吧 (ba — thanh nhẹ) đặt cuối câu biến mệnh lệnh thành đề nghị mềm mại hoặc phỏng đoán nhẹ: 我们走吧 (Chúng mình đi nhé!).',
        ],
        table: {
          headers: ['Phương tiện', 'Động từ chuẩn', 'Cụm mẫu', 'Lỗi hay gặp'],
          rows: [
            ['Máy bay / Tàu / Taxi / Xe buýt', '坐 (zuò)', '坐飞机去北京', 'Đặt phương tiện ở cuối (*去北京坐飞机)'],
            ['Xe đạp / Xe máy', '骑 (qí)', '骑摩托车去学校', 'Dùng nhầm 坐 hoặc 开 cho xe máy'],
            ['Tự lái ô tô', '开 (kāi)', '开车去公司', 'Nhầm giữa tự lái (开) và ngồi nhờ (坐)'],
            ['Đi bộ', '走路 (zǒulù)', '走路去学校', 'Dùng *坐脚 (không tồn tại!)'],
          ],
        },
        examples: [
          {
            hanzi: '我坐飞机去中国。',
            pinyin: 'Wǒ zuò fēijī qù Zhōngguó.',
            gloss: 'Tôi đi Trung Quốc bằng máy bay. (Lên máy bay trước → đi TQ sau)',
            speakText: '我坐飞机去中国。',
            practiceChar: '坐',
          },
          {
            hanzi: '我去商店买水果。',
            pinyin: 'Wǒ qù shāngdiàn mǎi shuǐguǒ.',
            gloss: 'Tôi đi cửa hàng mua hoa quả. (Không cần từ "để")',
            speakText: '我去商店买水果。',
            practiceChar: '去',
          },
          {
            hanzi: '请问，我们坐地铁去吧？',
            pinyin: 'Qǐngwèn, wǒmen zuò dìtiě qù ba?',
            gloss: 'Xin hỏi, chúng mình đi tàu điện ngầm nhé? (Lịch sự + đề nghị)',
            speakText: '请问，我们坐地铁去吧？',
            practiceChar: '请',
          },
        ],
        visualId: 'grammar-location-direction',
        visualCaption: 'Dòng thời gian hành động trong câu liên động: Phương tiện → Điểm đến (去/来) → Mục đích.',
      },
      {
        id: 'd20-sec2',
        title: '2. 10 Bộ thủ Hành động cuối cùng & Ngoại lệ bút thuận bộ Sước 辶',
        badge: 'Hoàn tất 45 Bộ Thủ',
        summary:
          'Nhóm bộ thủ thứ 4 gồm các bộ biểu thị bước đi, chia cắt, sức mạnh và nhìn nhận — trong đó bộ 辶 (Sước) và 走 (Tẩu) có quy tắc bút thuận ngược cực quan trọng.',
        bullets: [
          'Ngoại lệ vàng bộ 辶 (这, 进, 远, 近, 过, 送): LUÔN viết trọn vẹn phần lõi trên-phải TRƯỚC, rồi cuối cùng mới kéo 3 nét bộ 辶 (chấm → ngang gập cong → mác dài) đỡ bên dưới-trái!',
          '彳 (Xích — nhân kép): bước đi trên phố → 很, 得, 后. Đừng nhầm với 亻 (Nhân đứng — chỉ có 1 nét phẩy).',
          '刂 (Đao đứng, nằm bên phải): dao cắt → 分, 前, 别. 戈 (Qua — cây kích): mang nét nghiêng móc dài → 我, 找, 或.',
          '寸 (Thốn — tấc / bàn tay đo): 对, 时, 过. 见 (Kiến — nhìn thấy): 见, 觉, 现.',
        ],
        examples: [
          {
            hanzi: '这',
            pinyin: 'zhè',
            gloss: 'Viết chữ 文 trước (4 nét) → kéo bộ Sước 辶 đỡ dưới-trái sau (3 nét)',
            speakText: '这是我的书。',
            practiceChar: '这',
          },
          {
            hanzi: '过',
            pinyin: 'guò',
            gloss: 'Viết bộ Thốn 寸 trước (3 nét) → kéo bộ Sước 辶 sau cùng (3 nét)',
            speakText: '我去过中国。',
            practiceChar: '过',
          },
        ],
        visualId: 'radical-positions',
        visualCaption: 'Vị trí đỡ dưới-trái (⿺) của bộ 辶 / 走 và vị trí phải của bộ 刂 / 寸 / 戈.',
      },
    ],
    theoryCheck: [
      {
        id: 'd20-qc1',
        question: 'Dịch đúng câu "Cô ấy đi làm bằng xe đạp":',
        options: ['她去公司骑自行车。', '她骑自行车去公司。', '她坐自行车去公司。'],
        correctIndex: 1,
        explanation:
          'Xe đạp dùng động từ 骑 (cưỡi), và cụm phương tiện 骑自行车 luôn đi TRƯỚC hành động đích 去公司.',
      },
      {
        id: 'd20-qc2',
        question: 'Khi viết chữ 这 (zhè) gồm lõi 文 và bộ Sước 辶, thứ tự chuẩn là gì?',
        options: ['Viết bộ 辶 trước → viết chữ 文 sau', 'Viết chữ 文 bên trong trước → viết bộ 辶 đỡ dưới-trái sau', 'Viết xen kẽ từng nét'],
        correctIndex: 1,
        explanation:
          'Mọi chữ có bộ Sước 辶 (这, 进, 远, 过) đều áp dụng ngoại lệ: viết xong lõi trên-phải trước rồi mới kéo bộ 辶 đỡ dưới-trái sau cùng.',
      },
    ],
    practiceIntro:
      'Bạn đã hoàn thành trọn bộ lý thuyết 45 bộ thủ và câu liên động! Hãy chốt Ngữ pháp #18–#19, thực hành viết ngoại lệ bộ 辶 trên chữ 这 và đóng vai Hội thoại #5–#6.',
    tasks: [
      {
        id: 'd20-t1',
        title: 'Hoàn thành Ngữ pháp #18 (Câu liên động & Phương tiện) và #19 (吧 / 请)',
        detail: 'Luyện sắp xếp đúng thứ tự dòng thời gian và câu đề nghị lịch sự.',
        passCriteria: 'Hoàn thành ≥ 80% bài tập Ngữ pháp g18 (và xem nhanh g19)',
        targetTab: 'grammar',
        targetLessonId: 'g18',
        durationMin: 9,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd20-t2',
        title: 'Mở Tab 45 Bộ Thủ nhóm Hành động & viết chấm % chữ 这',
        detail: 'Chú ý thứ tự viết 文 trước, kéo bộ 辶 3 nét sau cùng đạt ≥ 85%.',
        passCriteria: 'Xem đủ 10 bộ thủ Hành động & viết chữ 这 đạt ≥ 85%',
        targetTab: 'writing',
        targetSubTab: 'radicals',
        targetChar: '这',
        durationMin: 7,
        skillTag: 'Bộ thủ',
      },
      {
        id: 'd20-t3',
        title: 'Shadowing & Đóng vai Hội thoại #5 (Gia đình) và #6 (Hỏi giờ & Hẹn lịch)',
        detail: 'Thực hành ghép câu hỏi tuổi, số thành viên và hẹn giờ chuẩn trục Lớn → Nhỏ.',
        passCriteria: 'Đóng vai trọn vẹn ít nhất 1 trong 2 hội thoại #5–#6',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 9,
        skillTag: 'Hội thoại',
      },
    ],
    tipForViet:
      'Điểm chung giúp nhớ siêu lâu 2 câu #18–#19: hãy luôn mở đầu câu hỏi người lạ bằng 请问… (Xin hỏi…) và kết thúc lời rủ bạn bè bằng …吧! (…nhé!) — giọng điệu lập tức tự nhiên như người bản xứ.',
    ankiPairingNote:
      'Chúc mừng bạn đã đi hết 45 bộ thủ nền tảng! Từ hôm nay mỗi khi gặp chữ mới lạ trên Anki, hãy thử tự gọi tên 2 bộ thủ tạo nên nó trước khi lật mặt sau.',
  },

  // ==================== NGÀY 21 (TỔNG KẾT TUẦN 3) ====================
  {
    day: 21,
    week: 3,
    title: 'Tổng Kết Tuần 3 — Sát Hạch 10 Cặp Âm, Viết Tự Do ⿰/⿱ & Thử Thách Gõ ü/v',
    subtitle: 'Kiểm tra phản xạ nghe, chuyển sang viết Freehand không nét mờ và chốt tốc độ gõ Pinyin',
    estimatedMin: 24,
    focusPillars: ['Luyện nghe', 'Viết nét %', 'Gõ IME'],
    learningOutcomes: [
      'Nhận diện chính xác ≥ 80% toàn bộ 10 cặp âm bẫy người Việt (bật hơi, uốn lưỡi và u/ü).',
      'Tự viết từ trí nhớ (Freehand %) 5 chữ kết cấu Trái–Phải ⿰ và Trên–Dưới ⿱ đạt ≥ 80%.',
      'Gõ trôi chảy câu ngắn Pinyin có chứa quy tắc v → ü và chọn chuẩn ứng viên chữ Hán.',
    ],
    theorySections: [
      {
        id: 'd21-sec1',
        title: '1. Tổng rà soát 3 nhóm lỗi nghe & phát âm dễ sót nhất sau 3 tuần',
        badge: 'Tổng kết Tuần 3',
        summary:
          'Trước khi bước vào tuần cuối (HSK 1–2 thực chiến), hãy kiểm tra nhanh 3 nhóm âm thanh hay làm người Việt mất điểm nhất khi nghe tốc độ tự nhiên.',
        bullets: [
          'Nhóm bật hơi (b/p, d/t, g/k): lắng nghe tiếng "phụt gió" rất ngắn ngay 20–40ms đầu trước nguyên âm — âm bật hơi nghe thoáng và mạnh hơn hẳn.',
          'Nhóm thẳng lưỡi (z c s) vs uốn lưỡi (zh ch sh): nhóm uốn lưỡi có âm sắc trầm, đục và dày hơn; nhóm thẳng lưỡi nghe sắc, mảnh và sáng hơn ngay sau răng cửa.',
          'Nhóm j q x + ü (viết là u) vs z c s + u: "qu" (去) chu môi hẹp như huýt sáo nhỏ, hoàn toàn khác "cu" (粗) mở khoang sau.',
        ],
        table: {
          headers: ['Cặp dễ nhầm', 'Đặc điểm âm thanh', 'Cặp ví dụ kiểm tra'],
          rows: [
            ['b vs p / d vs t / g vs k', 'Không gió vs Bật gió mạnh', '八 bā ≠ 怕 pà · 大 dà ≠ 他 tā'],
            ['z c s vs zh ch sh', 'Sáng-mảnh (răng) vs Trầm-dày (uốn lưỡi)', '四 sì ≠ 十 shí · 早 zǎo ≠ 找 zhǎo'],
            ['u vs ü (và j/q/x)', 'Khoang sau vs Chu môi tròn nhỏ', '路 lù ≠ 绿 lǜ · 租 zū ≠ 居 jū'],
          ],
        },
        examples: [
          {
            hanzi: '四 vs 十',
            pinyin: 'sì (thẳng lưỡi) vs shí (uốn lưỡi)',
            gloss: 'Cặp kiểm tra kinh điển tách s và sh ngay lập tức',
            speakText: '四，十，十四，四十。',
            practiceChar: '四',
          },
          {
            hanzi: '明 · 学',
            pinyin: 'míng (⿰) · xué (⿱)',
            gloss: 'Hai chữ mẫu kiểm tra tỉ lệ Freehand: Trái–Phải và Trên–Dưới',
            speakText: '明天学习。',
            practiceChar: '明',
          },
        ],
        visualId: 'mouth-retroflex-vs-flat',
        visualCaption: 'Đối chiếu nhanh vị trí đầu lưỡi thẳng (z c s) vs uốn lưỡi (zh ch sh r) trước vòng sát hạch.',
      },
      {
        id: 'd21-sec2',
        title: '2. Chiến lược viết Freehand % (không nét mờ) & Tự kiểm tra bằng bộ gõ IME',
        badge: 'Kỹ năng đầu ra',
        summary:
          'Sau 20 ngày tô nét và xem gợi ý, Tuần 3 khép lại bằng bước chuyển cực kỳ đáng giá: để não tự tái hiện chữ từ trí nhớ trắng (Freehand) và gõ đúng chính tả Pinyin.',
        bullets: [
          'Trước khi đặt bút ở chế độ "4. Tự viết %", hãy nhẩm nhanh 2 điều trong đầu: (1) Chữ thuộc bố cục nào (⿰ hay ⿱)? (2) Bộ thủ nào viết trước?',
          'Nếu điểm Freehand lần đầu rơi khoảng 70–80%, đừng nản — xem phần phân tích nét lệch (ngược hướng / lệch tâm) rồi viết lại lần 2 sẽ bật ngay lên ≥ 85%!',
          'Khi gõ Pinyin câu ngắn, thử không nhìn bảng gợi ý cho tới khi gõ xong cả cụm rồi mới bấm số chọn chữ.',
        ],
        examples: [
          {
            hanzi: '绿茶',
            pinyin: 'lǜchá → gõ: lvcha',
            gloss: 'Chú ý bắt buộc gõ "v" cho chữ 绿 (lǜ), không gõ "lucha"!',
            speakText: '我喜欢喝绿茶。',
            practiceChar: '绿',
          },
        ],
        visualId: 'ime-keyboard-flow',
        visualCaption: 'Kiểm tra quy trình gõ cụm Pinyin (v → ü) và nhận diện nhanh chữ Hán trên thanh ứng viên.',
      },
    ],
    theoryCheck: [
      {
        id: 'd21-qc1',
        question: 'Để gõ ra chữ 女 (nǚ) và chữ 绿 (lǜ) trên bàn phím Pinyin, bạn phải bấm phím nào?',
        options: ['nu và lu', 'nv và lv', 'ny và ly'],
        correctIndex: 1,
        explanation:
          'Sau thanh mẫu n và l, phím "v" luôn đại diện cho nguyên âm ü để phân biệt với nu (奴) và lu (路).',
      },
      {
        id: 'd21-qc2',
        question: 'Khác biệt âm thanh rõ nhất giữa 四 (sì) và 十 (shí) ngoài thanh điệu là gì?',
        options: ['sì bật hơi mạnh hơn', 'sì đặt đầu lưỡi thẳng sau răng (âm sáng-mảnh), shí uốn lưỡi lên vòm cứng (âm trầm-dày)', 'Cả hai phát âm y hệt nhau'],
        correctIndex: 1,
        explanation:
          's thuộc nhóm đầu lưỡi thẳng (z c s), còn sh thuộc nhóm uốn lưỡi (zh ch sh r) tạo âm sắc dày và trầm hơn rõ rệt.',
      },
    ],
    practiceIntro:
      'Sẵn sàng đóng dấu cột mốc Tuần 3! Hoàn thành 3 bài kiểm tra thực chiến dưới đây (Nghe 10 cặp âm, Viết tự do Freehand % và Gõ Pinyin v→ü) để mở khóa Tuần 4.',
    tasks: [
      {
        id: 'd21-t1',
        title: 'Sát hạch nghe trọn bộ 10 Cặp Âm Tối Thiểu đạt ≥ 80%',
        detail: 'Hoàn thành 1 lượt tổng hợp cả bật hơi, uốn lưỡi và u/ü trong Phòng Luyện Tai Nghe.',
        passCriteria: 'Đạt tối thiểu 80% trên 10 câu cặp âm tối thiểu',
        targetTab: 'listening',
        targetSubTab: 'pairs',
        durationMin: 8,
        skillTag: 'Luyện nghe',
      },
      {
        id: 'd21-t2',
        title: 'Viết Tự Do (Freehand %) 5 chữ ⿰ / ⿱ (明 时 好 学 家)',
        detail: 'Chuyển sang chế độ "4. Tự viết %" không nét mờ, căn đều tỉ lệ hai bộ phận.',
        passCriteria: 'Đạt ≥ 80% ở chế độ Tự viết % cho ít nhất 3/5 chữ (mở đầu chữ 明)',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '明',
        durationMin: 9,
        skillTag: 'Viết nét %',
      },
      {
        id: 'd21-t3',
        title: 'Thử thách Gõ Pinyin quy tắc v → ü và cụm câu ngắn',
        detail: 'Hoàn thành vòng luyện gõ trong Phòng Gõ Pinyin IME đạt độ chính xác cao.',
        passCriteria: 'Hoàn thành 1 bài luyện gõ IME đạt ≥ 85%',
        targetTab: 'practice',
        targetSubTab: 'typing',
        durationMin: 7,
        skillTag: 'Gõ IME',
      },
    ],
    tipForViet:
      'Điểm Freehand % là thước đo thật nhất của trí nhớ cơ bắp — chỉ cần vượt mốc 85% một lần ở chế độ không nét mờ, bạn sẽ nhớ chữ đó lâu hơn rất nhiều so với tô mờ 10 lần!',
    ankiPairingNote:
      'Hãy lọc 3 chữ khó nhớ nhất trong bộ Anki tuần qua (những thẻ hay bấm "Again") và đưa vào chế độ Viết Freehand để phá điểm mù.',
  },

  // ==================== NGÀY 22 (TUẦN 4) ====================
  {
    day: 22,
    week: 4,
    title: 'Bộ 5 Động Từ Năng Nguyện (想/要/会/能/可以), Mua Sắm & Chữ Bao Quanh (⿴/⿺)',
    subtitle: 'Phân biệt sắc thái tinh tế giữa "muốn / cần / biết / có thể / được phép" và viết khung kín',
    estimatedMin: 24,
    focusPillars: ['Ngữ pháp', 'Hội thoại', 'Viết nét %'],
    learningOutcomes: [
      'Phân biệt chính xác sắc thái của 5 động từ năng nguyện: 想, 要, 会, 能, 可以 (tránh bẫy dịch "biết" thành 知道).',
      'Tự tin hỏi giá, mặc cả nhẹ và giao tiếp mua sắm qua Hội thoại #7.',
      'Viết chuẩn quy tắc đóng khung cuối cùng cho nhóm chữ Bao quanh Chặng 5 (国, 回, 问, 间).',
    ],
    theorySections: [
      {
        id: 'd22-sec1',
        title: '1. Phân biệt 5 động từ năng nguyện: 想 · 要 · 会 · 能 · 可以',
        badge: 'Ngữ pháp #20 · Cấp 4',
        summary:
          'Cả 5 từ này đều đặt TRƯỚC động từ chính (S + Năng nguyện + V + O), nhưng mỗi từ mang một sắc thái ý muốn, kỹ năng hay sự cho phép khác hẳn nhau.',
        bullets: [
          '想 (xiǎng): muốn nhẹ nhàng, nghĩ tới/ước mong trong lòng (我想去中国 — Tôi muốn đi TQ). Phủ định: 不想.',
          '要 (yào): muốn mạnh / cần / gọi món dứt khoát (我要一杯茶 — Cho tôi 1 ly trà!). Chú ý: phủ định của 要 khi nói "không cần/không muốn" thường dùng 不想 hoặc 不要 (đừng!).',
          '会 (huì): BIẾT làm một KỸ NĂNG phải qua học tập mới có (我会说汉语, 我会游泳). Đừng bao giờ dùng 知道 cho kỹ năng!',
          '能 (néng): có năng lực thực tế hoặc điều kiện khách quan cho phép (今天我能来 — Hôm nay tôi có thể đến được).',
          '可以 (kěyǐ): được phép / xin phép lịch sự (我可以进来吗？ — Tôi vào được không?). Phủ định xin phép dùng 不可以 hoặc 不能.',
        ],
        table: {
          headers: ['Từ', 'Pinyin', 'Sắc thái lõi', 'Ví dụ chuẩn', 'Phủ định tự nhiên'],
          rows: [
            ['想', 'xiǎng', 'Muốn (nhẹ, ý nghĩ)', '我想喝茶。', '不想 (không muốn)'],
            ['要', 'yào', 'Muốn mạnh / Cần / Lấy', '我要买这个。', '不想 / 不要 (đừng!)'],
            ['会', 'huì', 'Biết (kỹ năng đã học)', '我会写汉字。', '不会 (không biết làm)'],
            ['能', 'néng', 'Có thể (điều kiện/khả năng)', '你明天能来吗？', '不能 (không thể)'],
            ['可以', 'kěyǐ', 'Được phép / Có thể (xin phép)', '我可以坐这儿吗？', '不可以 / 不能'],
          ],
        },
        examples: [
          {
            hanzi: '我会说一点儿汉语。',
            pinyin: 'Wǒ huì shuō yìdiǎnr Hànyǔ.',
            gloss: 'Tôi biết nói một chút tiếng Hán. (Kỹ năng học được → 会)',
            speakText: '我会说一点儿汉语。',
            practiceChar: '会',
          },
          {
            hanzi: '我想买一杯热茶。',
            pinyin: 'Wǒ xiǎng mǎi yì bēi rè chá.',
            gloss: 'Tôi muốn mua một ly trà nóng. (Mong muốn nhẹ → 想)',
            speakText: '我想买一杯热茶。',
            practiceChar: '想',
          },
          {
            hanzi: '我可以看一下吗？',
            pinyin: 'Wǒ kěyǐ kàn yíxià ma?',
            gloss: 'Tôi xem thử một chút được không? (Xin phép lịch sự → 可以)',
            speakText: '我可以看一下吗？',
            practiceChar: '可',
          },
        ],
        visualId: 'grammar-modal-verbs',
        visualCaption: 'Bản đồ phân tách 5 động từ năng nguyện theo 3 trục: Ý muốn (想/要), Kỹ năng (会), Cho phép/Điều kiện (能/可以).',
      },
      {
        id: 'd22-sec2',
        title: '2. Cấu trúc Bao quanh ⿴ / ⿺ (Chặng 5) & Tình huống Mua đồ',
        badge: 'Viết Chặng 5 & Giao tiếp',
        summary:
          'Chặng 5 tổng hợp những chữ khung bao kín (囗) và nửa bao (门, 广, 辶) — chỉ cần nhớ đúng quy tắc đóng cửa cuối cùng là viết chữ cực kỳ vuông vắn.',
        bullets: [
          'Khung kín 囗 (国, 回, 园, 图): dựng 3 cạnh ngoài (sổ trái → ngang gập móc/sổ phải) → điền hết phần lõi bên trong → kéo nét ngang đáy đóng cửa cuối cùng!',
          'Khung cổng 门 (问, 间): chấm trái đầu tiên → sổ trái → ngang gập móc phải → đặt chữ 口 hoặc 日 gọn giữa khung.',
          'Mẫu câu mua sắm sống còn: 这个多少钱？ (Cái này bao nhiêu tiền?) → 太贵了，便宜一点儿吧！ (Đắt quá, bớt chút nhé!).',
        ],
        examples: [
          {
            hanzi: '国',
            pinyin: 'guó',
            gloss: '8 nét: khung 囗 ngoài (2 nét) → lõi 玉 (5 nét) → đóng đáy ngang cuối cùng',
            speakText: '中国和越南。',
            practiceChar: '国',
          },
          {
            hanzi: '这个太贵了，便宜一点儿吧！',
            pinyin: 'Zhège tài guì le, piányi yìdiǎnr ba!',
            gloss: 'Cái này đắt quá, rẻ hơn một chút nhé!',
            speakText: '这个太贵了，便宜一点儿吧！',
            practiceChar: '买',
          },
        ],
        visualId: 'radical-positions',
        visualCaption: 'Quy trình dựng khung bao kín ⿴ (国/回) và nửa bao ⿺ (这/店) đúng thứ tự nét.',
      },
    ],
    theoryCheck: [
      {
        id: 'd22-qc1',
        question: 'Dịch đúng câu "Tôi biết viết chữ Hán" (kỹ năng phải học mới có):',
        options: ['我知道写汉字。', '我会写汉字。', '我认识写汉字。'],
        correctIndex: 1,
        explanation:
          'Mọi kỹ năng học được (nói tiếng Trung, viết chữ Hán, bơi, nấu ăn) đều dùng 会; 知道 chỉ dùng cho thông tin/sự việc.',
      },
      {
        id: 'd22-qc2',
        question: 'Bạn muốn xin phép lịch sự "Tôi ngồi đây được không?", từ nào tự nhiên nhất?',
        options: ['我可以坐这儿吗？', '我会坐这儿吗？', '我要坐这儿吗？'],
        correctIndex: 0,
        explanation:
          '可以 chuyên dùng để xin phép hoặc cho phép một cách lịch sự.',
      },
    ],
    practiceIntro:
      'Bạn đã phân biệt rạch ròi 5 động từ năng nguyện. Hãy thực hành ngay Ngữ pháp #20, đóng vai Hội thoại mua sắm #7 và luyện viết chữ khung kín Chặng 5.',
    tasks: [
      {
        id: 'd22-t1',
        title: 'Hoàn thành Ngữ pháp #20: Bộ 5 động từ năng nguyện (想/要/会/能/可以)',
        detail: 'Làm đủ 3 dạng bài để không bao giờ nhầm 会 với 知道 hay 想 với 要.',
        passCriteria: 'Đạt ≥ 85% bài tập Ngữ pháp g20',
        targetTab: 'grammar',
        targetLessonId: 'g20',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd22-t2',
        title: 'Shadowing Hội thoại #7: Mua đồ & Hỏi giá (这个多少钱？)',
        detail: 'Luyện ngữ điệu hỏi giá và câu mặc cả nhẹ nhàng 便宜一点儿吧.',
        passCriteria: 'Nghe và đóng vai trọn vẹn Hội thoại #7',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 8,
        skillTag: 'Hội thoại',
      },
      {
        id: 'd22-t3',
        title: 'Viết Chặng 5 cấu trúc Bao quanh (⿴ / ⿺): 国 回 问 间',
        detail: 'Áp dụng chuẩn quy tắc "Vào trong trước, đóng cửa sau" đạt ≥ 85%.',
        passCriteria: 'Viết chữ 国 (và ít nhất 2 chữ Chặng 5 khác) đạt ≥ 85%',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '国',
        durationMin: 8,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Khi gọi món ở quán ăn hoặc mua hàng, dùng 我要… (Cho tôi lấy…) rõ ràng dứt khoát hơn 我想…; nhưng khi nói với người lớn tuổi nhớ thêm 请给我… cho lịch sự!',
    ankiPairingNote:
      'Gặp 想, 要, 会, 能, 可以 trên Anki, hãy tự đặt 1 câu 5 chữ thật về bản thân hôm nay (ví dụ: 我想喝咖啡 / 我会写汉字) để biến từ rời thành phản xạ.',
  },

  // ==================== NGÀY 23 ====================
  {
    day: 23,
    week: 4,
    title: 'Hành Động Đang Diễn Ra (在 / 正在 + V + 呢), Nhại Nhịp Điệu & Chặng 5 Nửa Bao',
    subtitle: 'Diễn tả việc đang xảy ra ngay lúc nói và nối liền nhịp câu không bị ngắt từng chữ',
    estimatedMin: 22,
    focusPillars: ['Ngữ pháp', 'Thanh điệu %', 'Viết nét %'],
    learningOutcomes: [
      'Dùng đúng cấu trúc 在 / 正在 + V (+ 呢) và phủ định chuẩn 没(有)在 + V (không nói *不正在).',
      'Nói liền mạch cụm 4–6 âm tiết theo nhịp nghĩa trong bài Shadowing mà không gãy thanh điệu.',
      'Viết cân đối nhóm chữ bán bao quanh ⿺ Chặng 5 (过, 远, 近, 送, 起, 店).',
    ],
    theorySections: [
      {
        id: 'd23-sec1',
        title: '1. Cấu trúc hành động đang diễn ra: S + 在 / 正在 + V (+ 呢)',
        badge: 'Ngữ pháp #21',
        summary:
          'Để diễn tả hành động đang diễn ra ngay lúc nói (tương đương "đang..." trong tiếng Việt), tiếng Trung đặt 在 hoặc 正在 ngay trước động từ và thường thêm trợ từ ngữ khí nhẹ 呢 (ne) ở cuối câu cho mềm mại.',
        bullets: [
          'Khẳng định: 我在看书呢 / 我正在看书呢 (Tôi đang đọc sách đây). 正在 nhấn mạnh "đang ngay lúc này" mạnh hơn 在 một chút.',
          'Phủ định bắt buộc dùng 没(有)在 + V: 他没在看电视，他在学习 (Anh ấy không đang xem TV, anh ấy đang học). TUYỆT ĐỐI không nói *他不正在看!',
          'Nếu trong câu đã có địa điểm (在家里), KHÔNG lặp 2 chữ 在 sát nhau (*我在在家里看书 là SAI!) — gộp thành 我正在家里看书呢.',
          'Lưu ý không dùng 正在 với động từ trạng thái tĩnh như 是, 有, 知道, 喜欢.',
        ],
        table: {
          headers: ['Dạng câu', 'Công thức', 'Ví dụ chuẩn'],
          rows: [
            ['Khẳng định', 'S + 在 / 正在 + V (+ O) + 呢', '我正在学汉语呢。'],
            ['Hỏi đang làm gì', 'S + 在 / 正在 + 做什么 + 呢？', '你现在在做什么呢？'],
            ['Phủ định', 'S + 没(有)在 + V (+ O)', '我没在玩手机，我在看书。'],
            ['Kèm địa điểm', 'S + 正在 + Địa điểm + V + 呢', '妈妈正在厨房做饭呢。'],
          ],
        },
        examples: [
          {
            hanzi: '我正在学汉语呢。',
            pinyin: 'Wǒ zhèngzài xué Hànyǔ ne.',
            gloss: 'Tôi đang học tiếng Hán đây. (正在 + V + 呢 tự nhiên)',
            speakText: '我正在学汉语呢。',
            practiceChar: '在',
          },
          {
            hanzi: '我没在睡觉，我在看书。',
            pinyin: 'Wǒ méi zài shuìjiào, wǒ zài kàn shū.',
            gloss: 'Tôi không đang ngủ, tôi đang đọc sách. (Phủ định → 没在)',
            speakText: '我没在睡觉，我在看书。',
            practiceChar: '睡',
          },
        ],
        visualId: 'grammar-aspect-le-guo-zai',
        visualCaption: 'Trục 3 trạng thái động từ cốt lõi: 正在 (Đang diễn ra) — 了 (Đã xong/Đổi trạng thái) — 过 (Đã từng).',
      },
      {
        id: 'd23-sec2',
        title: '2. Kỹ thuật chia cụm nhịp điệu (Prosody) khi nói câu 4–6 âm tiết',
        badge: 'Shadowing Nhịp Điệu',
        summary:
          'Lý do nhiều người đọc từng chữ đúng thanh nhưng nói cả câu nghe vẫn "giật như robot" là vì tách đều khoảng nghỉ sau mỗi âm tiết thay vì gom theo cụm nghĩa 2–3 chữ.',
        bullets: [
          'Gom theo cụm nghĩa: thay vì đọc "我 - 在 - 学 - 习 - 汉 - 语", hãy nối liền 2 cụm: [我在学习] / [汉语呢].',
          'Nhớ áp dụng Bán Thanh 3 (21) ở giữa cụm để hơi thở trôi êm không bị khựng.',
          'Trợ từ cuối câu (呢, 吗, 了, 吧) luôn đọc thanh nhẹ, ngắn bằng một nửa âm tiết thường.',
        ],
        examples: [
          {
            hanzi: '我也在看书呢。',
            pinyin: 'Wǒ yě zài / kàn shū ne.',
            gloss: 'Nhịp 3+3 (我也在 → wó yě zài) nối mượt sang cụm 看书呢',
            speakText: '我也在看书呢。',
            practiceChar: '看',
          },
          {
            hanzi: '过 · 远 · 近',
            pinyin: 'guò · yuǎn · jìn',
            gloss: 'Nhóm chữ bán bao quanh Chặng 5 kéo dài nét mác đáy bộ 辶 nâng đỡ phần lõi',
            speakText: '这里离学校很近，不远。',
            practiceChar: '过',
          },
        ],
        visualId: 'tone-pair-matrix-visual',
        visualCaption: 'Liên kết cặp thanh điệu mượt mà thành cụm nhịp điệu tự nhiên khi luyện Shadowing.',
      },
    ],
    theoryCheck: [
      {
        id: 'd23-qc1',
        question: 'Chọn câu phủ định đúng cho "Anh ấy không đang xem TV":',
        options: ['他不正在看电视。', '他没在看电视。', '他没正在看电视了。'],
        correctIndex: 1,
        explanation:
          'Phủ định của hành động đang diễn ra (在/正在 + V) dùng 没(有)在 + V, không dùng *不正在.',
      },
      {
        id: 'd23-qc2',
        question: 'Muốn ghép "Tôi đang ăn cơm ở nhà" (có cả "đang" lẫn địa điểm 在家), cách nói tự nhiên là:',
        options: ['我在在家吃饭呢。', '我正在家吃饭呢。', '我正在吃饭在家呢。'],
        correctIndex: 1,
        explanation:
          'Gộp chữ 在 thành 正 + 在家 (我正在家吃饭呢), không lặp 2 chữ 在 sát nhau và vẫn giữ địa điểm trước động từ.',
      },
    ],
    practiceIntro:
      'Hãy áp dụng ngay vào bài tập Ngữ pháp #21, luyện nói nối cụm trong mục Shadowing Cụm Nhịp Điệu và luyện viết nhóm chữ bộ 辶 Chặng 5.',
    tasks: [
      {
        id: 'd23-t1',
        title: 'Hoàn thành Ngữ pháp #21: Hành động đang diễn ra (在 / 正在 + V + 呢)',
        detail: 'Hoàn tất Xếp câu, Tìm lỗi và Điền khuyết cho dạng khẳng định & phủ định 没在.',
        passCriteria: 'Đạt ≥ 85% bài tập Ngữ pháp g21',
        targetTab: 'grammar',
        targetLessonId: 'g21',
        durationMin: 7,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd23-t2',
        title: 'Luyện Shadowing Cụm Nhịp Điệu trong Phòng Thanh Điệu %',
        detail: 'Mở tab Đuổi Theo Cụm (Shadowing), nghe mẫu và nhại lại liền hơi theo từng cụm nghĩa.',
        passCriteria: 'Thực hành nhại nhịp điệu tối thiểu 5 cụm câu ngắn',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 8,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd23-t3',
        title: 'Viết Chặng 5 nhóm bán bao quanh ⿺: 过 远 近 送 起 店',
        detail: 'Tập trung nét mác đáy bộ 辶 và bộ 走 trải dài cân bằng toàn ô chữ.',
        passCriteria: 'Viết chữ 过 (và ít nhất 2 chữ nhóm ⿺ khác) đạt ≥ 85%',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '过',
        durationMin: 7,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Chữ 呢 (ne) ở cuối câu trần thuật ("我在看书呢") không phải câu hỏi! Nó giống sắc thái "đây này / nè" thân thiện của tiếng Việt giúp câu đỡ cộc lốc.',
    ankiPairingNote:
      'Khi ôn Anki các thẻ có câu ví dụ audio, hãy bấm nghe lại 1 lần rồi nhại đúng tốc độ và điểm ngắt cụm thay vì chỉ đọc thầm.',
  },

  // ==================== NGÀY 24 ====================
  {
    day: 24,
    week: 4,
    title: 'Trợ Từ 了 Cốt Lõi (Hoàn Thành vs Đổi Trạng Thái) & Hội Thoại Gọi Món #8',
    subtitle: 'Hiểu đúng bản chất chữ 了 để không bao giờ đánh đồng với "thì quá khứ" hay mắc bẫy *没…了',
    estimatedMin: 24,
    focusPillars: ['Ngữ pháp', 'Hội thoại', 'Luyện nghe'],
    learningOutcomes: [
      'Phân biệt rõ 2 công dụng cốt lõi của 了: V + 了 (hoàn thành động tác) và cuối câu + 了 (thay đổi trạng thái mới).',
      'Thuộc lòng quy tắc sắt: khi phủ định quá khứ bằng 没 + V thì BẮT BUỘC BỎ 了 (*我没去了 là SAI!).',
      'Tự tin gọi món ăn, đồ uống và hỏi độ ngon qua Hội thoại #8.',
    ],
    theorySections: [
      {
        id: 'd24-sec1',
        title: '1. Bản chất thật của 了: KHÔNG phải "thì quá khứ"!',
        badge: 'Ngữ pháp #22 · Cực quan trọng',
        summary:
          'Rất nhiều người mới hiểu nhầm 了 = quá khứ, dẫn tới câu quá khứ nào cũng nhét 了 hoặc không hiểu sao câu tương lai lại có 了. Thật ra ở trình độ HSK 1–2, 了 chỉ có 2 vai trò siêu trong sáng:',
        bullets: [
          'Vai trò 1 — Hoàn thành hành động (V + 了 + [Số lượng/Cụm tân ngữ]): 我买了两本书 (Tôi đã mua xong 2 quyển sách). Chú ý: nếu có V + 了, tân ngữ phía sau thường cụ thể (两本书, 一杯茶).',
          'Vai trò 2 — Thay đổi trạng thái mới (Cuối câu + 了, nghĩa như "rồi!"): 下雨了 (Trời đổ mưa rồi — trước đó chưa mưa!), 我不忙了 (Giờ tôi hết bận rồi!), 太贵了 (Đắt quá đi!).',
          'Lưu ý dùng cả cho tương lai: 明天我吃了饭就去 (Ngày mai tôi ăn xong cơm sẽ đi) — 了 chỉ đánh dấu "xong xuôi", không phụ thuộc quá khứ!',
          'QUY TẮC SẮT KHI PHỦ ĐỊNH: Đã dùng 没(有) để nói việc chưa/không xảy ra → PHẢI BỎ HẲN 了! Khẳng định: 我买书了 → Phủ định: 我没买书 (CẤM *我没买书了!).',
        ],
        table: {
          headers: ['Vai trò của 了', 'Vị trí', 'Câu mẫu', 'Phủ định chuẩn'],
          rows: [
            ['Hoàn thành hành động', 'Ngay sau Động từ (V + 了)', '我喝了一杯茶。', '我没喝茶。(BỎ 了!)'],
            ['Hoàn thành cả việc', 'Cuối câu (V + O + 了)', '我吃饭了。', '我没吃饭。(BỎ 了!)'],
            ['Trạng thái mới thay đổi', 'Cuối câu (… + 了)', '下雨了。/ 天冷了。', '没下雨。/ 还不冷。'],
            ['Cảm thán mức độ cao', '太 + Adj + 了！', '太好吃了！', '不太好吃。(BỎ 了!)'],
          ],
        },
        examples: [
          {
            hanzi: '我买了一本书。',
            pinyin: 'Wǒ mǎi le yì běn shū.',
            gloss: 'Tôi đã mua một quyển sách. (V + 了 + tân ngữ có số lượng)',
            speakText: '我买了一本书。',
            practiceChar: '了',
          },
          {
            hanzi: '下雨了，我们回家吧。',
            pinyin: 'Xiàyǔ le, wǒmen huí jiā ba.',
            gloss: 'Trời mưa rồi, chúng mình về nhà nhé. (Thay đổi trạng thái → cuối câu 了)',
            speakText: '下雨了，我们回家吧。',
            practiceChar: '雨',
          },
          {
            hanzi: '昨天我没去，今天去了。',
            pinyin: 'Zuótiān wǒ méi qù, jīntiān qù le.',
            gloss: 'Hôm qua tôi đã không đi (BỎ 了), hôm nay đi rồi (CÓ 了).',
            speakText: '昨天我没去，今天去了。',
            practiceChar: '回',
          },
        ],
        visualId: 'grammar-aspect-le-guo-zai',
        visualCaption: 'So sánh 2 vị trí của 了 (V+了 hoàn thành vs cuối câu 了 đổi trạng thái) và luật phủ định bỏ 了.',
      },
      {
        id: 'd24-sec2',
        title: '2. Bẫy *没 + V + 了 & Từ vựng khung gọi món Hội thoại #8',
        badge: 'Tránh bẫy & Giao tiếp',
        summary:
          'Tại sao không bao giờ dùng 没 đi cùng 了 cho hành động chưa xảy ra? Vì 没 nghĩa là "chưa xảy ra", còn 了 nghĩa là "đã hoàn tất" — hai ý đối chọi nhau!',
        bullets: [
          'Cặp đối xứng cần ghi vào phản xạ: 你吃饭了吗？ (Bạn ăn cơm chưa?) → 吃了 (Ăn rồi) / 还没吃 (Vẫn chưa ăn — KHÔNG có 了!).',
          'Trong quán ăn (Hội thoại #8), kết hợp mượt lượng từ đồ ăn uống: 一杯茶 (1 ly trà), 一碗面 (1 bát mì), 这个菜很好吃 (Món này rất ngon).',
        ],
        examples: [
          {
            hanzi: '你吃饭了吗？— 还没吃。',
            pinyin: 'Nǐ chī fàn le ma? — Hái méi chī.',
            gloss: 'Bạn ăn cơm chưa? — Vẫn chưa ăn. (Câu trả lời phủ định 还没吃 bỏ 了!)',
            speakText: '你吃饭了吗？还没吃。',
            practiceChar: '吃',
          },
        ],
        visualId: 'grammar-bu-vs-mei',
        visualCaption: 'Liên hệ luật phủ định 没 với trợ từ hoàn thành 了: có 没 thì lược bỏ 了.',
      },
    ],
    theoryCheck: [
      {
        id: 'd24-qc1',
        question: 'Bạn muốn phủ định câu "我买咖啡了" (Tôi đã mua cà phê rồi) thành "Tôi đã không mua cà phê":',
        options: ['我没买咖啡了。', '我没买咖啡。', '我不买咖啡了。'],
        correctIndex: 1,
        explanation:
          'Phủ định việc chưa/đã không thực hiện dùng 没 + V và BỎ 了 (我没买咖啡). Chú ý: 我不买咖啡了 mang nghĩa khác hẳn là "Giờ tôi đổi ý không mua nữa".',
      },
      {
        id: 'd24-qc2',
        question: 'Trong câu "天冷了！" (Trời trở lạnh rồi!), chữ 了 cuối câu biểu thị ý nghĩa gì?',
        options: ['Thì quá khứ đơn', 'Sự thay đổi sang một trạng thái mới (trước ấm, giờ lạnh)', 'Câu hỏi nghi vấn'],
        correctIndex: 1,
        explanation:
          'Cuối câu + 了 biểu thị sự chuyển biến sang một tình huống/trạng thái mới so với trước đó.',
      },
    ],
    practiceIntro:
      'Bạn đã mở khóa đúng bản chất trợ từ 了! Hãy chốt ngay bài tập Ngữ pháp #22, đóng vai gọi món trong Hội thoại #8 và luyện tai bắt thanh nhẹ (le, ma, de) ở mục Chép Phiên Âm.',
    tasks: [
      {
        id: 'd24-t1',
        title: 'Hoàn thành Ngữ pháp #22: Trợ từ 了 siêu cơ bản',
        detail: 'Tập trung bắt lỗi *没 + V + 了 và đặt chuẩn vị trí V + 了 vs cuối câu 了.',
        passCriteria: 'Đạt ≥ 85% bài tập Ngữ pháp g22',
        targetTab: 'grammar',
        targetLessonId: 'g22',
        durationMin: 9,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd24-t2',
        title: 'Shadowing Hội thoại #8: Gọi món ăn & Đồ uống (我要一杯茶)',
        detail: 'Đóng vai cả khách và phục vụ, luyện câu khen 很好吃 và hỏi vị món ăn.',
        passCriteria: 'Đóng vai trọn vẹn Hội thoại #8',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 8,
        skillTag: 'Hội thoại',
      },
      {
        id: 'd24-t3',
        title: 'Luyện nghe Chép Phiên Âm & Gắn Dấu Thanh 5 câu thực tế',
        detail: 'Nghe kỹ thanh nhẹ không dấu (le, ba, ma, ne) ở cuối câu.',
        passCriteria: 'Hoàn thành 5 câu nghe gắn dấu thanh đạt ≥ 80%',
        targetTab: 'listening',
        targetSubTab: 'dictation',
        durationMin: 7,
        skillTag: 'Luyện nghe',
      },
    ],
    tipForViet:
      'Bẫy tinh tế cực hay: "我不去了" (Bỏ ý định — Giờ tôi không đi nữa!) khác hẳn "我没去" (Quá khứ — Hôm qua tôi đã không đi!). Hiểu đúng 2 câu này là bạn đã vượt mặt đa số người học sơ cấp!',
    ankiPairingNote:
      'Hôm nay với mỗi động từ gặp trong Anki, hãy tự thử 1 cặp hỏi–đáp siêu nhanh: 你V了吗？ → V了 / 还没V.',
  },

  // ==================== NGÀY 25 ====================
  {
    day: 25,
    week: 4,
    title: 'Trải Nghiệm V + 过 (So Sánh 了 vs 过), Hỏi Đường #9 & Vá 4 Cặp Thanh Yếu',
    subtitle: 'Kể chuyện "đã từng / chưa từng", hỏi đường tự tin và kéo xanh 4 ô cặp thanh yếu nhất',
    estimatedMin: 24,
    focusPillars: ['Ngữ pháp', 'Hội thoại', 'Thanh điệu %'],
    learningOutcomes: [
      'Dùng chính xác V + 过 (đã từng trải nghiệm) và phủ định 没 + V + 过 (VẪN GIỮ 过 — ngược với 了!).',
      'Phân biệt rạch ròi sắc thái giữa 我吃了 (tôi ăn bữa này rồi) và 我吃过 (tôi từng ăn món này trong đời).',
      'Hỏi đường và hiểu chỉ dẫn phương vị trong Hội thoại #9, đồng thời nâng điểm 4 cặp thanh thấp nhất.',
    ],
    theorySections: [
      {
        id: 'd25-sec1',
        title: '1. Trợ từ trải nghiệm 过 (guo) & So sánh trực diện với 了 (le)',
        badge: 'Ngữ pháp #23',
        summary:
          'Để kể một trải nghiệm từng có trong đời (tiếng Việt: "đã từng..."), gắn 过 (đọc thanh nhẹ guo) ngay sau động từ. Điểm khác sống còn với 了: khi phủ định bằng 没, CHỮ 过 PHẢI GIỮ NGUYÊN!',
        bullets: [
          'Khẳng định: S + V + 过 + O — 我去过北京 (Tôi đã từng đi Bắc Kinh — và hiện đã về rồi).',
          'Phủ định (GIỮ 过!): S + 没(有) + V + 过 + O — 我没去过北京 (Tôi chưa từng đi Bắc Kinh). KHÔNG được bỏ 过!',
          'Câu hỏi: S + V + 过 + O + 吗？ hoặc … + 没有？ — 你吃过中国菜吗？ (Bạn đã từng ăn món Trung chưa?).',
          'So sánh sắc thái với 了: 他去北京了 (Anh ấy đi Bắc Kinh rồi — có thể vẫn đang ở đó) vs 他去过北京 (Anh ấy từng đi Bắc Kinh trong quá khứ — giờ không còn ở đó).',
        ],
        table: {
          headers: ['Tiêu chí', 'V + 了 (Hoàn thành)', 'V + 过 (Trải nghiệm đã từng)'],
          rows: [
            ['Ý nghĩa chính', 'Hành động cụ thể vừa/đã xong', 'Từng trải qua ít nhất 1 lần trong đời'],
            ['Câu khẳng định', '我吃了这个菜。(Tôi ăn món này rồi)', '我吃过这个菜。(Tôi từng ăn món này rồi)'],
            ['Câu phủ định', '我没吃。(BỎ 了!)', '我没吃过。(GIỮ 过!)'],
            ['Đi kèm thời gian cụ thể', 'Rất hay dùng (昨天我去了)', 'Thường hỏi trải nghiệm chung (以前 / 从来没)'],
          ],
        },
        examples: [
          {
            hanzi: '我去过中国，很喜欢那儿。',
            pinyin: 'Wǒ qù guo Zhōngguó, hěn xǐhuan nàr.',
            gloss: 'Tôi đã từng đi Trung Quốc, rất thích nơi đó. (Trải nghiệm → V + 过)',
            speakText: '我去过中国，很喜欢那儿。',
            practiceChar: '过',
          },
          {
            hanzi: '我没吃过这个菜。',
            pinyin: 'Wǒ méi chī guo zhège cài.',
            gloss: 'Tôi chưa từng ăn món này bao giờ. (Phủ định GIỮ 过!)',
            speakText: '我没吃过这个菜。',
            practiceChar: '菜',
          },
          {
            hanzi: '请问，洗手间在哪儿？',
            pinyin: 'Qǐngwèn, xǐshǒujiān zài nǎr?',
            gloss: 'Xin hỏi, nhà vệ sinh ở đâu ạ? (Câu mở đầu Hội thoại #9)',
            speakText: '请问，洗手间在哪儿？',
            practiceChar: '问',
          },
        ],
        visualId: 'grammar-aspect-le-guo-zai',
        visualCaption: 'Đối chiếu trực quan 了 (hoàn thành, phủ định bỏ 了) vs 过 (trải nghiệm, phủ định giữ 过).',
      },
      {
        id: 'd25-sec2',
        title: '2. Chiến thuật vá nhanh 4 cặp thanh yếu nhất trên Ma trận 16 Ô',
        badge: 'Tối ưu Thanh Điệu %',
        summary:
          'Ở tuần 4, bạn không cần đọc lại tất cả 16 cặp thanh từ đầu — hãy nhắm thẳng vào 4 ô yếu nhất (thường rơi vào nhóm 2-3, 3-2, 4-4 hoặc 1-3) để tối đa hóa độ chuẩn.',
        bullets: [
          'Cặp 2-3 (má-mǎ) vs 3-2 (mǎ-má): ở 2-3, âm 1 đi LÊN rồi âm 2 rơi xuống TRẦM; ở 3-2, âm 1 giữ Bán Thanh 3 TRẦM THẤP (21) rồi bật LÊN ở âm 2.',
          'Cặp 4-4 (mà-mà): lỗi phổ biến là âm 2 tụt thấp không đủ lực — hãy chủ động nâng giọng lên đỉnh 5 một lần nữa rồi thả dứt khoát!',
        ],
        examples: [
          {
            hanzi: '左边 · 右边 · 前面',
            pinyin: 'zuǒbiān (3-1) · yòubiān (4-1) · qiánmian (2-5)',
            gloss: '3 cụm chỉ đường sống còn của Hội thoại #9 — luyện chuẩn cặp thanh 3-1 và 4-1',
            speakText: '往前走，在左边。',
            practiceChar: '左',
          },
        ],
        visualId: 'tone-pair-matrix-visual',
        visualCaption: 'Nhận diện và tập trung kéo xanh 4 ô cặp thanh thấp điểm nhất trên Ma trận 4×4.',
      },
    ],
    theoryCheck: [
      {
        id: 'd25-qc1',
        question: 'Dịch đúng câu "Tôi chưa từng xem bộ phim này":',
        options: ['我没看这个电影。', '我没看过这个电影。', '我不看过这个电影。'],
        correctIndex: 1,
        explanation:
          'Phủ định trải nghiệm "chưa từng" dùng 没 + V + 过 (GIỮ nguyên 过, không dùng 不).',
      },
      {
        id: 'd25-qc2',
        question: 'Câu nào mang nghĩa "Anh ấy ĐÃ TỪNG sống ở Thượng Hải (nhưng giờ không sống nữa)"?',
        options: ['他在上海住了。', '他在上海住过。', '他正在上海住。'],
        correctIndex: 1,
        explanation:
          'V + 过 (住过) biểu thị trải nghiệm đã từng xảy ra và kết thúc trong quá khứ.',
      },
    ],
    practiceIntro:
      'Quá rõ ràng giữa 了 và 过 rồi! Hãy hoàn thành bài tập Ngữ pháp #23, đóng vai hỏi đường Hội thoại #9 và chấm % vá ngay 4 cặp thanh yếu nhất.',
    tasks: [
      {
        id: 'd25-t1',
        title: 'Hoàn thành Ngữ pháp #23: Trải nghiệm đã từng (V + 过 / 没 + V + 过)',
        detail: 'Hoàn thành cả 3 dạng bài để khắc ghi luật "phủ định giữ 过".',
        passCriteria: 'Đạt ≥ 85% bài tập Ngữ pháp g23',
        targetTab: 'grammar',
        targetLessonId: 'g23',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd25-t2',
        title: 'Đóng vai Hội thoại #9: Hỏi đường & Địa điểm (洗手间在哪儿？)',
        detail: 'Thực hành kết hợp 请问, phương vị từ (前面, 左边, 旁边) và 怎么走.',
        passCriteria: 'Nghe và đóng vai trọn vẹn Hội thoại #9',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 8,
        skillTag: 'Hội thoại',
      },
      {
        id: 'd25-t3',
        title: 'Chấm điểm % 4 cặp thanh yếu nhất trên Ma trận 16 Cặp Thanh',
        detail: 'Chọn 4 ô đỏ/vàng (hoặc ô chưa luyện) trong Ma trận và ghi âm kéo lên mức xanh.',
        passCriteria: 'Đạt ≥ 80% trên 4 cặp thanh ưu tiên trong Ma trận 4×4',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 8,
        skillTag: 'Thanh điệu %',
      },
    ],
    tipForViet:
      'Ghi nhớ cặp thần chú 6 chữ cho Ngày 24–25: "没 + V BỎ 了 — 没 + V GIỮ 过"! Chỉ 6 chữ này cứu bạn khỏi 90% lỗi chia thể động từ ở HSK 1–2.',
    ankiPairingNote:
      'Mở mục Tài Nguyên → Cẩm nang Nghe Miễn Phí để chọn 1 kênh Slow Mandarin 5 phút nghe phụ trợ lúc đi bộ hoặc nghỉ trưa.',
  },

  // ==================== NGÀY 26 ====================
  {
    day: 26,
    week: 4,
    title: 'Bổ Ngữ Trình Độ 得 (V + 得 + 很 + Adj), Thời Tiết #10 & Sửa Nét Hay Lệch',
    subtitle: 'Khen ai làm việc gì giỏi/nhanh/đẹp đúng kiểu Trung và chỉnh dáng nét nghiêng móc 我 / 找',
    estimatedMin: 24,
    focusPillars: ['Ngữ pháp', 'Hội thoại', 'Viết nét %'],
    learningOutcomes: [
      'Đặt chuẩn câu nhận xét mức độ hành động với 得 (说得很好, 写得很漂亮) và biết lặp động từ khi có tân ngữ.',
      'Phân biệt dứt khoát chữ 的 (đứng trước danh từ) với chữ 得 (đứng sau động từ).',
      'Nói trôi chảy về thời tiết qua Hội thoại #10 và viết Freehand ≥ 85% các chữ khó nét nghiêng móc (我, 找, 钱).',
    ],
    theorySections: [
      {
        id: 'd26-sec1',
        title: '1. Trợ từ kết cấu 得 (de) — Đánh giá mức độ của hành động',
        badge: 'Ngữ pháp #24 · Cực hay nhầm với 的!',
        summary:
          'Khi muốn khen "Anh ấy nói tiếng Trung rất giỏi" hay "Bạn viết chữ Hán rất đẹp", tiếng Việt nối thẳng động từ với tính từ, nhưng tiếng Trung BẮT BUỘC chèn chữ 得 (bộ Xích 彳) ngay sau động từ!',
        bullets: [
          'Mẫu không có tân ngữ: S + V + 得 + 很 + Adj — 他跑得很快 (Anh ấy chạy rất nhanh), 你来得很早 (Bạn đến rất sớm).',
          'Mẫu CÓ tân ngữ (Bẫy lặp động từ!): Chữ 得 phải dính sát ĐỘNG TỪ, không được kẹp tân ngữ ở giữa! Phải chọn 1 trong 2 cách: (a) Lặp động từ: 他说汉语说得很好; (b) Đưa tân ngữ lên trước: 他汉语说得很好 (rất tự nhiên trong khẩu ngữ!).',
          'Phủ định dùng 不 đặt SAU 得: 他说得不好 (Anh ấy nói không tốt), KHÔNG đặt 不 trước động từ (*他不说得好 là SAI!).',
          'Phân biệt 2 chữ đều đọc "de": 的 (bộ 白) nối bổ nghĩa với DANH TỪ (我的书); 得 (bộ 彳) nối ĐỘNG TỪ với đánh giá mức độ (说得好).',
        ],
        table: {
          headers: ['Câu dịch sai kiểu Việt', 'Câu chuẩn có 得', 'Nghĩa tiếng Việt'],
          rows: [
            ['*他写汉字很好。', '他汉字写得很好。 / 他写汉字写得很好。', 'Anh ấy viết chữ Hán rất đẹp.'],
            ['*你说的很好。 (sai chữ 的!)', '你说得很好。', 'Bạn nói rất tốt.'],
            ['*他不说得快。', '他说得不快。', 'Anh ấy nói không nhanh.'],
          ],
        },
        examples: [
          {
            hanzi: '你汉语说得很好！',
            pinyin: 'Nǐ Hànyǔ shuō de hěn hǎo!',
            gloss: 'Bạn nói tiếng Hán giỏi quá! (Đưa tân ngữ 汉语 lên trước → tự nhiên nhất)',
            speakText: '你汉语说得很好！',
            practiceChar: '得',
          },
          {
            hanzi: '我写汉字写得很慢。',
            pinyin: 'Wǒ xiě Hànzì xiě de hěn màn.',
            gloss: 'Tôi viết chữ Hán khá chậm. (Lặp động từ 写 trước 得)',
            speakText: '我写汉字写得很慢。',
            practiceChar: '写',
          },
          {
            hanzi: '今天天气怎么样？很冷吗？',
            pinyin: 'Jīntiān tiānqì zěnmeyàng? Hěn lěng ma?',
            gloss: 'Thời tiết hôm nay thế nào? Có lạnh không? (Hội thoại #10)',
            speakText: '今天天气怎么样？很冷吗？',
            practiceChar: '冷',
          },
        ],
        visualId: 'grammar-de-bi-conj',
        visualCaption: 'Cấu trúc V + 得 + 很 + Adj, cách xử lý tân ngữ (lặp động từ) và phân tách 的 vs 得.',
      },
      {
        id: 'd26-sec2',
        title: '2. Kỹ thuật sửa 3 nét dễ lệch điểm nhất khi viết Freehand %',
        badge: 'Chỉnh Dáng Nét',
        summary:
          'Khi chấm điểm Freehand % ở các chữ trung bình 7–10 nét như 我, 找, 钱, điểm bị trừ thường tập trung ở 3 nét then chốt sau:',
        bullets: [
          'Nét Nghiêng Móc 斜钩 (trong 我, 找, 钱): phải đi thành đường vòng cung uyển chuyển xuống góc dưới-phải rồi bật móc lên — tránh kéo thẳng cứng hay gãy góc 90°.',
          'Nét Hất 提 (trong 我, 找, 打): hất dứt khoát từ dưới-trái lên trên-phải, KHÔNG kéo ngược từ trên xuống thành nét phẩy!',
          'Trục cân đối ô 米字格: chữ 我 (7 nét) có phần bên trái (phẩy, ngang, sổ móc, hất) gọn trong nửa trái, nhường nửa phải rộng cho nét 斜钩 vươn dài tạo thế đứng vững.',
        ],
        examples: [
          {
            hanzi: '我',
            pinyin: 'wǒ',
            gloss: '7 nét kinh điển: phẩy đỉnh → ngang → sổ móc → hất → nghiêng móc dài → phẩy cắt → chấm phải',
            speakText: '我是越南人。',
            practiceChar: '我',
          },
          {
            hanzi: '找',
            pinyin: 'zhǎo',
            gloss: 'Bộ Thủ 扌 bên trái + bộ Qua 戈 bên phải với nét nghiêng móc 斜钩 sắc nét',
            speakText: '我在找我的手机。',
            practiceChar: '找',
          },
        ],
        visualId: 'strokes-8-yong',
        visualCaption: 'Ôn lại thế bút và hướng kéo chuẩn của nét Hất (提), Phẩy (撇), Móc (钩) trên khung 米字格.',
      },
    ],
    theoryCheck: [
      {
        id: 'd26-qc1',
        question: 'Chọn câu chuẩn ngữ pháp cho "Cô ấy nấu ăn rất ngon" (做饭 = nấu ăn):',
        options: ['她做饭很好吃。', '她做饭做得很好吃。', '她做饭的很好吃。'],
        correctIndex: 1,
        explanation:
          '做饭 là động-tân (làm + cơm) nên cần lặp lại động từ 做 trước chữ 得 (bộ 彳) → 她做饭做得很好吃 (hoặc 她饭做得很好吃).',
      },
      {
        id: 'd26-qc2',
        question: 'Cách phủ định đúng của "他说得很快" (Anh ấy nói rất nhanh) là:',
        options: ['他不说得快。', '他说得不快。', '他没说得很快。'],
        correctIndex: 1,
        explanation:
          'Từ phủ định 不 luôn đứng SAU chữ 得, ngay trước tính từ đánh giá → 他说得不快.',
      },
    ],
    practiceIntro:
      'Giờ bạn đã phân biệt chuẩn 的 với 得 và nắm kỹ thuật nét nghiêng móc. Hãy thực hành Ngữ pháp #24, đóng vai Hội thoại thời tiết #10 và luyện Freehand chữ 我 / 找!',
    tasks: [
      {
        id: 'd26-t1',
        title: 'Hoàn thành Ngữ pháp #24: Bổ ngữ trình độ (V + 得 + 很 + Adj)',
        detail: 'Thực hành cả câu có tân ngữ lặp động từ và tránh dùng nhầm chữ 的.',
        passCriteria: 'Đạt ≥ 85% bài tập Ngữ pháp g24',
        targetTab: 'grammar',
        targetLessonId: 'g24',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd26-t2',
        title: 'Shadowing Hội thoại #10: Thời tiết hôm nay (今天天气怎么样？)',
        detail: 'Luyện hỏi thời tiết, nhiệt độ nóng/lạnh và chuẩn bị cho câu so sánh ngày mai.',
        passCriteria: 'Đóng vai trọn vẹn Hội thoại #10',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 8,
        skillTag: 'Hội thoại',
      },
      {
        id: 'd26-t3',
        title: 'Viết Tự Do (Freehand %) các chữ hay lệch nét (我 找 钱 写)',
        detail: 'Chỉnh nét nghiêng móc 斜钩 và nét hất 提 hướng tới dấu triện 良 (≥ 85%).',
        passCriteria: 'Viết Freehand chữ 我 (và 1–2 chữ nhóm khó) đạt ≥ 85%',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '我',
        durationMin: 8,
        skillTag: 'Viết nét %',
      },
    ],
    tipForViet:
      'Mẹo nhớ không bao giờ viết nhầm 的 và 得: trước DANH từ dùng 的 (bộ 白 — trắng như tờ giấy ghi tên vật); sau ĐỘNG từ dùng 得 (bộ 彳 — đôi chân bước đi là hành động!).',
    ankiPairingNote:
      'Hãy thử dán 2–3 chữ nhiều nét (≥ 8 nét) từ bộ Anki hiện tại vào Phòng Viết để kiểm tra nhanh nét nào bạn hay viết lệch hướng.',
  },

  // ==================== NGÀY 27 ====================
  {
    day: 27,
    week: 4,
    title: 'Câu So Sánh A 比 B + Adj (Cấm 很!) & A 和 B 一样, Sở Thích #11 & Gõ Nhanh',
    subtitle: 'So sánh hơn/bằng chuẩn ngữ pháp bản xứ, nói về sở thích và tăng tốc độ gõ câu IME',
    estimatedMin: 24,
    focusPillars: ['Ngữ pháp', 'Hội thoại', 'Gõ IME'],
    learningOutcomes: [
      'Đặt đúng câu so sánh A 比 B + Adj và TUYỆT ĐỐI tránh bẫy chèn 很 (*他比我很高 là SAI!).',
      'Biết thêm mức độ ở phía SAU tính từ (一点儿 / 多了 / 3岁) và so sánh ngang bằng A 和 B 一样 (+ Adj).',
      'Trò chuyện tự nhiên về sở thích qua Hội thoại #11 và nâng tốc độ gõ câu trên IME.',
    ],
    theorySections: [
      {
        id: 'd27-sec1',
        title: '1. Câu so sánh A 比 B + Adj — Quy tắc "Có 比 thì ĐUỔI 很 ra ngoài!"',
        badge: 'Ngữ pháp #25 · Bẫy kinh điển',
        summary:
          'Khác tiếng Việt ("Hôm nay lạnh hơn hôm qua"), tiếng Trung đặt từ so sánh 比 (bǐ) vào giữa A và B rồi mới đưa tính từ ra sau cùng: A 比 B + Adj.',
        bullets: [
          'CẤM KỴ SỐ 1: KHÔNG BAO GIỜ đặt 很, 非常, 太 trước tính từ trong câu 比! (*今天比昨天很冷 là SAI nặng!). Vì bản thân câu so sánh đã mang tính tương phản rõ.',
          'Muốn nói "hơn một chút" hay "hơn nhiều", đặt bổ ngữ ở phía SAU tính từ: 今天比昨天冷一点儿 (lạnh hơn một chút) / 冷多了 (lạnh hơn nhiều) / 他比我大两岁 (anh ấy hơn tôi 2 tuổi).',
          'Phủ định của 比 dùng A 没有 B (+ 那么) + Adj: 今天没有昨天冷 (Hôm nay không lạnh bằng hôm qua).',
          'So sánh ngang bằng: A 和 B 一样 (+ Adj) — 咖啡和茶一样好喝 (Cà phê ngon ngang với trà).',
        ],
        table: {
          headers: ['Ý muốn diễn đạt', 'Công thức chuẩn', 'Ví dụ đúng', 'Lỗi cấm kỵ'],
          rows: [
            ['A hơn B', 'A 比 B + Adj', '今天比昨天热。', '*今天比昨天很热。(CẤM 很!)'],
            ['A hơn B một chút / nhiều', 'A 比 B + Adj + 一点儿 / 多了', '他比我高多了。', '*他比我很高。(SAI vị trí)'],
            ['A không bằng B', 'A 没有 B + Adj', '我没(有)你高。', 'Không cần lặp 比 trong 没有'],
            ['A giống / bằng B', 'A 和 B 一样 (+ Adj)', '我和他一样大。', '*我和他比一样。(SAI!)'],
          ],
        },
        examples: [
          {
            hanzi: '今天比昨天冷多了。',
            pinyin: 'Jīntiān bǐ zuótiān lěng duō le.',
            gloss: 'Hôm nay lạnh hơn hôm qua nhiều! (Đặt 多了 sau tính từ 冷)',
            speakText: '今天比昨天冷多了。',
            practiceChar: '比',
          },
          {
            hanzi: '这个苹果比那个大一点儿。',
            pinyin: 'Zhège píngguǒ bǐ nàge dà yìdiǎnr.',
            gloss: 'Quả táo này to hơn quả kia một chút. (一点儿 đứng sau 大)',
            speakText: '这个苹果比那个大一点儿。',
            practiceChar: '大',
          },
          {
            hanzi: '我和你一样喜欢喝茶。',
            pinyin: 'Wǒ hé nǐ yíyàng xǐhuan hē chá.',
            gloss: 'Tôi cũng thích uống trà giống như bạn. (A 和 B 一样)',
            speakText: '我和你一样喜欢喝茶。',
            practiceChar: '样',
          },
        ],
        visualId: 'grammar-de-bi-conj',
        visualCaption: 'Khung so sánh A 比 B + Adj (+ 一点儿 / 多了) với cảnh báo cấm 很 và khung bằng A 和 B 一样.',
      },
      {
        id: 'd27-sec2',
        title: '2. Nói về sở thích (Hội thoại #11) & Tăng tốc gõ cụm câu IME',
        badge: 'Giao tiếp & Tốc độ gõ',
        summary:
          'Kết hợp 喜欢 (thích), 最喜欢 (thích nhất) và câu so sánh giúp bạn trò chuyện có chiều sâu hơn hẳn thay vì chỉ trả lời cụt 1–2 chữ.',
        bullets: [
          'Hỏi sở thích tự nhiên: 你周末喜欢做什么？ (Cuối tuần bạn thích làm gì?).',
          'Nâng tốc độ gõ IME: tập nhìn nghĩa tiếng Việt rồi tự nhớ Pinyin gõ thẳng cả câu 4–6 chữ liền mạch (ví dụ "woxihuanhecha" → 我喜欢喝茶).',
        ],
        examples: [
          {
            hanzi: '你周末喜欢做什么？',
            pinyin: 'Nǐ zhōumò xǐhuan zuò shénme?',
            gloss: 'Cuối tuần bạn thích làm gì? (Gõ liền: nizhoumoxihuanzuoshenme)',
            speakText: '你周末喜欢做什么？',
            practiceChar: '喜',
          },
        ],
        visualId: 'ime-keyboard-flow',
        visualCaption: 'Mẹo gõ tăng tốc nguyên câu trên IME giúp giảm 70% số lần dừng chọn từng chữ lẻ.',
      },
    ],
    theoryCheck: [
      {
        id: 'd27-qc1',
        question: 'Chọn câu so sánh ĐÚNG ngữ pháp cho "Cà phê đắt hơn trà nhiều":',
        options: ['咖啡比茶很贵。', '咖啡比茶贵多了。', '咖啡很比茶贵。'],
        correctIndex: 1,
        explanation:
          'Tuyệt đối cấm dùng 很 trong câu chữ 比! Muốn nhấn mạnh "hơn nhiều", đặt 多了 ở phía SAU tính từ (贵多了).',
      },
      {
        id: 'd27-qc2',
        question: 'Dịch đúng câu "Hôm nay không nóng bằng hôm qua":',
        options: ['今天不比昨天很热。', '今天没有昨天热。', '今天比没有昨天热。'],
        correctIndex: 1,
        explanation:
          'Mẫu phủ định tự nhiên nhất của câu so sánh hơn là A 没有 B + Adj (今天没有昨天热).',
      },
    ],
    practiceIntro:
      'Bạn đã nắm chắc luật cấm 很 trong câu 比! Bây giờ hãy làm bài tập Ngữ pháp #25, đóng vai sở thích Hội thoại #11 và tăng tốc gõ câu trên IME.',
    tasks: [
      {
        id: 'd27-t1',
        title: 'Hoàn thành Ngữ pháp #25: A 比 B + Adj & A 和 B 一样',
        detail: 'Bắt sạch bẫy *比…很 và luyện vị trí 一点儿 / 多了 sau tính từ.',
        passCriteria: 'Đạt ≥ 85% bài tập Ngữ pháp g25',
        targetTab: 'grammar',
        targetLessonId: 'g25',
        durationMin: 8,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd27-t2',
        title: 'Đóng vai Hội thoại #11: Sở thích & Thói quen (你喜欢做什么？)',
        detail: 'Luyện trả lời tự nhiên về hoạt động cuối tuần, nghe nhạc, đọc sách.',
        passCriteria: 'Đóng vai trọn vẹn Hội thoại #11',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 8,
        skillTag: 'Hội thoại',
      },
      {
        id: 'd27-t3',
        title: 'Gõ IME tăng tốc: hoàn thành vòng gõ câu ngắn không nhìn gợi ý',
        detail: 'Gõ liền cụm 3–6 chữ trong Phòng Gõ Pinyin IME đạt độ chính xác cao.',
        passCriteria: 'Hoàn thành 1 lượt gõ câu IME đạt ≥ 85%',
        targetTab: 'practice',
        targetSubTab: 'typing',
        durationMin: 8,
        skillTag: 'Gõ IME',
      },
    ],
    tipForViet:
      'Một câu thần chú ngắn gọn không thể quên: "Có 比 thì đuổi 很, muốn nhấn thì gắn 多了 / 一点儿 ở đuôi!"',
    ankiPairingNote:
      'Mỗi khi ôn tính từ trái nghĩa trên Anki (快/慢, 新/旧, 长/短, 冷/热), hãy tự đặt 1 câu so sánh A 比 B + Adj thành tiếng ngay lúc đó.',
  },

  // ==================== NGÀY 28 ====================
  {
    day: 28,
    week: 4,
    title: '4 Cặp Liên Từ Cốt Lõi (Ngữ Pháp #26) & Câu Cứu Nguy Hội Thoại #12',
    subtitle: 'Hoàn tất bài ngữ pháp cuối cùng #26 để nối câu mạch lạc và tự hỏi lại bằng tiếng Trung khi bí từ',
    estimatedMin: 24,
    focusPillars: ['Ngữ pháp', 'Hội thoại', 'Tài nguyên'],
    learningOutcomes: [
      'Nối câu ghép tự nhiên bằng 4 cặp liên từ cốt lõi: 因为…所以…, 虽然…但是…, 先…然后…, 一边…一边…',
      'Thuộc lòng 3 câu "cứu nguy" trong Hội thoại #12 để tự giao tiếp tiếp bằng tiếng Trung kể cả khi gặp từ mới.',
      'Tổng hợp trọn bộ 26 công thức Ngữ pháp nền tảng và lưu Sổ Tay `.md` tra cứu lâu dài.',
    ],
    theorySections: [
      {
        id: 'd28-sec1',
        title: '1. 4 Cặp liên từ cốt lõi kết nối câu đơn thành đoạn hội thoại mạch lạc',
        badge: 'Ngữ pháp #26 · Chốt 26/26 bài!',
        summary:
          'Khác tiếng Anh (cấm dùng chung Because + So hay Although + But), tiếng Trung RẤT ưa dùng ĐỦ CẢ CẶP liên từ — giống hệt tiếng Việt ("Vì… nên…", "Tuy… nhưng…")!',
        bullets: [
          '因为…，所以… (yīnwèi… suǒyǐ… — Vì… nên…): 因为今天下雨，所以我没去 (Vì hôm nay mưa nên tôi đã không đi).',
          '虽然…，但是… (suīrán… dànshì… — Tuy… nhưng…): 虽然汉语有点儿难，但是很有意思 (Tuy tiếng Hán hơi khó nhưng rất thú vị).',
          '先…，然后… (xiān… ránhòu… — Trước tiên… sau đó…): 我先吃饭，然后学习汉语 (Tôi ăn cơm trước, sau đó học tiếng Hán). Chú ý: 先 luôn đứng SAU chủ ngữ, trước động từ!',
          '一边 V1，一边 V2 (yìbiān… yìbiān… — Vừa… vừa…): 他一边听音乐，一边写汉字 (Anh ấy vừa nghe nhạc vừa viết chữ Hán). Hai hành động diễn ra đồng thời!',
        ],
        table: {
          headers: ['Cặp liên từ', 'Nghĩa tiếng Việt', 'Câu mẫu chuẩn', 'Vị trí cần chú ý'],
          rows: [
            ['因为…，所以…', 'Vì… nên…', '因为很累，所以我想休息。', 'Dùng đủ cả cặp rất tự nhiên'],
            ['虽然…，但是…', 'Tuy… nhưng…', '虽然很贵，但是很好吃。', 'Có thể rút gọn bỏ 虽然, giữ 但是'],
            ['先…，然后…', 'Trước tiên… rồi…', '我们先喝茶，然后吃饭。', 'S + 先 + V1，然后 + V2'],
            ['一边…，一边…', 'Vừa… vừa…', '我一边走路，一边听中文。', 'Hai hành động làm cùng lúc'],
          ],
        },
        examples: [
          {
            hanzi: '因为下雨，所以我没去。',
            pinyin: 'Yīnwèi xiàyǔ, suǒyǐ wǒ méi qù.',
            gloss: 'Vì trời mưa nên tôi đã không đi. (Kết hợp 因为…所以… + 没)',
            speakText: '因为下雨，所以我没去。',
            practiceChar: '因',
          },
          {
            hanzi: '虽然有点儿难，但是很有意思。',
            pinyin: 'Suīrán yǒudiǎnr nán, dànshì hěn yǒuyìsi.',
            gloss: 'Tuy hơi khó một chút nhưng rất thú vị.',
            speakText: '虽然有点儿难，但是很有意思。',
            practiceChar: '虽',
          },
          {
            hanzi: '我先写汉字，然后听录音。',
            pinyin: 'Wǒ xiān xiě Hànzì, ránhòu tīng lùyīn.',
            gloss: 'Tôi viết chữ Hán trước, sau đó nghe ghi âm. (先 đứng sau chủ ngữ 我)',
            speakText: '我先写汉字，然后听录音。',
            practiceChar: '先',
          },
        ],
        visualId: 'grammar-de-bi-conj',
        visualCaption: '4 cặp liên từ ghép câu cốt lõi (Nguyên nhân, Tương phản, Trình tự, Đồng thời).',
      },
      {
        id: 'd28-sec2',
        title: '2. 3 Câu "Cứu Nguy" giúp bạn tự học trực tiếp từ người bản xứ (Hội thoại #12)',
        badge: 'Sinh tồn giao tiếp',
        summary:
          'Ngay cả khi vốn từ mới ở HSK 1–2, chỉ cần thuộc lòng 3 câu này, bạn sẽ không bao giờ bị "đứng hình" khi nói chuyện thực tế.',
        bullets: [
          '这个用汉语怎么说？ (Zhège yòng Hànyǔ zěnme shuō?) — Cái này nói bằng tiếng Hán như thế nào?',
          '请再说一遍，好吗？ (Qǐng zài shuō yí biàn, hǎo ma?) — Xin hãy nói lại thêm một lần nữa được không?',
          '请说慢一点儿，谢谢！ (Qǐng shuō màn yìdiǎnr, xièxie!) — Xin hãy nói chậm hơn một chút, cảm ơn!',
        ],
        examples: [
          {
            hanzi: '这个用汉语怎么说？',
            pinyin: 'Zhège yòng Hànyǔ zěnme shuō?',
            gloss: 'Cái này nói bằng tiếng Hán như thế nào? (Chú ý trật tự 用汉语 trước 怎么说)',
            speakText: '这个用汉语怎么说？',
            practiceChar: '用',
          },
          {
            hanzi: '请说慢一点儿！',
            pinyin: 'Qǐng shuō màn yìdiǎnr!',
            gloss: 'Xin nói chậm hơn một chút!',
            speakText: '请说慢一点儿！',
            practiceChar: '慢',
          },
        ],
        visualId: 'grammar-time-place-order',
        visualCaption: 'Trật tự phương tiện/công cụ (用汉语) cũng đứng TRƯỚC động từ giống khung thời gian & địa điểm.',
      },
    ],
    theoryCheck: [
      {
        id: 'd28-qc1',
        question: 'Sắp xếp đúng cho "Tôi uống trà trước, sau đó ăn cơm":',
        options: ['我喝茶先，然后吃饭。', '我先喝茶，然后吃饭。', '我然后喝茶，先吃饭。'],
        correctIndex: 1,
        explanation:
          'Phó từ 先 (trước tiên) luôn đứng TRƯỚC động từ 喝茶 → 我先喝茶，然后吃饭.',
      },
      {
        id: 'd28-qc2',
        question: 'Khi người bản xứ nói nhanh quá và bạn muốn nhờ nói lại lần nữa, câu nào chuẩn nhất?',
        options: ['请再说一遍，好吗？', '你说明天再。', '我一边说一边听。'],
        correctIndex: 0,
        explanation:
          '请再说一遍 (Xin nói lại thêm 1 lần nữa) là câu lịch sự, tự nhiên và cực hữu ích ngoài đời thực.',
      },
    ],
    practiceIntro:
      'Chúc mừng bạn đã đi tới bài Ngữ pháp cuối cùng #26! Hãy hoàn thành g26, đóng vai Hội thoại #12 và lưu Sổ Tay 26 Công Thức Ngữ Pháp làm tài liệu bỏ túi.',
    tasks: [
      {
        id: 'd28-t1',
        title: 'Hoàn tất Ngữ pháp #26: 4 cặp Liên từ cốt lõi',
        detail: 'Chốt mốc 26/26 bài Ngữ pháp siêu cơ bản cho người Việt.',
        passCriteria: 'Đạt ≥ 85% bài tập Ngữ pháp g26',
        targetTab: 'grammar',
        targetLessonId: 'g26',
        durationMin: 9,
        skillTag: 'Ngữ pháp',
      },
      {
        id: 'd28-t2',
        title: 'Shadowing Hội thoại #12: Nhờ giúp đỡ (这个用汉语怎么说？)',
        detail: 'Đóng vai thành thục 3 câu cứu nguy giao tiếp khi bí từ hoặc nghe chưa kịp.',
        passCriteria: 'Đóng vai trọn vẹn Hội thoại #12',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 9,
        skillTag: 'Hội thoại',
      },
      {
        id: 'd28-t3',
        title: 'Mở & Tải Sổ Tay 26 Công Thức Ngữ Pháp (.md) về máy',
        detail: 'Rà nhanh toàn bộ 4 cấp độ (g01–g26) trong Thư Viện Tài Nguyên để tổng hợp kiến thức.',
        passCriteria: 'Mở Sổ Tay cs-grammar và rà lại cột Bẫy dịch Việt ↔ Trung',
        targetTab: 'resources',
        targetSubTab: 'cheatsheets',
        targetResourceId: 'cs-grammar',
        durationMin: 6,
        skillTag: 'Tài nguyên',
      },
    ],
    tipForViet:
      'Bạn vừa hoàn thành toàn bộ khung ngữ pháp nền tảng HSK 1–2! Trong giao tiếp, cứ nhớ ghép 2 câu đơn bằng 因为…所以… hoặc 虽然…但是… là lời nói của bạn lập tức tự nhiên như người học lâu năm.',
    ankiPairingNote:
      'Khi gặp một câu mẫu hay trên Anki hoặc podcast có cặp liên từ, hãy chú ý xem tác giả đặt 先 / 很 / 在 ở vị trí nào trước động từ.',
  },

  // ==================== NGÀY 29 ====================
  {
    day: 29,
    week: 4,
    title: 'Ngày Tổng Ôn Tối Ưu Hóa — Xử Lý Điểm Yếu #1, 16 Cặp Thanh & Giấy Viết Anki',
    subtitle: 'Dùng dữ liệu thực tế từ Radar Phân Tích để vá đúng lỗ hổng cuối cùng trước ngày tốt nghiệp',
    estimatedMin: 25,
    focusPillars: ['Thanh điệu %', 'Luyện nghe', 'Tài nguyên'],
    learningOutcomes: [
      'Biết cách đọc Radar 5 kỹ năng & chẩn đoán lỗi lặp lại để tự tối ưu buổi học hằng ngày.',
      'Kéo xanh tối thiểu 12/16 ô trên Ma trận 16 Cặp Thanh và ôn gọn các cặp âm dễ nhầm nhất.',
      'Tạo và xuất 1 tờ giấy luyện viết A4 米字格 từ chính những chữ trong Hàng Đợi Anki của bạn.',
    ],
    theorySections: [
      {
        id: 'd29-sec1',
        title: '1. Nguyên tắc "Ôn tập theo Điểm Yếu #1" (Deliberate Practice)',
        badge: 'Chiến lược Tối Ưu',
        summary:
          'Thay vì ôn lại những thứ bạn đã làm tốt 95% để lấy cảm giác dễ chịu, người học tiến bộ nhanh nhất luôn dành 5 phút đầu ngày xử lý đúng 1 kỹ năng yếu nhất.',
        bullets: [
          'Bước 1 — Đọc chẩn đoán: Mở trang Phân Tích & Tối Ưu xem kỹ năng nào có điểm thấp nhất trên Radar 5 cánh và tag lỗi nào xuất hiện nhiều nhất (ngược nét, lệch T2/T3, bẫy 不/没…).',
          'Bước 2 — Vá mục tiêu hẹp (5–8 phút): Chỉ luyện đúng 2–3 cặp thanh hoặc 3–4 chữ Anki hay sai để chuyển từ vùng đỏ/vàng lên xanh ≥ 80%.',
          'Bước 3 — Củng cố tay thật: In 1 tờ giấy 米字格 A4 các chữ Anki hay quên và viết bằng bút mực 5 phút để khóa chặt trí nhớ hình khối.',
        ],
        examples: [
          {
            hanzi: '学 · 习 · 汉 · 语',
            pinyin: 'xuéxí Hànyǔ',
            gloss: '4 chữ tiêu biểu hội tụ đủ cấu trúc Trên–Dưới (学), Đơn (习), Trái–Phải (汉, 语)',
            speakText: '我每天学习汉语。',
            practiceChar: '习',
          },
        ],
        visualId: 'anki-30min-cycle',
        visualCaption: 'Vòng lặp 30 phút tối ưu mỗi ngày: Anki SRS → Vá điểm yếu Studio → 1 kỹ năng sản xuất chủ động.',
      },
      {
        id: 'd29-sec2',
        title: '2. Checklist chuẩn bị trước ngày kiểm tra tốt nghiệp (Ngày 30)',
        badge: 'Sẵn sàng Tốt Nghiệp',
        summary:
          'Điểm qua 4 mốc chuẩn đầu ra 0 → HSK 1–2 để biết chính xác cần dặm thêm chỗ nào hôm nay:',
        bullets: [
          'Phát âm & Thanh điệu: phủ xanh ≥ 12/16 ô cặp thanh (đạt ≥ 80%), phân biệt rạch ròi 4 thanh đơn và biến điệu 3+3 / 不 / 一.',
          'Viết chữ Hán: tự viết Freehand không nét mờ đạt ≥ 85% với chữ cơ bản & nắm đủ 7 quy tắc bút thuận + 45 bộ thủ.',
          'Tai nghe phản xạ: phân biệt ≥ 80% 10 cặp phụ âm bẫy người Việt và nghe nhận 4 thanh điệu.',
          'Ngữ pháp & Giao tiếp: vững 26 công thức, đặt câu đúng STPVO và tự đóng vai trôi chảy các tình huống sinh tồn.',
        ],
        examples: [
          {
            hanzi: '你好 · 谢谢 · 不客气',
            pinyin: 'ní hǎo (3+3→2+3) · xièxie (4+5) · bú kèqi (2+4+5)',
            gloss: 'Rà nhanh 3 biến điệu cửa miệng trước ngày kiểm tra tổng hợp',
            speakText: '你好，谢谢你，不客气！',
            practiceChar: '谢',
          },
        ],
        visualId: 'tone-pair-matrix-visual',
        visualCaption: 'Mục tiêu phủ xanh ≥ 12/16 ô trên Ma trận 16 Cặp Thanh trước cột mốc Ngày 30.',
      },
    ],
    theoryCheck: [
      {
        id: 'd29-qc1',
        question: 'Nếu bạn chỉ có 10 phút rảnh để ôn tập hôm nay, chiến lược nào tạo ra tiến bộ lớn nhất?',
        options: [
          'Ôn lại những chữ và cặp thanh mình đã đạt 95% cho vui',
          'Mở Phân Tích & Tối Ưu, xử lý đúng 1 lỗi lặp lại nhiều nhất hoặc cặp thanh dưới 75%',
          'Học nhồi thêm 50 từ vựng mới trên Anki',
        ],
        correctIndex: 1,
        explanation:
          'Luyện tập có chủ đích (Deliberate Practice) tập trung thẳng vào điểm nghẽn yếu nhất mang lại hiệu quả cao gấp nhiều lần việc ôn dàn trải.',
      },
      {
        id: 'd29-qc2',
        question: 'Tại sao việc in 1 tờ giấy 米字格 từ danh sách chữ Anki hay quên lại cực kỳ hiệu quả?',
        options: [
          'Giúp vận động tay thật kết hợp thị giác, khóa chặt cấu trúc bộ thủ mà flashcard chỉ nhìn lướt dễ quên',
          'Chỉ để trang trí bàn học',
          'Thay thế hoàn toàn việc luyện nghe và phát âm',
        ],
        correctIndex: 0,
        explanation:
          'Viết tay trên ô 米字格 buộc não phải tái hiện vị trí từng bộ thủ và thứ tự nét — lấp đúng khoảng trống của thẻ flashcard.',
      },
    ],
    practiceIntro:
      'Hôm nay là ngày dọn sạch điểm yếu! Hãy kéo xanh thêm các ô Ma trận Cặp Thanh, làm 1 vòng nghe phản xạ nhanh và tạo ngay 1 tờ giấy luyện viết A4 từ chính bộ chữ Anki của bạn.',
    tasks: [
      {
        id: 'd29-t1',
        title: 'Phủ xanh tối thiểu 12/16 ô trên Ma trận 16 Cặp Thanh',
        detail: 'Ưu tiên các ô còn trống hoặc dưới 80%, đặc biệt là hàng T2/T3 và T4-T4.',
        passCriteria: 'Phủ xanh thêm các ô yếu (hướng tới ≥ 12/16 ô ≥ 80%)',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 9,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd29-t2',
        title: 'Ôn tổng hợp tai nghe: Nhận diện thanh điệu & cặp âm khó',
        detail: 'Hoàn thành 1 vòng luyện nghe nhanh trong Phòng Luyện Tai Nghe để khóa phản xạ tai.',
        passCriteria: 'Đạt ≥ 80% trong 1 lượt Nghe Nhận Thanh Điệu',
        targetTab: 'listening',
        targetSubTab: 'tones',
        durationMin: 8,
        skillTag: 'Luyện nghe',
      },
      {
        id: 'd29-t3',
        title: 'Tạo & In 1 tờ giấy 米字格 tùy chỉnh từ Hàng Đợi Anki của bạn',
        detail: 'Mở Trình Tạo Giấy Luyện Viết A4, nạp Hàng Đợi Anki hoặc dán 8–12 chữ khó nhất để xuất PDF.',
        passCriteria: 'Tạo xong bản xem trước tờ giấy 米字格 cá nhân & lưu PDF/In',
        targetTab: 'resources',
        targetSubTab: 'worksheets',
        targetResourceId: 'ws-anki-custom',
        durationMin: 8,
        skillTag: 'Tài nguyên',
      },
    ],
    tipForViet:
      'Hãy bấm sang tab Phân Tích & Tối Ưu ngay sau buổi hôm nay để xem biểu đồ 5 kỹ năng của bạn đã nở rộng như thế nào sau 4 tuần bền bỉ!',
    ankiPairingNote:
      'Gợi ý giữ nhịp lâu dài sau Ngày 30: Anki (10–15 phút ôn từ đều đặn) + Hán Ngữ Studio (10–15 phút luyện thanh điệu %, viết Freehand chữ khó & hội thoại).',
  },

  // ==================== NGÀY 30 (CỘT MỐC TỐT NGHIỆP) ====================
  {
    day: 30,
    week: 4,
    title: 'Cột Mốc Tốt Nghiệp 30 Ngày — Sát Hạch Toàn Diện 5 Kỹ Năng & Kế Hoạch HSK 2–3',
    subtitle: 'Kiểm chứng năng lực thực chiến trên cả 5 phòng luyện và thiết lập nhịp tự học bền vững',
    estimatedMin: 30,
    focusPillars: ['Viết nét %', 'Thanh điệu %', 'Ngữ pháp', 'Luyện nghe', 'Hội thoại'],
    learningOutcomes: [
      'Hoàn thành trọn vẹn bài sát hạch thực chiến 5 kỹ năng: Viết Freehand ≥ 85%, Cặp Thanh ≥ 80%, Tai Nghe ≥ 80%, Ngữ Pháp & Đóng Vai Hội Thoại.',
      'Nắm rõ bản đồ phát triển lên HSK 2–3 (nghe comprehensible input, mở rộng Anki, duy trì kỹ năng chủ động 20–30 phút/ngày).',
      'Sao lưu an toàn trọn bộ tiến trình và dấu triện 30 ngày lên Tài khoản Cloud Sync hoặc file JSON.',
    ],
    theorySections: [
      {
        id: 'd30-sec1',
        title: '1. Nhìn lại thành quả 30 ngày & Kế hoạch bứt tốc HSK 2 → HSK 3',
        badge: 'Tốt nghiệp 0 → HSK 1–2',
        summary:
          'Chỉ trong 30 ngày không học vẹt, bạn đã dựng trọn bộ móng vững chắc nhất của tiếng Trung: đọc chuẩn toàn bộ Pinyin + biến điệu, viết đúng 8 nét & 7 bút thuận, hiểu 45 bộ thủ, nắm 26 khung ngữ pháp và gõ/nói 12 tình huống sinh tồn!',
        bullets: [
          'Nhịp duy trì vàng 25–30 phút/ngày sau Ngày 30: (1) 12 phút Anki SRS HSK 2 (~10 thẻ mới/ngày); (2) 5 phút Kèm Anki viết Freehand 3 chữ khó; (3) 8 phút Nghe Slow Mandarin / Shadowing; (4) 5 phút vá điểm yếu theo Radar Phân Tích.',
          'Đừng bao giờ để kỹ năng chủ động (nói & viết) rơi mất khi sang HSK 2: mỗi tuần giữ ít nhất 2 buổi chấm thanh điệu % và 1 tờ giấy luyện viết 米字格.',
          'Bắt đầu đọc truyện ngắn phân cấp (Graded Readers HSK 1–2) và nhắn tin tập gõ Pinyin hằng ngày.',
        ],
        table: {
          headers: ['Kỹ năng', 'Chuẩn tốt nghiệp Ngày 30', 'Mục tiêu 60 ngày tiếp theo (HSK 2–3)'],
          rows: [
            ['Phát âm & Thanh %', '≥ 80% trên 4 hàng cặp thanh & thuộc biến điệu', 'Phủ xanh 16/16 ô cặp thanh & nhại tốc độ tự nhiên'],
            ['Viết chữ Hán %', 'Freehand ≥ 85% chữ mẫu, thuộc 7 bút thuận & 45 bộ thủ', 'Viết Freehand thuần thục 150–250 chữ cốt lõi từ Anki'],
            ['Ngữ pháp', 'Nắm vững 26 công thức nền tảng không mắc bẫy Việt', 'Ghép đoạn 4–5 câu liên tiếp bằng liên từ & bổ ngữ'],
            ['Tai nghe & Hội thoại', '≥ 80% 10 cặp âm & đóng vai trôi chảy 12 tình huống', 'Nghe hiểu Slow Mandarin 5–10 phút không phụ đề Việt'],
          ],
        },
        examples: [
          {
            hanzi: '我学了三十天汉语，现在会说也会写！',
            pinyin: 'Wǒ xué le sānshí tiān Hànyǔ, xiànzài huì shuō yě huì xiě!',
            gloss: 'Tôi đã học tiếng Hán được 30 ngày, giờ biết nói và cũng biết viết rồi!',
            speakText: '我学了三十天汉语，现在会说也会写！',
            practiceChar: '汉',
          },
          {
            hanzi: '汉语越来越有意思了！',
            pinyin: 'Hànyǔ yuèláiyuè yǒuyìsi le!',
            gloss: 'Tiếng Hán càng ngày càng thú vị rồi!',
            speakText: '汉语越来越有意思了！',
            practiceChar: '语',
          },
        ],
        visualId: 'anki-30min-cycle',
        visualCaption: 'Chu trình tự học bền vững sau tốt nghiệp 30 ngày: Anki mở rộng vốn từ + Studio giữ vững 5 kỹ năng chủ động.',
      },
      {
        id: 'd30-sec2',
        title: '2. 3 Trụ cột ngữ pháp luôn mang theo suốt hành trình học tiếng Trung',
        badge: 'Tổng kết Tư duy',
        summary:
          'Mọi cấu trúc phức tạp hơn ở HSK 3–4 sau này đều chỉ là mở rộng của 3 trục tư duy bạn đã làm chủ trong 30 ngày qua:',
        bullets: [
          'Trục 1 — Danh từ chính luôn ĐỨNG CUỐI cụm bổ nghĩa (… 的 + N) và phương vị đứng SAU vật mốc (桌子 + 上).',
          'Trục 2 — Khung ống kính STPVO: Chủ ngữ → Thời gian (Lớn→Nhỏ) → Địa điểm (在…) → Phương tiện → Động từ → Tân ngữ.',
          'Trục 3 — Hệ phủ định & thể động từ: 不 (ý chí/hiện tại/Adj) vs 没 (quá khứ/有); có 没 thì BỎ 了 nhưng GIỮ 过; có 比 thì CẤM 很!',
        ],
        examples: [
          {
            hanzi: '我每天晚上在家学习汉语。',
            pinyin: 'Wǒ měitiān wǎnshang zài jiā xuéxí Hànyǔ.',
            gloss: 'Câu chuẩn mẫu hội tụ trọn vẹn trục STPVO — nền móng vững chắc cho mọi cấp HSK',
            speakText: '我每天晚上在家学习汉语。',
            practiceChar: '学',
          },
        ],
        visualId: 'grammar-time-place-order',
        visualCaption: 'Khung STPVO tổng hợp — kim chỉ nam trật tự câu xuyên suốt từ HSK 1 đến HSK 6.',
      },
    ],
    theoryCheck: [
      {
        id: 'd30-qc1',
        question: 'Câu tổng hợp nào sau đây ĐÚNG 100% cả trật tự STPVO lẫn thể động từ?',
        options: [
          '我昨天没去学校了，因为我很病。',
          '昨天我没去学校，因为我在家休息。',
          '我学汉语每天晚上在家。',
        ],
        correctIndex: 1,
        explanation:
          '昨天我没去学校 (đặt thời gian đầu câu, phủ định quá khứ 没 đi và BỎ 了), nối 因为我在家休息 (địa điểm 在家 trước động từ 休息) chuẩn hoàn toàn!',
      },
      {
        id: 'd30-qc2',
        question: 'Sau khi tốt nghiệp 30 ngày, cách kết hợp nào giúp bạn tiến lên HSK 2–3 nhanh và bền nhất?',
        options: [
          'Bỏ hẳn nghe–nói–viết, chỉ ngồi bấm thẻ từ vựng Anki',
          'Giữ nhịp 25–30 phút/ngày: Anki mở rộng từ + Hán Ngữ Studio luyện thanh %, viết Freehand chữ khó & hội thoại',
          'Học dồn 4 tiếng vào Chủ Nhật rồi nghỉ cả tuần',
        ],
        correctIndex: 1,
        explanation:
          'Duy trì đều đặn 25–30 phút mỗi ngày kết hợp nạp từ (Anki) và đầu ra chủ động (Studio) giúp não giữ phản xạ sâu và không kiệt sức.',
      },
    ],
    practiceIntro:
      'Chào mừng đến bài Sát Hạch Tốt Nghiệp Ngày 30! Hoàn thành cả 4 thử thách thực chiến dưới đây để đóng dấu triện 達 hoàn tất trọn vẹn Lộ Trình 30 Ngày!',
    tasks: [
      {
        id: 'd30-t1',
        title: 'Sát hạch Viết Freehand ≥ 85%: viết 3 chữ tổng hợp (汉 语 学)',
        detail: 'Chế độ "4. Tự viết %" không gợi ý nét mờ — chạm mốc đóng triện 良 (≥ 85%) hoặc 優 (≥ 90%)!',
        passCriteria: 'Đạt ≥ 85% ở chế độ Tự viết % cho chữ 汉 (và 语 / 学)',
        targetTab: 'writing',
        targetSubTab: 'practice',
        targetChar: '汉',
        durationMin: 8,
        skillTag: 'Viết nét %',
      },
      {
        id: 'd30-t2',
        title: 'Sát hạch Thanh Điệu ≥ 80%: chấm % 4 cặp thanh đại diện (T1–T4)',
        detail: 'Ghi âm 4 cặp thanh bất kỳ đại diện 4 hàng trên Ma trận 16 Cặp Thanh đạt ≥ 80%.',
        passCriteria: 'Đạt ≥ 80% trên 4 cặp thanh đại diện',
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        durationMin: 7,
        skillTag: 'Thanh điệu %',
      },
      {
        id: 'd30-t3',
        title: 'Sát hạch Tai Nghe 10 cặp âm tối thiểu đạt ≥ 80%',
        detail: 'Hoàn thành 1 lượt tổng kiểm tra 10 Cặp Âm Dễ Nhầm đạt ≥ 80%.',
        passCriteria: 'Đạt ≥ 80% trên 1 lượt 10 Cặp Âm Dễ Nhầm',
        targetTab: 'listening',
        targetSubTab: 'pairs',
        durationMin: 7,
        skillTag: 'Luyện nghe',
      },
      {
        id: 'd30-t4',
        title: 'Sát hạch Đóng Vai Hội Thoại Shadowing hoàn chỉnh',
        detail: 'Chọn 1 tình huống yêu thích trong 12 Hội Thoại Mini (gợi ý #7, #8 hoặc #12) và đóng vai trôi chảy cả đoạn!',
        passCriteria: 'Hoàn thành đóng vai trọn vẹn 1 hội thoại tổng hợp',
        targetTab: 'practice',
        targetSubTab: 'dialogue',
        durationMin: 8,
        skillTag: 'Hội thoại',
      },
    ],
    tipForViet:
      'Xin chúc mừng cột mốc 30 ngày! Hãy mở Tài Khoản / Cài Đặt để Đồng bộ Đám mây GitHub Gist hoặc tải file sao lưu JSON lưu giữ trọn bộ dấu triện tốt nghiệp của bạn.',
    ankiPairingNote:
      'Bạn đã sẵn sàng mở bộ thẻ Anki HSK 2! Cứ tiếp tục dùng nút "Kèm Anki" bất cứ khi nào gặp chữ Hán mới muốn tách nét và chấm điểm %.',
  },
];
