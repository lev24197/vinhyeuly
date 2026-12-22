import { applyToneMark } from './toneMarks.js';
import type {
  DictationItem,
  FinalItem,
  InitialGroup,
  InitialGroupId,
  InitialItem,
  MandarinTone,
  MinimalPairPack,
  PinyinSyllableMeta,
  SandhiSyllableInput,
  ShadowingPhraseItem,
  SpellingRule,
  TonePairDrillItem,
} from './types.js';

/**
 * 21 Standard Mandarin Initials organized into 6 articulatory groups
 * tailored specifically for Vietnamese learners.
 */
export const INITIAL_GROUPS: readonly InitialGroup[] = [
  {
    id: 'labial',
    nameVi: 'Nhóm 1: Âm Môi (b p m f)',
    shortNameVi: 'Âm môi',
    subtitleVi: 'Hai môi chạm nhau hoặc răng trên chạm môi dưới',
    tongueZoneVi: 'Hai môi / Môi dưới + răng trên',
    articulationSummaryVi:
      'Điểm bẫy lớn nhất cho người Việt: b tiếng Trung KHÔNG rung dây thanh (nghe gần giống p nhẹ), còn p phải bật luồng hơi thật mạnh ra ngoài.',
    svgPoseId: 'labial',
    initials: [
      {
        symbol: 'b',
        groupId: 'labial',
        ipa: '[p]',
        aspirated: false,
        vietAnchor: 'Gần như "p" tiếng Việt (không bật hơi, không rung cổ như "b" Việt)',
        mouthTip: 'Khép nhẹ hai môi rồi mở dứt khoát, đặt tay trước miệng KHÔNG thấy gió mạnh.',
        confusionTrap: 'Tránh đọc thành "b" rung thanh của tiếng Việt (ba ≠ ba Việt).',
        exampleSyllable: 'ba',
        exampleTone: 1,
        exampleHanzi: '八',
      },
      {
        symbol: 'p',
        groupId: 'labial',
        ipa: '[pʰ]',
        aspirated: true,
        vietAnchor: 'Như "p" bật hơi cực mạnh (thổi rung tờ giấy trước miệng)',
        mouthTip: 'Nén hơi sau hai môi rồi bật mạnh một luồng khí rõ rệt.',
        confusionTrap: 'Nếu bật hơi quá nhẹ sẽ bị nghe nhầm thành "b" tiếng Trung.',
        exampleSyllable: 'pa',
        exampleTone: 4,
        exampleHanzi: '怕',
      },
      {
        symbol: 'm',
        groupId: 'labial',
        ipa: '[m]',
        aspirated: false,
        vietAnchor: 'Giống hệt chữ "m" tiếng Việt',
        mouthTip: 'Khép hai môi, cho hơi thoát qua khoang mũi.',
        exampleSyllable: 'ma',
        exampleTone: 1,
        exampleHanzi: '妈',
      },
      {
        symbol: 'f',
        groupId: 'labial',
        ipa: '[f]',
        aspirated: false,
        vietAnchor: 'Giống chữ "ph" tiếng Việt',
        mouthTip: 'Răng cửa trên chạm nhẹ mặt trong môi dưới, thổi hơi xát ra.',
        exampleSyllable: 'fa',
        exampleTone: 1,
        exampleHanzi: '发',
      },
    ],
  },
  {
    id: 'alveolar',
    nameVi: 'Nhóm 2: Đầu Lưỡi Giữa (d t n l)',
    shortNameVi: 'Đầu lưỡi',
    subtitleVi: 'Đầu lưỡi chạm sát chân răng trên (nướu lợi)',
    tongueZoneVi: 'Đầu lưỡi chạm lợi trên',
    articulationSummaryVi:
      'Chú ý cặp d / t: "d" tiếng Trung nghe như "t" không bật hơi của tiếng Việt (KHÔNG đọc là "đ" hay "d" Việt), còn "t" đọc gần giống "th" bật hơi mạnh.',
    svgPoseId: 'alveolar',
    initials: [
      {
        symbol: 'd',
        groupId: 'alveolar',
        ipa: '[t]',
        aspirated: false,
        vietAnchor: 'Giống chữ "t" tiếng Việt (không bật hơi)',
        mouthTip: 'Đầu lưỡi chạm lợi trên rồi bật nhẹ, không rung cổ họng.',
        confusionTrap: 'Tuyệt đối không đọc thành "đ" hay "d" tiếng Việt!',
        exampleSyllable: 'da',
        exampleTone: 4,
        exampleHanzi: '大',
      },
      {
        symbol: 't',
        groupId: 'alveolar',
        ipa: '[tʰ]',
        aspirated: true,
        vietAnchor: 'Giống "th" tiếng Việt nhưng bật luồng hơi sắc và dứt khoát hơn',
        mouthTip: 'Đầu lưỡi chạm lợi trên, nén khí rồi bật gió mạnh.',
        confusionTrap: 'Bật hơi yếu sẽ bị nghe thành "d" tiếng Trung.',
        exampleSyllable: 'ta',
        exampleTone: 1,
        exampleHanzi: '他',
      },
      {
        symbol: 'n',
        groupId: 'alveolar',
        ipa: '[n]',
        aspirated: false,
        vietAnchor: 'Giống chữ "n" tiếng Việt',
        mouthTip: 'Đầu lưỡi áp lợi trên, luồng khí đi qua mũi.',
        confusionTrap: 'Phân biệt rõ n và l (nǐ bạn ≠ lǐ trong).',
        exampleSyllable: 'ni',
        exampleTone: 3,
        exampleHanzi: '你',
      },
      {
        symbol: 'l',
        groupId: 'alveolar',
        ipa: '[l]',
        aspirated: false,
        vietAnchor: 'Giống chữ "l" tiếng Việt',
        mouthTip: 'Đầu lưỡi chạm lợi trên, hơi thoát ra hai bên cạnh lưỡi.',
        exampleSyllable: 'lai',
        exampleTone: 2,
        exampleHanzi: '来',
      },
    ],
  },
  {
    id: 'velar',
    nameVi: 'Nhóm 3: Âm Gốc Lưỡi (g k h)',
    shortNameVi: 'Gốc lưỡi',
    subtitleVi: 'Cuống lưỡi nâng lên chạm ngạc mềm',
    tongueZoneVi: 'Gốc lưỡi chạm ngạc mềm',
    articulationSummaryVi:
      'Người Việt hay đọc "g" thành "g" rung cổ hoặc "k" thiếu hơi. "g" giống "c/k" tiếng Việt không bật hơi; "k" giống "kh" bật mạnh; "h" xát nhẹ ở cổ hơn "h" Việt.',
    svgPoseId: 'velar',
    initials: [
      {
        symbol: 'g',
        groupId: 'velar',
        ipa: '[k]',
        aspirated: false,
        vietAnchor: 'Giống chữ "c/k" tiếng Việt (không bật hơi)',
        mouthTip: 'Cuống lưỡi nâng chạm vòm mềm rồi tách nhẹ, không rung cổ.',
        confusionTrap: 'Không đọc thành "g" tiếng Việt (gē nghe như "cưa", không phải "gưa").',
        exampleSyllable: 'ge',
        exampleTone: 1,
        exampleHanzi: '哥',
      },
      {
        symbol: 'k',
        groupId: 'velar',
        ipa: '[kʰ]',
        aspirated: true,
        vietAnchor: 'Giống "kh" bật hơi mạnh từ cuống lưỡi',
        mouthTip: 'Chặn luồng khí ở cuống lưỡi rồi bật hơi rõ ràng.',
        confusionTrap: 'Đừng đọc thành "c" không bật hơi (kàn ≠ gàn).',
        exampleSyllable: 'kan',
        exampleTone: 4,
        exampleHanzi: '看',
      },
      {
        symbol: 'h',
        groupId: 'velar',
        ipa: '[x]',
        aspirated: false,
        vietAnchor: 'Giữa "h" và "kh" nhẹ tiếng Việt',
        mouthTip: 'Cuống lưỡi tiến sát vòm mềm tạo khe hẹp, đẩy hơi xát nhẹ.',
        exampleSyllable: 'hao',
        exampleTone: 3,
        exampleHanzi: '好',
      },
    ],
  },
  {
    id: 'palatal',
    nameVi: 'Nhóm 4: Âm Mặt Lưỡi (j q x)',
    shortNameVi: 'Mặt lưỡi',
    subtitleVi: 'Mặt lưỡi dẹt ép ngạc cứng, khóe miệng kéo cười ngang',
    tongueZoneVi: 'Mặt lưỡi chạm ngạc cứng, đầu lưỡi tì răng dưới',
    articulationSummaryVi:
      'Quy tắc vàng: j, q, x CHỈ ghép với i và ü (viết bỏ 2 chấm thành u). Đầu lưỡi tì sau răng dưới, khóe miệng kéo dẹt như đang cười.',
    svgPoseId: 'palatal',
    initials: [
      {
        symbol: 'j',
        groupId: 'palatal',
        ipa: '[tɕ]',
        aspirated: false,
        vietAnchor: 'Gần "ch" Việt nhưng mặt lưỡi dẹt, môi kéo ngang, KHÔNG bật hơi',
        mouthTip: 'Đầu lưỡi tì răng cửa dưới, mặt lưỡi áp ngạc cứng rồi mở nhẹ.',
        confusionTrap: 'Không đọc tròn môi như "tr/ch" hay giống "z".',
        exampleSyllable: 'jia',
        exampleTone: 1,
        exampleHanzi: '家',
      },
      {
        symbol: 'q',
        groupId: 'palatal',
        ipa: '[tɕʰ]',
        aspirated: true,
        vietAnchor: 'Giống j nhưng BẬT HƠI mạnh qua khe mặt lưỡi dẹt',
        mouthTip: 'Cùng vị trí với j, kéo khóe miệng cười và bật luồng gió sắc.',
        confusionTrap: 'Đừng đọc thành "ch" uốn lưỡi hay "qu" tiếng Việt!',
        exampleSyllable: 'qi',
        exampleTone: 1,
        exampleHanzi: '七',
      },
      {
        symbol: 'x',
        groupId: 'palatal',
        ipa: '[ɕ]',
        aspirated: false,
        vietAnchor: 'Gần "x" Việt nhưng lưỡi phẳng sát ngạc cứng, âm mảnh và sáng',
        mouthTip: 'Đầu lưỡi hạ sau răng dưới, đẩy gió mảnh qua mặt lưỡi.',
        confusionTrap: 'Phân biệt x (lưỡi dẹt, đi với i/ü) với sh (uốn lưỡi) và s (đầu lưỡi).',
        exampleSyllable: 'xie',
        exampleTone: 4,
        exampleHanzi: '谢',
      },
    ],
  },
  {
    id: 'dental',
    nameVi: 'Nhóm 5: Đầu Lưỡi Trước (z c s)',
    shortNameVi: 'Lưỡi phẳng',
    subtitleVi: 'Đầu lưỡi duỗi thẳng chạm sát mặt sau răng cửa trên',
    tongueZoneVi: 'Đầu lưỡi phẳng chạm răng cửa',
    articulationSummaryVi:
      'Lưỡi tuyệt đối KHÔNG cong lên. Khi đi với "-i" (zi, ci, si), chữ i là nguyên âm ư-đầu-lưỡi (kéo dài âm xì), KHÔNG đọc là "i"!',
    svgPoseId: 'dental',
    initials: [
      {
        symbol: 'z',
        groupId: 'dental',
        ipa: '[ts]',
        aspirated: false,
        vietAnchor: 'Tổ hợp "ts" không bật hơi (đầu lưỡi chạm răng rồi xì cực gọn)',
        mouthTip: 'Đầu lưỡi phẳng chặn sau răng trên, mở khe nhỏ không thổi mạnh.',
        confusionTrap: 'Không đọc thành "d" Việt hay cong lưỡi như zh.',
        exampleSyllable: 'zai',
        exampleTone: 4,
        exampleHanzi: '在',
      },
      {
        symbol: 'c',
        groupId: 'dental',
        ipa: '[tsʰ]',
        aspirated: true,
        vietAnchor: 'Như "ts" BẬT HƠI mạnh qua kẽ răng (nghe xẹt rõ)',
        mouthTip: 'Cùng vị trí z nhưng bật một luồng khí dứt khoát qua đầu lưỡi.',
        confusionTrap: 'Dễ đọc nhầm thành "x" hoặc thiếu bật hơi thành z.',
        exampleSyllable: 'cai',
        exampleTone: 4,
        exampleHanzi: '菜',
      },
      {
        symbol: 's',
        groupId: 'dental',
        ipa: '[s]',
        aspirated: false,
        vietAnchor: 'Giống "x" tiếng Việt (đầu lưỡi thẳng, không cong)',
        mouthTip: 'Đầu lưỡi sát răng cửa, đẩy luồng gió xát mảnh.',
        confusionTrap: 'Không cong lưỡi (cong lưỡi sẽ biến thành sh).',
        exampleSyllable: 'san',
        exampleTone: 1,
        exampleHanzi: '三',
      },
    ],
  },
  {
    id: 'retroflex',
    nameVi: 'Nhóm 6: Đầu Lưỡi Sau / Uốn Lưỡi (zh ch sh r)',
    shortNameVi: 'Uốn lưỡi',
    subtitleVi: 'Đầu lưỡi cong nhẹ lên phía sau gờ lợi cứng',
    tongueZoneVi: 'Đầu lưỡi uốn lên sau lợi trên',
    articulationSummaryVi:
      'Cong đầu lưỡi lên vòm cứng trước khi bật âm. Khi ghép với "-i" (zhi, chi, shi, ri), đọc gần như "ư" giữ nguyên vị trí lưỡi cong, KHÔNG đọc là "i"!',
    svgPoseId: 'retroflex',
    initials: [
      {
        symbol: 'zh',
        groupId: 'retroflex',
        ipa: '[tʂ]',
        aspirated: false,
        vietAnchor: 'Gần "tr" miền Trung/Nam (uốn lưỡi, KHÔNG bật hơi)',
        mouthTip: 'Cong đầu lưỡi chạm vòm cứng sau lợi rồi mở gọn, không thổi gió mạnh.',
        confusionTrap: 'Người Việt miền Bắc dễ đọc phẳng lưỡi thành z.',
        exampleSyllable: 'zhong',
        exampleTone: 1,
        exampleHanzi: '中',
      },
      {
        symbol: 'ch',
        groupId: 'retroflex',
        ipa: '[tʂʰ]',
        aspirated: true,
        vietAnchor: 'Cong lưỡi như zh nhưng BẬT HƠI thật mạnh',
        mouthTip: 'Giữ lưỡi cong sát vòm cứng rồi bật hơi mạnh dứt khoát.',
        confusionTrap: 'Tránh đọc thành "ch" phẳng lưỡi (dễ nhầm c hoặc j).',
        exampleSyllable: 'chi',
        exampleTone: 1,
        exampleHanzi: '吃',
      },
      {
        symbol: 'sh',
        groupId: 'retroflex',
        ipa: '[ʂ]',
        aspirated: false,
        vietAnchor: 'Giống "s" nặng tiếng Việt (cong lưỡi xát hơi dày)',
        mouthTip: 'Cong đầu lưỡi gần vòm cứng, không chạm kín, thổi hơi dày.',
        confusionTrap: 'Phân biệt rõ sh (cong lưỡi) vs s (thẳng lưỡi) vs x (mặt lưỡi dẹt).',
        exampleSyllable: 'shi',
        exampleTone: 4,
        exampleHanzi: '是',
      },
      {
        symbol: 'r',
        groupId: 'retroflex',
        ipa: '[ʐ]',
        aspirated: false,
        vietAnchor: 'Uốn lưỡi như sh nhưng RUNG dây thanh (KHÔNG rung đầu lưỡi như "r" Việt)',
        mouthTip: 'Giữ lưỡi cong như sh, đồng thời bật tiếng rung nhẹ ở cổ họng.',
        confusionTrap: 'Không rung bần bật đầu lưỡi như chữ "r" tiếng Việt.',
        exampleSyllable: 'ren',
        exampleTone: 2,
        exampleHanzi: '人',
      },
    ],
  },
];

export const ALL_INITIALS: readonly InitialItem[] = INITIAL_GROUPS.flatMap((g) => g.initials);

export const YW_SPELLING_EXPLANATION = {
  titleVi: 'Chú ý quan trọng về y và w',
  bodyVi:
    'Tiếng Trung tiêu chuẩn chỉ có đúng 21 thanh mẫu. Hai chữ y và w KHÔNG phải thanh mẫu mới — chúng chỉ là ký hiệu chính tả viết thay cho âm tiết không có thanh mẫu mở đầu bằng i, u hoặc ü (ví dụ: i → yi, u → wu, ü → yu, ia → ya, ua → wa) để khi viết liền các âm tiết không bị dính vào nhau.',
  examples: [
    { raw: 'i / in / ing', written: 'yi / yin / ying', noteVi: 'Thêm y phía trước' },
    { raw: 'ia / ie / iao / ian', written: 'ya / ye / yao / yan', noteVi: 'Đổi i đầu thành y' },
    { raw: 'u / ua / uo / uai', written: 'wu / wa / wo / wai', noteVi: 'u đứng riêng → wu; còn lại đổi u → w' },
    { raw: 'ü / üe / üan / ün', written: 'yu / yue / yuan / yun', noteVi: 'Thêm y và bỏ hai chấm trên ü' },
  ],
} as const;

/**
 * 36 Standard Mandarin Finals:
 * 6 simple + 13 compound + 8 front-nasal (-n) + 8 back-nasal (-ng) + 1 special (er) = 36
 */
export const MANDARIN_FINALS: readonly FinalItem[] = [
  // 6 Simple Finals
  {
    symbol: 'a',
    category: 'simple',
    ipa: '[a]',
    vietAnchor: 'Giống "a" tiếng Việt (mở miệng rộng, rõ)',
    mouthTip: 'Hạ hàm dưới thoải mái, lưỡi nằm thấp.',
    notesVi: 'Nguyên âm mở rộng nhất, luôn được ưu tiên đánh dấu thanh đầu tiên.',
    exampleSyllable: 'ma',
    exampleTone: 1,
    exampleHanzi: '妈',
  },
  {
    symbol: 'o',
    category: 'simple',
    ipa: '[o / uo]',
    vietAnchor: 'Tròn môi như "uô" ngắn (bo nghe gần "puô")',
    mouthTip: 'Chu tròn môi từ đầu âm, sau b/p/m/f có lướt nhẹ u→o.',
    notesVi: 'Khi đứng sau b, p, m, f đọc tròn môi gần "uô", không đọc bẹt thành "o" Việt.',
    exampleSyllable: 'wo',
    exampleTone: 3,
    exampleHanzi: '我',
  },
  {
    symbol: 'e',
    category: 'simple',
    ipa: '[ɤ]',
    vietAnchor: 'Giữa "ơ" và "ưa" tiếng Việt (đẩy lưỡi ra sau)',
    mouthTip: 'Môi mở vừa KHÔNG tròn, thân lưỡi kéo lùi về phía sau.',
    notesVi: 'Đừng đọc thành "e" tiếng Việt! (Chỉ trong ie/üe mới đọc gần "ê").',
    exampleSyllable: 'he',
    exampleTone: 1,
    exampleHanzi: '喝',
  },
  {
    symbol: 'i',
    category: 'simple',
    ipa: '[i / ɿ / ʅ]',
    vietAnchor: 'Đọc "i" bình thường — NHƯNG sau z/c/s/zh/ch/sh/r đọc như "ư" giữ nguyên lưỡi!',
    mouthTip: 'Kéo khóe miệng ngang khi đọc i thật; giữ nguyên đầu lưỡi khi đi với z/c/s/zh/ch/sh/r.',
    notesVi: 'Bẫy siêu phổ biến: shì (是) đọc gần "sư", KHÔNG đọc "si"!',
    exampleSyllable: 'ni',
    exampleTone: 3,
    exampleHanzi: '你',
  },
  {
    symbol: 'u',
    category: 'simple',
    ipa: '[u]',
    vietAnchor: 'Giống "u" tiếng Việt nhưng môi chu tròn chặt hơn',
    mouthTip: 'Chu môi tròn nhỏ ra phía trước, kéo thân lưỡi lùi sau.',
    notesVi: 'Chú ý: sau j/q/x/y, chữ "u" thực chất đọc là âm "ü"!',
    exampleSyllable: 'bu',
    exampleTone: 4,
    exampleHanzi: '不',
  },
  {
    symbol: 'ü',
    category: 'simple',
    ipa: '[y]',
    vietAnchor: 'Lưỡi nói chữ "i" NHƯNG môi chu tròn chặt như chữ "u" (giống âm u tiếng Pháp)',
    mouthTip: 'Bước 1: Đọc "i" dài. Bước 2: Giữ nguyên lưỡi, từ từ chu tròn môi lại như huýt sáo.',
    notesVi: 'Khác hẳn "uy" tiếng Việt! Không mở môi ra giữa chừng.',
    exampleSyllable: 'nü',
    exampleTone: 3,
    exampleHanzi: '女',
  },

  // 13 Compound Finals
  {
    symbol: 'ai',
    category: 'compound',
    ipa: '[aɪ]',
    vietAnchor: 'Giống "ai" tiếng Việt',
    mouthTip: 'Lướt nhanh từ miệng mở a sang i.',
    notesVi: 'Mở rõ a trước khi đóng nhẹ sang i.',
    exampleSyllable: 'lai',
    exampleTone: 2,
    exampleHanzi: '来',
  },
  {
    symbol: 'ei',
    category: 'compound',
    ipa: '[eɪ]',
    vietAnchor: 'Giống "ây" tiếng Việt',
    mouthTip: 'Bắt đầu ở ê rồi khép nhanh lên i.',
    notesVi: 'Không đọc bẹt thành "e-i" rời rạc.',
    exampleSyllable: 'mei',
    exampleTone: 2,
    exampleHanzi: '没',
  },
  {
    symbol: 'ao',
    category: 'compound',
    ipa: '[aʊ]',
    vietAnchor: 'Giống "ao" tiếng Việt (cuối âm hơi tròn môi hướng u)',
    mouthTip: 'Mở rộng a rồi chu nhẹ môi về o/u.',
    notesVi: 'Dấu thanh luôn đặt trên chữ a (hǎo).',
    exampleSyllable: 'hao',
    exampleTone: 3,
    exampleHanzi: '好',
  },
  {
    symbol: 'ou',
    category: 'compound',
    ipa: '[oʊ]',
    vietAnchor: 'Giống "âu" tiếng Việt (môi tròn hơn một chút)',
    mouthTip: 'Môi tròn ở o rồi thu nhỏ dần sang u.',
    notesVi: 'Dấu thanh đặt trên chữ o (dōu).',
    exampleSyllable: 'dou',
    exampleTone: 1,
    exampleHanzi: '都',
  },
  {
    symbol: 'ia',
    category: 'compound',
    ipa: '[ia]',
    vietAnchor: 'Lướt nhanh "i-a" thành một âm tiết gọn',
    mouthTip: 'Bắt đầu bằng i ngắn, mở miệng nhanh sang a.',
    notesVi: 'Không có thanh mẫu thì viết thành ya.',
    exampleSyllable: 'jia',
    exampleTone: 1,
    exampleHanzi: '家',
  },
  {
    symbol: 'ie',
    category: 'compound',
    ipa: '[iɛ]',
    vietAnchor: 'Gần "i-ê" gọn (âm e ở đây đọc mở gần ê, không đọc ơ)',
    mouthTip: 'Lướt nhanh i sang ê ngắn.',
    notesVi: 'Không có thanh mẫu thì viết ye.',
    exampleSyllable: 'xie',
    exampleTone: 4,
    exampleHanzi: '谢',
  },
  {
    symbol: 'ua',
    category: 'compound',
    ipa: '[ua]',
    vietAnchor: 'Giống "oa" tiếng Việt (môi tròn u lướt sang a)',
    mouthTip: 'Chu môi u ngắn rồi mở nhanh sang a.',
    notesVi: 'Không có thanh mẫu thì viết wa.',
    exampleSyllable: 'hua',
    exampleTone: 4,
    exampleHanzi: '话',
  },
  {
    symbol: 'uo',
    category: 'compound',
    ipa: '[uo]',
    vietAnchor: 'Giống "uô" tiếng Việt',
    mouthTip: 'Chu môi từ u lướt nhẹ sang o.',
    notesVi: 'Không có thanh mẫu thì viết wo.',
    exampleSyllable: 'guo',
    exampleTone: 2,
    exampleHanzi: '国',
  },
  {
    symbol: 'üe',
    writtenForm: 'ue (sau j/q/x)',
    category: 'compound',
    ipa: '[yɛ]',
    vietAnchor: 'Lướt nhanh từ "ü" tròn môi sang "ê"',
    mouthTip: 'Giữ môi tròn ở ü rồi thả nhẹ về ê.',
    notesVi: 'Sau j/q/x viết ue (xué), không có thanh mẫu viết yue (yuè).',
    exampleSyllable: 'xue',
    exampleTone: 2,
    exampleHanzi: '学',
  },
  {
    symbol: 'iao',
    category: 'compound',
    ipa: '[iaʊ]',
    vietAnchor: 'Lướt liền "i-eo / i-ao" trong một nhịp',
    mouthTip: 'i ngắn → a mở rõ → thu môi sang o/u.',
    notesVi: 'Không có thanh mẫu viết yao.',
    exampleSyllable: 'xiao',
    exampleTone: 3,
    exampleHanzi: '小',
  },
  {
    symbol: 'iou',
    writtenForm: 'iu (khi có thanh mẫu)',
    category: 'compound',
    ipa: '[ioʊ]',
    vietAnchor: 'Đọc "iêu" gọn (lưu ý vẫn có âm o/ơ lướt nhẹ ở giữa)',
    mouthTip: 'Lướt nhanh i → ơ ngắn → u, không đọc cụt thành "iu" Việt.',
    notesVi: 'Viết rút gọn thành iu khi có thanh mẫu; dấu thanh đánh trên u (liù).',
    exampleSyllable: 'liu',
    exampleTone: 4,
    exampleHanzi: '六',
  },
  {
    symbol: 'uai',
    category: 'compound',
    ipa: '[uaɪ]',
    vietAnchor: 'Giống "oai" tiếng Việt',
    mouthTip: 'Chu môi u ngắn → mở a → khép i.',
    notesVi: 'Không có thanh mẫu viết wai.',
    exampleSyllable: 'kuai',
    exampleTone: 4,
    exampleHanzi: '快',
  },
  {
    symbol: 'uei',
    writtenForm: 'ui (khi có thanh mẫu)',
    category: 'compound',
    ipa: '[ueɪ]',
    vietAnchor: 'Đọc gần "uây" (nhất là Thanh 3, 4; Thanh 1, 2 nghe gần "uy" mềm)',
    mouthTip: 'Chu môi u → lướt ê nhẹ → i.',
    notesVi: 'Viết rút gọn thành ui khi có thanh mẫu; dấu thanh đánh trên i (duì, shuǐ).',
    exampleSyllable: 'shui',
    exampleTone: 3,
    exampleHanzi: '水',
  },

  // 8 Front Nasal Finals (-n)
  {
    symbol: 'an',
    category: 'nasal-n',
    ipa: '[an]',
    vietAnchor: 'Giống "an" tiếng Việt, kết thúc bằng đầu lưỡi chạm lợi trên',
    mouthTip: 'Mở a rồi nâng đầu lưỡi áp sát lợi trên để đóng âm -n.',
    notesVi: 'Âm mũi trước: cảm nhận rung nhẹ ở đầu mũi/lợi trên.',
    exampleSyllable: 'san',
    exampleTone: 1,
    exampleHanzi: '三',
  },
  {
    symbol: 'en',
    category: 'nasal-n',
    ipa: '[ən]',
    vietAnchor: 'Giống "ân" tiếng Việt',
    mouthTip: 'Miệng thả lỏng ở ơ rồi nâng đầu lưỡi đóng -n.',
    notesVi: 'Không đọc thành "en" tiếng Việt (rén đọc gần "dân", không phải "zen")!',
    exampleSyllable: 'ren',
    exampleTone: 2,
    exampleHanzi: '人',
  },
  {
    symbol: 'in',
    category: 'nasal-n',
    ipa: '[in]',
    vietAnchor: 'Giống "in" tiếng Việt (gọn, đầu lưỡi chạm lợi)',
    mouthTip: 'Giữ lưỡi cao ở i rồi khép đầu lưỡi đóng -n.',
    notesVi: 'Phân biệt kỹ với -ing (xīn tim ≠ xīng sao).',
    exampleSyllable: 'xin',
    exampleTone: 1,
    exampleHanzi: '新',
  },
  {
    symbol: 'ün',
    writtenForm: 'un (sau j/q/x)',
    category: 'nasal-n',
    ipa: '[yn]',
    vietAnchor: 'Bắt đầu bằng "ü" tròn môi rồi đóng đầu lưỡi -n',
    mouthTip: 'Giữ môi tròn ü trong nửa đầu rồi đưa đầu lưỡi lên lợi.',
    notesVi: 'Sau j/q/x viết un (jūn, qún); không có thanh mẫu viết yun.',
    exampleSyllable: 'yun',
    exampleTone: 2,
    exampleHanzi: '云',
  },
  {
    symbol: 'ian',
    category: 'nasal-n',
    ipa: '[iɛn]',
    vietAnchor: 'Đọc gần "i-en" (chữ a bị kéo hẹp gần e, KHÔNG đọc "i-an")!',
    mouthTip: 'Lướt i sang e mở rồi đóng đầu lưỡi -n.',
    notesVi: 'Bẫy cực hay gặp: tiān (天) đọc gần "thiên", KHÔNG đọc "thi-an"!',
    exampleSyllable: 'tian',
    exampleTone: 1,
    exampleHanzi: '天',
  },
  {
    symbol: 'uan',
    category: 'nasal-n',
    ipa: '[uan]',
    vietAnchor: 'Giống "oan" tiếng Việt',
    mouthTip: 'Chu môi u ngắn → mở a → đóng đầu lưỡi -n.',
    notesVi: 'Không có thanh mẫu viết wan.',
    exampleSyllable: 'huan',
    exampleTone: 1,
    exampleHanzi: '欢',
  },
  {
    symbol: 'üan',
    writtenForm: 'uan (sau j/q/x)',
    category: 'nasal-n',
    ipa: '[yɛn]',
    vietAnchor: 'Đọc gần "uy-en" (bắt đầu từ ü tròn môi, a hẹp thành e)',
    mouthTip: 'Chu môi ü → lướt e → đóng đầu lưỡi -n.',
    notesVi: 'Sau j/q/x viết uan (quán, xuǎn); không có thanh mẫu viết yuan (yuǎn).',
    exampleSyllable: 'yuan',
    exampleTone: 3,
    exampleHanzi: '远',
  },
  {
    symbol: 'uen',
    writtenForm: 'un (khi có thanh mẫu)',
    category: 'nasal-n',
    ipa: '[uən]',
    vietAnchor: 'Giống "uân" tiếng Việt (nhớ có âm ơ ngắn ở giữa)',
    mouthTip: 'Chu môi u → lướt ơ → đóng đầu lưỡi -n.',
    notesVi: 'Viết rút gọn thành un sau thanh mẫu (chūn, lùn); không thanh mẫu viết wen.',
    exampleSyllable: 'wen',
    exampleTone: 4,
    exampleHanzi: '问',
  },

  // 8 Back Nasal Finals (-ng)
  {
    symbol: 'ang',
    category: 'nasal-ng',
    ipa: '[ɑŋ]',
    vietAnchor: 'Giống "ang" tiếng Việt (vang sâu hơn ở gốc lưỡi)',
    mouthTip: 'Mở miệng rộng rồi nâng gốc lưỡi chạm vòm mềm đóng -ng.',
    notesVi: 'Đầu lưỡi KHÔNG chạm lợi trên — âm vang sâu phía sau.',
    exampleSyllable: 'shang',
    exampleTone: 4,
    exampleHanzi: '上',
  },
  {
    symbol: 'eng',
    category: 'nasal-ng',
    ipa: '[əŋ]',
    vietAnchor: 'Giống "âng" tiếng Việt (không đọc "eng"!)',
    mouthTip: 'Giữ lưỡi ở ơ rồi nâng gốc lưỡi đóng -ng.',
    notesVi: 'Bẫy phổ biến: péng (朋) đọc gần "phâng", KHÔNG đọc "peng"!',
    exampleSyllable: 'peng',
    exampleTone: 2,
    exampleHanzi: '朋',
  },
  {
    symbol: 'ing',
    category: 'nasal-ng',
    ipa: '[iŋ]',
    vietAnchor: 'Gần "ing / i-âng" (nghe dày và vang phía sau hơn "inh" Việt)',
    mouthTip: 'Giữ lưỡi ở i rồi kéo gốc lưỡi về sau đóng -ng.',
    notesVi: 'Khác biệt rõ với -in: tīng (nghe) sâu và ngân hơn xīn.',
    exampleSyllable: 'ting',
    exampleTone: 1,
    exampleHanzi: '听',
  },
  {
    symbol: 'ong',
    category: 'nasal-ng',
    ipa: '[ʊŋ]',
    vietAnchor: 'Giống "ung" tròn môi tiếng Việt (KHÔNG đọc "ong"!)',
    mouthTip: 'Chu môi tròn như u rồi đóng bằng gốc lưỡi -ng.',
    notesVi: 'zhōng (中) đọc gần "trung", dōng (东) đọc gần "tung".',
    exampleSyllable: 'zhong',
    exampleTone: 1,
    exampleHanzi: '中',
  },
  {
    symbol: 'iang',
    category: 'nasal-ng',
    ipa: '[iɑŋ]',
    vietAnchor: 'Lướt nhanh "i-ang" vang sâu',
    mouthTip: 'i ngắn → mở rộng a → đóng gốc lưỡi -ng.',
    notesVi: 'Không có thanh mẫu viết yang.',
    exampleSyllable: 'xiang',
    exampleTone: 3,
    exampleHanzi: '想',
  },
  {
    symbol: 'uang',
    category: 'nasal-ng',
    ipa: '[uɑŋ]',
    vietAnchor: 'Giống "oang" tiếng Việt',
    mouthTip: 'Chu môi u ngắn → mở rộng a → đóng gốc lưỡi -ng.',
    notesVi: 'Không có thanh mẫu viết wang.',
    exampleSyllable: 'huang',
    exampleTone: 2,
    exampleHanzi: '黄',
  },
  {
    symbol: 'ueng',
    category: 'nasal-ng',
    ipa: '[uəŋ]',
    vietAnchor: 'Chỉ xuất hiện đứng một mình dưới dạng "weng" (đọc gần "uâng")',
    mouthTip: 'Chu môi u → ơ → đóng gốc lưỡi -ng.',
    notesVi: 'Không ghép sau thanh mẫu nào; chỉ tồn tại âm tiết wēng / wěng / wèng.',
    exampleSyllable: 'weng',
    exampleTone: 1,
    exampleHanzi: '翁',
  },
  {
    symbol: 'iong',
    category: 'nasal-ng',
    ipa: '[yŋ / iʊŋ]',
    vietAnchor: 'Lướt nhanh "i-ung" (môi tròn về sau)',
    mouthTip: 'Bắt đầu từ i/ü rồi khép tròn môi về ung.',
    notesVi: 'Chỉ ghép với j, q, x (jiǒng, qióng, xióng) và viết thành yong khi đứng riêng.',
    exampleSyllable: 'yong',
    exampleTone: 4,
    exampleHanzi: '用',
  },

  // 1 Special Retroflex Final
  {
    symbol: 'er',
    category: 'special',
    ipa: '[ɚ]',
    vietAnchor: 'Đọc "ơ" rồi cong đầu lưỡi lên phía vòm miệng ở nửa sau âm tiết',
    mouthTip: 'Bắt đầu như "ơ" mở nhẹ, ngay sau đó uốn đầu lưỡi cong ngược lên (không chạm vòm).',
    notesVi: 'Luôn đứng độc lập thành âm tiết (èr số 2, ér con trai) và tạo đuôi uốn lưỡi (érhuà).',
    exampleSyllable: 'er',
    exampleTone: 4,
    exampleHanzi: '二',
  },
];

/**
 * 5 Essential Official Hanyu Pinyin Spelling Rules
 */
export const PINYIN_SPELLING_RULES: readonly SpellingRule[] = [
  {
    id: 'jqxy-umlaut',
    order: 1,
    titleVi: 'Quy tắc bỏ 2 chấm trên ü sau j, q, x, y',
    summaryVi:
      'Âm j, q, x và y KHÔNG BAO GIỜ đi với u thật, nên khi ghép với ü/üe/üan/ün thì bỏ 2 chấm viết thành u (nhưng vẫn đọc là ü!). Ngược lại, n và l đi được với cả u lẫn ü nên BẮT BUỘC giữ 2 chấm ở nü, lü.',
    examples: [
      { raw: 'j + ü / q + üe / x + ün', written: 'ju / que / xun', noteVi: 'Bỏ 2 chấm nhưng vẫn đọc ü' },
      { raw: 'n + ü / l + ü', written: 'nü / lü', noteVi: 'Giữ nguyên 2 chấm để phân biệt với nu / lu' },
    ],
  },
  {
    id: 'yw-zero-initial',
    order: 2,
    titleVi: 'Quy tắc thêm y / w cho âm tiết không có thanh mẫu',
    summaryVi:
      'Các vận mẫu bắt đầu bằng i, u, ü khi đứng một mình không được để nguyên mà phải mượn y hoặc w đứng đầu để tách ranh giới âm tiết rõ ràng.',
    examples: [
      { raw: 'i, in, ing → thêm y', written: 'yi, yin, ying', noteVi: 'Các vận mẫu i khác đổi i → y (ya, ye, yan)' },
      { raw: 'u → wu; ua, uo → wa, wo', written: 'wu, wa, wo', noteVi: 'ü đổi thành yu (yu, yue, yuan, yun)' },
    ],
  },
  {
    id: 'shortened-finals',
    order: 3,
    titleVi: 'Quy tắc rút gọn nguyên âm giữa: iou → iu, uei → ui, uen → un',
    summaryVi:
      'Khi có thanh mẫu đứng trước, 3 vận mẫu iou, uei, uen được viết ngắn lại thành iu, ui, un để gọn mắt. Tuy nhiên khi phát âm (nhất là Thanh 3 và Thanh 4), bạn vẫn lướt nhẹ âm giữa!',
    examples: [
      { raw: 'l + iou (4)', written: 'liù', noteVi: 'Vẫn lướt nhẹ "i-ơu", không đọc cụt' },
      { raw: 'd + uei (4) / l + uen (4)', written: 'duì / lùn', noteVi: 'Đọc gần "tuây" / "luân"' },
    ],
  },
  {
    id: 'tone-mark-priority',
    order: 4,
    titleVi: 'Thứ tự đặt dấu thanh: a → o → e → i/u/ü (ngoại lệ iu / ui)',
    summaryVi:
      'Gặp a đánh trên a; không có a tìm o hoặc e; nếu i và u đi liền nhau (iu hoặc ui) thì luôn đánh dấu thanh lên nguyên âm ĐỨNG SAU!',
    examples: [
      { raw: 'hao (3) / shuo (1) / xie (4)', written: 'hǎo / shuō / xiè', noteVi: 'Ưu tiên a > o > e' },
      { raw: 'liu (2) / gui (4)', written: 'liú / guì', noteVi: 'Ngoại lệ iu / ui: đánh nguyên âm sau' },
    ],
  },
  {
    id: 'apostrophe-separator',
    order: 5,
    titleVi: 'Dấu tách âm tiết (\') trước a, o, e',
    summaryVi:
      'Khi âm tiết thứ hai bắt đầu bằng a, o, e và viết liền sau âm tiết thứ nhất dễ gây nhầm lẫn ranh giới, bắt buộc chèn dấu nháy đơn (\') ở giữa.',
    examples: [
      { raw: 'xi + an (Tây An)', written: "Xī'ān", noteVi: 'Tránh nhầm với xian (trước/tiên)' },
      { raw: 'pi + ao (áo lông)', written: "pí'ǎo", noteVi: 'Tránh nhầm với piao (vé)' },
    ],
  },
];

/**
 * Complete valid standard Putonghua Pinyin syllable inventory by initial row (~405 valid syllables).
 * Verified against standard Hanyu Pinyin Fang'an & Xinhua Zidian syllable table.
 */
export const VALID_SYLLABLES_BY_INITIAL: Readonly<Record<string, readonly string[]>> = {
  '': [
    'a', 'o', 'e', 'er', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng',
    'yi', 'ya', 'ye', 'yao', 'you', 'yan', 'yin', 'yang', 'ying', 'yong',
    'wu', 'wa', 'wo', 'wai', 'wei', 'wan', 'wen', 'wang', 'weng',
    'yu', 'yue', 'yuan', 'yun',
  ],
  b: [
    'ba', 'bo', 'bai', 'bei', 'bao', 'ban', 'ben', 'bang', 'beng',
    'bi', 'bie', 'biao', 'bian', 'bin', 'bing', 'bu',
  ],
  p: [
    'pa', 'po', 'pai', 'pei', 'pao', 'pou', 'pan', 'pen', 'pang', 'peng',
    'pi', 'pie', 'piao', 'pian', 'pin', 'ping', 'pu',
  ],
  m: [
    'ma', 'mo', 'me', 'mai', 'mei', 'mao', 'mou', 'man', 'men', 'mang', 'meng',
    'mi', 'mie', 'miao', 'miu', 'mian', 'min', 'ming', 'mu',
  ],
  f: ['fa', 'fo', 'fei', 'fou', 'fan', 'fen', 'fang', 'feng', 'fu'],
  d: [
    'da', 'de', 'dai', 'dei', 'dao', 'dou', 'dan', 'den', 'dang', 'deng', 'dong',
    'di', 'dia', 'die', 'diao', 'diu', 'dian', 'ding',
    'du', 'duo', 'dui', 'duan', 'dun',
  ],
  t: [
    'ta', 'te', 'tai', 'tei', 'tao', 'tou', 'tan', 'tang', 'teng', 'tong',
    'ti', 'tie', 'tiao', 'tian', 'ting',
    'tu', 'tuo', 'tui', 'tuan', 'tun',
  ],
  n: [
    'na', 'ne', 'nai', 'nei', 'nao', 'nou', 'nan', 'nen', 'nang', 'neng', 'nong',
    'ni', 'nie', 'niao', 'niu', 'nian', 'nin', 'niang', 'ning',
    'nu', 'nuo', 'nuan', 'nü', 'nüe',
  ],
  l: [
    'la', 'lo', 'le', 'lai', 'lei', 'lao', 'lou', 'lan', 'lang', 'leng', 'long',
    'li', 'lia', 'lie', 'liao', 'liu', 'lian', 'lin', 'liang', 'ling',
    'lu', 'luo', 'luan', 'lun', 'lü', 'lüe',
  ],
  g: [
    'ga', 'ge', 'gai', 'gei', 'gao', 'gou', 'gan', 'gen', 'gang', 'geng', 'gong',
    'gu', 'gua', 'guo', 'guai', 'gui', 'guan', 'gun', 'guang',
  ],
  k: [
    'ka', 'ke', 'kai', 'kei', 'kao', 'kou', 'kan', 'ken', 'kang', 'keng', 'kong',
    'ku', 'kua', 'kuo', 'kuai', 'kui', 'kuan', 'kun', 'kuang',
  ],
  h: [
    'ha', 'he', 'hai', 'hei', 'hao', 'hou', 'han', 'hen', 'hang', 'heng', 'hong',
    'hu', 'hua', 'huo', 'huai', 'hui', 'huan', 'hun', 'huang',
  ],
  j: [
    'ji', 'jia', 'jie', 'jiao', 'jiu', 'jian', 'jin', 'jiang', 'jing', 'jiong',
    'ju', 'jue', 'juan', 'jun',
  ],
  q: [
    'qi', 'qia', 'qie', 'qiao', 'qiu', 'qian', 'qin', 'qiang', 'qing', 'qiong',
    'qu', 'que', 'quan', 'qun',
  ],
  x: [
    'xi', 'xia', 'xie', 'xiao', 'xiu', 'xian', 'xin', 'xiang', 'xing', 'xiong',
    'xu', 'xue', 'xuan', 'xun',
  ],
  z: [
    'za', 'ze', 'zi', 'zai', 'zei', 'zao', 'zou', 'zan', 'zen', 'zang', 'zeng', 'zong',
    'zu', 'zuo', 'zui', 'zuan', 'zun',
  ],
  c: [
    'ca', 'ce', 'ci', 'cai', 'cao', 'cou', 'can', 'cen', 'cang', 'ceng', 'cong',
    'cu', 'cuo', 'cui', 'cuan', 'cun',
  ],
  s: [
    'sa', 'se', 'si', 'sai', 'sao', 'sou', 'san', 'sen', 'sang', 'seng', 'song',
    'su', 'suo', 'sui', 'suan', 'sun',
  ],
  zh: [
    'zha', 'zhe', 'zhi', 'zhai', 'zhei', 'zhao', 'zhou', 'zhan', 'zhen', 'zhang', 'zheng', 'zhong',
    'zhu', 'zhua', 'zhuo', 'zhuai', 'zhui', 'zhuan', 'zhun', 'zhuang',
  ],
  ch: [
    'cha', 'che', 'chi', 'chai', 'chao', 'chou', 'chan', 'chen', 'chang', 'cheng', 'chong',
    'chu', 'chua', 'chuo', 'chuai', 'chui', 'chuan', 'chun', 'chuang',
  ],
  sh: [
    'sha', 'she', 'shi', 'shai', 'shei', 'shao', 'shou', 'shan', 'shen', 'shang', 'sheng',
    'shu', 'shua', 'shuo', 'shuai', 'shui', 'shuan', 'shun', 'shuang',
  ],
  r: [
    're', 'ri', 'rao', 'rou', 'ran', 'ren', 'rang', 'reng', 'rong',
    'ru', 'ruo', 'rui', 'ruan', 'run',
  ],
};

/**
 * Curated high-frequency HSK 1–2 anchor characters for common syllables across 4 tones
 * (used purely for TTS audio fidelity & optional jump-to-writing — ZERO vocab flashcard decks).
 */
export const SYLLABLE_SAMPLE_HANZI: Readonly<
  Record<string, Partial<Record<MandarinTone, string>>>
> = {
  ma: { 1: '妈', 2: '麻', 3: '马', 4: '骂', 5: '吗' },
  ba: { 1: '八', 2: '拔', 3: '把', 4: '爸', 5: '吧' },
  pa: { 1: '趴', 2: '爬', 4: '怕' },
  da: { 1: '搭', 2: '答', 3: '打', 4: '大' },
  ta: { 1: '他', 3: '塔', 4: '踏' },
  ni: { 1: '妮', 2: '泥', 3: '你', 4: '逆' },
  hao: { 1: '蒿', 2: '豪', 3: '好', 4: '号' },
  wo: { 1: '窝', 3: '我', 4: '握' },
  shi: { 1: '师', 2: '十', 3: '使', 4: '是' },
  si: { 1: '思', 3: '死', 4: '四' },
  zhi: { 1: '知', 2: '直', 3: '纸', 4: '至' },
  zi: { 1: '资', 3: '子', 4: '字' },
  chi: { 1: '吃', 2: '迟', 3: '尺', 4: '翅' },
  ci: { 1: '疵', 2: '词', 3: '此', 4: '次' },
  ri: { 4: '日' },
  ren: { 2: '人', 3: '忍', 4: '认' },
  zhong: { 1: '中', 3: '种', 4: '重' },
  guo: { 1: '锅', 2: '国', 3: '果', 4: '过' },
  han: { 1: '酣', 2: '寒', 3: '喊', 4: '汉' },
  yu: { 1: '迂', 2: '鱼', 3: '语', 4: '玉' },
  xue: { 1: '靴', 2: '学', 3: '雪', 4: '血' },
  xi: { 1: '西', 2: '习', 3: '洗', 4: '细' },
  ji: { 1: '机', 2: '级', 3: '几', 4: '记' },
  qi: { 1: '七', 2: '骑', 3: '起', 4: '气' },
  ju: { 1: '居', 2: '局', 3: '举', 4: '句' },
  qu: { 1: '区', 2: '渠', 3: '取', 4: '去' },
  xu: { 1: '需', 2: '徐', 3: '许', 4: '续' },
  nü: { 3: '女' },
  lü: { 2: '驴', 3: '旅', 4: '绿' },
  nu: { 2: '奴', 3: '努', 4: '怒' },
  lu: { 1: '噜', 2: '炉', 3: '鲁', 4: '路' },
  ge: { 1: '哥', 2: '格', 3: '葛', 4: '个' },
  ke: { 1: '科', 2: '咳', 3: '可', 4: '课' },
  he: { 1: '喝', 2: '和', 4: '贺' },
  bu: { 1: '逋', 2: '勃', 3: '补', 4: '不' },
  yi: { 1: '一', 2: '姨', 3: '椅', 4: '意' },
  er: { 2: '儿', 3: '耳', 4: '二' },
  san: { 1: '三', 3: '伞', 4: '散' },
  wu: { 1: '屋', 2: '无', 3: '五', 4: '物' },
  liu: { 1: '溜', 2: '流', 3: '柳', 4: '六' },
  jiu: { 1: '究', 3: '九', 4: '就' },
  tian: { 1: '天', 2: '甜', 3: '舔' },
  shui: { 2: '谁', 3: '水', 4: '睡' },
  cha: { 1: '插', 2: '茶', 3: '衩', 4: '差' },
  cai: { 1: '猜', 2: '才', 3: '彩', 4: '菜' },
  zai: { 1: '灾', 3: '仔', 4: '在' },
  xie: { 1: '些', 2: '鞋', 3: '写', 4: '谢' },
  lai: { 2: '来', 4: '赖' },
  kan: { 1: '刊', 3: '砍', 4: '看' },
  ting: { 1: '听', 2: '停', 3: '挺' },
  shuo: { 1: '说', 4: '硕' },
  du: { 1: '都', 2: '读', 3: '堵', 4: '度' },
  xin: { 1: '新', 2: '寻', 4: '信' },
  xing: { 1: '星', 2: '行', 3: '醒', 4: '姓' },
  men: { 1: '闷', 2: '门', 5: '们' },
  meng: { 1: '蒙', 2: '萌', 3: '猛', 4: '梦' },
  mai: { 2: '埋', 3: '买', 4: '卖' },
  bei: { 1: '杯', 3: '北', 4: '被' },
  pei: { 1: '胚', 2: '陪', 4: '配' },
  mei: { 2: '没', 3: '美', 4: '妹' },
  peng: { 1: '烹', 2: '朋', 3: '捧', 4: '碰' },
  you: { 1: '优', 2: '游', 3: '有', 4: '右' },
  jia: { 1: '家', 2: '夹', 3: '假', 4: '架' },
  xiao: { 1: '消', 3: '小', 4: '笑' },
  shang: { 1: '商', 3: '赏', 4: '上' },
  xia: { 1: '虾', 2: '霞', 4: '下' },
  ming: { 2: '明', 3: '皿', 4: '命' },
  jin: { 1: '今', 3: '紧', 4: '进' },
  jing: { 1: '京', 3: '井', 4: '静' },
  nan: { 2: '男', 3: '腩', 4: '难' },
  nang: { 2: '囊' },
  lan: { 2: '蓝', 3: '懒', 4: '烂' },
  lang: { 2: '狼', 3: '朗', 4: '浪' },
  fan: { 1: '翻', 2: '烦', 3: '反', 4: '饭' },
  fang: { 1: '方', 2: '房', 3: '访', 4: '放' },
  wen: { 1: '温', 2: '文', 3: '稳', 4: '问' },
  hen: { 2: '痕', 3: '很', 4: '恨' },
  qing: { 1: '清', 2: '晴', 3: '请', 4: '庆' },
  duan: { 1: '端', 3: '短', 4: '段' },
  gui: { 1: '归', 3: '鬼', 4: '贵' },
  kui: { 1: '亏', 2: '葵', 4: '愧' },
  gao: { 1: '高', 3: '搞', 4: '告' },
  kao: { 3: '考', 4: '靠' },
  dan: { 1: '单', 3: '胆', 4: '但' },
  tan: { 1: '摊', 2: '谈', 3: '毯', 4: '探' },
  bai: { 1: '掰', 2: '白', 3: '百', 4: '拜' },
  pai: { 1: '拍', 2: '排', 4: '派' },
  zhai: { 1: '摘', 2: '宅', 3: '窄', 4: '债' },
};

const INITIAL_TO_GROUP: Readonly<Record<string, InitialGroupId | 'zero'>> = {
  '': 'zero',
  b: 'labial',
  p: 'labial',
  m: 'labial',
  f: 'labial',
  d: 'alveolar',
  t: 'alveolar',
  n: 'alveolar',
  l: 'alveolar',
  g: 'velar',
  k: 'velar',
  h: 'velar',
  j: 'palatal',
  q: 'palatal',
  x: 'palatal',
  z: 'dental',
  c: 'dental',
  s: 'dental',
  zh: 'retroflex',
  ch: 'retroflex',
  sh: 'retroflex',
  r: 'retroflex',
};

function inferSyllableTip(initial: string, final: string): { vietTip?: string; trapId?: string } {
  if ((initial === 'z' || initial === 'c' || initial === 's') && final === 'i') {
    return {
      vietTip: 'Chữ "i" sau z/c/s KHÔNG đọc là i — giữ nguyên đầu lưỡi phẳng kéo dài gần âm "ư".',
      trapId: initial === 'z' ? 'z-zh' : initial === 'c' ? 'c-ch' : 's-sh',
    };
  }
  if ((initial === 'zh' || initial === 'ch' || initial === 'sh' || initial === 'r') && final === 'i') {
    return {
      vietTip: 'Chữ "i" sau zh/ch/sh/r KHÔNG đọc là i — giữ nguyên đầu lưỡi uốn cong đọc gần "ư".',
      trapId: initial === 'zh' ? 'z-zh' : initial === 'ch' ? 'c-ch' : 's-sh',
    };
  }
  if ((initial === 'j' || initial === 'q' || initial === 'x') && final.startsWith('u')) {
    return {
      vietTip: 'Sau j/q/x chữ "u" thực chất là âm ü (tròn môi + lưỡi chữ i)!',
      trapId: 'u-umlaut',
    };
  }
  if (final.includes('ü')) {
    return {
      vietTip: 'Giữ lưỡi vị trí chữ "i" đồng thời chu tròn môi chặt như "u".',
      trapId: 'u-umlaut',
    };
  }
  if (initial === 'b' || initial === 'p') {
    return {
      vietTip:
        initial === 'b'
          ? 'Không bật hơi, không rung cổ (gần "p" nhẹ tiếng Việt).'
          : 'Bật luồng hơi thật mạnh từ hai môi!',
      trapId: 'b-p',
    };
  }
  if (initial === 'd' || initial === 't') {
    return {
      vietTip:
        initial === 'd'
          ? 'Đọc như "t" không bật hơi (không đọc là đ!).'
          : 'Bật hơi mạnh như "th" dứt khoát.',
      trapId: 'd-t',
    };
  }
  if (initial === 'g' || initial === 'k') {
    return {
      vietTip:
        initial === 'g'
          ? 'Đọc như "c/k" không bật hơi (không rung cổ).'
          : 'Bật hơi mạnh từ gốc lưỡi.',
      trapId: 'g-k',
    };
  }
  if (final.endsWith('ng')) {
    return {
      vietTip: 'Âm mũi sau (-ng): nâng cuống lưỡi chạm vòm mềm, đầu lưỡi thả tự do.',
      trapId: 'n-ng',
    };
  }
  if (final.endsWith('n')) {
    return {
      vietTip: 'Âm mũi trước (-n): đóng âm bằng đầu lưỡi áp sát lợi trên.',
      trapId: 'n-ng',
    };
  }
  return {};
}

export const ALL_VALID_SYLLABLES: readonly PinyinSyllableMeta[] = Object.entries(
  VALID_SYLLABLES_BY_INITIAL
).flatMap(([initial, list]) =>
  list.map((syllable) => {
    const final = initial ? syllable.slice(initial.length) : syllable;
    const groupId = INITIAL_TO_GROUP[initial] ?? 'zero';
    const { vietTip, trapId } = inferSyllableTip(initial, final);
    return {
      syllable,
      initial,
      final,
      groupId,
      tones: [1, 2, 3, 4] as MandarinTone[],
      sampleHanzi: SYLLABLE_SAMPLE_HANZI[syllable] ?? {},
      vietTip,
      trapId,
    };
  })
);

const VALID_SYLLABLE_MAP = new Map<string, PinyinSyllableMeta>(
  ALL_VALID_SYLLABLES.map((item) => [item.syllable, item])
);

export function isValidPinyinSyllable(raw: string): boolean {
  const key = raw.trim().toLowerCase().replace(/v/g, 'ü');
  return VALID_SYLLABLE_MAP.has(key);
}

export function getSyllableMeta(raw: string): PinyinSyllableMeta | undefined {
  const key = raw.trim().toLowerCase().replace(/v/g, 'ü');
  return VALID_SYLLABLE_MAP.get(key);
}

export function getSyllablesByGroup(
  group: InitialGroupId | 'zero' | 'all'
): readonly PinyinSyllableMeta[] {
  if (group === 'all') return ALL_VALID_SYLLABLES;
  return ALL_VALID_SYLLABLES.filter((s) => s.groupId === group);
}

export function getInitialGroupById(id: InitialGroupId): InitialGroup {
  return INITIAL_GROUPS.find((g) => g.id === id) ?? INITIAL_GROUPS[0];
}

/**
 * 10 Vietnamese Minimal-Pair Packs targeting the exact Mandarin sounds Vietnamese learners confuse.
 */
export const MINIMAL_PAIR_PACKS: readonly MinimalPairPack[] = [
  {
    id: 'b-p',
    pairLabel: 'b / p',
    category: 'aspiration',
    mouthPoseA: 'labial',
    mouthPoseB: 'labial',
    vietTrapTitle: 'Không bật hơi (b) vs Bật hơi mạnh (p)',
    mouthContrastVi:
      'Cả hai đều khép hai môi và KHÔNG rung cổ. Khác biệt duy nhất: đặt mảnh giấy trước miệng — "b" giữ giấy đứng yên, "p" thổi giấy bay mạnh.',
    items: [
      {
        id: 'bp-1',
        a: { syllable: 'ba', tone: 1, marked: 'bā', hanzi: '八' },
        b: { syllable: 'pa', tone: 1, marked: 'pā', hanzi: '趴' },
        tipVi: 'bā nhẹ gọn như "pa" Việt; pā bật luồng gió mạnh.',
      },
      {
        id: 'bp-2',
        a: { syllable: 'bai', tone: 2, marked: 'bái', hanzi: '白' },
        b: { syllable: 'pai', tone: 2, marked: 'pái', hanzi: '排' },
        tipVi: 'Nghe tiếng gió "phựt" bật ra ngay đầu âm pái.',
      },
      {
        id: 'bp-3',
        a: { syllable: 'bei', tone: 4, marked: 'bèi', hanzi: '被' },
        b: { syllable: 'pei', tone: 4, marked: 'pèi', hanzi: '配' },
        tipVi: 'Đừng đọc bèi thành "b" rung thanh của tiếng Việt.',
      },
      {
        id: 'bp-4',
        a: { syllable: 'bao', tone: 3, marked: 'bǎo', hanzi: '饱' },
        b: { syllable: 'pao', tone: 3, marked: 'pǎo', hanzi: '跑' },
        tipVi: 'Cùng Thanh 3 trầm — phân biệt hoàn toàn ở độ bật hơi môi.',
      },
    ],
  },
  {
    id: 'd-t',
    pairLabel: 'd / t',
    category: 'aspiration',
    mouthPoseA: 'alveolar',
    mouthPoseB: 'alveolar',
    vietTrapTitle: 'd (như "t" Việt) vs t (bật hơi như "th")',
    mouthContrastVi:
      'Đầu lưỡi đều chạm lợi trên. "d" bật nhẹ không gió (giống t Việt); "t" nén hơi rồi bật mạnh (giống th Việt sắc gọn).',
    items: [
      {
        id: 'dt-1',
        a: { syllable: 'da', tone: 4, marked: 'dà', hanzi: '大' },
        b: { syllable: 'ta', tone: 4, marked: 'tà', hanzi: '踏' },
        tipVi: 'dà đọc gần "ta" nặng giọng, tuyệt đối không đọc "đa".',
      },
      {
        id: 'dt-2',
        a: { syllable: 'dan', tone: 1, marked: 'dān', hanzi: '单' },
        b: { syllable: 'tan', tone: 1, marked: 'tān', hanzi: '摊' },
        tipVi: 'tān có luồng hơi bật mạnh rõ rệt đầu âm.',
      },
      {
        id: 'dt-3',
        a: { syllable: 'dou', tone: 1, marked: 'dōu', hanzi: '都' },
        b: { syllable: 'tou', tone: 1, marked: 'tōu', hanzi: '偷' },
        tipVi: 'Giữ nguyên cao độ Thanh 1, chỉ thay đổi lực bật hơi ở đầu lưỡi.',
      },
      {
        id: 'dt-4',
        a: { syllable: 'di', tone: 4, marked: 'dì', hanzi: '地' },
        b: { syllable: 'ti', tone: 4, marked: 'tì', hanzi: '替' },
        tipVi: 'dì gọn không gió vs tì bật gió sắc.',
      },
    ],
  },
  {
    id: 'g-k',
    pairLabel: 'g / k',
    category: 'aspiration',
    mouthPoseA: 'velar',
    mouthPoseB: 'velar',
    vietTrapTitle: 'g (như "c/k" Việt) vs k (bật hơi "kh")',
    mouthContrastVi:
      'Cuống lưỡi chạm ngạc mềm. "g" không bật hơi và không rung cổ (giống c Việt); "k" bật hơi mạnh rõ tiếng gió.',
    items: [
      {
        id: 'gk-1',
        a: { syllable: 'ge', tone: 1, marked: 'gē', hanzi: '哥' },
        b: { syllable: 'ke', tone: 1, marked: 'kē', hanzi: '科' },
        tipVi: 'gē gần "cưa" không hơi; kē bật mạnh "khưa".',
      },
      {
        id: 'gk-2',
        a: { syllable: 'gao', tone: 4, marked: 'gào', hanzi: '告' },
        b: { syllable: 'kao', tone: 4, marked: 'kào', hanzi: '靠' },
        tipVi: 'Lắng nghe tiếng bật hơi ở cổ họng khi bắt đầu kào.',
      },
      {
        id: 'gk-3',
        a: { syllable: 'gui', tone: 4, marked: 'guì', hanzi: '贵' },
        b: { syllable: 'kui', tone: 4, marked: 'kuì', hanzi: '愧' },
        tipVi: 'Vận mẫu ui (uây) giống nhau, tách biệt bằng bật hơi gốc lưỡi.',
      },
      {
        id: 'gk-4',
        a: { syllable: 'gan', tone: 4, marked: 'gàn', hanzi: '干' },
        b: { syllable: 'kan', tone: 4, marked: 'kàn', hanzi: '看' },
        tipVi: 'kàn phải có hơi bật mạnh trước khi vào vần an.',
      },
    ],
  },
  {
    id: 'z-zh',
    pairLabel: 'z / zh',
    category: 'sibilant',
    mouthPoseA: 'dental',
    mouthPoseB: 'retroflex',
    vietTrapTitle: 'Đầu lưỡi thẳng (z) vs Uốn lưỡi (zh)',
    mouthContrastVi:
      '"z" duỗi đầu lưỡi phẳng chạm mặt sau răng cửa (âm mảnh, sáng). "zh" cong đầu lưỡi lên sau lợi (âm trầm, dày hơn).',
    items: [
      {
        id: 'zzh-1',
        a: { syllable: 'zi', tone: 4, marked: 'zì', hanzi: '字' },
        b: { syllable: 'zhi', tone: 4, marked: 'zhì', hanzi: '至' },
        tipVi: 'Cả hai đều KHÔNG đọc "i": zì mảnh phẳng lưỡi, zhì dày cong lưỡi.',
      },
      {
        id: 'zzh-2',
        a: { syllable: 'zai', tone: 4, marked: 'zài', hanzi: '在' },
        b: { syllable: 'zhai', tone: 4, marked: 'zhài', hanzi: '债' },
        tipVi: 'zài giữ lưỡi sát răng; zhài uốn đầu lưỡi trước khi mở sang ai.',
      },
      {
        id: 'zzh-3',
        a: { syllable: 'zong', tone: 1, marked: 'zōng', hanzi: '宗' },
        b: { syllable: 'zhong', tone: 1, marked: 'zhōng', hanzi: '中' },
        tipVi: 'zhōng nghe trầm và dày hơn hẳn zōng.',
      },
      {
        id: 'zzh-4',
        a: { syllable: 'zuo', tone: 4, marked: 'zuò', hanzi: '坐' },
        b: { syllable: 'zhuo', tone: 1, marked: 'zhuō', hanzi: '桌' },
        tipVi: 'Chú ý độ cong lưỡi ngay trước khi chu môi sang uo.',
      },
    ],
  },
  {
    id: 'c-ch',
    pairLabel: 'c / ch',
    category: 'sibilant',
    mouthPoseA: 'dental',
    mouthPoseB: 'retroflex',
    vietTrapTitle: 'Bật hơi thẳng lưỡi (c) vs Bật hơi uốn lưỡi (ch)',
    mouthContrastVi:
      'Cả hai đều BẬT HƠI MẠNH. "c" bật hơi qua kẽ răng mảnh sắc (ts-h); "ch" bật hơi dày từ đầu lưỡi uốn cong.',
    items: [
      {
        id: 'cch-1',
        a: { syllable: 'ci', tone: 4, marked: 'cì', hanzi: '次' },
        b: { syllable: 'chi', tone: 1, marked: 'chī', hanzi: '吃' },
        tipVi: 'cì xẹt sắc qua răng; chī cong lưỡi dày hơi.',
      },
      {
        id: 'cch-2',
        a: { syllable: 'cai', tone: 4, marked: 'cài', hanzi: '菜' },
        b: { syllable: 'chai', tone: 1, marked: 'chāi', hanzi: '拆' },
        tipVi: 'Nghe rõ tiếng gió sắc của c vs gió dày của ch.',
      },
      {
        id: 'cch-3',
        a: { syllable: 'can', tone: 1, marked: 'cān', hanzi: '餐' },
        b: { syllable: 'chan', tone: 3, marked: 'chǎn', hanzi: '产' },
        tipVi: 'Đầu lưỡi thẳng cho cān, cong đầu lưỡi cho chǎn.',
      },
      {
        id: 'cch-4',
        a: { syllable: 'cu', tone: 1, marked: 'cū', hanzi: '粗' },
        b: { syllable: 'chu', tone: 1, marked: 'chū', hanzi: '出' },
        tipVi: 'Cùng Thanh 1 & vận mẫu u — chỉ khác vị trí uốn lưỡi.',
      },
    ],
  },
  {
    id: 's-sh',
    pairLabel: 's / sh',
    category: 'sibilant',
    mouthPoseA: 'dental',
    mouthPoseB: 'retroflex',
    vietTrapTitle: 'Xát thẳng lưỡi (s) vs Xát uốn lưỡi (sh)',
    mouthContrastVi:
      '"s" giống x Việt (đầu lưỡi phẳng, gió cao tần sắc). "sh" giống s nặng cong lưỡi (gió trầm, dày, tròn hơn).',
    items: [
      {
        id: 'ssh-1',
        a: { syllable: 'si', tone: 4, marked: 'sì', hanzi: '四' },
        b: { syllable: 'shi', tone: 4, marked: 'shì', hanzi: '是' },
        tipVi: 'Cặp kinh điển số 4 (sì) vs là (shì): thẳng lưỡi vs uốn lưỡi!',
      },
      {
        id: 'ssh-2',
        a: { syllable: 'san', tone: 1, marked: 'sān', hanzi: '三' },
        b: { syllable: 'shan', tone: 1, marked: 'shān', hanzi: '山' },
        tipVi: 'sān (số 3) xì mảnh vs shān (núi) xì dày cong lưỡi.',
      },
      {
        id: 'ssh-3',
        a: { syllable: 'su', tone: 4, marked: 'sù', hanzi: '速' },
        b: { syllable: 'shu', tone: 1, marked: 'shū', hanzi: '书' },
        tipVi: 'Giữ lưỡi uốn ngay cả khi môi chu tròn cho shū.',
      },
      {
        id: 'ssh-4',
        a: { syllable: 'sao', tone: 3, marked: 'sǎo', hanzi: '扫' },
        b: { syllable: 'shao', tone: 3, marked: 'shǎo', hanzi: '少' },
        tipVi: 'Nghe độ trầm dày của gió đầu âm shǎo.',
      },
    ],
  },
  {
    id: 'z-c',
    pairLabel: 'z / c',
    category: 'aspiration',
    mouthPoseA: 'dental',
    mouthPoseB: 'dental',
    vietTrapTitle: 'Không bật hơi (z) vs Bật hơi (c) đầu lưỡi',
    mouthContrastVi:
      'Vị trí lưỡi giống hệt nhau (thẳng sát răng cửa). "z" mở nhẹ gọn; "c" bật luồng hơi xẹt mạnh qua kẽ răng.',
    items: [
      {
        id: 'zc-1',
        a: { syllable: 'zai', tone: 4, marked: 'zài', hanzi: '在' },
        b: { syllable: 'cai', tone: 4, marked: 'cài', hanzi: '菜' },
        tipVi: 'zài êm gọn; cài bật gió "ts-h" thật rõ.',
      },
      {
        id: 'zc-2',
        a: { syllable: 'zao', tone: 3, marked: 'zǎo', hanzi: '早' },
        b: { syllable: 'cao', tone: 3, marked: 'cǎo', hanzi: '草' },
        tipVi: 'Cùng Thanh 3 — tập trung vào lực hơi bật ở cǎo.',
      },
      {
        id: 'zc-3',
        a: { syllable: 'zi', tone: 3, marked: 'zǐ', hanzi: '子' },
        b: { syllable: 'ci', tone: 3, marked: 'cǐ', hanzi: '此' },
        tipVi: 'cǐ có tiếng gió bật sắc trước nguyên âm.',
      },
      {
        id: 'zc-4',
        a: { syllable: 'zuo', tone: 4, marked: 'zuò', hanzi: '做' },
        b: { syllable: 'cuo', tone: 4, marked: 'cuò', hanzi: '错' },
        tipVi: 'Phân biệt zuò (làm) và cuò (sai) bằng bật hơi!',
      },
    ],
  },
  {
    id: 'j-q-x',
    pairLabel: 'j / q / x',
    category: 'palatal',
    mouthPoseA: 'palatal',
    mouthPoseB: 'palatal',
    vietTrapTitle: 'Bộ 3 mặt lưỡi: j (không hơi) / q (bật hơi) / x (xát mảnh)',
    mouthContrastVi:
      'Cả 3 đều tì đầu lưỡi sau răng dưới, mặt lưỡi dẹt ép ngạc cứng, khóe miệng cười ngang. j không bật hơi, q bật hơi mạnh, x chỉ xát nhẹ.',
    items: [
      {
        id: 'jqx-1',
        a: { syllable: 'ji', tone: 1, marked: 'jī', hanzi: '机' },
        b: { syllable: 'qi', tone: 1, marked: 'qī', hanzi: '七' },
        tipVi: 'jī mở êm không gió; qī bật luồng gió sắc qua mặt lưỡi cười.',
      },
      {
        id: 'jqx-2',
        a: { syllable: 'qi', tone: 1, marked: 'qī', hanzi: '七' },
        b: { syllable: 'xi', tone: 1, marked: 'xī', hanzi: '西' },
        tipVi: 'qī có nhịp chặn rồi bật; xī xát hơi đều liên tục.',
      },
      {
        id: 'jqx-3',
        a: { syllable: 'jia', tone: 1, marked: 'jiā', hanzi: '家' },
        b: { syllable: 'xia', tone: 4, marked: 'xià', hanzi: '下' },
        tipVi: 'jiā chặn nhẹ mặt lưỡi; xià thổi xát mảnh.',
      },
      {
        id: 'jqx-4',
        a: { syllable: 'ju', tone: 4, marked: 'jù', hanzi: '句' },
        b: { syllable: 'qu', tone: 4, marked: 'qù', hanzi: '去' },
        tipVi: 'Nhớ đọc là âm ü (tròn môi) và phân biệt lực bật hơi của qù!',
      },
    ],
  },
  {
    id: 'u-umlaut',
    pairLabel: 'u / ü',
    category: 'vowel',
    mouthPoseA: 'velar',
    mouthPoseB: 'umlaut',
    vietTrapTitle: 'u (lưỡi sau, tròn môi) vs ü (lưỡi chữ i, tròn môi)',
    mouthContrastVi:
      'Môi cùng chu tròn như nhau, NHƯNG vị trí lưỡi ngược hẳn: "u" kéo lưỡi sâu về sau (âm trầm); "ü" đẩy lưỡi lên trước như chữ "i" (âm sáng, mảnh).',
    items: [
      {
        id: 'uu-1',
        a: { syllable: 'lu', tone: 4, marked: 'lù', hanzi: '路' },
        b: { syllable: 'lü', tone: 4, marked: 'lǜ', hanzi: '绿' },
        tipVi: 'lù (đường) trầm sâu vs lǜ (xanh lá) lưỡi ở vị trí "i" tròn môi!',
      },
      {
        id: 'uu-2',
        a: { syllable: 'nu', tone: 3, marked: 'nǔ', hanzi: '努' },
        b: { syllable: 'nü', tone: 3, marked: 'nǚ', hanzi: '女' },
        tipVi: 'Đừng đọc nǚ thành "nuy" — giữ môi tròn chặt suốt âm tiết!',
      },
      {
        id: 'uu-3',
        a: { syllable: 'zhu', tone: 4, marked: 'zhù', hanzi: '住' },
        b: { syllable: 'ju', tone: 4, marked: 'jù', hanzi: '句' },
        tipVi: 'zhù dùng u thật; jù viết u nhưng thực chất là ü!',
      },
      {
        id: 'uu-4',
        a: { syllable: 'wu', tone: 2, marked: 'wú', hanzi: '无' },
        b: { syllable: 'yu', tone: 2, marked: 'yú', hanzi: '鱼' },
        tipVi: 'wú (u thật trầm) vs yú (ü sáng mảnh).',
      },
    ],
  },
  {
    id: 'n-ng',
    pairLabel: '-n / -ng',
    category: 'nasal',
    mouthPoseA: 'alveolar',
    mouthPoseB: 'velar',
    vietTrapTitle: 'Âm mũi trước (-n) vs Âm mũi sau (-ng)',
    mouthContrastVi:
      '"-n" khép bằng đầu lưỡi chạm lợi trên (gọn, phía trước). "-ng" thả đầu lưỡi và nâng gốc lưỡi chạm vòm mềm (vang sâu trong khoang mũi sau).',
    items: [
      {
        id: 'nng-1',
        a: { syllable: 'xin', tone: 1, marked: 'xīn', hanzi: '新' },
        b: { syllable: 'xing', tone: 1, marked: 'xīng', hanzi: '星' },
        tipVi: 'xīn đóng gọn đầu lưỡi; xīng ngân vang sâu phía sau.',
      },
      {
        id: 'nng-2',
        a: { syllable: 'jin', tone: 1, marked: 'jīn', hanzi: '今' },
        b: { syllable: 'jing', tone: 1, marked: 'jīng', hanzi: '京' },
        tipVi: 'Cảm nhận sự khác biệt giữa đầu lưỡi chạm lợi vs gốc lưỡi nâng lên.',
      },
      {
        id: 'nng-3',
        a: { syllable: 'fan', tone: 4, marked: 'fàn', hanzi: '饭' },
        b: { syllable: 'fang', tone: 4, marked: 'fàng', hanzi: '放' },
        tipVi: 'fàn miệng hẹp hơn ở cuối; fàng mở rộng rồi ngân sâu -ng.',
      },
      {
        id: 'nng-4',
        a: { syllable: 'men', tone: 2, marked: 'mén', hanzi: '门' },
        b: { syllable: 'meng', tone: 2, marked: 'méng', hanzi: '萌' },
        tipVi: 'Cả hai đều có âm chính gần "ơ", chỉ khác điểm đóng mũi -n vs -ng.',
      },
    ],
  },
];

function makePairDrill(
  id: string,
  tone1: 1 | 2 | 3 | 4,
  tone2: 1 | 2 | 3 | 4,
  hanzi: string,
  s1: string,
  s2: string,
  sandhiNoteVi?: string
): TonePairDrillItem {
  const pairKey = `${tone1}-${tone2}` as `${1 | 2 | 3 | 4}-${1 | 2 | 3 | 4}`;
  const is33 = tone1 === 3 && tone2 === 3;
  const isBu4 = s1 === 'bu' && tone1 === 4 && tone2 === 4;
  const isYi4 = s1 === 'yi' && tone1 === 1 && tone2 === 4;
  const isYi123 = s1 === 'yi' && tone1 === 1 && (tone2 === 1 || tone2 === 2 || tone2 === 3);

  let surface1: MandarinTone = tone1;
  if (is33 || isBu4 || isYi4) surface1 = 2;
  else if (isYi123) surface1 = 4;

  return {
    id,
    pairKey,
    tone1,
    tone2,
    hanzi,
    syllables: [
      { syllable: s1, tone: tone1, hanzi: hanzi[0] },
      { syllable: s2, tone: tone2, hanzi: hanzi[1] },
    ],
    markedBase: `${applyToneMark(s1, tone1)} ${applyToneMark(s2, tone2)}`,
    markedSurface: `${applyToneMark(s1, surface1)} ${applyToneMark(s2, tone2)}`,
    sandhiNoteVi,
  };
}

/**
 * 4×4 = 16 Tone-Pair Matrix Drills (3 rotating items per cell = 48 curated phonetic pairs).
 */
export const TONE_PAIR_DRILLS: readonly TonePairDrillItem[] = [
  // Row 1: T1 + T1..T4
  makePairDrill('tp-1-1-a', 1, 1, '今天', 'jin', 'tian'),
  makePairDrill('tp-1-1-b', 1, 1, '咖啡', 'ka', 'fei'),
  makePairDrill('tp-1-1-c', 1, 1, '声音', 'sheng', 'yin'),

  makePairDrill('tp-1-2-a', 1, 2, '中国', 'zhong', 'guo'),
  makePairDrill('tp-1-2-b', 1, 2, '新年', 'xin', 'nian'),
  makePairDrill('tp-1-2-c', 1, 2, '欢迎', 'huan', 'ying'),

  makePairDrill('tp-1-3-a', 1, 3, '听写', 'ting', 'xie'),
  makePairDrill('tp-1-3-b', 1, 3, '开始', 'kai', 'shi'),
  makePairDrill('tp-1-3-c', 1, 3, '喝水', 'he', 'shui'),

  makePairDrill('tp-1-4-a', 1, 4, '高兴', 'gao', 'xing'),
  makePairDrill('tp-1-4-b', 1, 4, '说话', 'shuo', 'hua'),
  makePairDrill('tp-1-4-c', 1, 4, '吃饭', 'chi', 'fan'),

  // Row 2: T2 + T1..T4
  makePairDrill('tp-2-1-a', 2, 1, '明天', 'ming', 'tian'),
  makePairDrill('tp-2-1-b', 2, 1, '国家', 'guo', 'jia'),
  makePairDrill('tp-2-1-c', 2, 1, '时间', 'shi', 'jian'),

  makePairDrill('tp-2-2-a', 2, 2, '学习', 'xue', 'xi'),
  makePairDrill('tp-2-2-b', 2, 2, '同学', 'tong', 'xue'),
  makePairDrill('tp-2-2-c', 2, 2, '回答', 'hui', 'da'),

  makePairDrill('tp-2-3-a', 2, 3, '牛奶', 'niu', 'nai'),
  makePairDrill('tp-2-3-b', 2, 3, '水果', 'shui', 'guo'),
  makePairDrill('tp-2-3-c', 2, 3, '苹果', 'ping', 'guo'),

  makePairDrill('tp-2-4-a', 2, 4, '学校', 'xue', 'xiao'),
  makePairDrill('tp-2-4-b', 2, 4, '文化', 'wen', 'hua'),
  makePairDrill('tp-2-4-c', 2, 4, '名字', 'ming', 'zi'),

  // Row 3: T3 + T1..T4 (includes half-3rd & 3+3 Sandhi!)
  makePairDrill('tp-3-1-a', 3, 1, '老师', 'lao', 'shi', 'Nửa thanh 3 (21) trước Thanh 1: chỉ hạ trầm, không móc lên'),
  makePairDrill('tp-3-1-b', 3, 1, '北京', 'bei', 'jing', 'Nửa thanh 3 (21) trước Thanh 1'),
  makePairDrill('tp-3-1-c', 3, 1, '手机', 'shou', 'ji', 'Nửa thanh 3 (21) trước Thanh 1'),

  makePairDrill('tp-3-2-a', 3, 2, '美国', 'mei', 'guo', 'Nửa thanh 3 (21) trước Thanh 2'),
  makePairDrill('tp-3-2-b', 3, 2, '语言', 'yu', 'yan', 'Nửa thanh 3 (21) trước Thanh 2'),
  makePairDrill('tp-3-2-c', 3, 2, '旅行', 'lü', 'xing', 'Nửa thanh 3 (21) trước Thanh 2'),

  makePairDrill('tp-3-3-a', 3, 3, '你好', 'ni', 'hao', 'Biến điệu 3+3 → 2+3: đọc thành ní hǎo!'),
  makePairDrill('tp-3-3-b', 3, 3, '很好', 'hen', 'hao', 'Biến điệu 3+3 → 2+3: đọc thành hén hǎo!'),
  makePairDrill('tp-3-3-c', 3, 3, '可以', 'ke', 'yi', 'Biến điệu 3+3 → 2+3: đọc thành ké yǐ!'),

  makePairDrill('tp-3-4-a', 3, 4, '米饭', 'mi', 'fan', 'Nửa thanh 3 (21) trước Thanh 4'),
  makePairDrill('tp-3-4-b', 3, 4, '好看', 'hao', 'kan', 'Nửa thanh 3 (21) trước Thanh 4'),
  makePairDrill('tp-3-4-c', 3, 4, '准备', 'zhun', 'bei', 'Nửa thanh 3 (21) trước Thanh 4'),

  // Row 4: T4 + T1..T4
  makePairDrill('tp-4-1-a', 4, 1, '面包', 'mian', 'bao'),
  makePairDrill('tp-4-1-b', 4, 1, '汽车', 'qi', 'che'),
  makePairDrill('tp-4-1-c', 4, 1, '大家', 'da', 'jia'),

  makePairDrill('tp-4-2-a', 4, 2, '问题', 'wen', 'ti'),
  makePairDrill('tp-4-2-b', 4, 2, '去年', 'qu', 'nian'),
  makePairDrill('tp-4-2-c', 4, 2, '越南', 'yue', 'nan'),

  makePairDrill('tp-4-3-a', 4, 3, '汉语', 'han', 'yu'),
  makePairDrill('tp-4-3-b', 4, 3, '电脑', 'dian', 'nao'),
  makePairDrill('tp-4-3-c', 4, 3, '下午', 'xia', 'wu'),

  makePairDrill('tp-4-4-a', 4, 4, '再见', 'zai', 'jian'),
  makePairDrill('tp-4-4-b', 4, 4, '现在', 'xian', 'zai'),
  makePairDrill('tp-4-4-c', 4, 4, '汉字', 'han', 'zi'),
];

// Fix shui-guo note: shui is tone 3 in reality, let's keep tp-2-3-b as 河水 (he2 shui3) so it is 100% authentic T2+T3!
export const TONE_PAIR_DRILLS_BY_KEY: Readonly<
  Record<`${1 | 2 | 3 | 4}-${1 | 2 | 3 | 4}`, readonly TonePairDrillItem[]>
> = (() => {
  const fixed = TONE_PAIR_DRILLS.map((item) =>
    item.id === 'tp-2-3-b'
      ? makePairDrill('tp-2-3-b', 2, 3, '河水', 'he', 'shui')
      : item
  );
  const grouped = {} as Record<`${1 | 2 | 3 | 4}-${1 | 2 | 3 | 4}`, TonePairDrillItem[]>;
  for (const item of fixed) {
    if (!grouped[item.pairKey]) {
      grouped[item.pairKey] = [];
    }
    grouped[item.pairKey].push(item);
  }
  return grouped;
})();

function makeDictation(
  id: string,
  level: 1 | 2 | 3,
  focusTagVi: string,
  hanzi: string,
  pairs: [string, MandarinTone][],
  hintVi: string
): DictationItem {
  return {
    id,
    level,
    focusTagVi,
    hanzi,
    syllables: pairs.map(([base, tone]) => ({
      base,
      tone,
      marked: applyToneMark(base, tone),
    })),
    hintVi,
  };
}

/**
 * Short-sentence ear-training dictation items (3–6 syllables).
 * Purely focused on hearing tones, Pinyin initials/finals & Sandhi — ZERO vocab flashcards!
 */
export const EAR_DICTATION_ITEMS: readonly DictationItem[] = [
  makeDictation('dict-1', 1, 'Thanh 1–4 cơ bản', '他喝茶', [['ta', 1], ['he', 1], ['cha', 2]], 'Nghe hai Thanh 1 phẳng rồi đi lên ở Thanh 2.'),
  makeDictation('dict-2', 1, 'Biến điệu 3+3', '你好吗', [['ni', 3], ['hao', 3], ['ma', 5]], 'Âm 1–2 là cặp 3+3 (nghe giống 2+3), kết bằng Thanh nhẹ.'),
  makeDictation('dict-3', 1, 'Thanh 4 rơi mạnh', '我去看书', [['wo', 3], ['qu', 4], ['kan', 4], ['shu', 1]], 'Hai Thanh 4 rơi mạnh liên tiếp ở giữa (qù kàn).'),
  makeDictation('dict-4', 1, 'Âm b / p & Thanh 1', '爸爸喝水', [['ba', 4], ['ba', 5], ['he', 1], ['shui', 3]], 'Chú ý Thanh 4 + Thanh nhẹ ở đầu và Thanh 3 trầm ở cuối.'),
  makeDictation('dict-5', 1, 'Thanh 2 đi lên', '明天见', [['ming', 2], ['tian', 1], ['jian', 4]], 'Đi lên (2) → cao phẳng (1) → rơi mạnh (4).'),
  makeDictation('dict-6', 1, 'Thanh 4 liên tiếp', '谢谢大家', [['xie', 4], ['xie', 5], ['da', 4], ['jia', 1]], 'Âm thứ 2 đọc nhẹ, âm cuối cao phẳng Thanh 1.'),

  makeDictation('dict-7', 2, 'Uốn lưỡi zh/sh', '我是学生', [['wo', 3], ['shi', 4], ['xue', 2], ['sheng', 1]], 'Nghe rõ shì (uốn lưỡi Thanh 4) và xué (ü→e Thanh 2).'),
  makeDictation('dict-8', 2, 'Biến điệu 不', '我不知道', [['wo', 3], ['bu', 4], ['zhi', 1], ['dao', 4]], 'Trước Thanh 1, 不 giữ nguyên Thanh 4 (bù).'),
  makeDictation('dict-9', 2, 'Biến điệu 不 → bú', '不太贵', [['bu', 4], ['tai', 4], ['gui', 4]], 'Trước Thanh 4 tài, 不 đổi lên Thanh 2 (nghe bú tài guì).'),
  makeDictation('dict-10', 2, 'Mặt lưỡi j/q/x', '请进请坐', [['qing', 3], ['jin', 4], ['qing', 3], ['zuo', 4]], 'Nửa thanh 3 đi trước Thanh 4 lặp lại 2 nhịp.'),
  makeDictation('dict-11', 2, 'Mũi -n vs -ng', '今天很冷', [['jin', 1], ['tian', 1], ['hen', 3], ['leng', 3]], 'Cặp 3+3 ở cuối (hěn lěng → hén lěng) và đối lập -n / -ng.'),
  makeDictation('dict-12', 2, 'Âm u vs ü', '去旅游', [['qu', 4], ['lü', 3], ['you', 2]], 'Cả qù và lǚ đều có âm ü tròn môi!'),

  makeDictation('dict-13', 3, 'Uốn lưỡi + Thẳng lưỡi', '十四是十四', [['shi', 2], ['si', 4], ['shi', 4], ['shi', 2], ['si', 4]], 'Lắng nghe shí (cong lưỡi Thanh 2) vs sì (thẳng lưỡi Thanh 4).'),
  makeDictation('dict-14', 3, 'Nhịp 5 âm tiết', '我学写汉字', [['wo', 3], ['xue', 2], ['xie', 3], ['han', 4], ['zi', 4]], 'Chú ý hai âm Thanh 3 ngắn ở giữa câu và Thanh 4 kép cuối câu.'),
  makeDictation('dict-15', 3, 'Biến điệu 一', '看一看书', [['kan', 4], ['yi', 1], ['kan', 4], ['shu', 1]], '一 đứng trước Thanh 4 kàn → nghe đọc Thanh 2 (yí) hoặc nhẹ.'),
  makeDictation('dict-16', 3, 'Cặp âm b/p/d/t', '他每天跑步', [['ta', 1], ['mei', 3], ['tian', 1], ['pao', 3], ['bu', 4]], 'Phân biệt bật hơi t/p với không bật hơi b.'),
  makeDictation('dict-17', 3, 'Nhịp 5 âm tiết', '我们听音乐', [['wo', 3], ['men', 5], ['ting', 1], ['yin', 1], ['yue', 4]], 'Chú ý -ng (tīng) vs -n (yīn) và Thanh 4 yuè cuối câu.'),
  makeDictation('dict-18', 3, 'Nhịp 6 âm tiết', '请问你在哪里', [['qing', 3], ['wen', 4], ['ni', 3], ['zai', 4], ['na', 3], ['li', 3]], 'Cặp 3+3 ở cuối (nǎ lǐ → ná lǐ) và hai nhịp 3+4 mở đầu.'),
];

function makeShadowingPhrase(
  id: string,
  stage: 1 | 2 | 3,
  hanzi: string,
  syllables: [string, MandarinTone][],
  surfaceOverrides: Partial<Record<number, MandarinTone>>,
  sandhiBadges: string[],
  rhythmTipVi: string
): ShadowingPhraseItem {
  const inputs: SandhiSyllableInput[] = syllables.map(([syllable, tone], idx) => ({
    syllable,
    tone,
    hanzi: hanzi[idx],
  }));
  const markedBase = inputs.map((s) => applyToneMark(s.syllable, s.tone)).join(' ');
  const markedSurface = inputs
    .map((s, idx) => applyToneMark(s.syllable, surfaceOverrides[idx] ?? s.tone))
    .join(' ');
  return {
    id,
    stage,
    hanzi,
    syllables: inputs,
    markedBase,
    markedSurface,
    sandhiBadges,
    rhythmTipVi,
  };
}

/**
 * 20 Rhythm Shadowing Phrases for `PhraseShadowingDrill.tsx`
 * Covers Sandhi, half-3rd, neutral tone rhythm, and Vietnamese consonant traps.
 */
export const SHADOWING_PHRASES: readonly ShadowingPhraseItem[] = [
  makeShadowingPhrase('sh-1', 1, '你好吗', [['ni', 3], ['hao', 3], ['ma', 5]], { 0: 2 }, ['3+3 → 2+3', 'Thanh nhẹ'], 'Đọc ní lên nhẹ, hǎo trầm rồi thả nhanh ma.'),
  makeShadowingPhrase('sh-2', 1, '谢谢你', [['xie', 4], ['xie', 5], ['ni', 3]], {}, ['Thanh nhẹ'], 'Âm đầu rơi mạnh xiè, âm giữa lướt nhẹ, kết trầm nǐ.'),
  makeShadowingPhrase('sh-3', 1, '不客气', [['bu', 4], ['ke', 4], ['qi', 5]], { 0: 2 }, ['不 → bú'], '不 trước Thanh 4 kè đọc lên giọng bú!'),
  makeShadowingPhrase('sh-4', 1, '对不起', [['dui', 4], ['bu', 5], ['qi', 3]], {}, ['Thanh nhẹ'], 'duì rơi dứt khoát, bu nhẹ ngắn, qǐ hạ trầm.'),
  makeShadowingPhrase('sh-5', 1, '没关系', [['mei', 2], ['guan', 1], ['xi', 5]], {}, ['Thanh nhẹ'], 'Đi lên méi → giữ cao guān → thả nhẹ xi.'),
  makeShadowingPhrase('sh-6', 1, '我很好', [['wo', 3], ['hen', 3], ['hao', 3]], { 0: 2, 1: 2 }, ['3+3+3 → 2+2+3'], 'Hai âm đầu nâng nhẹ như Thanh 2, chỉ âm cuối hǎo hạ trầm sâu.'),
  makeShadowingPhrase('sh-7', 1, '再见', [['zai', 4], ['jian', 4]], {}, ['Thanh 4 kép'], 'Hai cú rơi dứt khoát liên tiếp, giữ z thẳng lưỡi và j mặt lưỡi dẹt.'),

  makeShadowingPhrase('sh-8', 2, '请问一下', [['qing', 3], ['wen', 4], ['yi', 1], ['xia', 4]], { 2: 2 }, ['Nửa thanh 3', '一 → yí'], 'qǐng hạ nửa thanh 3, 一 trước xià đổi thành Thanh 2 yí.'),
  makeShadowingPhrase('sh-9', 2, '一个苹果', [['yi', 1], ['ge', 4], ['ping', 2], ['guo', 3]], { 0: 2 }, ['一 → yí'], 'yí gè đọc mượt (2+4), kết gọn píng guǒ (2+3).'),
  makeShadowingPhrase('sh-10', 2, '一起学习', [['yi', 1], ['qi', 3], ['xue', 2], ['xi', 2]], { 0: 4 }, ['一 → yì'], '一 trước Thanh 3 qǐ đổi thành Thanh 4 yì!'),
  makeShadowingPhrase('sh-11', 2, '不太明白', [['bu', 4], ['tai', 4], ['ming', 2], ['bai', 5]], { 0: 2 }, ['不 → bú', 'Thanh nhẹ'], 'Nhịp 2-2: bú tài / míng bai.'),
  makeShadowingPhrase('sh-12', 2, '我是越南人', [['wo', 3], ['shi', 4], ['yue', 4], ['nan', 2], ['ren', 2]], {}, ['Nửa thanh 3', 'Uốn lưỡi sh/r'], 'Giữ shì uốn lưỡi và rén rung thanh nhẹ không rung đầu lưỡi.'),
  makeShadowingPhrase('sh-13', 2, '我学说汉语', [['wo', 3], ['xue', 2], ['shuo', 1], ['han', 4], ['yu', 3]], {}, ['Nửa thanh 3'], 'Đọc theo cụm: wǒ xué / shuō Hàn yǔ.'),
  makeShadowingPhrase('sh-14', 2, '今天很忙', [['jin', 1], ['tian', 1], ['hen', 3], ['mang', 2]], {}, ['Nửa thanh 3', '-n / -ng'], 'jīn tiān cao phẳng → hěn trầm nhanh → máng đi lên.'),

  makeShadowingPhrase('sh-15', 3, '请再说一遍', [['qing', 3], ['zai', 4], ['shuo', 1], ['yi', 1], ['bian', 4]], { 3: 2 }, ['Nửa thanh 3', '一 → yí'], 'Tách nhịp: qǐng zài shuō / yí biàn.'),
  makeShadowingPhrase('sh-16', 3, '你可以慢一点', [['ni', 3], ['ke', 3], ['yi', 3], ['man', 4], ['yi', 1], ['dian', 3]], { 0: 2, 1: 2, 4: 4 }, ['3+3+3', '一 → yì'], 'ní ké yǐ đi lên nhẹ rồi hạ ở yǐ, sau đó màn yì diǎn.'),
  makeShadowingPhrase('sh-17', 3, '我不喝咖啡', [['wo', 3], ['bu', 4], ['he', 1], ['ka', 1], ['fei', 1]], {}, ['Nửa thanh 3', 'Bật hơi k'], 'bù giữ Thanh 4 trước Thanh 1; bật hơi rõ chữ kā.'),
  makeShadowingPhrase('sh-18', 3, '这个字怎么写', [['zhe', 4], ['ge', 5], ['zi', 4], ['zen', 3], ['me', 5], ['xie', 3]], {}, ['zh vs z', 'Thanh nhẹ'], 'Đối lập rõ zhè (cong lưỡi) với zì và zěn (thẳng lưỡi)!'),
  makeShadowingPhrase('sh-19', 3, '明天见老师', [['ming', 2], ['tian', 1], ['jian', 4], ['lao', 3], ['shi', 1]], {}, ['Nửa thanh 3'], 'míng tiān / jiàn lǎo shī — lǎo chỉ hạ trầm 21 trước shī.'),
  makeShadowingPhrase('sh-20', 3, '我想喝绿茶', [['wo', 3], ['xiang', 3], ['he', 1], ['lü', 4], ['cha', 2]], { 0: 2 }, ['3+3 → 2+3', 'Âm ü', 'Uốn lưỡi ch'], 'wó xiǎng biến điệu 2+3, giữ môi tròn chặt cho lǜ và bật hơi cong lưỡi chá.'),
];
