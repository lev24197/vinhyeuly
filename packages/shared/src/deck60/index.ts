import { MONTH1_DAYS_1_TO_15 } from './month1Days1to15.js';
import { MONTH1_DAYS_16_TO_30 } from './month1Days16to30.js';
import { MONTH2_DAYS_31_TO_45 } from './month2Days31to45.js';
import { MONTH2_DAYS_46_TO_60 } from './month2Days46to60.js';
import { REAL_LIFE_SITUATIONS } from './situations.js';
import { MONTH_CAPSTONES, WEEKLY_CHECKPOINTS } from './weeklyCheckpoints.js';
import { getTopMistakeTags } from './summaries.js';
import type { DayDeck, LessonCard } from './types.js';

export * from './types.js';
export * from './summaries.js';
export { MONTH1_DAYS_1_TO_15 } from './month1Days1to15.js';
export { MONTH1_DAYS_16_TO_30 } from './month1Days16to30.js';
export { MONTH2_DAYS_31_TO_45 } from './month2Days31to45.js';
export { MONTH2_DAYS_46_TO_60 } from './month2Days46to60.js';
export { REAL_LIFE_SITUATIONS } from './situations.js';
export { MONTH_CAPSTONES, WEEKLY_CHECKPOINTS } from './weeklyCheckpoints.js';

export const DECK60_MODULE_VERSION = 7 as const;

export const DECK_60_DAYS: readonly DayDeck[] = [
  ...MONTH1_DAYS_1_TO_15,
  ...MONTH1_DAYS_16_TO_30,
  ...MONTH2_DAYS_31_TO_45,
  ...MONTH2_DAYS_46_TO_60,
];

export const ALL_DECKS_90: readonly DayDeck[] = [
  ...DECK_60_DAYS,
  ...REAL_LIFE_SITUATIONS,
  ...WEEKLY_CHECKPOINTS,
  ...MONTH_CAPSTONES,
];

/** Backwards-compatible aliases pointing to all 90 tap-card decks. */
export const ALL_DECKS_86: readonly DayDeck[] = ALL_DECKS_90;
export const ALL_DECKS_84: readonly DayDeck[] = ALL_DECKS_90;
export const ALL_DECKS_80: readonly DayDeck[] = ALL_DECKS_90;

let deckByDayCache: Map<number, DayDeck> | null = null;
let situationByDayCache: Map<number, DayDeck> | null = null;
let checkpointByWeekCache: Map<number, DayDeck> | null = null;
let checkpointByDayCache: Map<number, DayDeck> | null = null;
let capstoneByMonthCache: Map<number, DayDeck> | null = null;
let capstoneByWeekCache: Map<number, DayDeck> | null = null;
let capstoneByDayCache: Map<number, DayDeck> | null = null;
let month1DecksCache: readonly DayDeck[] | null = null;
let month2DecksCache: readonly DayDeck[] | null = null;

function getDeckByDayMap(): Map<number, DayDeck> {
  if (!deckByDayCache) {
    deckByDayCache = new Map<number, DayDeck>(DECK_60_DAYS.map((deck) => [deck.day, deck]));
  }
  return deckByDayCache;
}

function getSituationByDayMap(): Map<number, DayDeck> {
  if (!situationByDayCache) {
    situationByDayCache = new Map<number, DayDeck>(REAL_LIFE_SITUATIONS.map((deck) => [deck.day, deck]));
  }
  return situationByDayCache;
}

function getCheckpointByWeekMap(): Map<number, DayDeck> {
  if (!checkpointByWeekCache) {
    checkpointByWeekCache = new Map<number, DayDeck>(WEEKLY_CHECKPOINTS.map((deck) => [deck.week, deck]));
  }
  return checkpointByWeekCache;
}

function getCheckpointByDayMap(): Map<number, DayDeck> {
  if (!checkpointByDayCache) {
    checkpointByDayCache = new Map<number, DayDeck>(WEEKLY_CHECKPOINTS.map((deck) => [deck.day, deck]));
  }
  return checkpointByDayCache;
}

function getCapstoneByMonthMap(): Map<number, DayDeck> {
  if (!capstoneByMonthCache) {
    capstoneByMonthCache = new Map<number, DayDeck>(MONTH_CAPSTONES.map((deck) => [deck.month, deck]));
  }
  return capstoneByMonthCache;
}

function getCapstoneByWeekMap(): Map<number, DayDeck> {
  if (!capstoneByWeekCache) {
    capstoneByWeekCache = new Map<number, DayDeck>(MONTH_CAPSTONES.map((deck) => [deck.week, deck]));
  }
  return capstoneByWeekCache;
}

function getCapstoneByDayMap(): Map<number, DayDeck> {
  if (!capstoneByDayCache) {
    capstoneByDayCache = new Map<number, DayDeck>(MONTH_CAPSTONES.map((deck) => [deck.day, deck]));
  }
  return capstoneByDayCache;
}

export interface QuickRecapItem {
  hanzi: string;
  pinyin: string;
  vi: string;
  note?: string;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function getDayDeck(day: number): DayDeck {
  const safeDay = clampInt(day, 1, DECK_60_DAYS.length || 60);
  return getDeckByDayMap().get(safeDay) ?? DECK_60_DAYS[0];
}

export function getMonthDecks(month: 1 | 2): readonly DayDeck[] {
  if (month === 1) {
    if (!month1DecksCache) {
      month1DecksCache = DECK_60_DAYS.filter((d) => d.month === 1);
    }
    return month1DecksCache;
  }
  if (!month2DecksCache) {
    month2DecksCache = DECK_60_DAYS.filter((d) => d.month === 2);
  }
  return month2DecksCache;
}

/**
 * Look up a Real-Life Situation deck by day id (101..120), 1-based index (1..20),
 * or string id ("101", "s101").
 */
export function getSituationDeck(id: number | string): DayDeck | undefined {
  if (typeof id === 'number' && Number.isInteger(id)) {
    const map = getSituationByDayMap();
    if (map.has(id)) return map.get(id);
    if (id >= 1 && id <= REAL_LIFE_SITUATIONS.length) {
      return REAL_LIFE_SITUATIONS[id - 1];
    }
    return undefined;
  }
  if (typeof id === 'string') {
    const trimmed = id.trim();
    if (!trimmed) return undefined;
    const digits = trimmed.replace(/^s/i, '');
    if (/^\d+$/.test(digits)) {
      return getSituationDeck(Number(digits));
    }
    return REAL_LIFE_SITUATIONS.find((deck) =>
      deck.cards.some((c) => c.id === trimmed || c.id.startsWith(`${trimmed}-`))
    );
  }
  return undefined;
}

/**
 * Look up ANY of the 90 tap-card decks by day id:
 * 1..60 (Daily lessons), 101..120 (Real-life situations),
 * 201..208 (Weekly checkpoints), or 209..210 (Month capstones).
 */
export function getDeckByDay(day: number): DayDeck | undefined {
  if (!Number.isInteger(day)) return undefined;
  return (
    getDeckByDayMap().get(day) ??
    getSituationByDayMap().get(day) ??
    getCheckpointByDayMap().get(day) ??
    getCapstoneByDayMap().get(day)
  );
}

/**
 * Look up a Month-End Capstone deck by month (1 | 2), week (9 | 10), or day id (209 | 210).
 */
export function getMonthCapstone(monthOrDay: number): DayDeck | undefined {
  if (!Number.isInteger(monthOrDay)) return undefined;
  return (
    getCapstoneByMonthMap().get(monthOrDay) ??
    getCapstoneByWeekMap().get(monthOrDay) ??
    getCapstoneByDayMap().get(monthOrDay)
  );
}

/**
 * Look up a Weekly Mini-Checkpoint (week 1..8 / day 201..208) or
 * Month-End Capstone (week 9..10 / day 209..210).
 */
export function getWeeklyCheckpoint(week: number): DayDeck | undefined {
  if (!Number.isInteger(week)) return undefined;
  return (
    getCheckpointByWeekMap().get(week) ??
    getCheckpointByDayMap().get(week) ??
    getCapstoneByWeekMap().get(week) ??
    getCapstoneByDayMap().get(week)
  );
}

const STARTER_QUICK_RECAP_ITEMS: readonly QuickRecapItem[] = [
  {
    hanzi: '你好！',
    pinyin: 'Nǐ hǎo!',
    vi: 'Xin chào!',
    note: 'Hai dấu 3 đi liền đổi thành dấu 2 + dấu 3 (ní hǎo).',
  },
  {
    hanzi: '谢谢你！',
    pinyin: 'Xièxie nǐ!',
    vi: 'Cảm ơn bạn!',
    note: 'Chữ 谢 thứ hai đọc nhẹ ngắn cho tự nhiên.',
  },
  {
    hanzi: '不客气。',
    pinyin: 'Bú kèqi.',
    vi: 'Không có gì đâu.',
    note: '不 đứng trước dấu 4 (客) đổi thành dấu 2 (bú).',
  },
  {
    hanzi: '对不起。',
    pinyin: 'Duìbuqǐ.',
    vi: 'Xin lỗi nhé.',
    note: 'Lướt nhẹ chữ 不 ở giữa để câu mềm mại.',
  },
  {
    hanzi: '没关系。',
    pinyin: 'Méi guānxi.',
    vi: 'Không sao đâu.',
    note: 'Đáp lại lời xin lỗi rất thân thiện.',
  },
];

const WEEK_SUPPLEMENT_CHARS: Readonly<Record<number, readonly string[]>> = {
  1: ['一', '十', '人', '永', '三', '国', '小', '木', '水', '月'],
  2: ['好', '不', '很', '的', '个', '两', '友', '吗', '是', '书'],
  3: ['谁', '没', '明', '家', '请', '女', '早', '问', '在', '去'],
  4: ['会', '学', '了', '过', '比', '买', '远', '汉', '想', '要'],
  5: ['着', '懂', '完', '错', '听', '帮', '坐', '穿', '看', '找'],
  6: ['来', '进', '把', '放', '被', '送', '让', '去', '出', '关'],
  7: ['没', '越', '是', '时', '次', '离', '往', '遍', '远', '近'],
  8: ['如', '除', '都', '钱', '慢', '请', '快', '更', '谢', '就'],
  9: ['家', '好', '学', '中', '国', '不', '没', '的', '在', '了', '过', '比'],
  10: ['把', '被', '着', '懂', '完', '越', '次', '离', '往', '如', '除', '就'],
};

const DAY_SPOKEN_RECAP_SUPPLEMENTS: Readonly<Record<number, readonly QuickRecapItem[]>> = {
  1: [
    { hanzi: '妈妈好！', pinyin: 'Māma hǎo!', vi: 'Chào mẹ ạ!', note: 'Giữ rõ dấu 1 cao ngang ở 妈.' },
    { hanzi: '大鱼', pinyin: 'dà yú', vi: 'con cá to', note: 'Chu tròn môi nhỏ khi đọc 鱼 (yú).' },
    { hanzi: '骑马', pinyin: 'qí mǎ', vi: 'cưỡi ngựa', note: 'Dấu 2 vuốt lên (qí) nối dấu 3 trầm (mǎ).' },
    { hanzi: '喝茶', pinyin: 'hē chá', vi: 'uống trà', note: 'Dấu 1 ngang cao nối dấu 2 đi lên.' },
  ],
  2: [
    { hanzi: '爸爸好！', pinyin: 'Bàba hǎo!', vi: 'Chào bố ạ!', note: 'Âm b êm nhẹ, không bật gió.' },
    { hanzi: '不怕冷', pinyin: 'bú pà lěng', vi: 'không sợ lạnh', note: 'Âm p bật luồng hơi rõ ở 怕 (pà).' },
    { hanzi: '太大了', pinyin: 'tài dà le', vi: 'to quá rồi', note: 'Phân biệt t bật hơi (tài) và d êm (dà).' },
    { hanzi: '他来了', pinyin: 'tā lái le', vi: 'anh ấy đến rồi', note: 'Bật hơi rõ chữ 他 (tā) đầu câu.' },
  ],
  3: [
    { hanzi: '哥哥好！', pinyin: 'Gēge hǎo!', vi: 'Chào anh trai!', note: 'Âm g êm, không bật hơi.' },
    { hanzi: '去上课', pinyin: 'qù shàngkè', vi: 'đi học trên lớp', note: 'Tròn môi ở 去 (qù) và bật hơi ở 课 (kè).' },
    { hanzi: '七点见', pinyin: 'qī diǎn jiàn', vi: 'bảy giờ gặp nhau', note: 'Phân biệt q bật hơi (qī) và j êm (jiàn).' },
    { hanzi: '喝热茶', pinyin: 'hē rè chá', vi: 'uống trà nóng', note: 'Đọc mượt âm h ở cổ họng.' },
  ],
  4: [
    { hanzi: '早上好！', pinyin: 'Zǎoshang hǎo!', vi: 'Chào buổi sáng!', note: 'Lưỡi phẳng sắc gọn ở 早 (zǎo).' },
    { hanzi: '吃早饭', pinyin: 'chī zǎofàn', vi: 'ăn bữa sáng', note: 'Uốn lưỡi bật hơi ở 吃 (chī), phẳng lưỡi ở 早.' },
    { hanzi: '中国人', pinyin: 'Zhōngguórén', vi: 'người Trung Quốc', note: 'Uốn lưỡi dày âm ở 中 (zhōng) và 人 (rén).' },
    { hanzi: '十四号', pinyin: 'shísì hào', vi: 'ngày mười bốn', note: 'Phân biệt shí (uốn lưỡi) và sì (phẳng lưỡi).' },
  ],
  5: [
    { hanzi: '你好吗？', pinyin: 'Nǐ hǎo ma?', vi: 'Bạn khỏe không?', note: 'Trượt mượt vần ao ở 好 (hǎo).' },
    { hanzi: '明天来', pinyin: 'míngtiān lái', vi: 'ngày mai đến', note: 'Trượt liền vần ai ở 来 (lái).' },
    { hanzi: '很好吃', pinyin: 'hěn hǎochī', vi: 'rất ngon miệng', note: 'Đổi dấu 很好 thành hén hǎo.' },
    { hanzi: '对不起', pinyin: 'duìbuqǐ', vi: 'xin lỗi nhé', note: 'Vần ui đọc gọn mượt như u-êi.' },
  ],
  6: [
    { hanzi: '晚上好！', pinyin: 'Wǎnshang hǎo!', vi: 'Chào buổi tối!', note: 'Đầu lưỡi chạm nướu ở 晚 (wǎn).' },
    { hanzi: '请问一下', pinyin: 'qǐngwèn yíxià', vi: 'cho tôi hỏi chút', note: 'Nghe rõ vang sâu -ng ở 请 (qǐng) và gọn -n ở 问 (wèn).' },
    { hanzi: '慢一点儿', pinyin: 'màn yìdiǎnr', vi: 'chậm lại một chút', note: 'Vần -n gọn ở 慢 (màn).' },
    { hanzi: '明天下雨', pinyin: 'míngtiān xiàyǔ', vi: 'ngày mai trời mưa', note: 'Vang sâu -ng ở 明 (míng) nối gọn -n ở 天 (tiān).' },
  ],
  7: [
    { hanzi: '你好！', pinyin: 'Nǐ hǎo!', vi: 'Xin chào!', note: 'Đổi dấu 3+3 thành 2+3 thật tự nhiên.' },
    { hanzi: '早上好！', pinyin: 'Zǎoshang hǎo!', vi: 'Chào buổi sáng!', note: 'Ôn âm lưỡi phẳng z.' },
    { hanzi: '谢谢你！', pinyin: 'Xièxie nǐ!', vi: 'Cảm ơn bạn!', note: 'Ôn âm cười mỉm x.' },
    { hanzi: '吃早饭', pinyin: 'chī zǎofàn', vi: 'ăn sáng', note: 'Ôn cặp uốn lưỡi ch và lưỡi phẳng z.' },
  ],
  21: [
    { hanzi: '喝绿茶', pinyin: 'hē lǜchá', vi: 'uống trà xanh', note: 'Gõ phím v thay ü: lvcha.' },
    { hanzi: '去旅游', pinyin: 'qù lǚyóu', vi: 'đi du lịch', note: 'Nhóm q gõ u (qu), âm l+ü gõ v (lvyou).' },
    { hanzi: '我女儿', pinyin: 'wǒ nǚ’ér', vi: 'con gái tôi', note: 'Âm n+ü bấm phím v (nver).' },
    { hanzi: '学中文', pinyin: 'xué Zhōngwén', vi: 'học tiếng Trung', note: 'Nhóm x gõ u bình thường (xue).' },
  ],
  58: [
    { hanzi: '不好意思，请问一下', pinyin: 'Bù hǎoyìsi, qǐngwèn yíxià', vi: 'Ngại quá, cho tôi hỏi chút', note: 'Gõ liền cả cụm không cần chọn từng chữ.' },
    { hanzi: '明天见！', pinyin: 'Míngtiān jiàn!', vi: 'Hẹn gặp lại ngày mai!', note: 'Bấm tắt mtj ra ngay cả cụm quen thuộc.' },
  ],
  201: [
    { hanzi: '四十四', pinyin: 'sìshísì', vi: 'bốn mươi bốn (44)', note: 'Luyện phân biệt s lưỡi phẳng và sh uốn lưỡi.' },
    { hanzi: '不怕冷', pinyin: 'bú pà lěng', vi: 'không sợ lạnh', note: 'Phân biệt b êm và p bật hơi mạnh.' },
  ],
  202: [
    { hanzi: '今天很热。', pinyin: 'Jīntiān hěn rè.', vi: 'Hôm nay trời rất nóng.', note: 'Trước tính từ dùng 很, không dùng 是.' },
    { hanzi: '两杯茶', pinyin: 'liǎng bēi chá', vi: 'hai ly trà', note: 'Trước lượng từ luôn dùng 两 thay vì 二.' },
  ],
  203: [
    { hanzi: '昨天我没去学校。', pinyin: 'Zuótiān wǒ méi qù xuéxiào.', vi: 'Hôm qua tôi không đi trường học.', note: 'Quá khứ chưa làm dùng 没 và bỏ 了.' },
    { hanzi: '猫在椅子下面。', pinyin: 'Māo zài yǐzi xiàmiàn.', vi: 'Con mèo ở phía dưới cái ghế.', note: 'Ôn vị trí 在 + đồ vật + hướng.' },
  ],
  204: [
    { hanzi: '今天比昨天冷一点儿。', pinyin: 'Jīntiān bǐ zuótiān lěng yìdiǎnr.', vi: 'Hôm nay lạnh hơn hôm qua một chút.', note: 'Câu so sánh 比 không thêm 很.' },
    { hanzi: '我吃过北京烤鸭。', pinyin: 'Wǒ chī guo Běijīng kǎoyā.', vi: 'Tôi từng ăn vịt quay Bắc Kinh.', note: '过 diễn tả trải nghiệm đã từng làm.' },
  ],
  205: [
    { hanzi: '作业太多，我做不完。', pinyin: 'Zuòyè tài duō, wǒ zuò bu wán.', vi: 'Bài tập nhiều quá, tôi làm không hết nổi.', note: 'Chèn 不 vào giữa để nói làm không nổi.' },
    { hanzi: '椅子上躺着一只猫。', pinyin: 'Yǐzi shàng tǎng zhe yì zhī māo.', vi: 'Trên ghế có con mèo đang nằm.', note: 'V + 着 tả trạng thái đang giữ nguyên.' },
  ],
  206: [
    { hanzi: '我在三楼，你上来吧！', pinyin: 'Wǒ zài sānlóu, nǐ shànglái ba!', vi: 'Tôi ở tầng 3, bạn đi lên đây nhé!', note: 'Tiến về phía người nói dùng 来.' },
    { hanzi: '我今天没把雨伞带来。', pinyin: 'Wǒ jīntiān méi bǎ yǔsǎn dàilái.', vi: 'Hôm nay tôi chưa mang theo ô.', note: '没 luôn đứng trước 把 và có đuôi hướng.' },
  ],
  207: [
    { hanzi: '我的中文越来越好了。', pinyin: 'Wǒ de Zhōngwén yuèláiyuè hǎo le.', vi: 'Tiếng Trung của tôi càng ngày càng tốt.', note: 'Sau 越来越 bỏ 很, đi thẳng tính từ.' },
    { hanzi: '你是什么时候到北京的？', pinyin: 'Nǐ shì shénme shíhou dào Běijīng de?', vi: 'Bạn đến Bắc Kinh vào lúc nào thế?', note: 'Khung 是…的 nhấn mạnh chi tiết đã xảy ra.' },
  ],
  208: [
    { hanzi: '只要你有时间，我们就一起喝茶。', pinyin: 'Zhǐyào nǐ yǒu shíjiān, wǒmen jiù yìqǐ hē chá.', vi: 'Chỉ cần bạn rảnh, mình cùng đi uống trà.', note: 'Chủ ngữ vế 2 đứng trước chữ 就.' },
    { hanzi: '除了星期天，我每天都运动。', pinyin: 'Chúle xīngqītiān, wǒ měitiān dōu yùndòng.', vi: 'Trừ Chủ nhật, ngày nào tôi cũng tập thể dục.', note: '除了 đi cùng 都 mang nghĩa loại trừ.' },
  ],
};

function normalizeHanziKey(hanzi: string): string {
  return hanzi.replace(/[\s，。！？、,.!?/（）()]/g, '').trim();
}

function countCjkChars(text: string): number {
  return (text.match(/[\u4e00-\u9fff]/gu) ?? []).length;
}

function cleanRecapPinyin(pinyin: string): string {
  return pinyin
    .replace(/\s*\(gõ:[^)]*\)/gi, '')
    .replace(/\s*\([^)]*nét[^)]*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanRecapVi(vi: string): string {
  return vi
    .replace(/\s*\(gõ:[^)]*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanSentencePromptToVi(prompt: string): string {
  return prompt
    .replace(/^\[[^\]]+\]\s*/u, '')
    .replace(
      /^(Ghép[^:]*|Phản xạ[^:]*|Sắp xếp[^:]*|Đặt câu[^:]*|Hoàn thành[^:]*):\s*/iu,
      ''
    )
    .replace(/^["“”']+/, '')
    .replace(/["“”']+(\s*\([^)]*\))?$/, '$1')
    .replace(/["“”']+/g, '')
    .trim();
}

function isSpokenMiniExample(ex: { hanzi: string; pinyin: string; meaning: string }): boolean {
  const hanzi = ex.hanzi.trim();
  const pinyin = ex.pinyin.trim();
  const meaning = ex.meaning.trim();
  if (!hanzi || !pinyin || !meaning) return false;
  // Skip typing-key hints or stroke-count annotations
  if (/^gõ:/i.test(pinyin) || /^gõ:/i.test(meaning) || /\bnét\b/i.test(pinyin)) return false;
  // Require a real multi-character spoken phrase (>= 2 CJK chars)
  return countCjkChars(hanzi.split('/')[0]) >= 2;
}

/**
 * Returns 4–6 real spoken multi-character phrases/sentences from ANY of the 90 decks
 * (60 Days, 20 Real-Life Situations, 8 Weekly Checkpoints, 2 Month Capstones) for "Nghe nhanh 1 phút".
 * Guarantees zero single-character fragments and falls back cleanly when day < 1.
 */
export function getQuickRecapItems(day: number): QuickRecapItem[] {
  if (!Number.isInteger(day) || day < 1) {
    return STARTER_QUICK_RECAP_ITEMS.map((item) => ({ ...item }));
  }

  const deck = getDeckByDay(day);

  if (!deck) {
    return STARTER_QUICK_RECAP_ITEMS.map((item) => ({ ...item }));
  }

  const items: QuickRecapItem[] = [];
  const seenKeys = new Set<string>();

  const pushItem = (item: QuickRecapItem): void => {
    if (items.length >= 6) return;
    const hanzi = item.hanzi.trim();
    const pinyin = cleanRecapPinyin(item.pinyin);
    const vi = cleanRecapVi(item.vi);
    if (!hanzi || !pinyin || !vi) return;
    // Never return single-character fragments in spoken quick recap
    if (countCjkChars(hanzi) < 2) return;
    const key = normalizeHanziKey(hanzi);
    if (!key || seenKeys.has(key)) return;
    seenKeys.add(key);
    items.push({
      hanzi,
      pinyin,
      vi,
      ...(item.note ? { note: item.note.trim() } : {}),
    });
  };

  // 1. Spoken audio samples from theory cards
  for (const card of deck.cards) {
    if (card.kind === 'theory' && card.audioSample) {
      pushItem({
        hanzi: card.audioSample.hanzi,
        pinyin: card.audioSample.pinyin,
        vi: card.audioSample.meaning,
        note: card.tip ?? card.heading,
      });
    }
  }

  // 2. Spoken phrases from speak cards
  for (const card of deck.cards) {
    if (card.kind === 'speak') {
      pushItem({
        hanzi: card.hanzi,
        pinyin: card.pinyin,
        vi: card.meaning,
        note: card.tip,
      });
    }
  }

  // 3. Assembled natural sentences from sentence cards
  for (const card of deck.cards) {
    if (card.kind === 'sentence') {
      const tileMap = new Map(card.tiles.map((t) => [t.id, t]));
      const ordered = card.answerIds
        .map((id) => tileMap.get(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t));
      if (ordered.length > 0) {
        pushItem({
          hanzi: ordered.map((t) => t.hanzi).join(''),
          pinyin: ordered.map((t) => t.pinyin).join(' '),
          vi: cleanSentencePromptToVi(card.prompt),
          note: card.explain,
        });
      }
    }
  }

  // 4. Compact spoken miniExamples from theory cards
  for (const card of deck.cards) {
    if (card.kind === 'theory' && card.miniExamples) {
      for (const ex of card.miniExamples) {
        if (!isSpokenMiniExample(ex)) continue;
        const firstHanzi = ex.hanzi.split('/')[0].trim();
        const firstPinyin = ex.pinyin.split('/')[0].trim();
        const firstMeaning = ex.meaning.split('/')[0].trim();
        pushItem({
          hanzi: firstHanzi,
          pinyin: firstPinyin,
          vi: firstMeaning,
          note: card.heading,
        });
      }
    }
  }

  // 5. Tailored spoken phrase supplements for early sound/typing days
  const daySupplements = DAY_SPOKEN_RECAP_SUPPLEMENTS[day];
  if (daySupplements) {
    for (const sup of daySupplements) {
      if (items.length >= 5) break;
      pushItem(sup);
    }
  }

  // 6. Final safety fallback to guarantee at least 4 spoken phrases
  for (const fallback of STARTER_QUICK_RECAP_ITEMS) {
    if (items.length >= 4) break;
    pushItem(fallback);
  }

  return items;
}

/**
 * Returns 8–12 signature Hanzi practiced in Week `weekNumber` (1..8) or
 * 12 signature Month-1 / Month-2 chars for Month Capstones (`9` / `209` and `10` / `210`).
 * Every returned character is guaranteed to exist in offline `hanziCore.json`.
 */
export function getWeekPracticeChars(weekNumber: number): string[] {
  const normalizedWeek =
    weekNumber === 209 ? 9 : weekNumber === 210 ? 10 : clampInt(weekNumber, 1, 10);

  if (normalizedWeek === 9 || normalizedWeek === 10) {
    return [...(WEEK_SUPPLEMENT_CHARS[normalizedWeek] ?? [])];
  }

  const safeWeek = normalizedWeek;
  const chars: string[] = [];
  const seen = new Set<string>();

  const addChar = (ch: string): void => {
    const clean = ch.trim();
    if (!clean || seen.has(clean) || chars.length >= 12) return;
    seen.add(clean);
    chars.push(clean);
  };

  for (const deck of DECK_60_DAYS) {
    if (deck.week !== safeWeek) continue;
    for (const card of deck.cards) {
      if (card.kind === 'write') addChar(card.char);
    }
  }

  const checkpoint = getCheckpointByWeekMap().get(safeWeek);
  if (checkpoint) {
    for (const card of checkpoint.cards) {
      if (card.kind === 'write') addChar(card.char);
    }
  }

  const supplement = WEEK_SUPPLEMENT_CHARS[safeWeek] ?? [];
  for (const ch of supplement) {
    if (chars.length >= 10) break;
    addChar(ch);
  }

  return chars;
}

type PracticeDrillCard = Exclude<
  Extract<LessonCard, { stage: 'practice' }>,
  { kind: 'bridge' }
>;

function isPracticeDrillCard(card: LessonCard): card is PracticeDrillCard {
  return card.stage === 'practice' && card.kind !== 'bridge';
}

/**
 * Generates a crisp 2-minute 6-card mini-review set targeting the user's actual top mistakes.
 */
export function buildMistakeReviewCards(
  mistakeCounts: Record<string, number>,
  maxCards = 6
): LessonCard[] {
  const targetCount = clampInt(maxCards, 1, 12);
  const byTag = new Map<string, PracticeDrillCard[]>();
  const allDrills: PracticeDrillCard[] = [];

  for (const deck of DECK_60_DAYS) {
    for (const card of deck.cards) {
      if (!isPracticeDrillCard(card)) continue;
      allDrills.push(card);
      const tag = card.mistakeTag?.trim();
      if (tag) {
        const list = byTag.get(tag);
        if (list) list.push(card);
        else byTag.set(tag, [card]);
      }
    }
  }

  const topTags = getTopMistakeTags(mistakeCounts, targetCount);
  const picked: PracticeDrillCard[] = [];
  const usedIds = new Set<string>();

  // Round-robin across top mistake tags so the user reviews every top weak spot
  // without receiving 6 copies of just one tag when multiple mistakes exist.
  const tagCursors = new Map<string, number>();
  let madeProgress = true;
  while (picked.length < targetCount && topTags.length > 0 && madeProgress) {
    madeProgress = false;
    for (const entry of topTags) {
      if (picked.length >= targetCount) break;
      const pool = byTag.get(entry.tag);
      if (!pool || pool.length === 0) continue;
      let cursor = tagCursors.get(entry.tag) ?? 0;
      while (cursor < pool.length && usedIds.has(pool[cursor].id)) {
        cursor += 1;
      }
      if (cursor < pool.length) {
        const chosen = pool[cursor];
        usedIds.add(chosen.id);
        picked.push(chosen);
        tagCursors.set(entry.tag, cursor + 1);
        madeProgress = true;
      }
    }
  }

  // Gracefully pad with high-value varied practice cards if mistakeCounts is empty or small
  if (picked.length < targetCount) {
    const preferredFallbackTags = [
      'tone-change-33',
      'bu-vs-mei',
      'ba-sentence',
      'flat-vs-curl',
      'result-complement',
      'focus-shi-de',
    ];
    for (const tag of preferredFallbackTags) {
      if (picked.length >= targetCount) break;
      const pool = byTag.get(tag) ?? [];
      const next = pool.find((c) => !usedIds.has(c.id));
      if (next) {
        usedIds.add(next.id);
        picked.push(next);
      }
    }
  }

  for (const card of allDrills) {
    if (picked.length >= targetCount) break;
    if (!usedIds.has(card.id)) {
      usedIds.add(card.id);
      picked.push(card);
    }
  }

  return picked.map((card, idx) => ({
    ...card,
    id: `review-${idx + 1}-${card.id}`,
  }));
}

/**
 * Convenience DayDeck wrapper for playing the 2-minute mistake mini-review directly in LessonDeckPlayer.
 */
export function buildMistakeReviewDeck(
  mistakeCounts: Record<string, number>,
  maxCards = 6
): DayDeck {
  const reviewCards = buildMistakeReviewCards(mistakeCounts, maxCards);
  const top = getTopMistakeTags(mistakeCounts, 3);
  const focusSummary =
    top.length > 0
      ? `Tập trung ôn lại ${top.length} điểm bạn hay nhầm gần đây chỉ trong 2 phút.`
      : 'Ôn nhanh 6 câu trọng tâm để giữ nhịp phản xạ tiếng Trung mỗi ngày.';

  const bridge: LessonCard = {
    id: 'review-bridge',
    stage: 'practice',
    kind: 'bridge',
    heading: 'Ôn nhanh chỗ bạn hay nhầm',
    body: focusSummary,
    practiceCount: reviewCards.length,
  };

  return {
    day: 0,
    month: 1,
    week: 1,
    title: 'Ôn nhanh chỗ bạn hay nhầm',
    subtitle: focusSummary,
    minutes: 2,
    tag: 'Ôn nhanh 2 phút',
    cards: [bridge, ...reviewCards],
  };
}
