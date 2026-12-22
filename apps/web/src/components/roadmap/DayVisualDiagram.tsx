import React from 'react';
import type { DayVisualId } from '@mandarin-studio/shared/roadmap30';

export interface DayVisualDiagramProps {
  visualId: DayVisualId;
  caption?: string;
}

const VISUAL_TITLES: Record<DayVisualId, string> = {
  'tone-chao-5': 'Sơ đồ 4+1 Thanh Điệu theo thang cao độ Chao 1–5',
  'mouth-aspiration': 'Thí nghiệm tờ giấy phân biệt âm Không bật hơi và Bật hơi',
  'mouth-u-umlaut': 'Khẩu hình âm tròn môi ü và quy tắc bỏ 2 chấm sau j q x y',
  'mouth-retroflex-vs-flat': 'Vị trí đầu lưỡi: z c s (phẳng) vs zh ch sh r (uốn lưỡi)',
  'mouth-nasal-n-ng': 'Phân biệt âm mũi trước -n và âm mũi sau -ng',
  'strokes-8-yong': 'Vĩnh Tự Bát Pháp (永) — 8 nét gốc trong ô Mễ Tự Cách',
  'stroke-rules-7': '7 Quy tắc bút thuận chuẩn viết chữ Hán',
  'sandhi-33-bu-yi': 'Sơ đồ 3 quy tắc Biến điệu sống còn (3+3, 不, 一)',
  'tone-pair-matrix-visual': 'Ma trận 16 cặp thanh điệu & Bán thanh 3 (21)',
  'radical-positions': '5 Khung cấu tạo chữ Hán & vị trí bộ thủ',
  'grammar-svo-vs-de': 'Trật tự SVO và quy tắc đảo ngược 180° của định ngữ 的',
  'grammar-hen-adj': 'Cấu trúc vị ngữ tính từ S + 很 + Adj (không dùng 是)',
  'grammar-measure-words': 'Khung Lượng từ bắt buộc và phân biệt 二 vs 两',
  'grammar-bu-vs-mei': 'Sơ đồ quyết định chọn phủ định 不 hay 没(有)',
  'grammar-question-forms': '3 cách đặt câu hỏi tiếng Trung (吗, V不V, từ hỏi tại chỗ)',
  'grammar-time-place-order': 'Đường ray trật tự câu vàng: Chủ ngữ → Thời gian → Địa điểm → Động từ',
  'grammar-location-direction': 'Phương vị từ quanh đồ vật & câu liên động 去/来 + Nơi + Làm gì',
  'grammar-modal-verbs': 'Thang sắc thái 5 động từ năng nguyện 想 要 会 能 可以',
  'grammar-aspect-le-guo-zai': 'Trục trạng thái hành động: 过 (trải nghiệm), 了 (hoàn tất), 正在 (đang diễn ra)',
  'grammar-de-bi-conj': 'Bổ ngữ trình độ 得, So sánh 比 (cấm 很) và 4 cặp liên từ',
  'ime-keyboard-flow': 'Quy trình 4 bước gõ Pinyin IME (phím v → ü và chọn số 1–5)',
  'anki-30min-cycle': 'Chu trình 30 phút/ngày ghép cặp Anki + Hán Ngữ Studio',
};

function renderDiagramBody(visualId: DayVisualId): React.ReactNode {
  switch (visualId) {
    case 'tone-chao-5':
      return (
        <g>
          {/* Chao 1..5 horizontal grid */}
          {[5, 4, 3, 2, 1].map((lv) => {
            const y = 34 + (5 - lv) * 34;
            return (
              <g key={lv}>
                <line
                  x1="54"
                  y1={y}
                  x2="532"
                  y2={y}
                  stroke="var(--theme-border-strong)"
                  strokeWidth={lv === 3 ? '1.3' : '1'}
                  strokeDasharray={lv === 3 ? '4 4' : '2 3'}
                />
                <text x="38" y={y + 4} textAnchor="end" fontSize="12" fontWeight="700" fill="var(--theme-muted-ink)">
                  {lv}
                </text>
              </g>
            );
          })}
          <text x="16" y="106" fontSize="11" fontWeight="700" fill="var(--theme-muted-ink)" transform="rotate(-90 16 106)" textAnchor="middle">
            Chao 1–5
          </text>

          {/* Tone 1: 55 */}
          <path d="M 74 36 L 154 36" fill="none" stroke="var(--tone-1)" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="154" cy="36" r="4" fill="var(--tone-1)" />
          <text x="114" y="200" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--tone-1)">
            T1: mā (55)
          </text>
          <text x="114" y="216" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Cao phẳng
          </text>

          {/* Tone 2: 35 */}
          <path d="M 184 102 Q 214 92 256 36" fill="none" stroke="var(--tone-2)" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="256" cy="36" r="4" fill="var(--tone-2)" />
          <text x="220" y="200" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--tone-2)">
            T2: má (35)
          </text>
          <text x="220" y="216" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Đi lên dứt khoát
          </text>

          {/* Tone 3: 214 */}
          <path d="M 288 136 Q 320 176 346 156 T 374 70" fill="none" stroke="var(--tone-3)" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="374" cy="70" r="4" fill="var(--tone-3)" />
          <text x="332" y="200" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--tone-3)">
            T3: mǎ (214)
          </text>
          <text x="332" y="216" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Hạ sâu rồi móc
          </text>

          {/* Tone 4: 51 */}
          <path d="M 402 36 Q 434 90 462 170" fill="none" stroke="var(--tone-4)" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="462" cy="170" r="4" fill="var(--tone-4)" />
          <text x="434" y="200" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--tone-4)">
            T4: mà (51)
          </text>
          <text x="434" y="216" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Rơi mạnh nhanh
          </text>

          {/* Tone 5: Neutral */}
          <circle cx="508" cy="108" r="6" fill="var(--tone-5)" />
          <text x="508" y="200" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--tone-5)">
            Nhẹ
          </text>
          <text x="508" y="216" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Ngắn thả
          </text>
        </g>
      );

    case 'mouth-aspiration':
      return (
        <g>
          {/* Left card: Unaspirated */}
          <rect x="20" y="18" width="250" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" strokeWidth="1.4" />
          <rect x="34" y="30" width="128" height="22" rx="11" fill="var(--theme-surface-subtle)" />
          <text x="98" y="45" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-ink)">
            KHÔNG BẬT HƠI
          </text>
          <text x="145" y="74" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--tone-4)">
            b · d · g · z · zh · j
          </text>
          {/* Mouth + gentle puff + still paper */}
          <path d="M 60 112 Q 86 102 104 114 Q 86 126 60 118 Z" fill="var(--theme-accent-soft)" stroke="var(--theme-ink)" strokeWidth="1.6" />
          <path d="M 114 114 L 136 114" stroke="var(--theme-muted-ink)" strokeWidth="1.6" strokeDasharray="3 3" />
          <rect x="158" y="88" width="12" height="58" rx="3" fill="var(--theme-surface-subtle)" stroke="var(--theme-ink)" strokeWidth="1.6" />
          <text x="184" y="114" fontSize="11.5" fontWeight="600" fill="var(--theme-muted-ink)">
            Giấy đứng
          </text>
          <text x="184" y="130" fontSize="11.5" fontWeight="600" fill="var(--theme-muted-ink)">
            yên
          </text>
          <text x="145" y="176" textAnchor="middle" fontSize="11.5" fill="var(--theme-muted-ink)">
            Chặn hơi rồi mở nhẹ (khác "b/đ" VN
          </text>
          <text x="145" y="193" textAnchor="middle" fontSize="11.5" fill="var(--theme-muted-ink)">
            vì KHÔNG rung dây thanh!)
          </text>

          {/* Right card: Aspirated */}
          <rect x="290" y="18" width="250" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.6" />
          <rect x="304" y="30" width="128" height="22" rx="11" fill="var(--theme-accent-soft)" />
          <text x="368" y="45" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-accent)">
            BẬT HƠI MẠNH
          </text>
          <text x="415" y="74" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--theme-accent)">
            p · t · k · c · ch · q
          </text>
          {/* Mouth + strong burst arrows + tilted paper */}
          <path d="M 326 112 Q 352 100 370 114 Q 352 128 326 118 Z" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.8" />
          <path d="M 378 106 L 424 100 M 378 114 L 430 114 M 378 122 L 424 128" stroke="var(--theme-accent)" strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="440,90 452,88 474,142 462,146" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.8" />
          <text x="482" y="114" fontSize="11.5" fontWeight="700" fill="var(--theme-accent)">
            Giấy bay
          </text>
          <text x="482" y="130" fontSize="11.5" fontWeight="700" fill="var(--theme-accent)">
            mạnh!
          </text>
          <text x="415" y="176" textAnchor="middle" fontSize="11.5" fill="var(--theme-ink)" fontWeight="600">
            Đặt tờ giấy cách miệng 3 cm:
          </text>
          <text x="415" y="193" textAnchor="middle" fontSize="11.5" fill="var(--theme-muted-ink)">
            Đọc p/t/k giấy phải bật hẳn về trước!
          </text>
        </g>
      );

    case 'mouth-u-umlaut':
      return (
        <g>
          {/* Left: Mouth rounding for ü */}
          <rect x="20" y="18" width="218" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" strokeWidth="1.4" />
          <text x="129" y="44" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-ink)">
            Cách phát âm ü chuẩn 100%
          </text>
          <circle cx="129" cy="100" r="32" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="2.2" />
          <circle cx="129" cy="100" r="14" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="2.5" />
          <text x="129" y="105" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--theme-accent)">
            ü
          </text>
          <text x="129" y="156" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
            Miệng chu tròn như "u"
          </text>
          <text x="129" y="175" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-accent)">
            + Lưỡi phát âm "i"
          </text>
          <text x="129" y="196" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            (Giống âm "uy" kéo dài tròn môi)
          </text>

          {/* Right: Spelling rule j q x y vs n l */}
          <rect x="256" y="18" width="284" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" strokeWidth="1.4" />
          <text x="398" y="44" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-ink)">
            Quy tắc "mũ 2 chấm" của ü
          </text>

          <rect x="272" y="58" width="252" height="66" rx="10" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.2" />
          <text x="398" y="79" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--theme-accent)">
            j · q · x · y + ü → BỎ 2 CHẤM
          </text>
          <text x="398" y="100" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--theme-ink)">
            ju · qu · xu · yu (nhưng VẪN ĐỌC LÀ ü!)
          </text>
          <text x="398" y="116" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Vì j q x y không bao giờ đi với "u" thường
          </text>

          <rect x="272" y="136" width="252" height="64" rx="10" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.2" />
          <text x="398" y="157" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--theme-success)">
            n · l + ü → BẮT BUỘC GIỮ 2 CHẤM
          </text>
          <text x="398" y="177" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--theme-ink)">
            nǚ (女) ≠ nǔ · lǜ (绿) ≠ lù
          </text>
          <text x="398" y="193" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Trên bàn phím máy tính: gõ phím "v" (nv / lv)
          </text>
        </g>
      );

    case 'mouth-retroflex-vs-flat':
      return (
        <g>
          {/* Left: z c s flat */}
          <rect x="20" y="18" width="252" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.5" />
          <text x="146" y="44" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--tone-4)">
            z · c · s (Đầu lưỡi phẳng)
          </text>
          {/* Palate & teeth */}
          <path d="M 60 88 Q 130 62 204 94" fill="none" stroke="var(--theme-muted-ink)" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="52" y="88" width="12" height="20" rx="3" fill="var(--theme-surface-subtle)" stroke="var(--theme-ink)" strokeWidth="1.5" />
          {/* Flat tongue touching behind upper teeth */}
          <path d="M 218 142 Q 146 132 70 104" fill="none" stroke="var(--tone-4)" strokeWidth="8" strokeLinecap="round" />
          <circle cx="70" cy="104" r="5" fill="var(--theme-accent)" />
          <text x="146" y="168" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--theme-ink)">
            Đầu lưỡi duỗi thẳng chạm mặt sau răng
          </text>
          <text x="146" y="187" textAnchor="middle" fontSize="11.5" fill="var(--theme-muted-ink)">
            zi / ci / si: đọc "ư" kẽ răng (KHÔNG đọc "di/xi")
          </text>
          <text x="146" y="203" textAnchor="middle" fontSize="11" fill="var(--tone-4)" fontWeight="700">
            z (không bật) · c (bật hơi mạnh) · s (xát)
          </text>

          {/* Right: zh ch sh r retroflex */}
          <rect x="288" y="18" width="252" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.5" />
          <text x="414" y="44" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--theme-accent)">
            zh · ch · sh · r (Uốn lưỡi)
          </text>
          {/* Palate & teeth */}
          <path d="M 328 88 Q 398 62 472 94" fill="none" stroke="var(--theme-muted-ink)" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="320" y="88" width="12" height="20" rx="3" fill="var(--theme-surface-subtle)" stroke="var(--theme-ink)" strokeWidth="1.5" />
          {/* Curled tongue up to hard palate */}
          <path d="M 484 142 Q 424 140 392 110 Q 378 96 392 80" fill="none" stroke="var(--theme-accent)" strokeWidth="8" strokeLinecap="round" />
          <circle cx="392" cy="80" r="5" fill="var(--theme-warning)" />
          <text x="414" y="168" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--theme-ink)">
            Cuộn đầu lưỡi ngược lên vòm ngạc cứng
          </text>
          <text x="414" y="187" textAnchor="middle" fontSize="11.5" fill="var(--theme-muted-ink)">
            zhi / chi / shi / ri: giữ lưỡi cuộn (r là "r" tròn môi)
          </text>
          <text x="414" y="203" textAnchor="middle" fontSize="11" fill="var(--theme-accent)" fontWeight="700">
            zh (không bật) · ch (bật hơi) · sh (xát) · r (rung)
          </text>
        </g>
      );

    case 'mouth-nasal-n-ng':
      return (
        <g>
          {/* Left: -n front nasal */}
          <rect x="20" y="18" width="252" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--tone-3)" strokeWidth="1.5" />
          <text x="146" y="44" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--tone-3)">
            Mũi trước -n (an · en · in · ün)
          </text>
          <path d="M 64 90 Q 134 64 206 96" fill="none" stroke="var(--theme-muted-ink)" strokeWidth="2.4" />
          <path d="M 210 140 Q 146 130 94 82" fill="none" stroke="var(--tone-3)" strokeWidth="7.5" strokeLinecap="round" />
          <circle cx="94" cy="82" r="5.5" fill="var(--theme-accent)" />
          <text x="146" y="166" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
            Đầu lưỡi chạm lợi trên phía trước
          </text>
          <text x="146" y="185" textAnchor="middle" fontSize="11.5" fill="var(--theme-muted-ink)">
            Âm gọn, sáng — kết thúc nhanh ở mũi trước
          </text>
          <text x="146" y="202" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--tone-3)">
            Ví dụ: fàn (饭 cơm) · xīn (新 mới)
          </text>

          {/* Right: -ng back nasal */}
          <rect x="288" y="18" width="252" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.5" />
          <text x="414" y="44" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--theme-accent)">
            Mũi sau -ng (ang · eng · ing · ong)
          </text>
          <path d="M 332 90 Q 402 64 474 96" fill="none" stroke="var(--theme-muted-ink)" strokeWidth="2.4" />
          <path d="M 354 134 Q 420 132 452 90" fill="none" stroke="var(--theme-accent)" strokeWidth="7.5" strokeLinecap="round" />
          <circle cx="452" cy="90" r="5.5" fill="var(--theme-warning)" />
          <text x="414" y="166" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
            Cuống lưỡi nâng chạm vòm mềm phía sau
          </text>
          <text x="414" y="185" textAnchor="middle" fontSize="11.5" fill="var(--theme-muted-ink)">
            Miệng mở rộng hơn, cộng hưởng vang trong họng
          </text>
          <text x="414" y="202" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-accent)">
            Ví dụ: fàng (放 đặt) · xīng (星 sao)
          </text>
        </g>
      );

    case 'strokes-8-yong':
      return (
        <g>
          {/* Left Mi-zi-ge box with 永 */}
          <rect x="24" y="22" width="186" height="186" rx="14" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.8" />
          <line x1="117" y1="22" x2="117" y2="208" stroke="var(--theme-grid-guide)" strokeWidth="1.2" strokeDasharray="5 4" />
          <line x1="24" y1="115" x2="210" y2="115" stroke="var(--theme-grid-guide)" strokeWidth="1.2" strokeDasharray="5 4" />
          <line x1="24" y1="22" x2="210" y2="208" stroke="var(--theme-grid-guide)" strokeWidth="1" strokeDasharray="4 5" />
          <line x1="210" y1="22" x2="24" y2="208" stroke="var(--theme-grid-guide)" strokeWidth="1" strokeDasharray="4 5" />
          <text x="117" y="156" textAnchor="middle" fontSize="126" className="font-hanzi" fill="var(--theme-ink)">
            永
          </text>
          <text x="117" y="200" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--theme-accent)">
            Vĩnh Tự Bát Pháp (8 nét gốc)
          </text>

          {/* Right 8 stroke chips (2 columns x 4 rows) */}
          {[
            { n: '1', zh: '点', vi: 'Chấm (diǎn)', p: 'M 10 8 Q 16 14 20 20' },
            { n: '2', zh: '横', vi: 'Ngang (héng)', p: 'M 4 14 L 26 14' },
            { n: '3', zh: '竖', vi: 'Sổ (shù)', p: 'M 15 4 L 15 24' },
            { n: '4', zh: '撇', vi: 'Phẩy (piě)', p: 'M 22 4 Q 14 14 6 24' },
            { n: '5', zh: '捺', vi: 'Mác (nà)', p: 'M 6 6 Q 14 16 26 22' },
            { n: '6', zh: '提', vi: 'Hất (tí)', p: 'M 6 22 L 24 8' },
            { n: '7', zh: '折', vi: 'Gập (zhé)', p: 'M 6 8 L 22 8 L 22 24' },
            { n: '8', zh: '钩', vi: 'Móc (gōu)', p: 'M 18 4 L 18 22 L 10 17' },
          ].map((st, idx) => {
            const col = idx < 4 ? 0 : 1;
            const row = idx % 4;
            const x = 228 + col * 160;
            const y = 22 + row * 48;
            return (
              <g key={st.n} transform={`translate(${x}, ${y})`}>
                <rect width="152" height="40" rx="10" fill="var(--theme-surface)" stroke="var(--theme-border)" strokeWidth="1.2" />
                <g transform="translate(8, 6)">
                  <rect width="28" height="28" rx="6" fill="var(--theme-surface-subtle)" />
                  <path d={st.p} fill="none" stroke="var(--theme-accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </g>
                <text x="44" y="18" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
                  {st.n}. {st.zh}
                </text>
                <text x="44" y="33" fontSize="11" fill="var(--theme-muted-ink)">
                  {st.vi}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'stroke-rules-7':
      return (
        <g>
          {[
            { n: '1', title: 'Ngang → Sổ', ex: '十', hint: '一 trước, 丨 sau' },
            { n: '2', title: 'Phẩy → Mác', ex: '人', hint: '丿 trái, ㇏ phải' },
            { n: '3', title: 'Trên → Dưới', ex: '三', hint: 'Từ cao xuống thấp' },
            { n: '4', title: 'Trái → Phải', ex: '你', hint: 'Bộ trái → phải' },
            { n: '5', title: 'Ngoài → Trong', ex: '月', hint: 'Khung ngoài trước' },
            { n: '6', title: 'Vào → Đóng', ex: '国', hint: 'Đóng đáy sau cùng' },
            { n: '7', title: 'Giữa → 2 bên', ex: '小', hint: 'Trục giữa trước' },
          ].map((r, i) => {
            const isTop = i < 4;
            const col = isTop ? i : i - 4;
            const x = isTop ? 18 + col * 133 : 82 + col * 136;
            const y = isTop ? 20 : 122;
            const w = isTop ? 124 : 128;
            return (
              <g key={r.n} transform={`translate(${x}, ${y})`}>
                <rect width={w} height="86" rx="12" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" strokeWidth="1.2" />
                <circle cx="20" cy="20" r="10" fill="var(--theme-accent)" />
                <text x="20" y="24" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--theme-accent-ink)">
                  {r.n}
                </text>
                <text x={w - 14} y="30" textAnchor="end" fontSize="26" className="font-hanzi" fill="var(--theme-ink)">
                  {r.ex}
                </text>
                <text x="12" y="56" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
                  {r.title}
                </text>
                <text x="12" y="74" fontSize="11" fill="var(--theme-muted-ink)">
                  {r.hint}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'sandhi-33-bu-yi':
      return (
        <g>
          {[
            {
              title: '1. Hai Thanh 3 liền nhau',
              formula: '3 + 3 → 2 + 3',
              ex: '你好 nǐ hǎo → ní hǎo',
              note1: 'Âm đầu nâng lên Thanh 2',
              note2: 'để miệng nhẹ tự nhiên',
              color: 'var(--tone-3)',
            },
            {
              title: '2. Biến điệu chữ 不 (bù)',
              formula: 'bù + T4 → bú + T4',
              ex: '不对 bù duì → bú duì',
              note1: 'Trước T1 / T2 / T3',
              note2: 'vẫn giữ nguyên bù',
              color: 'var(--tone-1)',
            },
            {
              title: '3. Biến điệu chữ 一 (yī)',
              formula: '+T4→yí | +T1/2/3→yì',
              ex: '一个 yí gè · 一天 yì tiān',
              note1: 'Đếm số thứ tự 1, 2, 3',
              note2: 'đọc giữ nguyên yī',
              color: 'var(--tone-4)',
            },
          ].map((card, i) => {
            const x = 18 + i * 178;
            return (
              <g key={card.title} transform={`translate(${x}, 20)`}>
                <rect width="168" height="190" rx="14" fill="var(--theme-surface)" stroke={card.color} strokeWidth="1.5" />
                <rect x="8" y="12" width="152" height="24" rx="8" fill="var(--theme-surface-subtle)" />
                <text x="84" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--theme-ink)">
                  {card.title}
                </text>
                <text x="84" y="68" textAnchor="middle" fontSize="13" fontWeight="700" fill={card.color}>
                  {card.formula}
                </text>
                <line x1="18" y1="86" x2="150" y2="86" stroke="var(--theme-border)" strokeWidth="1" />
                <text x="84" y="114" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-ink)">
                  {card.ex}
                </text>
                <text x="84" y="146" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
                  {card.note1}
                </text>
                <text x="84" y="164" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
                  {card.note2}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'tone-pair-matrix-visual':
      return (
        <g>
          {/* Left 4x4 Grid */}
          <rect x="22" y="18" width="240" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" strokeWidth="1.4" />
          <text x="142" y="40" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--theme-ink)">
            16 Cặp Thanh (Âm 1 × Âm 2)
          </text>
          {[1, 2, 3, 4].map((c) => (
            <text key={`c-${c}`} x={68 + (c - 1) * 46} y="60" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={`var(--tone-${c})`}>
              T{c}
            </text>
          ))}
          {[1, 2, 3, 4].map((r) => (
            <g key={`r-${r}`}>
              <text x="38" y={84 + (r - 1) * 32} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={`var(--tone-${r})`}>
                T{r}
              </text>
              {[1, 2, 3, 4].map((c) => {
                const isSandhi33 = r === 3 && c === 3;
                const isHalf3 = r === 3 && c !== 3;
                return (
                  <g key={`${r}-${c}`} transform={`translate(${48 + (c - 1) * 46}, ${68 + (r - 1) * 32})`}>
                    <rect
                      width="40"
                      height="25"
                      rx="6"
                      fill={
                        isSandhi33
                          ? 'var(--theme-accent-soft)'
                          : isHalf3
                            ? 'var(--theme-warning-soft)'
                            : 'var(--theme-surface-subtle)'
                      }
                      stroke={isSandhi33 ? 'var(--theme-accent)' : isHalf3 ? 'var(--theme-warning)' : 'var(--theme-border)'}
                    />
                    <text
                      x="20"
                      y="17"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={isSandhi33 ? 'var(--theme-accent)' : isHalf3 ? 'var(--theme-warning)' : 'var(--theme-ink)'}
                    >
                      {r}-{c}
                    </text>
                  </g>
                );
              })}
            </g>
          ))}

          {/* Right: Half-3rd & Sandhi callout */}
          <rect x="280" y="18" width="260" height="196" rx="14" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" strokeWidth="1.4" />
          <text x="410" y="44" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-ink)">
            Bí quyết đọc nối tự nhiên như bản xứ
          </text>
          <rect x="296" y="58" width="228" height="62" rx="10" fill="var(--theme-warning-soft)" stroke="var(--theme-warning)" />
          <text x="410" y="79" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-warning)">
            Hàng 3-1, 3-2, 3-4: Bán Thanh 3 (21)
          </text>
          <text x="410" y="98" textAnchor="middle" fontSize="11.5" fill="var(--theme-ink)">
            Chỉ hạ trầm xuống đáy (2→1), KHÔNG móc lên!
          </text>
          <text x="410" y="113" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            VD: lǎoshī (老师), hěnmáng (很忙)
          </text>

          <rect x="296" y="132" width="228" height="66" rx="10" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" />
          <text x="410" y="153" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-accent)">
            Ô 3-3: Biến điệu thành 2-3
          </text>
          <text x="410" y="172" textAnchor="middle" fontSize="11.5" fill="var(--theme-ink)">
            nǐ hǎo → đọc nối thành ní hǎo
          </text>
          <text x="410" y="188" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Phủ xanh 16 ô = nền phát âm vững chắc!
          </text>
        </g>
      );

    case 'radical-positions':
      return (
        <g>
          {[
            { sym: '⿰', title: 'Trái – Phải', ex: '你 · 妈', l1: 'Chiếm ~60%', l2: 'tổng chữ Hán', kind: 'lr' },
            { sym: '⿱', title: 'Trên – Dưới', ex: '字 · 草', l1: 'Bộ trên/dưới', l2: 'gợi nghĩa gốc', kind: 'tb' },
            { sym: '⿴', title: 'Bao kín', ex: '国 · 回', l1: 'Khung ngoài', l2: '→ trong → đóng', kind: 'full' },
            { sym: '⿺', title: 'Nửa bao', ex: '这 · 病', l1: 'Ôm chữ từ', l2: '2 cạnh ngoài', kind: 'half' },
            { sym: '独', title: 'Độc thể', ex: '木 · 水', l1: '1 khối đơn', l2: 'tượng hình', kind: 'single' },
          ].map((it, idx) => {
            const x = 16 + idx * 107;
            return (
              <g key={it.sym} transform={`translate(${x}, 22)`}>
                <rect width="100" height="186" rx="12" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" strokeWidth="1.2" />
                {/* Structural box */}
                <g transform="translate(22, 16)">
                  <rect width="56" height="56" rx="8" fill="var(--theme-surface-subtle)" stroke="var(--theme-border-strong)" strokeWidth="1.4" />
                  {it.kind === 'lr' && <rect x="4" y="4" width="20" height="48" rx="4" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.5" />}
                  {it.kind === 'tb' && <rect x="4" y="4" width="48" height="20" rx="4" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.5" />}
                  {it.kind === 'full' && (
                    <>
                      <rect x="4" y="4" width="48" height="48" rx="4" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.5" />
                      <rect x="15" y="15" width="26" height="26" rx="3" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" />
                    </>
                  )}
                  {it.kind === 'half' && (
                    <path d="M 8 8 L 8 48 L 48 48 L 48 36 L 20 36 L 20 8 Z" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.5" />
                  )}
                  {it.kind === 'single' && <rect x="10" y="10" width="36" height="36" rx="5" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.5" />}
                </g>
                <text x="50" y="96" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-accent)">
                  {it.sym} {it.title}
                </text>
                <text x="50" y="128" textAnchor="middle" fontSize="20" className="font-hanzi" fill="var(--theme-ink)">
                  {it.ex}
                </text>
                <text x="50" y="154" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
                  {it.l1}
                </text>
                <text x="50" y="170" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
                  {it.l2}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'grammar-svo-vs-de':
      return (
        <g>
          {/* Top strip: SVO matches Vietnamese */}
          <rect x="20" y="16" width="520" height="72" rx="14" fill="var(--theme-surface)" stroke="var(--theme-success)" strokeWidth="1.4" />
          <text x="36" y="38" fontSize="12" fontWeight="700" fill="var(--theme-success)">
            1. Câu trần thuật cơ bản: S + V + O (khớp trật tự tiếng Việt)
          </text>
          <rect x="36" y="48" width="110" height="28" rx="8" fill="var(--theme-surface-subtle)" />
          <text x="91" y="66" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--tone-4)">
            我 (Tôi)
          </text>
          <text x="158" y="66" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-muted-ink)">+</text>
          <rect x="170" y="48" width="110" height="28" rx="8" fill="var(--theme-surface-subtle)" />
          <text x="225" y="66" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--tone-1)">
            喝 (uống)
          </text>
          <text x="292" y="66" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-muted-ink)">+</text>
          <rect x="304" y="48" width="110" height="28" rx="8" fill="var(--theme-surface-subtle)" />
          <text x="359" y="66" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-ink)">
            茶 (trà)
          </text>
          <text x="476" y="66" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-success)">
            = 我喝茶
          </text>

          {/* Bottom strip: 的 reverses 180 degrees */}
          <rect x="20" y="102" width="520" height="110" rx="14" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.6" />
          <text x="36" y="125" fontSize="12.5" fontWeight="700" fill="var(--theme-accent)">
            2. Định ngữ "... 的 + Danh từ": ĐẢO NGƯỢC 180° SO VỚI TIẾNG VIỆT!
          </text>

          <rect x="36" y="138" width="210" height="58" rx="10" fill="var(--theme-danger-soft)" stroke="var(--theme-danger)" />
          <text x="141" y="160" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-danger)">
            SAI (Dịch word-by-word VN):
          </text>
          <text x="141" y="182" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-ink)">
            sách của tôi → 书的我 (SAI!)
          </text>

          <path d="M 254 167 L 296 167" stroke="var(--theme-accent)" strokeWidth="3" strokeLinecap="round" />
          <polygon points="296,161 308,167 296,173" fill="var(--theme-accent)" />

          <rect x="314" y="138" width="210" height="58" rx="10" fill="var(--theme-success-soft)" stroke="var(--theme-success)" />
          <text x="419" y="160" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-success)">
            ĐÚNG (Danh từ chính ở CUỐI):
          </text>
          <text x="419" y="182" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--theme-ink)">
            我的书 (wǒ de shū)
          </text>
        </g>
      );

    case 'grammar-hen-adj':
      return (
        <g>
          {/* Left: Wrong with 是 */}
          <rect x="20" y="22" width="246" height="186" rx="14" fill="var(--theme-danger-soft)" stroke="var(--theme-danger)" strokeWidth="1.6" />
          <text x="143" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-danger)">
            SAI — Cấm ghép 是 + Tính từ
          </text>
          <text x="143" y="96" textAnchor="middle" fontSize="26" className="font-hanzi" fill="var(--theme-ink)" opacity="0.65">
            我是忙 · 她是漂亮
          </text>
          <line x1="48" y1="88" x2="238" y2="88" stroke="var(--theme-danger)" strokeWidth="3" />
          <text x="143" y="142" textAnchor="middle" fontSize="12" fill="var(--theme-ink)">
            Người Việt hay bị ảnh hưởng "is/am"
          </text>
          <text x="143" y="162" textAnchor="middle" fontSize="12" fill="var(--theme-ink)">
            nhưng 是 CHỈ nối Danh từ = Danh từ!
          </text>
          <text x="143" y="188" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-danger)">
            (VD đúng của 是: 我是学生)
          </text>

          {/* Right: Correct with 很 */}
          <rect x="294" y="22" width="246" height="186" rx="14" fill="var(--theme-success-soft)" stroke="var(--theme-success)" strokeWidth="1.8" />
          <text x="417" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-success)">
            CHUẨN — S + 很 + Tính từ
          </text>
          <text x="417" y="96" textAnchor="middle" fontSize="26" className="font-hanzi" fill="var(--theme-ink)">
            我很忙 · 她很漂亮
          </text>
          <text x="417" y="122" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--theme-success)">
            wǒ hěn máng · tā hěn piàoliang
          </text>
          <text x="417" y="152" textAnchor="middle" fontSize="12" fill="var(--theme-ink)">
            很 đóng vai trò "chốt đệm" giữ nhịp câu
          </text>
          <text x="417" y="172" textAnchor="middle" fontSize="12" fill="var(--theme-ink)">
            (đọc nhẹ = trung tính, không nặng nghĩa "rất")
          </text>
          <text x="417" y="194" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-success)">
            Phủ định: 我不忙 (bỏ 很, thay bằng 不)
          </text>
        </g>
      );

    case 'grammar-measure-words':
      return (
        <g>
          {/* Top formula */}
          <rect x="20" y="16" width="520" height="58" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.5" />
          <text x="108" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--tone-4)">
            Số / 这 · 那
          </text>
          <text x="184" y="50" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--theme-muted-ink)">+</text>
          <rect x="202" y="28" width="154" height="34" rx="8" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" />
          <text x="279" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-accent)">
            Lượng từ (Bắt buộc!)
          </text>
          <text x="374" y="50" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--theme-muted-ink)">+</text>
          <text x="456" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-ink)">
            Danh từ (书 · 人 · 茶)
          </text>

          {/* 4 Measure Word Cards */}
          {[
            { mw: '个 gè', desc: 'Người / Đa năng', ex: '一个人 · 两个朋友' },
            { mw: '本 běn', desc: 'Sách / Vở đóng gáy', ex: '一本书 · 这本词典' },
            { mw: '杯 bēi', desc: 'Ly / Cốc đồ uống', ex: '一杯茶 · 两杯咖啡' },
            { mw: '二 vs 两', desc: 'Số 2 + Lượng từ', ex: 'Đếm số: 二 · Trước LT: 两' },
          ].map((c, i) => {
            const x = 20 + i * 133;
            const highlight = i === 3;
            const exParts = c.ex.split(/[·|]/).map((s) => s.trim());
            return (
              <g key={c.mw} transform={`translate(${x}, 90)`}>
                <rect
                  width="124"
                  height="118"
                  rx="12"
                  fill={highlight ? 'var(--theme-warning-soft)' : 'var(--theme-surface)'}
                  stroke={highlight ? 'var(--theme-warning)' : 'var(--theme-border-strong)'}
                  strokeWidth="1.4"
                />
                <text x="62" y="34" textAnchor="middle" fontSize="17" fontWeight="700" className="font-hanzi" fill={highlight ? 'var(--theme-warning)' : 'var(--theme-accent)'}>
                  {c.mw}
                </text>
                <text x="62" y="58" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-ink)">
                  {c.desc}
                </text>
                <line x1="14" y1="70" x2="110" y2="70" stroke="var(--theme-border)" />
                <text x="62" y="91" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
                  {exParts[0]}
                </text>
                {exParts[1] ? (
                  <text x="62" y="108" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
                    {exParts[1]}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      );

    case 'grammar-bu-vs-mei':
      return (
        <g>
          {/* Root decision box */}
          <rect x="190" y="14" width="180" height="34" rx="17" fill="var(--theme-accent)" />
          <text x="280" y="35" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--theme-accent-ink)">
            Phủ định: 不 hay 没(有)?
          </text>
          <path d="M 235 48 L 145 72 M 325 48 L 415 72" stroke="var(--theme-border-strong)" strokeWidth="2" />

          {/* Left: 不 */}
          <rect x="20" y="72" width="248" height="142" rx="14" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.6" />
          <text x="144" y="98" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--tone-4)">
            不 (bù) — Hiện tại / Thói quen
          </text>
          <text x="36" y="122" fontSize="12" fill="var(--theme-ink)">• Thói quen, hiện tại, tương lai: 我不喝茶</text>
          <text x="36" y="143" fontSize="12" fill="var(--theme-ink)">• Tính từ &amp; câu 是: 不忙 · 不是老师</text>
          <text x="36" y="164" fontSize="12" fill="var(--theme-ink)">• Chủ quan không muốn làm: 明天不去</text>
          <rect x="34" y="176" width="220" height="26" rx="8" fill="var(--theme-danger-soft)" />
          <text x="144" y="193" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-danger)">
            CẤM dùng 不 với 有 (SAI: 不有!)
          </text>

          {/* Right: 没(有) */}
          <rect x="292" y="72" width="248" height="142" rx="14" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.6" />
          <text x="416" y="98" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--theme-accent)">
            没(有) (méi) — Quá khứ / Sở hữu
          </text>
          <text x="308" y="122" fontSize="12" fill="var(--theme-ink)">• Phủ định sở hữu 有: 我没有钱</text>
          <text x="308" y="143" fontSize="12" fill="var(--theme-ink)">• Việc ĐÃ KHÔNG xảy ra: 昨天我没去</text>
          <text x="308" y="164" fontSize="12" fill="var(--theme-ink)">• Chưa hoàn thành / chưa từng: 没吃过</text>
          <rect x="306" y="176" width="220" height="26" rx="8" fill="var(--theme-warning-soft)" />
          <text x="416" y="193" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-warning)">
            Khi có 没 thì BỎ 了! (没去, KHÔNG 没去了)
          </text>
        </g>
      );

    case 'grammar-question-forms':
      return (
        <g>
          {[
            {
              n: '1',
              title: 'Hỏi Có/Không với 吗',
              formula: 'Câu trần thuật + 吗？',
              ex: '你是学生。→ 你是学生吗？',
              tip: 'Giữ nguyên toàn bộ câu, chỉ thêm 吗 ở cuối!',
              color: 'var(--tone-4)',
            },
            {
              n: '2',
              title: 'Hỏi Chính – Phản (V 不 V)',
              formula: 'S + V 不 V / Adj 不 Adj?',
              ex: '你去不去？ · 你忙不忙？',
              tip: 'Đã dùng V不V thì KHÔNG thêm 吗 ở cuối!',
              color: 'var(--tone-3)',
            },
            {
              n: '3',
              title: 'Từ để hỏi TẠI CHỖ (什么 / 谁 / 哪儿)',
              formula: 'Thay ngay vào chỗ cần hỏi',
              ex: '你喝 [茶] → 你喝 [什么]？',
              tip: 'Thay đúng chỗ, KHÔNG đảo lên đầu!',
              color: 'var(--theme-accent)',
            },
          ].map((row, i) => {
            const y = 16 + i * 68;
            return (
              <g key={row.n} transform={`translate(20, ${y})`}>
                <rect width="520" height="58" rx="12" fill="var(--theme-surface)" stroke={row.color} strokeWidth="1.4" />
                <circle cx="26" cy="29" r="12" fill={row.color} />
                <text x="26" y="33" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-surface)">
                  {row.n}
                </text>
                <text x="48" y="24" fontSize="12.5" fontWeight="700" fill="var(--theme-ink)">
                  {row.title} — <tspan fill={row.color}>{row.formula}</tspan>
                </text>
                <text x="48" y="45" fontSize="12" fill="var(--theme-muted-ink)">
                  <tspan fontWeight="700" fill="var(--theme-ink)">{row.ex}</tspan>  ·  {row.tip}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'grammar-time-place-order':
      return (
        <g>
          <text x="280" y="30" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--theme-accent)">
            ĐƯỜNG RAY TRẬT TỰ CÂU VÀNG TIẾNG TRUNG (NGƯỢC TIẾNG VIỆT!)
          </text>

          {/* 5 Golden Train Cars */}
          {[
            { label: 'Chủ ngữ', zh: '我', sub: 'Ai?', color: 'var(--tone-4)', x: 18, w: 76 },
            { label: 'Thời gian', zh: '今天晚上', sub: 'Lớn → Nhỏ', color: 'var(--tone-2)', x: 106, w: 112 },
            { label: '在 + Địa điểm', zh: '在家', sub: 'TRƯỚC động từ!', color: 'var(--tone-3)', x: 230, w: 114 },
            { label: 'Động từ', zh: '吃', sub: 'Làm gì', color: 'var(--tone-1)', x: 356, w: 80 },
            { label: 'Tân ngữ', zh: '晚饭', sub: 'Cái gì', color: 'var(--theme-ink)', x: 448, w: 94 },
          ].map((box, idx) => (
            <g key={box.label}>
              <rect x={box.x} y="46" width={box.w} height="74" rx="12" fill="var(--theme-surface)" stroke={box.color} strokeWidth="1.6" />
              <text x={box.x + box.w / 2} y="66" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={box.color}>
                {box.label}
              </text>
              <text x={box.x + box.w / 2} y="92" textAnchor="middle" fontSize="17" fontWeight="700" className="font-hanzi" fill="var(--theme-ink)">
                {box.zh}
              </text>
              <text x={box.x + box.w / 2} y="110" textAnchor="middle" fontSize="10.5" fill="var(--theme-muted-ink)">
                {box.sub}
              </text>
              {idx < 4 && (
                <text x={box.x + box.w + 6} y="88" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-muted-ink)">
                  →
                </text>
              )}
            </g>
          ))}

          {/* Contrast callout */}
          <rect x="20" y="136" width="520" height="72" rx="12" fill="var(--theme-surface-subtle)" stroke="var(--theme-border-strong)" />
          <text x="36" y="160" fontSize="12" fontWeight="700" fill="var(--theme-danger)">
            Tiếng Việt: Tôi ăn tối  [ở nhà]  [tối hôm nay]. (Đặt địa điểm &amp; thời gian ở CUỐI)
          </text>
          <text x="36" y="184" fontSize="12" fontWeight="700" fill="var(--theme-success)">
            Tiếng Trung: 我 [今天晚上] [在家] 吃晚饭。(Thời gian → Địa điểm trước V!)
          </text>
          <text x="36" y="201" fontSize="11" fill="var(--theme-muted-ink)">
            Mẹo nhớ ngày giờ: Năm → Tháng → Ngày → Thứ → Buổi → Giờ (2026年 12月 22日 晚上 8点).
          </text>
        </g>
      );

    case 'grammar-location-direction':
      return (
        <g>
          {/* Left: Spatial positions around table */}
          <rect x="20" y="18" width="256" height="194" rx="14" fill="var(--theme-surface)" stroke="var(--theme-border-strong)" strokeWidth="1.4" />
          <text x="148" y="40" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--theme-ink)">
            Danh từ + Phương vị từ (ngược VN!)
          </text>
          {/* Center box = 桌子 */}
          <rect x="104" y="92" width="88" height="44" rx="10" fill="var(--theme-accent-soft)" stroke="var(--theme-accent)" strokeWidth="1.6" />
          <text x="148" y="119" textAnchor="middle" fontSize="16" fontWeight="700" className="font-hanzi" fill="var(--theme-accent)">
            桌子
          </text>
          <text x="148" y="76" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--tone-3)">上 (trên)</text>
          <text x="148" y="156" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--tone-3)">下 (dưới)</text>
          <text x="64" y="118" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--tone-4)">前 / 旁边</text>
          <text x="232" y="118" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--tone-4)">后 / 里·外</text>
          <text x="148" y="194" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
            "trên bàn" = 桌子上 (KHÔNG 上桌子!)
          </text>

          {/* Right: Serial verb 去/来 + Place + V */}
          <rect x="292" y="18" width="248" height="194" rx="14" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.5" />
          <text x="416" y="42" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--theme-accent)">
            Câu liên động &amp; Phương tiện
          </text>
          <rect x="308" y="56" width="216" height="58" rx="10" fill="var(--theme-surface-subtle)" />
          <text x="416" y="78" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--theme-ink)">
            去 / 来 + [Nơi chốn] + [Mục đích]
          </text>
          <text x="416" y="99" textAnchor="middle" fontSize="12" fill="var(--theme-accent)" fontWeight="600">
            我去书店买书 (đi hiệu sách mua sách)
          </text>

          <rect x="308" y="126" width="216" height="72" rx="10" fill="var(--theme-success-soft)" stroke="var(--theme-success)" />
          <text x="416" y="148" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-success)">
            Phương tiện đi TRƯỚC động từ đi:
          </text>
          <text x="416" y="168" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--theme-ink)">
            坐地铁去学校 (đi tàu điện → đến trường)
          </text>
          <text x="416" y="186" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Đề nghị nhẹ: 我们走吧！ · Lịch sự: 请进！
          </text>
        </g>
      );

    case 'grammar-modal-verbs':
      return (
        <g>
          {[
            { v: '想', py: 'xiǎng', tag: 'Muốn nhẹ / ý định', ex: '我想喝茶 (muốn uống trà)', color: 'var(--tone-3)' },
            { v: '要', py: 'yào', tag: 'Muốn mạnh / sẽ làm', ex: '我要买书 (cần/sẽ mua sách)', color: 'var(--tone-1)' },
            { v: '会', py: 'huì', tag: 'Biết (kỹ năng học)', ex: '我会说汉语 (biết nói tiếng Trung)', color: 'var(--tone-4)' },
            { v: '能', py: 'néng', tag: 'Có thể (điều kiện)', ex: '我今天能来 (hôm nay đến được)', color: 'var(--tone-2)' },
            { v: '可以', py: 'kěyǐ', tag: 'Được phép (lịch sự)', ex: '我可以坐这儿吗？ (ngồi được không?)', color: 'var(--theme-accent)' },
          ].map((m, i) => {
            const y = 14 + i * 40;
            return (
              <g key={m.v} transform={`translate(20, ${y})`}>
                <rect width="520" height="34" rx="10" fill="var(--theme-surface)" stroke="var(--theme-border)" />
                <rect width="74" height="34" rx="10" fill={m.color} />
                <text x="37" y="22" textAnchor="middle" fontSize="14" fontWeight="700" className="font-hanzi" fill="var(--theme-surface)">
                  {m.v}
                </text>
                <text x="86" y="22" fontSize="12" fontWeight="700" fill={m.color}>
                  {m.py}
                </text>
                <text x="144" y="22" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
                  {m.tag}
                </text>
                <text x="508" y="22" textAnchor="end" fontSize="11.5" fill="var(--theme-muted-ink)">
                  {m.ex}
                </text>
              </g>
            );
          })}
        </g>
      );

    case 'grammar-aspect-le-guo-zai':
      return (
        <g>
          {/* Timeline Arrow */}
          <line x1="36" y1="108" x2="514" y2="108" stroke="var(--theme-border-strong)" strokeWidth="3" />
          <polygon points="514,101 528,108 514,115" fill="var(--theme-border-strong)" />

          {/* Node 1: 过 (Past Experience) */}
          <circle cx="110" cy="108" r="9" fill="var(--tone-4)" />
          <rect x="22" y="16" width="176" height="74" rx="12" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.5" />
          <text x="110" y="38" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--tone-4)">
            V + 过 (Đã từng)
          </text>
          <text x="110" y="58" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
            我去过北京。
          </text>
          <text x="110" y="76" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Phủ định: 没去过 (giữ 过)
          </text>

          {/* Node 2: 了 (Completion / State Change) */}
          <circle cx="284" cy="108" r="9" fill="var(--theme-accent)" />
          <rect x="196" y="130" width="178" height="82" rx="12" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.6" />
          <text x="285" y="152" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-accent)">
            V+了 (Hoàn tất) / ...了 (Đổi)
          </text>
          <text x="285" y="172" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
            我买了书 · 下雨了！
          </text>
          <text x="285" y="190" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            KHÔNG phải thì quá khứ!
          </text>
          <text x="285" y="204" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--theme-accent)">
            Phủ định: 没买 (BỎ 了)
          </text>

          {/* Node 3: 在/正在 (Ongoing) */}
          <circle cx="452" cy="108" r="9" fill="var(--tone-3)" />
          <rect x="364" y="16" width="176" height="74" rx="12" fill="var(--theme-surface)" stroke="var(--tone-3)" strokeWidth="1.5" />
          <text x="452" y="38" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--tone-3)">
            在 / 正在 + V (+ 呢)
          </text>
          <text x="452" y="58" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
            我正在学习汉语呢。
          </text>
          <text x="452" y="76" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            Đang diễn ra ngay lúc nói
          </text>
        </g>
      );

    case 'grammar-de-bi-conj':
      return (
        <g>
          {/* Card 1: V + 得 */}
          <rect x="18" y="18" width="168" height="192" rx="14" fill="var(--theme-surface)" stroke="var(--tone-3)" strokeWidth="1.5" />
          <text x="102" y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--tone-3)">
            1. Bổ ngữ V + 得
          </text>
          <text x="102" y="70" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--theme-ink)">
            说得很好
          </text>
          <text x="102" y="92" textAnchor="middle" fontSize="11.5" fill="var(--theme-muted-ink)">
            Đánh giá mức độ hành động
          </text>
          <rect x="28" y="108" width="148" height="86" rx="10" fill="var(--theme-surface-subtle)" />
          <text x="102" y="128" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-ink)">
            Có Tân ngữ → lặp V!
          </text>
          <text x="102" y="148" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--tone-3)">
            说汉语说得很好
          </text>
          <text x="102" y="172" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
            的 (+N) ≠ 得 (V+得+Adj)
          </text>

          {/* Card 2: A 比 B */}
          <rect x="196" y="18" width="168" height="192" rx="14" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="1.5" />
          <text x="280" y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--theme-accent)">
            2. So sánh A 比 B
          </text>
          <text x="280" y="70" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--theme-ink)">
            今天比昨天冷
          </text>
          <rect x="206" y="88" width="148" height="44" rx="8" fill="var(--theme-danger-soft)" stroke="var(--theme-danger)" />
          <text x="280" y="107" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-danger)">
            CẤM dùng 很!
          </text>
          <text x="280" y="123" textAnchor="middle" fontSize="11" fill="var(--theme-ink)">
            SAI: 比昨天很冷
          </text>
          <rect x="206" y="142" width="148" height="54" rx="8" fill="var(--theme-success-soft)" />
          <text x="280" y="162" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-success)">
            Đúng: 冷一点儿 / 冷得多
          </text>
          <text x="280" y="182" textAnchor="middle" fontSize="11" fill="var(--theme-ink)">
            Bằng nhau: A 和 B 一样
          </text>

          {/* Card 3: 4 Conjunctions */}
          <rect x="374" y="18" width="168" height="192" rx="14" fill="var(--theme-surface)" stroke="var(--tone-4)" strokeWidth="1.5" />
          <text x="458" y="36" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--tone-4)">
            3. 4 Cặp Liên Từ
          </text>
          {[
            ['因为…所以…', 'Vì … nên …'],
            ['虽然…但是…', 'Tuy … nhưng …'],
            ['先…然后…', 'Trước … rồi …'],
            ['一边…一边…', 'Vừa … vừa …'],
          ].map(([zh, vi], idx) => (
            <g key={zh} transform={`translate(384, ${44 + idx * 41})`}>
              <rect width="148" height="37" rx="8" fill="var(--theme-surface-subtle)" />
              <text x="74" y="14" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-ink)">
                {zh}
              </text>
              <text x="74" y="31" textAnchor="middle" fontSize="11" fill="var(--theme-muted-ink)">
                {vi}
              </text>
            </g>
          ))}
        </g>
      );

    case 'ime-keyboard-flow':
      return (
        <g>
          {[
            { step: '1', title: 'Gõ Pinyin không dấu', body: 'nihao · xuexi', sub: 'Gõ liền cụm cả từ' },
            { step: '2', title: 'Quy tắc phím v → ü', body: 'nv → 女 · lv → 绿', sub: "Dùng ' tách âm: xi'an" },
            { step: '3', title: 'Thanh ứng viên IME', body: '1.你好 2.拟好 3.尼豪', sub: 'Nhìn nhanh mặt chữ' },
            { step: '4', title: 'Chọn phím 1–5 / Space', body: '→ 你好!', sub: 'Không cần gõ dấu thanh' },
          ].map((s, idx) => {
            const x = 18 + idx * 134;
            return (
              <g key={s.step}>
                <rect x={x} y="32" width="122" height="156" rx="14" fill="var(--theme-surface)" stroke={idx === 1 ? 'var(--theme-accent)' : 'var(--theme-border-strong)'} strokeWidth={idx === 1 ? '1.8' : '1.3'} />
                <circle cx={x + 22} cy="54" r="11" fill="var(--theme-accent)" />
                <text x={x + 22} y="58" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-accent-ink)">
                  {s.step}
                </text>
                <text x={x + 61} y="84" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-ink)">
                  {s.title}
                </text>
                <rect x={x + 8} y="98" width="106" height="34" rx="8" fill="var(--theme-surface-subtle)" />
                <text x={x + 61} y="119" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--theme-accent)">
                  {s.body}
                </text>
                <text x={x + 61} y="160" textAnchor="middle" fontSize="10.5" fill="var(--theme-muted-ink)">
                  {s.sub}
                </text>
                {idx < 3 && (
                  <text x={x + 128} y="114" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--theme-accent)">
                    →
                  </text>
                )}
              </g>
            );
          })}
        </g>
      );

    case 'anki-30min-cycle':
    default:
      return (
        <g>
          <text x="280" y="30" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--theme-ink)">
            QUY TRÌNH 30 PHÚT/NGÀY: ANKI + HÁN NGỮ STUDIO (0% TRÙNG LẶP)
          </text>
          {[
            {
              time: '10 PHÚT · ANKI',
              title: '1. Nhớ nghĩa & chữ SRS',
              lines: ['Ôn thẻ đến hạn trên Anki', 'Gặp chữ khó viết / nhầm', '→ Copy ngay chữ đó!'],
              color: 'var(--tone-4)',
            },
            {
              time: '10 PHÚT · STUDIO',
              title: '2. Dán vào Kèm Anki',
              lines: ['Viết bút thuận & chấm %', 'Đo cao độ thanh điệu %', 'Sửa đúng lỗi tại chỗ'],
              color: 'var(--theme-accent)',
            },
            {
              time: '10 PHÚT · STUDIO',
              title: '3. Lộ Trình 30 Ngày',
              lines: ['Học Lý thuyết + Minh họa', 'Làm bài Ngữ pháp / Nghe', 'Đóng triện 印 hoàn thành!'],
              color: 'var(--theme-success)',
            },
          ].map((col, idx) => {
            const x = 18 + idx * 178;
            return (
              <g key={col.title}>
                <rect x={x} y="46" width="168" height="162" rx="14" fill="var(--theme-surface)" stroke={col.color} strokeWidth="1.5" />
                <rect x={x + 12} y="58" width="144" height="22" rx="11" fill="var(--theme-surface-subtle)" />
                <text x={x + 84} y="73" textAnchor="middle" fontSize="11" fontWeight="700" fill={col.color}>
                  {col.time}
                </text>
                <text x={x + 84} y="102" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--theme-ink)">
                  {col.title}
                </text>
                {col.lines.map((ln, li) => (
                  <text key={ln} x={x + 14} y={128 + li * 22} fontSize="11" fill="var(--theme-muted-ink)">
                    • {ln}
                  </text>
                ))}
                {idx < 2 && (
                  <text x={x + 173} y="130" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--theme-muted-ink)">
                    →
                  </text>
                )}
              </g>
            );
          })}
        </g>
      );
  }
}

export const DayVisualDiagram: React.FC<DayVisualDiagramProps> = ({ visualId, caption }) => {
  const title = VISUAL_TITLES[visualId] ?? 'Minh họa trực quan bài học';

  return (
    <figure
      className="rounded-xl border overflow-hidden"
      style={{
        backgroundColor: 'var(--theme-surface-subtle)',
        borderColor: 'var(--theme-border)',
      }}
    >
      <div className="p-2.5 sm:p-3">
        <svg
          viewBox="0 0 560 226"
          className="w-full h-auto block select-none"
          role="img"
          aria-label={title}
        >
          <title>{title}</title>
          {renderDiagramBody(visualId)}
        </svg>
      </div>
      {(caption || title) && (
        <figcaption
          className="px-3 py-2 border-t text-xs leading-snug font-medium"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-muted-ink)',
          }}
        >
          <strong style={{ color: 'var(--theme-ink)' }}>Minh họa: </strong>
          {caption ?? title}
        </figcaption>
      )}
    </figure>
  );
};
