import { getLocalDateKey, getSkillMasterySummary } from '../progress/reducers.js';
import { TOTAL_GRAMMAR_LESSONS } from '../progress/roadmap.js';
import type { StudyProgressState } from '../progress/types.js';
import type {
  AnalyticsSkill,
  AnalyticsTargetTab,
  DailyActivityPoint,
  FiveSkillRadarPoint,
  MistakeDiagnosis,
  NewStudySessionEvent,
  SkillTrendPoint,
  SkillTrendsSeries,
  StudySessionEvent,
  StudyStreakAndMinutes,
} from './types.js';

export const MAX_ANALYTICS_EVENTS = 600;

const VALID_SKILLS = new Set<AnalyticsSkill>([
  'writing',
  'tones',
  'grammar',
  'listening',
  'practice',
]);

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

interface MistakeCatalogEntry {
  skill: AnalyticsSkill;
  titleVi: string;
  explanationVi: string;
  tipVi: string;
  targetTab: AnalyticsTargetTab;
  targetSubTab?: string;
  defaultItem?: string;
}

export const MISTAKE_CATALOG: Readonly<Record<string, MistakeCatalogEntry>> = {
  'reversed-stroke': {
    skill: 'writing',
    titleVi: 'Viết ngược chiều nét bút',
    explanationVi:
      'Một số nét bị kéo ngược hướng chuẩn (ví dụ nét ngang kéo phải→trái hoặc nét sổ kéo dưới→trên).',
    tipVi: 'Nhớ quy tắc vàng: Ngang luôn trái→phải, Sổ luôn trên→dưới, Phẩy từ trên phải xuống dưới trái.',
    targetTab: 'writing',
    targetSubTab: 'strokes',
    defaultItem: '永',
  },
  'wrong-order': {
    skill: 'writing',
    titleVi: 'Sai thứ tự bút thuận',
    explanationVi:
      'Thứ tự nét chưa theo 7 quy tắc chuẩn khiến dáng chữ dễ lệch khi viết nhanh ở chế độ Tự viết.',
    tipVi: 'Ôn lại 7 quy tắc: Ngang trước sổ sau, Phẩy trước mác sau, Ngoài trước trong sau, Đóng cửa sau cùng.',
    targetTab: 'writing',
    targetSubTab: 'rules',
    defaultItem: '国',
  },
  'off-center': {
    skill: 'writing',
    titleVi: 'Lệch tâm ô Mễ Tự Cách (米字格)',
    explanationVi:
      'Tâm chữ bị dạt sang biên hoặc tỷ lệ trái–phải, trên–dưới chưa cân đối trong khung vuông.',
    tipVi: 'Bật lưới 米字格 và neo nét trụ chính (nét sổ hoặc tâm bộ thủ) vào giao điểm chữ thập trung tâm.',
    targetTab: 'writing',
    defaultItem: '好',
  },
  'missing-stroke': {
    skill: 'writing',
    titleVi: 'Thiếu nét cơ bản trong chữ',
    explanationVi: 'Bài viết còn thiếu 1 hoặc nhiều nét so với cấu tạo chuẩn của chữ Hán.',
    tipVi: 'Đếm số nét trước khi hạ bút và tách chữ theo bộ thủ (trái–phải hoặc trên–dưới) để không sót nét.',
    targetTab: 'writing',
    defaultItem: '学',
  },
  'bad-curve': {
    skill: 'writing',
    titleVi: 'Độ cong nét Phẩy / Mác / Móc chưa đều',
    explanationVi: 'Nét phẩy (撇), mác (捺) hoặc gập móc (折/钩) chưa dứt khoát ở điểm chuyển hướng.',
    tipVi: 'Luyện riêng chữ 永 (8 nét kinh điển) ở chế độ Đồ nét để tay quen lực nhấn góc.',
    targetTab: 'writing',
    defaultItem: '永',
  },
  'too-short': {
    skill: 'writing',
    titleVi: 'Nét bút quá ngắn so với tỷ lệ chữ',
    explanationVi: 'Nét chủ đạo (ngang đáy hoặc sổ trụ) chưa đủ dài để đỡ khung chữ.',
    tipVi: 'Kéo dài nét chủ đạo chạm ~75% chiều rộng khung ô để chữ đứng vững.',
    targetTab: 'writing',
    defaultItem: '十',
  },
  'too-long': {
    skill: 'writing',
    titleVi: 'Nét bút kéo quá dài vượt khung',
    explanationVi: 'Một số nét phụ kéo dài lấn sang phần bộ thủ bên cạnh.',
    tipVi: 'Nhường không gian cho bộ thủ bên phải/dưới, chỉ kéo dài nét chủ đạo duy nhất trong chữ.',
    targetTab: 'writing',
    defaultItem: '明',
  },
  't2-vs-t4': {
    skill: 'tones',
    titleVi: 'Nhầm Thanh 2 (đi lên) với Thanh 4 (đi xuống)',
    explanationVi:
      'Đường cao độ chưa tách rõ hướng lên (35) và hướng dứt khoát xuống (51), lỗi rất phổ biến khi nói nhanh.',
    tipVi: 'Thanh 2 giống giọng hỏi ngạc nhiên "hả?"; Thanh 4 dứt khoát ngắn gọn như ra lệnh "đứng!".',
    targetTab: 'pronunciation',
    targetSubTab: 'tones',
    defaultItem: '2-4',
  },
  't2-vs-t3': {
    skill: 'tones',
    titleVi: 'Nhầm Thanh 2 với Thanh 3 (bẫy lớn của người Việt)',
    explanationVi:
      'Thanh 3 tiếng Trung xuống rất thấp (214 / bán thanh 21) và rền cổ họng, khác dấu hỏi nhẹ kiểu Việt.',
    tipVi: 'Hạ giọng thật trầm ở nửa đầu Thanh 3 trước khi móc lên nhẹ; luyện cặp 2-3 và 3-2 trên biểu đồ cao độ.',
    targetTab: 'pronunciation',
    targetSubTab: 'tones',
    defaultItem: '2-3',
  },
  't1-flat-drop': {
    skill: 'tones',
    titleVi: 'Thanh 1 (55) bị tụt cao độ ở cuối âm',
    explanationVi: 'Âm khởi đầu đủ cao nhưng cuối âm rơi xuống giống thanh ngang Việt pha thanh huyền.',
    tipVi: 'Giữ luồng hơi căng đều và cao ngang như nốt nhạc kéo dài trong 0.4 giây.',
    targetTab: 'pronunciation',
    targetSubTab: 'tones',
    defaultItem: '1-1',
  },
  't3-not-low': {
    skill: 'tones',
    titleVi: 'Thanh 3 chưa hạ đủ độ trầm (214)',
    explanationVi: 'Đáy cao độ còn lơ lửng ở mức trung bình khiến người nghe nhầm sang Thanh 2.',
    tipVi: 'Thả lỏng cổ họng cho giọng rơi xuống đáy giọng tự nhiên (mức 1 trên thang Chao 1–5).',
    targetTab: 'pronunciation',
    targetSubTab: 'tones',
    defaultItem: '3-1',
  },
  't4-too-gentle': {
    skill: 'tones',
    titleVi: 'Thanh 4 (51) rơi chưa đủ gắt',
    explanationVi: 'Thanh 4 rơi chậm và nông nên nghe gần giống thanh ngang hoặc thanh huyền.',
    tipVi: 'Khởi đầu thật cao ở mức 5 rồi cắt ngắn rơi thẳng xuống đáy mức 1 thật dứt khoát.',
    targetTab: 'pronunciation',
    targetSubTab: 'tones',
    defaultItem: '4-1',
  },
  'sandhi-3-3': {
    skill: 'tones',
    titleVi: 'Quên biến điệu 3 + 3 → 2 + 3 (ví dụ 你好)',
    explanationVi: 'Đọc cả hai âm tiết đều là Thanh 3 nặng khiến cụm từ bị ngắt quãng.',
    tipVi: 'Gặp 2 Thanh 3 đi liền nhau, đổi âm đầu thành Thanh 2 (nǐ hǎo → ní hǎo).',
    targetTab: 'pronunciation',
    targetSubTab: 'tones',
    defaultItem: '3-3',
  },
  'zh-vs-z': {
    skill: 'listening',
    titleVi: 'Nhầm âm uốn lưỡi zh / ch / sh với đầu lưỡi z / c / s',
    explanationVi:
      'Cặp âm uốn lưỡi (zh/ch/sh) và không uốn lưỡi (z/c/s) là bẫy tai nghe số 1 của người Việt.',
    tipVi: 'Âm zh/ch/sh cong đầu lưỡi chạm ngạc cứng nghe dày và đục hơn; z/c/s chạm mặt sau răng cửa nghe sắc mảnh.',
    targetTab: 'listening',
    targetSubTab: 'pairs',
    defaultItem: 'zh-z',
  },
  'ch-vs-c': {
    skill: 'listening',
    titleVi: 'Nhầm cặp bật hơi ch (uốn lưỡi) với c (đầu lưỡi)',
    explanationVi: 'Cả hai đều bật hơi mạnh nhưng vị trí đầu lưỡi tạo âm sắc hoàn toàn khác nhau.',
    tipVi: 'Nghe độ rít sắc ở răng của c so với luồng hơi dày uốn lưỡi của ch.',
    targetTab: 'listening',
    targetSubTab: 'pairs',
    defaultItem: 'ch-c',
  },
  'sh-vs-s': {
    skill: 'listening',
    titleVi: 'Nhầm cặp xát sh (uốn lưỡi) với s (đầu lưỡi)',
    explanationVi: 'Tần số gió của s cao và mảnh hơn sh rõ rệt khi nghe đối chiếu liên tiếp.',
    tipVi: 'Luyện 10 câu cặp tối thiểu sh/s với tốc độ chậm rồi tăng dần về 1.0x.',
    targetTab: 'listening',
    targetSubTab: 'pairs',
    defaultItem: 'sh-s',
  },
  'b-vs-p': {
    skill: 'listening',
    titleVi: 'Nhầm âm không bật hơi b / d / g với bật hơi p / t / k',
    explanationVi:
      'Người Việt hay nghe nhầm b tiếng Trung (không bật hơi, giống p nhẹ) với p tiếng Trung (bật luồng gió mạnh).',
    tipVi: 'Đặt tờ giấy trước miệng: p/t/k làm giấy rung mạnh; b/d/g hầu như không có luồng gió.',
    targetTab: 'listening',
    targetSubTab: 'pairs',
    defaultItem: 'b-p',
  },
  'd-vs-t': {
    skill: 'listening',
    titleVi: 'Nhầm cặp d (không bật hơi) với t (bật hơi mạnh)',
    explanationVi: 'd tiếng Trung phát âm gần "t" Việt không hơi, còn t tiếng Trung bật hơi mạnh giống "th".',
    tipVi: 'Tập trung lắng nghe tiếng gió "h" theo sau ngay khi mở đầu lưỡi ở âm t.',
    targetTab: 'listening',
    targetSubTab: 'pairs',
    defaultItem: 'd-t',
  },
  'g-vs-k': {
    skill: 'listening',
    titleVi: 'Nhầm cặp g (không bật hơi) với k (bật hơi cuống lưỡi)',
    explanationVi: 'g tiếng Trung giống "c" Việt, còn k tiếng Trung bật hơi mạnh từ cuống họng.',
    tipVi: 'Luyện đối chiếu cặp gē/kē, gāo/kāo trong phòng Luyện Tai Nghe.',
    targetTab: 'listening',
    targetSubTab: 'pairs',
    defaultItem: 'g-k',
  },
  'u-vs-v': {
    skill: 'listening',
    titleVi: 'Nhầm nguyên âm u (tròn môi sau) với ü (tròn môi trước)',
    explanationVi: 'Tiếng Việt không có nguyên âm ü nên tai thường gom ü thành u hoặc uy.',
    tipVi: 'Đặt khẩu hình nói "i" rồi chu tròn môi như huýt sáo để phát và nhận diện ü.',
    targetTab: 'listening',
    targetSubTab: 'pairs',
    defaultItem: 'u-v',
  },
  'n-vs-ng': {
    skill: 'listening',
    titleVi: 'Nhầm âm mũi trước -n với âm mũi sau -ng',
    explanationVi: 'Âm -ng mở khoang miệng và vang sâu ở cuống mũi hơn âm -n khép đầu lưỡi.',
    tipVi: 'Nghe kỹ độ mở của nguyên âm trước mũi: an/ang, en/eng, in/ing.',
    targetTab: 'listening',
    targetSubTab: 'pairs',
    defaultItem: 'n-ng',
  },
  'j-q-x': {
    skill: 'listening',
    titleVi: 'Nhầm nhóm mặt lưỡi j / q / x',
    explanationVi: 'Nhóm j/q/x đặt mặt lưỡi sát ngạc, đầu lưỡi tì răng dưới — khác hẳn ch/tr tiếng Việt.',
    tipVi: 'Mở Pinyin Studio xem sơ đồ khẩu hình j/q/x rồi luyện lại cặp âm tối thiểu.',
    targetTab: 'pronunciation',
    targetSubTab: 'pinyin',
    defaultItem: 'j-q-x',
  },
  'bu-vs-mei': {
    skill: 'grammar',
    titleVi: 'Nhầm phủ định 不 (bù) với 没 (méi)',
    explanationVi:
      'Người Việt hay dịch chữ "không" sang 不 cho mọi trường hợp, kể cả khi phủ định 有 hoặc sự việc đã xảy ra.',
    tipVi: 'Nhớ quy tắc thép: 有 LUÔN đi với 没 (没有); hành động quá khứ dùng 没(有); thói quen/hiện tại/tương lai dùng 不.',
    targetTab: 'grammar',
    defaultItem: 'g12',
  },
  'word-order-time-place': {
    skill: 'grammar',
    titleVi: 'Đặt nhầm vị trí Thời gian / Địa điểm sau Động từ',
    explanationVi:
      'Tiếng Việt nói "Tôi học ở thư viện hôm nay", nhưng tiếng Trung đặt Thời gian & 在+Địa điểm TRƯỚC động từ (STPVO).',
    tipVi: 'Áp dụng khung STPVO: Chủ ngữ → Thời gian → 在 + Địa điểm → Động từ → Tân ngữ.',
    targetTab: 'grammar',
    defaultItem: 'g16',
  },
  'missing-measure-word': {
    skill: 'grammar',
    titleVi: 'Thiếu Lượng từ giữa Số từ / 这那 và Danh từ',
    explanationVi: 'Tiếng Trung bắt buộc có lượng từ (个, 本, 杯...) giữa số đếm hoặc 这/那 với danh từ.',
    tipVi: 'Mọi cụm "Số + Danh từ" hoặc "Này/Kia + Danh từ" đều chèn lượng từ vào giữa: 一个人, 这本书.',
    targetTab: 'grammar',
    defaultItem: 'g05',
  },
  'shi-with-adj': {
    skill: 'grammar',
    titleVi: 'Dùng thừa 是 trước Tính từ (dịch sát tiếng Việt)',
    explanationVi: 'Dịch "Anh ấy rất bận" thành "他是忙" là sai — tiếng Trung dùng 很 + Tính từ thay cho 是.',
    tipVi: 'Chủ ngữ + 很 + Tính từ (他很忙), chỉ dùng 是 nối Danh từ với Danh từ.',
    targetTab: 'grammar',
    defaultItem: 'g03',
  },
  'de-order-reversed': {
    skill: 'grammar',
    titleVi: 'Đảo ngược thứ tự cụm định ngữ với 的',
    explanationVi: 'Tiếng Việt đặt danh từ chính trước ("sách của tôi"), tiếng Trung đặt ngược lại (我的书).',
    tipVi: 'Công thức ngược tiếng Việt: [Định ngữ bổ nghĩa] + 的 + [Danh từ chính ở cuối].',
    targetTab: 'grammar',
    defaultItem: 'g04',
  },
  'le-misuse': {
    skill: 'grammar',
    titleVi: 'Dùng nhầm trợ từ 了 (đặc biệt đi kèm 没)',
    explanationVi: 'Trong câu phủ định quá khứ với 没(有), KHÔNG được giữ lại 了.',
    tipVi: 'Khẳng định quá khứ: 我吃了; Phủ định quá khứ: 我没吃 (bỏ 了!).',
    targetTab: 'grammar',
    defaultItem: 'g22',
  },
};

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function clampDurationSec(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(7200, Math.round(value));
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function shiftLocalDateKey(baseMs: number, deltaDays: number): string {
  const dt = new Date(baseMs);
  dt.setHours(12, 0, 0, 0);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt.getTime());
}

function shortDayLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${Number(parts[2])}/${Number(parts[1])}`;
}

function parseDateKeyToMiddayMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return NaN;
  return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
}

function previousDateKey(dateKey: string): string {
  const ms = parseDateKeyToMiddayMs(dateKey);
  if (!Number.isFinite(ms)) return '';
  return shiftLocalDateKey(ms, -1);
}

function createEventId(timestamp: number, skill: AnalyticsSkill, itemKey?: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const slug = itemKey ? itemKey.replace(/[^a-zA-Z0-9\u4E00-\u9FFF_-]/g, '').slice(0, 8) : 's';
  return `ev_${timestamp}_${skill.slice(0, 2)}_${slug}_${rand}`;
}

export function normalizeSessionEvent(raw: unknown): StudySessionEvent | null {
  if (!isPlainObject(raw)) return null;
  const skill = raw.skill;
  if (typeof skill !== 'string' || !VALID_SKILLS.has(skill as AnalyticsSkill)) return null;

  const timestamp =
    typeof raw.timestamp === 'number' && Number.isFinite(raw.timestamp) && raw.timestamp > 0
      ? Math.round(raw.timestamp)
      : Date.now();

  const dateKey =
    typeof raw.dateKey === 'string' && DATE_KEY_RE.test(raw.dateKey)
      ? raw.dateKey
      : getLocalDateKey(timestamp);

  const tab =
    typeof raw.tab === 'string' && raw.tab.trim().length > 0 ? raw.tab.trim() : skill;

  const score = clampScore(typeof raw.score === 'number' ? raw.score : 0);
  const durationSec = clampDurationSec(typeof raw.durationSec === 'number' ? raw.durationSec : 0);

  const itemKey =
    typeof raw.itemKey === 'string' && raw.itemKey.trim().length > 0
      ? raw.itemKey.trim().slice(0, 48)
      : undefined;

  const dayNumber =
    typeof raw.dayNumber === 'number' &&
    Number.isFinite(raw.dayNumber) &&
    raw.dayNumber >= 1 &&
    raw.dayNumber <= 30
      ? Math.round(raw.dayNumber)
      : undefined;

  let mistakeTags: string[] | undefined;
  if (Array.isArray(raw.mistakeTags)) {
    const cleaned = Array.from(
      new Set(
        raw.mistakeTags
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t.length > 0 && t.length <= 48)
      )
    ).slice(0, 8);
    if (cleaned.length > 0) mistakeTags = cleaned;
  }

  const id =
    typeof raw.id === 'string' && raw.id.trim().length > 0
      ? raw.id.trim().slice(0, 80)
      : createEventId(timestamp, skill as AnalyticsSkill, itemKey);

  return {
    id,
    timestamp,
    dateKey,
    tab,
    skill: skill as AnalyticsSkill,
    score,
    durationSec,
    ...(itemKey !== undefined ? { itemKey } : {}),
    ...(dayNumber !== undefined ? { dayNumber } : {}),
    ...(mistakeTags !== undefined ? { mistakeTags } : {}),
  };
}

export function normalizeSessionEvents(raw: unknown): StudySessionEvent[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, StudySessionEvent>();
  for (const item of raw) {
    const normalized = normalizeSessionEvent(item);
    if (normalized) {
      byId.set(normalized.id, normalized);
    }
  }
  const sorted = Array.from(byId.values()).sort((a, b) => a.timestamp - b.timestamp);
  return sorted.length > MAX_ANALYTICS_EVENTS
    ? sorted.slice(sorted.length - MAX_ANALYTICS_EVENTS)
    : sorted;
}

/**
 * Appends a single study session event, deduplicating by ID and capping cleanly at 600 recent events.
 */
export function appendSessionEvent(
  events: readonly StudySessionEvent[],
  incoming: NewStudySessionEvent,
  nowMs: number = Date.now()
): StudySessionEvent[] {
  const timestamp =
    typeof incoming.timestamp === 'number' && Number.isFinite(incoming.timestamp)
      ? Math.round(incoming.timestamp)
      : nowMs;

  const normalized = normalizeSessionEvent({
    ...incoming,
    timestamp,
    dateKey: incoming.dateKey ?? getLocalDateKey(timestamp),
    id: incoming.id ?? createEventId(timestamp, incoming.skill, incoming.itemKey),
  });

  if (!normalized) return [...events];

  const byId = new Map<string, StudySessionEvent>();
  for (const ev of events) {
    byId.set(ev.id, ev);
  }
  byId.set(normalized.id, normalized);

  const sorted = Array.from(byId.values()).sort((a, b) => a.timestamp - b.timestamp);
  return sorted.length > MAX_ANALYTICS_EVENTS
    ? sorted.slice(sorted.length - MAX_ANALYTICS_EVENTS)
    : sorted;
}

/**
 * Smart-merges two session event logs by `id`, sorted chronologically and capped at 600 recent events.
 */
export function mergeSessionEvents(
  localEvents: readonly StudySessionEvent[],
  remoteEvents: readonly StudySessionEvent[]
): StudySessionEvent[] {
  const byId = new Map<string, StudySessionEvent>();
  for (const ev of localEvents) {
    const clean = normalizeSessionEvent(ev);
    if (clean) byId.set(clean.id, clean);
  }
  for (const ev of remoteEvents) {
    const clean = normalizeSessionEvent(ev);
    if (!clean) continue;
    const prev = byId.get(clean.id);
    if (!prev || clean.score > prev.score || clean.timestamp > prev.timestamp) {
      byId.set(clean.id, clean);
    }
  }
  const sorted = Array.from(byId.values()).sort((a, b) => a.timestamp - b.timestamp);
  return sorted.length > MAX_ANALYTICS_EVENTS
    ? sorted.slice(sorted.length - MAX_ANALYTICS_EVENTS)
    : sorted;
}

function minutesToIntensity(totalMinutes: number, sessions: number): 0 | 1 | 2 | 3 | 4 {
  if (sessions <= 0 && totalMinutes <= 0) return 0;
  if (totalMinutes < 5) return 1;
  if (totalMinutes < 15) return 2;
  if (totalMinutes < 25) return 3;
  return 4;
}

/**
 * Builds a 30-day chronological daily activity heatmap ending on `nowMs`.
 */
export function build30DayActivityHeatmap(
  events: readonly StudySessionEvent[],
  nowMs: number = Date.now()
): DailyActivityPoint[] {
  const buckets = new Map<string, { sessions: number; totalSec: number; scoreSum: number }>();

  for (const ev of events) {
    const cur = buckets.get(ev.dateKey) ?? { sessions: 0, totalSec: 0, scoreSum: 0 };
    cur.sessions += 1;
    cur.totalSec += Math.max(0, ev.durationSec);
    cur.scoreSum += clampScore(ev.score);
    buckets.set(ev.dateKey, cur);
  }

  const points: DailyActivityPoint[] = [];
  for (let offset = -29; offset <= 0; offset++) {
    const dateKey = shiftLocalDateKey(nowMs, offset);
    const bucket = buckets.get(dateKey);
    const sessions = bucket?.sessions ?? 0;
    const rawMinutes = bucket ? bucket.totalSec / 60 : 0;
    const totalMinutes =
      sessions > 0 ? Math.max(1, Math.round(rawMinutes)) : 0;
    const avgScore = sessions > 0 && bucket ? Math.round(bucket.scoreSum / sessions) : 0;

    points.push({
      dateKey,
      label: shortDayLabel(dateKey),
      sessions,
      totalMinutes,
      avgScore,
      intensity: minutesToIntensity(totalMinutes, sessions),
    });
  }
  return points;
}

function computeSeriesDelta(points: readonly SkillTrendPoint[]): number | null {
  const active = points.filter((p) => p.avgScore !== null);
  if (active.length < 2) return null;
  const first = active[0].avgScore ?? 0;
  const last = active[active.length - 1].avgScore ?? 0;
  return last - first;
}

/**
 * Builds 7-day or 30-day Writing % & Tone % daily trend sparklines.
 */
export function buildSkillTrends(
  events: readonly StudySessionEvent[],
  windowDays: 7 | 30 = 7,
  nowMs: number = Date.now()
): SkillTrendsSeries {
  const writingMap = new Map<string, { sum: number; count: number }>();
  const tonesMap = new Map<string, { sum: number; count: number }>();

  for (const ev of events) {
    if (ev.skill === 'writing') {
      const cur = writingMap.get(ev.dateKey) ?? { sum: 0, count: 0 };
      cur.sum += clampScore(ev.score);
      cur.count += 1;
      writingMap.set(ev.dateKey, cur);
    } else if (ev.skill === 'tones') {
      const cur = tonesMap.get(ev.dateKey) ?? { sum: 0, count: 0 };
      cur.sum += clampScore(ev.score);
      cur.count += 1;
      tonesMap.set(ev.dateKey, cur);
    }
  }

  const writing: SkillTrendPoint[] = [];
  const tones: SkillTrendPoint[] = [];

  for (let offset = -(windowDays - 1); offset <= 0; offset++) {
    const dateKey = shiftLocalDateKey(nowMs, offset);
    const label = shortDayLabel(dateKey);

    const w = writingMap.get(dateKey);
    writing.push({
      dateKey,
      label,
      avgScore: w && w.count > 0 ? Math.round(w.sum / w.count) : null,
      sessions: w?.count ?? 0,
    });

    const t = tonesMap.get(dateKey);
    tones.push({
      dateKey,
      label,
      avgScore: t && t.count > 0 ? Math.round(t.sum / t.count) : null,
      sessions: t?.count ?? 0,
    });
  }

  return {
    windowDays,
    writing,
    tones,
    writingDelta: computeSeriesDelta(writing),
    tonesDelta: computeSeriesDelta(tones),
  };
}

/**
 * Computes the 5-Skill Pentagon Radar combining historical mastery progress + recent session telemetry.
 */
export function compute5SkillRadar(
  events: readonly StudySessionEvent[],
  progress?: StudyProgressState
): FiveSkillRadarPoint[] {
  const bySkill: Record<AnalyticsSkill, { sum: number; count: number }> = {
    writing: { sum: 0, count: 0 },
    tones: { sum: 0, count: 0 },
    grammar: { sum: 0, count: 0 },
    listening: { sum: 0, count: 0 },
    practice: { sum: 0, count: 0 },
  };

  for (const ev of events) {
    bySkill[ev.skill].sum += clampScore(ev.score);
    bySkill[ev.skill].count += 1;
  }

  const summary = progress ? getSkillMasterySummary(progress) : null;

  const combine = (progressScore: number, hasProgress: boolean, skill: AnalyticsSkill): number => {
    const bucket = bySkill[skill];
    const eventAvg = bucket.count > 0 ? Math.round(bucket.sum / bucket.count) : 0;
    if (hasProgress && bucket.count > 0) {
      return clampScore(progressScore * 0.55 + eventAvg * 0.45);
    }
    if (bucket.count > 0) return clampScore(eventAvg);
    if (hasProgress) return clampScore(progressScore);
    return 0;
  };

  const grammarProgressPct = summary
    ? Math.max(
        Math.round((summary.grammarCompletedCount / TOTAL_GRAMMAR_LESSONS) * 100),
        summary.grammarCompletedCount > 0 ? Math.round(summary.grammarAvgPct * 0.65) : 0
      )
    : 0;

  const practiceProgressPct = summary
    ? Math.min(100, Math.round((summary.practiceCompletedCount / 15) * 100))
    : 0;

  return [
    {
      skill: 'writing',
      labelVi: 'Viết Chữ Hán %',
      shortLabel: 'Viết %',
      score: combine(summary?.writingAvgPct ?? 0, (summary?.writingPracticedCount ?? 0) > 0, 'writing'),
      sessions: bySkill.writing.count + (summary?.writingPracticedCount ?? 0),
      targetTab: 'writing',
    },
    {
      skill: 'tones',
      labelVi: 'Thanh Điệu %',
      shortLabel: 'Thanh %',
      score: combine(
        summary?.toneAvgPct ?? 0,
        (summary?.toneAvgPct ?? 0) > 0 || (summary?.tonePairsGreenCount ?? 0) > 0,
        'tones'
      ),
      sessions: bySkill.tones.count + Object.keys(progress?.tonePairScores ?? {}).length,
      targetTab: 'pronunciation',
    },
    {
      skill: 'grammar',
      labelVi: 'Ngữ Pháp',
      shortLabel: 'Ngữ pháp',
      score: combine(grammarProgressPct, (summary?.grammarCompletedCount ?? 0) > 0, 'grammar'),
      sessions: bySkill.grammar.count + (summary?.grammarCompletedCount ?? 0),
      targetTab: 'grammar',
    },
    {
      skill: 'listening',
      labelVi: 'Luyện Tai Nghe',
      shortLabel: 'Nghe %',
      score: combine(
        summary?.listeningAccuracyPct ?? 0,
        (summary?.listeningTotalDrills ?? 0) > 0,
        'listening'
      ),
      sessions: bySkill.listening.count + (summary?.listeningTotalDrills ?? 0),
      targetTab: 'listening',
    },
    {
      skill: 'practice',
      labelVi: 'Gõ & Hội Thoại',
      shortLabel: 'Gõ & Thoại',
      score: combine(practiceProgressPct, (summary?.practiceCompletedCount ?? 0) > 0, 'practice'),
      sessions: bySkill.practice.count + (summary?.practiceCompletedCount ?? 0),
      targetTab: 'practice',
    },
  ];
}

/**
 * Computes active study streaks (current & longest) and study minutes across today, 7d, 30d, and all-time.
 */
export function computeStudyStreakAndMinutes(
  events: readonly StudySessionEvent[],
  progress?: StudyProgressState,
  nowMs: number = Date.now()
): StudyStreakAndMinutes {
  const todayKey = getLocalDateKey(nowMs);
  const yesterdayKey = shiftLocalDateKey(nowMs, -1);
  const cutoff7Key = shiftLocalDateKey(nowMs, -6);
  const cutoff30Key = shiftLocalDateKey(nowMs, -29);

  const dateSet = new Set<string>();
  let totalSecAll = 0;
  let totalSec7 = 0;
  let totalSec30 = 0;
  let todaySec = 0;
  let scoreSum = 0;

  for (const ev of events) {
    dateSet.add(ev.dateKey);
    const sec = Math.max(0, ev.durationSec);
    totalSecAll += sec;
    scoreSum += clampScore(ev.score);
    if (ev.dateKey >= cutoff30Key && ev.dateKey <= todayKey) {
      totalSec30 += sec;
    }
    if (ev.dateKey >= cutoff7Key && ev.dateKey <= todayKey) {
      totalSec7 += sec;
    }
    if (ev.dateKey === todayKey) {
      todaySec += sec;
    }
  }

  // Compute current streak from distinct active dates
  let currentStreakDays = 0;
  let cursor = dateSet.has(todayKey) ? todayKey : dateSet.has(yesterdayKey) ? yesterdayKey : '';
  while (cursor && dateSet.has(cursor)) {
    currentStreakDays += 1;
    cursor = previousDateKey(cursor);
  }

  // Reconcile with progress streak if valid for today/yesterday
  if (
    progress &&
    (progress.streak.lastStudyDate === todayKey || progress.streak.lastStudyDate === yesterdayKey)
  ) {
    currentStreakDays = Math.max(currentStreakDays, progress.streak.current);
  }

  // Compute longest streak across all recorded dates
  const sortedDates = Array.from(dateSet).sort();
  let longestStreakDays = currentStreakDays;
  let run = 0;
  let prev = '';
  for (const d of sortedDates) {
    if (!prev || previousDateKey(d) === prev) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreakDays) longestStreakDays = run;
    prev = d;
  }

  let activeDays30 = 0;
  for (const d of dateSet) {
    if (d >= cutoff30Key && d <= todayKey) activeDays30 += 1;
  }

  const totalSessions = Math.max(events.length, progress?.streak.totalSessions ?? 0);
  const toMinutes = (sec: number, hasActivity: boolean) =>
    sec > 0 ? Math.max(1, Math.round(sec / 60)) : hasActivity ? 1 : 0;

  return {
    currentStreakDays,
    longestStreakDays,
    activeDays30,
    totalMinutesAllTime: toMinutes(totalSecAll, events.length > 0),
    totalMinutes7d: toMinutes(totalSec7, totalSec7 > 0),
    totalMinutes30d: toMinutes(totalSec30, activeDays30 > 0),
    todayMinutes: toMinutes(todaySec, dateSet.has(todayKey)),
    totalSessions,
    avgScoreAllTime: events.length > 0 ? Math.round(scoreSum / events.length) : 0,
  };
}

/**
 * Analyzes recurring mistake patterns from session event tags AND historical progress weak spots.
 */
export function analyzeMistakePatterns(
  events: readonly StudySessionEvent[],
  progress?: StudyProgressState,
  nowMs: number = Date.now()
): MistakeDiagnosis[] {
  const recentCutoff = shiftLocalDateKey(nowMs, -13);

  interface Bucket {
    tag: string;
    skill: AnalyticsSkill;
    count: number;
    recentCount: number;
    items: Map<string, number>;
  }

  const buckets = new Map<string, Bucket>();

  const bump = (
    rawTag: string,
    fallbackSkill: AnalyticsSkill,
    isRecent: boolean,
    itemKey?: string,
    weight = 1
  ) => {
    const tag = rawTag.trim().toLowerCase();
    if (!tag) return;
    const catalog = MISTAKE_CATALOG[tag];
    const existing = buckets.get(tag) ?? {
      tag,
      skill: catalog?.skill ?? fallbackSkill,
      count: 0,
      recentCount: 0,
      items: new Map<string, number>(),
    };
    existing.count += weight;
    if (isRecent) existing.recentCount += weight;
    if (itemKey) {
      existing.items.set(itemKey, (existing.items.get(itemKey) ?? 0) + weight);
    }
    buckets.set(tag, existing);
  };

  for (const ev of events) {
    if (!ev.mistakeTags || ev.mistakeTags.length === 0) continue;
    const isRecent = ev.dateKey >= recentCutoff;
    for (const tag of ev.mistakeTags) {
      bump(tag, ev.skill, isRecent, ev.itemKey, 1);
    }
  }

  // Enrich with historical progress weak signals when telemetry tags are sparse
  if (progress) {
    const weakStrokeEntries = Object.entries(progress.weakStrokeCounts);
    if (weakStrokeEntries.length > 0 && !buckets.has('bad-curve') && !buckets.has('reversed-stroke')) {
      const topStroke = weakStrokeEntries.sort((a, b) => b[1] - a[1])[0];
      if (topStroke && topStroke[1] >= 2) {
        bump('bad-curve', 'writing', true, topStroke[0], topStroke[1]);
      }
    }

    for (const [key, stat] of Object.entries(progress.listeningStats)) {
      if (stat.total >= 2 && stat.correct / stat.total < 0.75) {
        const lower = key.toLowerCase();
        if (lower.includes('zh') && lower.includes('z') && !buckets.has('zh-vs-z')) {
          bump('zh-vs-z', 'listening', true, key, stat.total - stat.correct);
        } else if (lower.includes('b') && lower.includes('p') && !buckets.has('b-vs-p')) {
          bump('b-vs-p', 'listening', true, key, stat.total - stat.correct);
        }
      }
    }

    const pair23 = progress.tonePairScores['2-3'];
    const pair32 = progress.tonePairScores['3-2'];
    if (
      ((typeof pair23 === 'number' && pair23 < 75) ||
        (typeof pair32 === 'number' && pair32 < 75)) &&
      !buckets.has('t2-vs-t3')
    ) {
      bump('t2-vs-t3', 'tones', true, typeof pair23 === 'number' && pair23 < 75 ? '2-3' : '3-2', 2);
    }
  }

  const results: MistakeDiagnosis[] = [];

  for (const bucket of buckets.values()) {
    const catalog = MISTAKE_CATALOG[bucket.tag];
    const affectedItems = Array.from(bucket.items.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([item]) => item)
      .slice(0, 4);

    const severity: 'high' | 'medium' | 'low' =
      bucket.count >= 3 || bucket.recentCount >= 2
        ? 'high'
        : bucket.count >= 2
          ? 'medium'
          : 'low';

    results.push({
      tag: bucket.tag,
      skill: bucket.skill,
      count: bucket.count,
      recentCount: bucket.recentCount,
      severity,
      titleVi: catalog?.titleVi ?? `Lỗi lặp lại: ${bucket.tag}`,
      explanationVi:
        catalog?.explanationVi ??
        'Lỗi này xuất hiện lặp lại trong các phiên luyện gần đây và đang kéo điểm trung bình xuống.',
      tipVi:
        catalog?.tipVi ??
        'Ôn chậm lại 3 phút tập trung sửa đúng lỗi này trước khi tăng tốc độ.',
      targetTab: catalog?.targetTab ?? (bucket.skill === 'tones' ? 'pronunciation' : bucket.skill),
      targetSubTab: catalog?.targetSubTab,
      targetItem: affectedItems[0] ?? catalog?.defaultItem,
      affectedItems,
    });
  }

  const severityRank: Record<'high' | 'medium' | 'low', number> = { high: 3, medium: 2, low: 1 };
  return results
    .sort((a, b) => {
      if (severityRank[b.severity] !== severityRank[a.severity]) {
        return severityRank[b.severity] - severityRank[a.severity];
      }
      if (b.recentCount !== a.recentCount) return b.recentCount - a.recentCount;
      return b.count - a.count;
    })
    .slice(0, 8);
}
