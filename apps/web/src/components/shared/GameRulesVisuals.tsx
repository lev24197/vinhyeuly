import { useId, type ReactNode } from 'react';
import type { GameRulesEntry, RulesDiagramKind } from '../../data/gameRulesTypes';

export interface GameRulesVisualDiagramProps {
  entry: GameRulesEntry;
  accentFrom: string;
  accentTo: string;
  emoji: string;
  gameName: string;
  isDark?: boolean;
  className?: string;
}

function MiniDiagramCard({
  x,
  y,
  rot = 0,
  rank,
  suit,
  red = false,
  highlight = false,
  faceDown = false,
}: {
  x: number;
  y: number;
  rot?: number;
  rank?: string;
  suit?: string;
  red?: boolean;
  highlight?: boolean;
  faceDown?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect
        x="-18"
        y="-26"
        width="36"
        height="52"
        rx="6"
        fill={faceDown ? '#881337' : '#FFFDF9'}
        stroke={highlight ? '#FACC15' : faceDown ? '#FDE68A' : '#CBD5E1'}
        strokeWidth={highlight ? '2.4' : '1.4'}
      />
      {faceDown ? (
        <>
          <rect
            x="-13"
            y="-21"
            width="26"
            height="42"
            rx="4"
            fill="none"
            stroke="#FDE68A"
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          <polygon points="0,-9 6,0 0,9 -6,0" fill="#FDE68A" />
        </>
      ) : (
        <>
          <text
            x="-12"
            y="-11"
            fontSize="11"
            fontWeight="900"
            fill={red ? '#DC2626' : '#0F172A'}
            fontFamily="Be Vietnam Pro, system-ui, sans-serif"
          >
            {rank}
          </text>
          <text
            x="0"
            y="14"
            textAnchor="middle"
            fontSize="20"
            fontWeight="900"
            fill={red ? '#DC2626' : '#0F172A'}
            fontFamily="Be Vietnam Pro, system-ui, sans-serif"
          >
            {suit}
          </text>
        </>
      )}
    </g>
  );
}

function renderDiagramScene(
  kind: RulesDiagramKind,
  accentFrom: string,
  accentTo: string,
): ReactNode {
  switch (kind) {
    case 'monopoly_board':
      return (
        <g>
          {/* Miniature 4-corner Monopoly Vietnam board loop */}
          <rect
            x="24"
            y="22"
            width="196"
            height="146"
            rx="14"
            fill="#ECFDF5"
            stroke="#FDE68A"
            strokeWidth="2.4"
          />
          <rect
            x="54"
            y="48"
            width="136"
            height="94"
            rx="8"
            fill="#065F46"
            fillOpacity="0.16"
            stroke="#059669"
            strokeOpacity="0.4"
            strokeWidth="1.4"
          />
          {/* 4 Corners */}
          <rect x="26" y="138" width="32" height="28" rx="6" fill="#10B981" />
          <text x="42" y="156" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF">
            GO
          </text>
          <rect x="26" y="24" width="32" height="28" rx="6" fill="#F59E0B" />
          <text x="42" y="42" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#1E293B">
            ĐẢO
          </text>
          <rect x="186" y="24" width="32" height="28" rx="6" fill="#0EA5E9" />
          <text x="202" y="42" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FFFFFF">
            NGHỈ
          </text>
          <rect x="186" y="138" width="32" height="28" rx="6" fill="#E11D48" />
          <text x="202" y="156" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FFFFFF">
            TÀU
          </text>
          {/* Color street blocks + houses */}
          {[
            { x: 64, y: 24, c: '#F43F5E', h: 2 },
            { x: 102, y: 24, c: '#F43F5E', h: 3 },
            { x: 140, y: 24, c: '#F97316', h: 1 },
            { x: 64, y: 146, c: '#0EA5E9', h: 0 },
            { x: 102, y: 146, c: '#8B5CF6', h: 1 },
            { x: 140, y: 146, c: '#10B981', h: 2 },
          ].map((s, idx) => (
            <g key={`st-${idx}`}>
              <rect x={s.x} y={s.y} width="32" height="18" rx="4" fill={s.c} />
              {s.h > 0 &&
                Array.from({ length: s.h }).map((_, hi) => (
                  <rect
                    key={`h-${hi}`}
                    x={s.x + 4 + hi * 9}
                    y={s.y + 4}
                    width="6"
                    height="6"
                    rx="1.5"
                    fill="#FEF08A"
                  />
                ))}
            </g>
          ))}
          {/* Curved loop arrow in board center */}
          <path
            d="M84 116 C74 88 94 64 126 66 C154 68 168 88 158 114"
            fill="none"
            stroke="#047857"
            strokeWidth="3"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          <polygon points="154,119 166,115 157,106" fill="#047857" />
          <text x="122" y="99" textAnchor="middle" fontSize="11" fontWeight="900" fill="#064E3B">
            +200 Xu
          </text>
          {/* Right panel: 2 Dice + Buy/Build pill */}
          <g transform="translate(248 44)">
            <rect x="0" y="0" width="40" height="40" rx="9" fill="#FFFFFF" stroke="#FDE68A" strokeWidth="2" />
            <circle cx="12" cy="12" r="3.2" fill="#E11D48" />
            <circle cx="28" cy="12" r="3.2" fill="#E11D48" />
            <circle cx="12" cy="28" r="3.2" fill="#E11D48" />
            <circle cx="28" cy="28" r="3.2" fill="#E11D48" />
          </g>
          <g transform="translate(296 54) rotate(8)">
            <rect x="0" y="0" width="38" height="38" rx="9" fill="#FFFDF9" stroke="#F59E0B" strokeWidth="2" />
            <circle cx="11" cy="11" r="3" fill="#0F172A" />
            <circle cx="27" cy="11" r="3" fill="#0F172A" />
            <circle cx="19" cy="19" r="3" fill="#E11D48" />
            <circle cx="11" cy="27" r="3" fill="#0F172A" />
            <circle cx="27" cy="27" r="3" fill="#0F172A" />
          </g>
          <rect x="240" y="110" width="102" height="24" rx="12" fill="#10B981" />
          <text x="291" y="126" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
            MUA ĐẤT · XÂY NHÀ
          </text>
          <rect x="240" y="140" width="102" height="22" rx="11" fill="#F59E0B" />
          <text x="291" y="155" textAnchor="middle" fontSize="10" fontWeight="900" fill="#1E293B">
            THU TIỀN THUÊ
          </text>
        </g>
      );

    case 'card_shed':
      return (
        <g>
          {/* Felt arc */}
          <ellipse cx="180" cy="110" rx="154" ry="72" fill="#064E3B" fillOpacity="0.45" stroke="#FDE68A" strokeOpacity="0.45" strokeWidth="1.6" />
          {/* Opponent's weaker combo on left */}
          <MiniDiagramCard x={72} y={76} rot={-10} rank="6" suit="♣" />
          <MiniDiagramCard x={98} y={78} rot={6} rank="6" suit="♠" />
          <rect x="44" y="118" width="84" height="20" rx="10" fill="#1E293B" fillOpacity="0.85" />
          <text x="86" y="131.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#E2E8F0">
            BÀI TRƯỚC
          </text>
          {/* Bold beat arrow */}
          <path d="M134 80 L196 80" stroke="#FACC15" strokeWidth="4" strokeLinecap="round" />
          <polygon points="206,80 192,71 192,89" fill="#FACC15" />
          <rect x="137" y="54" width="60" height="19" rx="9.5" fill="#FACC15" />
          <text x="167" y="67" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#1E293B">
            ĐÈ / CHẶT!
          </text>
          {/* Winning stronger combo on right */}
          <MiniDiagramCard x={244} y={74} rot={-8} rank="2" suit="♦" red highlight />
          <MiniDiagramCard x={274} y={76} rot={8} rank="2" suit="♥" red highlight />
          <rect x="210" y="118" width="98" height="22" rx="11" fill="#10B981" />
          <text x="259" y="132.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF">
            HẾT BÀI = THẮNG!
          </text>
          {/* Bottom progress flow */}
          <rect x="78" y="152" width="204" height="22" rx="11" fill="#0F172A" fillOpacity="0.6" stroke="#FFFFFF" strokeOpacity="0.25" />
          <text x="180" y="166.5" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FEF08A">
            CHỌN BỘ LỚN HƠN → ĐÁNH → 0 LÁ TRÊN TAY
          </text>
        </g>
      );

    case 'card_meld':
      return (
        <g>
          {/* Draw deck + discard arrow */}
          <MiniDiagramCard x={56} y={70} rot={-4} faceDown />
          <text x="56" y="112" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FEF08A">
            RÚT NỌC
          </text>
          <path d="M84 70 L118 70" stroke="#34D399" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="126,70 114,63 114,77" fill="#34D399" />
          {/* Highlighted Meld Group 1 (Run) */}
          <rect x="132" y="34" width="102" height="74" rx="12" fill="#0F172A" fillOpacity="0.45" stroke="#FACC15" strokeWidth="2" />
          <MiniDiagramCard x={156} y={71} rot={-6} rank="7" suit="♦" red />
          <MiniDiagramCard x={183} y={69} rot={0} rank="8" suit="♦" red highlight />
          <MiniDiagramCard x={210} y={71} rot={6} rank="9" suit="♦" red />
          <rect x="148" y="114" width="70" height="19" rx="9.5" fill="#FACC15" />
          <text x="183" y="127" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#1E293B">
            SẢNH / PHỎM
          </text>
          {/* Highlighted Meld Group 2 (Set) */}
          <rect x="246" y="34" width="96" height="74" rx="12" fill="#0F172A" fillOpacity="0.45" stroke="#38BDF8" strokeWidth="2" />
          <MiniDiagramCard x={270} y={71} rot={-6} rank="Q" suit="♠" />
          <MiniDiagramCard x={294} y={69} rot={0} rank="Q" suit="♥" red highlight />
          <MiniDiagramCard x={318} y={71} rot={6} rank="Q" suit="♣" />
          <rect x="260" y="114" width="68" height="19" rx="9.5" fill="#38BDF8" />
          <text x="294" y="127" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#0F172A">
            BỘ BA / SÁP
          </text>
          <rect x="52" y="148" width="256" height="24" rx="12" fill="#10B981" fillOpacity="0.92" />
          <text x="180" y="163.5" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
            GHÉP BỘ MẠNH · GIẢM BÀI RÁC → HẠ BÀI / Ù!
          </text>
        </g>
      );

    case 'card_21_bet':
      return (
        <g>
          {/* Green casino betting felt */}
          <ellipse cx="180" cy="96" rx="156" ry="74" fill="#065F46" fillOpacity="0.55" stroke="#FDE68A" strokeWidth="2" />
          {/* Player hand */}
          <MiniDiagramCard x={92} y={74} rot={-8} rank="A" suit="♥" red highlight />
          <MiniDiagramCard x={126} y={76} rot={8} rank="K" suit="♠" highlight />
          <rect x="64" y="114" width="92" height="22" rx="11" fill="#FACC15" />
          <text x="110" y="128.5" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#1E293B">
            21 · CỰC MẠNH!
          </text>
          {/* Chip stack center */}
          <g transform="translate(198 84)">
            <ellipse cx="0" cy="18" rx="22" ry="9" fill="#B45309" stroke="#FEF08A" strokeWidth="1.5" />
            <ellipse cx="0" cy="11" rx="22" ry="9" fill="#DC2626" stroke="#FEF08A" strokeWidth="1.5" />
            <ellipse cx="0" cy="4" rx="22" ry="9" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.8" />
            <text x="0" y="8" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#1E293B">
              XU
            </text>
          </g>
          {/* Action buttons visualization on right */}
          <rect x="242" y="42" width="84" height="26" rx="13" fill="#10B981" />
          <text x="284" y="59" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
            RÚT / TỐ +
          </text>
          <rect x="242" y="76" width="84" height="26" rx="13" fill="#3B82F6" />
          <text x="284" y="93" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
            DẰN / THEO
          </text>
          <rect x="242" y="110" width="84" height="26" rx="13" fill="#E11D48" />
          <text x="284" y="127" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
            ÚP / TẤT TAY
          </text>
          <text x="180" y="160" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FEF08A">
            ĐẶT CƯỢC → RÚT HOẶC TỐ → SO ĐIỂM ĂN POT!
          </text>
        </g>
      );

    case 'card_trick_solitaire':
      return (
        <g>
          {/* Left: Trick clash arena */}
          <rect x="22" y="24" width="160" height="142" rx="16" fill="#0F172A" fillOpacity="0.4" stroke="#FDE68A" strokeOpacity="0.5" strokeWidth="1.6" />
          <MiniDiagramCard x={68} y={76} rot={-12} rank="9" suit="♠" />
          <MiniDiagramCard x={136} y={76} rot={12} rank="A" suit="♠" highlight />
          <path d="M90 76 L112 76" stroke="#FACC15" strokeWidth="3" />
          <polygon points="118,76 108,70 108,82" fill="#FACC15" />
          <rect x="44" y="122" width="116" height="24" rx="12" fill="#10B981" />
          <text x="102" y="137.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF">
            THEO CHẤT · LÁ TO ĂN!
          </text>
          {/* Right: 4 suit foundation stacks */}
          <rect x="196" y="24" width="142" height="142" rx="16" fill="#0F172A" fillOpacity="0.4" stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1.6" />
          {[
            { x: 222, s: '♠', c: '#E2E8F0' },
            { x: 252, s: '♥', c: '#FB7185' },
            { x: 282, s: '♦', c: '#FBBF24' },
            { x: 312, s: '♣', c: '#34D399' },
          ].map((st, idx) => (
            <g key={`f-${idx}`}>
              <rect x={st.x - 12} y="42" width="24" height="36" rx="5" fill="#1E293B" stroke={st.c} strokeWidth="1.5" />
              <text x={st.x} y="65" textAnchor="middle" fontSize="15" fontWeight="900" fill={st.c}>
                {st.s}
              </text>
              <rect x={st.x - 12} y="88" width="24" height="12" rx="3" fill={st.c} fillOpacity="0.35" />
              <rect x={st.x - 12} y="104" width="24" height="12" rx="3" fill={st.c} fillOpacity="0.65" />
            </g>
          ))}
          <text x="267" y="144" textAnchor="middle" fontSize="9.8" fontWeight="900" fill="#FEF08A">
            XẾP CHẤT / GHI ĐIỂM VÒNG
          </text>
        </g>
      );

    case 'board_line_connect':
      return (
        <g>
          {/* Clean 5x5 tactical board */}
          <rect x="46" y="20" width="160" height="150" rx="14" fill="#FFFDF9" stroke="#FDE68A" strokeWidth="2.4" />
          {[0, 1, 2, 3, 4].map((r) =>
            [0, 1, 2, 3, 4].map((c) => (
              <rect
                key={`g-${r}-${c}`}
                x={56 + c * 28}
                y={28 + r * 27}
                width="24"
                height="23"
                rx="4"
                fill="#F1F5F9"
                stroke="#CBD5E1"
                strokeWidth="1"
              />
            )),
          )}
          {/* Winning diagonal line */}
          <line x1="68" y1="40" x2="180" y2="148" stroke="#FACC15" strokeWidth="6" strokeLinecap="round" strokeOpacity="0.85" />
          {/* Player A tokens along diagonal */}
          {[0, 1, 2, 3, 4].map((i) => (
            <circle
              key={`w-${i}`}
              cx={68 + i * 28}
              cy={40 + i * 27}
              r="8.5"
              fill="#E11D48"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          ))}
          {/* Opponent tokens */}
          {[
            [1, 0],
            [2, 0],
            [0, 2],
            [3, 1],
          ].map(([c, r], idx) => (
            <circle
              key={`o-${idx}`}
              cx={68 + c * 28}
              cy={40 + r * 27}
              r="8"
              fill="#0284C7"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          ))}
          {/* Right legend callout */}
          <rect x="224" y="34" width="114" height="44" rx="12" fill="#0F172A" fillOpacity="0.65" stroke="#FACC15" strokeWidth="1.8" />
          <text x="281" y="54" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FEF08A">
            NỐI CHUỖI THẮNG!
          </text>
          <text x="281" y="70" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#E2E8F0">
            Ngang · Dọc · Chéo
          </text>
          <rect x="224" y="92" width="114" height="62" rx="12" fill="#0F172A" fillOpacity="0.55" stroke="#FFFFFF" strokeOpacity="0.28" />
          <circle cx="244" cy="112" r="7" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.6" />
          <text x="258" y="116" fontSize="10" fontWeight="800" fill="#FFFFFF">
            Quân của bạn
          </text>
          <circle cx="244" cy="136" r="7" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.6" />
          <text x="258" y="140" fontSize="10" fontWeight="800" fill="#FFFFFF">
            Chặn đối thủ
          </text>
        </g>
      );

    case 'board_chess_tactics':
      return (
        <g>
          {/* Checkered tactical board */}
          <rect x="30" y="20" width="168" height="150" rx="14" fill="#78350F" stroke="#FDE68A" strokeWidth="2.4" />
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <rect
                key={`ch-${r}-${c}`}
                x={40 + c * 37}
                y={28 + r * 33}
                width="37"
                height="33"
                fill={(r + c) % 2 === 0 ? '#FEF3C7' : '#B45309'}
              />
            )),
          )}
          {/* Legal move green rings */}
          <circle cx="132" cy="77" r="9" fill="#10B981" fillOpacity="0.45" stroke="#10B981" strokeWidth="2.5" />
          <circle cx="169" cy="44" r="10" fill="#EF4444" fillOpacity="0.35" stroke="#EF4444" strokeWidth="2.5" />
          {/* Curved tactical move arrow */}
          <path d="M58 144 Q98 112 132 77" fill="none" stroke="#10B981" strokeWidth="3.5" strokeDasharray="5 4" />
          <path d="M132 77 L164 49" fill="none" stroke="#FACC15" strokeWidth="3.5" />
          <polygon points="168,45 156,47 164,56" fill="#FACC15" />
          {/* Player piece (crown) */}
          <circle cx="58" cy="144" r="13" fill="#FFFDF9" stroke="#1E293B" strokeWidth="2.2" />
          <path d="M51 148 L53 139 L58 143 L63 139 L65 148 Z" fill="#F59E0B" />
          {/* Opponent target piece */}
          <circle cx="169" cy="44" r="13" fill="#1E293B" stroke="#FDE68A" strokeWidth="2" />
          <path d="M162 48 L164 39 L169 43 L174 39 L176 48 Z" fill="#F43F5E" />
          {/* Right tactical callout cards */}
          <rect x="214" y="30" width="124" height="36" rx="11" fill="#10B981" />
          <text x="276" y="47" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
            CHẠM QUÂN → Ô XANH
          </text>
          <text x="276" y="60" textAnchor="middle" fontSize="9" fontWeight="700" fill="#ECFDF5">
            Tự gợi ý nước hợp lệ
          </text>
          <rect x="214" y="78" width="124" height="36" rx="11" fill="#E11D48" />
          <text x="276" y="95" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
            ĂN QUÂN &amp; CHIẾU BÍ!
          </text>
          <text x="276" y="108" textAnchor="middle" fontSize="9" fontWeight="700" fill="#FFE4E6">
            Kiểm soát trung tâm
          </text>
          <rect x="214" y="126" width="124" height="32" rx="11" fill="#0F172A" fillOpacity="0.65" stroke="#FDE68A" strokeWidth="1.5" />
          <text x="276" y="146" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FEF08A">
            CHIẾN THUẬT THEO LƯỢT
          </text>
        </g>
      );

    case 'board_puzzle_grid':
      return (
        <g>
          {/* Clean 4x4 logic puzzle board */}
          <rect x="28" y="22" width="176" height="146" rx="14" fill="#0F172A" fillOpacity="0.7" stroke="#38BDF8" strokeWidth="2" />
          {[
            ['2', '4', '★', '1'],
            ['1', '★', '3', '2'],
            ['4', '2', '1', '★'],
            ['★', '1', '2', '4'],
          ].map((row, r) =>
            row.map((val, c) => {
              const isMatch = (r === 0 && c === 2) || (r === 1 && c === 1);
              return (
                <g key={`pz-${r}-${c}`}>
                  <rect
                    x={38 + c * 40}
                    y={32 + r * 32}
                    width="34"
                    height="27"
                    rx="6"
                    fill={isMatch ? '#FACC15' : val === '★' ? '#0EA5E9' : '#1E293B'}
                    stroke={isMatch ? '#FFFFFF' : '#475569'}
                    strokeWidth={isMatch ? '2' : '1.2'}
                  />
                  <text
                    x={55 + c * 40}
                    y={50 + r * 32}
                    textAnchor="middle"
                    fontSize="13"
                    fontWeight="900"
                    fill={isMatch ? '#0F172A' : '#F8FAFC'}
                  >
                    {val}
                  </text>
                </g>
              );
            }),
          )}
          {/* L-shaped connection arrow between matching tiles */}
          <path d="M135 45 L95 45 L95 77" fill="none" stroke="#34D399" strokeWidth="3" strokeDasharray="4 3" />
          {/* Right instruction pills */}
          <rect x="220" y="34" width="120" height="34" rx="11" fill="#FACC15" />
          <text x="280" y="55" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#0F172A">
            ĐỌC GỢI Ý / GHÉP Ô
          </text>
          <rect x="220" y="80" width="120" height="34" rx="11" fill="#10B981" />
          <text x="280" y="101" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
            SUY LUẬN CHÍNH XÁC
          </text>
          <rect x="220" y="126" width="120" height="34" rx="11" fill="#6366F1" />
          <text x="280" y="147" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
            GIẢI NHANH HƠN ĐỐI THỦ
          </text>
        </g>
      );

    case 'folk_dice_bet':
      return (
        <g>
          {/* Red-gold festive Tet mat */}
          <rect x="20" y="20" width="320" height="150" rx="18" fill="#7F1D1D" fillOpacity="0.65" stroke="#FDE047" strokeWidth="2.2" />
          {/* 3 Beveled dice on top */}
          {[
            { x: 100, rot: -10, dots: 3 },
            { x: 180, rot: 4, dots: 5 },
            { x: 260, rot: 12, dots: 6 },
          ].map((d, idx) => (
            <g key={`fd-${idx}`} transform={`translate(${d.x} 64) rotate(${d.rot})`}>
              <rect x="-22" y="-22" width="44" height="44" rx="10" fill="#FFFDF9" stroke="#FACC15" strokeWidth="2.2" />
              <circle cx="-10" cy="-10" r="3.4" fill="#DC2626" />
              <circle cx="10" cy="10" r="3.4" fill="#DC2626" />
              {d.dots >= 3 && <circle cx="0" cy="0" r="3.6" fill="#DC2626" />}
              {d.dots >= 5 && (
                <>
                  <circle cx="10" cy="-10" r="3.4" fill="#18181B" />
                  <circle cx="-10" cy="10" r="3.4" fill="#18181B" />
                </>
              )}
              {d.dots === 6 && (
                <>
                  <circle cx="-10" cy="0" r="3.2" fill="#18181B" />
                  <circle cx="10" cy="0" r="3.2" fill="#18181B" />
                </>
              )}
            </g>
          ))}
          {/* 3 Betting door tiles */}
          {[
            { x: 38, label: 'ĐẶT CỬA ×1', bg: '#B91C1C' },
            { x: 134, label: 'TRÚNG ĐÔI ×2', bg: '#D97706' },
            { x: 230, label: 'NỔ BA ×3!', bg: '#059669' },
          ].map((door, idx) => (
            <g key={`dr-${idx}`}>
              <rect x={door.x} y="108" width="90" height="44" rx="10" fill={door.bg} stroke="#FEF08A" strokeWidth="1.8" />
              <text x={door.x + 45} y="134" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
                {door.label}
              </text>
            </g>
          ))}
        </g>
      );

    case 'folk_path_stones':
      return (
        <g>
          {/* Winding colorful stone/board path */}
          <rect x="20" y="20" width="320" height="150" rx="18" fill="#0F172A" fillOpacity="0.4" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="2" />
          {/* 6 Linked Stone Pits / Board Cells */}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const cx = 56 + i * 50;
            const cy = i % 2 === 0 ? 114 : 74;
            return (
              <g key={`fp-${i}`}>
                {i < 5 && (
                  <line
                    x1={cx}
                    y1={cy}
                    x2={cx + 50}
                    y2={i % 2 === 0 ? 74 : 114}
                    stroke="#FDE68A"
                    strokeWidth="3.5"
                    strokeDasharray="6 4"
                  />
                )}
                <circle cx={cx} cy={cy} r="20" fill={i === 5 ? '#FACC15' : '#FFFDF9'} stroke={i === 5 ? '#FFFFFF' : '#F59E0B'} strokeWidth="2.5" />
                <text x={cx} y={cy + 4.5} textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#1E293B">
                  {i === 5 ? 'ĐÍCH' : i + 1}
                </text>
              </g>
            );
          })}
          {/* Shortcut ladder arc */}
          <path d="M106 60 Q180 20 256 60" fill="none" stroke="#34D399" strokeWidth="3.5" />
          <polygon points="262,63 250,64 256,52" fill="#34D399" />
          <rect x="128" y="24" width="104" height="20" rx="10" fill="#10B981" />
          <text x="180" y="37.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF">
            BỨT TỐC / ĂN QUÂN!
          </text>
          <text x="180" y="156" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FEF08A">
            DI CHUYỂN THEO LƯỢT → TÍCH ĐIỂM HOẶC VỀ ĐÍCH SỚM!
          </text>
        </g>
      );

    case 'arcade_paddle_goal':
      return (
        <g>
          {/* Neon arena rink */}
          <rect x="22" y="24" width="316" height="142" rx="18" fill="#0F172A" fillOpacity="0.82" stroke="#38BDF8" strokeWidth="2.5" />
          {/* Center line + circle */}
          <line x1="180" y1="24" x2="180" y2="166" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="2" strokeDasharray="6 5" />
          <circle cx="180" cy="95" r="26" fill="none" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="2" />
          {/* Goal zones */}
          <rect x="22" y="62" width="12" height="66" rx="4" fill="#F43F5E" fillOpacity="0.55" />
          <rect x="326" y="62" width="12" height="66" rx="4" fill="#10B981" fillOpacity="0.65" />
          {/* Left & Right paddles */}
          <rect x="50" y="68" width="12" height="54" rx="6" fill="#FB7185" stroke="#FFFFFF" strokeWidth="2" />
          <rect x="298" y="44" width="12" height="54" rx="6" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2" />
          {/* Zig-zag puck trajectory into goal */}
          <path d="M68 95 L186 38 L314 114" fill="none" stroke="#FACC15" strokeWidth="3.2" strokeDasharray="6 4" />
          <polygon points="324,119 310,120 316,108" fill="#FACC15" />
          <circle cx="186" cy="38" r="9" fill="#FACC15" stroke="#FFFFFF" strokeWidth="2" />
          {/* Labels */}
          <rect x="38" y="136" width="84" height="20" rx="10" fill="#E11D48" />
          <text x="80" y="149.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF">
            KÉO ĐỠ BÓNG
          </text>
          <rect x="226" y="136" width="96" height="20" rx="10" fill="#10B981" />
          <text x="274" y="149.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF">
            GHI BÀN THẮNG!
          </text>
        </g>
      );

    case 'arcade_aim_physics':
      return (
        <g>
          {/* Physics trajectory stage */}
          <rect x="22" y="20" width="316" height="150" rx="18" fill="#0F172A" fillOpacity="0.62" stroke="#FDE68A" strokeOpacity="0.5" strokeWidth="2" />
          {/* Launch origin */}
          <circle cx="64" cy="134" r="14" fill={accentFrom} stroke="#FFFFFF" strokeWidth="2.4" />
          <line x1="64" y1="134" x2="38" y2="152" stroke="#FACC15" strokeWidth="3.5" strokeLinecap="round" />
          <text x="64" y="162" textAnchor="middle" fontSize="9" fontWeight="900" fill="#FEF08A">
            KÉO NGẮM
          </text>
          {/* Dotted parabolic arc */}
          <path d="M74 124 Q172 20 272 86" fill="none" stroke="#FACC15" strokeWidth="3.5" strokeDasharray="6 5" />
          <polygon points="278,90 264,90 272,78" fill="#FACC15" />
          {/* Bullseye target on right */}
          <circle cx="288" cy="96" r="32" fill="#E11D48" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="288" cy="96" r="21" fill="#FFFDF9" />
          <circle cx="288" cy="96" r="11" fill="#FACC15" />
          <text x="288" y="146" textAnchor="middle" fontSize="10" fontWeight="900" fill="#34D399">
            TRÚNG TÂM +100!
          </text>
          {/* Power gauge */}
          <rect x="116" y="132" width="112" height="16" rx="8" fill="#1E293B" stroke="#FFFFFF" strokeOpacity="0.35" />
          <rect x="118" y="134" width="80" height="12" rx="6" fill="#10B981" />
          <text x="172" y="126" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#E2E8F0">
            CANH GÓC &amp; LỰC BẮN
          </text>
        </g>
      );

    case 'arcade_action_lane':
      return (
        <g>
          {/* 3-lane action arena */}
          <rect x="22" y="20" width="316" height="150" rx="18" fill="#0F172A" fillOpacity="0.72" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="2" />
          {/* Lane dividers */}
          <line x1="26" y1="70" x2="334" y2="70" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.6" strokeDasharray="7 5" />
          <line x1="26" y1="120" x2="334" y2="120" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.6" strokeDasharray="7 5" />
          {/* Player runner */}
          <circle cx="74" cy="95" r="16" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.4" />
          <polygon points="71,88 83,95 71,102" fill="#FFFFFF" />
          {/* Action hop/dodge path */}
          <path d="M92 95 Q138 38 188 45 Q234 52 272 95" fill="none" stroke="#FACC15" strokeWidth="3.2" strokeDasharray="5 4" />
          {/* Red hazard block in middle lane */}
          <rect x="148" y="80" width="36" height="30" rx="8" fill="#E11D48" stroke="#FDA4AF" strokeWidth="2" />
          <text x="166" y="99" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFFFFF">
            NÉ!
          </text>
          {/* Star / Combo pickup on top lane */}
          <circle cx="192" cy="45" r="14" fill="#FACC15" stroke="#FFFFFF" strokeWidth="2" />
          <text x="192" y="49.5" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1E293B">
            ×3
          </text>
          {/* Touch tap ripple on right */}
          <circle cx="290" cy="95" r="24" fill="#38BDF8" fillOpacity="0.2" stroke="#38BDF8" strokeWidth="1.8" />
          <circle cx="290" cy="95" r="14" fill="#38BDF8" fillOpacity="0.45" />
          <text x="290" y="99" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF">
            CHẠM!
          </text>
          <text x="180" y="152" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FEF08A">
            PHẢN XẠ NHANH · NÉ CHƯỚNG NGẠI · ĂN COMBO!
          </text>
        </g>
      );

    case 'couple_word_chain':
      return (
        <g>
          {/* Word chain cards */}
          <rect x="20" y="22" width="320" height="146" rx="18" fill="#0F172A" fillOpacity="0.45" stroke="#FDE68A" strokeOpacity="0.5" strokeWidth="1.8" />
          {/* Word Tile 1 */}
          <rect x="34" y="54" width="90" height="44" rx="12" fill="#FFFDF9" stroke="#F43F5E" strokeWidth="2" />
          <text x="59" y="81" textAnchor="middle" fontSize="11" fontWeight="800" fill="#475569">
            HẠNH
          </text>
          <rect x="81" y="61" width="38" height="30" rx="7" fill="#F43F5E" />
          <text x="100" y="80" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFFFFF">
            PHÚC
          </text>
          {/* Arrow 1 */}
          <path d="M128 76 L146 76" stroke="#FACC15" strokeWidth="3.2" />
          <polygon points="151,76 142,70 142,82" fill="#FACC15" />
          {/* Word Tile 2 */}
          <rect x="154" y="54" width="92" height="44" rx="12" fill="#FFFDF9" stroke="#10B981" strokeWidth="2" />
          <rect x="159" y="61" width="38" height="30" rx="7" fill="#F43F5E" />
          <text x="178" y="80" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFFFFF">
            PHÚC
          </text>
          <rect x="201" y="61" width="40" height="30" rx="7" fill="#10B981" />
          <text x="221" y="80" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFFFFF">
            HẬU
          </text>
          {/* Arrow 2 */}
          <path d="M250 76 L268 76" stroke="#FACC15" strokeWidth="3.2" />
          <polygon points="273,76 264,70 264,82" fill="#FACC15" />
          {/* Next slot */}
          <rect x="276" y="54" width="52" height="44" rx="12" fill="#10B981" stroke="#FEF08A" strokeWidth="2" />
          <text x="302" y="81" textAnchor="middle" fontSize="12" fontWeight="900" fill="#FFFFFF">
            HẬU?
          </text>
          {/* Bottom progress bar */}
          <rect x="52" y="122" width="256" height="26" rx="13" fill="#1E293B" stroke="#FACC15" strokeWidth="1.5" />
          <text x="180" y="139" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FEF08A">
            GHÉP CHỮ / ĐOÁN TỪ CHUẨN → GIỮ CHUỖI COMBO!
          </text>
        </g>
      );

    case 'couple_draw_guess':
      return (
        <g>
          {/* Left: Artist Drawing Canvas */}
          <rect x="24" y="22" width="164" height="146" rx="16" fill="#FFFDF9" stroke="#F59E0B" strokeWidth="2.4" />
          {/* Cute drawn heart + sun doodle */}
          <path
            d="M106 116 C82 96 80 72 95 66 C102 63 105 69 106 73 C107 69 110 63 117 66 C132 72 130 96 106 116 Z"
            fill="#FB7185"
            stroke="#E11D48"
            strokeWidth="2.5"
          />
          <circle cx="56" cy="48" r="11" fill="#FACC15" />
          {/* Color swatches */}
          {['#E11D48', '#F59E0B', '#10B981', '#0EA5E9', '#1E293B'].map((c, idx) => (
            <circle key={`sw-${idx}`} cx={48 + idx * 24} cy="146" r="7.5" fill={c} stroke="#CBD5E1" strokeWidth="1.4" />
          ))}
          {/* Arrow from canvas to guess bubble */}
          <path d="M194 92 L220 92" stroke="#FACC15" strokeWidth="3.5" />
          <polygon points="227,92 216,85 216,99" fill="#FACC15" />
          {/* Right: Partner Guess Chat Bubbles */}
          <rect x="230" y="34" width="108" height="36" rx="12" fill="#1E293B" stroke="#FFFFFF" strokeOpacity="0.3" />
          <text x="284" y="56" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#E2E8F0">
            &ldquo;Trái tim?&rdquo;
          </text>
          <rect x="230" y="82" width="108" height="44" rx="12" fill="#10B981" stroke="#FEF08A" strokeWidth="2" />
          <text x="284" y="102" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFFFFF">
            CHÍNH XÁC! ✓
          </text>
          <text x="284" y="117" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#FEF08A">
            +100đ Cả Hai!
          </text>
          <text x="284" y="152" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FEF08A">
            VẼ NHANH · ĐOÁN CHUẨN
          </text>
        </g>
      );

    case 'couple_romance_choice':
    default:
      return (
        <g>
          {/* Romantic starry dual-choice stage */}
          <rect x="20" y="20" width="320" height="150" rx="18" fill="#0F172A" fillOpacity="0.45" stroke="#F9A8D4" strokeOpacity="0.6" strokeWidth="2" />
          {/* Choice Card A */}
          <rect x="34" y="38" width="114" height="84" rx="14" fill={accentFrom} stroke="#FEF08A" strokeWidth="2.2" />
          <text x="91" y="72" textAnchor="middle" fontSize="18" fontWeight="900" fill="#FFFFFF">
            A ♥
          </text>
          <text x="91" y="96" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FEF08A">
            LỰA CHỌN 1
          </text>
          {/* Choice Card B */}
          <rect x="212" y="38" width="114" height="84" rx="14" fill={accentTo} stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2" />
          <text x="269" y="72" textAnchor="middle" fontSize="18" fontWeight="900" fill="#FFFFFF">
            B ★
          </text>
          <text x="269" y="96" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF">
            LỰA CHỌN 2
          </text>
          {/* Center glowing harmony heart */}
          <circle cx="180" cy="80" r="24" fill="#FFFDF9" stroke="#FACC15" strokeWidth="2.5" />
          <path
            d="M180 94 C166 83 165 69 174 66 C178 65 179.5 68 180 70 C180.5 68 182 65 186 66 C195 69 194 83 180 94 Z"
            fill="#E11D48"
          />
          {/* Harmony bar below */}
          <rect x="52" y="136" width="256" height="22" rx="11" fill="#1E293B" stroke="#FACC15" strokeWidth="1.5" />
          <rect x="54" y="138" width="212" height="18" rx="9" fill="#EC4899" />
          <text x="180" y="150.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF">
            TÂM ĐẦU Ý HỢP · CÙNG TRẢ LỜI &amp; GHI ĐIỂM!
          </text>
        </g>
      );
  }
}

export function GameRulesVisualDiagram({
  entry,
  accentFrom,
  accentTo,
  emoji,
  gameName,
  isDark = false,
  className = '',
}: GameRulesVisualDiagramProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      data-rules-diagram-kind={entry.diagramKind}
      className={`rounded-2xl border overflow-hidden shadow-xs ${
        isDark
          ? 'bg-[#17112B] border-violet-400/35'
          : 'bg-white border-rose-200/90'
      } ${className}`}
    >
      {/* Compact Non-Overlapping Diagram Header Bar */}
      <div
        className={`px-2.5 py-1.5 border-b flex items-center justify-between gap-2 ${
          isDark
            ? 'bg-[#21183A] border-violet-400/30 text-amber-200'
            : 'bg-[#FFF5EE] border-rose-200/80 text-rose-800'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[10.5px] font-black uppercase tracking-wider min-w-0">
          <span aria-hidden="true">{emoji}</span>
          <span>Sơ Đồ Cách Chơi</span>
        </span>
        <span
          className={`text-[10px] font-extrabold shrink-0 ${
            isDark ? 'text-violet-200/90' : 'text-slate-600'
          }`}
        >
          {gameName}
        </span>
      </div>

      {/* Annotated Vector Gameplay Diagram */}
      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 360 190"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`Sơ đồ minh họa cách chơi ${gameName}: ${entry.visualCaption}`}
          className="block w-full h-auto"
        >
          <defs>
            <linearGradient id={`rbg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={accentFrom} />
              <stop offset="100%" stopColor={accentTo} />
            </linearGradient>
            <radialGradient id={`rglow-${uid}`} cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0.32" />
            </radialGradient>
          </defs>

          <rect width="360" height="190" fill={`url(#rbg-${uid})`} />
          <rect width="360" height="190" fill={`url(#rglow-${uid})`} />
          {renderDiagramScene(entry.diagramKind, accentFrom, accentTo)}
        </svg>
      </div>

      {/* Caption + 3 Full-Text Non-Truncated Visual Callouts */}
      <div className="p-2.5 sm:p-3 space-y-2">
        <p
          className={`text-[11px] sm:text-xs font-bold leading-snug ${
            isDark ? 'text-violet-100' : 'text-slate-700'
          }`}
        >
          {entry.visualCaption}
        </p>

        <div className="space-y-1.5" data-rules-visual-callouts="true">
          {entry.visualCallouts.map((callout, idx) => (
            <div
              key={`${callout.badge}-${idx}`}
              className={`rounded-xl border px-2.5 py-1.5 flex items-start gap-2 min-w-0 ${
                isDark
                  ? 'bg-[#231B3D] border-violet-400/35 text-[#F8F4FF]'
                  : 'bg-[#FFF8F3] border-rose-200/80 text-[#2D1B2E]'
              }`}
            >
              <span
                style={{
                  backgroundImage: `linear-gradient(135deg, ${accentFrom}, ${accentTo})`,
                }}
                className="w-4 h-4 mt-0.5 rounded-full text-[9.5px] font-black text-white inline-flex items-center justify-center shrink-0"
              >
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1 text-[10.5px] sm:text-[11px] leading-snug">
                <span className="font-black">{callout.badge}: </span>
                <span
                  className={`font-semibold ${
                    isDark ? 'text-violet-100/90' : 'text-slate-700'
                  }`}
                >
                  {callout.caption}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
