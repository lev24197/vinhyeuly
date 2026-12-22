import type { CheatSheetDoc } from './types.js';

/**
 * 6 Print-Ready Reference Cheat Sheets in plain everyday Vietnamese.
 */
export const CHEAT_SHEETS: readonly CheatSheetDoc[] = [
  // ==================== 1. PRONUNCIATION / PINYIN ====================
  {
    id: 'cs-pinyin',
    title: 'Bảng Tóm Tắt 21 Âm Đầu + 36 Vần & Mẹo Đọc Cho Người Việt',
    shortTitle: 'Bảng Âm Đầu & Vần',
    subtitle: 'Cách đọc 21 âm đầu, 36 vần, 5 quy tắc viết phiên âm và những lỗi người Việt hay gặp nhất',
    category: 'pronunciation',
    badge: '21 Âm đầu · 36 Vần',
    readTimeMin: 4,
    keywords: ['phiên âm', 'âm đầu', 'vần', 'bật hơi', 'zh ch sh', 'j q x', 'ü', 'n ng'],
    sections: [
      {
        id: 'py-initials',
        heading: '1. 21 Âm Đầu Chia Theo 6 Vị Trí Miệng',
        summary:
          'Tiếng Trung phân biệt rất rõ giữa âm KHÔNG bật hơi và âm BẬT HƠI mạnh (đưa giấy trước miệng sẽ thấy giấy bay).',
        table: {
          headers: ['Vị trí miệng', 'Âm đầu', 'Mốc so sánh tiếng Việt', 'Lỗi hay gặp'],
          rows: [
            ['1. Hai môi', 'b · p · m · f', 'b ≈ p nhẹ; p ≈ p bật hơi mạnh; m ≈ m; f ≈ ph', 'b KHÔNG rung cổ như chữ "b" Việt'],
            ['2. Đầu lưỡi giữa', 'd · t · n · l', 'd ≈ t Việt; t ≈ th bật gió mạnh; n ≈ n; l ≈ l', 'd KHÔNG đọc là "đ" hay "d" Việt'],
            ['3. Cuống lưỡi', 'g · k · h', 'g ≈ c/k không bật hơi; k ≈ kh bật mạnh; h ≈ h nhẹ', 'g KHÔNG đọc thành "g" rung cổ'],
            ['4. Cười mỉm', 'j · q · x', 'j ≈ ch nhẹ cười môi; q ≈ ch bật gió mạnh; x ≈ x nhẹ', 'j q x + u luôn đọc tròn môi như ü'],
            ['5. Đầu lưỡi phẳng', 'z · c · s', 'Đầu lưỡi thẳng sau răng cửa: z nhẹ; c bật gió; s ≈ x', 'Giữ lưỡi thẳng, KHÔNG uốn lưỡi'],
            ['6. Uốn đầu lưỡi', 'zh · ch · sh · r', 'Uốn đầu lưỡi lên vòm miệng: zh nhẹ; ch bật gió; sh ≈ s nặng; r rung nhẹ', 'zh/ch/sh + i đọc gần "ư" ngắn'],
          ],
        },
        trapNote:
          'Mẹo thử bật hơi: đặt lòng bàn tay cách miệng 3 cm. Khi đọc b, d, g, j, z, zh hầu như không có gió; khi đọc p, t, k, q, c, ch sẽ thấy luồng gió đập rõ vào tay.',
        practiceTarget: {
          label: 'Mở Bảng phát âm & khẩu hình',
          tab: 'pinyin',
        },
      },
      {
        id: 'py-finals',
        heading: '2. 36 Vần Cơ Bản (Đơn · Kép · Vần Mũi · Uốn Lưỡi)',
        table: {
          headers: ['Nhóm vần', 'Danh sách đầy đủ', 'Lưu ý đọc cho người Việt'],
          rows: [
            ['6 Nguyên âm đơn', 'a, o, e, i, u, ü', 'e đọc gần "ưa/ơ" mở họng; ü chu tròn môi như "u" nhưng giữ lưỡi như "i".'],
            ['Vần kép cơ bản', 'ai, ei, ao, ou', 'ao tròn môi về cuối; ou trượt từ ô → u (gần "âu" gọn).'],
            ['Vần bắt đầu bằng i', 'ia, ie, iao, iou (iu)', 'ie đọc như "ia/iê" nhẹ; iu là cách viết gọn của iou.'],
            ['Vần bắt đầu bằng u', 'ua, uo, uai, uei (ui)', 'uo giữ tròn môi (không đọc bẹt thành ô); ui viết gọn của uei.'],
            ['Vần bắt đầu bằng ü', 'üe', 'Chu tròn môi ở ü rồi mở nhẹ sang ê (xuě, yuè, nüè).'],
            ['Vần mũi trước (-n)', 'an, en, in, ian, uan, uen (un), üan, ün', 'Kết thúc đầu lưỡi chạm lợi trên; ian đọc gần "iên".'],
            ['Vần mũi sau (-ng)', 'ang, eng, ing, ong, iang, uang, ueng, iong', 'Kết thúc mở nhẹ miệng, vang sâu trong mũi.'],
            ['Vần uốn lưỡi', 'er', 'Đứng một mình (二 èr, 儿子 érzi) hoặc uốn nhẹ cuối chữ (哪儿 nǎr).'],
          ],
        },
      },
      {
        id: 'py-spelling',
        heading: '3. 5 Quy Tắc Viết Phiên Âm Cần Nhớ',
        bullets: [
          '1. Bỏ hai dấu chấm trên ü: Sau j, q, x, y luôn bỏ 2 dấu chấm (ju, qu, xu, yu, jue, que, xue, yue) nhưng VẪN đọc tròn môi ü! Sau n, l giữ dấu chấm (nǚ, lǜ) để phân biệt với nu, lu.',
          '2. Viết gọn giữa vần: iou → iu (liù), uei → ui (duì), uen → un (chūn). Khi đọc vẫn nghe thoáng âm giữa.',
          '3. Tiếng không có âm đầu: i → y (ya, ye, yi, yin, ying); u → w (wa, wo, wu, wan); ü → yu (yu, yue, yuan, yun).',
          '4. Vị trí đặt dấu giọng (ưu tiên a → o → e → i/u/ü): luôn đặt trên a trước, không có a đặt trên o/e; riêng iu / ui đặt ở chữ ĐỨNG SAU (liù, duì).',
          '5. Dấu tách tiếng (\'): dùng khi tiếng sau mở đầu bằng a, o, e để khỏi đọc dính — ví dụ: xī\'ān (Tây An) khác xiān (trước), nǚ\'ér (con gái).',
        ],
        practiceTarget: {
          label: 'Nghe phân biệt 10 cặp âm dễ nhầm',
          tab: 'listening',
        },
      },
    ],
  },

  // ==================== 2. TONES & TONE CHANGE ====================
  {
    id: 'cs-sandhi',
    title: '4 Dấu Giọng & Quy Tắc Đổi Dấu Khi Đọc Liền',
    shortTitle: '4 Dấu Giọng & Đổi Dấu',
    subtitle: 'Cách lên xuống giọng chuẩn, nửa dấu 3 và trọn bộ quy tắc đổi dấu 3+3, 一 (yī), 不 (bù)',
    category: 'pronunciation',
    badge: '4 Dấu giọng · Đổi dấu',
    readTimeMin: 3,
    keywords: ['dấu giọng', 'thanh điệu', 'đổi dấu', 'nửa dấu 3', 'yī', 'bù', '3+3'],
    sections: [
      {
        id: 'sd-tones',
        heading: '1. 4 Dấu Giọng Chính + Giọng Nhẹ',
        table: {
          headers: ['Dấu giọng', 'Ký hiệu', 'Đường độ cao', 'Ví dụ', 'Mẹo đọc cho người Việt'],
          rows: [
            ['Thanh 1', 'mā', 'Cao & ngang đều', '妈 (mẹ)', 'Cao hơn thanh ngang Việt, giữ thẳng tắp tới cuối tiếng.'],
            ['Thanh 2', 'má', 'Đi lên mượt từ giữa', '麻 (tê)', 'Như hỏi "hả?", đi lên đều nhẹ nhàng không gắt.'],
            ['Thanh 3', 'mǎ', 'Hạ trầm rồi nhấc nhẹ', '马 (ngựa)', 'Quan trọng nhất là hạ thật trầm, chỉ nhấc nhẹ khi đứng cuối câu.'],
            ['Thanh 4', 'mà', 'Dứt mạnh từ cao xuống', '骂 (mắng)', 'Gọn, dứt khoát; KHÔNG kéo dài lê thê như dấu huyền.'],
            ['Thanh nhẹ', 'ma', 'Ngắn, nhẹ, thả lỏng', '吗 (chữ hỏi)', 'Đọc thật gọn, nhẹ khoảng một nửa độ dài tiếng bình thường.'],
          ],
        },
        practiceTarget: {
          label: 'Tập đọc 4 dấu giọng',
          tab: 'tones',
        },
      },
      {
        id: 'sd-33',
        heading: '2. Đổi Dấu Khi Hai Thanh 3 Liền Nhau & Nửa Dấu 3',
        bullets: [
          'Hai dấu 3 đi liền nhau (3 + 3 → 2 + 3): Tiếng đầu đọc thành dấu 2 (đi lên), tiếng sau giữ dấu 3. Ví dụ: 你好 (nǐ hǎo → đọc ní hǎo), 可以 (kěyǐ → đọc kéyǐ), 很早 (hěn zǎo → đọc hén zǎo).',
          'Ba dấu 3 liền nhau: Chia theo cụm ý nghĩa (2+1 hoặc 1+2). Ví dụ: 我很好 đọc wǒ hén hǎo (hoặc wó hén hǎo).',
          'Nửa dấu 3 (cực quan trọng để nói tự nhiên!): Khi dấu 3 đứng TRƯỚC dấu 1, dấu 2, dấu 4 hoặc dấu nhẹ, CHỈ hạ trầm gọn rồi nối sang tiếng sau — không hất đuôi lên! Ví dụ: 老师 (lǎoshī), 北京 (Běijīng), 很好吃 (hěn hǎochī).',
        ],
        trapNote:
          'Phiên âm trong sách luôn viết dấu gốc (nǐ hǎo), không đổi chữ thành ní hǎo. Bạn chỉ cần nhớ tự đổi trong miệng khi đọc!',
      },
      {
        id: 'sd-yi-bu',
        heading: '3. Đổi Dấu Bắt Buộc Của 不 (bù) và 一 (yī)',
        table: {
          headers: ['Chữ gốc', 'Khi đứng trước', 'Đọc thành', 'Ví dụ thực tế'],
          rows: [
            ['不 (bù — dấu 4)', 'Đứng một mình, cuối câu, hoặc trước dấu 1 / 2 / 3', 'Giữ nguyên bù (dấu 4)', '不吃 (bù chī), 不忙 (bù máng), 不好 (bù hǎo)'],
            ['不 (bù — dấu 4)', 'Đứng TRƯỚC dấu 4', 'Đổi thành bú (dấu 2)', '不是 (bú shì), 不对 (bú duì), 不客气 (bú kèqi)'],
            ['不 (kẹp giữa)', 'Trong câu hỏi lặp hoặc khả năng', 'Đọc nhẹ bu', '忙不忙 (máng bu máng), 对不起 (duìbuqǐ)'],
            ['一 (yī — dấu 1)', 'Đếm số, số thứ tự, ngày tháng, cuối từ', 'Giữ nguyên yī (dấu 1)', '一二三 (yī èr sān), 第一 (dì-yī), 星期一'],
            ['一 (yī — dấu 1)', 'Đứng TRƯỚC dấu 4', 'Đổi thành yí (dấu 2)', '一个 (yí gè), 一下 (yíxià), 一样 (yíyàng)'],
            ['一 (yī — dấu 1)', 'Đứng TRƯỚC dấu 1, 2, hoặc 3', 'Đổi thành yì (dấu 4)', '一天 (yì tiān), 一年 (yì nián), 一本 (yì běn)'],
          ],
        },
        practiceTarget: {
          label: 'Thực hành đổi dấu khi đọc liền',
          tab: 'pinyin',
        },
      },
    ],
  },

  // ==================== 3. 8 STROKES & 7 RULES ====================
  {
    id: 'cs-strokes',
    title: '8 Nét Cơ Bản & 7 Quy Tắc Thứ Tự Viết Nét',
    shortTitle: '8 Nét & 7 Quy Tắc Viết',
    subtitle: '8 nét gốc trong chữ 永, 4 nét ghép hay gặp và 7 quy tắc thứ tự nét dễ nhớ',
    category: 'writing',
    badge: '8 Nét · 7 Quy tắc',
    readTimeMin: 3,
    keywords: ['nét cơ bản', 'thứ tự nét', '永', 'ngang', 'sổ', 'phẩy', 'mác', 'gập', 'móc'],
    sections: [
      {
        id: 'st-basic8',
        heading: '1. 8 Nét Cơ Bản (Chữ 永) & 4 Nét Ghép Hay Gặp',
        table: {
          headers: ['Nét', 'Tên gọi', 'Hướng kéo bút', 'Chữ mẫu', 'Lỗi hay gặp'],
          rows: [
            ['横', 'Ngang (héng)', 'Trái → Phải (hơi chếch lên rất nhẹ)', '一 二 三 十', 'Kéo chúc xuống hoặc viết ngược phải → trái'],
            ['竖', 'Sổ (shù)', 'Trên → Dưới thẳng đứng', '丨 十 中 川', 'Nghiêng vẹo lệch trục giữa ô vuông'],
            ['撇', 'Phẩy (piě)', 'Trên-phải → Dưới-trái (vuốt nhọn)', '丿 人 八 大', 'Kéo cứng thẳng đơ không có độ cong nhẹ'],
            ['捺', 'Mác (nà)', 'Trên-trái → Dưới-phải (nhấn cuối, kéo ngang)', '人 八 大 天', 'Bỏ qua phần chân ngang cuối nét'],
            ['点', 'Chấm (diǎn)', 'Nhấn chéo ngắn xuống phải như giọt nước', '丶 永 太 六', 'Chấm tròn tại chỗ thay vì kéo nhẹ'],
            ['提', 'Hất (tí)', 'Dưới-trái → Trên-phải (nhanh, nhọn đầu)', '汉 打 找 永', 'Viết ngược từ trên xuống thành nét phẩy'],
            ['折', 'Gập (zhé)', 'Dừng nhẹ ở góc, bẻ hướng trong 1 nét liền', '口 日 山 女', 'Nhấc bút tách góc gập thành 2 nét rời'],
            ['钩', 'Móc (gōu)', 'Dừng cuối thân nét rồi bật móc ngắn gọn', '亅 小 水 永', 'Kéo móc quá dài hoặc móc sai hướng'],
            ['横折', 'Ngang Gập', 'Ngang → gập sổ xuống (1 nét liền)', '口 日 田 国', 'Tách thành ngang + sổ rời làm sai số nét'],
            ['竖弯钩', 'Sổ Cong Móc', 'Sổ → bo tròn đáy sang phải → móc lên', '儿 七 电 己', 'Gập nhọn ở đáy thay vì bo cong mượt'],
            ['横折钩', 'Ngang Gập Móc', 'Ngang → gập sổ xuống → móc lên trái', '月 门 同 问', 'Quên móc cuối hoặc gập rời'],
            ['斜钩', 'Nghiêng Móc', 'Cong dài nghiêng xuống phải → móc lên', '我 找 戈 钱', 'Viết thẳng cứng làm chữ 我 mất cân đối'],
          ],
        },
        practiceTarget: {
          label: 'Tập viết 8 nét & chữ 永',
          tab: 'writing',
          char: '永',
        },
      },
      {
        id: 'st-rules7',
        heading: '2. 7 Quy Tắc Thứ Tự Viết Nét',
        table: {
          headers: ['#', 'Quy tắc dễ nhớ', 'Cách gọi Hán', 'Chữ minh họa', 'Ghi chú thực tế'],
          rows: [
            ['1', 'Ngang trước, Sổ sau', '先横后竖', '十, 干', 'Hai nét giao nhau: luôn kéo ngang 一 trước rồi sổ 丨 cắt qua.'],
            ['2', 'Phẩy trước, Mác sau', '先撇后捺', '人, 八, 大', 'Nét phẩy 丿 bên trái luôn đi trước nét mác 捺 bên phải.'],
            ['3', 'Trên trước, Dưới sau', '从上到下', '三, 立, 家', 'Xếp tầng dọc viết lần lượt từ trên xuống dưới.'],
            ['4', 'Trái trước, Phải sau', '从左到右', '川, 好, 你', 'Viết xong trọn bên trái rồi mới sang phần bên phải.'],
            ['5', 'Ngoài trước, Trong sau', '从外到内', '月, 问, 同', 'Khung mở 冂 / 门: dựng khung ngoài trước, điền bên trong sau.'],
            ['6', 'Vào trong trước, Đóng cửa sau', '先里头后封口', '日, 回, 国', 'Khung kín 囗: dựng 3 cạnh ngoài → viết hết bên trong → đóng đáy cuối!'],
            ['7', 'Giữa trước, Hai bên sau', '先中间后两边', '小, 水', 'Chữ cân xứng hai bên: kéo trục giữa trước cho đều tay.'],
          ],
        },
        trapNote:
          'Ngoại lệ rất hay gặp: Bộ bước đi 辶 (这, 进, 远, 过, 送) và 走 (起) viết phần bên trên-phải TRƯỚC, rồi mới kéo nét đỡ bên dưới-trái sau cùng!',
        practiceTarget: {
          label: 'Mở tập viết chữ Hán',
          tab: 'writing',
        },
      },
    ],
  },

  // ==================== 4. 45 RADICALS ====================
  {
    id: 'cs-radicals',
    title: 'Bảng Tra 45 Bộ Thủ Cơ Bản (Hán-Việt & Ý Nghĩa)',
    shortTitle: '45 Bộ Thủ Hay Gặp',
    subtitle: '45 bộ chữ quen thuộc giúp bạn nhìn mặt chữ là đoán được nhóm nghĩa ngay',
    category: 'writing',
    badge: '45 Bộ thủ · 4 Nhóm',
    readTimeMin: 5,
    keywords: ['bộ thủ', 'hán việt', 'nhân đứng', 'chấm thủy', 'thảo đầu', 'mái nhà', 'cấu tạo'],
    sections: [
      {
        id: 'rad-human',
        heading: '1. Nhóm Con Người & Cơ Thể (12 bộ thủ)',
        table: {
          headers: ['Bộ thủ', 'Dạng ghép', 'Hán-Việt', 'Phiên âm', 'Ý nghĩa gợi nhớ', 'Vị trí', 'Ví dụ'],
          rows: [
            ['人', '亻', 'Nhân', 'rén', 'Người', 'Bên trái', '你, 他, 们'],
            ['口', '—', 'Khẩu', 'kǒu', 'Miệng / Ăn uống / Lời nói', 'Bên trái', '吃, 喝, 叫'],
            ['女', '—', 'Nữ', 'nǚ', 'Phụ nữ / Gia đình', 'Bên trái', '好, 妈, 姐'],
            ['子', '—', 'Tử', 'zǐ', 'Con cái / Trẻ nhỏ', 'Dưới / Phải', '字, 学, 好'],
            ['手', '扌', 'Thủ', 'shǒu', 'Bàn tay / Cầm nắm', 'Bên trái', '打, 找, 把'],
            ['心', '忄', 'Tâm', 'xīn', 'Trái tim / Cảm xúc / Suy nghĩ', 'Dưới / Trái', '思, 想, 忙'],
            ['目', '—', 'Mục', 'mù', 'Đôi mắt / Quan sát', 'Bên trái', '看, 睡, 着'],
            ['耳', '—', 'Nhĩ', 'ěr', 'Đôi tai / Lắng nghe', 'Bên trái', '耳, 最, 听'],
            ['足', '⻊', 'Túc', 'zú', 'Bàn chân / Bước đi', 'Bên trái', '跳, 跟, 足'],
            ['言', '讠', 'Ngôn', 'yán', 'Lời nói / Ngôn ngữ', 'Bên trái', '说, 话, 语'],
            ['页', '—', 'Hiệt', 'yè', 'Đầu / Trang giấy', 'Bên phải', '页, 题, 面'],
            ['月', '⺼', 'Nguyệt / Nhục', 'yuè', 'Mặt trăng / Cơ thể', 'Trái / Phải', '明, 朋, 脑'],
          ],
        },
        practiceTarget: {
          label: 'Mở tập viết chữ có bộ thủ',
          tab: 'writing',
        },
      },
      {
        id: 'rad-nature',
        heading: '2. Nhóm Thiên Nhiên & Thời Tiết (12 bộ thủ)',
        table: {
          headers: ['Bộ thủ', 'Dạng ghép', 'Hán-Việt', 'Phiên âm', 'Ý nghĩa gợi nhớ', 'Vị trí', 'Ví dụ'],
          rows: [
            ['日', '—', 'Nhật', 'rì', 'Mặt trời / Ngày / Thời gian', 'Trái / Trên', '明, 时, 早'],
            ['水', '氵', 'Thủy', 'shuǐ', 'Nước / Chất lỏng', 'Bên trái', '汉, 没, 永'],
            ['火', '灬', 'Hỏa', 'huǒ', 'Lửa / Nhiệt độ', 'Dưới / Trái', '热, 点, 然'],
            ['木', '—', 'Mộc', 'mù', 'Cây cối / Đồ gỗ', 'Trái / Dưới', '本, 果, 校'],
            ['土', '—', 'Thổ', 'tǔ', 'Đất đai / Nơi chốn', 'Trái / Dưới', '在, 坐, 块'],
            ['山', '—', 'Sơn', 'shān', 'Ngọn núi', 'Trên / Trái', '山, 出, 岁'],
            ['石', '—', 'Thạch', 'shí', 'Đá / Sườn núi', 'Bên trái', '石, 破, 碗'],
            ['雨', '⻗', 'Vũ', 'yǔ', 'Mưa / Thời tiết', 'Bên trên', '雪, 零, 电'],
            ['金', '钅', 'Kim', 'jīn', 'Kim loại / Tiền tệ', 'Bên trái', '钱, 金, 钟'],
            ['艹', '草', 'Thảo', 'cǎo', 'Cỏ cây / Rau hoa', 'Bên trên', '茶, 菜, 花'],
            ['竹', '⺮', 'Trúc', 'zhú', 'Tre trúc / Đồ viết', 'Bên trên', '笑, 笔, 等'],
            ['田', '—', 'Điền', 'tián', 'Ruộng đồng / Mảnh đất', 'Bên trên', '男, 思, 累'],
          ],
        },
      },
      {
        id: 'rad-life',
        heading: '3. Nhóm Đời Sống & Nhà Cửa (11 bộ thủ)',
        table: {
          headers: ['Bộ thủ', 'Dạng ghép', 'Hán-Việt', 'Phiên âm', 'Ý nghĩa gợi nhớ', 'Vị trí', 'Ví dụ'],
          rows: [
            ['宀', '—', 'Miên', 'mián', 'Mái nhà / Trong nhà', 'Bên trên', '家, 字, 客'],
            ['广', '—', 'Nghiễm', 'guǎng', 'Mái hiên / Cửa tiệm', 'Trên-Trái', '店, 广, 院'],
            ['门', '—', 'Môn', 'mén', 'Cổng hai cánh', 'Bao ngoài', '问, 间, 们'],
            ['囗', '—', 'Vi', 'wéi', 'Vây quanh / Khu vực', 'Bao kín', '国, 回, 园'],
            ['户', '—', 'Hộ', 'hù', 'Cánh cửa / Gia đình', 'Trên-Trái', '所, 房, 户'],
            ['车', '—', 'Xa', 'chē', 'Xe cộ / Di chuyển', 'Bên trái', '车, 辆, 轻'],
            ['食', '饣', 'Thực', 'shí', 'Thức ăn / Bữa cơm', 'Bên trái', '饭, 馆, 饿'],
            ['衣', '衤', 'Y', 'yī', 'Quần áo / Vải vóc', 'Bên trái', '被, 衬, 穿'],
            ['贝', '—', 'Bối', 'bèi', 'Tiền bạc / Giá trị', 'Dưới / Trái', '贵, 买, 卖'],
            ['纟', '糸', 'Mịch', 'mì', 'Sợi tơ / Màu sắc / Gắn kết', 'Bên trái', '红, 绿, 给'],
            ['玉', '王', 'Ngọc / Vương', 'yù', 'Ngọc quý / Báu vật', 'Bên trái', '王, 玩, 现'],
          ],
        },
      },
      {
        id: 'rad-action',
        heading: '4. Nhóm Hành Động & Công Cụ (10 bộ thủ)',
        table: {
          headers: ['Bộ thủ', 'Dạng ghép', 'Hán-Việt', 'Phiên âm', 'Ý nghĩa gợi nhớ', 'Vị trí', 'Ví dụ'],
          rows: [
            ['辶', '—', 'Sước', 'chuò', 'Bước đi / Đường xá / Khoảng cách', 'Dưới-Trái', '这, 进, 远'],
            ['走', '—', 'Tẩu', 'zǒu', 'Đi bộ / Chạy / Rời đi', 'Dưới-Trái', '起, 越, 走'],
            ['彳', '—', 'Xích', 'chì', 'Bước chân nhỏ / Hành trình', 'Bên trái', '很, 得, 后'],
            ['刀', '刂', 'Đao', 'dāo', 'Con dao / Chia cắt', 'Bên phải', '分, 前, 别'],
            ['力', '—', 'Lực', 'lì', 'Sức mạnh / Lao động', 'Dưới / Phải', '力, 男, 为'],
            ['立', '—', 'Lập', 'lì', 'Đứng vững / Thiết lập', 'Trên / Trái', '立, 音, 新'],
            ['见', '—', 'Kiến', 'jiàn', 'Nhìn thấy / Gặp gỡ', 'Dưới / Phải', '见, 觉, 现'],
            ['寸', '—', 'Thốn', 'cùn', 'Bàn tay đo / Phép tắc', 'Phải / Dưới', '对, 时, 过'],
            ['戈', '—', 'Qua', 'gē', 'Vũ khí cổ', 'Bên phải', '我, 找, 或'],
            ['欠', '—', 'Khiếm', 'qiàn', 'Há miệng / Thổi hơi / Ca hát', 'Bên phải', '欢, 歌, 吹'],
          ],
        },
        trapNote:
          'Đừng nhầm bộ 衤 (quần áo, có 2 nét chấm/phẩy ở bên phải) với bộ 礻 (lễ nghi, chỉ có 1 nét chấm phải như trong 祝, 视)!',
      },
    ],
  },

  // ==================== 5. 26 GRAMMAR FORMULAS ====================
  {
    id: 'cs-grammar',
    title: '26 Mẫu Câu Cơ Bản — So Sánh Với Tiếng Việt',
    shortTitle: '26 Mẫu Câu Cơ Bản',
    subtitle: 'Trọn bộ 26 mẫu câu nền tảng kèm câu ví dụ và lỗi dịch ngược người Việt hay gặp nhất',
    category: 'grammar',
    badge: '26 Mẫu câu · 4 Nhóm',
    readTimeMin: 6,
    keywords: ['mẫu câu', 'ngữ pháp', 'công thức', 'so sánh', '的', '了', '过', '得', '比', '不 vs 没'],
    sections: [
      {
        id: 'gr-l1',
        heading: 'Nhóm 1 (g01–g07): Câu Kể Cơ Bản',
        table: {
          headers: ['Mã', 'Mẫu câu chính', 'Câu ví dụ', 'Lỗi người Việt hay gặp'],
          rows: [
            ['g01', 'Chủ ngữ + Động từ + Đối tượng (们 chỉ cho người)', '我们喝茶。', 'Gắn 们 sau đồ vật (*饭们) hoặc đảo sai vị trí'],
            ['g02', 'A + 是 / 不是 + Danh từ B', '我是越南人。', 'Đặt 是 trước tính từ (*我是很忙)'],
            ['g03', 'Chủ ngữ + 很 / 不 + Tính từ', '今天天气很热。', 'Dùng 是 nối tính từ hoặc quên 很'],
            ['g04', '[Phần miêu tả] + 的 + [Danh từ chính]', '我的汉语书', 'Dịch xuôi kiểu Việt (*书的我 / *茶的热)'],
            ['g05', 'Số / 这 / 那 + Lượng từ + Danh từ', '一本书 · 两杯茶', 'Quên lượng từ (*一书 / *这朋友)'],
            ['g06', 'Chủ ngữ + 有 / 没有 + Đối tượng', '我没有时间。', 'Nói *不有 thay vì 没有!'],
            ['g07', '两 + Lượng từ khác 二 (đếm số)', '两个人 · 十二号', 'Dùng 二 trước lượng từ (*二个人)'],
          ],
        },
        practiceTarget: {
          label: 'Học trong lộ trình 60 ngày',
          tab: 'home',
        },
      },
      {
        id: 'gr-l2',
        heading: 'Nhóm 2 (g08–g13): Câu Hỏi & Nói "Không"',
        table: {
          headers: ['Mã', 'Mẫu câu chính', 'Câu ví dụ', 'Lỗi người Việt hay gặp'],
          rows: [
            ['g08', 'Câu kể + 吗？ / Danh từ + 呢？', '你是学生吗？你呢？', 'Thừa 吗 trong câu đã có từ hỏi 什么/谁'],
            ['g09', 'Chủ ngữ + Động từ 不 Động từ？', '你忙不忙？', 'Thêm 吗 sau dạng lặp (*你忙不忙吗？)'],
            ['g10', '什么 / 谁 / 哪 / 哪儿 (đứng tại chỗ)', '你叫什么名字？', 'Đảo từ hỏi lên đầu câu'],
            ['g11', '几 + Lượng từ (<10) khác 多少', '你家有几口人？多少钱？', 'Bỏ lượng từ sau 几 (*几人)'],
            ['g12', '不 (ý muốn/hiện tại) khác 没 (quá khứ/有)', '昨天我没去。我不喝茶。', 'Dùng 不 cho việc đã không làm (*昨天我不去)'],
            ['g13', 'A 还是 B？(hỏi) khác A 或者 B (kể)', '你喝茶还是喝咖啡？', 'Dùng 或者 trong câu hỏi lựa chọn'],
          ],
        },
        practiceTarget: {
          label: 'Ôn trong lộ trình 60 ngày',
          tab: 'home',
        },
      },
      {
        id: 'gr-l3',
        heading: 'Nhóm 3 (g14–g19): Thời Gian — Nơi Chốn — Di Chuyển',
        table: {
          headers: ['Mã', 'Mẫu câu chính', 'Câu ví dụ', 'Lỗi người Việt hay gặp'],
          rows: [
            ['g14', 'Năm → Tháng → Ngày → Thứ → Buổi → Giờ', '十月五号晚上八点', 'Xếp Nhỏ→Lớn (*八点晚上) & nhầm Thứ Hai = 星期二!'],
            ['g15', 'Chủ ngữ + Thời gian + Động từ', '我晚上七点吃饭。', 'Đặt mốc thời gian ở cuối câu như tiếng Việt'],
            ['g16', 'Chủ ngữ + Thời gian + 在 Nơi chốn + Động từ', '我在家里吃晚饭。', 'Đặt 在+nơi chốn ở cuối câu (*我吃饭在家里)'],
            ['g17', 'Danh từ + Vị trí (上/下/里/旁边)', '桌子上有一本书。', 'Đặt từ chỉ vị trí trước danh từ (*上桌子)'],
            ['g18', '(坐/骑/开 Phương tiện) + 去/来 + Nơi + Làm gì', '我坐飞机去北京。', 'Đặt phương tiện ở cuối (*我去北京坐飞机)'],
            ['g19', 'Câu đề nghị + 吧 / 请 + Hành động (lịch sự)', '请坐！我们走吧。', 'Quên 请 khi hỏi đường hoặc nhờ giúp'],
          ],
        },
        practiceTarget: {
          label: 'Học trong lộ trình 60 ngày',
          tab: 'home',
        },
      },
      {
        id: 'gr-l4',
        heading: 'Nhóm 4 (g20–g26): Trạng Thái — Khả Năng — Câu Ghép',
        table: {
          headers: ['Mã', 'Mẫu câu chính', 'Câu ví dụ', 'Lỗi người Việt hay gặp'],
          rows: [
            ['g20', '想 (muốn) · 要 (cần) · 会 (biết làm) · 能/可以', '我会说汉语。', 'Dùng 知道 thay cho 会 khi nói kỹ năng học được'],
            ['g21', 'Chủ ngữ + 在 / 正在 + Hành động (+ 呢)', '我正在看书呢。', 'Nói "không đang..." sai thành *不正在 (đúng: 没在)'],
            ['g22', 'Động từ + 了 (xong) / Cuối câu + 了 (thay đổi)', '我买书了。下雨了。', 'Dùng chung 没 với 了 (*我没去了 — phải bỏ 了!)'],
            ['g23', 'Chủ ngữ + (没) + Động từ + 过 (từng làm)', '我没去过中国。', 'Lỡ bỏ 过 khi nói "chưa từng" bằng 没 (khác 了!)'],
            ['g24', 'Động từ + 得 + 很 + Tính từ', '他说汉语说得很好。', 'Nói *他说汉语很好 thiếu chữ 得'],
            ['g25', 'A 比 B + Tính từ · A 和 B 一样', '今天比昨天冷多了。', 'Chèn 很 vào câu 比 (*他比我很高 — không dùng!)'],
            ['g26', '因为…所以… · 虽然…但是… · 先…然后…', '因为下雨，所以我没去。', 'Nhầm ý hoặc đảo thứ tự 先…然后…'],
          ],
        },
        trapNote:
          '3 mẹo sửa 80% lỗi đặt câu: (1) Danh từ chính ĐỨNG CUỐI cụm 的; (2) Thời gian & Nơi chốn ĐỨNG TRƯỚC Động từ; (3) Có 没 thì BỎ 了, có 比 thì KHÔNG dùng 很!',
        practiceTarget: {
          label: 'Học tiếp trong lộ trình 60 ngày',
          tab: 'home',
        },
      },
    ],
  },

  // ==================== 6. TYPING & KEYBOARD SETUP ====================
  {
    id: 'cs-ime',
    title: 'Hướng Dẫn Gõ Chữ & Cài Bàn Phím Tiếng Trung',
    shortTitle: 'Cài Bàn Phím & Gõ Chữ',
    subtitle: 'Quy tắc gõ v → ü, dấu tách tiếng \', gõ liền cả cụm & cách bật bàn phím trên điện thoại, máy tính',
    category: 'typing',
    badge: 'v → ü · iPhone / Android',
    readTimeMin: 3,
    keywords: ['gõ chữ', 'bàn phím', 'v thành ü', 'iphone', 'windows', 'macos', 'android'],
    sections: [
      {
        id: 'ime-rules',
        heading: '1. 5 Quy Tắc Vàng Khi Gõ Chữ (Không Cần Gõ Dấu!)',
        bullets: [
          '1. Gõ hoàn toàn không dấu: muốn gõ 你好 chỉ cần gõ liền "nihao" rồi bấm phím cách hoặc chạm chữ đầu tiên hiện ra.',
          '2. Phím "v" thay cho "ü": gõ "nv" → 女 (nǚ), "lv" → 绿 (lǜ), "lvxing" → 旅行 (lǚxíng). Sau j, q, x, y cứ gõ "u" bình thường ("qu" → 去, "xue" → 学, "yue" → 月).',
          '3. Gõ liền cả cụm từ: gõ "woxihuanhecha" sẽ gợi ý thẳng 我喜欢喝茶, nhanh hơn rất nhiều so với gõ từng chữ lẻ.',
          '4. Dùng dấu nháy đơn (\') để tách hai tiếng dễ dính: gõ "xi\'an" → 西安 (Tây An), "nv\'er" → 女儿 (con gái).',
          '5. Mẹo gõ tắt chữ cái đầu: nhiều bàn phím hiểu "nh" → 你好, "xx" → 谢谢, "jt" → 今天.',
        ],
        practiceTarget: {
          label: 'Mở Bảng phát âm để kiểm tra cách gõ',
          tab: 'pinyin',
        },
      },
      {
        id: 'ime-setup',
        heading: '2. Bật Bàn Phím Tiếng Trung Giản Thể Trong 30 Giây',
        table: {
          headers: ['Thiết bị', 'Các bước bật bàn phím', 'Cách đổi ngôn ngữ'],
          rows: [
            ['iPhone / iPad', 'Cài đặt → Cài đặt chung → Bàn phím → Bàn phím → Thêm bàn phím mới → Tiếng Trung (Giản thể) → Bính âm (gõ chữ cái)', 'Chạm biểu tượng Quả cầu ở góc dưới trái'],
            ['Android', 'Cài đặt → Hệ thống → Ngôn ngữ & nhập liệu → Bàn phím → Ngôn ngữ → Thêm bàn phím → Tiếng Trung (Giản thể) → Bính âm', 'Chạm nút Quả cầu hoặc giữ phím Cách'],
            ['Windows 10 / 11', 'Cài đặt → Thời gian & ngôn ngữ → Thêm ngôn ngữ → Chinese (Simplified, China)', 'Bấm tổ hợp Win + phím Cách'],
            ['Máy tính Mac', 'Cài đặt hệ thống → Bàn phím → Nguồn nhập liệu → Bấm "+" → Tiếng Trung giản thể (Bính âm)', 'Bấm nút Quả cầu hoặc Control + phím Cách'],
          ],
        },
        trapNote:
          'Hãy chọn "Tiếng Trung (Giản thể) — Bính âm" (dạng gõ chữ cái Latinh). Tránh chọn nhầm bản Phồn thể nếu bạn đang học chữ Giản thể.',
      },
      {
        id: 'ime-punctuation',
        heading: '3. Phím Gõ Dấu Câu Tiếng Trung',
        table: {
          headers: ['Phím bấm', 'Dấu tiếng Trung', 'Công dụng'],
          rows: [
            ['.', '。', 'Dấu chấm hết câu (vòng tròn nhỏ)'],
            [',', '，', 'Dấu phẩy ngắt câu'],
            ['\\ hoặc /', '、', 'Dấu phẩy liệt kê danh từ (爸爸、妈妈和我)'],
            ['?', '？', 'Dấu hỏi chấm'],
            ['< và >', '《 》', 'Ngoặc tên sách, tên phim (《汉语教程》)'],
          ],
        },
      },
    ],
  },

  // ==================== 7. 25 TRAVEL LIFESAVER PHRASES ====================
  {
    id: 'cs-travel-phrases',
    title: '25 Câu Cứu Nguy Khi Đi Trung Quốc / Đài Loan',
    shortTitle: '25 Câu Du Lịch',
    subtitle: 'Sổ tay bỏ túi 1 chạm nghe liền: hỏi lại khi nghe chưa kịp, gọi món, đi đường, khách sạn và khám bệnh',
    category: 'grammar',
    badge: '25 Câu · 4 Tình huống',
    readTimeMin: 4,
    keywords: ['du lịch', 'cứu nguy', 'trung quốc', 'đài loan', 'gọi món', 'tính tiền', 'hỏi đường', 'khách sạn', 'khám bệnh', 'thuốc'],
    sections: [
      {
        id: 'tr-listen-help',
        heading: '1. Khi Nghe Không Kịp & Cần Giúp Đỡ (6 câu)',
        summary: 'Người mới học đừng ngại nhờ nói chậm hoặc viết ra — người bản xứ rất sẵn lòng hỗ trợ khi bạn mở lời lịch sự.',
        table: {
          headers: ['Câu tiếng Trung', 'Phiên âm', 'Ý nghĩa', 'Mẹo dùng thực tế'],
          rows: [
            ['请说慢一点儿', 'qǐng shuō màn yìdiǎnr', 'Xin hãy nói chậm một chút', 'Cứ cười nói câu này, người bản xứ sẽ lập tức giảm tốc độ cho bạn nghe'],
            ['请再说一遍', 'qǐng zài shuō yí biàn', 'Xin hãy nói lại một lượt nữa', 'Dùng khi câu vừa rồi hơi dài và bạn muốn nghe lại trọn từ đầu'],
            ['不好意思，我没听懂', 'bù hǎoyìsi, wǒ méi tīngdǒng', 'Ngại quá, tôi nghe chưa hiểu', 'Câu mở đầu lịch sự khi nghe không kịp ở cả Trung Quốc lẫn Đài Loan'],
            ['可以写给我看吗？', 'kěyǐ xiě gěi wǒ kàn ma?', 'Viết ra cho tôi xem được không?', 'Đưa điện thoại cho họ gõ chữ hoặc viết tay để dễ nhìn mặt chữ hơn'],
            ['这个怎么说？', 'zhège zěnme shuō?', 'Cái này nói thế nào ạ?', 'Chỉ vào đồ vật hoặc chữ trên biển hiệu để hỏi ngay tại chỗ'],
            ['请帮我一下', 'qǐng bāng wǒ yíxià', 'Làm ơn giúp tôi một chút', 'Nhờ mở cửa, mang hành lý hay hỏi đường đều rất nhẹ nhàng, thiện cảm'],
          ],
        },
        practiceTarget: {
          label: 'Tập nói trong 20 tình huống giao tiếp',
          tab: 'situations',
        },
      },
      {
        id: 'tr-food-pay',
        heading: '2. Ăn Uống, Mua Sắm & Tính Tiền (7 câu)',
        summary: 'Vào quán ăn, tiệm trà sữa hay khu chợ nhỏ — chỉ cần vài cụm siêu gọn là bạn gọi đúng khẩu vị và hỏi giá chuẩn.',
        table: {
          headers: ['Câu tiếng Trung', 'Phiên âm', 'Ý nghĩa', 'Mẹo dùng thực tế'],
          rows: [
            ['我要这个', 'wǒ yào zhège', 'Tôi lấy món này / cái này', 'Vào quán ăn hay tiệm trà sữa, chỉ thẳng vào hình trên thực đơn rồi nói'],
            ['少糖，少冰', 'shǎotáng, shǎobīng', 'Ít đường, ít đá', 'Rất hay dùng khi gọi trà sữa hoặc nước trái cây mát'],
            ['不要辣', 'bú yào là', 'Không cay nhé', 'Nhớ dặn trước khi bếp nấu, nhất là khi đi Tứ Xuyên hay Trùng Khánh'],
            ['买单！', 'mǎidān!', 'Tính tiền ạ!', 'Giơ tay gọi phục vụ sau bữa ăn; ở Đài Loan có thể ra quầy thanh toán'],
            ['这个多少钱？', 'zhège duōshao qián?', 'Cái này bao nhiêu tiền?', 'Mua trái cây ở chợ nhớ chú ý đơn vị cân Trung Quốc bằng nửa ký Việt Nam'],
            ['便宜一点儿吧', 'piányi yìdiǎnr ba', 'Rẻ hơn một chút đi ạ', 'Dùng khi mua đồ ở chợ đêm hoặc cửa hàng nhỏ, giữ giọng cười vui vẻ'],
            ['可以刷卡吗？', 'kěyǐ shuākǎ ma?', 'Có thể quẹt thẻ được không?', 'Hỏi trước khi thanh toán; nếu quét mã điện thoại nhớ hỏi thêm quét WeChat'],
          ],
        },
        trapNote:
          'Mẹo mua trái cây ở Trung Quốc: 1 cân Trung Quốc chỉ bằng 0,5 kg Việt Nam — thấy ghi giá 10 tệ một cân tức là 20 tệ cho 1 kg đầy đủ!',
      },
      {
        id: 'tr-road-hotel',
        heading: '3. Đi Đường, Tàu Xe & Khách Sạn (6 câu)',
        summary: 'Những câu hỏi đường, đi taxi, tìm cửa lên tàu và làm thủ tục khách sạn dùng nhiều nhất mỗi chuyến đi.',
        table: {
          headers: ['Câu tiếng Trung', 'Phiên âm', 'Ý nghĩa', 'Mẹo dùng thực tế'],
          rows: [
            ['请问，洗手间在哪儿？', 'qǐngwèn, xǐshǒujiān zài nǎr?', 'Xin hỏi, nhà vệ sinh ở đâu ạ?', 'Cách hỏi thanh lịch nhất ở nhà hàng, sân bay, bảo tàng và trung tâm thương mại'],
            ['离这儿远吗？', 'lí zhèr yuǎn ma?', 'Cách đây có xa không?', 'Giúp bạn quyết định nên đi bộ thong thả hay bắt xe cho đỡ mệt'],
            ['师傅，我去酒店', 'shīfu, wǒ qù jiǔdiàn', 'Bác tài ơi, tôi đi khách sạn', 'Lên xe gọi bác tài bằng danh xưng tôn trọng này sẽ rất được quý mến'],
            ['检票口在哪儿？', 'jiǎnpiàokǒu zài nǎr?', 'Cửa soát vé ở đâu ạ?', 'Đưa vé tàu cao tốc hoặc vé xe khách cho nhân viên nhà ga chỉ ngay cửa lên'],
            ['我订了房间', 'wǒ dìng le fángjiān', 'Tôi đã đặt phòng rồi', 'Nói ở quầy lễ tân khách sạn rồi chuẩn bị sẵn hộ chiếu để làm thủ tục nhanh'],
            ['明天几点退房？', 'míngtiān jǐ diǎn tuìfáng?', 'Ngày mai mấy giờ trả phòng?', 'Hỏi ngay lúc nhận chìa khóa để chủ động sắp xếp lịch đi chơi hôm sau'],
          ],
        },
        trapNote:
          'Mẹo đọc số phòng & số điện thoại: người Trung hay đọc số 1 là "yāo" để tránh nhầm với số 7 (qī) — ví dụ phòng 108 đọc là yāo líng bā.',
      },
      {
        id: 'tr-health-urgent',
        heading: '4. Khám Bệnh, Mua Thuốc & Khẩn Cấp (6 câu)',
        summary: 'Phòng lúc trái gió trở trời hoặc lạc đường, chỉ cần mở mục này và bấm nút loa cho người đối diện nghe cùng.',
        table: {
          headers: ['Câu tiếng Trung', 'Phiên âm', 'Ý nghĩa', 'Mẹo dùng thực tế'],
          rows: [
            ['我不舒服', 'wǒ bù shūfu', 'Tôi thấy không khỏe trong người', 'Câu ngắn gọn nhất để báo cho hướng dẫn viên, lễ tân hoặc dược sĩ biết ngay'],
            ['我发烧了', 'wǒ fāshāo le', 'Tôi bị sốt rồi', 'Nói ngay khi đi khám bác sĩ hoặc ghé hiệu thuốc gần khách sạn'],
            ['我想买感冒药', 'wǒ xiǎng mǎi gǎnmàoyào', 'Tôi muốn mua thuốc cảm', 'Nhớ hỏi thêm cách uống trước hay sau bữa ăn và số lần uống mỗi ngày'],
            ['我没有过敏', 'wǒ méiyǒu guòmǐn', 'Tôi không bị dị ứng', 'Rất quan trọng khi bác sĩ hỏi trước lúc kê đơn thuốc'],
            ['我迷路了', 'wǒ mílù le', 'Tôi bị lạc đường rồi', 'Đưa địa chỉ khách sạn trên điện thoại hoặc danh thiếp giấy cho người đi đường xem'],
            ['请帮我叫医生', 'qǐng bāng wǒ jiào yīshēng', 'Làm ơn gọi giúp tôi bác sĩ', 'Dùng trong tình huống khẩn cấp; số gọi cảnh sát là 110 và cấp cứu là 120'],
          ],
        },
        practiceTarget: {
          label: 'Ôn lại trong Lộ trình 60 ngày',
          tab: 'home',
        },
      },
    ],
  },
] as const;

export function getCheatSheetById(id: string): CheatSheetDoc | undefined {
  return CHEAT_SHEETS.find((sheet) => sheet.id === id);
}

/**
 * Generates clean text notes for 1-click download.
 */
export function cheatSheetToMarkdown(sheet: CheatSheetDoc): string {
  const lines: string[] = [];
  lines.push(`# ${sheet.title}`);
  lines.push('');
  lines.push(`> ${sheet.subtitle}`);
  lines.push(`> *Nguồn: Học Tiếng Trung · ${sheet.badge}*`);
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
