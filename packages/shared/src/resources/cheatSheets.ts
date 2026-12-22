import type { CheatSheetDoc } from './types.js';

/**
 * 6 Authoritative, Print-Ready Reference Cheat Sheets for Vietnamese Beginners (0 → HSK 1–2).
 * Zero vocabulary flashcard decks — 100% structured rules, articulation, radicals, grammar & IME mechanics.
 */
export const CHEAT_SHEETS: readonly CheatSheetDoc[] = [
  // ==================== 1. PINYIN ====================
  {
    id: 'cs-pinyin',
    title: 'Bảng Tóm Tắt Pinyin 21 Thanh Mẫu + 36 Vận Mẫu & Bẫy Người Việt',
    shortTitle: 'Bảng Pinyin & Bẫy VN',
    subtitle: 'Toàn bộ 21 phụ âm đầu, 36 vần, 5 quy tắc chính tả cốt lõi và điểm dễ nhầm nhất cho người Việt',
    category: 'pronunciation',
    badge: '21 Âm đầu · 36 Vần',
    readTimeMin: 4,
    keywords: ['pinyin', 'thanh mẫu', 'vận mẫu', 'bật hơi', 'zh ch sh', 'j q x', 'ü', 'n ng'],
    sections: [
      {
        id: 'py-initials',
        heading: '1. 21 Thanh Mẫu (Phụ Âm Đầu) theo 6 Nhóm Khẩu Hình',
        summary:
          'Tiếng Trung không phân biệt hữu thanh/vô thanh kiểu tiếng Việt mà phân biệt KHÔNG bật hơi vs BẬT HƠI mạnh (thổi rung tờ giấy).',
        table: {
          headers: ['Nhóm khẩu hình', 'Thanh mẫu', 'Mốc so sánh tiếng Việt', 'Bẫy cần tránh'],
          rows: [
            ['1. Âm môi', 'b  p  m  f', 'b ≈ p nhẹ; p ≈ p bật hơi mạnh; m ≈ m; f ≈ ph', 'b KHÔNG rung cổ như "b" Việt'],
            ['2. Đầu lưỡi giữa', 'd  t  n  l', 'd ≈ t Việt; t ≈ th bật gió mạnh; n ≈ n; l ≈ l', 'd KHÔNG đọc là "đ" hay "d" Việt'],
            ['3. Gốc lưỡi', 'g  k  h', 'g ≈ c/k không bật hơi; k ≈ kh bật mạnh; h ≈ h xát cổ', 'g KHÔNG đọc thành "g" rung cổ'],
            ['4. Mặt lưỡi', 'j  q  x', 'j ≈ ch nhẹ cười môi; q ≈ ch bật gió mạnh; x ≈ x nhẹ', 'j q x + u luôn đọc là ü (chu môi)'],
            ['5. Đầu lưỡi trước', 'z  c  s', 'Đầu lưỡi thẳng sau răng cửa: z ≈ ch/tr nhẹ; c bật mạnh; s ≈ x', 'Đọc thẳng lưỡi, KHÔNG uốn lưỡi'],
            ['6. Đầu lưỡi sau (uốn)', 'zh  ch  sh  r', 'Uốn đầu lưỡi lên vòm cứng: zh không bật; ch bật gió; sh ≈ s nặng; r ≈ r rung nhẹ', 'zh/ch/sh + i đọc vần lưỡi ("ư" ngắn)'],
          ],
        },
        trapNote:
          'Mẹo kiểm tra bật hơi: đặt lòng bàn tay cách miệng 3 cm. Khi đọc b, d, g, j, z, zh hầu như không có gió; khi đọc p, t, k, q, c, ch phải thấy luồng gió đập rõ vào tay.',
        practiceTarget: {
          label: 'Mở Bảng Pinyin & Sơ Đồ Lưỡi',
          tab: 'pronunciation',
          subTab: 'pinyin',
        },
      },
      {
        id: 'py-finals',
        heading: '2. 36 Vận Mẫu (6 Đơn · 13 Kép · 16 Mũi · 1 Đặc Biệt er)',
        table: {
          headers: ['Nhóm vận mẫu', 'Danh sách đầy đủ', 'Lưu ý phát âm cho người Việt'],
          rows: [
            ['6 Nguyên âm đơn', 'a, o, e, i, u, ü', 'e đọc gần "ưa/ơ" mở họng; ü tròn môi như "u" nhưng giữ lưỡi ở vị trí "i".'],
            ['Vần kép cơ bản', 'ai, ei, ao, ou', 'ao tròn môi về cuối; ou trượt từ ô → u (gần "âu" gọn).'],
            ['Vần đệm i-', 'ia, ie, iao, iou (iu)', 'ie đọc như "ia/iê" nhẹ; iu là viết tắt của iou (có âm ơ ẩn giữa).'],
            ['Vần đệm u-', 'ua, uo, uai, uei (ui)', 'uo giữ tròn môi (không đọc bẹt thành ô); ui viết tắt của uei.'],
            ['Vần đệm ü-', 'üe', 'Chu môi ở ü rồi mở nhẹ sang ê (xuě, yuè, nüè).'],
            ['Âm mũi trước (-n)', 'an, en, in, ian, uan, uen (un), üan, ün', 'Kết thúc đầu lưỡi chạm lợi trên; ian đọc gần "iên" (không phải "ian").'],
            ['Âm mũi sau (-ng)', 'ang, eng, ing, ong, iang, uang, ueng, iong', 'Kết thúc mở nhẹ miệng, cuống lưỡi nâng vang sâu trong khoang mũi.'],
            ['Vần uốn lưỡi', 'er', 'Đứng độc lập (二 èr, 儿子 érzi) hoặc hóa âm cuối (哪儿 nǎr).'],
          ],
        },
      },
      {
        id: 'py-spelling',
        heading: '3. 5 Quy Tắc Chính Tả Pinyin Bắt Buộc Nhớ',
        bullets: [
          '1. Quy tắc bỏ chấm ü: Sau j, q, x, y luôn bỏ 2 dấu chấm (ju, qu, xu, yu, jue, que, xue, yue, juan, quan, xuan, yuan) nhưng VẪN đọc âm ü! Sau n, l phải giữ dấu chấm (nǚ, lǜ) để phân biệt với nu, lu.',
          '2. Quy tắc viết tắt giữa vần: iou → iu (liù), uei → ui (duì), uen → un (chūn). Khi ghép thanh mẫu, 3 vần này lược âm giữa khi viết nhưng vẫn nghe nhẹ âm giữa lúc đọc.',
          '3. Âm tiết mở đầu bằng i / u / ü (không thanh mẫu): i → y (ya, ye, yi, yin, ying); u → w (wa, wo, wu, wan); ü → yu (yu, yue, yuan, yun).',
          '4. Vị trí đặt dấu thanh điệu (Thứ tự ưu tiên a → o → e → i/u/ü): luôn đặt trên a trước, không có a đặt trên o/e; riêng cặp iu / ui đặt ở chữ cái ĐỨNG SAU (liù, duì).',
          '5. Dấu phân tách âm tiết (\'): dùng khi âm tiết sau bắt đầu bằng a, o, e để tránh nhầm ranh giới — ví dụ: xī\'ān (Tây An) ≠ xiān (trước), nǚ\'ér (con gái).',
        ],
        practiceTarget: {
          label: 'Luyện nghe 10 cặp âm bẫy',
          tab: 'listening',
          subTab: 'pairs',
        },
      },
    ],
  },

  // ==================== 2. TONES & SANDHI ====================
  {
    id: 'cs-sandhi',
    title: 'Cẩm Nang 4+1 Thanh Điệu & Toàn Bộ Quy Tắc Biến Điệu',
    shortTitle: '4+1 Thanh & Biến Điệu',
    subtitle: 'Hệ cao độ Chao 1–5, Bán Thanh 3 và trọn bộ quy tắc biến điệu 3+3, 一 (yī), 不 (bù)',
    category: 'pronunciation',
    badge: 'Chao 1–5 · Sandhi',
    readTimeMin: 3,
    keywords: ['thanh điệu', 'biến điệu', 'sandhi', 'bán thanh 3', 'yī', 'bù', '3+3', 'chao'],
    sections: [
      {
        id: 'sd-tones',
        heading: '1. Hệ Thống 4+1 Thanh Điệu (Thang Cao Độ Chao 1–5)',
        table: {
          headers: ['Thanh', 'Ký hiệu', 'Mã Chao', 'Đường cao độ', 'Ví dụ', 'Mẹo cho người Việt'],
          rows: [
            ['Thanh 1', 'mā', '55', 'Cao & phẳng đều', '妈 (mẹ)', 'Cao hơn thanh ngang Việt, giữ thẳng tắp tới cuối âm.'],
            ['Thanh 2', 'má', '35', 'Đi lên mượt từ giữa', '麻 (tê)', 'Như dấu sắc hỏi nhẹ nhàng, đi lên đều không gắt.'],
            ['Thanh 3', 'mǎ', '214 / 21', 'Trầm xuống đáy thấp', '马 (ngựa)', 'Trọng tâm là ĐỘ TRẦM (21), chỉ kéo lên 4 khi đứng cuối câu.'],
            ['Thanh 4', 'mà', '51', 'Rơi dứt khoát từ đỉnh', '骂 (mắng)', 'Gọn, mạnh, nhanh; KHÔNG kéo lê dài như dấu huyền.'],
            ['Thanh nhẹ', 'ma', 'Ngắn', 'Nhẹ, ngắn, không nhấn', '吗 (trợ từ)', 'Dựa cao độ theo âm trước; đọc nhẹ khoảng 50% độ dài.'],
          ],
        },
        practiceTarget: {
          label: 'Chấm thanh điệu % bằng Micro',
          tab: 'pronunciation',
          subTab: 'tones',
        },
      },
      {
        id: 'sd-33',
        heading: '2. Biến Điệu Thanh 3 (3 + 3 → 2 + 3) & Bán Thanh 3 (21)',
        bullets: [
          'Quy tắc 3 + 3 → 2 + 3: Hai thanh 3 đứng sát nhau, âm đầu đọc như Thanh 2 (35), âm sau giữ Thanh 3. Ví dụ: 你好 (nǐ hǎo → ní hǎo), 可以 (kěyǐ → kéyǐ), 很早 (hěn zǎo → hén zǎo).',
          'Chuỗi 3 thanh ba (3 + 3 + 3): Chia nhịp theo cụm nghĩa (2+1 hoặc 1+2). Ví dụ: 我很好 → wǒ hén hǎo (hoặc wó hén hǎo); 展览馆 (zhǎnlǎn + guǎn) → zhánlán guǎn.',
          'Bán Thanh 3 (Quy tắc quan trọng nhất để nói tự nhiên!): Khi thanh 3 đứng TRƯỚC thanh 1, thanh 2, thanh 4 hoặc thanh nhẹ, CHỈ đọc nửa đầu trầm thấp (21) rồi nối thẳng sang âm sau — không hất đuôi lên! Ví dụ: 老师 (lǎoshī), 北京 (Běijīng), 很好吃 (hěn hǎochī).',
        ],
        trapNote:
          'Pinyin viết trên sách và Anki luôn giữ nguyên dấu gốc (nǐ hǎo), KHÔNG viết đổi thành ní hǎo. Người học phải tự biến điệu trong miệng khi đọc!',
      },
      {
        id: 'sd-yi-bu',
        heading: '3. Biến Điệu Bắt Buộc Của 不 (bù) và 一 (yī)',
        table: {
          headers: ['Chữ gốc', 'Ngữ cảnh đứng trước', 'Biến thành', 'Ví dụ thực tế'],
          rows: [
            ['不 (bù — T4)', 'Đứng một mình, cuối câu, hoặc trước T1 / T2 / T3', 'Giữ nguyên bù (T4)', '不吃 (bù chī), 不忙 (bù máng), 不好 (bù hǎo)'],
            ['不 (bù — T4)', 'Đứng TRƯỚC Thanh 4', 'Đổi thành bú (T2)', '不是 (bú shì), 不对 (bú duì), 不客气 (bú kèqi)'],
            ['不 (giữa động từ)', 'Trong câu hỏi chính phản / bổ ngữ khả năng', 'Thanh nhẹ bu', '忙不忙 (máng bu máng), 对不起 (duìbuqǐ)'],
            ['一 (yī — T1)', 'Đếm số, số thứ tự, ngày tháng, cuối từ', 'Giữ nguyên yī (T1)', '一二三 (yī èr sān), 第一 (dì-yī), 星期一'],
            ['一 (yī — T1)', 'Đứng TRƯỚC Thanh 4', 'Đổi thành yí (T2)', '一个 (yí gè), 一下 (yíxià), 一样 (yíyàng)'],
            ['一 (yī — T1)', 'Đứng TRƯỚC Thanh 1, Thanh 2, hoặc Thanh 3', 'Đổi thành yì (T4)', '一天 (yì tiān), 一年 (yì nián), 一本 (yì běn)'],
          ],
        },
        practiceTarget: {
          label: 'Mở Lab Biến Điệu Tương Tác',
          tab: 'pronunciation',
          subTab: 'pinyin',
        },
      },
    ],
  },

  // ==================== 3. 8 STROKES & 7 RULES ====================
  {
    id: 'cs-strokes',
    title: '8 Nét Cơ Bản (永字八法) & 7 Quy Tắc Bút Thuận Chuẩn',
    shortTitle: '8 Nét & 7 Bút Thuận',
    subtitle: 'Giải phẫu 8 nét thư pháp gốc trong chữ 永, 4 nét ghép phổ biến và 7 quy tắc thứ tự nét',
    category: 'writing',
    badge: '永字八法 · 7 Quy tắc',
    readTimeMin: 3,
    keywords: ['nét cơ bản', 'bút thuận', '永', 'ngang', 'sổ', 'phẩy', 'mác', 'gập', 'móc'],
    sections: [
      {
        id: 'st-basic8',
        heading: '1. 8 Nét Cơ Bản (永字八法) & 4 Nét Ghép Cốt Lõi',
        table: {
          headers: ['Nét', 'Tên Hán · Pinyin', 'Hướng bút chuẩn', 'Chữ mẫu', 'Lỗi hay gặp'],
          rows: [
            ['横', 'Ngang (héng)', 'Trái → Phải (hơi chếch lên rất nhẹ)', '一 二 三 十', 'Kéo chúc xuống hoặc viết ngược phải→trái'],
            ['竖', 'Sổ (shù)', 'Trên → Dưới thẳng trục đứng', '丨 十 中 川', 'Nghiêng vẹo trục giữa ô 米字格'],
            ['撇', 'Phẩy (piě)', 'Trên-phải → Dưới-trái (vuốt nhọn)', '丿 人 八 大', 'Kéo cứng thẳng đơ không có độ cong mềm'],
            ['捺', 'Mác (nà)', 'Trên-trái → Dưới-phải (nặng chân, kéo ngang)', '人 八 大 天', 'Bỏ qua chân ngang cuối nét'],
            ['点', 'Chấm (diǎn)', 'Nhấn chéo ngắn xuống phải như giọt nước', '丶 永 太 六', 'Chấm tròn 1 chấm tại chỗ thay vì kéo nhẹ'],
            ['提', 'Hất (tí)', 'Dưới-trái → Trên-phải (nhanh, nhọn đầu)', '汉 打 找 永', 'Viết ngược từ trên xuống thành nét phẩy'],
            ['折', 'Gập (zhé)', 'Dừng nhẹ ở góc, chuyển hướng trong 1 nét liền', '口 日 山 女', 'Nhấc bút tách góc gập thành 2 nét rời!'],
            ['钩', 'Móc (gōu)', 'Dừng cuối thân nét rồi bật móc ngắn gọn', '亅 小 水 永', 'Kéo móc quá dài hoặc móc sai hướng'],
            ['横折', 'Ngang Gập', 'Ngang → gập sổ xuống (1 nét liền)', '口 日 田 国', 'Tách thành ngang + sổ rời (sai số nét!)'],
            ['竖弯钩', 'Sổ Cong Móc', 'Sổ → bo tròn đáy sang phải → móc thẳng lên', '儿 七 电 己', 'Gập nhọn ở đáy thay vì bo cong mượt'],
            ['横折钩', 'Ngang Gập Móc', 'Ngang → gập sổ xuống → móc lên trái', '月 门 同 问', 'Quên móc cuối hoặc gập rời'],
            ['斜钩', 'Nghiêng Móc', 'Vòng cung dài nghiêng xuống phải → móc lên', '我 找 戈 钱', 'Viết thẳng cứng làm chữ 我 mất cân đối'],
          ],
        },
        practiceTarget: {
          label: 'Tập viết 8 Nét & Chữ 永',
          tab: 'writing',
          subTab: 'strokes',
          char: '永',
        },
      },
      {
        id: 'st-rules7',
        heading: '2. 7 Quy Tắc Bút Thuận Chuẩn (Viết Đẹp & Nhận Diện Chữ Nhanh)',
        table: {
          headers: ['#', 'Quy tắc tiếng Việt', 'Khẩu quyết Hán', 'Chữ minh họa', 'Ghi chú thực chiến'],
          rows: [
            ['1', 'Ngang trước, Sổ sau', '先横后竖', '十, 干', 'Hai nét giao nhau: luôn kéo ngang 一 trước rồi sổ 丨 cắt qua.'],
            ['2', 'Phẩy trước, Mác sau', '先撇后捺', '人, 八, 大', 'Nét phẩy 丿 bên trái luôn đi trước nét mác 捺 bên phải.'],
            ['3', 'Trên trước, Dưới sau', '从上到下', '三, 立, 家', 'Xếp tầng dọc viết tuần tự từ đỉnh xuống đáy.'],
            ['4', 'Trái trước, Phải sau', '从左到右', '川, 好, 你', 'Hoàn thành trọn bộ bên trái rồi mới sang phần bên phải.'],
            ['5', 'Ngoài trước, Trong sau', '从外到内', '月, 问, 同', 'Khung bao mở 冂 / 门: dựng khung ngoài trước, điền ruột sau.'],
            ['6', 'Vào trong trước, Đóng cửa sau', '先里头后封口', '日, 回, 国', 'Khung kín 囗: dựng 3 cạnh ngoài → viết hết ruột → đóng đáy cuối!'],
            ['7', 'Giữa trước, Hai bên sau', '先中间后两边', '小, 水', 'Chữ đối xứng quanh trục đứng: kéo trục giữa trước cho cân hai bên.'],
          ],
        },
        trapNote:
          'Ngoại lệ cực hay gặp cần thuộc lòng: Bộ Sước 辶 (这, 进, 远, 过, 送) và bộ 走 (起) viết phần lõi bên trên-phải TRƯỚC, rồi mới kéo bộ 辶 / 走 đỡ bên dưới-trái sau cùng!',
        practiceTarget: {
          label: 'Làm Mini-Quiz 7 Quy Tắc Bút Thuận',
          tab: 'writing',
          subTab: 'rules',
        },
      },
    ],
  },

  // ==================== 4. 45 RADICALS ====================
  {
    id: 'cs-radicals',
    title: 'Bảng Tra Cứu 45 Bộ Thủ Siêu Cơ Bản (Hán-Việt & Vị Trí)',
    shortTitle: '45 Bộ Thủ Cốt Lõi',
    subtitle: '45 bộ thủ tần suất cao nhất giúp người Việt giải mã nghĩa & nhớ mặt chữ Hán nhanh gấp 3 lần',
    category: 'writing',
    badge: '45 Bộ thủ · 4 Nhóm',
    readTimeMin: 5,
    keywords: ['bộ thủ', 'hán việt', 'nhân đứng', 'chấm thủy', 'thảo đầu', 'mái nhà', 'sước', 'cấu tạo'],
    sections: [
      {
        id: 'rad-human',
        heading: '1. Nhóm Con Người & Cơ Thể (12 bộ thủ)',
        table: {
          headers: ['Bộ thủ', 'Biến thể', 'Hán-Việt', 'Pinyin', 'Ý nghĩa gợi nhớ', 'Vị trí', 'Ví dụ'],
          rows: [
            ['人', '亻', 'Nhân', 'rén', 'Người', '⿰ Trái', '你, 他, 们'],
            ['口', '—', 'Khẩu', 'kǒu', 'Miệng / Ăn uống / Lời nói', '⿰ Trái', '吃, 喝, 叫'],
            ['女', '—', 'Nữ', 'nǚ', 'Phụ nữ / Gia đình', '⿰ Trái', '好, 妈, 姐'],
            ['子', '—', 'Tử', 'zǐ', 'Con cái / Trẻ nhỏ', '⿱ Dưới / Phải', '字, 学, 好'],
            ['手', '扌', 'Thủ', 'shǒu', 'Bàn tay / Thao tác tay', '⿰ Trái', '打, 找, 把'],
            ['心', '忄', 'Tâm', 'xīn', 'Trái tim / Cảm xúc / Suy nghĩ', '⿱ Dưới / Trái', '思, 想, 忙'],
            ['目', '—', 'Mục', 'mù', 'Đôi mắt / Quan sát', '⿰ Trái', '看, 睡, 着'],
            ['耳', '—', 'Nhĩ', 'ěr', 'Đôi tai / Lắng nghe', '⿰ Trái', '耳, 最, 听'],
            ['足', '⻊', 'Túc', 'zú', 'Bàn chân / Bước nhảy', '⿰ Trái', '跳, 跟, 足'],
            ['言', '讠', 'Ngôn', 'yán', 'Lời nói / Ngôn ngữ', '⿰ Trái', '说, 话, 语'],
            ['页', '—', 'Hiệt', 'yè', 'Đầu / Trang giấy', '⿰ Phải', '页, 题, 面'],
            ['月', '⺼', 'Nguyệt / Nhục', 'yuè', 'Mặt trăng / Cơ thể', '⿰ Trái / Phải', '明, 朋, 脑'],
          ],
        },
        practiceTarget: {
          label: 'Mở Tab 45 Bộ Thủ & Tập Viết',
          tab: 'writing',
          subTab: 'radicals',
        },
      },
      {
        id: 'rad-nature',
        heading: '2. Nhóm Thiên Nhiên & Vũ Trụ (12 bộ thủ)',
        table: {
          headers: ['Bộ thủ', 'Biến thể', 'Hán-Việt', 'Pinyin', 'Ý nghĩa gợi nhớ', 'Vị trí', 'Ví dụ'],
          rows: [
            ['日', '—', 'Nhật', 'rì', 'Mặt trời / Ngày / Thời gian', '⿰ Trái / Trên', '明, 时, 早'],
            ['水', '氵', 'Thủy', 'shuǐ', 'Nước / Chất lỏng', '⿰ Trái', '汉, 没, 永'],
            ['火', '灬', 'Hỏa', 'huǒ', 'Lửa / Nhiệt độ', '⿱ Dưới / Trái', '热, 点, 然'],
            ['木', '—', 'Mộc', 'mù', 'Cây cối / Đồ gỗ', '⿰ Trái / Dưới', '本, 果, 校'],
            ['土', '—', 'Thổ', 'tǔ', 'Đất đai / Nơi chốn', '⿰ Trái / Dưới', '在, 坐, 块'],
            ['山', '—', 'Sơn', 'shān', 'Ngọn núi', '⿱ Trên / Trái', '山, 出, 岁'],
            ['石', '—', 'Thạch', 'shí', 'Đá / Sườn núi', '⿰ Trái', '石, 破, 碗'],
            ['雨', '⻗', 'Vũ', 'yǔ', 'Mưa / Thời tiết', '⿱ Trên', '雪, 零, 电'],
            ['金', '钅', 'Kim', 'jīn', 'Kim loại / Tiền tệ', '⿰ Trái', '钱, 金, 钟'],
            ['艹', '草', 'Thảo', 'cǎo', 'Cỏ cây / Rau hoa', '⿱ Trên', '茶, 菜, 花'],
            ['竹', '⺮', 'Trúc', 'zhú', 'Tre trúc / Đồ viết', '⿱ Trên', '笑, 笔, 等'],
            ['田', '—', 'Điền', 'tián', 'Ruộng đồng / Mảnh đất', '⿱ Trên', '男, 思, 累'],
          ],
        },
      },
      {
        id: 'rad-life',
        heading: '3. Nhóm Đời Sống & Vật Dụng (11 bộ thủ)',
        table: {
          headers: ['Bộ thủ', 'Biến thể', 'Hán-Việt', 'Pinyin', 'Ý nghĩa gợi nhớ', 'Vị trí', 'Ví dụ'],
          rows: [
            ['宀', '—', 'Miên', 'mián', 'Mái nhà / Trong nhà', '⿱ Trên', '家, 字, 客'],
            ['广', '—', 'Nghiễm', 'guǎng', 'Mái hiên / Cửa tiệm', '⿺ Trên-Trái', '店, 广, 院'],
            ['门', '—', 'Môn', 'mén', 'Cổng hai cánh', '⿴ Bao ngoài', '问, 间, 们'],
            ['囗', '—', 'Vi', 'wéi', 'Vây quanh / Lãnh thổ', '⿴ Bao kín', '国, 回, 园'],
            ['户', '—', 'Hộ', 'hù', 'Cánh cửa / Hộ gia đình', '⿺ Trên-Trái', '所, 房, 户'],
            ['车', '—', 'Xa', 'chē', 'Xe cộ / Vận chuyển', '⿰ Trái', '车, 辆, 轻'],
            ['食', '饣', 'Thực', 'shí', 'Thức ăn / Bữa cơm', '⿰ Trái', '饭, 馆, 饿'],
            ['衣', '衤', 'Y', 'yī', 'Quần áo / Vải vóc', '⿰ Trái', '被, 衬, 穿'],
            ['贝', '—', 'Bối', 'bèi', 'Vỏ sò / Tiền bạc / Giá trị', '⿱ Dưới / Trái', '贵, 买, 卖'],
            ['纟', '糸', 'Mịch', 'mì', 'Sợi tơ / Màu sắc / Liên kết', '⿰ Trái', '红, 绿, 给'],
            ['玉', '王', 'Ngọc / Vương', 'yù', 'Ngọc quý / Báu vật', '⿰ Trái', '王, 玩, 现'],
          ],
        },
      },
      {
        id: 'rad-action',
        heading: '4. Nhóm Hành Động & Công Cụ (10 bộ thủ)',
        table: {
          headers: ['Bộ thủ', 'Biến thể', 'Hán-Việt', 'Pinyin', 'Ý nghĩa gợi nhớ', 'Vị trí', 'Ví dụ'],
          rows: [
            ['辶', '—', 'Sước', 'chuò', 'Bước đi / Đường xá / Khoảng cách', '⿺ Dưới-Trái', '这, 进, 远'],
            ['走', '—', 'Tẩu', 'zǒu', 'Đi bộ / Chạy / Rời đi', '⿺ Dưới-Trái', '起, 越, 走'],
            ['彳', '—', 'Xích', 'chì', 'Bước chân nhỏ / Hành trình', '⿰ Trái', '很, 得, 后'],
            ['刀', '刂', 'Đao', 'dāo', 'Con dao / Chia cắt', '⿰ Phải', '分, 前, 别'],
            ['力', '—', 'Lực', 'lì', 'Sức mạnh / Lao động', '⿱ Dưới / Phải', '力, 男, 为'],
            ['立', '—', 'Lập', 'lì', 'Đứng vững / Thiết lập', '⿱ Trên / Trái', '立, 音, 新'],
            ['见', '—', 'Kiến', 'jiàn', 'Nhìn thấy / Gặp gỡ', '⿱ Dưới / Phải', '见, 觉, 现'],
            ['寸', '—', 'Thốn', 'cùn', 'Bàn tay đo / Phép tắc', '⿰ Phải / Dưới', '对, 时, 过'],
            ['戈', '—', 'Qua', 'gē', 'Cây kích / Vũ khí cổ', '⿰ Phải', '我, 找, 或'],
            ['欠', '—', 'Khiếm', 'qiàn', 'Há miệng / Thổi hơi / Ca hát', '⿰ Phải', '欢, 歌, 吹'],
          ],
        },
        trapNote:
          'Đừng nhầm bộ 衤 (Y — quần áo, có 2 nét chấm/phẩy ở phải) với bộ 礻 (Thị — lễ nghi, chỉ có 1 nét chấm phải như trong 祝, 视)!',
      },
    ],
  },

  // ==================== 5. 26 GRAMMAR FORMULAS ====================
  {
    id: 'cs-grammar',
    title: '26 Công Thức Ngữ Pháp Siêu Cơ Bản — Đối Chiếu Bẫy Việt ↔ Trung',
    shortTitle: '26 Công Thức Ngữ Pháp',
    subtitle: 'Trọn bộ 26 cấu trúc Cấp 1–4 (g01–g26) kèm ví dụ chuẩn và lỗi dịch ngược người Việt hay mắc nhất',
    category: 'grammar',
    badge: '26 Bài · 4 Cấp độ',
    readTimeMin: 6,
    keywords: ['ngữ pháp', 'công thức', 'bẫy dịch', 'svo', 'stpvo', '的', '了', '过', '得', '比', '不 vs 没'],
    sections: [
      {
        id: 'gr-l1',
        heading: 'Cấp 1 (g01–g07): Nền Tảng Câu Cơ Bản',
        table: {
          headers: ['Mã', 'Công thức cốt lõi', 'Câu mẫu chuẩn', 'Bẫy người Việt hay mắc'],
          rows: [
            ['g01', 'S + V + O (们 chỉ cho người)', '我们喝茶。', 'Gắn 们 sau vật (*饭们) hoặc đảo V sau O'],
            ['g02', 'A + 是 / 不是 + Danh từ B', '我是越南人。', 'Đặt 是 trước tính từ (*我是很忙)'],
            ['g03', 'S + 很 / 不 + Tính từ', '今天天气很热。', 'Dùng 是 nối tính từ hoặc bỏ 很 vô cớ'],
            ['g04', '[Bổ nghĩa] + 的 + [Danh từ chính]', '我的汉语书', 'Dịch xuôi kiểu Việt (*书的我 / *茶的热)'],
            ['g05', 'Số / 这 / 那 + Lượng từ + N', '一本书 · 两杯茶', 'Quên lượng từ (*一书 / *这朋友)'],
            ['g06', 'S + 有 / 没有 + O', '我没有时间。', 'Nói *不有 thay vì 没有!'],
            ['g07', '两 + Lượng từ  vs  二 (đếm số)', '两个人 · 十二号', 'Dùng 二 trước lượng từ (*二个人)'],
          ],
        },
        practiceTarget: {
          label: 'Mở Phòng Ngữ Pháp Cấp 1',
          tab: 'grammar',
          lessonId: 'g01',
        },
      },
      {
        id: 'gr-l2',
        heading: 'Cấp 2 (g08–g13): Câu Hỏi & Phủ Định',
        table: {
          headers: ['Mã', 'Công thức cốt lõi', 'Câu mẫu chuẩn', 'Bẫy người Việt hay mắc'],
          rows: [
            ['g08', 'Câu trần thuật + 吗？ / N + 呢？', '你是学生吗？你呢？', 'Thừa 吗 trong câu đã có từ hỏi 什么/谁'],
            ['g09', 'S + V 不 V / Adj 不 Adj？', '你忙不忙？', 'Thêm 吗 sau V不V (*你忙不忙吗？)'],
            ['g10', '什么 / 谁 / 哪 / 哪儿 (đứng tại chỗ)', '你叫什么名字？', 'Đảo từ hỏi lên đầu câu như tiếng Anh'],
            ['g11', '几 + Lượng từ (<10) vs 多少', '你家有几口人？多少钱？', 'Bỏ lượng từ sau 几 (*几人)'],
            ['g12', '不 (ý chí/hiện tại/Adj) vs 没 (quá khứ/有)', '昨天我没去。我不喝茶。', 'Dùng 不 cho quá khứ khách quan (*昨天我不去)'],
            ['g13', 'A 还是 B？(hỏi) vs A 或者 B (trần thuật)', '你喝茶还是喝咖啡？', 'Dùng 或者 trong câu hỏi lựa chọn'],
          ],
        },
        practiceTarget: {
          label: 'Luyện Bẫy 不 vs 没 (g12)',
          tab: 'grammar',
          lessonId: 'g12',
        },
      },
      {
        id: 'gr-l3',
        heading: 'Cấp 3 (g14–g19): Thời Gian — Vị Trí — Di Chuyển',
        table: {
          headers: ['Mã', 'Công thức cốt lõi', 'Câu mẫu chuẩn', 'Bẫy người Việt hay mắc'],
          rows: [
            ['g14', 'Năm → Tháng → Ngày → Thứ → Buổi → Giờ', '十月五号晚上八点', 'Xếp Nhỏ→Lớn (*八点晚上) & nhầm Thứ Hai = 星期二!'],
            ['g15', 'S + Thời gian + V + O', '我晚上七点吃饭。', 'Đặt mốc thời gian ở cuối câu như tiếng Việt'],
            ['g16', 'S + (T) + 在 + Địa điểm + V + O (STPVO)', '我在家里吃晚饭。', 'Đặt 在+nơi ở cuối câu (*我吃饭在家里)'],
            ['g17', 'Danh từ + Phương vị từ (上/下/里/旁边)', '桌子上有一本书。', 'Đặt phương vị trước danh từ (*上桌子)'],
            ['g18', '(坐/骑/开 Phương tiện) + 去/来 + Nơi + V', '我坐飞机去北京。', 'Đặt phương tiện ở cuối (*我去北京坐飞机)'],
            ['g19', 'Câu đề nghị + 吧 / 请 + V (lịch sự)', '请坐！我们走吧。', 'Quên 请 khi hỏi đường hoặc nhờ vả'],
          ],
        },
        practiceTarget: {
          label: 'Luyện Trật Tự STPVO (g16)',
          tab: 'grammar',
          lessonId: 'g16',
        },
      },
      {
        id: 'gr-l4',
        heading: 'Cấp 4 (g20–g26): Trạng Thái — Năng Nguyện — Câu Phức',
        table: {
          headers: ['Mã', 'Công thức cốt lõi', 'Câu mẫu chuẩn', 'Bẫy người Việt hay mắc'],
          rows: [
            ['g20', '想 (muốn) · 要 (cần) · 会 (kỹ năng) · 能/可以', '我会说汉语。', 'Dùng 知道 thay cho 会 khi nói kỹ năng học được'],
            ['g21', 'S + 在 / 正在 + V + O (+ 呢)', '我正在看书呢。', 'Phủ định sai thành *不正在 (đúng: 没在)'],
            ['g22', 'V + 了 (hoàn thành) / Câu + 了 (thay đổi)', '我买书了。下雨了。', 'Dùng chung 没 với 了 (*我没去了 — phải bỏ 了!)'],
            ['g23', 'S + (没) + V + 过 + O (trải nghiệm)', '我没去过中国。', 'Bỏ 过 khi phủ định bằng 没 (khác 了!)'],
            ['g24', 'S + (V+O) + V + 得 + 很 + Adj', '他说汉语说得很好。', 'Nói *他说汉语很好 thiếu trợ từ 得'],
            ['g25', 'A 比 B + Adj (+ 一点儿/多了) · A 和 B 一样', '今天比昨天冷多了。', 'Chèn 很 vào câu 比 (*他比我很高 — CẤM!)'],
            ['g26', '因为…所以… · 虽然…但是… · 先…然后…', '因为下雨，所以我没去。', 'Nhầm sắc thái hoặc đảo thứ tự 先…然后…'],
          ],
        },
        trapNote:
          '3 câu thần chú sửa 80% lỗi ngữ pháp người Việt: (1) Danh từ chính ĐỨNG CUỐI cụm 的; (2) Thời gian & Địa điểm ĐỨNG TRƯỚC Động từ (STPVO); (3) Có 没 thì BỎ 了, có 比 thì CẤM 很!',
        practiceTarget: {
          label: 'Luyện Câu So Sánh 比 (g25)',
          tab: 'grammar',
          lessonId: 'g25',
        },
      },
    ],
  },

  // ==================== 6. PINYIN IME & KEYBOARD SETUP ====================
  {
    id: 'cs-ime',
    title: 'Hướng Dẫn Gõ Pinyin IME & Cài Bàn Phím Tiếng Trung Đa Thiết Bị',
    shortTitle: 'Gõ Pinyin IME & Cài Đặt',
    subtitle: 'Quy tắc gõ v → ü, dấu tách âm \', gõ cụm siêu nhanh & cài bàn phím trên iPhone, Android, Windows, macOS',
    category: 'typing',
    badge: 'v → ü · iOS / Win / Mac',
    readTimeMin: 3,
    keywords: ['gõ pinyin', 'ime', 'bàn phím', 'v thành ü', 'iphone', 'windows', 'macos', 'android'],
    sections: [
      {
        id: 'ime-rules',
        heading: '1. 5 Quy Tắc Vàng Khi Gõ Pinyin (Không Cần Gõ Dấu Thanh!)',
        bullets: [
          '1. Gõ hoàn toàn không dấu thanh: muốn gõ 你好 chỉ cần gõ liền "nihao" rồi bấm Space (chọn ứng viên #1) hoặc bấm số 1–5.',
          '2. Phím "v" thay cho "ü": gõ "nv" → 女 (nǚ), "lv" → 绿 (lǜ), "lvxing" → 旅行 (lǚxíng). Riêng sau j, q, x, y cứ gõ "u" bình thường ("qu" → 去, "xue" → 学, "yue" → 月).',
          '3. Gõ liền cả cụm từ (đừng gõ từng chữ một!): gõ "woxihuanhecha" → IME tự ghép chính xác 我喜欢喝茶, tiết kiệm 70% thời gian chọn chữ.',
          '4. Dùng dấu nháy đơn (\') để tách âm tiết dễ nhầm: gõ "xi\'an" → 西安 (Tây An), "nv\'er" → 女儿 (con gái), "fangan" vs "fan\'an".',
          '5. Mẹo gõ tắt chữ cái đầu (Initial Shorthand): nhiều bộ gõ hiểu "nh" → 你好, "xx" → 谢谢, "zgm" → 中国梦, "jt" → 今天.',
        ],
        practiceTarget: {
          label: 'Thực hành trên Bộ Gõ IME Giả Lập',
          tab: 'practice',
          subTab: 'typing',
        },
      },
      {
        id: 'ime-setup',
        heading: '2. Cách Cài Bàn Phím Tiếng Trung Giản Thể (Pinyin) Trong 30 Giây',
        table: {
          headers: ['Thiết bị / Hệ điều hành', 'Đường dẫn cài đặt chuẩn', 'Phím tắt chuyển ngôn ngữ'],
          rows: [
            ['iPhone / iPad (iOS)', 'Cài đặt → Cài đặt chung → Bàn phím → Bàn phím → Thêm bàn phím mới → Tiếng Trung (Giản thể) → Pinyin - QWERTY', 'Chạm biểu tượng Quả cầu ở góc dưới trái'],
            ['Android (Gboard)', 'Cài đặt → Hệ thống → Ngôn ngữ & nhập liệu → Gboard → Ngôn ngữ → Thêm bàn phím → Tiếng Trung (Giản thể) → Bính âm (Pinyin)', 'Chạm nút Quả cầu hoặc giữ phím Space'],
            ['Windows 10 / 11', 'Settings → Time & language → Language & region → Add a language → Chinese (Simplified, China) [Microsoft Pinyin]', 'Win + Space (hoặc Shift để đổi nhanh Trung/Anh)'],
            ['macOS (MacBook)', 'System Settings → Keyboard → Text Input → Input Sources → Edit → Bấm "+" → Chinese, Simplified → Pinyin - Simplified', 'Fn / Globe hoặc Control + Space (Caps Lock đổi Anh/Trung)'],
          ],
        },
        trapNote:
          'Luôn chọn "Chinese (Simplified) — Pinyin QWERTY" (Giản thể), tránh chọn nhầm "Traditional" (Phồn thể), "Wubi" hay "Stroke" khiến bạn không gõ được theo âm Pinyin!',
      },
      {
        id: 'ime-punctuation',
        heading: '3. Phím Gõ Dấu Câu Chuẩn Tiếng Trung (Full-width)',
        table: {
          headers: ['Phím trên bàn phím', 'Ký tự tiếng Trung xuất ra', 'Công dụng'],
          rows: [
            ['.', '。', 'Dấu chấm hết câu (vòng tròn nhỏ)'],
            [',', '，', 'Dấu phẩy ngắt vế'],
            ['\\ hoặc /', '、', 'Dấu đốn liệt kê danh từ (爸爸、妈妈和我)'],
            ['?', '？', 'Dấu hỏi chấm'],
            ['< và >', '《 》', 'Ngoặc tên sách, tên phim (《汉语教程》)'],
          ],
        },
      },
    ],
  },
] as const;

export function getCheatSheetById(id: string): CheatSheetDoc | undefined {
  return CHEAT_SHEETS.find((sheet) => sheet.id === id);
}

/**
 * Generates clean, well-structured GitHub-Flavored Markdown for 1-click `.md` export.
 */
export function cheatSheetToMarkdown(sheet: CheatSheetDoc): string {
  const lines: string[] = [];
  lines.push(`# ${sheet.title}`);
  lines.push('');
  lines.push(`> ${sheet.subtitle}`);
  lines.push(`> *Nguồn: Hán Ngữ Studio · 0 → HSK 1–2 · ${sheet.badge}*`);
  lines.push('');

  for (const section of sheet.sections) {
    lines.push(`## ${section.heading}`);
    lines.push('');
    if (section.summary) {
      lines.push(section.summary);
      lines.push('');
    }
    if (section.bullets && section.bullets.length > 0) {
      for (const bullet of section.bullets) {
        lines.push(`- ${bullet}`);
      }
      lines.push('');
    }
    if (section.table) {
      const headers = section.table.headers.map((h) => h.replace(/\|/g, '\\|'));
      lines.push(`| ${headers.join(' | ')} |`);
      lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
      for (const row of section.table.rows) {
        const escaped = row.map((cell) => cell.replace(/\|/g, '\\|'));
        lines.push(`| ${escaped.join(' | ')} |`);
      }
      lines.push('');
    }
    if (section.trapNote) {
      lines.push(`> **Bẫy người Việt cần nhớ:** ${section.trapNote}`);
      lines.push('');
    }
  }

  return `${lines.join('\n').trim()}\n`;
}
