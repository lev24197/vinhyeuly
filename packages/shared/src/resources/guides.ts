import type { StudyGuideDoc, WorksheetPreset } from './types.js';

/**
 * Plain-Vietnamese Study Guides for Vietnamese Beginners in Học Tiếng Trung.
 */
export const STUDY_GUIDES: readonly StudyGuideDoc[] = [
  {
    id: 'guide-anki-30min',
    title: 'Lịch Học Gọn Nhẹ 15–20 Phút Mỗi Ngày',
    subtitle: 'Cách kết hợp thẻ học hằng ngày và luyện thêm để tiến bộ đều mà không quá tải',
    category: 'anki-workflow',
    badge: 'Lịch học mỗi ngày',
    introVi:
      'Người mới bắt đầu không cần học hàng tiếng mỗi ngày. Chỉ cần 15–20 phút đều đặn theo đúng thứ tự: xem bài học hôm nay, tập đọc to theo giọng mẫu, rồi tập viết vài chữ quen thuộc.',
    steps: [
      {
        stepNumber: 1,
        title: 'Hoàn thành 1 bài học trong Lộ trình 60 ngày',
        durationLabel: '8–10 phút',
        toolLabel: 'Học ngay',
        description:
          'Mở bài học hôm nay, đọc chậm phần Lý thuyết có hình minh họa rồi làm hết 5–7 câu thực hành ngắn ngay sau đó. Mỗi ngày chỉ cần trọn vẹn 1 bài là đủ.',
        tipVi: 'Nếu thấy mỏi mắt, bạn có thể bật "Chữ lớn dễ đọc" hoặc "Chế độ tối" ở mục Tôi.',
        actionTab: 'home',
      },
      {
        stepNumber: 2,
        title: 'Luyện đọc 4 dấu giọng & nghe phân biệt âm',
        durationLabel: '4 phút',
        toolLabel: 'Luyện nói & 4 dấu giọng',
        description:
          'Đọc thử 2–3 cặp tiếng có dấu giọng khác nhau bằng micro, hoặc nghe chọn các cặp âm dễ nhầm để tai và miệng quen dần nhịp tiếng Trung.',
        tipVi: 'Không cần nói to — chỉ cần nói rõ từng tiếng một theo đường độ cao mẫu.',
        actionTab: 'tones',
      },
      {
        stepNumber: 3,
        title: 'Tập viết 3–5 chữ bạn muốn nhớ mặt chữ',
        durationLabel: '4 phút',
        toolLabel: 'Viết chữ chấm điểm',
        description:
          'Dán hoặc chọn 3–5 chữ Hán bạn hay quên, xem nét mẫu chạy một lượt rồi tô theo và thử tự viết trên ô vuông. Chỉ cần viết đúng thứ tự nét vài lần là nhớ rất lâu.',
        tipVi: 'Cuối tuần bạn có thể in 1 tờ giấy ô vuông ra viết tay bằng bút cho quen tay.',
        actionTab: 'writing',
      },
      {
        stepNumber: 4,
        title: 'Ôn lại 2 phút những điểm bạn hay nhầm',
        durationLabel: '2 phút',
        toolLabel: 'Ôn nhanh chỗ hay nhầm',
        description:
          'Mở mục Tôi hoặc trang Học ngay để xem điểm nào mình vừa làm sai nhiều nhất, rồi bấm "Ôn lại 2 phút" để sửa dứt điểm ngay trong ngày.',
        tipVi: 'Sửa ngay lúc mới nhầm giúp lần sau gặp lại không bị vấp nữa.',
        actionTab: 'home',
      },
    ],
    checklist: [
      {
        title: 'Học đều mỗi ngày tốt hơn học dồn',
        detail: '15 phút mỗi ngày trong 60 ngày hiệu quả hơn rất nhiều so với học dồn 3 tiếng chỉ vào cuối tuần.',
        tag: 'Nhịp học bền bỉ',
      },
      {
        title: 'Gặp chữ na ná nhau hãy mang ra tập viết',
        detail: 'Ví dụ cặp 人/入, 大/太/天, 日/目, 买/卖 — viết chậm từng nét giúp phân biệt rõ ngay.',
        tag: 'Mẹo nhớ mặt chữ',
      },
      {
        title: 'Đọc to thành tiếng mỗi khi bấm nghe',
        detail: 'Mỗi lần bấm nút Nghe mẫu, hãy đọc nhẩm hoặc đọc thành tiếng ngay theo giọng đọc để miệng quen âm.',
        tag: 'Mẹo mở miệng',
      },
    ],
  },
  {
    id: 'guide-immersion',
    title: 'Cách Luyện Tai Nghe Tự Nhiên Cho Người Mới Bắt Đầu',
    subtitle: 'Chọn nội dung nói chậm, dễ hiểu để tai mở dần mà không thấy nản',
    category: 'immersion',
    badge: 'Mẹo luyện nghe',
    introVi:
      'Người mới bắt đầu không nên bật phim nói quá nhanh vì nghe không kịp sẽ dễ nản. Hãy nghe những câu chậm, rõ ràng kèm hình ảnh minh họa, mỗi ngày chỉ 5 phút là tai sẽ tiến bộ rõ rệt.',
    links: [
      {
        title: 'Video kể chuyện tiếng Trung siêu chậm có hình vẽ',
        platform: 'YouTube (Miễn phí)',
        level: 'Người mới bắt đầu',
        description:
          'Các video kể chuyện hằng ngày bằng tiếng Trung chậm rãi, lặp lại mẫu câu quen thuộc kèm hình vẽ để bạn tự hiểu ý mà không cần dịch từng chữ.',
        usageTip: 'Xem 1 đoạn 5 phút mỗi ngày, chú ý cách người nói lên xuống giọng ở cuối câu.',
      },
      {
        title: 'Hội thoại đời sống ngắn tốc độ chậm',
        platform: 'Nghe trên điện thoại',
        level: 'Cơ bản',
        description:
          'Các đoạn đối thoại ngắn 2–3 phút về chào hỏi, mua đồ, gọi món, hỏi đường — sát với những tình huống bạn học trong lộ trình 60 ngày.',
        usageTip: 'Nghe lần 1 đoán ý → Nghe lần 2 nhìn phiên âm → Đọc lặp lại 3 câu hay dùng nhất.',
      },
      {
        title: 'Luyện nghe 10 cặp âm dễ nhầm ngay trong ứng dụng',
        platform: 'Có sẵn ngay trên máy',
        level: 'Mọi ngày học',
        description:
          'Tập phân biệt các cặp âm người Việt hay nghe lẫn như b/p, d/t, z/zh, c/ch, s/sh, u/ü ngay trong mục Luyện thêm.',
        usageTip: 'Chỉ cần nghe chủ động 5 phút mỗi tối, tai bạn sẽ tách âm rất rõ chỉ sau 2 tuần.',
      },
    ],
    checklist: [
      {
        title: 'Quy tắc 3 lượt nghe (5 phút)',
        detail: 'Lượt 1 nghe đoán ý → Lượt 2 dừng từng câu đọc theo → Lượt 3 nghe lại một mạch không nhìn chữ.',
        tag: 'Nghe chủ động',
      },
      {
        title: 'Gắn âm thanh với hình ảnh thực tế',
        detail: 'Nghe cụm quen thuộc hãy hình dung ngay tình huống thật (ví dụ nghe "hěn rè" nghĩ ngay trời đang rất nóng).',
        tag: 'Nhớ tự nhiên',
      },
    ],
  },
  {
    id: 'guide-ime-setup',
    title: 'Cách Cài & Tập Gõ Chữ Tiếng Trung Trên Điện Thoại',
    subtitle: 'Gõ chữ không dấu cực nhanh, nhớ mặt chữ lâu hơn mỗi ngày',
    category: 'ime-setup',
    badge: 'Gõ chữ tiếng Trung',
    introVi:
      'Gõ chữ tiếng Trung bằng phiên âm rất dễ: bạn chỉ cần gõ chữ cái không dấu rồi chạm chọn chữ Hán hiện ra. Việc chọn đúng chữ cũng giúp bạn nhớ mặt chữ nhanh hơn.',
    steps: [
      {
        stepNumber: 1,
        title: 'Thêm bàn phím Tiếng Trung (Giản thể) trên điện thoại',
        durationLabel: '1 phút',
        toolLabel: 'iPhone / Android / Máy tính',
        description:
          'Mở Sổ tay tóm tắt số 6 để xem từng bước bật bàn phím Tiếng Trung (Giản thể) dạng gõ chữ cái chuẩn. Chỉ mất chưa tới 1 phút là gõ được ngay.',
      },
      {
        stepNumber: 2,
        title: 'Gõ liền cả cụm 2–4 tiếng rồi chọn chữ',
        durationLabel: '2 phút',
        toolLabel: 'Mẹo gõ nhanh',
        description:
          'Thay vì gõ từng chữ lẻ, hãy gõ liền cả cụm (ví dụ gõ "nihao" sẽ hiện ngay 你好, gõ "mingtianjian" hiện 明天见) để máy gợi ý đúng ngay chữ đầu tiên.',
        actionTab: 'pinyin',
      },
      {
        stepNumber: 3,
        title: 'Gõ không ra chữ thì kiểm tra lại âm đầu và vần',
        durationLabel: 'Hằng ngày',
        toolLabel: 'Bảng phát âm & khẩu hình',
        description:
          'Nếu gõ mãi không thấy chữ cần tìm, thường là do nhầm vần -n/-ng, lưỡi phẳng/uốn lưỡi (z/zh, c/ch, s/sh) hoặc quên bấm phím "v" thay cho chữ "ü".',
        tipVi: 'Mở Bảng phát âm & khẩu hình để kiểm tra cách đọc và cách gõ chuẩn ngay lập tức.',
        actionTab: 'pinyin',
      },
    ],
  },
] as const;

/**
 * Printable Square-Grid A4 Worksheet Presets.
 */
export const WORKSHEET_PRESETS: readonly WorksheetPreset[] = [
  {
    id: 'ws-strokes8',
    title: '8 Nét Cơ Bản & Chữ Mẫu 永',
    subtitle: 'Làm quen cách cầm bút, căn giữa ô và 8 nét viết gốc',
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
    title: 'Nhóm 1 — 16 Chữ Ít Nét Dễ Viết',
    subtitle: 'Bộ chữ 1–4 nét rất dễ bắt đầu cho tuần đầu tiên',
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
    title: 'Nhóm 2 — 16 Chữ Tượng Hình & Số Đếm',
    subtitle: 'Luyện nét cong móc, khung chữ và cân đối đều trong ô',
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
    title: '20 Bộ Thủ Hay Gặp Nhất',
    subtitle: '20 bộ chữ quen thuộc xuất hiện trong rất nhiều chữ Hán thông dụng',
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
    title: '20 Chữ Giao Tiếp Cơ Bản Hay Dùng',
    subtitle: 'Những chữ xuất hiện thường xuyên nhất trong câu nói hằng ngày',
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
    id: 'ws-travel-life',
    title: '20 Chữ Du Lịch & Đời Sống',
    subtitle: 'Những chữ hay gặp nhất trên biển báo, vé xe, thực đơn và hiệu thuốc khi đi chơi',
    category: 'hsk1',
    recommendedGrid: 'tianzige',
    recommendedCols: 10,
    chars: [
      { char: '药', pinyin: 'yào', note: 'Thuốc' },
      { char: '票', pinyin: 'piào', note: 'Vé' },
      { char: '房', pinyin: 'fáng', note: 'Phòng' },
      { char: '车', pinyin: 'chē', note: 'Xe' },
      { char: '路', pinyin: 'lù', note: 'Đường' },
      { char: '钱', pinyin: 'qián', note: 'Tiền' },
      { char: '块', pinyin: 'kuài', note: 'Đồng (tệ)' },
      { char: '茶', pinyin: 'chá', note: 'Trà' },
      { char: '水', pinyin: 'shuǐ', note: 'Nước' },
      { char: '饭', pinyin: 'fàn', note: 'Cơm' },
      { char: '吃', pinyin: 'chī', note: 'Ăn' },
      { char: '喝', pinyin: 'hē', note: 'Uống' },
      { char: '买', pinyin: 'mǎi', note: 'Mua' },
      { char: '热', pinyin: 'rè', note: 'Nóng' },
      { char: '冷', pinyin: 'lěng', note: 'Lạnh' },
      { char: '快', pinyin: 'kuài', note: 'Nhanh' },
      { char: '慢', pinyin: 'màn', note: 'Chậm' },
      { char: '左', pinyin: 'zuǒ', note: 'Trái' },
      { char: '右', pinyin: 'yòu', note: 'Phải' },
      { char: '外', pinyin: 'wài', note: 'Ngoài' },
    ],
  },
  {
    id: 'ws-anki-custom',
    title: 'Bộ Chữ Bạn Tự Chọn',
    subtitle: 'Lấy từ danh sách chữ bạn đã lưu hoặc dán bất kỳ chữ nào để in giấy ô vuông',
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
