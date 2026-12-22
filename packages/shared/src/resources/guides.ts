import type { StudyGuideDoc, WorksheetPreset } from './types.js';

/**
 * Curated Study Guides for Vietnamese Beginners using Anki alongside Hán Ngữ Studio.
 */
export const STUDY_GUIDES: readonly StudyGuideDoc[] = [
  {
    id: 'guide-anki-30min',
    title: 'Quy Trình Vàng: Anki + Hán Ngữ Studio (30 Phút/Ngày)',
    subtitle: 'Phân vai rạch ròi để KHÔNG trùng lặp: Anki lo trí nhớ từ vựng SRS, Studio lo 5 kỹ năng chủ động',
    category: 'anki-workflow',
    badge: 'Lộ trình 30 phút/ngày',
    introVi:
      'Người tự học tiếng Trung thường mắc một trong hai cực đoan: chỉ bấm Anki mãi mà không nói chuẩn thanh / không viết được chữ, hoặc học dàn trải quá nhiều app thẻ giống nhau. Khi ghép đúng cặp Anki + Hán Ngữ Studio, mỗi phút đều tạo ra năng lực thật.',
    steps: [
      {
        stepNumber: 1,
        title: 'Ôn thẻ đến hạn trên Anki (Chỉ nhận diện & nghe)',
        durationLabel: '10–12 phút',
        toolLabel: 'Anki (App ngoài)',
        description:
          'Hoàn thành hết thẻ Review đến hạn và thêm tối đa 8–12 thẻ mới/ngày (HSK 1–2). Đừng cố viết tay ngay trên Anki nếu đang kẹt thời gian — chỉ cần đánh dấu lại 2–4 chữ bạn hay bấm "Again".',
        tipVi: 'Giữ giới hạn ≤ 12 thẻ mới/ngày trong 30 ngày đầu để không bị quá tải Review ở tuần 3.',
      },
      {
        stepNumber: 2,
        title: 'Khởi động Phát Âm & Thanh Điệu % theo Lộ Trình 30 Ngày',
        durationLabel: '6 phút',
        toolLabel: 'Phòng Phát Âm & Thanh Điệu %',
        description:
          'Mở nhiệm vụ hôm nay trong Lộ Trình 30 Ngày, đo cao độ 2–3 cặp thanh điệu bằng micro hoặc luyện tai 10 cặp âm dễ nhầm để giữ phản xạ miệng & tai nóng hổi.',
        tipVi: 'Ưu tiên vá những ô cặp thanh đang màu đỏ/vàng trong Ma trận 16 Cặp Thanh.',
        actionTab: 'pronunciation',
        actionSubTab: 'tones',
      },
      {
        stepNumber: 3,
        title: 'Dán 3–5 chữ khó từ Anki sang Chế Độ Kèm Anki để Viết %',
        durationLabel: '6 phút',
        toolLabel: 'Phòng Viết Chữ Hán %',
        description:
          'Bấm nút "Kèm Anki" trên thanh đầu trang, dán đúng 3–5 chữ Hán bạn vừa hay quên trên Anki! Xem bút thuận, tách bộ thủ rồi chuyển sang chế độ Tự viết % chạm mốc ≥ 85% (đóng triện 良/優).',
        tipVi: 'Một lần viết đúng thứ tự nét + hiểu bộ thủ bằng 15 lần nhìn lướt thẻ flashcard!',
        actionTab: 'writing',
        actionSubTab: 'practice',
      },
      {
        stepNumber: 4,
        title: 'Hoàn tất 1 bài Ngữ Pháp hoặc 1 đoạn Hội Thoại / Gõ IME',
        durationLabel: '6–8 phút',
        toolLabel: 'Ngữ Pháp / Gõ & Hội Thoại',
        description:
          'Đi tuần tự 1 bài Ngữ pháp (Xếp câu + Tìm lỗi + Điền khuyết) hoặc đóng vai Shadowing 1 tình huống trong 12 Hội Thoại Mini để đưa từ vựng Anki vào câu sống động.',
        tipVi: 'Cuối tuần dùng tính năng In Giấy Ô 米字格 PDF để viết tay 5 phút trên giấy thật.',
        actionTab: 'plan30',
      },
    ],
    checklist: [
      {
        title: 'Quy tắc "KHÔNG học vẹt danh sách từ"',
        detail: 'Mọi phiên trên Hán Ngữ Studio đều yêu cầu đầu ra chủ động: ghi âm đo cao độ, kéo nét viết chấm %, xếp câu ngữ pháp, nghe chọn cặp âm hoặc gõ phím Pinyin.',
        tag: 'Nguyên tắc cốt lõi',
      },
      {
        title: 'Dùng nút Kèm Anki mỗi khi gặp chữ "nhìn giống nhau"',
        detail: 'Ví dụ gặp cặp 人/入, 大/太/天, 日/目, 买/卖 trên Anki — dán ngay vào Phòng Viết để so sánh từng nét và bộ thủ.',
        tag: 'Mẹo Kèm Anki',
      },
      {
        title: 'Kiểm tra Radar Phân Tích mỗi Chủ Nhật',
        detail: 'Mở trang Phân Tích & Tối Ưu cuối tuần để xem lỗi nào lặp nhiều nhất (lệch thanh 2/3, ngược nét, hay nhầm 不/没) và sửa đúng trọng tâm.',
        tag: 'Tối ưu hóa',
      },
    ],
  },
  {
    id: 'guide-immersion',
    title: 'Lộ Trình Nghe & Tắm Ngôn Ngữ Miễn Phí Cho Người Mới (0 → HSK 1–2)',
    subtitle: 'Chọn đúng nguồn đầu vào dễ hiểu (Comprehensible Input) để tai mở nhanh mà không nản',
    category: 'immersion',
    badge: 'Tài nguyên chọn lọc',
    introVi:
      'Người mới bắt đầu tuyệt đối KHÔNG nên bật phim cổ trang tốc độ nhanh rồi cố nghe trong vô vọng. Hãy bắt đầu bằng nội dung nói chậm, có hình ảnh minh họa rõ và dùng 3 bước nghe ngắn mỗi ngày.',
    links: [
      {
        title: 'Comprehensible Input Slow Mandarin (YouTube — Superbeginner)',
        platform: 'YouTube (Miễn phí)',
        level: '0 → HSK 1',
        description:
          'Các video kể chuyện bằng hình vẽ bảng trắng hoàn toàn bằng tiếng Trung siêu chậm, lặp lại cấu trúc câu cơ bản để não tự đoán nghĩa không cần dịch Việt.',
        usageTip: 'Xem 1 video 5 phút/ngày ở tốc độ 1.0x, tập trung bắt nhịp thanh điệu và cụm thời gian/địa điểm.',
      },
      {
        title: 'HSK 1–2 Slow Dialogue Podcasts (Tốc độ 0.8x–1.0x)',
        platform: 'Podcast / Spotify / Apple Podcasts',
        level: 'HSK 1–2',
        description:
          'Các tập hội thoại ngắn 2–4 phút theo đúng chủ đề mua đồ, gọi món, hỏi đường, thời tiết — khớp sát 12 Hội Thoại Mini trong Hán Ngữ Studio.',
        usageTip: 'Nghe lần 1 không nhìn chữ → Nghe lần 2 đối chiếu Pinyin/Hanzi → Nhại lại (Shadowing) 3 câu hay nhất.',
      },
      {
        title: 'Từ Điển Phân Tích Bộ Thủ & Thứ Tự Nét (Pleco / MDBG)',
        platform: 'iOS / Android / Web (Miễn phí bản cốt lõi)',
        level: 'Mọi cấp độ',
        description:
          'Công cụ tra nhanh nghĩa Hán-Việt, cấu tạo bộ thủ và âm đọc chuẩn khi bạn gặp chữ mới ngoài bộ 328 chữ offline.',
        usageTip: 'Dùng song song với nút Kèm Anki: tra nghĩa trên Pleco/Anki, dán chữ sang Hán Ngữ Studio để tập viết chấm điểm %.',
      },
      {
        title: 'Chế Độ Shadowing & 10 Cặp Âm Ngay Trong Studio',
        platform: 'Tích hợp sẵn · Hoạt động Offline',
        level: '0 → HSK 2',
        description:
          'Kết hợp luyện tai 10 cặp âm bẫy người Việt (b/p, d/t, z/zh, c/ch, s/sh, u/ü) và 12 hội thoại đóng vai A/B.',
        usageTip: 'Mỗi ngày chỉ cần 5 phút nghe chủ động trước khi đi ngủ — hiệu quả hơn bật nền thụ động 1 tiếng.',
      },
    ],
    checklist: [
      {
        title: 'Quy tắc 3 lượt nghe (5 phút)',
        detail: 'Lượt 1 nghe đoán ý tổng thể → Lượt 2 dừng từng câu để nhại lại đúng thanh điệu → Lượt 3 nghe liền mạch không nhìn chữ.',
        tag: 'Nghe chủ động',
      },
      {
        title: 'Tránh dịch từng chữ sang tiếng Việt trong đầu',
        detail: 'Gắn trực tiếp âm thanh tiếng Trung với hình ảnh hoặc tình huống (ví dụ nghe "hěn rè" nghĩ ngay cảm giác trời nắng gắt).',
        tag: 'Tư duy trực tiếp',
      },
    ],
  },
  {
    id: 'guide-ime-setup',
    title: 'Mẹo Thực Chiến Cài & Gõ Pinyin Trên Điện Thoại & Máy Tính',
    subtitle: 'Biến kỹ năng gõ Pinyin thành thói quen hằng ngày từ Tuần 3',
    category: 'ime-setup',
    badge: 'Thực hành IME',
    introVi:
      'Gõ Pinyin tốt không chỉ giúp bạn nhắn tin mà còn là cách luyện nhận mặt chữ Hán siêu hiệu quả: bạn phải đọc đúng Pinyin (nhất là -n/-ng, zh/z, v→ü) rồi chọn đúng chữ Hán giữa nhiều từ đồng âm.',
    steps: [
      {
        stepNumber: 1,
        title: 'Bật bàn phím Chinese (Simplified) — Pinyin QWERTY',
        durationLabel: '1 phút',
        toolLabel: 'iOS / Android / Win / Mac',
        description:
          'Xem bảng đường dẫn cài đặt chi tiết trong Sổ Tay Gõ Pinyin IME (tab Sổ Tay Tra Cứu #6). Tuyệt đối không chọn bàn phím viết tay làm mặc định — hãy dùng Pinyin QWERTY để củng cố phát âm.',
      },
      {
        stepNumber: 2,
        title: 'Bật hiển thị 5–9 ứng viên chữ Hán & gõ cả cụm',
        durationLabel: '2 phút',
        toolLabel: 'Bộ Gõ Pinyin',
        description:
          'Tập thói quen gõ liền 2–4 âm tiết cùng lúc (ví dụ "mingtianjian" → 明天见) thay vì gõ rời từng chữ một để bộ gõ tự lọc từ đồng âm chính xác tới 95%.',
        actionTab: 'practice',
        actionSubTab: 'typing',
      },
      {
        stepNumber: 3,
        title: 'Kiểm tra bẫy chính tả mỗi lần gõ sai không ra chữ',
        durationLabel: 'Hằng ngày',
        toolLabel: 'Tự sửa phát âm',
        description:
          'Nếu bạn gõ một từ mà không thấy chữ Hán hiện ra, 90% là bạn đang nhầm -n/-ng, zh/z, ch/c, sh/s hoặc quên dùng "v" cho "ü"! Đây chính là máy soi lỗi phát âm miễn phí tốt nhất.',
        tipVi: 'Gặp từ không gõ ra được, kiểm tra lại ngay trong Bảng Pinyin & Sổ Tay Tra Cứu.',
        actionTab: 'pronunciation',
        actionSubTab: 'pinyin',
      },
    ],
  },
] as const;

/**
 * Printable Mi-zi-ge / Tian-zi-ge A4 Worksheet Presets.
 */
export const WORKSHEET_PRESETS: readonly WorksheetPreset[] = [
  {
    id: 'ws-strokes8',
    title: '8 Nét Cơ Bản & Chữ Mẫu 永',
    subtitle: 'Khởi động Tuần 1 — cảm giác cầm bút, trục giữa và 8 thế nét gốc',
    category: 'strokes',
    recommendedGrid: 'mizige',
    recommendedCols: 10,
    chars: [
      { char: '永', pinyin: 'yǒng', note: '8 nét gốc' },
      { char: '一', pinyin: 'yī', note: 'Ngang' },
      { char: '丨', pinyin: 'shù', note: 'Sổ' },
      { char: '丿', pinyin: 'piě', note: 'Phẩy' },
      { char: '丶', pinyin: 'diǎn', note: 'Chấm' },
      { char: '乙', pinyin: 'yǐ', note: 'Cong móc' },
      { char: '亅', pinyin: 'gōu', note: 'Sổ móc' },
      { char: '十', pinyin: 'shí', note: 'Ngang → Sổ' },
    ],
  },
  {
    id: 'ws-stage1',
    title: 'Chặng 1 — 16 Chữ Nét Đơn & Khung Gốc',
    subtitle: 'Bộ luyện tay hoàn chỉnh cho Tuần 1 (1–4 nét chuẩn bút thuận)',
    category: 'stages',
    recommendedGrid: 'mizige',
    recommendedCols: 10,
    chars: [
      { char: '一', pinyin: 'yī' },
      { char: '二', pinyin: 'èr' },
      { char: '三', pinyin: 'sān' },
      { char: '十', pinyin: 'shí' },
      { char: '人', pinyin: 'rén' },
      { char: '八', pinyin: 'bā' },
      { char: '大', pinyin: 'dà' },
      { char: '小', pinyin: 'xiǎo' },
      { char: '口', pinyin: 'kǒu' },
      { char: '日', pinyin: 'rì' },
      { char: '月', pinyin: 'yuè' },
      { char: '山', pinyin: 'shān' },
      { char: '上', pinyin: 'shàng' },
      { char: '下', pinyin: 'xià' },
      { char: '土', pinyin: 'tǔ' },
      { char: '女', pinyin: 'nǚ' },
    ],
  },
  {
    id: 'ws-stage2',
    title: 'Chặng 2 — 16 Chữ Tượng Hình & Số Đếm',
    subtitle: 'Luyện nét cong móc, khung kín và cân đối ngũ hành (Tuần 2)',
    category: 'stages',
    recommendedGrid: 'mizige',
    recommendedCols: 10,
    chars: [
      { char: '木', pinyin: 'mù' },
      { char: '火', pinyin: 'huǒ' },
      { char: '水', pinyin: 'shuǐ' },
      { char: '天', pinyin: 'tiān' },
      { char: '太', pinyin: 'tài' },
      { char: '手', pinyin: 'shǒu' },
      { char: '中', pinyin: 'zhōng' },
      { char: '四', pinyin: 'sì' },
      { char: '五', pinyin: 'wǔ' },
      { char: '六', pinyin: 'liù' },
      { char: '七', pinyin: 'qī' },
      { char: '九', pinyin: 'jiǔ' },
      { char: '不', pinyin: 'bù' },
      { char: '书', pinyin: 'shū' },
      { char: '汉', pinyin: 'hàn' },
      { char: '本', pinyin: 'běn' },
    ],
  },
  {
    id: 'ws-radicals-top20',
    title: '20 Bộ Thủ Quan Trọng Nhất',
    subtitle: 'Luyện tay 20 bộ thủ xuất hiện trong > 60% chữ HSK 1–2',
    category: 'radicals',
    recommendedGrid: 'mizige',
    recommendedCols: 10,
    chars: [
      { char: '人', pinyin: 'rén', note: 'Nhân' },
      { char: '口', pinyin: 'kǒu', note: 'Khẩu' },
      { char: '女', pinyin: 'nǚ', note: 'Nữ' },
      { char: '子', pinyin: 'zǐ', note: 'Tử' },
      { char: '手', pinyin: 'shǒu', note: 'Thủ' },
      { char: '心', pinyin: 'xīn', note: 'Tâm' },
      { char: '目', pinyin: 'mù', note: 'Mục' },
      { char: '耳', pinyin: 'ěr', note: 'Nhĩ' },
      { char: '足', pinyin: 'zú', note: 'Túc' },
      { char: '言', pinyin: 'yán', note: 'Ngôn' },
      { char: '日', pinyin: 'rì', note: 'Nhật' },
      { char: '水', pinyin: 'shuǐ', note: 'Thủy' },
      { char: '火', pinyin: 'huǒ', note: 'Hỏa' },
      { char: '木', pinyin: 'mù', note: 'Mộc' },
      { char: '土', pinyin: 'tǔ', note: 'Thổ' },
      { char: '山', pinyin: 'shān', note: 'Sơn' },
      { char: '门', pinyin: 'mén', note: 'Môn' },
      { char: '贝', pinyin: 'bèi', note: 'Bối' },
      { char: '走', pinyin: 'zǒu', note: 'Tẩu' },
      { char: '寸', pinyin: 'cùn', note: 'Thốn' },
    ],
  },
  {
    id: 'ws-hsk1-core',
    title: '20 Chữ Nền Tảng Giao Tiếp HSK 1',
    subtitle: 'Những chữ xuất hiện trong hầu hết các câu thực chiến hằng ngày',
    category: 'hsk1',
    recommendedGrid: 'tianzige',
    recommendedCols: 10,
    chars: [
      { char: '你', pinyin: 'nǐ' },
      { char: '我', pinyin: 'wǒ' },
      { char: '他', pinyin: 'tā' },
      { char: '们', pinyin: 'men' },
      { char: '好', pinyin: 'hǎo' },
      { char: '是', pinyin: 'shì' },
      { char: '很', pinyin: 'hěn' },
      { char: '的', pinyin: 'de' },
      { char: '这', pinyin: 'zhè' },
      { char: '没', pinyin: 'méi' },
      { char: '在', pinyin: 'zài' },
      { char: '去', pinyin: 'qù' },
      { char: '来', pinyin: 'lái' },
      { char: '吃', pinyin: 'chī' },
      { char: '喝', pinyin: 'hē' },
      { char: '看', pinyin: 'kàn' },
      { char: '说', pinyin: 'shuō' },
      { char: '学', pinyin: 'xué' },
      { char: '汉', pinyin: 'hàn' },
      { char: '语', pinyin: 'yǔ' },
    ],
  },
  {
    id: 'ws-anki-custom',
    title: 'Bộ Chữ Từ Hàng Đợi Anki Của Bạn',
    subtitle: 'Tự động lấy chữ từ Hàng Đợi Kèm Anki hoặc dán bất kỳ câu/từ nào để in tờ A4',
    category: 'anki',
    recommendedGrid: 'mizige',
    recommendedCols: 10,
    chars: [
      { char: '你', pinyin: 'nǐ' },
      { char: '好', pinyin: 'hǎo' },
      { char: '学', pinyin: 'xué' },
      { char: '习', pinyin: 'xí' },
      { char: '汉', pinyin: 'hàn' },
      { char: '语', pinyin: 'yǔ' },
      { char: '中', pinyin: 'zhōng' },
      { char: '国', pinyin: 'guó' },
    ],
  },
] as const;

export function getStudyGuideById(id: string): StudyGuideDoc | undefined {
  return STUDY_GUIDES.find((g) => g.id === id);
}

export function getWorksheetPresetById(id: string): WorksheetPreset | undefined {
  return WORKSHEET_PRESETS.find((w) => w.id === id);
}
