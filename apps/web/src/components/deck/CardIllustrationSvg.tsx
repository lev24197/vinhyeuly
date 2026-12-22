import React from 'react';
import type { CardIllustrationId } from '@mandarin-studio/shared/deck60';

export interface CardIllustrationSvgProps {
  id: CardIllustrationId;
  compact?: boolean;
  onSpeak?: (text: string, slow?: boolean) => void;
  className?: string;
}

const ILLUSTRATION_LABELS: Record<CardIllustrationId, string> = {
  'tone-4-paths': 'Minh họa 4 đường dấu giọng tiếng Trung',
  'tone-vs-viet': 'So sánh 4 dấu giọng tiếng Trung với dấu tiếng Việt',
  'mouth-vowels-6': 'Khẩu hình 6 nguyên âm đơn a o e i u ü',
  'mouth-u-round': 'Cách chu môi tròn đọc ü và quy tắc bỏ hai chấm',
  'mouth-puff-paper': 'Thử giấy trước miệng phân biệt bật hơi và không bật hơi',
  'mouth-tongue-curl': 'Cuộn đầu lưỡi lên vòm miệng cho nhóm zh ch sh r',
  'mouth-tongue-flat-vs-curl': 'So sánh lưỡi thẳng z c s với lưỡi cuộn zh ch sh r',
  'mouth-jqx-smile': 'Khẩu hình mỉm cười nhẹ cho nhóm âm j q x',
  'mouth-nose-n-ng': 'Phân biệt âm mũi trước -n và âm mũi sau -ng',
  'strokes-first-4': '4 nét viết cơ bản đầu tiên: Chấm, Ngang, Sổ, Phẩy',
  'strokes-last-4': '4 nét viết cơ bản tiếp theo: Mác, Hất, Gập, Móc',
  'strokes-rules-top': 'Quy tắc viết chữ: Ngang trước Sổ sau, Trên trước Dưới sau',
  'strokes-rules-box': 'Quy tắc viết khung: Ngoài trước Trong sau, Vào trước Đóng sau',
  'tone-change-33': 'Đổi dấu khi hai giọng 3 đứng cạnh nhau: 3 + 3 thành 2 + 3',
  'tone-change-bu-yi': 'Đổi dấu của chữ 不 và chữ 一 khi đọc liền',
  'tone-half-3': 'Nửa giọng 3 chỉ hạ trầm gọn khi đứng trước giọng khác',
  'tone-pairs-flow': 'Đọc nối mượt các cặp 2 dấu giọng liên tiếp',
  'char-parts-layout': '4 bố cục ghép bộ chữ Hán thường gặp',
  'sentence-svo': 'Trật tự câu cơ bản Ai + Làm gì + Cái gì',
  'sentence-shi-vs-hen': 'Phân biệt 是 nối danh từ và 很 nối tính từ',
  'sentence-de-flip': 'Quy tắc đảo ngược cụm có 的: danh từ chính đứng cuối',
  'sentence-measure-bridge': 'Cầu lượng từ nối giữa số đếm và danh từ',
  'sentence-bu-vs-mei': 'Phân biệt phủ định 不 ở hiện tại và 没 ở quá khứ',
  'sentence-questions-3': '3 cách đặt câu hỏi tiếng Trung phổ biến',
  'sentence-time-place-train': 'Đoàn tàu trật tự câu: Ai, Khi nào, Ở đâu, Làm gì',
  'space-positions-6': '6 hướng vị trí cơ bản quanh đồ vật',
  'verb-want-can-may': '5 từ chỉ mong muốn và khả năng: 想 要 会 能 可以',
  'time-zai-le-guo': 'Trục thời gian hành động: 过 đã từng, 了 đã xong, 正在 đang làm',
  'sentence-de-bi-link': 'Mẫu câu trình độ 得, so sánh 比 và nối câu 因为 所以',
  'typing-v-to-u': 'Gõ phím v thay cho chữ ü trên bàn phím điện thoại và máy tính',
  'state-zhe-ongoing': 'Trạng thái giữ nguyên với 着 so với đang làm 正在',
  'result-verb-done': 'Động từ ghép kết quả: nhìn thấy, nghe hiểu, làm xong',
  'ability-de-bu': 'Phân biệt làm nổi với 得 và không làm nổi với 不',
  'direction-in-out': 'Hướng di chuyển vào đây 进来 và ra ngoài 出去',
  'direction-up-down': 'Hướng di chuyển đi lên 上来 上去 và đi xuống 下来 下去',
  'sentence-ba-handle': 'Mẫu câu 把 đưa đồ vật lên trước để xử lý',
  'sentence-bei-passive': 'Mẫu câu bị động với 被 trong đời sống',
  'compare-meiyou-yue': 'So sánh không bằng 没有 và tăng dần 越来越',
  'focus-shi-de': 'Khung nhấn mạnh 是...的 cho thời gian, địa điểm, cách đi',
  'duration-frequency': 'Nói thời lượng bao lâu và số lần thực hiện',
  'distance-li-cong': 'Nói khoảng cách 离 và lộ trình từ A đến B',
  'logic-if-notonly': 'Câu điều kiện 如果...就 và tăng tiến 不但...而且',
  'dialogue-shop-food': 'Hội thoại gọi món và thanh toán tại quán ăn',
  'dialogue-travel-help': 'Hội thoại hỏi đường, đặt xe và nhờ giúp đỡ',
  'milestone-trophy': 'Cúp chúc mừng hoàn thành chặng học tập',
  'clinic-body-symptoms': 'Khám bệnh cơ bản: báo sốt và phân biệt uống thuốc trước hay sau ăn',
  'hotel-room-wifi': 'Nhận phòng khách sạn: hỏi mật khẩu mạng và giờ trả phòng',
  'train-ticket-gate': 'Đi tàu và xe: hỏi giờ chạy, cửa soát vé và giờ đến nơi',
  'restaurant-order-menu': 'Dặn quán ăn và trà sữa: ít đường, ít đá, không cay',
  'price-bargain-jin': 'So sánh cân Trung Quốc 1 cân bằng 500 gam và cách hỏi giá',
  'month-graduation-seal': 'Dấu ấn chúc mừng hoàn thành tổng kết chặng học',
  'taxi-directions-turn': '3 hướng chỉ đường cơ bản: đi thẳng, rẽ trái, rẽ phải',
  'coffee-phone-wechat': 'Hẹn giờ gặp bạn và chốt lịch thân thiện',
  'polite-sorry-thanks': 'Cặp câu lịch sự thông dụng: cảm ơn, đáp lại và xin lỗi, không sao',
  'ask-repeat-slowly': '2 câu cứu nguy khi nghe không kịp: nhờ nhắc lại và nói chậm',
  'family-dinner-warm': '3 câu trò chuyện ấm áp bên bữa cơm và lúc tiễn bạn',
  'numbers-money-kuai': 'Phân biệt đơn vị tiền tệ viết 元 và nói 块 khi thanh toán',
  'weather-seasons-4': '4 từ thời tiết quen thuộc: nắng, mưa, lạnh, nóng',
  'measure-ge-ben-bei': '3 lượng từ gặp mỗi ngày: người, quyển sách và ly trà',
  'modal-hui-neng-keyi': 'Phân biệt cách dùng 会 biết làm, 能 có thể và 可以 được phép',
  'experience-ever-guo': 'Trải nghiệm đã từng làm với 过 và chưa từng với 没…过',
  'duration-le-double': 'Hai chữ 了 diễn tả việc đã làm và vẫn đang tiếp tục',
  'concession-suiran-danshi': 'Cặp từ nối 虽然…但是… nghĩa là tuy nhưng rất tự nhiên',
  'time-clock-half-quarter': '3 cách nói giờ thông dụng: rưỡi, kém 15 phút và giờ đúng',
  'money-change-qr': 'Thanh toán quét mã WeChat Alipay và câu trả lại tiền thừa',
  'family-titles-tree': '6 cách gọi người thân trong gia đình: bố mẹ, anh chị, em trai em gái',
  'body-parts-ache': '3 chỗ đau hay gặp khi khám bệnh: đau đầu, đau bụng, đau họng',
  'hobbies-sports-play': 'Mẹo nhớ động từ chơi thể thao và nhạc cụ: 打 dùng tay, 踢 dùng chân, 弹 gảy phím',
  'calendar-week-month': 'Bảng thứ trong tuần tránh nhầm lẫn: 星期一 là Thứ 2 và 星期天 là Chủ nhật',
  'complement-hao-wan-dong': '3 cụm động từ chốt kết quả hay gặp: ăn xong, nghe hiểu, làm xong đẹp',
  'conjunction-yinwei-suoyi': 'Cặp câu nhân quả 因为 vì và 所以 nên diễn đạt rõ lý do',
  'location-zhe-na-nar': 'Phân biệt 3 từ chỉ nơi chốn dễ nhầm: ở đây 这儿, ở kia 那儿, ở đâu 哪儿',
  'transport-bus-subway-walk': '3 cách đi lại phổ biến: tàu điện 坐地铁, bắt xe 打车, đi bộ 走路',
  'comparison-bi-geng': '3 mức so sánh hơn: cơ bản 比, hơn chút 一点 và hơn nhiều 得多',
  'frequency-always-never': 'Thang tần suất hành động từ luôn luôn 总是 đến chưa bao giờ 从来不',
  'delivery-package-door': '3 câu nhận đồ giao và bưu kiện: đặt đồ ăn, bưu kiện, để trước cửa',
  'sightseeing-ticket-photo': 'Đi tham quan tự tin: hỏi giá vé, giờ đóng cửa và nhờ chụp ảnh',
  'park-tea-hobby-chat': 'Trò chuyện nhẹ nhàng ở quán trà và công viên: hỏi sở thích, uống trà, đi dạo',
  'phone-number-digits': 'Mẹo đọc số 1 là yāo trong số phòng, số điện thoại và 2 số khẩn cấp 110, 120',
  'time-morning-evening': '4 buổi trong ngày: buổi sáng 早上, buổi trưa 中午, buổi chiều 下午 và buổi tối 晚上',
};

function makeSpeakProps(
  onSpeak: ((text: string, slow?: boolean) => void) | undefined,
  speakText: string,
  ariaLabel: string
): React.SVGProps<SVGGElement> {
  if (!onSpeak) return {};
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': ariaLabel,
    className:
      'cursor-pointer transition-opacity duration-150 active:opacity-80 focus:outline-none hover:[&>rect:first-of-type]:stroke-[var(--theme-accent)] focus-visible:[&>rect:first-of-type]:stroke-[var(--theme-accent)] hover:[&>circle:first-of-type]:stroke-[var(--theme-accent)] focus-visible:[&>circle:first-of-type]:stroke-[var(--theme-accent)]',
    style: { cursor: 'pointer' },
    onClick: () => onSpeak(speakText, false),
    onKeyDown: (e: React.KeyboardEvent<SVGGElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSpeak(speakText, false);
      }
    },
  };
}

function renderSpeakerCue(x: number, y: number, color: string): React.ReactNode {
  return (
    <g transform={`translate(${x}, ${y})`} aria-hidden="true">
      <path d="M 0 2.5 L 2.2 2.5 L 4.5 0.5 L 4.5 6.5 L 2.2 4.5 L 0 4.5 Z" fill={color} />
      <path
        d="M 6.2 1.5 Q 7.8 3.5 6.2 5.5"
        fill="none"
        stroke={color}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </g>
  );
}

function renderMonth1Svg(
  id: CardIllustrationId,
  onSpeak?: (text: string, slow?: boolean) => void
): React.ReactNode {
  switch (id) {
    case 'tone-4-paths': {
      const toneItems = [
        {
          id: 't1',
          label: '1. mā',
          desc: 'Cao đều',
          speak: '妈',
          color: 'var(--tone-1)',
          path: 'M 46 27 L 90 27',
          end: [90, 27] as const,
          cx: 71,
          hitX: 40,
        },
        {
          id: 't2',
          label: '2. má',
          desc: 'Đi lên',
          speak: '麻',
          color: 'var(--tone-2)',
          path: 'M 114 66 Q 136 54 160 27',
          end: [160, 27] as const,
          cx: 139,
          hitX: 108,
        },
        {
          id: 't3',
          label: '3. mǎ',
          desc: 'Trầm uốn',
          speak: '马',
          color: 'var(--tone-3)',
          path: 'M 182 72 Q 202 104 218 92 L 231 54',
          end: [231, 54] as const,
          cx: 207,
          hitX: 176,
        },
        {
          id: 't4',
          label: '4. mà',
          desc: 'Rơi mạnh',
          speak: '骂',
          color: 'var(--tone-4)',
          path: 'M 252 27 Q 274 58 298 96',
          end: [298, 96] as const,
          cx: 276,
          hitX: 245,
        },
      ];

      return (
        <g>
          {/* Pitch guide lines */}
          {[
            { y: 24, label: 'Cao' },
            { y: 60, label: 'Vừa' },
            { y: 96, label: 'Thấp' },
          ].map((row) => (
            <g key={row.label}>
              <line
                x1="36"
                y1={row.y}
                x2="308"
                y2={row.y}
                stroke="var(--theme-border)"
                strokeWidth="1"
                strokeDasharray={row.label === 'Vừa' ? '4 3' : '2 3'}
              />
              <text
                x="32"
                y={row.y + 3.5}
                textAnchor="end"
                fontSize="9.5"
                fontWeight="700"
                fill="var(--theme-muted-ink)"
              >
                {row.label}
              </text>
            </g>
          ))}

          {toneItems.map((item) => {
            return (
              <g
                key={item.id}
                {...makeSpeakProps(onSpeak, item.speak, `Nghe ${item.label} (${item.desc})`)}
              >
                <rect
                  x={item.hitX}
                  y="8"
                  width="62"
                  height="134"
                  rx="10"
                  fill={onSpeak ? 'var(--theme-surface)' : 'transparent'}
                  fillOpacity={onSpeak ? 0.55 : 0}
                  stroke={onSpeak ? 'var(--theme-border)' : 'none'}
                  strokeWidth="1"
                />
                <path
                  d={item.path}
                  fill="none"
                  stroke={item.color}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx={item.end[0]} cy={item.end[1]} r="3.5" fill={item.color} />
                {onSpeak && renderSpeakerCue(item.hitX + 49, 11, item.color)}
                <text
                  x={item.cx}
                  y="122"
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="700"
                  fill={item.color}
                >
                  {item.label}
                </text>
                <text
                  x={item.cx}
                  y="136"
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="var(--theme-muted-ink)"
                >
                  {item.desc}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    case 'tone-vs-viet':
      return (
        <g>
          {[
            { zh: 'mā (1)', speak: '妈', vn: 'Cao hơn ngang', note: 'Phẳng, không tụt', color: 'var(--tone-1)', y: 12 },
            { zh: 'má (2)', speak: '麻', vn: 'Gần dấu sắc', note: 'Lên dứt khoát', color: 'var(--tone-2)', y: 45 },
            { zh: 'mǎ (3)', speak: '马', vn: 'Trầm hơn hỏi', note: 'Hạ sâu rồi nhấc', color: 'var(--tone-3)', y: 78 },
            { zh: 'mà (4)', speak: '骂', vn: 'Mạnh hơn huyền', note: 'Rơi nhanh từ cao', color: 'var(--tone-4)', y: 111 },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(12, ${item.y})`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe ${item.zh}: ${item.vn}`)}
            >
              <rect
                width="296"
                height="27"
                rx="8"
                fill="var(--theme-surface)"
                stroke="var(--theme-border)"
                strokeWidth="1.1"
              />
              <rect x="4" y="4" width="58" height="19" rx="5" fill="var(--theme-surface-subtle)" />
              <text x="33" y="17" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={item.color}>
                {item.zh}
              </text>
              <text x="70" y="17" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
                {item.vn}
              </text>
              <text x={onSpeak ? '276' : '288'} y="17" textAnchor="end" fontSize="9.5" fill="var(--theme-muted-ink)">
                {item.note}
              </text>
              {onSpeak && renderSpeakerCue(282, 10, item.color)}
            </g>
          ))}
        </g>
      );

    case 'mouth-vowels-6':
      return (
        <g>
          {[
            { v: 'a', speak: '啊', desc: 'Há to', rx: 14, ry: 11, fill: 'var(--tone-1)' },
            { v: 'o', speak: '哦', desc: 'Tròn vừa', rx: 10, ry: 10, fill: 'var(--tone-2)' },
            { v: 'e', speak: '鹅', desc: 'Hé nhẹ ơ', rx: 13, ry: 6, fill: 'var(--tone-3)' },
            { v: 'i', speak: '衣', desc: 'Cười dẹt', rx: 15, ry: 4, fill: 'var(--tone-4)' },
            { v: 'u', speak: '乌', desc: 'Chu tròn', rx: 6, ry: 6, fill: 'var(--theme-accent)' },
            { v: 'ü', speak: '迂', desc: 'Môi u + i', rx: 5, ry: 5, fill: 'var(--theme-accent)' },
          ].map((item, idx) => {
            const col = idx % 3;
            const row = Math.floor(idx / 3);
            const x = 14 + col * 100;
            const y = 10 + row * 68;
            return (
              <g
                key={item.v}
                transform={`translate(${x}, ${y})`}
                {...makeSpeakProps(onSpeak, item.speak, `Nghe nguyên âm ${item.v} (${item.desc})`)}
              >
                <rect
                  width="92"
                  height="60"
                  rx="11"
                  fill="var(--theme-surface)"
                  stroke={onSpeak ? 'var(--theme-border-strong)' : 'var(--theme-border)'}
                  strokeWidth="1.2"
                />
                {onSpeak && renderSpeakerCue(79, 6, item.fill)}
                <ellipse
                  cx="30"
                  cy="28"
                  rx={item.rx}
                  ry={item.ry}
                  fill="var(--theme-accent-soft)"
                  stroke={item.fill}
                  strokeWidth="2.2"
                />
                {item.v === 'ü' && (
                  <circle cx="30" cy="28" r="10" fill="none" stroke={item.fill} strokeWidth="1.2" strokeDasharray="2 2" />
                )}
                <text x="66" y="31" textAnchor="middle" fontSize="18" fontWeight="800" fill={item.fill}>
                  {item.v}
                </text>
                <text x="46" y="51" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--theme-muted-ink)">
                  {item.desc}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'mouth-u-round':
      return (
        <g>
          {/* Left: How to say u vs ü (interactive tap u vs ü) */}
          <rect x="12" y="10" width="132" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />

          {/* Tap u (乌) */}
          <g {...makeSpeakProps(onSpeak, '乌', 'Nghe nguyên âm u')}>
            <circle cx="46" cy="48" r="20" fill="var(--theme-surface-subtle)" stroke="var(--tone-4)" strokeWidth="2" />
            <text x="46" y="53" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--tone-4)">
              u
            </text>
            {onSpeak && renderSpeakerCue(58, 22, 'var(--tone-4)')}
          </g>

          <text x="78" y="52" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--theme-muted-ink)">
            →
          </text>

          {/* Tap ü (鱼) */}
          <g {...makeSpeakProps(onSpeak, '鱼', 'Nghe nguyên âm tròn môi ü')}>
            <circle cx="110" cy="48" r="20" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="2" />
            <circle cx="110" cy="48" r="10" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.8" />
            <text x="110" y="52.5" textAnchor="middle" fontSize="13.5" fontWeight="800" fill="var(--theme-accent)">
              ü
            </text>
            {onSpeak && renderSpeakerCue(122, 22, 'var(--theme-accent)')}
          </g>

          <text x="78" y="90" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
            Chu môi như &quot;u&quot;
          </text>
          <text x="78" y="107" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-accent)">
            + Lưỡi đọc &quot;i&quot;
          </text>
          <text x="78" y="125" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
            Giữ tròn môi không mở
          </text>

          {/* Right: 2 spelling rules */}
          <rect x="154" y="10" width="154" height="60" rx="11" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.2" />
          <text x="231" y="29" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-accent)">
            j · q · x · y → Bỏ 2 chấm
          </text>
          <text x="231" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-ink)">
            ju · qu · xu · yu
          </text>
          <text x="231" y="61" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
            Viết u nhưng VẪN đọc ü
          </text>

          <rect x="154" y="78" width="154" height="60" rx="11" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.2" />
          <text x="231" y="97" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-success)">
            n · l → Giữ nguyên 2 chấm
          </text>
          <text x="231" y="114" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-ink)">
            nǚ (女) · lǜ (绿)
          </text>
          <text x="231" y="129" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
            Để khỏi nhầm với nu / lu
          </text>
        </g>
      );

    case 'mouth-puff-paper':
      return (
        <g>
          {/* Left: No puff (interactive tap b/d/g) */}
          <g {...makeSpeakProps(onSpeak, '八，大，哥', 'Nghe nhóm không bật hơi: b, d, g')}>
            <rect x="12" y="10" width="142" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            <rect x="20" y="18" width="114" height="20" rx="10" fill="var(--theme-surface-subtle)" />
            <text x="77" y="31.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--tone-4)">
              KHÔNG BẬT HƠI
            </text>
            {onSpeak && renderSpeakerCue(140, 24, 'var(--tone-4)')}
            <text x="83" y="54" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--tone-4)">
              b · d · g · z · zh · j
            </text>
            {/* Mouth + still paper */}
            <path d="M 32 84 Q 50 76 62 86 Q 50 96 32 88 Z" fill="var(--theme-surface-subtle)" stroke="var(--theme-ink)" strokeWidth="1.6" />
            <line x1="68" y1="86" x2="84" y2="86" stroke="var(--theme-muted-ink)" strokeWidth="1.5" strokeDasharray="2 3" />
            <rect x="92" y="66" width="9" height="40" rx="2" fill="var(--theme-surface-subtle)" stroke="var(--theme-ink)" strokeWidth="1.5" />
            <text x="124" y="84" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--theme-muted-ink)">
              Giấy
            </text>
            <text x="124" y="96" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--theme-muted-ink)">
              đứng yên
            </text>
            <text x="83" y="126" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              Mở nhẹ, luồng hơi êm
            </text>
          </g>

          {/* Right: Strong puff (interactive tap p/t/k) */}
          <g {...makeSpeakProps(onSpeak, '怕，他，课', 'Nghe nhóm bật hơi mạnh: p, t, k')}>
            <rect x="166" y="10" width="142" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.5" />
            <rect x="174" y="18" width="114" height="20" rx="10" fill="var(--theme-accent-soft)" />
            <text x="231" y="31.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-accent)">
              BẬT HƠI MẠNH
            </text>
            {onSpeak && renderSpeakerCue(294, 24, 'var(--theme-accent)')}
            <text x="237" y="54" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--theme-accent)">
              p · t · k · c · ch · q
            </text>
            {/* Mouth + burst arrows + flying paper */}
            <path d="M 180 84 Q 198 74 210 86 Q 198 98 180 88 Z" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.6" />
            <path d="M 216 79 L 244 74 M 216 86 L 248 86 M 216 93 L 244 98" stroke="var(--theme-accent)" strokeWidth="2.2" strokeLinecap="round" />
            <polygon points="252,66 261,64 274,104 265,107" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.6" />
            <text x="287" y="84" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-accent)">
              Giấy
            </text>
            <text x="287" y="96" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-accent)">
              bay!
            </text>
            <text x="237" y="126" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--theme-ink)">
              Thổi mạnh vào tờ giấy
            </text>
          </g>
        </g>
      );

    case 'mouth-tongue-curl':
      return (
        <g {...makeSpeakProps(onSpeak, '知道，吃饭，老师，人', 'Nghe nhóm âm uốn lưỡi zh, ch, sh, r')}>
          <rect x="14" y="10" width="292" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(291, 18, 'var(--theme-accent)')}
          {/* Side profile palate */}
          <path d="M 48 64 Q 100 32 162 66" fill="none" stroke="var(--theme-muted-ink)" strokeWidth="2.4" strokeLinecap="round" />
          {/* Upper tooth */}
          <rect x="42" y="64" width="9" height="16" rx="2.5" fill="var(--theme-surface-subtle)" stroke="var(--theme-ink)" strokeWidth="1.4" />
          {/* Curled tongue */}
          <path d="M 164 114 Q 118 112 96 86 Q 84 72 96 56" fill="none" stroke="var(--theme-accent)" strokeWidth="7.5" strokeLinecap="round" />
          <circle cx="96" cy="56" r="5" fill="var(--theme-warning)" />
          {/* Curl arrow */}
          <path d="M 74 96 Q 66 78 82 62" fill="none" stroke="var(--tone-4)" strokeWidth="1.8" strokeDasharray="3 2" />
          <polygon points="79,59 87,59 84,66" fill="var(--tone-4)" />

          {/* Right explanation */}
          <text x="184" y="42" fontSize="14" fontWeight="800" fill="var(--theme-accent)">
            zh · ch · sh · r
          </text>
          <text x="184" y="64" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
            Cuộn đầu lưỡi lên trên
          </text>
          <text x="184" y="82" fontSize="10" fill="var(--theme-muted-ink)">
            Chạm nhẹ vòm miệng cứng
          </text>
          <rect x="184" y="96" width="110" height="26" rx="8" fill="var(--theme-accent-soft)" />
          <text x="239" y="113" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-accent)">
            Giữ lưỡi cong khi đọc
          </text>
        </g>
      );

    case 'mouth-tongue-flat-vs-curl':
      return (
        <g>
          {/* Left: z c s flat (tap -> 早) */}
          <g {...makeSpeakProps(onSpeak, '早', 'Nghe âm lưỡi thẳng z, c, s: 早')}>
            <rect x="12" y="10" width="142" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            <text x="78" y="29" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--tone-4)">
              z · c · s (Lưỡi thẳng)
            </text>
            {onSpeak && renderSpeakerCue(141, 15, 'var(--tone-4)')}
            <path d="M 36 58 Q 82 40 126 62" fill="none" stroke="var(--theme-muted-ink)" strokeWidth="2" />
            <rect x="30" y="58" width="8" height="14" rx="2" fill="var(--theme-surface-subtle)" stroke="var(--theme-ink)" strokeWidth="1.3" />
            <path d="M 130 96 Q 86 90 42 70" fill="none" stroke="var(--tone-4)" strokeWidth="6.5" strokeLinecap="round" />
            <circle cx="42" cy="70" r="4" fill="var(--theme-accent)" />
            <text x="83" y="115" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
              Duỗi thẳng sát kẽ răng
            </text>
            <text x="83" y="129" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              VD: zǎo (早 sớm)
            </text>
          </g>

          {/* Right: zh ch sh r curled (tap -> 找) */}
          <g {...makeSpeakProps(onSpeak, '找', 'Nghe âm uốn lưỡi zh, ch, sh: 找')}>
            <rect x="166" y="10" width="142" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            <text x="232" y="29" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--theme-accent)">
              zh · ch · sh · r (Cuộn)
            </text>
            {onSpeak && renderSpeakerCue(295, 15, 'var(--theme-accent)')}
            <path d="M 190 58 Q 236 40 280 62" fill="none" stroke="var(--theme-muted-ink)" strokeWidth="2" />
            <rect x="184" y="58" width="8" height="14" rx="2" fill="var(--theme-surface-subtle)" stroke="var(--theme-ink)" strokeWidth="1.3" />
            <path d="M 284 96 Q 248 94 232 76 Q 222 66 232 54" fill="none" stroke="var(--theme-accent)" strokeWidth="6.5" strokeLinecap="round" />
            <circle cx="232" cy="54" r="4" fill="var(--theme-warning)" />
            <text x="237" y="115" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
              Cuộn cong lên vòm trên
            </text>
            <text x="237" y="129" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              VD: zhǎo (找 tìm)
            </text>
          </g>
        </g>
      );

    case 'mouth-jqx-smile':
      return (
        <g>
          <rect x="14" y="10" width="292" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--tone-3)" strokeWidth="1.4" />
          {/* Friendly smile lips graphic */}
          <circle cx="76" cy="70" r="38" fill="var(--theme-success-soft)" stroke="var(--tone-3)" strokeWidth="1.8" />
          <path d="M 52 70 Q 76 87 100 70" fill="none" stroke="var(--tone-3)" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M 52 70 Q 76 62 100 70" fill="none" stroke="var(--tone-3)" strokeWidth="2" strokeLinecap="round" />
          <path d="M 44 68 L 36 68 M 108 68 L 116 68" stroke="var(--theme-accent)" strokeWidth="2" strokeLinecap="round" />
          <text x="76" y="124" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--tone-3)">
            Khóe miệng kéo ngang
          </text>

          {/* 3 Interactive Tap Chips: j (家), q (七), x (西) */}
          {[
            { letter: 'j', ex: '家', speak: '家', x: 134 },
            { letter: 'q', ex: '七', speak: '七', x: 189 },
            { letter: 'x', ex: '西', speak: '西', x: 244 },
          ].map((item) => (
            <g
              key={item.letter}
              transform={`translate(${item.x}, 18)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe âm ${item.letter}: ${item.ex}`)}
            >
              <rect
                width="50"
                height="28"
                rx="8"
                fill="var(--theme-success-soft)"
                stroke="var(--tone-3)"
                strokeWidth="1.3"
              />
              <text x="20" y="19" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--tone-3)">
                {item.letter} {item.ex}
              </text>
              {onSpeak && renderSpeakerCue(39, 10, 'var(--tone-3)')}
            </g>
          ))}

          <text x="134" y="65" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
            Mỉm cười nhẹ, đầu lưỡi tì răng dưới
          </text>
          <text x="134" y="82" fontSize="10" fill="var(--theme-muted-ink)">
            j (không bật hơi) · q (bật hơi) · x (êm)
          </text>
          <rect x="134" y="94" width="160" height="28" rx="8" fill="var(--theme-surface-subtle)" />
          <text x="214" y="112" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
            Chỉ đi với i và ü (ji · qi · xi)
          </text>
        </g>
      );

    case 'mouth-nose-n-ng':
      return (
        <g>
          {/* Left -n (tap -> 安) */}
          <g {...makeSpeakProps(onSpeak, '安', 'Nghe âm mũi trước -n: 安')}>
            <rect x="12" y="10" width="142" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--tone-3)" strokeWidth="1.4" />
            <text x="79" y="29" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--tone-3)">
              Đuôi -n (Trước)
            </text>
            {onSpeak && renderSpeakerCue(141, 15, 'var(--tone-3)')}
            <path d="M 36 58 Q 82 40 126 62" fill="none" stroke="var(--theme-muted-ink)" strokeWidth="2" />
            <path d="M 122 92 Q 86 86 58 54" fill="none" stroke="var(--tone-3)" strokeWidth="6" strokeLinecap="round" />
            <circle cx="58" cy="54" r="4.5" fill="var(--theme-accent)" />
            <text x="83" y="112" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
              Đầu lưỡi chạm lợi trên
            </text>
            <text x="83" y="128" textAnchor="middle" fontSize="9.5" fill="var(--tone-3)" fontWeight="700">
              an · en · in (âm gọn)
            </text>
          </g>

          {/* Right -ng (tap -> 昂) */}
          <g {...makeSpeakProps(onSpeak, '昂', 'Nghe âm mũi sau -ng: 昂')}>
            <rect x="166" y="10" width="142" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            <text x="233" y="29" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--theme-accent)">
              Đuôi -ng (Sau)
            </text>
            {onSpeak && renderSpeakerCue(295, 15, 'var(--theme-accent)')}
            <path d="M 190 58 Q 236 40 280 62" fill="none" stroke="var(--theme-muted-ink)" strokeWidth="2" />
            <path d="M 200 88 Q 240 88 262 60" fill="none" stroke="var(--theme-accent)" strokeWidth="6" strokeLinecap="round" />
            <circle cx="262" cy="60" r="4.5" fill="var(--theme-warning)" />
            <text x="237" y="112" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
              Cuống lưỡi nâng phía sau
            </text>
            <text x="237" y="128" textAnchor="middle" fontSize="9.5" fill="var(--theme-accent)" fontWeight="700">
              ang · eng · ing (vang)
            </text>
          </g>
        </g>
      );

    case 'strokes-first-4':
      return (
        <g>
          {[
            { name: 'Chấm', zh: '点', p: 'M 26 24 Q 36 34 42 46', dot: [26, 24] },
            { name: 'Ngang', zh: '横', p: 'M 14 36 L 54 36', dot: [14, 36] },
            { name: 'Sổ', zh: '竖', p: 'M 34 14 L 34 56', dot: [34, 14] },
            { name: 'Phẩy', zh: '撇', p: 'M 48 16 Q 34 36 18 54', dot: [48, 16] },
          ].map((st, idx) => {
            const x = 10 + idx * 77;
            return (
              <g
                key={st.name}
                transform={`translate(${x}, 14)`}
                {...makeSpeakProps(onSpeak, st.zh, `Nghe tên nét ${st.name}: ${st.zh}`)}
              >
                <rect width="69" height="120" rx="12" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
                <rect x="7" y="8" width="55" height="62" rx="8" fill="var(--theme-surface-subtle)" />
                <line x1="34.5" y1="8" x2="34.5" y2="70" stroke="var(--theme-grid-guide)" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="7" y1="39" x2="62" y2="39" stroke="var(--theme-grid-guide)" strokeWidth="1" strokeDasharray="3 3" />
                <path d={st.p} fill="none" stroke="var(--theme-ink)" strokeWidth="4.2" strokeLinecap="round" />
                <circle cx={st.dot[0]} cy={st.dot[1]} r="4" fill="var(--theme-accent)" />
                <text x="34.5" y="92" textAnchor="middle" fontSize="13" fontWeight="700" className="font-hanzi" fill="var(--theme-accent)">
                  {st.zh}
                </text>
                {onSpeak && renderSpeakerCue(55, 82, 'var(--theme-accent)')}
                <text x="34.5" y="110" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
                  {idx + 1}. {st.name}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'strokes-last-4':
      return (
        <g>
          {[
            { name: 'Mác', zh: '捺', p: 'M 18 18 Q 32 38 52 52', dot: [18, 18] },
            { name: 'Hất', zh: '提', p: 'M 16 52 L 52 24', dot: [16, 52] },
            { name: 'Gập', zh: '折', p: 'M 16 22 L 50 22 L 50 54', dot: [16, 22] },
            { name: 'Móc', zh: '钩', p: 'M 40 14 L 40 54 L 24 44', dot: [40, 14] },
          ].map((st, idx) => {
            const x = 10 + idx * 77;
            return (
              <g
                key={st.name}
                transform={`translate(${x}, 14)`}
                {...makeSpeakProps(onSpeak, st.zh, `Nghe tên nét ${st.name}: ${st.zh}`)}
              >
                <rect width="69" height="120" rx="12" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
                <rect x="7" y="8" width="55" height="62" rx="8" fill="var(--theme-surface-subtle)" />
                <line x1="34.5" y1="8" x2="34.5" y2="70" stroke="var(--theme-grid-guide)" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="7" y1="39" x2="62" y2="39" stroke="var(--theme-grid-guide)" strokeWidth="1" strokeDasharray="3 3" />
                <path d={st.p} fill="none" stroke="var(--theme-ink)" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={st.dot[0]} cy={st.dot[1]} r="4" fill="var(--theme-accent)" />
                <text x="34.5" y="92" textAnchor="middle" fontSize="13" fontWeight="700" className="font-hanzi" fill="var(--theme-accent)">
                  {st.zh}
                </text>
                {onSpeak && renderSpeakerCue(55, 82, 'var(--theme-accent)')}
                <text x="34.5" y="110" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
                  {idx + 5}. {st.name}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'strokes-rules-top':
      return (
        <g>
          {[
            { n: '1', title: 'Ngang → Sổ', ex: '十', sub: '一 rồi 丨' },
            { n: '2', title: 'Phẩy → Mác', ex: '人', sub: 'Trái rồi phải' },
            { n: '3', title: 'Trên → Dưới', ex: '三', sub: 'Cao xuống thấp' },
            { n: '4', title: 'Trái → Phải', ex: '你', sub: 'Bên trái trước' },
          ].map((r, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 12 + col * 152;
            const y = 10 + row * 66;
            return (
              <g
                key={r.n}
                transform={`translate(${x}, ${y})`}
                {...makeSpeakProps(onSpeak, r.ex, `Nghe chữ mẫu quy tắc ${r.n}: ${r.ex}`)}
              >
                <rect width="144" height="58" rx="11" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
                {onSpeak && renderSpeakerCue(130, 8, 'var(--theme-accent)')}
                <circle cx="18" cy="20" r="9" fill="var(--theme-accent)" />
                <text x="18" y="23.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-accent-ink)">
                  {r.n}
                </text>
                <text x="33" y="24" fontSize="11.5" fontWeight="700" fill="var(--theme-ink)">
                  {r.title}
                </text>
                <text x="16" y="45" fontSize="9.5" fill="var(--theme-muted-ink)">
                  {r.sub}
                </text>
                <text x="130" y="44" textAnchor="end" fontSize="22" className="font-hanzi" fill="var(--theme-accent)">
                  {r.ex}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'strokes-rules-box':
      return (
        <g>
          {[
            { n: '5', title: 'Ngoài → Trong', ex: '月', hint: 'Vẽ khung trước' },
            { n: '6', title: 'Vào → Đóng', ex: '国', hint: 'Đóng đáy sau cùng' },
            { n: '7', title: 'Giữa → 2 bên', ex: '小', hint: 'Trục giữa trước' },
          ].map((r, idx) => {
            const x = 10 + idx * 102;
            return (
              <g
                key={r.n}
                transform={`translate(${x}, 14)`}
                {...makeSpeakProps(onSpeak, r.ex, `Nghe chữ mẫu quy tắc ${r.n}: ${r.ex}`)}
              >
                <rect width="96" height="120" rx="12" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
                {onSpeak && renderSpeakerCue(82, 13, 'var(--theme-accent)')}
                <circle cx="20" cy="20" r="9" fill="var(--theme-accent)" />
                <text x="20" y="23.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-accent-ink)">
                  {r.n}
                </text>
                <text x="48" y="68" textAnchor="middle" fontSize="34" className="font-hanzi" fill="var(--theme-ink)">
                  {r.ex}
                </text>
                <text x="48" y="94" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-accent)">
                  {r.title}
                </text>
                <text x="48" y="110" textAnchor="middle" fontSize="9" fill="var(--theme-muted-ink)">
                  {r.hint}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'tone-change-33':
      return (
        <g>
          {/* Before box */}
          <rect x="12" y="14" width="122" height="120" rx="12" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.3" />
          <text x="73" y="34" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-muted-ink)">
            KHI VIẾT (3 + 3)
          </text>
          <text x="73" y="72" textAnchor="middle" fontSize="28" className="font-hanzi" fill="var(--theme-ink)">
            你好
          </text>
          <text x="73" y="98" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--tone-3)">
            nǐ + hǎo
          </text>
          <text x="73" y="118" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
            Đọc liền rất nặng hơi
          </text>

          {/* Arrow */}
          <path d="M 140 74 L 172 74" stroke="var(--theme-accent)" strokeWidth="3" strokeLinecap="round" />
          <polygon points="172,68 182,74 172,80" fill="var(--theme-accent)" />
          <text x="160" y="62" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--theme-accent)">
            Đọc là
          </text>

          {/* After box (interactive tap -> 你好) */}
          <g {...makeSpeakProps(onSpeak, '你好', 'Nghe đổi dấu 你好 đọc là ní hǎo')}>
            <rect x="186" y="14" width="122" height="120" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.6" />
            <text x="242" y="34" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-success)">
              KHI ĐỌC (2 + 3)
            </text>
            {onSpeak && renderSpeakerCue(295, 20, 'var(--theme-success)')}
            <text x="247" y="72" textAnchor="middle" fontSize="28" className="font-hanzi" fill="var(--theme-ink)">
              你好
            </text>
            <text x="247" y="98" textAnchor="middle" fontSize="13.5" fontWeight="800" fill="var(--theme-ink)">
              <tspan fill="var(--tone-2)">ní</tspan>
              <tspan> + </tspan>
              <tspan fill="var(--tone-3)">hǎo</tspan>
            </text>
            <text x="247" y="118" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--theme-success)">
              Chữ đầu nâng lên dấu 2!
            </text>
          </g>
        </g>
      );

    case 'tone-change-bu-yi':
      return (
        <g>
          {/* Left: 不 (tap -> 不是) */}
          <g {...makeSpeakProps(onSpeak, '不是', 'Nghe đổi dấu chữ 不: 不是 bú shì')}>
            <rect x="12" y="12" width="144" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--tone-1)" strokeWidth="1.4" />
            <text x="80" y="34" textAnchor="middle" fontSize="13.5" fontWeight="800" fill="var(--tone-1)">
              Chữ 不 (bù)
            </text>
            {onSpeak && renderSpeakerCue(143, 19, 'var(--tone-1)')}
            <rect x="22" y="44" width="124" height="36" rx="8" fill="var(--theme-accent-soft)" />
            <text x="84" y="60" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-accent)">
              Trước dấu 4 → đọc bú
            </text>
            <text x="84" y="74" textAnchor="middle" fontSize="10" fill="var(--theme-ink)">
              不是 → bú shì
            </text>
            <text x="84" y="102" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              Trước dấu 1 / 2 / 3
            </text>
            <text x="84" y="118" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
              vẫn giữ nguyên bù
            </text>
          </g>

          {/* Right: 一 (tap -> 一个) */}
          <g {...makeSpeakProps(onSpeak, '一个', 'Nghe đổi dấu chữ 一: 一个 yí gè')}>
            <rect x="164" y="12" width="144" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            <text x="232" y="34" textAnchor="middle" fontSize="13.5" fontWeight="800" fill="var(--tone-4)">
              Chữ 一 (yī)
            </text>
            {onSpeak && renderSpeakerCue(295, 19, 'var(--tone-4)')}
            <rect x="174" y="44" width="124" height="36" rx="8" fill="var(--theme-surface-subtle)" />
            <text x="236" y="60" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--tone-2)">
              Trước dấu 4 → đọc yí
            </text>
            <text x="236" y="74" textAnchor="middle" fontSize="10" fill="var(--theme-ink)">
              一个 → yí gè
            </text>
            <rect x="174" y="88" width="124" height="36" rx="8" fill="var(--theme-surface-subtle)" />
            <text x="236" y="104" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--tone-4)">
              Trước 1/2/3 → đọc yì
            </text>
            <text x="236" y="118" textAnchor="middle" fontSize="10" fill="var(--theme-ink)">
              一天 → yì tiān
            </text>
          </g>
        </g>
      );

    case 'tone-half-3':
      return (
        <g>
          <rect x="12" y="12" width="296" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--tone-3)" strokeWidth="1.4" />
          <text x="160" y="32" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--tone-3)">
            Nửa giọng 3 (khi đứng trước dấu 1 · 2 · 4)
          </text>
          {/* Full tone 3 faded vs Half 3 bold */}
          <path d="M 32 62 Q 60 106 86 92 L 106 54" fill="none" stroke="var(--theme-border-strong)" strokeWidth="3" strokeDasharray="4 3" strokeLinecap="round" />
          <path d="M 32 62 Q 60 106 86 96" fill="none" stroke="var(--tone-3)" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="86" cy="96" r="4" fill="var(--tone-3)" />
          {/* Next syllable high tone 1 */}
          <path d="M 118 46 L 170 46" fill="none" stroke="var(--tone-1)" strokeWidth="4" strokeLinecap="round" />
          <text x="58" y="120" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--tone-3)">
            Chỉ hạ trầm (lǎo)
          </text>
          <text x="144" y="120" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--tone-1)">
            Nối ngay (shī)
          </text>

          {/* Example callout (interactive tap -> 老师) */}
          <g {...makeSpeakProps(onSpeak, '老师', 'Nghe nửa giọng 3: 老师 lǎoshī')}>
            <rect x="188" y="46" width="108" height="74" rx="10" fill="var(--theme-success-soft)" stroke={onSpeak ? 'var(--theme-success)' : 'none'} strokeWidth="1.2" />
            {onSpeak && renderSpeakerCue(283, 52, 'var(--theme-success)')}
            <text x="242" y="72" textAnchor="middle" fontSize="22" className="font-hanzi" fill="var(--theme-ink)">
              老师
            </text>
            <text x="242" y="92" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--theme-success)">
              lǎoshī
            </text>
            <text x="242" y="109" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              Không móc đuôi lên!
            </text>
          </g>
        </g>
      );

    case 'tone-pairs-flow':
      return (
        <g>
          {[
            { pair: '1 + 4', speak: '高兴', p1: 'M 14 26 L 52 26', p2: 'M 64 25 L 102 48', c1: 'var(--tone-1)', c2: 'var(--tone-4)', label: '高兴 gāoxìng' },
            { pair: '2 + 3', speak: '苹果', p1: 'M 14 46 L 52 25', p2: 'M 64 42 Q 82 54 102 34', c1: 'var(--tone-2)', c2: 'var(--tone-3)', label: '苹果 píngguǒ' },
            { pair: '3 + 1', speak: '老师', p1: 'M 14 39 Q 34 52 52 48', p2: 'M 64 26 L 102 26', c1: 'var(--tone-3)', c2: 'var(--tone-1)', label: '老师 lǎoshī' },
            { pair: '4 + 2', speak: '问题', p1: 'M 14 25 L 52 48', p2: 'M 64 46 L 102 25', c1: 'var(--tone-4)', c2: 'var(--tone-2)', label: '问题 wèntí' },
          ].map((item, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 12 + col * 152;
            const y = 8 + row * 68;
            return (
              <g
                key={item.pair}
                transform={`translate(${x}, ${y})`}
                {...makeSpeakProps(onSpeak, item.speak, `Nghe cặp dấu ${item.pair}: ${item.label}`)}
              >
                <rect width="144" height="60" rx="11" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
                <text x="10" y="16" fontSize="9.5" fontWeight="800" fill="var(--theme-muted-ink)">
                  Cặp {item.pair}
                </text>
                <text x={onSpeak ? '126' : '134'} y="16" textAnchor="end" fontSize="9.5" fontWeight="700" fill="var(--theme-ink)">
                  {item.label}
                </text>
                {onSpeak && renderSpeakerCue(131, 9, item.c1)}
                <g transform="translate(14, 2)">
                  <path d={item.p1} fill="none" stroke={item.c1} strokeWidth="3.2" strokeLinecap="round" />
                  <path d={item.p2} fill="none" stroke={item.c2} strokeWidth="3.2" strokeLinecap="round" />
                </g>
              </g>
            );
          })}
        </g>
      );

    case 'char-parts-layout':
      return (
        <g>
          {[
            { title: 'Trái – Phải', ex: '好', kind: 'lr' },
            { title: 'Trên – Dưới', ex: '字', kind: 'tb' },
            { title: 'Bao kín', ex: '国', kind: 'full' },
            { title: 'Nửa bao', ex: '这', kind: 'half' },
          ].map((it, idx) => {
            const x = 10 + idx * 77;
            return (
              <g
                key={it.title}
                transform={`translate(${x}, 12)`}
                {...makeSpeakProps(onSpeak, it.ex, `Nghe chữ mẫu bố cục ${it.title}: ${it.ex}`)}
              >
                <rect width="70" height="124" rx="11" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
                <g transform="translate(13, 12)">
                  <rect width="44" height="44" rx="7" fill="var(--theme-surface-subtle)" stroke="var(--theme-border-strong)" strokeWidth="1.2" />
                  {it.kind === 'lr' && <rect x="3" y="3" width="16" height="38" rx="3" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />}
                  {it.kind === 'tb' && <rect x="3" y="3" width="38" height="16" rx="3" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />}
                  {it.kind === 'full' && (
                    <>
                      <rect x="3" y="3" width="38" height="38" rx="3" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />
                      <rect x="12" y="12" width="20" height="20" rx="2" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" />
                    </>
                  )}
                  {it.kind === 'half' && (
                    <path d="M 6 6 L 6 38 L 38 38 L 38 28 L 16 28 L 16 6 Z" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />
                  )}
                </g>
                <text x="35" y="88" textAnchor="middle" fontSize="22" className="font-hanzi" fill="var(--theme-ink)">
                  {it.ex}
                </text>
                {onSpeak && renderSpeakerCue(56, 76, 'var(--theme-accent)')}
                <text x="35" y="111" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-accent)">
                  {it.title}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'sentence-svo':
      return (
        <g {...makeSpeakProps(onSpeak, '我喝茶', 'Nghe câu mẫu 我喝茶: Tôi uống trà')}>
          <rect x="12" y="14" width="296" height="120" rx="12" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(294, 21, 'var(--theme-success)')}
          <text x="160" y="35" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--theme-success)">
            Giống hệt trật tự tiếng Việt!
          </text>
          {[
            { role: 'Ai', zh: '我', vi: 'Tôi', color: 'var(--tone-4)', x: 24 },
            { role: 'Làm gì', zh: '喝', vi: 'uống', color: 'var(--tone-1)', x: 120 },
            { role: 'Cái gì', zh: '茶', vi: 'trà', color: 'var(--tone-3)', x: 216 },
          ].map((b, i) => (
            <g key={b.role}>
              <rect x={b.x} y="46" width="80" height="72" rx="10" fill="var(--theme-surface-subtle)" stroke={b.color} strokeWidth="1.3" />
              <text x={b.x + 40} y="62" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={b.color}>
                {b.role}
              </text>
              <text x={b.x + 40} y="92" textAnchor="middle" fontSize="24" className="font-hanzi" fill="var(--theme-ink)">
                {b.zh}
              </text>
              <text x={b.x + 40} y="110" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--theme-muted-ink)">
                {b.vi}
              </text>
              {i < 2 && (
                <text x={b.x + 88} y="88" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--theme-muted-ink)">
                  +
                </text>
              )}
            </g>
          ))}
        </g>
      );

    case 'sentence-shi-vs-hen':
      return (
        <g>
          {/* Left: 是 for nouns (tap -> 我是学生) */}
          <g {...makeSpeakProps(onSpeak, '我是学生', 'Nghe câu với 是: 我是学生')}>
            <rect x="12" y="12" width="142" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(141, 18, 'var(--tone-4)')}
            <text x="80" y="32" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--tone-4)">
              是 + Danh từ
            </text>
            <text x="83" y="64" textAnchor="middle" fontSize="20" className="font-hanzi" fill="var(--theme-ink)">
              我是学生
            </text>
            <text x="83" y="84" textAnchor="middle" fontSize="10" fill="var(--theme-muted-ink)">
              Tôi là học sinh
            </text>
            <rect x="22" y="98" width="122" height="26" rx="7" fill="var(--theme-danger-soft)" />
            <text x="83" y="115" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-danger)">
              Không dùng: 我是忙
            </text>
          </g>

          {/* Right: 很 for adjectives (tap -> 我很忙) */}
          <g {...makeSpeakProps(onSpeak, '我很忙', 'Nghe câu với 很: 我很忙')}>
            <rect x="166" y="12" width="142" height="124" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(295, 18, 'var(--theme-success)')}
            <text x="234" y="32" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--theme-success)">
              很 + Tính từ
            </text>
            <text x="237" y="64" textAnchor="middle" fontSize="20" className="font-hanzi" fill="var(--theme-ink)">
              我很忙
            </text>
            <text x="237" y="84" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--theme-success)">
              wǒ hěn máng (Tôi bận)
            </text>
            <rect x="176" y="98" width="122" height="26" rx="7" fill="var(--theme-surface)" />
            <text x="237" y="115" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
              很 làm chốt nối câu
            </text>
          </g>
        </g>
      );

    case 'sentence-de-flip':
      return (
        <g>
          {/* Top Vietnamese */}
          <rect x="14" y="12" width="292" height="44" rx="10" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
          <text x="26" y="30" fontSize="9.5" fontWeight="700" fill="var(--theme-muted-ink)">
            Tiếng Việt:
          </text>
          <text x="160" y="45" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-ink)">
            <tspan fill="var(--tone-4)">Sách</tspan>
            <tspan> của </tspan>
            <tspan fill="var(--theme-accent)">tôi</tspan>
          </text>

          {/* Flip arrows */}
          <path d="M 118 58 Q 160 72 204 86" fill="none" stroke="var(--tone-4)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M 204 58 Q 160 72 118 86" fill="none" stroke="var(--theme-accent)" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="128" y="62" width="64" height="19" rx="9" fill="var(--theme-accent)" />
          <text x="160" y="75" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--theme-accent-ink)">
            Đảo ngược!
          </text>

          {/* Bottom Mandarin (interactive tap -> 我的书) */}
          <g {...makeSpeakProps(onSpeak, '我的书', 'Nghe cụm 我的书: sách của tôi')}>
            <rect x="14" y="88" width="292" height="48" rx="10" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(292, 95, 'var(--theme-success)')}
            <text x="160" y="113" textAnchor="middle" fontSize="20" className="font-hanzi" fill="var(--theme-ink)">
              <tspan fill="var(--theme-accent)">我</tspan>
              <tspan> 的 </tspan>
              <tspan fill="var(--tone-4)">书</tspan>
            </text>
            <text x="160" y="129" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-success)">
              wǒ de shū (Danh từ chính luôn ở cuối)
            </text>
          </g>
        </g>
      );

    case 'sentence-measure-bridge':
      return (
        <g>
          {/* Bridge equation */}
          <rect x="12" y="14" width="76" height="48" rx="10" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
          <text x="50" y="34" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--tone-4)">
            Số đếm
          </text>
          <text x="50" y="53" textAnchor="middle" fontSize="15" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
            一 / 两
          </text>

          <rect x="100" y="10" width="120" height="56" rx="12" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.6" />
          <text x="160" y="30" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--theme-accent)">
            CẦU LƯỢNG TỪ
          </text>
          <text x="160" y="52" textAnchor="middle" fontSize="16" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
            个 · 本 · 杯
          </text>

          <rect x="232" y="14" width="76" height="48" rx="10" fill="var(--theme-surface)" stroke="var(--tone-3)" strokeWidth="1.4" />
          <text x="270" y="34" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--tone-3)">
            Danh từ
          </text>
          <text x="270" y="53" textAnchor="middle" fontSize="15" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
            人 · 书 · 茶
          </text>

          {/* 3 Examples (interactive tap) */}
          {[
            { ex: '一个人', sub: '1 người', x: 12 },
            { ex: '两本书', sub: '2 cuốn sách', x: 114 },
            { ex: '一杯茶', sub: '1 ly trà', x: 216 },
          ].map((c) => (
            <g
              key={c.ex}
              transform={`translate(${c.x}, 80)`}
              {...makeSpeakProps(onSpeak, c.ex, `Nghe cụm ${c.ex}: ${c.sub}`)}
            >
              <rect width="92" height="54" rx="10" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
              {onSpeak && renderSpeakerCue(80, 5, 'var(--theme-accent)')}
              <text x="46" y="31" textAnchor="middle" fontSize="16.5" className="font-hanzi" fill="var(--theme-ink)">
                {c.ex}
              </text>
              <text x="46" y="47" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--theme-muted-ink)">
                {c.sub}
              </text>
            </g>
          ))}
        </g>
      );

    case 'sentence-bu-vs-mei':
      return (
        <g>
          {/* Timeline arrow */}
          <line x1="20" y1="24" x2="296" y2="24" stroke="var(--theme-border-strong)" strokeWidth="2" />
          <polygon points="294,19 304,24 294,29" fill="var(--theme-border-strong)" />
          <circle cx="84" cy="24" r="5" fill="var(--theme-accent)" />
          <circle cx="236" cy="24" r="5" fill="var(--tone-4)" />
          <text x="84" y="14" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-accent)">
            Quá khứ
          </text>
          <text x="236" y="14" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--tone-4)">
            Hiện tại · Tương lai
          </text>

          {/* Left: 没 (interactive tap -> 昨天没去) */}
          <g {...makeSpeakProps(onSpeak, '昨天没去', 'Nghe câu quá khứ: 昨天没去')}>
            <rect x="12" y="38" width="142" height="98" rx="12" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(141, 45, 'var(--theme-accent)')}
            <text x="80" y="61" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              没(有) méi
            </text>
            <text x="83" y="83" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
              Đã không / Không có
            </text>
            <text x="83" y="102" textAnchor="middle" fontSize="11" className="font-hanzi" fill="var(--theme-ink)">
              昨天没去 · 没有钱
            </text>
            <text x="83" y="122" textAnchor="middle" fontSize="9.5" fill="var(--theme-accent)">
              Luôn dùng 没有 (cấm 不有)
            </text>
          </g>

          {/* Right: 不 (interactive tap -> 我不去) */}
          <g {...makeSpeakProps(onSpeak, '我不去', 'Nghe câu hiện tại: 我不去')}>
            <rect x="166" y="38" width="142" height="98" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(295, 45, 'var(--tone-4)')}
            <text x="234" y="61" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--tone-4)">
              不 bù
            </text>
            <text x="237" y="83" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
              Thói quen · Không muốn
            </text>
            <text x="237" y="102" textAnchor="middle" fontSize="11" className="font-hanzi" fill="var(--theme-ink)">
              我不去 · 不喝茶
            </text>
            <text x="237" y="122" textAnchor="middle" fontSize="9.5" fill="var(--tone-4)">
              Dùng cho 是 &amp; tính từ
            </text>
          </g>
        </g>
      );

    case 'sentence-questions-3':
      return (
        <g>
          {[
            { n: '1', tag: 'Thêm 吗', ex: '你忙吗？', speak: '你忙吗', sub: 'Câu thường + 吗 ở cuối', color: 'var(--tone-4)' },
            { n: '2', tag: 'Có - Không', ex: '你去不去？', speak: '你去不去', sub: 'Ghép V + 不 + V ở giữa', color: 'var(--tone-3)' },
            { n: '3', tag: 'Từ hỏi tại chỗ', ex: '你吃什么？', speak: '你吃什么', sub: 'Đặt 什么/谁 đúng chỗ trả lời', color: 'var(--theme-accent)' },
          ].map((q, idx) => (
            <g
              key={q.n}
              transform={`translate(12, ${10 + idx * 44})`}
              {...makeSpeakProps(onSpeak, q.speak, `Nghe câu hỏi: ${q.ex}`)}
            >
              <rect width="296" height="38" rx="10" fill="var(--theme-surface)" stroke={q.color} strokeWidth="1.3" />
              <circle cx="20" cy="19" r="10" fill={q.color} />
              <text x="20" y="22.5" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--theme-accent-ink)">
                {q.n}
              </text>
              <text x="38" y="17" fontSize="10.5" fontWeight="800" fill={q.color}>
                {q.tag}
              </text>
              <text x="38" y="31" fontSize="9.5" fill="var(--theme-muted-ink)">
                {q.sub}
              </text>
              <text x={onSpeak ? '275' : '284'} y="24" textAnchor="end" fontSize="14" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
                {q.ex}
              </text>
              {onSpeak && renderSpeakerCue(282, 15, q.color)}
            </g>
          ))}
        </g>
      );

    case 'sentence-time-place-train':
      return (
        <g {...makeSpeakProps(onSpeak, '我明天在家看书', 'Nghe câu mẫu: 我明天在家看书')}>
          <rect x="4" y="4" width="312" height="140" rx="12" fill="transparent" stroke="transparent" strokeWidth="1.4" />
          <text x="155" y="24" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--theme-accent)">
            Đoàn tàu trật tự câu vàng (Không đảo ra cuối!)
          </text>
          {onSpeak && renderSpeakerCue(296, 16, 'var(--theme-accent)')}
          {[
            { step: '1. Ai', zh: '我', vi: 'Tôi', color: 'var(--tone-4)', x: 12 },
            { step: '2. Khi nào', zh: '明天', vi: 'Ngày mai', color: 'var(--tone-2)', x: 88 },
            { step: '3. Ở đâu', zh: '在家', vi: 'Ở nhà', color: 'var(--tone-3)', x: 164 },
            { step: '4. Làm gì', zh: '看书', vi: 'Đọc sách', color: 'var(--tone-1)', x: 240 },
          ].map((car, i) => (
            <g key={car.step}>
              <rect x={car.x} y="38" width="68" height="74" rx="11" fill="var(--theme-surface)" stroke={car.color} strokeWidth="1.5" />
              <text x={car.x + 34} y="54" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={car.color}>
                {car.step}
              </text>
              <text x={car.x + 34} y="82" textAnchor="middle" fontSize="19" className="font-hanzi" fill="var(--theme-ink)">
                {car.zh}
              </text>
              <text x={car.x + 34} y="102" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
                {car.vi}
              </text>
              {/* Train wheels */}
              <circle cx={car.x + 18} cy="117" r="4.5" fill="var(--theme-border-strong)" />
              <circle cx={car.x + 50} cy="117" r="4.5" fill="var(--theme-border-strong)" />
              {i < 3 && (
                <line x1={car.x + 68} y1="76" x2={car.x + 76} y2="76" stroke="var(--theme-border-strong)" strokeWidth="3" />
              )}
            </g>
          ))}
          <line x1="12" y1="125" x2="308" y2="125" stroke="var(--theme-border-strong)" strokeWidth="2" />
          <text x="160" y="140" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--theme-muted-ink)">
            Thời gian &amp; Địa điểm luôn đứng TRƯỚC động từ
          </text>
        </g>
      );

    case 'space-positions-6':
      return (
        <g>
          {/* Center box (tap -> 里面) */}
          <g {...makeSpeakProps(onSpeak, '里面', 'Nghe vị trí bên trong: 里面')}>
            <rect x="116" y="48" width="88" height="52" rx="10" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.8" />
            {onSpeak && renderSpeakerCue(192, 53, 'var(--theme-accent)')}
            <text x="155" y="76" textAnchor="middle" fontSize="13.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              里 (Trong)
            </text>
            <text x="160" y="92" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--theme-muted-ink)">
              Cái hộp / Bàn
            </text>
          </g>

          {/* Up (tap -> 上面) */}
          <g {...makeSpeakProps(onSpeak, '上面', 'Nghe vị trí bên trên: 上面')}>
            <rect x="116" y="8" width="88" height="28" rx="8" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.2" />
            <text x={onSpeak ? '154' : '160'} y="26" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--tone-4)">
              上 · Trên
            </text>
            {onSpeak && renderSpeakerCue(192, 18, 'var(--tone-4)')}
          </g>

          {/* Down (tap -> 下面) */}
          <g {...makeSpeakProps(onSpeak, '下面', 'Nghe vị trí bên dưới: 下面')}>
            <rect x="116" y="112" width="88" height="28" rx="8" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.2" />
            <text x={onSpeak ? '154' : '160'} y="130" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--tone-4)">
              下 · Dưới
            </text>
            {onSpeak && renderSpeakerCue(192, 122, 'var(--tone-4)')}
          </g>

          {/* Left: Front & Outside */}
          <g {...makeSpeakProps(onSpeak, '前面', 'Nghe vị trí phía trước: 前面')}>
            <rect x="14" y="34" width="88" height="34" rx="8" fill="var(--theme-surface)" stroke="var(--tone-3)" strokeWidth="1.2" />
            <text x={onSpeak ? '53' : '58'} y="55" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--tone-3)">
              前 · Trước
            </text>
            {onSpeak && renderSpeakerCue(90, 47, 'var(--tone-3)')}
          </g>
          <g {...makeSpeakProps(onSpeak, '外面', 'Nghe vị trí bên ngoài: 外面')}>
            <rect x="14" y="80" width="88" height="34" rx="8" fill="var(--theme-surface)" stroke="var(--tone-2)" strokeWidth="1.2" />
            <text x={onSpeak ? '53' : '58'} y="101" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--tone-2)">
              外 · Ngoài
            </text>
            {onSpeak && renderSpeakerCue(90, 93, 'var(--tone-2)')}
          </g>

          {/* Right: Back & Beside */}
          <g {...makeSpeakProps(onSpeak, '后面', 'Nghe vị trí phía sau: 后面')}>
            <rect x="218" y="34" width="88" height="34" rx="8" fill="var(--theme-surface)" stroke="var(--tone-3)" strokeWidth="1.2" />
            <text x={onSpeak ? '257' : '262'} y="55" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--tone-3)">
              后 · Sau
            </text>
            {onSpeak && renderSpeakerCue(294, 47, 'var(--tone-3)')}
          </g>
          <g {...makeSpeakProps(onSpeak, '旁边', 'Nghe vị trí bên cạnh: 旁边')}>
            <rect x="218" y="80" width="88" height="34" rx="8" fill="var(--theme-surface)" stroke="var(--tone-2)" strokeWidth="1.2" />
            <text x={onSpeak ? '255' : '262'} y="101" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--tone-2)">
              旁边 · Bên
            </text>
            {onSpeak && renderSpeakerCue(294, 93, 'var(--tone-2)')}
          </g>
        </g>
      );

    case 'verb-want-can-may':
      return (
        <g>
          {[
            { zh: '想', py: 'xiǎng', vi: 'Muốn', sub: 'Trong lòng', color: 'var(--tone-3)' },
            { zh: '要', py: 'yào', vi: 'Cần / Sẽ', sub: 'Quyết tâm', color: 'var(--tone-1)' },
            { zh: '会', py: 'huì', vi: 'Biết làm', sub: 'Do học được', color: 'var(--tone-4)' },
            { zh: '能', py: 'néng', vi: 'Có thể', sub: 'Đủ điều kiện', color: 'var(--tone-2)' },
            { zh: '可以', py: 'kěyǐ', vi: 'Được phép', sub: 'Xin phép', color: 'var(--theme-accent)' },
          ].map((m, idx) => {
            const x = 8 + idx * 61.5;
            return (
              <g
                key={m.zh}
                transform={`translate(${x}, 14)`}
                {...makeSpeakProps(onSpeak, m.zh, `Nghe từ ${m.zh} (${m.py}): ${m.vi}`)}
              >
                <rect width="57" height="120" rx="10" fill="var(--theme-surface)" stroke={m.color} strokeWidth="1.3" />
                {onSpeak && renderSpeakerCue(44, 6, m.color)}
                <text x="28.5" y="42" textAnchor="middle" fontSize={m.zh.length > 1 ? '17' : '22'} className="font-hanzi" fill={m.color}>
                  {m.zh}
                </text>
                <text x="28.5" y="62" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-muted-ink)">
                  {m.py}
                </text>
                <line x1="8" y1="72" x2="49" y2="72" stroke="var(--theme-border)" />
                <text x="28.5" y="92" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--theme-ink)">
                  {m.vi}
                </text>
                <text x="28.5" y="109" textAnchor="middle" fontSize="8.5" fill="var(--theme-muted-ink)">
                  {m.sub}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'time-zai-le-guo':
      return (
        <g>
          {/* Timeline bar */}
          <line x1="20" y1="26" x2="294" y2="26" stroke="var(--theme-border-strong)" strokeWidth="2.2" />
          <polygon points="292,21 304,26 292,31" fill="var(--theme-border-strong)" />

          {[
            { zh: '过 guò', title: 'Đã từng', ex: '去过北京', note: 'Trải nghiệm xưa', color: 'var(--tone-2)', x: 12, dotX: 58 },
            { zh: '了 le', title: 'Đã xong', ex: '买了书', note: 'Vừa hoàn tất', color: 'var(--theme-accent)', x: 114, dotX: 160 },
            { zh: '正在 zài', title: 'Đang làm', ex: '正在吃饭', note: 'Ngay lúc này', color: 'var(--theme-success)', x: 216, dotX: 262 },
          ].map((st) => (
            <g key={st.zh} {...makeSpeakProps(onSpeak, st.ex, `Nghe ví dụ ${st.title}: ${st.ex}`)}>
              <circle cx={st.dotX} cy="26" r="6" fill={st.color} />
              <rect x={st.x} y="42" width="92" height="94" rx="11" fill="var(--theme-surface)" stroke={st.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(st.x + 79, 46, st.color)}
              <text x={st.x + 44} y="66" textAnchor="middle" fontSize="13.5" fontWeight="800" className="font-hanzi" fill={st.color}>
                {st.zh}
              </text>
              <text x={st.x + 46} y="83" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
                {st.title}
              </text>
              <text x={st.x + 46} y="106" textAnchor="middle" fontSize="13" className="font-hanzi" fill="var(--theme-ink)">
                {st.ex}
              </text>
              <text x={st.x + 46} y="124" textAnchor="middle" fontSize="9" fill="var(--theme-muted-ink)">
                {st.note}
              </text>
            </g>
          ))}
        </g>
      );

    case 'sentence-de-bi-link':
      return (
        <g>
          {[
            { tag: 'Trình độ 得', ex: '说得很好', speak: '说得很好', sub: 'Nói rất hay (V + 得 + tính từ)', color: 'var(--tone-3)' },
            { tag: 'So sánh 比', ex: '今天比昨天冷', speak: '今天比昨天冷', sub: 'Hôm nay lạnh hơn (không dùng 很)', color: 'var(--theme-accent)' },
            { tag: 'Nối câu', ex: '因为…所以…', speak: '因为下雨，所以我在家', sub: 'Vì … nên … / Tuy … nhưng …', color: 'var(--tone-4)' },
          ].map((row, idx) => (
            <g
              key={row.tag}
              transform={`translate(12, ${10 + idx * 44})`}
              {...makeSpeakProps(onSpeak, row.speak, `Nghe mẫu ${row.tag}: ${row.ex}`)}
            >
              <rect width="296" height="38" rx="10" fill="var(--theme-surface)" stroke={row.color} strokeWidth="1.3" />
              <rect x="6" y="7" width="76" height="24" rx="6" fill="var(--theme-surface-subtle)" />
              <text x="44" y="22.5" textAnchor="middle" fontSize="10" fontWeight="800" fill={row.color}>
                {row.tag}
              </text>
              <text x="92" y="17" fontSize="12.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
                {row.ex}
              </text>
              <text x="92" y="31.5" fontSize="9.5" fill="var(--theme-muted-ink)">
                {row.sub}
              </text>
              {onSpeak && renderSpeakerCue(282, 15, row.color)}
            </g>
          ))}
        </g>
      );

    case 'typing-v-to-u':
      return (
        <g>
          {/* Key V */}
          <rect x="20" y="22" width="64" height="62" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="2" />
          <text x="52" y="50" textAnchor="middle" fontSize="22" fontWeight="800" fill="var(--theme-accent)">
            V
          </text>
          <text x="52" y="75" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-muted-ink)">
            Phím V
          </text>

          {/* Arrow */}
          <path d="M 92 53 L 122 53" stroke="var(--theme-accent)" strokeWidth="3" strokeLinecap="round" />
          <polygon points="122,47 132,53 122,59" fill="var(--theme-accent)" />

          {/* Umlaut ü */}
          <rect x="138" y="22" width="64" height="62" rx="12" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.6" />
          <text x="170" y="50" textAnchor="middle" fontSize="23" fontWeight="800" fill="var(--theme-ink)">
            ü
          </text>
          <text x="170" y="75" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--theme-accent)">
            Âm tròn môi
          </text>

          {/* Candidate strip (interactive tap -> 女，绿) */}
          <g {...makeSpeakProps(onSpeak, '女，绿', 'Nghe ví dụ gõ phím v: 女 và 绿')}>
            <rect x="214" y="22" width="88" height="62" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(289, 26, 'var(--theme-success)')}
            <text x="256" y="52" textAnchor="middle" fontSize="20.5" className="font-hanzi" fill="var(--theme-ink)">
              女 · 绿
            </text>
            <text x="258" y="75" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-success)">
              Gõ nv · lv
            </text>
          </g>

          {/* Bottom hint strip */}
          <rect x="20" y="96" width="282" height="36" rx="10" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
          <text x="161" y="118" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
            Gõ chữ không dấu (vd: nihao) rồi chạm chữ gợi ý số 1
          </text>
        </g>
      );

    default:
      return null;
  }
}

function renderMonth2Svg(
  id: CardIllustrationId,
  onSpeak?: (text: string, slow?: boolean) => void
): React.ReactNode {
  switch (id) {
    case 'state-zhe-ongoing':
      return (
        <g>
          {/* Left: V + 着 (steady state, tap -> 门开着) */}
          <g {...makeSpeakProps(onSpeak, '门开着', 'Nghe ví dụ trạng thái: 门开着')}>
            <rect x="12" y="12" width="144" height="124" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(143, 18, 'var(--theme-success)')}
            <text x="79" y="33" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--theme-success)">
              V + 着 (Giữ trạng thái)
            </text>
            {/* Open door icon */}
            <rect x="64" y="42" width="32" height="38" rx="3" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.6" />
            <polygon points="64,42 84,48 84,74 64,80" fill="var(--theme-success)" opacity="0.28" />
            <text x="84" y="102" textAnchor="middle" fontSize="15" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              门开着
            </text>
            <text x="84" y="120" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              Cửa đang để mở (tĩnh)
            </text>
          </g>

          {/* Right: 正在 (active motion, tap -> 正在开门) */}
          <g {...makeSpeakProps(onSpeak, '正在开门', 'Nghe ví dụ đang làm: 正在开门')}>
            <rect x="166" y="12" width="142" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(295, 18, 'var(--tone-4)')}
            <text x="232" y="33" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--tone-4)">
              正在 + V (Đang làm)
            </text>
            {/* Motion waves */}
            <path d="M 212 60 Q 224 46 237 60 T 262 60" fill="none" stroke="var(--tone-4)" strokeWidth="3" strokeLinecap="round" />
            <circle cx="262" cy="60" r="4" fill="var(--tone-4)" />
            <text x="237" y="102" textAnchor="middle" fontSize="15" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              正在开门
            </text>
            <text x="237" y="120" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              Tay đang mở cửa (động)
            </text>
          </g>
        </g>
      );

    case 'result-verb-done':
      return (
        <g>
          {[
            { v: '看', r: '见', res: '看见', vi: 'nhìn → thấy', color: 'var(--tone-4)' },
            { v: '听', r: '懂', res: '听懂', vi: 'nghe → hiểu', color: 'var(--tone-3)' },
            { v: '做', r: '完', res: '做完', vi: 'làm → xong', color: 'var(--theme-accent)' },
          ].map((row, idx) => (
            <g
              key={row.res}
              transform={`translate(12, ${10 + idx * 44})`}
              {...makeSpeakProps(onSpeak, row.res, `Nghe từ kết quả: ${row.res} (${row.vi})`)}
            >
              <rect width="296" height="38" rx="10" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
              <rect x="8" y="6" width="44" height="26" rx="6" fill="var(--theme-surface-subtle)" />
              <text x="30" y="24" textAnchor="middle" fontSize="15" className="font-hanzi" fill="var(--theme-ink)">
                {row.v}
              </text>
              <text x="61" y="24" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--theme-muted-ink)">
                +
              </text>
              <rect x="70" y="6" width="44" height="26" rx="6" fill="var(--theme-accent-soft)" />
              <text x="92" y="24" textAnchor="middle" fontSize="15" className="font-hanzi" fill={row.color}>
                {row.r}
              </text>
              <text x="128" y="24" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--theme-muted-ink)">
                →
              </text>
              <text x="164" y="24" textAnchor="middle" fontSize="17" fontWeight="800" className="font-hanzi" fill={row.color}>
                {row.res}
              </text>
              <text x={onSpeak ? '275' : '284'} y="23" textAnchor="end" fontSize="10.5" fontWeight="600" fill="var(--theme-muted-ink)">
                {row.vi}
              </text>
              {onSpeak && renderSpeakerCue(282, 15, row.color)}
            </g>
          ))}
        </g>
      );

    case 'ability-de-bu':
      return (
        <g>
          {/* Left: 得 = Can (tap -> 看得懂) */}
          <g {...makeSpeakProps(onSpeak, '看得懂', 'Nghe ví dụ làm nổi: 看得懂')}>
            <rect x="12" y="12" width="142" height="124" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.6" />
            {onSpeak && renderSpeakerCue(141, 18, 'var(--theme-success)')}
            <circle cx="83" cy="34" r="11" fill="var(--theme-success)" />
            <path d="M 78 34 L 82 38 L 89 30" fill="none" stroke="var(--theme-accent-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <text x="83" y="62" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--theme-success)">
              V + 得 + Kết quả
            </text>
            <text x="83" y="90" textAnchor="middle" fontSize="19" className="font-hanzi" fill="var(--theme-ink)">
              看得懂
            </text>
            <text x="83" y="110" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--theme-ink)">
              Đọc hiểu nổi
            </text>
            <text x="83" y="126" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              吃得完 (Ăn hết nổi)
            </text>
          </g>

          {/* Right: 不 = Cannot (tap -> 看不懂) */}
          <g {...makeSpeakProps(onSpeak, '看不懂', 'Nghe ví dụ không làm nổi: 看不懂')}>
            <rect x="166" y="12" width="142" height="124" rx="12" fill="var(--theme-danger-soft)" stroke="var(--theme-danger)" strokeWidth="1.6" />
            {onSpeak && renderSpeakerCue(295, 18, 'var(--theme-danger)')}
            <circle cx="237" cy="34" r="11" fill="var(--theme-danger)" />
            <path d="M 233 30 L 241 38 M 241 30 L 233 38" fill="none" stroke="var(--theme-accent-ink)" strokeWidth="2.2" strokeLinecap="round" />
            <text x="237" y="62" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--theme-danger)">
              V + 不 + Kết quả
            </text>
            <text x="237" y="90" textAnchor="middle" fontSize="19" className="font-hanzi" fill="var(--theme-ink)">
              看不懂
            </text>
            <text x="237" y="110" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--theme-ink)">
              Đọc không hiểu nổi
            </text>
            <text x="237" y="126" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              吃不完 (Ăn không hết)
            </text>
          </g>
        </g>
      );

    case 'direction-in-out':
      return (
        <g>
          {/* Room box on left */}
          <rect x="14" y="16" width="128" height="116" rx="12" fill="var(--theme-surface-subtle)" stroke="var(--theme-border-strong)" strokeWidth="1.5" />
          <text x="78" y="36" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-muted-ink)">
            Trong phòng (Bạn ở đây)
          </text>
          {/* Person dot */}
          <circle cx="52" cy="78" r="11" fill="var(--theme-accent)" />
          <text x="52" y="82" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--theme-accent-ink)">
            Tôi
          </text>

          {/* Doorway divider */}
          <line x1="142" y1="16" x2="142" y2="46" stroke="var(--theme-ink)" strokeWidth="4" strokeLinecap="round" />
          <line x1="142" y1="106" x2="142" y2="132" stroke="var(--theme-ink)" strokeWidth="4" strokeLinecap="round" />

          {/* Arrow IN (进来, interactive tap) */}
          <path d="M 218 62 L 106 62" stroke="var(--theme-success)" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="108,56 96,62 108,68" fill="var(--theme-success)" />
          <g {...makeSpeakProps(onSpeak, '进来', 'Nghe hướng đi vào: 进来')}>
            <rect x="182" y="20" width="124" height="34" rx="9" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.3" />
            {onSpeak && renderSpeakerCue(294, 24, 'var(--theme-success)')}
            <text x="239" y="36" textAnchor="middle" fontSize="12.5" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
              进来 (Vào đây)
            </text>
            <text x="244" y="49" textAnchor="middle" fontSize="9" fill="var(--theme-ink)">
              来 = Hướng về phía mình
            </text>
          </g>

          {/* Arrow OUT (出去, interactive tap) */}
          <path d="M 102 92 L 214 92" stroke="var(--tone-4)" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="212,86 224,92 212,98" fill="var(--tone-4)" />
          <g {...makeSpeakProps(onSpeak, '出去', 'Nghe hướng đi ra: 出去')}>
            <rect x="182" y="98" width="124" height="34" rx="9" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.3" />
            {onSpeak && renderSpeakerCue(294, 102, 'var(--tone-4)')}
            <text x="239" y="114" textAnchor="middle" fontSize="12.5" fontWeight="800" className="font-hanzi" fill="var(--tone-4)">
              出去 (Ra kia)
            </text>
            <text x="244" y="127" textAnchor="middle" fontSize="9" fill="var(--theme-muted-ink)">
              去 = Rời xa phía mình
            </text>
          </g>
        </g>
      );

    case 'direction-up-down':
      return (
        <g>
          {/* Stairs graphic */}
          <path
            d="M 112 126 L 112 102 L 144 102 L 144 78 L 176 78 L 176 54 L 208 54 L 208 28"
            fill="none"
            stroke="var(--theme-border-strong)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Up arrow */}
          <path d="M 100 94 L 164 38" stroke="var(--theme-success)" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="159,34 172,31 167,43" fill="var(--theme-success)" />

          {/* Down arrow */}
          <path d="M 216 62 L 154 118" stroke="var(--theme-accent)" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="159,121 146,125 151,112" fill="var(--theme-accent)" />

          {/* Up card (interactive tap -> 上来) */}
          <g {...makeSpeakProps(onSpeak, '上来', 'Nghe hướng đi lên: 上来')}>
            <rect x="12" y="16" width="96" height="58" rx="10" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(96, 20, 'var(--theme-success)')}
            <text x="58" y="42" textAnchor="middle" fontSize="13.5" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
              上来 · 上去
            </text>
            <text x="60" y="59" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-ink)">
              Đi lên (tầng trên)
            </text>
          </g>

          {/* Down card (interactive tap -> 下去) */}
          <g {...makeSpeakProps(onSpeak, '下去', 'Nghe hướng đi xuống: 下去')}>
            <rect x="212" y="76" width="96" height="58" rx="10" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(296, 80, 'var(--theme-accent)')}
            <text x="258" y="102" textAnchor="middle" fontSize="13.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              下来 · 下去
            </text>
            <text x="260" y="119" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-ink)">
              Đi xuống (tầng dưới)
            </text>
          </g>
        </g>
      );

    case 'sentence-ba-handle':
      return (
        <g>
          <text x="160" y="22" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--theme-accent)">
            Câu chữ 把: Đưa đồ vật lên trước để xử lý
          </text>
          {/* 3 blocks */}
          <rect x="12" y="34" width="60" height="52" rx="10" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
          <text x="42" y="53" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--tone-4)">
            Ai
          </text>
          <text x="42" y="75" textAnchor="middle" fontSize="18" className="font-hanzi" fill="var(--theme-ink)">
            我
          </text>

          <rect x="82" y="34" width="94" height="52" rx="10" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.6" />
          <text x="129" y="53" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--theme-accent)">
            把 + Đồ vật
          </text>
          <text x="129" y="75" textAnchor="middle" fontSize="18" className="font-hanzi" fill="var(--theme-ink)">
            把书
          </text>

          <rect x="186" y="34" width="122" height="52" rx="10" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
          <text x="247" y="53" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--theme-success)">
            Động từ + Kết quả
          </text>
          <text x="247" y="75" textAnchor="middle" fontSize="16" className="font-hanzi" fill="var(--theme-ink)">
            放在桌上
          </text>

          {/* Bottom summary (interactive tap -> 我把书放在桌上) */}
          <g {...makeSpeakProps(onSpeak, '我把书放在桌上', 'Nghe câu chữ 把: 我把书放在桌上')}>
            <rect x="12" y="98" width="296" height="36" rx="10" fill="var(--theme-surface)" stroke={onSpeak ? 'var(--theme-accent)' : 'var(--theme-border)'} strokeWidth="1.3" />
            {onSpeak && renderSpeakerCue(294, 105, 'var(--theme-accent)')}
            <text x="156" y="114" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
              我把书放在桌上 (Tôi đặt sách lên bàn)
            </text>
            <text x="156" y="128" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              Sau động từ luôn có kết quả hoặc vị trí cụ thể
            </text>
          </g>
        </g>
      );

    case 'sentence-bei-passive':
      return (
        <g>
          <text x="160" y="22" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--tone-4)">
            Câu bị động với 被 (bị / được tác động)
          </text>

          <rect x="12" y="34" width="82" height="54" rx="10" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
          <text x="53" y="52" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--tone-4)">
            Chịu tác động
          </text>
          <text x="53" y="75" textAnchor="middle" fontSize="16" className="font-hanzi" fill="var(--theme-ink)">
            杯子
          </text>

          <rect x="104" y="34" width="88" height="54" rx="10" fill="var(--theme-warning-soft)" stroke="var(--theme-warning)" strokeWidth="1.5" />
          <text x="148" y="52" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--theme-warning)">
            被 (Bị / Được)
          </text>
          <text x="148" y="75" textAnchor="middle" fontSize="16" className="font-hanzi" fill="var(--theme-ink)">
            被
          </text>

          <rect x="202" y="34" width="106" height="54" rx="10" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />
          <text x="255" y="52" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--theme-accent)">
            Hành động + KQ
          </text>
          <text x="255" y="75" textAnchor="middle" fontSize="16" className="font-hanzi" fill="var(--theme-ink)">
            打破了
          </text>

          {/* Bottom interactive example (tap -> 杯子被打破了) */}
          <g {...makeSpeakProps(onSpeak, '杯子被打破了', 'Nghe câu bị động: 杯子被打破了')}>
            <rect x="12" y="100" width="296" height="34" rx="10" fill="var(--theme-surface)" stroke={onSpeak ? 'var(--tone-4)' : 'var(--theme-border)'} strokeWidth="1.3" />
            {onSpeak && renderSpeakerCue(294, 113, 'var(--tone-4)')}
            <text x="156" y="121" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
              杯子被打破了 (Cái cốc bị làm vỡ rồi)
            </text>
          </g>
        </g>
      );

    case 'compare-meiyou-yue':
      return (
        <g>
          {/* Left: A 没有 B (tap -> 今天没有昨天冷) */}
          <g {...makeSpeakProps(onSpeak, '今天没有昨天冷', 'Nghe câu so sánh: 今天没有昨天冷')}>
            <rect x="12" y="12" width="142" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(141, 15, 'var(--tone-4)')}
            <text x="76" y="32" textAnchor="middle" fontSize="9.8" fontWeight="800" fill="var(--tone-4)">
              A 没有 B (Không bằng)
            </text>
            {/* Bar comparison */}
            <rect x="34" y="64" width="32" height="30" rx="5" fill="var(--theme-surface-subtle)" stroke="var(--tone-4)" />
            <text x="50" y="83" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--theme-ink)">
              A
            </text>
            <rect x="94" y="42" width="32" height="52" rx="5" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" />
            <text x="110" y="72" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--theme-accent)">
              B
            </text>
            <text x="83" y="114" textAnchor="middle" fontSize="11" className="font-hanzi" fill="var(--theme-ink)">
              今天没有昨天冷
            </text>
            <text x="83" y="128" textAnchor="middle" fontSize="9" fill="var(--theme-muted-ink)">
              Hôm nay không lạnh bằng
            </text>
          </g>

          {/* Right: 越来越 (tap -> 汉语越来越好) */}
          <g {...makeSpeakProps(onSpeak, '汉语越来越好', 'Nghe câu tăng dần: 汉语越来越好')}>
            <rect x="166" y="12" width="142" height="124" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(295, 15, 'var(--theme-success)')}
            <text x="228" y="32" textAnchor="middle" fontSize="9.4" fontWeight="800" fill="var(--theme-success)">
              越来越 (Càng ngày càng)
            </text>
            {/* Rising bars */}
            <rect x="188" y="76" width="22" height="18" rx="4" fill="var(--theme-surface)" stroke="var(--theme-success)" />
            <rect x="222" y="60" width="22" height="34" rx="4" fill="var(--theme-surface)" stroke="var(--theme-success)" />
            <rect x="256" y="42" width="22" height="52" rx="4" fill="var(--theme-success)" />
            <text x="237" y="114" textAnchor="middle" fontSize="12" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              汉语越来越好
            </text>
            <text x="237" y="128" textAnchor="middle" fontSize="9" fill="var(--theme-success)">
              Càng lúc càng giỏi!
            </text>
          </g>
        </g>
      );

    case 'focus-shi-de':
      return (
        <g {...makeSpeakProps(onSpeak, '我是坐飞机来的', 'Nghe câu nhấn mạnh: 我是坐飞机来的')}>
          <rect x="12" y="12" width="296" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(294, 18, 'var(--theme-accent)')}
          <text x="154" y="32" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--theme-accent)">
            Khung đèn pha 是 … 的 (Nhấn mạnh việc đã xảy ra)
          </text>

          {/* Frame */}
          <rect x="24" y="46" width="44" height="44" rx="10" fill="var(--theme-accent)" />
          <text x="46" y="74" textAnchor="middle" fontSize="22" className="font-hanzi" fill="var(--theme-accent-ink)">
            是
          </text>

          <rect x="76" y="46" width="168" height="44" rx="10" fill="var(--theme-warning-soft)" stroke="var(--theme-warning)" strokeWidth="1.6" />
          <text x="160" y="65" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--theme-warning)">
            Khi nào · Ở đâu · Bằng gì
          </text>
          <text x="160" y="82" textAnchor="middle" fontSize="13.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
            坐飞机来 (Đi máy bay)
          </text>

          <rect x="252" y="46" width="44" height="44" rx="10" fill="var(--theme-accent)" />
          <text x="274" y="74" textAnchor="middle" fontSize="22" className="font-hanzi" fill="var(--theme-accent-ink)">
            的
          </text>

          <text x="160" y="114" textAnchor="middle" fontSize="11.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
            我是坐飞机来的
          </text>
          <text x="160" y="129" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
            Đặt phần muốn nhấn mạnh vào giữa 是 và 的
          </text>
        </g>
      );

    case 'duration-frequency':
      return (
        <g>
          {/* Left: Duration clock (tap -> 学了两个月) */}
          <g {...makeSpeakProps(onSpeak, '学了两个月', 'Nghe ví dụ thời lượng: 学了两个月')}>
            <rect x="12" y="12" width="142" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(141, 18, 'var(--tone-4)')}
            <circle cx="83" cy="46" r="18" fill="var(--theme-surface-subtle)" stroke="var(--tone-4)" strokeWidth="2" />
            <line x1="83" y1="46" x2="83" y2="35" stroke="var(--tone-4)" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="83" y1="46" x2="93" y2="49" stroke="var(--theme-accent)" strokeWidth="2.2" strokeLinecap="round" />
            <text x="83" y="80" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--tone-4)">
              Bao lâu? (Thời lượng)
            </text>
            <text x="83" y="102" textAnchor="middle" fontSize="14" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              学了两个月
            </text>
            <text x="83" y="122" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              Học được 2 tháng
            </text>
          </g>

          {/* Right: Frequency (tap -> 去过三次) */}
          <g {...makeSpeakProps(onSpeak, '去过三次', 'Nghe ví dụ số lần: 去过三次')}>
            <rect x="166" y="12" width="142" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(295, 18, 'var(--theme-accent)')}
            <g transform="translate(198, 28)">
              {[1, 2, 3].map((n, i) => (
                <g key={n} transform={`translate(${i * 28}, 0)`}>
                  <circle cx="11" cy="18" r="11" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.5" />
                  <text x="11" y="22" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--theme-accent)">
                    {n}
                  </text>
                </g>
              ))}
            </g>
            <text x="237" y="80" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--theme-accent)">
              Mấy lần? (次 · 遍)
            </text>
            <text x="237" y="102" textAnchor="middle" fontSize="13.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              去过三次 · 读一遍
            </text>
            <text x="237" y="122" textAnchor="middle" fontSize="9.5" fill="var(--theme-muted-ink)">
              次 (số lần) · 遍 (trọn lượt)
            </text>
          </g>
        </g>
      );

    case 'distance-li-cong':
      return (
        <g>
          {/* Route bar */}
          <rect x="12" y="12" width="296" height="124" rx="12" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.3" />

          {/* Pin A */}
          <circle cx="52" cy="50" r="16" fill="var(--tone-4)" />
          <text x="52" y="55" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--theme-accent-ink)">
            A
          </text>
          <text x="52" y="80" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
            我家 (Nhà)
          </text>

          {/* Dashed distance line */}
          <line x1="74" y1="50" x2="244" y2="50" stroke="var(--theme-accent)" strokeWidth="2.8" strokeDasharray="6 4" />
          <polygon points="242,44 252,50 242,56" fill="var(--theme-accent)" />
          <rect x="116" y="34" width="88" height="28" rx="14" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" />
          <text x="160" y="52" textAnchor="middle" fontSize="11.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
            离 · 从…到…
          </text>

          {/* Pin B */}
          <circle cx="268" cy="50" r="16" fill="var(--theme-success)" />
          <text x="268" y="55" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--theme-accent-ink)">
            B
          </text>
          <text x="268" y="80" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
            公司 (Công ty)
          </text>

          {/* 2 interactive examples */}
          <g {...makeSpeakProps(onSpeak, '我家离公司很近', 'Nghe câu khoảng cách: 我家离公司很近')}>
            <rect x="22" y="94" width="132" height="32" rx="8" fill="var(--theme-surface-subtle)" stroke={onSpeak ? 'var(--theme-border-strong)' : 'none'} />
            <text x={onSpeak ? '82' : '88'} y="114" textAnchor="middle" fontSize="10" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              我家离公司很近
            </text>
            {onSpeak && renderSpeakerCue(142, 106, 'var(--theme-accent)')}
          </g>
          <g {...makeSpeakProps(onSpeak, '从家到公司十分钟', 'Nghe câu lộ trình: 从家到公司十分钟')}>
            <rect x="166" y="94" width="132" height="32" rx="8" fill="var(--theme-surface-subtle)" stroke={onSpeak ? 'var(--theme-border-strong)' : 'none'} />
            <text x={onSpeak ? '226' : '232'} y="114" textAnchor="middle" fontSize="10" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              从家到公司十分钟
            </text>
            {onSpeak && renderSpeakerCue(286, 106, 'var(--theme-success)')}
          </g>
        </g>
      );

    case 'logic-if-notonly':
      return (
        <g>
          {/* Row 1: 如果…就… (tap) */}
          <g {...makeSpeakProps(onSpeak, '如果下雨，我就在家', 'Nghe câu điều kiện: 如果下雨，我就在家')}>
            <rect x="12" y="12" width="296" height="58" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(294, 19, 'var(--tone-4)')}
            <rect x="22" y="21" width="96" height="22" rx="6" fill="var(--theme-surface-subtle)" />
            <text x="70" y="35.5" textAnchor="middle" fontSize="11" fontWeight="800" className="font-hanzi" fill="var(--tone-4)">
              如果 … 就 …
            </text>
            <text x="128" y="35.5" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
              Nếu … thì … (Điều kiện)
            </text>
            <text x="24" y="59" fontSize="11" className="font-hanzi" fill="var(--theme-muted-ink)">
              如果下雨，我就在家。 (Nếu mưa, tôi ở nhà)
            </text>
          </g>

          {/* Row 2: 不但…而且… (tap) */}
          <g {...makeSpeakProps(onSpeak, '不但便宜，而且很好吃', 'Nghe câu tăng tiến: 不但便宜，而且很好吃')}>
            <rect x="12" y="78" width="296" height="58" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(294, 85, 'var(--theme-success)')}
            <rect x="22" y="87" width="96" height="22" rx="6" fill="var(--theme-surface)" />
            <text x="70" y="101.5" textAnchor="middle" fontSize="11" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
              不但 … 而且 …
            </text>
            <text x="128" y="101.5" fontSize="10.5" fontWeight="700" fill="var(--theme-ink)">
              Không những … mà còn …
            </text>
            <text x="24" y="125" fontSize="11" className="font-hanzi" fill="var(--theme-ink)">
              不但便宜，而且很好吃! (Vừa rẻ vừa ngon!)
            </text>
          </g>
        </g>
      );

    case 'dialogue-shop-food':
      return (
        <g>
          {/* Guest speech bubble (tap) */}
          <g {...makeSpeakProps(onSpeak, '服务员，我要一碗面', 'Nghe câu gọi món: 服务员，我要一碗面')}>
            <rect x="14" y="14" width="214" height="54" rx="14" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(214, 21, 'var(--theme-accent)')}
            <text x="28" y="34" fontSize="9.5" fontWeight="800" fill="var(--theme-accent)">
              Bạn gọi món:
            </text>
            <text x="28" y="55" fontSize="14.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              服务员，我要一碗面!
            </text>
          </g>

          {/* Staff reply bubble (tap) */}
          <g {...makeSpeakProps(onSpeak, '好的，请稍等，一共三十块', 'Nghe chủ quán đáp: 好的，请稍等，一共三十块')}>
            <rect x="84" y="80" width="222" height="54" rx="14" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(292, 87, 'var(--theme-success)')}
            <text x="98" y="100" fontSize="9.5" fontWeight="800" fill="var(--theme-success)">
              Chủ quán đáp:
            </text>
            <text x="98" y="121" fontSize="14" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              好的，请稍等! 一共三十块。
            </text>
          </g>
        </g>
      );

    case 'dialogue-travel-help':
      return (
        <g>
          {/* Question bubble (tap) */}
          <g {...makeSpeakProps(onSpeak, '请问，地铁站怎么走', 'Nghe câu hỏi đường: 请问，地铁站怎么走')}>
            <rect x="14" y="14" width="224" height="54" rx="14" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(224, 21, 'var(--tone-4)')}
            <text x="28" y="34" fontSize="9.5" fontWeight="800" fill="var(--tone-4)">
              Hỏi đường lịch sự:
            </text>
            <text x="28" y="55" fontSize="14" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              请问，地铁站怎么走？
            </text>
          </g>

          {/* Answer bubble (tap) */}
          <g {...makeSpeakProps(onSpeak, '一直往前走，再往左拐', 'Nghe câu chỉ đường: 一直往前走，再往左拐')}>
            <rect x="76" y="80" width="230" height="54" rx="14" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(292, 87, 'var(--theme-success)')}
            <text x="90" y="100" fontSize="9.5" fontWeight="800" fill="var(--theme-success)">
              Chỉ đường rõ ràng:
            </text>
            <text x="90" y="121" fontSize="14" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
              一直往前走，再往左拐。
            </text>
          </g>
        </g>
      );

    case 'milestone-trophy':
      return (
        <g {...makeSpeakProps(onSpeak, '太棒了', 'Nghe lời khen: 太棒了 (Tuyệt vời quá)')}>
          <rect x="8" y="8" width="304" height="132" rx="12" fill="transparent" stroke="transparent" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(296, 16, 'var(--theme-accent)')}
          {/* Soft celebration ring */}
          <circle cx="160" cy="70" r="56" fill="var(--theme-accent-soft)" />
          {/* Decorative stars (clean geometric SVG) */}
          <polygon points="74,40 77,48 85,48 79,53 81,61 74,56 67,61 69,53 63,48 71,48" fill="var(--theme-warning)" />
          <polygon points="246,36 249,44 257,44 251,49 253,57 246,52 239,57 241,49 235,44 243,44" fill="var(--theme-warning)" />
          <circle cx="88" cy="102" r="4" fill="var(--theme-success)" />
          <circle cx="234" cy="98" r="4.5" fill="var(--theme-accent)" />

          {/* Trophy cup */}
          <path d="M 134 36 L 186 36 L 182 72 Q 180 90 160 92 Q 140 90 138 72 Z" fill="var(--theme-warning)" stroke="var(--theme-accent)" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Trophy handles */}
          <path d="M 135 44 C 118 44, 118 70, 138 70" fill="none" stroke="var(--theme-accent)" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M 185 44 C 202 44, 202 70, 182 70" fill="none" stroke="var(--theme-accent)" strokeWidth="2.6" strokeLinecap="round" />
          {/* Stem & base */}
          <rect x="154" y="92" width="12" height="16" fill="var(--theme-accent)" />
          <rect x="136" y="108" width="48" height="12" rx="5" fill="var(--theme-accent)" />
          <text x="160" y="69" textAnchor="middle" fontSize="22" fontWeight="800" className="font-hanzi" fill="var(--theme-accent-ink)">
            棒
          </text>
          <text x="160" y="138" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--theme-accent)">
            Tiến bộ tuyệt vời!
          </text>
        </g>
      );

    case 'clinic-body-symptoms':
      return (
        <g>
          {/* Left: Thermometer + Symptom card (tap -> 我发烧了) */}
          <g {...makeSpeakProps(onSpeak, '我发烧了', 'Nghe câu báo sốt: 我发烧了')}>
            <rect x="12" y="10" width="136" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(135, 16, 'var(--theme-accent)')}
            {/* Clean thermometer vector */}
            <rect x="28" y="22" width="10" height="44" rx="5" fill="var(--theme-surface-subtle)" stroke="var(--theme-border-strong)" strokeWidth="1.3" />
            <rect x="31" y="34" width="4" height="32" rx="2" fill="var(--theme-accent)" />
            <circle cx="33" cy="70" r="8.5" fill="var(--theme-accent)" />
            <line x1="41" y1="32" x2="45" y2="32" stroke="var(--theme-muted-ink)" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="41" y1="42" x2="45" y2="42" stroke="var(--theme-muted-ink)" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="41" y1="52" x2="45" y2="52" stroke="var(--theme-muted-ink)" strokeWidth="1.2" strokeLinecap="round" />

            <text x="95" y="42" textAnchor="middle" fontSize="14.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              我发烧了
            </text>
            <text x="95" y="58" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="var(--theme-ink)">
              wǒ fāshāo le
            </text>
            <text x="95" y="74" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
              Tôi bị sốt rồi
            </text>

            <rect x="20" y="94" width="120" height="34" rx="8" fill="var(--theme-accent-soft)" />
            <text x="80" y="109" textAnchor="middle" fontSize="10.2" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              头疼 · 咳嗽 · 过敏
            </text>
            <text x="80" y="123" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="var(--theme-ink)">
              Đau đầu · Ho · Dị ứng
            </text>
          </g>

          {/* Right Top: Before meal pill (tap -> 饭前吃) */}
          <g {...makeSpeakProps(onSpeak, '饭前吃', 'Nghe uống thuốc trước ăn: 饭前吃')}>
            <rect x="158" y="10" width="150" height="60" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(295, 16, 'var(--tone-4)')}
            <rect x="168" y="34" width="22" height="12" rx="6" fill="var(--theme-surface-subtle)" stroke="var(--tone-4)" strokeWidth="1.3" />
            <rect x="168" y="34" width="11" height="12" rx="6" fill="var(--tone-4)" />
            <text x="198" y="31" fontSize="13.5" fontWeight="800" className="font-hanzi" fill="var(--tone-4)">
              饭前吃
            </text>
            <text x="198" y="46" fontSize="9.5" fontWeight="700" fill="var(--theme-ink)">
              fànqián chī
            </text>
            <text x="198" y="60" fontSize="9.2" fill="var(--theme-muted-ink)">
              Uống TRƯỚC ăn
            </text>
          </g>

          {/* Right Bottom: After meal pill (tap -> 饭后吃) */}
          <g {...makeSpeakProps(onSpeak, '饭后吃', 'Nghe uống thuốc sau ăn: 饭后吃')}>
            <rect x="158" y="78" width="150" height="60" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(295, 84, 'var(--theme-success)')}
            <rect x="168" y="102" width="22" height="12" rx="6" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.3" />
            <rect x="179" y="102" width="11" height="12" rx="6" fill="var(--theme-success)" />
            <text x="198" y="99" fontSize="13.5" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
              饭后吃
            </text>
            <text x="198" y="114" fontSize="9.5" fontWeight="700" fill="var(--theme-ink)">
              fànhòu chī
            </text>
            <text x="198" y="128" fontSize="9.2" fontWeight="700" fill="var(--theme-success)">
              Uống SAU bữa ăn
            </text>
          </g>
        </g>
      );

    case 'hotel-room-wifi':
      return (
        <g>
          {/* Left: Wifi password (tap -> 密码是多少) */}
          <g {...makeSpeakProps(onSpeak, '密码是多少', 'Nghe hỏi mật khẩu mạng: 密码是多少？')}>
            <rect x="12" y="10" width="144" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(143, 16, 'var(--tone-4)')}
            {/* Crisp Wifi arcs */}
            <path d="M 60 44 Q 84 24 108 44" fill="none" stroke="var(--tone-4)" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M 68 53 Q 84 39 100 53" fill="none" stroke="var(--tone-4)" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M 76 62 Q 84 55 92 62" fill="none" stroke="var(--theme-accent)" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="84" cy="70" r="3.5" fill="var(--theme-accent)" />
            <text x="84" y="95" textAnchor="middle" fontSize="14.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              密码是多少？
            </text>
            <text x="84" y="111" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="var(--tone-4)">
              mìmǎ shì duōshao?
            </text>
            <text x="84" y="127" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
              Mật khẩu là gì vậy?
            </text>
          </g>

          {/* Right: Hotel key card + Checkout time (tap -> 几点退房) */}
          <g {...makeSpeakProps(onSpeak, '几点退房', 'Nghe hỏi giờ trả phòng: 几点退房？')}>
            <rect x="164" y="10" width="144" height="128" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(295, 16, 'var(--theme-success)')}
            <rect x="194" y="28" width="84" height="44" rx="8" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.5" />
            <rect x="194" y="38" width="84" height="8" fill="var(--theme-success)" />
            <text x="236" y="62" textAnchor="middle" fontSize="11.5" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
              房间 802
            </text>
            <text x="236" y="95" textAnchor="middle" fontSize="14.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              几点退房？
            </text>
            <text x="236" y="111" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="var(--theme-success)">
              jǐ diǎn tuìfáng?
            </text>
            <text x="236" y="127" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
              Mấy giờ trả phòng?
            </text>
          </g>
        </g>
      );

    case 'train-ticket-gate':
      return (
        <g>
          <text x="160" y="22" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 câu đi tàu · xe nhanh gọn (chạm từng ô để nghe)
          </text>

          {[
            {
              step: '1. Giờ chạy',
              zh: '几点开车',
              sub: 'jǐ diǎn kāichē',
              vi: 'Mấy giờ chạy?',
              speak: '几点开车',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              x: 12,
            },
            {
              step: '2. Cửa lên',
              zh: '检票口',
              sub: '在哪儿？',
              vi: 'Cửa soát vé?',
              speak: '检票口在哪儿',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              x: 115,
            },
            {
              step: '3. Giờ đến',
              zh: '几点到',
              sub: 'jǐ diǎn dào',
              vi: 'Mấy giờ đến?',
              speak: '几点到',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              x: 218,
            },
          ].map((item, idx) => (
            <g key={item.step}>
              <g
                transform={`translate(${item.x}, 32)`}
                {...makeSpeakProps(onSpeak, item.speak, `Nghe câu đi tàu: ${item.speak}`)}
              >
                <rect width="90" height="104" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
                <text x="8" y="18" fontSize="8.8" fontWeight="800" fill={item.color}>
                  {item.step}
                </text>
                {onSpeak && renderSpeakerCue(77, 10, item.color)}
                <text x="45" y="54" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                  {item.zh}
                </text>
                <text x="45" y="72" textAnchor="middle" fontSize={idx === 1 ? '11.5' : '9.2'} fontWeight="700" className={idx === 1 ? 'font-hanzi' : undefined} fill={item.color}>
                  {item.sub}
                </text>
                <text x="45" y="93" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
                  {item.vi}
                </text>
              </g>
              {idx < 2 && (
                <polygon
                  points={`${item.x + 93},79 ${item.x + 100},84 ${item.x + 93},89`}
                  fill="var(--theme-muted-ink)"
                />
              )}
            </g>
          ))}
        </g>
      );

    case 'restaurant-order-menu':
      return (
        <g>
          <text x="160" y="22" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 câu dặn quán ăn · trà sữa siêu hữu ích
          </text>

          {[
            {
              zh: '少糖',
              py: 'shǎo táng',
              vi: 'Ít đường',
              speak: '少糖',
              color: 'var(--tone-2)',
              fill: 'var(--theme-surface)',
              icon: 'sugar' as const,
              x: 11,
            },
            {
              zh: '少冰',
              py: 'shǎo bīng',
              vi: 'Ít đá',
              speak: '少冰',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              icon: 'ice' as const,
              x: 113,
            },
            {
              zh: '不辣',
              py: 'bú là',
              vi: 'Không cay',
              speak: '不要辣',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              icon: 'nospicy' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 32)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe câu dặn quán: ${item.speak} (${item.vi})`)}
            >
              <rect width="94" height="104" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}
              {item.icon === 'sugar' && (
                <g>
                  <rect x="38" y="16" width="12" height="12" rx="3" fill="var(--theme-warning-soft)" stroke={item.color} strokeWidth="1.5" />
                  <rect x="46" y="22" width="10" height="10" rx="2.5" fill="var(--theme-surface)" stroke={item.color} strokeWidth="1.4" />
                </g>
              )}
              {item.icon === 'ice' && (
                <g>
                  <rect x="39" y="17" width="16" height="16" rx="4" fill="var(--theme-surface-subtle)" stroke={item.color} strokeWidth="1.6" />
                  <line x1="43" y1="21" x2="51" y2="21" stroke={item.color} strokeWidth="1.4" strokeLinecap="round" />
                </g>
              )}
              {item.icon === 'nospicy' && (
                <g>
                  <circle cx="47" cy="25" r="9" fill="var(--theme-surface)" stroke={item.color} strokeWidth="1.7" />
                  <line x1="41" y1="31" x2="53" y2="19" stroke={item.color} strokeWidth="1.8" strokeLinecap="round" />
                </g>
              )}
              <text x="47" y="58" textAnchor="middle" fontSize="20" fontWeight="800" className="font-hanzi" fill={item.color}>
                {item.zh}
              </text>
              <text x="47" y="76" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
                {item.py}
              </text>
              <text x="47" y="94" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'price-bargain-jin':
      return (
        <g {...makeSpeakProps(onSpeak, '多少钱一斤', 'Nghe câu hỏi giá theo cân Trung Quốc: 多少钱一斤？')}>
          <rect x="12" y="10" width="296" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(294, 17, 'var(--theme-accent)')}
          <text x="154" y="28" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            Cẩn thận nhầm cân khi mua đồ Trung Quốc!
          </text>

          {/* Left: 1 斤 = 500g */}
          <rect x="24" y="39" width="114" height="58" rx="10" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />
          <text x="81" y="59" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
            1 斤 (TQ)
          </text>
          <text x="81" y="77" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--theme-ink)">
            = 500g
          </text>
          <text x="81" y="91" textAnchor="middle" fontSize="8.8" fill="var(--theme-muted-ink)">
            Chỉ bằng nửa ký VN
          </text>

          {/* Center scale badge */}
          <circle cx="160" cy="68" r="13" fill="var(--theme-surface-subtle)" stroke="var(--theme-border-strong)" strokeWidth="1.3" />
          <text x="160" y="72" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--theme-ink)">
            ↔
          </text>

          {/* Right: 1 kg = 2 斤 */}
          <rect x="182" y="39" width="114" height="58" rx="10" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.4" />
          <text x="239" y="59" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--theme-success)">
            1 kg (VN)
          </text>
          <text x="239" y="77" textAnchor="middle" fontSize="12" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
            = 2 斤
          </text>
          <text x="239" y="91" textAnchor="middle" fontSize="8.8" fill="var(--theme-muted-ink)">
            Mua 1 ký nói 两斤
          </text>

          {/* Bottom spoken phrase */}
          <rect x="24" y="105" width="272" height="24" rx="7" fill="var(--theme-surface-subtle)" />
          <text x="160" y="121" textAnchor="middle" fontSize="10.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
            多少钱一斤？ (duōshao qián yì jīn? · Bao nhiêu 1 cân?)
          </text>
        </g>
      );

    case 'month-graduation-seal':
      return (
        <g {...makeSpeakProps(onSpeak, '恭喜你完成了', 'Nghe lời chúc mừng tổng kết: 恭喜你完成了！')}>
          <rect x="8" y="8" width="304" height="132" rx="12" fill="transparent" stroke="transparent" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(296, 16, 'var(--theme-accent)')}

          {/* Celebratory ribbon tails */}
          <polygon points="136,84 124,120 140,111 152,120 156,84" fill="var(--theme-accent)" />
          <polygon points="184,84 196,120 180,111 168,120 164,84" fill="var(--theme-accent)" />

          {/* Decorative stars & confetti dots */}
          <polygon points="74,36 77,44 85,44 79,49 81,57 74,52 67,57 69,49 63,44 71,44" fill="var(--theme-warning)" />
          <polygon points="246,36 249,44 257,44 251,49 253,57 246,52 239,57 241,49 235,44 243,44" fill="var(--theme-warning)" />
          <circle cx="88" cy="94" r="4" fill="var(--theme-success)" />
          <circle cx="234" cy="94" r="4" fill="var(--theme-accent)" />

          {/* Crimson-gold graduation seal */}
          <circle cx="160" cy="61" r="45" fill="var(--theme-accent-soft)" />
          <circle cx="160" cy="61" r="35" fill="var(--theme-accent)" stroke="var(--theme-warning)" strokeWidth="2.6" />
          <circle cx="160" cy="61" r="29" fill="none" stroke="var(--theme-accent-ink)" strokeWidth="1.1" strokeDasharray="3 2" />
          <text x="160" y="58" textAnchor="middle" fontSize="17" fontWeight="800" className="font-hanzi" fill="var(--theme-accent-ink)">
            毕业
          </text>
          <text x="160" y="75" textAnchor="middle" fontSize="11.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent-ink)">
            太棒了!
          </text>

          <text x="160" y="136" textAnchor="middle" fontSize="10.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
            恭喜你完成了！ · Chúc mừng hoàn thành chặng lớn!
          </text>
        </g>
      );

    case 'taxi-directions-turn':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 hướng đi cơ bản (chạm từng biển chỉ đường)
          </text>

          {[
            {
              zh: '直走',
              py: 'zhí zǒu',
              vi: 'Đi thẳng',
              speak: '一直往前走',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              dir: 'straight' as const,
              x: 11,
            },
            {
              zh: '左转',
              py: 'zuǒ zhuǎn',
              vi: 'Rẽ trái',
              speak: '往左转',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              dir: 'left' as const,
              x: 113,
            },
            {
              zh: '右转',
              py: 'yòu zhuǎn',
              vi: 'Rẽ phải',
              speak: '往右转',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              dir: 'right' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe chỉ đường ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              {item.dir === 'straight' && (
                <g fill="none" stroke={item.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M 47 41 L 47 18" />
                  <path d="M 38 26 L 47 16 L 56 26" />
                </g>
              )}
              {item.dir === 'left' && (
                <g fill="none" stroke={item.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M 55 41 L 55 27 Q 55 21 49 21 L 34 21" />
                  <path d="M 40 15 L 32 21 L 40 27" />
                </g>
              )}
              {item.dir === 'right' && (
                <g fill="none" stroke={item.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M 39 41 L 39 27 Q 39 21 45 21 L 60 21" />
                  <path d="M 54 15 L 62 21 L 54 27" />
                </g>
              )}

              <text x="47" y="64" textAnchor="middle" fontSize="18.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="81" textAnchor="middle" fontSize="9.8" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="97" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'coffee-phone-wechat':
      return (
        <g>
          {/* Bubble 1: Ask free time (tap -> 你几点有空) */}
          <g {...makeSpeakProps(onSpeak, '你几点有空', 'Nghe câu rủ hẹn giờ: 你几点有空？')}>
            <rect x="14" y="12" width="222" height="58" rx="14" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(222, 19, 'var(--tone-4)')}
            <circle cx="34" cy="41" r="11" fill="var(--theme-surface-subtle)" stroke="var(--tone-4)" strokeWidth="1.5" />
            <line x1="34" y1="41" x2="34" y2="35" stroke="var(--tone-4)" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="34" y1="41" x2="40" y2="43" stroke="var(--theme-accent)" strokeWidth="1.8" strokeLinecap="round" />
            <text x="54" y="30" fontSize="9.5" fontWeight="800" fill="var(--tone-4)">
              Rủ bạn đi cà phê · hẹn giờ:
            </text>
            <text x="54" y="50" fontSize="14.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              你几点有空？
            </text>
            <text x="54" y="64" fontSize="9.2" fill="var(--theme-muted-ink)">
              Mấy giờ bạn rảnh?
            </text>
          </g>

          {/* Bubble 2: See you soon (tap -> 一会儿见) */}
          <g {...makeSpeakProps(onSpeak, '一会儿见', 'Nghe lời hẹn chốt: 一会儿见！')}>
            <rect x="84" y="78" width="222" height="58" rx="14" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(292, 85, 'var(--theme-success)')}
            <rect x="98" y="99" width="16" height="14" rx="3" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.5" />
            <path d="M 114 102 C 120 102, 120 110, 114 110" fill="none" stroke="var(--theme-success)" strokeWidth="1.5" />
            <text x="128" y="96" fontSize="9.5" fontWeight="800" fill="var(--theme-success)">
              Chốt hẹn thân thiện:
            </text>
            <text x="128" y="116" fontSize="14.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              一会儿见！
            </text>
            <text x="128" y="130" fontSize="9.2" fill="var(--theme-muted-ink)">
              Lát nữa gặp nhau nhé!
            </text>
          </g>
        </g>
      );

    case 'polite-sorry-thanks':
      return (
        <g>
          {/* Left: 谢谢 <-> 不客气 */}
          <g {...makeSpeakProps(onSpeak, '谢谢，不客气', 'Nghe cặp cảm ơn và đáp lại: 谢谢，不客气')}>
            <rect x="12" y="10" width="144" height="128" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(143, 16, 'var(--theme-success)')}
            <text x="79" y="29" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--theme-success)">
              Cảm ơn ↔ Đáp lại
            </text>
            <rect x="24" y="37" width="120" height="36" rx="9" fill="var(--theme-surface)" />
            <text x="84" y="53" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              谢谢
            </text>
            <text x="84" y="67" textAnchor="middle" fontSize="9" fill="var(--theme-muted-ink)">
              xièxie · Cảm ơn
            </text>
            <text x="84" y="85" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--theme-success)">
              ↓
            </text>
            <rect x="24" y="90" width="120" height="38" rx="9" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.1" />
            <text x="84" y="107" textAnchor="middle" fontSize="15" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
              不客气
            </text>
            <text x="84" y="121" textAnchor="middle" fontSize="9" fill="var(--theme-muted-ink)">
              bú kèqi · Đừng khách sáo
            </text>
          </g>

          {/* Right: 对不起 <-> 没关系 */}
          <g {...makeSpeakProps(onSpeak, '对不起，没关系', 'Nghe cặp xin lỗi và không sao: 对不起，没关系')}>
            <rect x="164" y="10" width="144" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(295, 16, 'var(--theme-accent)')}
            <text x="231" y="29" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--theme-accent)">
              Xin lỗi ↔ Xí xóa
            </text>
            <rect x="176" y="37" width="120" height="36" rx="9" fill="var(--theme-accent-soft)" />
            <text x="236" y="53" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              对不起
            </text>
            <text x="236" y="67" textAnchor="middle" fontSize="9" fill="var(--theme-ink)">
              duìbuqǐ · Xin lỗi
            </text>
            <text x="236" y="85" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--theme-accent)">
              ↓
            </text>
            <rect x="176" y="90" width="120" height="38" rx="9" fill="var(--theme-surface-subtle)" />
            <text x="236" y="107" textAnchor="middle" fontSize="15" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              没关系
            </text>
            <text x="236" y="121" textAnchor="middle" fontSize="9" fill="var(--theme-muted-ink)">
              méi guānxi · Không sao đâu
            </text>
          </g>
        </g>
      );

    case 'ask-repeat-slowly':
      return (
        <g>
          {/* Row 1: Please say again (tap -> 请再说一遍) */}
          <g {...makeSpeakProps(onSpeak, '请再说一遍', 'Nghe câu nhờ nhắc lại: 请再说一遍')}>
            <rect x="12" y="12" width="296" height="58" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(294, 19, 'var(--tone-4)')}
            <circle cx="36" cy="41" r="14" fill="var(--theme-surface-subtle)" stroke="var(--tone-4)" strokeWidth="1.5" />
            <path d="M 31 37 A 6 6 0 1 1 31 45" fill="none" stroke="var(--tone-4)" strokeWidth="2" strokeLinecap="round" />
            <polygon points="28,35 33,35 31,40" fill="var(--tone-4)" />
            <text x="60" y="34" fontSize="15" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              请再说一遍
            </text>
            <text x="148" y="34" fontSize="10" fontWeight="700" fill="var(--tone-4)">
              qǐng zài shuō yí biàn
            </text>
            <text x="60" y="54" fontSize="10.2" fill="var(--theme-muted-ink)">
              Phiền bạn nói lại thêm một lần nữa
            </text>
          </g>

          {/* Row 2: Please speak slower (tap -> 请说慢一点) */}
          <g {...makeSpeakProps(onSpeak, '请说慢一点', 'Nghe câu nhờ nói chậm lại: 请说慢一点')}>
            <rect x="12" y="78" width="296" height="58" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(294, 85, 'var(--theme-success)')}
            <circle cx="36" cy="107" r="14" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.5" />
            <text x="36" y="111" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--theme-success)">
              0.7×
            </text>
            <text x="60" y="100" fontSize="15" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              请说慢一点
            </text>
            <text x="148" y="100" fontSize="10" fontWeight="700" fill="var(--theme-success)">
              qǐng shuō màn yìdiǎn
            </text>
            <text x="60" y="120" fontSize="10.2" fontWeight="600" fill="var(--theme-ink)">
              Phiền bạn nói chậm lại một chút nhé
            </text>
          </g>
        </g>
      );

    case 'family-dinner-warm':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 câu ấm áp bên bữa cơm &amp; lúc tiễn bạn
          </text>

          {[
            {
              zh: '真好吃!',
              py: 'zhēn hǎochī',
              vi: 'Ngon quá đi!',
              speak: '真好吃',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              icon: 'bowl' as const,
              x: 11,
            },
            {
              zh: '身体好吗',
              py: 'shēntǐ hǎo ma',
              vi: 'Có khỏe không?',
              speak: '你身体好吗',
              color: 'var(--theme-success)',
              fill: 'var(--theme-surface)',
              icon: 'heart' as const,
              x: 113,
            },
            {
              zh: '路上小心',
              py: 'lùshang xiǎoxīn',
              vi: 'Đi cẩn thận nhé!',
              speak: '路上小心',
              color: 'var(--tone-4)',
              fill: 'var(--theme-success-soft)',
              icon: 'home' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe câu trò chuyện ấm áp: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              {item.icon === 'bowl' && (
                <g>
                  <path d="M 35 28 L 59 28 Q 57 38 47 38 Q 37 38 35 28 Z" fill="var(--theme-surface)" stroke={item.color} strokeWidth="1.6" />
                  <path d="M 42 23 Q 42 19 44 17 M 51 23 Q 51 19 53 17" fill="none" stroke={item.color} strokeWidth="1.4" strokeLinecap="round" />
                </g>
              )}
              {item.icon === 'heart' && (
                <path
                  d="M 47 36 C 36 28 36 18 43 18 C 45.5 18 47 20.5 47 20.5 C 47 20.5 48.5 18 51 18 C 58 18 58 28 47 36 Z"
                  fill="var(--theme-success-soft)"
                  stroke={item.color}
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              )}
              {item.icon === 'home' && (
                <path
                  d="M 36 27 L 47 17 L 58 27 L 58 37 L 36 37 Z"
                  fill="var(--theme-surface)"
                  stroke={item.color}
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              )}

              <text x="47" y="62" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="79" textAnchor="middle" fontSize="9.2" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="96" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'numbers-money-kuai':
      return (
        <g>
          {/* Left: RMB note + ask total (tap -> 一共多少钱) */}
          <g {...makeSpeakProps(onSpeak, '一共多少钱', 'Nghe câu hỏi tổng tiền: 一共多少钱？')}>
            <rect x="12" y="10" width="144" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(143, 16, 'var(--theme-accent)')}
            <rect x="34" y="27" width="96" height="44" rx="8" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            <text x="82" y="47" textAnchor="middle" fontSize="15" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              ¥ 100 元
            </text>
            <text x="82" y="63" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="var(--theme-ink)">
              Viết: 元 · Nói: 块
            </text>
            <text x="84" y="93" textAnchor="middle" fontSize="14.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              一共多少钱？
            </text>
            <text x="84" y="109" textAnchor="middle" fontSize="9.4" fontWeight="700" fill="var(--theme-accent)">
              yígòng duōshao qián?
            </text>
            <text x="84" y="125" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
              Tổng cộng bao nhiêu tiền?
            </text>
          </g>

          {/* Right: Spoken kuai example (tap -> 一百块) */}
          <g {...makeSpeakProps(onSpeak, '一百块', 'Nghe nói giá tiền bằng 块: 一百块')}>
            <rect x="164" y="10" width="144" height="128" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(295, 16, 'var(--theme-success)')}
            <text x="231" y="29" textAnchor="middle" fontSize="9.8" fontWeight="800" fill="var(--theme-success)">
              Cách nói đời thường
            </text>
            <rect x="180" y="38" width="112" height="40" rx="10" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.2" />
            <text x="236" y="57" textAnchor="middle" fontSize="19" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
              一百块
            </text>
            <text x="236" y="71" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="var(--theme-ink)">
              yì bǎi kuài
            </text>
            <text x="236" y="98" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="var(--theme-ink)">
              100 tệ (Nhân dân tệ)
            </text>
            <text x="236" y="114" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
              Nói chuyện hay dùng 块
            </text>
            <text x="236" y="127" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--theme-success)">
              thay cho chữ viết 元
            </text>
          </g>
        </g>
      );

    case 'weather-seasons-4':
      return (
        <g>
          {[
            {
              zh: '晴天',
              py: 'qíngtiān',
              vi: 'Trời nắng',
              speak: '今天是晴天',
              color: 'var(--theme-warning)',
              fill: 'var(--theme-warning-soft)',
              icon: 'sun' as const,
              x: 12,
              y: 10,
            },
            {
              zh: '下雨',
              py: 'xiàyǔ',
              vi: 'Trời mưa',
              speak: '外面下雨了',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              icon: 'rain' as const,
              x: 164,
              y: 10,
            },
            {
              zh: '很冷',
              py: 'hěn lěng',
              vi: 'Rất lạnh',
              speak: '今天很冷',
              color: 'var(--tone-2)',
              fill: 'var(--theme-surface)',
              icon: 'cold' as const,
              x: 12,
              y: 78,
            },
            {
              zh: '很热',
              py: 'hěn rè',
              vi: 'Rất nóng',
              speak: '今天很热',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              icon: 'hot' as const,
              x: 164,
              y: 78,
            },
          ].map((w) => (
            <g
              key={w.zh}
              transform={`translate(${w.x}, ${w.y})`}
              {...makeSpeakProps(onSpeak, w.speak, `Nghe thời tiết ${w.vi}: ${w.speak}`)}
            >
              <rect width="144" height="60" rx="11" fill={w.fill} stroke={w.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(131, 8, w.color)}

              {w.icon === 'sun' && (
                <g stroke={w.color} strokeWidth="1.7" strokeLinecap="round">
                  <circle cx="28" cy="30" r="7" fill="var(--theme-surface)" />
                  <line x1="28" y1="17" x2="28" y2="20" />
                  <line x1="28" y1="40" x2="28" y2="43" />
                  <line x1="15" y1="30" x2="18" y2="30" />
                  <line x1="38" y1="30" x2="41" y2="30" />
                  <line x1="19" y1="21" x2="21.5" y2="23.5" />
                  <line x1="34.5" y1="36.5" x2="37" y2="39" />
                  <line x1="37" y1="21" x2="34.5" y2="23.5" />
                  <line x1="21.5" y1="36.5" x2="19" y2="39" />
                </g>
              )}
              {w.icon === 'rain' && (
                <g stroke={w.color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M 18 31 Q 18 23 25 23 Q 27 18 33 20 Q 40 21 39 31 Z" fill="var(--theme-surface-subtle)" />
                  <line x1="22" y1="36" x2="20" y2="41" />
                  <line x1="29" y1="36" x2="27" y2="41" />
                  <line x1="36" y1="36" x2="34" y2="41" />
                </g>
              )}
              {w.icon === 'cold' && (
                <g stroke={w.color} strokeWidth="1.8" strokeLinecap="round">
                  <line x1="28" y1="18" x2="28" y2="42" />
                  <line x1="17" y1="30" x2="39" y2="30" />
                  <line x1="20" y1="22" x2="36" y2="38" />
                  <line x1="36" y1="22" x2="20" y2="38" />
                </g>
              )}
              {w.icon === 'hot' && (
                <g>
                  <rect x="24" y="16" width="8" height="22" rx="4" fill="var(--theme-surface)" stroke={w.color} strokeWidth="1.5" />
                  <rect x="26.5" y="21" width="3" height="17" rx="1.5" fill={w.color} />
                  <circle cx="28" cy="40" r="6" fill={w.color} />
                </g>
              )}

              <text x="52" y="27" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {w.zh}
              </text>
              <text x="52" y="41" fontSize="9.5" fontWeight="700" fill={w.color}>
                {w.py}
              </text>
              <text x="52" y="53" fontSize="9.2" fill="var(--theme-muted-ink)">
                {w.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'measure-ge-ben-bei':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 lượng từ gặp mỗi ngày (chạm từng ô để nghe)
          </text>

          {[
            {
              zh: '一个人',
              py: 'yí gè rén',
              vi: '1 người',
              tag: '个 · chung',
              speak: '一个人',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              icon: 'person' as const,
              x: 11,
            },
            {
              zh: '一本书',
              py: 'yì běn shū',
              vi: '1 quyển sách',
              tag: '本 · sách vở',
              speak: '一本书',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              icon: 'book' as const,
              x: 113,
            },
            {
              zh: '一杯茶',
              py: 'yì bēi chá',
              vi: '1 ly trà',
              tag: '杯 · cốc ly',
              speak: '一杯茶',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              icon: 'cup' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe lượng từ ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              {item.icon === 'person' && (
                <g stroke={item.color} strokeWidth="1.7" fill="var(--theme-surface)">
                  <circle cx="47" cy="21" r="5.5" />
                  <path d="M 36 37 Q 47 28 58 37" strokeLinecap="round" fill="none" />
                </g>
              )}
              {item.icon === 'book' && (
                <g stroke={item.color} strokeWidth="1.5" fill="var(--theme-surface-subtle)" strokeLinejoin="round">
                  <path d="M 33 20 Q 40 18 47 21 L 47 36 Q 40 33 33 35 Z" />
                  <path d="M 61 20 Q 54 18 47 21 L 47 36 Q 54 33 61 35 Z" />
                </g>
              )}
              {item.icon === 'cup' && (
                <g stroke={item.color} strokeWidth="1.6" fill="var(--theme-surface)">
                  <rect x="37" y="21" width="16" height="15" rx="3" />
                  <path d="M 53 24 C 59 24, 59 32, 53 32" fill="none" />
                </g>
              )}

              <text x="47" y="59" textAnchor="middle" fontSize="16.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="75" textAnchor="middle" fontSize="9.4" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="89" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
              <text x="47" y="101" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={item.color}>
                {item.tag}
              </text>
            </g>
          ))}
        </g>
      );

    case 'modal-hui-neng-keyi':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            Phân biệt nhanh 3 từ dễ nhầm: 会 · 能 · 可以
          </text>

          {[
            {
              zh: '会',
              py: 'huì',
              vi: 'Biết (do học)',
              ex: '我会说汉语',
              speak: '我会说汉语',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              x: 11,
            },
            {
              zh: '能',
              py: 'néng',
              vi: 'Đủ điều kiện',
              ex: '今天能来',
              speak: '今天能来',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              x: 113,
            },
            {
              zh: '可以',
              py: 'kěyǐ',
              vi: 'Được phép',
              ex: '可以进来吗',
              speak: '我可以进来吗',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe ví dụ ${item.zh}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}
              <text x="47" y="38" textAnchor="middle" fontSize={item.zh.length > 1 ? '19' : '24'} fontWeight="800" className="font-hanzi" fill={item.color}>
                {item.zh}
              </text>
              <text x="47" y="55" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.py}
              </text>
              <line x1="12" y1="63" x2="82" y2="63" stroke="var(--theme-border)" />
              <text x="47" y="79" textAnchor="middle" fontSize="9.8" fontWeight="800" fill="var(--theme-ink)">
                {item.vi}
              </text>
              <text x="47" y="96" textAnchor="middle" fontSize="10.5" fontWeight="700" className="font-hanzi" fill={item.color}>
                {item.ex}
              </text>
            </g>
          ))}
        </g>
      );

    case 'experience-ever-guo':
      return (
        <g>
          {/* Left: Have been (tap -> 我去过北京) */}
          <g {...makeSpeakProps(onSpeak, '我去过北京', 'Nghe trải nghiệm đã từng: 我去过北京')}>
            <rect x="12" y="10" width="144" height="128" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(143, 16, 'var(--theme-success)')}
            <rect x="56" y="30" width="56" height="32" rx="16" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="2" strokeDasharray="3 2" />
            <text x="84" y="51" textAnchor="middle" fontSize="13.5" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
              去过
            </text>
            <text x="84" y="88" textAnchor="middle" fontSize="14.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              我去过北京
            </text>
            <text x="84" y="104" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-success)">
              wǒ qùguo Běijīng
            </text>
            <text x="84" y="122" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
              Tôi đã từng đi Bắc Kinh
            </text>
          </g>

          {/* Right: Never been (tap -> 我没去过北京) */}
          <g {...makeSpeakProps(onSpeak, '我没去过北京', 'Nghe câu chưa từng: 我没去过北京')}>
            <rect x="164" y="10" width="144" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(295, 16, 'var(--theme-accent)')}
            <rect x="206" y="30" width="60" height="32" rx="16" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="2" />
            <text x="236" y="51" textAnchor="middle" fontSize="13" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              没…过
            </text>
            <text x="236" y="88" textAnchor="middle" fontSize="14" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              我没去过北京
            </text>
            <text x="236" y="104" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-accent)">
              wǒ méi qùguo
            </text>
            <text x="236" y="122" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
              Chưa từng (luôn dùng 没!)
            </text>
          </g>
        </g>
      );

    case 'duration-le-double':
      return (
        <g {...makeSpeakProps(onSpeak, '我学了两年汉语了', 'Nghe mẫu hai chữ 了: 我学了两年汉语了')}>
          <rect x="12" y="10" width="296" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(294, 17, 'var(--theme-accent)')}
          <text x="154" y="28" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--theme-accent)">
            Hai chữ 了 (…了…了) = Đã làm &amp; VẪN đang tiếp tục!
          </text>

          {/* Timeline bar */}
          <line x1="46" y1="62" x2="210" y2="62" stroke="var(--theme-accent)" strokeWidth="5" strokeLinecap="round" />
          <line x1="214" y1="62" x2="278" y2="62" stroke="var(--theme-success)" strokeWidth="3" strokeDasharray="5 4" strokeLinecap="round" />
          <polygon points="276,56 286,62 276,68" fill="var(--theme-success)" />

          {/* Start milestone */}
          <circle cx="46" cy="62" r="6" fill="var(--tone-4)" />
          <text x="46" y="48" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="var(--tone-4)">
            Bắt đầu
          </text>

          {/* Duration label above bar */}
          <rect x="92" y="40" width="76" height="16" rx="8" fill="var(--theme-accent-soft)" />
          <text x="130" y="51" textAnchor="middle" fontSize="9.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
            学了两年
          </text>

          {/* Today milestone */}
          <circle cx="210" cy="62" r="7" fill="var(--theme-success)" />
          <text x="210" y="48" textAnchor="middle" fontSize="8.8" fontWeight="800" fill="var(--theme-success)">
            Hôm nay
          </text>
          <text x="248" y="80" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="var(--theme-success)">
            Vẫn học tiếp! (了)
          </text>

          {/* Bottom full phrase */}
          <rect x="24" y="92" width="272" height="36" rx="8" fill="var(--theme-surface-subtle)" />
          <text x="160" y="108" textAnchor="middle" fontSize="13.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
            我学了两年汉语了
          </text>
          <text x="160" y="122" textAnchor="middle" fontSize="8.8" fill="var(--theme-muted-ink)">
            Tôi đã học tiếng Trung được 2 năm rồi (và vẫn đang học)
          </text>
        </g>
      );

    case 'concession-suiran-danshi':
      return (
        <g {...makeSpeakProps(onSpeak, '虽然有点贵，但是很好', 'Nghe câu cặp nối 虽然但是: 虽然有点贵，但是很好')}>
          <rect x="12" y="10" width="296" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(294, 17, 'var(--theme-accent)')}
          <text x="154" y="28" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            Cặp đôi vàng: 虽然 … 但是 … (Tuy … nhưng …)
          </text>

          {/* Left block: 虽然 */}
          <rect x="24" y="39" width="118" height="54" rx="10" fill="var(--theme-surface-subtle)" stroke="var(--tone-4)" strokeWidth="1.4" />
          <text x="83" y="58" textAnchor="middle" fontSize="16" fontWeight="800" className="font-hanzi" fill="var(--tone-4)">
            虽然
          </text>
          <text x="83" y="75" textAnchor="middle" fontSize="10.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
            有点贵
          </text>
          <text x="83" y="87" textAnchor="middle" fontSize="8.6" fill="var(--theme-muted-ink)">
            Tuy hơi đắt
          </text>

          {/* Bridge arrow */}
          <line x1="146" y1="66" x2="168" y2="66" stroke="var(--theme-accent)" strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="166,61 174,66 166,71" fill="var(--theme-accent)" />

          {/* Right block: 但是 */}
          <rect x="178" y="39" width="118" height="54" rx="10" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
          <text x="237" y="58" textAnchor="middle" fontSize="16" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
            但是
          </text>
          <text x="237" y="75" textAnchor="middle" fontSize="10.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
            很好!
          </text>
          <text x="237" y="87" textAnchor="middle" fontSize="8.6" fontWeight="700" fill="var(--theme-success)">
            Nhưng rất tốt!
          </text>

          {/* Bottom combined phrase */}
          <rect x="24" y="101" width="272" height="27" rx="8" fill="var(--theme-accent-soft)" />
          <text x="160" y="118" textAnchor="middle" fontSize="11" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
            虽然有点贵，但是很好！ · Dùng đủ cả cặp mới hay
          </text>
        </g>
      );

    case 'time-clock-half-quarter':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 cách nói giờ hay dùng (chạm từng đồng hồ để nghe)
          </text>

          {[
            {
              zh: '两点半',
              py: 'liǎng diǎn bàn',
              vi: '2:30 (rưỡi)',
              speak: '两点半',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              hx: 53,
              hy: 23,
              mx: 47,
              my: 34,
              x: 11,
            },
            {
              zh: '差一刻三点',
              py: 'chà yíkè sān diǎn',
              vi: '2:45 (kém 15)',
              speak: '差一刻三点',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              hx: 54,
              hy: 25,
              mx: 38,
              my: 25,
              x: 113,
            },
            {
              zh: '三点整',
              py: 'sān diǎn zhěng',
              vi: '3:00 (đúng)',
              speak: '三点整',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              hx: 54,
              hy: 25,
              mx: 47,
              my: 16,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe giờ ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              <circle cx="47" cy="25" r="12" fill="var(--theme-surface)" stroke={item.color} strokeWidth="1.7" />
              <line x1="47" y1="25" x2={item.hx} y2={item.hy} stroke="var(--theme-ink)" strokeWidth="2.1" strokeLinecap="round" />
              <line x1="47" y1="25" x2={item.mx} y2={item.my} stroke={item.color} strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="47" cy="25" r="1.8" fill={item.color} />

              <text x="47" y="60" textAnchor="middle" fontSize={item.zh.length > 3 ? '14' : '16.5'} fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="77" textAnchor="middle" fontSize="8.8" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="95" textAnchor="middle" fontSize="9.3" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'money-change-qr':
      return (
        <g>
          {/* Left: QR Payment (tap -> 可以扫微信吗) */}
          <g {...makeSpeakProps(onSpeak, '可以扫微信吗', 'Nghe hỏi quét mã thanh toán: 可以扫微信吗？')}>
            <rect x="12" y="10" width="144" height="128" rx="12" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(143, 16, 'var(--theme-success)')}
            {/* Clean minimalist QR graphic */}
            <rect x="64" y="21" width="40" height="40" rx="6" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.4" />
            <rect x="69" y="26" width="10" height="10" rx="1.5" fill="none" stroke="var(--theme-success)" strokeWidth="1.8" />
            <rect x="89" y="26" width="10" height="10" rx="1.5" fill="none" stroke="var(--theme-success)" strokeWidth="1.8" />
            <rect x="69" y="46" width="10" height="10" rx="1.5" fill="none" stroke="var(--theme-success)" strokeWidth="1.8" />
            <rect x="83" y="40" width="5" height="5" fill="var(--theme-success)" />
            <rect x="92" y="49" width="6" height="6" fill="var(--theme-success)" />

            <text x="84" y="81" textAnchor="middle" fontSize="14" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              可以扫微信吗？
            </text>
            <text x="84" y="97" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="var(--theme-success)">
              kěyǐ sǎo Wēixìn ma?
            </text>
            <text x="84" y="113" textAnchor="middle" fontSize="8.8" fill="var(--theme-muted-ink)">
              Quét WeChat được không?
            </text>
            <text x="84" y="128" textAnchor="middle" fontSize="8.8" fontWeight="700" className="font-hanzi" fill="var(--theme-success)">
              微信 · 支付宝 (Quét mã)
            </text>
          </g>

          {/* Right: Change money (tap -> 找您十块) */}
          <g {...makeSpeakProps(onSpeak, '找您十块', 'Nghe câu trả lại tiền thừa: 找您十块')}>
            <rect x="164" y="10" width="144" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(295, 16, 'var(--theme-accent)')}
            <rect x="198" y="23" width="76" height="36" rx="8" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.4" />
            <text x="236" y="46" textAnchor="middle" fontSize="13.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              找零 · ¥10
            </text>
            <text x="236" y="81" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              找您十块
            </text>
            <text x="236" y="97" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-accent)">
              zhǎo nín shí kuài
            </text>
            <text x="236" y="113" textAnchor="middle" fontSize="9.2" fill="var(--theme-muted-ink)">
              Thối lại bạn 10 tệ
            </text>
            <text x="236" y="128" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="var(--theme-ink)">
              找 = trả lại tiền thừa
            </text>
          </g>
        </g>
      );

    case 'family-titles-tree':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            6 cách gọi người thân trong gia đình (chạm để nghe)
          </text>

          {[
            {
              tag: 'Bố & Mẹ',
              zh1: '爸爸',
              sub1: 'bàba (bố)',
              zh2: '妈妈',
              sub2: 'māma (mẹ)',
              speak: '爸爸妈妈',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              x: 11,
            },
            {
              tag: 'Anh & Chị',
              zh1: '哥哥',
              sub1: 'gēge (anh)',
              zh2: '姐姐',
              sub2: 'jiějie (chị)',
              speak: '哥哥姐姐',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              x: 113,
            },
            {
              tag: 'Em trai · gái',
              zh1: '弟弟',
              sub1: 'dìdi (em trai)',
              zh2: '妹妹',
              sub2: 'mèimei (em gái)',
              speak: '弟弟妹妹',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.tag}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe gọi người thân ${item.tag}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              <text x="8" y="18" fontSize="8.6" fontWeight="800" fill={item.color}>
                {item.tag}
              </text>
              {onSpeak && renderSpeakerCue(81, 8, item.color)}
              <text x="47" y="45" textAnchor="middle" fontSize="16.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh1}
              </text>
              <text x="47" y="59" textAnchor="middle" fontSize="8.6" fill="var(--theme-muted-ink)">
                {item.sub1}
              </text>
              <line x1="14" y1="67" x2="80" y2="67" stroke="var(--theme-border)" />
              <text x="47" y="86" textAnchor="middle" fontSize="16.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh2}
              </text>
              <text x="47" y="99" textAnchor="middle" fontSize="8.6" fill="var(--theme-muted-ink)">
                {item.sub2}
              </text>
            </g>
          ))}
        </g>
      );

    case 'body-parts-ache':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 chỗ đau hay gặp: Bộ phận + 疼 (téng · đau)
          </text>

          {[
            {
              zh: '头疼',
              py: 'tóu téng',
              vi: 'Đau đầu',
              speak: '我头疼',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              part: 'head' as const,
              x: 11,
            },
            {
              zh: '肚子疼',
              py: 'dùzi téng',
              vi: 'Đau bụng',
              speak: '我肚子疼',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              part: 'belly' as const,
              x: 113,
            },
            {
              zh: '嗓子疼',
              py: 'sǎngzi téng',
              vi: 'Đau họng',
              speak: '我嗓子疼',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              part: 'throat' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe câu tả chỗ đau ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              {item.part === 'head' && (
                <g stroke={item.color} strokeWidth="1.6" fill="var(--theme-surface)">
                  <circle cx="47" cy="25" r="9.5" />
                  <path d="M 44 21 L 49 25 L 45 29" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )}
              {item.part === 'belly' && (
                <g stroke={item.color} strokeWidth="1.6" fill="var(--theme-surface-subtle)">
                  <rect x="37" y="16" width="20" height="19" rx="8" />
                  <circle cx="47" cy="26" r="3.5" fill={item.color} stroke="none" />
                </g>
              )}
              {item.part === 'throat' && (
                <g stroke={item.color} strokeWidth="1.6" fill="var(--theme-surface)">
                  <path d="M 41 16 L 41 34 M 53 16 L 53 34" strokeLinecap="round" />
                  <circle cx="47" cy="25" r="4" fill={item.color} stroke="none" />
                </g>
              )}

              <text x="47" y="59" textAnchor="middle" fontSize="16.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="76" textAnchor="middle" fontSize="9.4" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="94" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'hobbies-sports-play':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            Mẹo nhớ động từ &quot;chơi&quot;: Nhìn xem dùng TAY hay CHÂN!
          </text>

          {[
            {
              verb: '打',
              rule: 'Dùng tay đánh',
              ex: '打篮球',
              py: 'dǎ lánqiú',
              vi: 'Chơi bóng rổ',
              speak: '打篮球',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              x: 11,
            },
            {
              verb: '踢',
              rule: 'Dùng chân đá',
              ex: '踢足球',
              py: 'tī zúqiú',
              vi: 'Đá bóng',
              speak: '踢足球',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              x: 113,
            },
            {
              verb: '弹',
              rule: 'Gảy phím · dây',
              ex: '弹钢琴',
              py: 'tán gāngqín',
              vi: 'Chơi piano',
              speak: '弹钢琴',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.verb}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe hoạt động ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}
              <text x="47" y="34" textAnchor="middle" fontSize="22" fontWeight="800" className="font-hanzi" fill={item.color}>
                {item.verb}
              </text>
              <text x="47" y="49" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.rule}
              </text>
              <line x1="14" y1="57" x2="80" y2="57" stroke="var(--theme-border)" />
              <text x="47" y="75" textAnchor="middle" fontSize="14.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.ex}
              </text>
              <text x="47" y="88" textAnchor="middle" fontSize="8.8" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="100" textAnchor="middle" fontSize="8.8" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'calendar-week-month':
      return (
        <g {...makeSpeakProps(onSpeak, '今天星期几', 'Nghe câu hỏi thứ mấy: 今天星期几？')}>
          <rect x="12" y="10" width="296" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(294, 16, 'var(--theme-accent)')}
          <text x="151" y="28" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--theme-accent)">
            Mẹo nhớ thứ: Tiếng Trung đếm từ 1 (星期一 = Thứ 2)!
          </text>

          {[
            { zh: '一', vn: 'T2', sun: false },
            { zh: '二', vn: 'T3', sun: false },
            { zh: '三', vn: 'T4', sun: false },
            { zh: '四', vn: 'T5', sun: false },
            { zh: '五', vn: 'T6', sun: false },
            { zh: '六', vn: 'T7', sun: false },
            { zh: '天', vn: 'CN', sun: true },
          ].map((d, idx) => {
            const x = 22 + idx * 40;
            return (
              <g key={d.zh} transform={`translate(${x}, 39)`}>
                <rect
                  width="36"
                  height="54"
                  rx="8"
                  fill={d.sun ? 'var(--theme-accent-soft)' : 'var(--theme-surface-subtle)'}
                  stroke={d.sun ? 'var(--theme-accent)' : 'var(--theme-border-strong)'}
                  strokeWidth={d.sun ? '1.5' : '1.1'}
                />
                <text x="18" y="14" textAnchor="middle" fontSize="7.6" fontWeight="700" className="font-hanzi" fill="var(--theme-muted-ink)">
                  星期
                </text>
                <text
                  x="18"
                  y="32"
                  textAnchor="middle"
                  fontSize="14.5"
                  fontWeight="800"
                  className="font-hanzi"
                  fill={d.sun ? 'var(--theme-accent)' : 'var(--theme-ink)'}
                >
                  {d.zh}
                </text>
                <text
                  x="18"
                  y="47"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill={d.sun ? 'var(--theme-accent)' : 'var(--tone-4)'}
                >
                  {d.vn}
                </text>
              </g>
            );
          })}

          <rect x="22" y="101" width="276" height="27" rx="8" fill="var(--theme-surface-subtle)" />
          <text x="160" y="118" textAnchor="middle" fontSize="9.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
            今天星期几？ (Hôm nay thứ mấy?) · 几月几号？ (Ngày mấy?)
          </text>
        </g>
      );

    case 'complement-hao-wan-dong':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            Động từ + Chốt kết quả (chạm từng ô để nghe)
          </text>

          {[
            {
              formula: '吃 + 完',
              zh: '吃完',
              py: 'chī wán',
              vi: 'Ăn xong rồi',
              speak: '我吃完了',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              x: 11,
            },
            {
              formula: '听 + 懂',
              zh: '听懂',
              py: 'tīng dǒng',
              vi: 'Nghe hiểu rồi',
              speak: '我听懂了',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              x: 113,
            },
            {
              formula: '做 + 好',
              zh: '做好',
              py: 'zuò hǎo',
              vi: 'Làm xong đẹp',
              speak: '饭做好了',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe cụm kết quả ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}
              <rect x="12" y="18" width="60" height="18" rx="6" fill="var(--theme-surface)" stroke={item.color} strokeWidth="1" />
              <text x="42" y="30.5" textAnchor="middle" fontSize="9.8" fontWeight="800" className="font-hanzi" fill={item.color}>
                {item.formula}
              </text>
              <text x="47" y="61" textAnchor="middle" fontSize="19" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="78" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="95" textAnchor="middle" fontSize="9.3" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'conjunction-yinwei-suoyi':
      return (
        <g {...makeSpeakProps(onSpeak, '因为下雨，所以我不去', 'Nghe câu nhân quả: 因为下雨，所以我不去')}>
          <rect x="12" y="10" width="296" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.4" />
          {onSpeak && renderSpeakerCue(294, 16, 'var(--theme-accent)')}
          <text x="151" y="28" textAnchor="middle" fontSize="9.8" fontWeight="800" fill="var(--theme-accent)">
            Nhân → Quả: 因为 … 所以 … (Vì … nên …)
          </text>

          {/* Left cause block */}
          <rect x="24" y="39" width="118" height="54" rx="10" fill="var(--theme-surface-subtle)" stroke="var(--tone-4)" strokeWidth="1.4" />
          <text x="83" y="57" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--tone-4)">
            因为
          </text>
          <text x="83" y="74" textAnchor="middle" fontSize="11.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
            下雨
          </text>
          <text x="83" y="87" textAnchor="middle" fontSize="8.6" fill="var(--theme-muted-ink)">
            Vì trời mưa
          </text>

          {/* Cause -> Effect arrow */}
          <line x1="146" y1="66" x2="168" y2="66" stroke="var(--theme-accent)" strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="166,61 174,66 166,71" fill="var(--theme-accent)" />

          {/* Right effect block */}
          <rect x="178" y="39" width="118" height="54" rx="10" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.5" />
          <text x="237" y="57" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-success)">
            所以
          </text>
          <text x="237" y="74" textAnchor="middle" fontSize="11.5" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
            我不去
          </text>
          <text x="237" y="87" textAnchor="middle" fontSize="8.6" fontWeight="700" fill="var(--theme-success)">
            Nên tôi không đi
          </text>

          {/* Bottom sentence */}
          <rect x="24" y="101" width="272" height="27" rx="8" fill="var(--theme-accent-soft)" />
          <text x="160" y="118" textAnchor="middle" fontSize="10.8" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
            因为下雨，所以我不去。 · Ghép đủ cặp rất rõ ý!
          </text>
        </g>
      );

    case 'location-zhe-na-nar':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 từ chỉ nơi chốn dễ nhầm (chú ý dấu giọng!)
          </text>

          {[
            {
              zh: '这儿',
              py: 'zhèr (dấu 4)',
              vi: 'Ở đây (gần)',
              speak: '在这儿',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              kind: 'here' as const,
              x: 11,
            },
            {
              zh: '那儿',
              py: 'nàr (dấu 4)',
              vi: 'Ở kia (xa)',
              speak: '在那儿',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              kind: 'there' as const,
              x: 113,
            },
            {
              zh: '哪儿',
              py: 'nǎr (dấu 3)',
              vi: 'Ở đâu? (có 口)',
              speak: '在哪儿',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              kind: 'where' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe từ chỉ vị trí ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              {item.kind === 'here' && (
                <g>
                  <circle cx="47" cy="23" r="7.5" fill="var(--theme-surface)" stroke={item.color} strokeWidth="1.8" />
                  <circle cx="47" cy="23" r="3" fill={item.color} />
                  <path d="M 47 31 L 47 36" stroke={item.color} strokeWidth="2" strokeLinecap="round" />
                </g>
              )}
              {item.kind === 'there' && (
                <g fill="none" stroke={item.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M 35 25 L 57 25" />
                  <path d="M 51 19 L 58 25 L 51 31" />
                </g>
              )}
              {item.kind === 'where' && (
                <g>
                  <circle cx="47" cy="25" r="9.5" fill="var(--theme-surface)" stroke={item.color} strokeWidth="1.7" />
                  <text x="47" y="29" textAnchor="middle" fontSize="12" fontWeight="800" fill={item.color}>
                    ?
                  </text>
                </g>
              )}

              <text x="47" y="60" textAnchor="middle" fontSize="18.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="77" textAnchor="middle" fontSize="9.2" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="95" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'transport-bus-subway-walk':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 cách đi lại phổ biến (chạm từng ô để nghe)
          </text>

          {[
            {
              zh: '坐地铁',
              py: 'zuò dìtiě',
              vi: 'Đi tàu điện',
              speak: '坐地铁',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              kind: 'subway' as const,
              x: 11,
            },
            {
              zh: '打车',
              py: 'dǎchē',
              vi: 'Bắt taxi · xe',
              speak: '打车去',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              kind: 'taxi' as const,
              x: 113,
            },
            {
              zh: '走路',
              py: 'zǒulù',
              vi: 'Đi bộ',
              speak: '走路去',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              kind: 'walk' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe phương tiện ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              {item.kind === 'subway' && (
                <g>
                  <rect x="36" y="15" width="22" height="20" rx="5" fill="var(--theme-surface-subtle)" stroke={item.color} strokeWidth="1.6" />
                  <rect x="40" y="19" width="14" height="7" rx="2" fill={item.color} />
                  <circle cx="41" cy="31" r="1.5" fill={item.color} />
                  <circle cx="53" cy="31" r="1.5" fill={item.color} />
                </g>
              )}
              {item.kind === 'taxi' && (
                <g>
                  <path d="M 35 25 L 39 18 L 55 18 L 59 25 Z" fill="var(--theme-surface)" stroke={item.color} strokeWidth="1.5" strokeLinejoin="round" />
                  <rect x="32" y="24" width="30" height="9" rx="3" fill="var(--theme-surface)" stroke={item.color} strokeWidth="1.5" />
                  <circle cx="38" cy="34" r="2.5" fill={item.color} />
                  <circle cx="56" cy="34" r="2.5" fill={item.color} />
                </g>
              )}
              {item.kind === 'walk' && (
                <g fill={item.color}>
                  <ellipse cx="42" cy="21" rx="3.2" ry="5" transform="rotate(-12 42 21)" />
                  <ellipse cx="52" cy="30" rx="3.2" ry="5" transform="rotate(12 52 30)" />
                </g>
              )}

              <text x="47" y="60" textAnchor="middle" fontSize="16.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="77" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="95" textAnchor="middle" fontSize="9.3" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'comparison-bi-geng':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 mức so sánh hơn: A 比 B + Tính từ + Mức độ
          </text>

          {[
            {
              zh: '比…大',
              vi: 'Lớn hơn',
              sub: 'Mức cơ bản',
              speak: '哥哥比我大',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              barY: 29,
              barH: 9,
              x: 11,
            },
            {
              zh: '大一点',
              vi: 'Hơn một chút',
              sub: 'Đặt SAU tính từ',
              speak: '大一点儿',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              barY: 22,
              barH: 16,
              x: 113,
            },
            {
              zh: '大得多',
              vi: 'Hơn rất nhiều!',
              sub: 'Nhấn mạnh rõ',
              speak: '大得多',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              barY: 15,
              barH: 23,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe mức so sánh ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}
              <rect x="33" y={item.barY} width="28" height={item.barH} rx="4" fill={item.color} />
              <text x="47" y="61" textAnchor="middle" fontSize="16.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="78" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={item.color}>
                {item.vi}
              </text>
              <text x="47" y="95" textAnchor="middle" fontSize="8.8" fill="var(--theme-muted-ink)">
                {item.sub}
              </text>
            </g>
          ))}
        </g>
      );

    case 'frequency-always-never':
      return (
        <g>
          {[
            {
              zh: '总是',
              vi: 'Luôn luôn',
              pct: '100%',
              barW: 80,
              speak: '他总是早起',
              color: 'var(--theme-success)',
              y: 10,
            },
            {
              zh: '常常',
              vi: 'Thường xuyên',
              pct: '70%',
              barW: 56,
              speak: '我常常喝茶',
              color: 'var(--tone-4)',
              y: 44,
            },
            {
              zh: '很少',
              vi: 'Rất ít khi',
              pct: '15%',
              barW: 16,
              speak: '我很少喝酒',
              color: 'var(--theme-warning)',
              y: 78,
            },
            {
              zh: '从来不',
              vi: 'Chưa bao giờ',
              pct: '0%',
              barW: 4,
              speak: '我从来不抽烟',
              color: 'var(--theme-accent)',
              y: 112,
            },
          ].map((row) => (
            <g
              key={row.zh}
              transform={`translate(12, ${row.y})`}
              {...makeSpeakProps(onSpeak, row.speak, `Nghe từ tần suất ${row.vi}: ${row.speak}`)}
            >
              <rect width="296" height="28" rx="8" fill="var(--theme-surface)" stroke={row.color} strokeWidth="1.2" />
              <text x="10" y="18.5" fontSize="13.5" fontWeight="800" className="font-hanzi" fill={row.color}>
                {row.zh}
              </text>
              <text x="64" y="18.5" fontSize="10" fontWeight="700" fill="var(--theme-ink)">
                {row.vi}
              </text>
              <rect x="150" y="10" width="80" height="8" rx="4" fill="var(--theme-surface-subtle)" />
              <rect x="150" y="10" width={row.barW} height="8" rx="4" fill={row.color} />
              <text x="268" y="18" textAnchor="end" fontSize="9.5" fontWeight="800" fill={row.color}>
                {row.pct}
              </text>
              {onSpeak && renderSpeakerCue(278, 10, row.color)}
            </g>
          ))}
        </g>
      );

    case 'delivery-package-door':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            3 câu nhận đồ giao &amp; bưu kiện (chạm từng ô để nghe)
          </text>

          {[
            {
              zh: '点外卖',
              py: 'diǎn wàimài',
              vi: 'Đặt đồ ăn giao',
              speak: '点外卖',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              icon: 'bag' as const,
              x: 11,
            },
            {
              zh: '快递',
              py: 'kuàidì',
              vi: 'Bưu kiện giao tới',
              speak: '我的快递到了',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              icon: 'box' as const,
              x: 113,
            },
            {
              zh: '放门口',
              py: 'fàng ménkǒu',
              vi: 'Để trước cửa nhé',
              speak: '放门口就行',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              icon: 'door' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe câu giao hàng ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              {item.icon === 'bag' && (
                <g stroke={item.color} strokeWidth="1.6" fill="var(--theme-surface)" strokeLinejoin="round">
                  <path d="M 42 21 C 42 15, 52 15, 52 21" fill="none" />
                  <rect x="37" y="21" width="20" height="16" rx="3" />
                </g>
              )}
              {item.icon === 'box' && (
                <g stroke={item.color} strokeWidth="1.6" fill="var(--theme-surface-subtle)" strokeLinejoin="round">
                  <rect x="36" y="18" width="22" height="19" rx="3" />
                  <line x1="36" y1="24" x2="58" y2="24" />
                  <line x1="47" y1="18" x2="47" y2="24" />
                </g>
              )}
              {item.icon === 'door' && (
                <g stroke={item.color} strokeWidth="1.6" fill="var(--theme-surface)">
                  <rect x="39" y="16" width="16" height="21" rx="2" />
                  <circle cx="51" cy="27" r="1.5" fill={item.color} stroke="none" />
                </g>
              )}

              <text x="47" y="60" textAnchor="middle" fontSize="16.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="77" textAnchor="middle" fontSize="9.4" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="95" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'sightseeing-ticket-photo':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            Đi tham quan tự tin: Vé · Giờ đóng cửa · Chụp ảnh
          </text>

          {[
            {
              zh: '门票',
              py: 'ménpiào',
              vi: 'Vé vào cửa?',
              speak: '门票多少钱',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              icon: 'ticket' as const,
              x: 11,
            },
            {
              zh: '几点关门',
              py: 'jǐ diǎn guānmén',
              vi: 'Mấy giờ đóng?',
              speak: '几点关门',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              icon: 'clock' as const,
              x: 113,
            },
            {
              zh: '拍张照',
              py: 'pāi zhāng zhào',
              vi: 'Chụp giúp 1 tấm',
              speak: '帮我拍张照',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              icon: 'camera' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe câu tham quan ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              {item.icon === 'ticket' && (
                <g stroke={item.color} strokeWidth="1.5" fill="var(--theme-surface)">
                  <rect x="34" y="19" width="26" height="15" rx="3" />
                  <line x1="51" y1="19" x2="51" y2="34" strokeDasharray="2 2" />
                </g>
              )}
              {item.icon === 'clock' && (
                <g stroke={item.color} strokeWidth="1.6" fill="var(--theme-surface-subtle)">
                  <circle cx="47" cy="26" r="9.5" />
                  <line x1="47" y1="26" x2="47" y2="20" strokeLinecap="round" />
                  <line x1="47" y1="26" x2="52" y2="28" strokeLinecap="round" />
                </g>
              )}
              {item.icon === 'camera' && (
                <g stroke={item.color} strokeWidth="1.5" fill="var(--theme-surface)">
                  <path d="M 41 20 L 43 17 L 51 17 L 53 20 Z" strokeLinejoin="round" />
                  <rect x="35" y="20" width="24" height="15" rx="3" />
                  <circle cx="47" cy="27.5" r="4" fill="var(--theme-success-soft)" />
                </g>
              )}

              <text x="47" y="59" textAnchor="middle" fontSize={item.zh.length > 3 ? '15' : '17'} fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="76" textAnchor="middle" fontSize="9.1" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="94" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'park-tea-hobby-chat':
      return (
        <g>
          <text x="160" y="21" textAnchor="middle" fontSize="10.2" fontWeight="800" fill="var(--theme-accent)">
            Trò chuyện nhẹ nhàng ở quán trà &amp; công viên
          </text>

          {[
            {
              zh: '喜欢什么',
              py: 'xǐhuan shénme',
              vi: 'Hay thích làm gì?',
              speak: '你平时喜欢做什么',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              icon: 'chat' as const,
              x: 11,
            },
            {
              zh: '喝茶',
              py: 'hē chá',
              vi: 'Uống trà trò chuyện',
              speak: '你喜欢喝茶吗',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-accent-soft)',
              icon: 'tea' as const,
              x: 113,
            },
            {
              zh: '去散步',
              py: 'qù sànbù',
              vi: 'Đi dạo công viên',
              speak: '周末去公园散步',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              icon: 'tree' as const,
              x: 215,
            },
          ].map((item) => (
            <g
              key={item.zh}
              transform={`translate(${item.x}, 31)`}
              {...makeSpeakProps(onSpeak, item.speak, `Nghe câu trò chuyện ${item.vi}: ${item.speak}`)}
            >
              <rect width="94" height="106" rx="11" fill={item.fill} stroke={item.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(81, 8, item.color)}

              {item.icon === 'chat' && (
                <g stroke={item.color} strokeWidth="1.5" fill="var(--theme-surface-subtle)">
                  <rect x="35" y="17" width="24" height="15" rx="6" />
                  <circle cx="43" cy="24.5" r="1.4" fill={item.color} stroke="none" />
                  <circle cx="47" cy="24.5" r="1.4" fill={item.color} stroke="none" />
                  <circle cx="51" cy="24.5" r="1.4" fill={item.color} stroke="none" />
                </g>
              )}
              {item.icon === 'tea' && (
                <g stroke={item.color} strokeWidth="1.5" fill="var(--theme-surface)">
                  <path d="M 43 19 Q 43 16 45 15 M 49 19 Q 49 16 51 15" fill="none" strokeLinecap="round" />
                  <rect x="38" y="22" width="15" height="13" rx="3" />
                  <path d="M 53 25 C 58 25, 58 31, 53 31" fill="none" />
                </g>
              )}
              {item.icon === 'tree' && (
                <g stroke={item.color} strokeWidth="1.5">
                  <circle cx="47" cy="22" r="8" fill="var(--theme-surface)" />
                  <line x1="47" y1="30" x2="47" y2="37" strokeWidth="2.4" strokeLinecap="round" />
                </g>
              )}

              <text x="47" y="59" textAnchor="middle" fontSize={item.zh.length > 3 ? '15' : '17.5'} fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {item.zh}
              </text>
              <text x="47" y="76" textAnchor="middle" fontSize="9.2" fontWeight="700" fill={item.color}>
                {item.py}
              </text>
              <text x="47" y="94" textAnchor="middle" fontSize="9.1" fontWeight="700" fill="var(--theme-muted-ink)">
                {item.vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'phone-number-digits':
      return (
        <g>
          {/* Left: 1 -> yāo rule (tap -> 房间幺零八) */}
          <g {...makeSpeakProps(onSpeak, '房间幺零八', 'Nghe đọc số phòng 108 là yāo líng bā')}>
            <rect x="12" y="10" width="144" height="128" rx="12" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.5" />
            {onSpeak && renderSpeakerCue(143, 16, 'var(--theme-accent)')}
            <text x="78" y="29" textAnchor="middle" fontSize="9.6" fontWeight="800" fill="var(--theme-accent)">
              Mẹo đọc số 1 đặc biệt
            </text>
            <rect x="24" y="37" width="120" height="40" rx="10" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.2" />
            <text x="84" y="56" textAnchor="middle" fontSize="14.5" fontWeight="800" className="font-hanzi" fill="var(--theme-accent)">
              1 → yāo (幺)
            </text>
            <text x="84" y="70" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="var(--theme-ink)">
              Số phòng · Điện thoại
            </text>
            <text x="84" y="98" textAnchor="middle" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
              房间 108
            </text>
            <text x="84" y="113" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--theme-accent)">
              yāo líng bā
            </text>
            <text x="84" y="128" textAnchor="middle" fontSize="8.6" fill="var(--theme-muted-ink)">
              Tránh nhầm 1 (yī) với 7 (qī)!
            </text>
          </g>

          {/* Right: Emergency digits 110 & 120 (tap -> 幺幺零，幺二零) */}
          <g {...makeSpeakProps(onSpeak, '幺幺零，幺二零', 'Nghe hai số khẩn cấp 110 và 120')}>
            <rect x="164" y="10" width="144" height="128" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.4" />
            {onSpeak && renderSpeakerCue(295, 16, 'var(--tone-4)')}
            <text x="230" y="29" textAnchor="middle" fontSize="9.6" fontWeight="800" fill="var(--tone-4)">
              2 số khẩn cấp cần biết
            </text>

            <rect x="176" y="40" width="120" height="38" rx="9" fill="var(--theme-surface-subtle)" />
            <text x="200" y="64" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--tone-4)">
              110
            </text>
            <text x="256" y="55" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--theme-ink)">
              Cảnh sát
            </text>
            <text x="256" y="70" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="var(--theme-muted-ink)">
              yāo yāo líng
            </text>

            <rect x="176" y="86" width="120" height="38" rx="9" fill="var(--theme-success-soft)" />
            <text x="200" y="110" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--theme-success)">
              120
            </text>
            <text x="256" y="101" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--theme-ink)">
              Cấp cứu
            </text>
            <text x="256" y="116" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="var(--theme-success)">
              yāo èr líng
            </text>
          </g>
        </g>
      );

    case 'time-morning-evening':
      return (
        <g>
          {[
            {
              zh: '早上',
              py: 'zǎoshang',
              vi: 'Buổi sáng (6–9h)',
              speak: '早上好',
              color: 'var(--theme-warning)',
              fill: 'var(--theme-warning-soft)',
              icon: 'morning' as const,
              x: 12,
              y: 10,
            },
            {
              zh: '中午',
              py: 'zhōngwǔ',
              vi: 'Buổi trưa (11–13h)',
              speak: '中午好',
              color: 'var(--theme-accent)',
              fill: 'var(--theme-surface)',
              icon: 'noon' as const,
              x: 164,
              y: 10,
            },
            {
              zh: '下午',
              py: 'xiàwǔ',
              vi: 'Buổi chiều (14–18h)',
              speak: '下午好',
              color: 'var(--tone-4)',
              fill: 'var(--theme-surface)',
              icon: 'afternoon' as const,
              x: 12,
              y: 78,
            },
            {
              zh: '晚上',
              py: 'wǎnshang',
              vi: 'Buổi tối (19–23h)',
              speak: '晚上好',
              color: 'var(--theme-success)',
              fill: 'var(--theme-success-soft)',
              icon: 'evening' as const,
              x: 164,
              y: 78,
            },
          ].map((t) => (
            <g
              key={t.zh}
              transform={`translate(${t.x}, ${t.y})`}
              {...makeSpeakProps(onSpeak, t.speak, `Nghe chào ${t.vi}: ${t.speak}`)}
            >
              <rect width="144" height="60" rx="11" fill={t.fill} stroke={t.color} strokeWidth="1.4" />
              {onSpeak && renderSpeakerCue(131, 8, t.color)}

              {t.icon === 'morning' && (
                <g stroke={t.color} strokeWidth="1.7" strokeLinecap="round">
                  <line x1="16" y1="36" x2="40" y2="36" />
                  <path d="M 20 36 A 8 8 0 0 1 36 36" fill="var(--theme-surface)" />
                  <line x1="28" y1="21" x2="28" y2="24" />
                </g>
              )}
              {t.icon === 'noon' && (
                <g stroke={t.color} strokeWidth="1.7" strokeLinecap="round">
                  <circle cx="28" cy="30" r="6.5" fill="var(--theme-accent-soft)" />
                  <line x1="28" y1="18" x2="28" y2="21" />
                  <line x1="28" y1="39" x2="28" y2="42" />
                  <line x1="16" y1="30" x2="19" y2="30" />
                  <line x1="37" y1="30" x2="40" y2="30" />
                </g>
              )}
              {t.icon === 'afternoon' && (
                <g stroke={t.color} strokeWidth="1.7" strokeLinecap="round">
                  <circle cx="24" cy="27" r="6" fill="var(--theme-surface-subtle)" />
                  <path d="M 22 36 Q 22 30 28 30 Q 30 27 35 28 Q 40 29 39 36 Z" fill="var(--theme-surface)" />
                </g>
              )}
              {t.icon === 'evening' && (
                <g>
                  <path d="M 32 21 A 9 9 0 1 0 36 35 A 7 7 0 1 1 32 21 Z" fill={t.color} />
                  <circle cx="37" cy="23" r="1.6" fill={t.color} />
                </g>
              )}

              <text x="50" y="27" fontSize="15.5" fontWeight="800" className="font-hanzi" fill="var(--theme-ink)">
                {t.zh}
              </text>
              <text x="50" y="41" fontSize="9.4" fontWeight="700" fill={t.color}>
                {t.py}
              </text>
              <text x="50" y="53" fontSize="8.8" fill="var(--theme-muted-ink)">
                {t.vi}
              </text>
            </g>
          ))}
        </g>
      );

    default: {
      const _neverCheck: never = id as never;
      return _neverCheck;
    }
  }
}

export const CardIllustrationSvg: React.FC<CardIllustrationSvgProps> = ({
  id,
  compact = false,
  onSpeak,
  className = '',
}) => {
  const month1Node = renderMonth1Svg(id, onSpeak);
  const body = month1Node !== null ? month1Node : renderMonth2Svg(id, onSpeak);

  return (
    <div
      className={`w-full rounded-2xl border overflow-hidden ${className}`}
      style={{
        backgroundColor: 'var(--theme-surface-subtle)',
        borderColor: 'var(--theme-border)',
      }}
    >
      <svg
        viewBox="0 0 320 148"
        className={`deck-illus-svg w-full h-auto block select-none ${
          compact
            ? 'max-h-[104px] [@media(min-height:701px)]:max-h-[136px]'
            : 'max-h-[134px] [@media(min-height:701px)]:max-h-[148px]'
        }`}
        role="img"
        aria-label={ILLUSTRATION_LABELS[id]}
      >
        {body}
      </svg>
    </div>
  );
};
