import { useId } from 'react';
import type { ReactNode } from 'react';

export interface GameCoverArtProps {
  gameId: string;
  className?: string;
  accentFrom?: string;
  accentTo?: string;
}

interface CoverPalette {
  from: string;
  via: string;
  to: string;
  glow: string;
}

const COVER_PALETTES: Record<string, CoverPalette> = {
  monopoly: { from: '#FF6B8B', via: '#FB7185', to: '#F97316', glow: '#FEF08A' },
  caro: { from: '#7E22CE', via: '#A855F7', to: '#EC4899', glow: '#FBCFE8' },
  tienlen: { from: '#065F46', via: '#059669', to: '#10B981', glow: '#FDE68A' },
  ludo: { from: '#0369A1', via: '#0284C7', to: '#2563EB', glow: '#BAE6FD' },
  drawguess: { from: '#D97706', via: '#F59E0B', to: '#EF4444', glow: '#FEF3C7' },
  lieng: { from: '#7F1D1D', via: '#DC2626', to: '#EA580C', glow: '#FDE047' },
  phom: { from: '#312E81', via: '#4F46E5', to: '#7C3AED', glow: '#C4B5FD' },
  xidach: { from: '#4C0519', via: '#9F1239', to: '#E11D48', glow: '#FDE68A' },
  uno: { from: '#BE123C', via: '#EA580C', to: '#EAB308', glow: '#FEF08A' },
  battleship: { from: '#082F49', via: '#0369A1', to: '#1D4ED8', glow: '#38BDF8' },
  couplequiz: { from: '#BE185D', via: '#EC4899', to: '#F43F5E', glow: '#FBCFE8' },
  memory: { from: '#4C1D95', via: '#7C3AED', to: '#0891B2', glow: '#A5F3FC' },
  connect4: { from: '#9F1239', via: '#E11D48', to: '#D97706', glow: '#FDE047' },
  airhockey: { from: '#0F172A', via: '#0E7490', to: '#BE185D', glow: '#22D3EE' },
  samloc: { from: '#1E1B4B', via: '#4338CA', to: '#D97706', glow: '#FDE047' },
  noitu: { from: '#0369A1', via: '#0EA5E9', to: '#6366F1', glow: '#E0F2FE' },
  maubinh: { from: '#064E3B', via: '#047857', to: '#B45309', glow: '#FDE68A' },
  poker: { from: '#022C22', via: '#065F46', to: '#111827', glow: '#FBBF24' },
  baicao: { from: '#7F1D1D', via: '#B91C1C', to: '#D97706', glow: '#FEF08A' },
  catte: { from: '#3B0764', via: '#6D28D9', to: '#C026D3', glow: '#F5D0FE' },
  xito: { from: '#172554', via: '#1D4ED8', to: '#6D28D9', glow: '#93C5FD' },
  baitan: { from: '#78350F', via: '#B45309', to: '#047857', glow: '#FDE68A' },
  // 20 new Wave 8 games
  tienlenmb: { from: '#7F1D1D', via: '#991B1B', to: '#B45309', glow: '#FDE68A' },
  blackjack: { from: '#052E16', via: '#065F46', to: '#0F172A', glow: '#FBBF24' },
  crazy8: { from: '#581C87', via: '#DB2777', to: '#F59E0B', glow: '#FDE047' },
  cardwar: { from: '#991B1B', via: '#4C1D95', to: '#1D4ED8', glow: '#FDBA74' },
  chess: { from: '#29150A', via: '#78350F', to: '#B45309', glow: '#FDE68A' },
  xiangqi: { from: '#5C1914', via: '#9A3412', to: '#B45309', glow: '#FEF3C7' },
  othello: { from: '#022C22', via: '#047857', to: '#065F46', glow: '#6EE7B7' },
  checkers: { from: '#451A03', via: '#92400E', to: '#9F1239', glow: '#FDE68A' },
  oanquan: { from: '#713F12', via: '#A16207', to: '#15803D', glow: '#FEF08A' },
  baucua: { from: '#881337', via: '#DC2626', to: '#CA8A04', glow: '#FEF08A' },
  taixiu: { from: '#064E3B', via: '#0F766E', to: '#B45309', glow: '#FDE047' },
  snakesladders: { from: '#047857', via: '#0D9488', to: '#EC4899', glow: '#FBCFE8' },
  yahtzee: { from: '#1E3A8A', via: '#4338CA', to: '#0D9488', glow: '#FDE68A' },
  billiards: { from: '#022C22', via: '#047857', to: '#1E293B', glow: '#34D399' },
  pong: { from: '#09091F', via: '#312E81', to: '#86198F', glow: '#22D3EE' },
  minesweeper: { from: '#1E293B', via: '#334155', to: '#0F766E', glow: '#FDA4AF' },
  dotsboxes: { from: '#1E1B4B', via: '#4F46E5', to: '#DB2777', glow: '#38BDF8' },
  hangman: { from: '#134E4A', via: '#0F766E', to: '#B45309', glow: '#FEF3C7' },
  game2048: { from: '#92400E', via: '#D97706', to: '#EA580C', glow: '#FEF08A' },
  truthordare: { from: '#4C0519', via: '#9D174D', to: '#0F766E', glow: '#F9A8D4' },
  // Sprint 1 (v3.4) Game #43
  minisoccer: { from: '#065F46', via: '#059669', to: '#0284C7', glow: '#6EE7B7' },
  // Sprint 2 (v3.5) Games #44-#46
  tetrisduel: { from: '#1E1B4B', via: '#312E81', to: '#86198F', glow: '#38BDF8' },
  bubbleshooter: { from: '#1E1B4B', via: '#5B21B6', to: '#0E7490', glow: '#F472B6' },
  lovematch: { from: '#9F1239', via: '#DB2777', to: '#7C3AED', glow: '#FDE68A' },
  // Sprint 3 (v3.6) Games #47-#50 (50/50 Milestone!)
  snakebattle: { from: '#0F172A', via: '#1E1B4B', to: '#0E7490', glow: '#FB7185' },
  suikaduel: { from: '#78350F', via: '#D97706', to: '#15803D', glow: '#FEF08A' },
  darts: { from: '#1C1917', via: '#7F1D1D', to: '#065F46', glow: '#FDE047' },
  rhythmtap: { from: '#3B0764', via: '#9D174D', to: '#0369A1', glow: '#F9A8D4' },
  // Sprint 6 (v3.9) Games #51-#54
  whackamole: { from: '#15803D', via: '#16A34A', to: '#D97706', glow: '#FEF08A' },
  flappyduel: { from: '#0284C7', via: '#EC4899', to: '#F59E0B', glow: '#FEF9C3' },
  wordle: { from: '#0F172A', via: '#1E293B', to: '#065F46', glow: '#34D399' },
  simonsays: { from: '#1E1B4B', via: '#4C1D95', to: '#9D174D', glow: '#38BDF8' },
  // Sprint 7 (v4.0-RC) Games #55-#58
  reactionduel: { from: '#881337', via: '#1E1B4B', to: '#047857', glow: '#FDE047' },
  brickbreaker: { from: '#0F172A', via: '#312E81', to: '#BE185D', glow: '#38BDF8' },
  mathduel: { from: '#1E1B4B', via: '#1D4ED8', to: '#7C3AED', glow: '#FDE047' },
  rpsls: { from: '#312E81', via: '#7E22CE', to: '#BE123C', glow: '#FDE68A' },
  // Sprint 8 (v4.0 GOLD — 60/60 Milestone!)
  sudokuduel: { from: '#1E1B4B', via: '#3730A3', to: '#0F766E', glow: '#FDE047' },
  archeryduel: { from: '#881337', via: '#EA580C', to: '#F59E0B', glow: '#FEF08A' },
  // Sprint 9 (v4.1 — 64/64!)
  heartcatcher: { from: '#F43F5E', via: '#FB7185', to: '#F59E0B', glow: '#FEF08A' },
  slidingpuzzle: { from: '#312E81', via: '#7C3AED', to: '#0891B2', glow: '#FDE047' },
  jungleshowdown: { from: '#064E3B', via: '#15803D', to: '#0369A1', glow: '#FDE68A' },
  lovestory: { from: '#9D174D', via: '#EC4899', to: '#7C3AED', glow: '#FEF08A' },
  // Sprint 10 (v4.2 — 68/68!)
  mancala: { from: '#451A03', via: '#92400E', to: '#047857', glow: '#FDE68A' },
  hexconnect: { from: '#0F172A', via: '#312E81', to: '#BE185D', glow: '#38BDF8' },
  spaceinvaders: { from: '#09091F', via: '#3B0764', to: '#0E7490', glow: '#F472B6' },
  thisorthat: { from: '#BE123C', via: '#7C3AED', to: '#0284C7', glow: '#FEF08A' },
  // Sprint 11 (v4.3 — 72/72!)
  minigo: { from: '#78350F', via: '#B45309', to: '#1E293B', glow: '#FEF08A' },
  stacktower: { from: '#1E1B4B', via: '#7C3AED', to: '#EC4899', glow: '#FDE047' },
  minigolf: { from: '#065F46', via: '#10B981', to: '#0284C7', glow: '#FEF08A' },
  wordscramble: { from: '#9F1239', via: '#F43F5E', to: '#F59E0B', glow: '#FEF9C3' },
  // Sprint 12 (v4.4 — 76/76!)
  mastermind: { from: '#0F172A', via: '#312E81', to: '#0F766E', glow: '#FDE047' },
  bowling2d: { from: '#1E1B4B', via: '#9F1239', to: '#D97706', glow: '#FEF08A' },
  tanks2d: { from: '#7C2D12', via: '#9F1239', to: '#1E1B4B', glow: '#FDE047' },
  colormatch: { from: '#4C1D95', via: '#EC4899', to: '#06B6D4', glow: '#FEF9C3' },
  // Sprint 13 (v4.5 CENTURY — 80/80!)
  pikachuconnect: { from: '#9F1239', via: '#F59E0B', to: '#EC4899', glow: '#FEF08A' },
  plinko: { from: '#0F172A', via: '#4C1D95', to: '#BE185D', glow: '#FDE047' },
  miniracer: { from: '#0F172A', via: '#1E293B', to: '#9F1239', glow: '#38BDF8' },
  typinglove: { from: '#881337', via: '#DB2777', to: '#F59E0B', glow: '#FEF9C3' },
  // Sprint 14 (v4.6 — 84/84!)
  domino: { from: '#022C22', via: '#047857', to: '#0F766E', glow: '#FEF08A' },
  farkle: { from: '#4C0519', via: '#9F1239', to: '#B45309', glow: '#FDE047' },
  fruitninja: { from: '#451A03', via: '#9A3412', to: '#15803D', glow: '#FEF08A' },
  nonogram: { from: '#312E81', via: '#9D174D', to: '#F43F5E', glow: '#FEF9C3' },
  // Sprint 15 (v4.7 — 88/88!)
  ginrummy: { from: '#022C22', via: '#047857', to: '#B45309', glow: '#FDE68A' },
  hearts: { from: '#1E1B4B', via: '#881337', to: '#BE123C', glow: '#FDA4AF' },
  pinball: { from: '#09091F', via: '#312E81', to: '#BE185D', glow: '#38BDF8' },
  xocdia: { from: '#7F1D1D', via: '#B91C1C', to: '#CA8A04', glow: '#FEF08A' },
  // Sprint 16 (v4.8 — 92/92!)
  spades: { from: '#0F172A', via: '#1E3A8A', to: '#065F46', glow: '#93C5FD' },
  backgammon: { from: '#451A03', via: '#78350F', to: '#92400E', glow: '#FDE68A' },
  basketball: { from: '#7C2D12', via: '#EA580C', to: '#312E81', glow: '#FDE047' },
  liarsdice: { from: '#29150A', via: '#78350F', to: '#064E3B', glow: '#FDE047' },
  // Sprint 17 (v4.9 — 96/96!)
  solitaireduel: { from: '#022C22', via: '#047857', to: '#0F766E', glow: '#FEF08A' },
  ninemenmorris: { from: '#29150A', via: '#5C2B14', to: '#78350F', glow: '#FDE68A' },
  doodlejump: { from: '#1E1B4B', via: '#0284C7', to: '#FB7185', glow: '#FEF08A' },
  vietriddles: { from: '#7F1D1D', via: '#9A3412', to: '#B45309', glow: '#FEF08A' },
  // Sprint 18 (v5.0 GRAND CENTURY — 100/100!)
  mahjongsol: { from: '#022C22', via: '#047857', to: '#115E59', glow: '#FEF08A' },
  cribbage: { from: '#451A03', via: '#78350F', to: '#065F46', glow: '#FDE68A' },
  crossyroad: { from: '#0F172A', via: '#0369A1', to: '#15803D', glow: '#FDE047' },
  lanternsky: { from: '#0B1026', via: '#312E81', to: '#9D174D', glow: '#FDE047' },
};

function MiniCardSvg({
  x,
  y,
  rot = 0,
  rank,
  suit,
  red = false,
  faceDown = false,
}: {
  x: number;
  y: number;
  rot?: number;
  rank?: string;
  suit?: string;
  red?: boolean;
  faceDown?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect
        x="-20"
        y="-28"
        width="40"
        height="56"
        rx="6"
        fill={faceDown ? '#881337' : '#FFFDF9'}
        stroke={faceDown ? '#FDE68A' : '#E2C98A'}
        strokeWidth="1.6"
      />
      {faceDown ? (
        <>
          <rect x="-15" y="-23" width="30" height="46" rx="4" fill="none" stroke="#FDE68A" strokeOpacity="0.6" strokeWidth="1" />
          <polygon points="0,-10 7,0 0,10 -7,0" fill="#FDE68A" />
        </>
      ) : (
        <>
          <text
            x="-13"
            y="-12"
            fontSize="12"
            fontWeight="900"
            fill={red ? '#DC2626' : '#18181B'}
            fontFamily="Be Vietnam Pro, system-ui, sans-serif"
          >
            {rank}
          </text>
          <text
            x="0"
            y="12"
            textAnchor="middle"
            fontSize="22"
            fontWeight="800"
            fill={red ? '#DC2626' : '#18181B'}
          >
            {suit}
          </text>
        </>
      )}
    </g>
  );
}

function MiniDieSvg({ x, y, rot = 0, pips = 6, redOne = false }: { x: number; y: number; rot?: number; pips?: number; redOne?: boolean }) {
  const coords: Record<number, Array<[number, number]>> = {
    1: [[0, 0]],
    2: [[-8, -8], [8, 8]],
    3: [[-8, -8], [0, 0], [8, 8]],
    4: [[-8, -8], [8, -8], [-8, 8], [8, 8]],
    5: [[-8, -8], [8, -8], [0, 0], [-8, 8], [8, 8]],
    6: [[-8, -9], [8, -9], [-8, 0], [8, 0], [-8, 9], [8, 9]],
  };
  const list = coords[pips] ?? coords[6];
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x="-17" y="-17" width="34" height="34" rx="7" fill="#FFFDF8" stroke="#EAB308" strokeWidth="1.8" />
      {list.map(([cx, cy], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={pips === 1 ? 5 : 3.2}
          fill={redOne || pips === 1 || pips === 4 ? '#E11D48' : '#1E1B2E'}
        />
      ))}
    </g>
  );
}

function renderGameArtwork(gameId: string): ReactNode {
  switch (gameId) {
    case 'monopoly':
      return (
        <g>
          {/* Pastel resort skyline & curved road */}
          <path d="M18 118 Q160 66 302 114" fill="none" stroke="#FEF08A" strokeWidth="12" strokeLinecap="round" strokeOpacity="0.35" />
          <rect x="64" y="42" width="52" height="54" rx="8" fill="#FFF7ED" opacity="0.92" />
          <polygon points="58,45 90,22 122,45" fill="#F43F5E" />
          <rect x="82" y="64" width="16" height="32" rx="4" fill="#FB923C" />
          <rect x="132" y="54" width="44" height="42" rx="7" fill="#FFF1F2" opacity="0.92" />
          <polygon points="127,57 154,36 181,57" fill="#10B981" />
          <MiniDieSvg x={226} y={58} rot={-12} pips={5} />
          <MiniDieSvg x={256} y={84} rot={16} pips={1} redOne />
        </g>
      );

    case 'caro':
      return (
        <g>
          <g stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.5">
            {[60, 100, 140, 180, 220, 260].map((x) => (
              <line key={x} x1={x} y1="16" x2={x} y2="124" />
            ))}
            {[28, 56, 84, 112].map((y) => (
              <line key={y} x1="40" y1={y} x2="280" y2={y} />
            ))}
          </g>
          {/* Winning 5-in-a-row line */}
          <line x1="78" y1="38" x2="242" y2="104" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.85" />
          {[0, 1, 2, 3, 4].map((i) => {
            const cx = 80 + i * 40;
            const cy = 40 + i * 16;
            return (
              <path
                key={i}
                d={`M${cx} ${cy + 9} C${cx - 11} ${cy} ${cx - 11} ${cy - 10} ${cx - 4} ${cy - 10} C${cx - 1} ${cy - 10} ${cx} ${cy - 7} ${cx} ${cy - 6} C${cx} ${cy - 7} ${cx + 1} ${cy - 10} ${cx + 4} ${cy - 10} C${cx + 11} ${cy - 10} ${cx + 11} ${cy} ${cx} ${cy + 9} Z`}
                fill="#FF4D8D"
                stroke="#FFFFFF"
                strokeWidth="1.6"
              />
            );
          })}
          <circle cx="120" cy="96" r="10" fill="none" stroke="#38BDF8" strokeWidth="4" />
          <circle cx="200" cy="40" r="10" fill="none" stroke="#38BDF8" strokeWidth="4" />
        </g>
      );

    case 'tienlen':
      return (
        <g>
          <ellipse cx="160" cy="112" rx="115" ry="20" fill="#022C22" fillOpacity="0.45" />
          <MiniCardSvg x={102} y={76} rot={-20} rank="Q" suit="♠" />
          <MiniCardSvg x={136} y={66} rot={-8} rank="K" suit="♦" red />
          <MiniCardSvg x={174} y={64} rot={6} rank="A" suit="♣" />
          <MiniCardSvg x={212} y={74} rot={18} rank="2" suit="♥" red />
          <path d="M244 26 L232 50 H245 L235 72 L262 43 H248 Z" fill="#FDE047" />
        </g>
      );

    case 'tienlenmb':
      return (
        <g>
          {/* Northern lotus ring + color-matched pairs */}
          <circle cx="160" cy="70" r="52" fill="none" stroke="#FDE68A" strokeOpacity="0.28" strokeWidth="2" strokeDasharray="6 4" />
          <MiniCardSvg x={108} y={74} rot={-14} rank="A" suit="♠" />
          <MiniCardSvg x={138} y={68} rot={-4} rank="A" suit="♣" />
          <MiniCardSvg x={184} y={68} rot={5} rank="2" suit="♥" red />
          <MiniCardSvg x={214} y={74} rot={15} rank="2" suit="♦" red />
          <rect x="118" y="108" width="84" height="20" rx="10" fill="#FDE68A" />
          <text x="160" y="122" textAnchor="middle" fontSize="10" fontWeight="900" fill="#7F1D1D">ĐỒNG MÀU • CHẤT</text>
        </g>
      );

    case 'ludo':
      return (
        <g>
          <rect x="92" y="18" width="136" height="104" rx="14" fill="#FFFFFF" fillOpacity="0.16" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
          <rect x="102" y="26" width="44" height="36" rx="8" fill="#F43F5E" />
          <rect x="174" y="26" width="44" height="36" rx="8" fill="#10B981" />
          <rect x="102" y="78" width="44" height="36" rx="8" fill="#3B82F6" />
          <rect x="174" y="78" width="44" height="36" rx="8" fill="#F59E0B" />
          <polygon points="160,48 178,70 160,92 142,70" fill="#FEF08A" />
          <MiniDieSvg x={258} y={72} rot={14} pips={6} />
        </g>
      );

    case 'drawguess':
      return (
        <g>
          {/* Artist palette & brush */}
          <path d="M88 94 C60 88 54 52 80 34 C108 16 152 28 158 56 C162 72 148 82 138 78 C128 74 128 96 112 98 C102 99 96 96 88 94 Z" fill="#FFF7ED" stroke="#FDE68A" strokeWidth="2" />
          <circle cx="88" cy="48" r="6" fill="#EF4444" />
          <circle cx="110" cy="40" r="6" fill="#3B82F6" />
          <circle cx="132" cy="48" r="6" fill="#10B981" />
          <circle cx="82" cy="70" r="6" fill="#A855F7" />
          {/* Speech bubble with heart sketch */}
          <rect x="182" y="28" width="88" height="58" rx="16" fill="#FFFFFF" fillOpacity="0.94" />
          <polygon points="196,86 184,102 212,86" fill="#FFFFFF" fillOpacity="0.94" />
          <path d="M200 66 Q216 40 232 60 T256 46" fill="none" stroke="#F43F5E" strokeWidth="4" strokeLinecap="round" />
        </g>
      );

    case 'lieng':
      return (
        <g>
          <MiniCardSvg x={116} y={72} rot={-18} rank="A" suit="♠" />
          <MiniCardSvg x={160} y={62} rot={0} rank="A" suit="♥" red />
          <MiniCardSvg x={204} y={72} rot={18} rank="A" suit="♦" red />
          {/* Casino chips */}
          <ellipse cx="72" cy="102" rx="22" ry="9" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="2" />
          <ellipse cx="72" cy="94" rx="22" ry="9" fill="#E11D48" stroke="#FEF3C7" strokeWidth="2" />
          <ellipse cx="248" cy="102" rx="22" ry="9" fill="#10B981" stroke="#FEF3C7" strokeWidth="2" />
        </g>
      );

    case 'phom':
      return (
        <g>
          <MiniCardSvg x={100} y={72} rot={-14} rank="7" suit="♥" red />
          <MiniCardSvg x={140} y={66} rot={-4} rank="8" suit="♥" red />
          <MiniCardSvg x={180} y={66} rot={6} rank="9" suit="♥" red />
          <MiniCardSvg x={222} y={74} rot={16} rank="10" suit="♥" red />
          <rect x="108" y="106" width="104" height="20" rx="10" fill="#FDE047" />
          <text x="160" y="120" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#312E81">Ù TRÒN • PHỎM</text>
        </g>
      );

    case 'xidach':
      return (
        <g>
          <MiniCardSvg x={136} y={70} rot={-12} rank="A" suit="♠" />
          <MiniCardSvg x={184} y={68} rot={12} rank="K" suit="♥" red />
          <circle cx="242" cy="46" r="22" fill="#FDE047" />
          <text x="242" y="53" textAnchor="middle" fontSize="20" fontWeight="900" fill="#881337">21</text>
        </g>
      );

    case 'blackjack':
      return (
        <g>
          <path d="M40 120 Q160 72 280 120" fill="none" stroke="#FBBF24" strokeOpacity="0.55" strokeWidth="2.5" />
          <MiniCardSvg x={132} y={66} rot={-10} rank="A" suit="♦" red />
          <MiniCardSvg x={176} y={62} rot={10} rank="J" suit="♠" />
          <rect x="94" y="104" width="132" height="20" rx="10" fill="#111827" fillOpacity="0.72" stroke="#FBBF24" strokeWidth="1.2" />
          <text x="160" y="118" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FDE68A">BLACKJACK • 3:2</text>
        </g>
      );

    case 'uno':
      return (
        <g>
          {[
            { x: 102, y: 74, rot: -20, fill: '#EF4444', txt: '+2' },
            { x: 142, y: 66, rot: -6, fill: '#3B82F6', txt: '⇄' },
            { x: 182, y: 66, rot: 8, fill: '#10B981', txt: '7' },
            { x: 222, y: 74, rot: 20, fill: '#F59E0B', txt: '+4' },
          ].map((c, idx) => (
            <g key={idx} transform={`translate(${c.x} ${c.y}) rotate(${c.rot})`}>
              <rect x="-20" y="-28" width="40" height="56" rx="7" fill={c.fill} stroke="#FFFFFF" strokeWidth="2.2" />
              <ellipse cx="0" cy="0" rx="14" ry="20" fill="#FFFFFF" fillOpacity="0.24" transform="rotate(24)" />
              <text x="0" y="7" textAnchor="middle" fontSize="18" fontWeight="900" fill="#FFFFFF">{c.txt}</text>
            </g>
          ))}
        </g>
      );

    case 'crazy8':
      return (
        <g>
          <circle cx="160" cy="70" r="50" fill="none" stroke="#FDE047" strokeOpacity="0.4" strokeWidth="2" strokeDasharray="5 5" />
          <MiniCardSvg x={112} y={76} rot={-18} rank="2" suit="♣" />
          <MiniCardSvg x={208} y={76} rot={18} rank="J" suit="♦" red />
          <g transform="translate(160 66)">
            <rect x="-24" y="-34" width="48" height="68" rx="8" fill="#1E1B4B" stroke="#FDE047" strokeWidth="2.4" />
            <text x="0" y="10" textAnchor="middle" fontSize="34" fontWeight="900" fill="#FDE047">8</text>
            <text x="0" y="26" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#F9A8D4">WILD</text>
          </g>
        </g>
      );

    case 'cardwar':
      return (
        <g>
          <MiniCardSvg x={108} y={72} rot={-14} rank="K" suit="♠" />
          <MiniCardSvg x={212} y={72} rot={14} rank="A" suit="♥" red />
          {/* Crossed battle swords */}
          <path d="M138 34 L182 104 M182 34 L138 104" stroke="#FDE047" strokeWidth="5" strokeLinecap="round" />
          <circle cx="160" cy="69" r="15" fill="#DC2626" stroke="#FDE047" strokeWidth="2" />
          <text x="160" y="73" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF">VS</text>
        </g>
      );

    case 'battleship':
      return (
        <g>
          {/* Sonar radar rings */}
          <circle cx="160" cy="70" r="54" fill="none" stroke="#38BDF8" strokeOpacity="0.3" strokeWidth="1.5" />
          <circle cx="160" cy="70" r="36" fill="none" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.5" />
          <circle cx="160" cy="70" r="18" fill="none" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="1.5" />
          <line x1="160" y1="70" x2="208" y2="38" stroke="#7DD3FC" strokeWidth="2.5" />
          {/* Ship silhouette */}
          <path d="M88 86 L232 86 L216 104 L104 104 Z" fill="#CBD5E1" />
          <rect x="132" y="68" width="46" height="18" rx="3" fill="#94A3B8" />
          <rect x="148" y="54" width="16" height="14" rx="2" fill="#E2E8F0" />
          <circle cx="196" cy="48" r="5" fill="#F43F5E" />
        </g>
      );

    case 'couplequiz':
      return (
        <g>
          <path d="M126 98 C92 72 90 42 110 40 C122 39 128 48 130 53 C132 48 138 39 150 40 C170 42 168 72 134 98 Z" fill="#FFFFFF" fillOpacity="0.92" />
          <path d="M192 98 C158 72 156 42 176 40 C188 39 194 48 196 53 C198 48 204 39 216 40 C236 42 234 72 200 98 Z" fill="#FDE047" fillOpacity="0.92" />
          <text x="160" y="76" textAnchor="middle" fontSize="22" fontWeight="900" fill="#BE185D">99%</text>
        </g>
      );

    case 'memory':
      return (
        <g>
          <rect x="78" y="34" width="46" height="64" rx="10" fill="#FFFFFF" fillOpacity="0.94" transform="rotate(-10 101 66)" />
          <path d="M101 76 C91 68 91 57 97 56 C100 56 101 59 101 60 C101 59 102 56 105 56 C111 57 111 68 101 76 Z" fill="#EC4899" transform="rotate(-10 101 66)" />
          <rect x="196" y="34" width="46" height="64" rx="10" fill="#FFFFFF" fillOpacity="0.94" transform="rotate(10 219 66)" />
          <path d="M219 76 C209 68 209 57 215 56 C218 56 219 59 219 60 C219 59 220 56 223 56 C229 57 229 68 219 76 Z" fill="#EC4899" transform="rotate(10 219 66)" />
          <path d="M132 54 Q160 28 188 54" fill="none" stroke="#A5F3FC" strokeWidth="3" strokeDasharray="5 4" />
          <circle cx="160" cy="40" r="8" fill="#FDE047" />
        </g>
      );

    case 'connect4':
      return (
        <g>
          <rect x="86" y="20" width="148" height="100" rx="12" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="2.5" />
          {[0, 1, 2, 3, 4].map((c) =>
            [0, 1, 2].map((r) => {
              const cx = 108 + c * 26;
              const cy = 42 + r * 28;
              const isWin = (c === 1 && r === 2) || (c === 2 && r === 1) || (c === 3 && r === 0) || (c === 0 && r === 2);
              const fill =
                (c === 1 && r === 2) || (c === 2 && r === 1) || (c === 3 && r === 0)
                  ? '#FACC15'
                  : (c + r) % 2 === 0
                    ? '#F43F5E'
                    : '#0F172A';
              return (
                <circle
                  key={`${c}-${r}`}
                  cx={cx}
                  cy={cy}
                  r="9.5"
                  fill={fill}
                  stroke={isWin ? '#FFFFFF' : 'none'}
                  strokeWidth="1.5"
                />
              );
            }),
          )}
        </g>
      );

    case 'airhockey':
      return (
        <g>
          <rect x="44" y="22" width="232" height="96" rx="18" fill="#0F172A" fillOpacity="0.65" stroke="#38BDF8" strokeWidth="2.5" />
          <line x1="160" y1="22" x2="160" y2="118" stroke="#F472B6" strokeOpacity="0.55" strokeWidth="2" />
          <circle cx="160" cy="70" r="20" fill="none" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="2" />
          <circle cx="96" cy="72" r="15" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="224" cy="64" r="15" fill="#EC4899" stroke="#FFFFFF" strokeWidth="2.5" />
          <line x1="114" y1="70" x2="168" y2="54" stroke="#FDE047" strokeWidth="3" strokeDasharray="4 4" />
          <circle cx="172" cy="52" r="8" fill="#FDE047" />
        </g>
      );

    case 'samloc':
      return (
        <g>
          <MiniCardSvg x={108} y={76} rot={-18} rank="10" suit="♠" />
          <MiniCardSvg x={144} y={68} rot={-6} rank="J" suit="♥" red />
          <MiniCardSvg x={180} y={68} rot={6} rank="Q" suit="♣" />
          <MiniCardSvg x={216} y={76} rot={18} rank="K" suit="♦" red />
          <path d="M168 18 L146 66 H166 L152 114 L186 58 H166 Z" fill="#FDE047" fillOpacity="0.92" />
        </g>
      );

    case 'noitu':
      return (
        <g>
          <rect x="46" y="42" width="104" height="44" rx="12" fill="#FFFFFF" fillOpacity="0.94" />
          <text x="98" y="69" textAnchor="middle" fontSize="14" fontWeight="900" fill="#0369A1">HẠNH PHÚC</text>
          <path d="M152 64 H172" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
          <polygon points="168,57 179,64 168,71" fill="#FDE047" />
          <rect x="178" y="54" width="98" height="44" rx="12" fill="#FEF08A" />
          <text x="227" y="81" textAnchor="middle" fontSize="14" fontWeight="900" fill="#312E81">PHÚC HẬU</text>
        </g>
      );

    case 'maubinh':
      return (
        <g>
          {/* 3-tier Mau Binh pyramid */}
          <g transform="scale(0.62) translate(152 10)">
            <MiniCardSvg x={84} y={40} rank="A" suit="♠" />
            <MiniCardSvg x={126} y={40} rank="A" suit="♥" red />
            <MiniCardSvg x={168} y={40} rank="K" suit="♦" red />
          </g>
          <g transform="scale(0.65) translate(102 68)">
            <MiniCardSvg x={66} y={70} rank="9" suit="♥" red />
            <MiniCardSvg x={108} y={70} rank="10" suit="♥" red />
            <MiniCardSvg x={150} y={70} rank="J" suit="♥" red />
            <MiniCardSvg x={192} y={70} rank="Q" suit="♥" red />
            <MiniCardSvg x={234} y={70} rank="K" suit="♥" red />
          </g>
        </g>
      );

    case 'poker':
      return (
        <g>
          <ellipse cx="160" cy="76" rx="126" ry="48" fill="#064E3B" stroke="#F59E0B" strokeWidth="3" />
          <g transform="scale(0.74) translate(56 26)">
            <MiniCardSvg x={78} y={66} rank="10" suit="♠" />
            <MiniCardSvg x={118} y={66} rank="J" suit="♠" />
            <MiniCardSvg x={158} y={66} rank="Q" suit="♠" />
            <MiniCardSvg x={198} y={66} rank="K" suit="♠" />
            <MiniCardSvg x={238} y={66} rank="A" suit="♠" />
          </g>
        </g>
      );

    case 'baicao':
      return (
        <g>
          <MiniCardSvg x={118} y={72} rot={-15} rank="3" suit="♥" red />
          <MiniCardSvg x={160} y={64} rot={0} rank="3" suit="♦" red />
          <MiniCardSvg x={202} y={72} rot={15} rank="3" suit="♠" />
          <circle cx="70" cy="40" r="9" fill="#FEF08A" opacity="0.8" />
          <circle cx="254" cy="44" r="7" fill="#FDA4AF" opacity="0.85" />
          <rect x="116" y="106" width="88" height="20" rx="10" fill="#FDE047" />
          <text x="160" y="120" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#7F1D1D">9 NÚT • SÁP ×3</text>
        </g>
      );

    case 'catte':
      return (
        <g>
          <MiniCardSvg x={96} y={78} rot={-22} faceDown />
          <MiniCardSvg x={128} y={70} rot={-10} faceDown />
          <MiniCardSvg x={164} y={66} rot={2} rank="A" suit="♦" red />
          <MiniCardSvg x={202} y={72} rot={14} rank="K" suit="♦" red />
          <circle cx="164" cy="30" r="10" fill="#FDE047" />
        </g>
      );

    case 'xito':
      return (
        <g>
          <MiniCardSvg x={92} y={74} rot={-14} faceDown />
          <MiniCardSvg x={134} y={68} rot={-4} rank="A" suit="♠" />
          <MiniCardSvg x={176} y={68} rot={4} rank="K" suit="♥" red />
          <MiniCardSvg x={218} y={74} rot={14} rank="Q" suit="♦" red />
        </g>
      );

    case 'baitan':
      return (
        <g>
          <MiniCardSvg x={130} y={78} rot={-16} rank="9" suit="♣" />
          <MiniCardSvg x={174} y={62} rot={10} rank="A" suit="♥" red />
          <path d="M236 42 L252 56 L236 74 L220 56 Z" fill="#FDE047" />
          <text x="236" y="61" textAnchor="middle" fontSize="14" fontWeight="900" fill="#78350F">♥</text>
        </g>
      );

    case 'chess':
      return (
        <g>
          {/* Perspective checkered strip */}
          <polygon points="48,118 82,82 238,82 272,118" fill="#5C3218" stroke="#FDE68A" strokeWidth="1.8" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect
              key={i}
              x={84 + i * 25}
              y="88"
              width="25"
              height="24"
              fill={i % 2 === 0 ? '#F3DFC1' : '#78350F'}
              opacity="0.9"
            />
          ))}
          {/* White King & Dark Queen silhouettes */}
          <g transform="translate(132 58)" fill="#FFFBEB" stroke="#B45309" strokeWidth="1.6">
            <path d="M0 -34 v10 M-5 -29 h10" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
            <path d="M-12 24 L-9 -12 C-9 -18 9 -18 9 -12 L12 24 Z" />
            <rect x="-15" y="24" width="30" height="7" rx="3" />
          </g>
          <g transform="translate(192 62)" fill="#1E1B2E" stroke="#FDE68A" strokeWidth="1.6">
            <circle cx="-11" cy="-18" r="3" fill="#FDE047" />
            <circle cx="0" cy="-22" r="3.5" fill="#FDE047" />
            <circle cx="11" cy="-18" r="3" fill="#FDE047" />
            <path d="M-13 22 L-11 -14 L-4 -4 L0 -18 L4 -4 L11 -14 L13 22 Z" />
            <rect x="-15" y="22" width="30" height="6" rx="3" />
          </g>
        </g>
      );

    case 'xiangqi':
      return (
        <g>
          <rect x="64" y="20" width="192" height="100" rx="10" fill="#FEF3C7" fillOpacity="0.16" stroke="#FDE68A" strokeWidth="1.6" />
          <line x1="64" y1="70" x2="256" y2="70" stroke="#FDE68A" strokeWidth="2" strokeDasharray="6 4" />
          <circle cx="122" cy="64" r="28" fill="#FFF8EB" stroke="#DC2626" strokeWidth="3.5" />
          <text x="122" y="74" textAnchor="middle" fontSize="24" fontWeight="900" fill="#DC2626">帥</text>
          <circle cx="198" cy="76" r="28" fill="#FFF8EB" stroke="#18181B" strokeWidth="3.5" />
          <text x="198" y="86" textAnchor="middle" fontSize="24" fontWeight="900" fill="#18181B">將</text>
        </g>
      );

    case 'othello':
      return (
        <g>
          <g stroke="#A7F3D0" strokeOpacity="0.28" strokeWidth="1.5">
            <rect x="92" y="18" width="136" height="104" rx="10" fill="#065F46" />
            <line x1="160" y1="18" x2="160" y2="122" />
            <line x1="92" y1="70" x2="228" y2="70" />
          </g>
          <circle cx="126" cy="44" r="18" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
          <circle cx="194" cy="44" r="18" fill="#111827" stroke="#6EE7B7" strokeWidth="2" />
          <circle cx="126" cy="96" r="18" fill="#111827" stroke="#6EE7B7" strokeWidth="2" />
          <circle cx="194" cy="96" r="18" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
        </g>
      );

    case 'checkers':
      return (
        <g>
          <rect x="86" y="22" width="148" height="96" rx="10" fill="#5C3218" stroke="#FDE68A" strokeWidth="2" />
          {[0, 1, 2, 3].map((c) =>
            [0, 1, 2].map((r) => (
              <rect
                key={`${c}-${r}`}
                x={92 + c * 34}
                y={28 + r * 28}
                width="34"
                height="28"
                fill={(c + r) % 2 === 0 ? '#F3DFC1' : '#78350F'}
              />
            )),
          )}
          <circle cx="143" cy="56" r="14" fill="#DC2626" stroke="#FDE047" strokeWidth="2.5" />
          <text x="143" y="61" textAnchor="middle" fontSize="13" fontWeight="900" fill="#FDE047">★</text>
          <circle cx="177" cy="84" r="14" fill="#18181B" stroke="#FDE68A" strokeWidth="2.5" />
        </g>
      );

    case 'oanquan':
      return (
        <g>
          {/* Traditional wooden O An Quan board */}
          <rect x="64" y="34" width="192" height="72" rx="36" fill="#78350F" stroke="#FDE68A" strokeWidth="3" />
          <line x1="104" y1="34" x2="104" y2="106" stroke="#FDE68A" strokeWidth="2" />
          <line x1="216" y1="34" x2="216" y2="106" stroke="#FDE68A" strokeWidth="2" />
          <line x1="104" y1="70" x2="216" y2="70" stroke="#FDE68A" strokeWidth="2" />
          {/* Glowing Quan gems */}
          <circle cx="84" cy="70" r="12" fill="#FDE047" stroke="#FFFBEB" strokeWidth="2" />
          <circle cx="236" cy="70" r="12" fill="#F43F5E" stroke="#FFFBEB" strokeWidth="2" />
          {/* Citizen pebbles */}
          {[122, 146, 174, 198].map((x) => (
            <g key={x}>
              <circle cx={x} cy="52" r="5" fill="#6EE7B7" />
              <circle cx={x + 5} cy="55" r="4" fill="#A7F3D0" />
              <circle cx={x} cy="88" r="5" fill="#FDBA74" />
              <circle cx={x - 5} cy="85" r="4" fill="#FEF08A" />
            </g>
          ))}
        </g>
      );

    case 'baucua':
      return (
        <g>
          {/* Three festive Bau Cua medallions */}
          <g transform="translate(88 64)">
            <rect x="-28" y="-34" width="56" height="68" rx="12" fill="#ECFDF5" stroke="#F59E0B" strokeWidth="2.5" />
            <ellipse cx="0" cy="4" rx="14" ry="12" fill="#16A34A" />
            <ellipse cx="0" cy="-10" rx="9" ry="8" fill="#16A34A" />
            <text x="0" y="28" textAnchor="middle" fontSize="10" fontWeight="900" fill="#15803D">BẦU</text>
          </g>
          <g transform="translate(160 58)">
            <rect x="-28" y="-34" width="56" height="68" rx="12" fill="#FEF2F2" stroke="#FDE047" strokeWidth="2.8" />
            <ellipse cx="0" cy="-2" rx="15" ry="11" fill="#DC2626" />
            <circle cx="-11" cy="-15" r="5" fill="#EF4444" />
            <circle cx="11" cy="-15" r="5" fill="#EF4444" />
            <text x="0" y="28" textAnchor="middle" fontSize="10" fontWeight="900" fill="#DC2626">CUA</text>
          </g>
          <g transform="translate(232 64)">
            <rect x="-28" y="-34" width="56" height="68" rx="12" fill="#F0F9FF" stroke="#F59E0B" strokeWidth="2.5" />
            <ellipse cx="-3" cy="-4" rx="15" ry="10" fill="#0284C7" />
            <polygon points="10,-4 20,-13 20,5" fill="#0284C7" />
            <text x="0" y="28" textAnchor="middle" fontSize="10" fontWeight="900" fill="#0284C7">CÁ</text>
          </g>
        </g>
      );

    case 'taixiu':
      return (
        <g>
          <ellipse cx="160" cy="100" rx="108" ry="24" fill="#022C22" fillOpacity="0.55" stroke="#FBBF24" strokeWidth="2" />
          <MiniDieSvg x={118} y={64} rot={-12} pips={6} />
          <MiniDieSvg x={160} y={54} rot={4} pips={5} />
          <MiniDieSvg x={202} y={64} rot={14} pips={6} />
          <rect x="86" y="102" width="66" height="22" rx="11" fill="#DC2626" stroke="#FDE68A" strokeWidth="1.5" />
          <text x="119" y="117" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFFFFF">TÀI</text>
          <rect x="168" y="102" width="66" height="22" rx="11" fill="#1E293B" stroke="#FDE68A" strokeWidth="1.5" />
          <text x="201" y="117" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FDE68A">XỈU</text>
        </g>
      );

    case 'snakesladders':
      return (
        <g>
          {/* Ladder */}
          <g stroke="#FDE047" strokeWidth="4" strokeLinecap="round">
            <line x1="94" y1="114" x2="124" y2="26" />
            <line x1="118" y1="114" x2="148" y2="26" />
            <line x1="99" y1="98" x2="123" y2="98" />
            <line x1="106" y1="78" x2="130" y2="78" />
            <line x1="113" y1="58" x2="137" y2="58" />
            <line x1="120" y1="38" x2="144" y2="38" />
          </g>
          {/* Cute coiled snake */}
          <path d="M214 32 C178 44 242 66 198 84 C172 94 214 110 236 112" fill="none" stroke="#4ADE80" strokeWidth="11" strokeLinecap="round" />
          <circle cx="216" cy="30" r="9" fill="#22C55E" />
          <circle cx="219" cy="28" r="2.2" fill="#FFFFFF" />
          <MiniDieSvg x={258} y={64} rot={14} pips={6} />
        </g>
      );

    case 'yahtzee':
      return (
        <g>
          <MiniDieSvg x={74} y={62} rot={-10} pips={6} />
          <MiniDieSvg x={117} y={54} rot={4} pips={6} />
          <MiniDieSvg x={160} y={60} rot={-4} pips={6} />
          <MiniDieSvg x={203} y={54} rot={8} pips={6} />
          <MiniDieSvg x={246} y={62} rot={-8} pips={6} />
          <rect x="96" y="98" width="128" height="24" rx="12" fill="#FDE047" />
          <text x="160" y="114" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1E3A8A">YAHTZEE! +50</text>
        </g>
      );

    case 'billiards':
      return (
        <g>
          {/* Cue stick */}
          <line x1="34" y1="104" x2="112" y2="78" stroke="#FDE68A" strokeWidth="6" strokeLinecap="round" />
          {/* Cue ball */}
          <circle cx="128" cy="72" r="14" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
          {/* Iconic 8-ball */}
          <circle cx="192" cy="64" r="24" fill="#09090B" stroke="#34D399" strokeWidth="2" />
          <circle cx="192" cy="64" r="10" fill="#FFFFFF" />
          <text x="192" y="69" textAnchor="middle" fontSize="13" fontWeight="900" fill="#09090B">8</text>
          {/* Accent balls */}
          <circle cx="236" cy="52" r="13" fill="#EF4444" />
          <circle cx="238" cy="84" r="13" fill="#F59E0B" />
        </g>
      );

    case 'pong':
      return (
        <g>
          <line x1="160" y1="18" x2="160" y2="122" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="3" strokeDasharray="8 8" />
          <rect x="64" y="34" width="12" height="58" rx="6" fill="#22D3EE" />
          <rect x="244" y="48" width="12" height="58" rx="6" fill="#EC4899" />
          <path d="M90 64 L162 42 L230 74" fill="none" stroke="#FDE047" strokeOpacity="0.45" strokeWidth="3" strokeDasharray="5 5" />
          <circle cx="164" cy="42" r="10" fill="#FDE047" stroke="#FFFFFF" strokeWidth="2" />
        </g>
      );

    case 'minesweeper':
      return (
        <g>
          <g transform="translate(86 22)">
            {[0, 1, 2, 3].map((c) =>
              [0, 1, 2].map((r) => {
                const isMine = c === 2 && r === 1;
                const isFlag = c === 1 && r === 0;
                const x = c * 36;
                const y = r * 32;
                return (
                  <g key={`${c}-${r}`} transform={`translate(${x} ${y})`}>
                    <rect
                      width="32"
                      height="28"
                      rx="6"
                      fill={isMine ? '#E11D48' : isFlag ? '#0F766E' : '#F8FAFC'}
                      fillOpacity={isMine || isFlag ? 0.95 : 0.85}
                    />
                    {isFlag && (
                      <path d="M12 22 V7 L24 12 L12 16" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1.5" />
                    )}
                    {isMine && (
                      <circle cx="16" cy="14" r="7" fill="#09090B" stroke="#FDE047" strokeWidth="2" />
                    )}
                    {!isMine && !isFlag && (c + r) % 2 === 1 && (
                      <text x="16" y="19" textAnchor="middle" fontSize="14" fontWeight="900" fill="#1D4ED8">
                        {((c + r) % 3) + 1}
                      </text>
                    )}
                  </g>
                );
              }),
            )}
          </g>
        </g>
      );

    case 'dotsboxes':
      return (
        <g>
          <rect x="108" y="34" width="52" height="44" rx="4" fill="#EC4899" fillOpacity="0.45" />
          <rect x="160" y="34" width="52" height="44" rx="4" fill="#38BDF8" fillOpacity="0.45" />
          <path d="M108 34 H212 V78 H108 Z M160 34 V112 M108 78 V112 H160" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          {[108, 160, 212].map((x) =>
            [34, 78, 112].map((y) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill="#FDE047" stroke="#1E1B4B" strokeWidth="2" />
            )),
          )}
        </g>
      );

    case 'hangman':
      return (
        <g>
          {/* Bamboo ink frame */}
          <path d="M84 114 V28 H144 V46" fill="none" stroke="#FDE68A" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="144" cy="58" r="12" fill="#F43F5E" stroke="#FDE68A" strokeWidth="2.5" />
          {/* Word guess tiles */}
          {['V', 'I', 'Ệ', 'T'].map((ch, idx) => (
            <g key={ch} transform={`translate(${174 + idx * 28} 70)`}>
              <rect x="-11" y="-16" width="22" height="30" rx="5" fill="#FFFBEB" />
              <text x="0" y="5" textAnchor="middle" fontSize="14" fontWeight="900" fill="#134E4A">{ch}</text>
            </g>
          ))}
        </g>
      );

    case 'game2048':
      return (
        <g>
          <rect x="82" y="18" width="156" height="104" rx="14" fill="#451A03" fillOpacity="0.55" stroke="#FDE68A" strokeWidth="2" />
          <rect x="92" y="28" width="64" height="38" rx="8" fill="#FEF3C7" />
          <text x="124" y="53" textAnchor="middle" fontSize="18" fontWeight="900" fill="#92400E">512</text>
          <rect x="164" y="28" width="64" height="38" rx="8" fill="#FDBA74" />
          <text x="196" y="53" textAnchor="middle" fontSize="18" fontWeight="900" fill="#7C2D12">1024</text>
          <rect x="92" y="74" width="136" height="38" rx="8" fill="#FACC15" stroke="#FFFFFF" strokeWidth="2" />
          <text x="160" y="100" textAnchor="middle" fontSize="22" fontWeight="900" fill="#451A03">2048</text>
        </g>
      );

    case 'truthordare':
      return (
        <g>
          {/* Wooden coaster + tilted glowing glass bottle */}
          <circle cx="160" cy="70" r="46" fill="#5A3219" stroke="#FDE68A" strokeWidth="3" />
          <g transform="translate(160 70) rotate(-26)">
            <rect x="34" y="-6" width="12" height="12" rx="2" fill="#D97706" />
            <path d="M-38 -14 H6 C16 -14 20 -7 28 -7 H36 V7 H28 C20 7 16 14 6 14 H-38 C-42 14 -44 10 -44 6 V-6 C-44 -10 -42 -14 -38 -14 Z" fill="#14B8A6" stroke="#99F6E4" strokeWidth="2" />
            <rect x="-22" y="-10" width="22" height="20" rx="3" fill="#FFF7ED" />
            <path d="M-11 6 C-17 1 -17 -5 -13 -5 C-11.5 -5 -11 -3.5 -11 -3 C-11 -3.5 -10.5 -5 -9 -5 C-5 -5 -5 1 -11 6 Z" fill="#E11D48" />
          </g>
          <circle cx="94" cy="40" r="6" fill="#F9A8D4" />
          <circle cx="228" cy="100" r="6" fill="#FDE047" />
        </g>
      );

    case 'minisoccer':
      return (
        <g>
          {/* Striped emerald stadium turf */}
          <rect x="26" y="16" width="268" height="108" rx="14" fill="#047857" stroke="#E2FBE8" strokeWidth="2.5" />
          <rect x="52" y="18" width="26" height="104" fill="#10B981" fillOpacity="0.22" />
          <rect x="104" y="18" width="26" height="104" fill="#10B981" fillOpacity="0.22" />
          <rect x="156" y="18" width="26" height="104" fill="#10B981" fillOpacity="0.22" />
          <rect x="208" y="18" width="26" height="104" fill="#10B981" fillOpacity="0.22" />
          <rect x="260" y="18" width="26" height="104" fill="#10B981" fillOpacity="0.22" />

          {/* Pitch markings: midfield line, penalty boxes, heart center circle */}
          <line x1="160" y1="16" x2="160" y2="124" stroke="#FFFFFF" strokeOpacity="0.72" strokeWidth="2" />
          <rect x="26" y="38" width="34" height="64" rx="4" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.8" />
          <rect x="260" y="38" width="34" height="64" rx="4" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.8" />
          <circle cx="160" cy="70" r="24" fill="#065F46" fillOpacity="0.35" stroke="#A7F3D0" strokeWidth="2" />
          <path
            d="M160 80 C148 71 148 61 154.5 60 C157.5 59.5 159.2 61.5 160 63.2 C160.8 61.5 162.5 59.5 165.5 60 C172 61 172 71 160 80 Z"
            fill="#FDE047"
            fillOpacity="0.38"
          />

          {/* Left Rose Goal & Right Cyan Goal */}
          <rect x="14" y="45" width="12" height="50" rx="4" fill="#FB7185" fillOpacity="0.35" stroke="#FDA4AF" strokeWidth="2.4" />
          <line x1="14" y1="57" x2="26" y2="57" stroke="#FFE4E6" strokeOpacity="0.55" strokeWidth="1" />
          <line x1="14" y1="70" x2="26" y2="70" stroke="#FFE4E6" strokeOpacity="0.55" strokeWidth="1" />
          <line x1="14" y1="83" x2="26" y2="83" stroke="#FFE4E6" strokeOpacity="0.55" strokeWidth="1" />

          <rect x="294" y="45" width="12" height="50" rx="4" fill="#38BDF8" fillOpacity="0.35" stroke="#7DD3FC" strokeWidth="2.4" />
          <line x1="294" y1="57" x2="306" y2="57" stroke="#E0F2FE" strokeOpacity="0.55" strokeWidth="1" />
          <line x1="294" y1="70" x2="306" y2="70" stroke="#E0F2FE" strokeOpacity="0.55" strokeWidth="1" />
          <line x1="294" y1="83" x2="306" y2="83" stroke="#E0F2FE" strokeOpacity="0.55" strokeWidth="1" />

          {/* Two opposing strikers (Rose P1 vs Cyan P2) */}
          <g transform="translate(98 78)">
            <circle cx="0" cy="0" r="16" fill="#F43F5E" fillOpacity="0.28" />
            <circle cx="0" cy="0" r="11.5" fill="#E11D48" stroke="#FFF1F2" strokeWidth="2.4" />
            <circle cx="0" cy="0" r="4.5" fill="#FFE4E6" />
          </g>
          <g transform="translate(222 62)">
            <circle cx="0" cy="0" r="16" fill="#38BDF8" fillOpacity="0.28" />
            <circle cx="0" cy="0" r="11.5" fill="#0284C7" stroke="#E0F2FE" strokeWidth="2.4" />
            <circle cx="0" cy="0" r="4.5" fill="#BAE6FD" />
          </g>

          {/* Speed trail + Crisp soccer ball */}
          <path d="M116 74 Q138 66 156 64" fill="none" stroke="#FEF08A" strokeWidth="3.2" strokeLinecap="round" strokeOpacity="0.82" />
          <path d="M122 82 Q142 75 158 72" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.65" />
          <g transform="translate(170 64)">
            <circle cx="0" cy="0" r="13.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
            <polygon points="0,-6 5.5,-2 3.5,4.8 -3.5,4.8 -5.5,-2" fill="#0F172A" />
            <line x1="0" y1="-6" x2="0" y2="-13" stroke="#0F172A" strokeWidth="1.4" />
            <line x1="5.5" y1="-2" x2="12.2" y2="-4.5" stroke="#0F172A" strokeWidth="1.4" />
            <line x1="-5.5" y1="-2" x2="-12.2" y2="-4.5" stroke="#0F172A" strokeWidth="1.4" />
            <line x1="3.5" y1="4.8" x2="8.2" y2="10.8" stroke="#0F172A" strokeWidth="1.4" />
            <line x1="-3.5" y1="4.8" x2="-8.2" y2="10.8" stroke="#0F172A" strokeWidth="1.4" />
          </g>
          <circle cx="192" cy="44" r="3" fill="#FEF08A" />
          <circle cx="136" cy="46" r="2.2" fill="#FFFFFF" fillOpacity="0.8" />
        </g>
      );

    case 'tetrisduel':
      return (
        <g>
          {/* Midnight duel board frame + faint grid */}
          <rect x="86" y="12" width="148" height="116" rx="12" fill="#0F172A" fillOpacity="0.86" stroke="#818CF8" strokeWidth="2.2" />
          {[104, 122, 140, 158, 176, 194, 212].map((gx) => (
            <line key={gx} x1={gx} y1="14" x2={gx} y2="126" stroke="#6366F1" strokeOpacity="0.2" strokeWidth="1" />
          ))}
          {[32, 50, 68, 86, 104].map((gy) => (
            <line key={gy} x1="88" y1={gy} x2="232" y2={gy} stroke="#6366F1" strokeOpacity="0.2" strokeWidth="1" />
          ))}

          {/* Glowing rose heart-garbage bottom row (gap at col 5) */}
          {[90, 108, 126, 144, 180, 198, 216].map((bx) => (
            <g key={bx} transform={`translate(${bx} 107)`}>
              <rect x="0" y="0" width="16" height="16" rx="3.5" fill="#E11D48" stroke="#FDA4AF" strokeWidth="1.4" />
              <path
                d="M8 12.2 C4.5 9.6 4.5 6.3 6.5 6 C7.3 5.9 7.8 6.5 8 7 C8.2 6.5 8.7 5.9 9.5 6 C11.5 6.3 11.5 9.6 8 12.2 Z"
                fill="#FFE4E6"
              />
            </g>
          ))}

          {/* Stacked neon blocks */}
          {/* Amber L-blocks left */}
          <rect x="90" y="89" width="16" height="16" rx="3.5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.3" />
          <rect x="108" y="89" width="16" height="16" rx="3.5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.3" />
          <rect x="90" y="71" width="16" height="16" rx="3.5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.3" />
          {/* Emerald S-blocks center-right */}
          <rect x="180" y="89" width="16" height="16" rx="3.5" fill="#10B981" stroke="#D1FAE5" strokeWidth="1.3" />
          <rect x="198" y="89" width="16" height="16" rx="3.5" fill="#10B981" stroke="#D1FAE5" strokeWidth="1.3" />
          <rect x="198" y="71" width="16" height="16" rx="3.5" fill="#10B981" stroke="#D1FAE5" strokeWidth="1.3" />
          <rect x="216" y="71" width="16" height="16" rx="3.5" fill="#10B981" stroke="#D1FAE5" strokeWidth="1.3" />
          {/* Sky O-block far right */}
          <rect x="216" y="89" width="16" height="16" rx="3.5" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.3" />

          {/* Ghost drop preview for falling T-piece */}
          <line x1="152" y1="54" x2="152" y2="88" stroke="#F0ABFC" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x="126" y="89" width="16" height="16" rx="3.5" fill="none" stroke="#F0ABFC" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="3 2" />
          <rect x="144" y="89" width="16" height="16" rx="3.5" fill="none" stroke="#F0ABFC" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="3 2" />
          <rect x="162" y="89" width="16" height="16" rx="3.5" fill="none" stroke="#F0ABFC" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="3 2" />

          {/* Falling vibrant neon T-tetromino */}
          <g>
            <rect x="144" y="20" width="16" height="16" rx="3.5" fill="#E879F9" stroke="#FDF4FF" strokeWidth="1.5" />
            <rect x="126" y="38" width="16" height="16" rx="3.5" fill="#D946EF" stroke="#FDF4FF" strokeWidth="1.5" />
            <rect x="144" y="38" width="16" height="16" rx="3.5" fill="#E879F9" stroke="#FDF4FF" strokeWidth="1.5" />
            <rect x="162" y="38" width="16" height="16" rx="3.5" fill="#D946EF" stroke="#FDF4FF" strokeWidth="1.5" />
          </g>

          {/* Left NEXT Cyan I-piece preview pod */}
          <rect x="30" y="30" width="42" height="78" rx="10" fill="#1E1B4B" fillOpacity="0.72" stroke="#38BDF8" strokeWidth="1.6" />
          {[40, 56, 72, 88].map((iy) => (
            <rect key={iy} x="44" y={iy} width="14" height="14" rx="3" fill="#22D3EE" stroke="#ECFEFF" strokeWidth="1.2" />
          ))}

          {/* Right Duel Attack Spark Pod */}
          <rect x="248" y="30" width="42" height="78" rx="10" fill="#1E1B4B" fillOpacity="0.72" stroke="#FB7185" strokeWidth="1.6" />
          <path d="M269 66 C257 57 257 46 264 45 C267 44.5 268.3 46.8 269 48.2 C269.7 46.8 271 44.5 274 45 C281 46 281 57 269 66 Z" fill="#FB7185" />
          <polygon points="269,72 273,82 283,82 275,88 278,98 269,92 260,98 263,88 255,82 265,82" fill="#FDE047" />
        </g>
      );

    case 'bubbleshooter':
      return (
        <g>
          {/* Neon arena frame */}
          <rect x="44" y="10" width="232" height="120" rx="16" fill="#0F172A" fillOpacity="0.65" stroke="#A78BFA" strokeOpacity="0.75" strokeWidth="2" />

          {/* Hex cluster of glossy pastel-neon candy bubbles */}
          {[
            { cx: 74, cy: 28, fill: '#FB7185', rim: '#FFE4E6' },
            { cx: 102, cy: 28, fill: '#FB7185', rim: '#FFE4E6' },
            { cx: 130, cy: 28, fill: '#22D3EE', rim: '#CFFAFE' },
            { cx: 158, cy: 28, fill: '#FACC15', rim: '#FEF9C3' },
            { cx: 186, cy: 28, fill: '#C084FC', rim: '#F3E8FF' },
            { cx: 214, cy: 28, fill: '#34D399', rim: '#D1FAE5' },
            { cx: 242, cy: 28, fill: '#FB923C', rim: '#FFEDD5' },
            { cx: 88, cy: 50, fill: '#22D3EE', rim: '#CFFAFE' },
            { cx: 116, cy: 50, fill: '#FACC15', rim: '#FEF9C3' },
            { cx: 144, cy: 50, fill: '#34D399', rim: '#D1FAE5' },
            { cx: 172, cy: 50, fill: '#FB7185', rim: '#FFE4E6' },
            { cx: 200, cy: 50, fill: '#FB7185', rim: '#FFE4E6' },
            { cx: 228, cy: 50, fill: '#22D3EE', rim: '#CFFAFE' },
            { cx: 102, cy: 72, fill: '#C084FC', rim: '#F3E8FF' },
            { cx: 186, cy: 72, fill: '#FB7185', rim: '#FFE4E6' },
          ].map((b, idx) => (
            <g key={idx} transform={`translate(${b.cx} ${b.cy})`}>
              <circle cx="0" cy="0" r="13" fill={b.fill} stroke={b.rim} strokeWidth="1.5" />
              <ellipse cx="-4.2" cy="-4.5" rx="4.2" ry="2.4" transform="rotate(-32 -4.2 -4.5)" fill="#FFFFFF" fillOpacity="0.72" />
              <circle cx="4.5" cy="4.5" r="1.6" fill="#FFFFFF" fillOpacity="0.4" />
            </g>
          ))}

          {/* Target pop burst ring around rose cluster */}
          <circle cx="186" cy="60" r="24" fill="none" stroke="#FEF08A" strokeWidth="1.8" strokeDasharray="5 4" strokeOpacity="0.85" />
          <circle cx="212" cy="70" r="3" fill="#FEF08A" />
          <circle cx="160" cy="70" r="2.4" fill="#FFFFFF" />

          {/* Dotted wall-bounce aim laser */}
          <polyline
            points="160,116 266,80 198,64"
            fill="none"
            stroke="#67E8F9"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="5 6"
          />
          <circle cx="266" cy="80" r="4" fill="#67E8F9" />

          {/* Cute heart bubble launcher at bottom center */}
          <g transform="translate(160 116)">
            <circle cx="0" cy="0" r="19" fill="#312E81" stroke="#F472B6" strokeWidth="2.4" />
            <circle cx="0" cy="0" r="13" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.6" />
            <path
              d="M0 5.5 C-5.5 1.5 -5.5 -3.5 -2.3 -4 C-1 -4.2 -0.3 -3.2 0 -2.4 C0.3 -3.2 1 -4.2 2.3 -4 C5.5 -3.5 5.5 1.5 0 5.5 Z"
              fill="#FFF1F2"
            />
          </g>
          {/* Next bubble swap orb */}
          <g transform="translate(124 116)">
            <circle cx="0" cy="0" r="9.5" fill="#22D3EE" stroke="#ECFEFF" strokeWidth="1.4" />
            <ellipse cx="-3" cy="-3" rx="3" ry="1.6" transform="rotate(-30 -3 -3)" fill="#FFFFFF" fillOpacity="0.7" />
          </g>
        </g>
      );

    case 'lovematch':
      return (
        <g>
          {/* Radiant center compatibility glow rings */}
          <circle cx="160" cy="70" r="52" fill="#FDE047" fillOpacity="0.14" />
          <circle cx="160" cy="70" r="36" fill="none" stroke="#FDE68A" strokeOpacity="0.45" strokeWidth="1.8" strokeDasharray="5 5" />

          {/* Left glowing secret love letter card */}
          <g transform="translate(100 72) rotate(-12)">
            <rect x="-42" y="-30" width="84" height="60" rx="11" fill="#FFF1F2" stroke="#FDA4AF" strokeWidth="2.4" />
            <polyline points="-38,-25 0,4 38,-25" fill="none" stroke="#FB7185" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="-36" y1="24" x2="-12" y2="4" stroke="#FECDD3" strokeWidth="1.6" />
            <line x1="36" y1="24" x2="12" y2="4" stroke="#FECDD3" strokeWidth="1.6" />
            <circle cx="0" cy="5" r="11" fill="#E11D48" stroke="#FFF1F2" strokeWidth="2" />
            <path
              d="M0 10 C-5 6.4 -5 2 -2.2 1.6 C-1 1.4 -0.3 2.3 0 3 C0.3 2.3 1 1.4 2.2 1.6 C5 2 5 6.4 0 10 Z"
              fill="#FFFFFF"
            />
          </g>

          {/* Right glowing secret love letter card */}
          <g transform="translate(220 72) rotate(12)">
            <rect x="-42" y="-30" width="84" height="60" rx="11" fill="#FAF5FF" stroke="#FDE68A" strokeWidth="2.4" />
            <polyline points="-38,-25 0,4 38,-25" fill="none" stroke="#C084FC" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="-36" y1="24" x2="-12" y2="4" stroke="#E9D5FF" strokeWidth="1.6" />
            <line x1="36" y1="24" x2="12" y2="4" stroke="#E9D5FF" strokeWidth="1.6" />
            <circle cx="0" cy="5" r="11" fill="#9333EA" stroke="#FAF5FF" strokeWidth="2" />
            <path
              d="M0 10 C-5 6.4 -5 2 -2.2 1.6 C-1 1.4 -0.3 2.3 0 3 C0.3 2.3 1 1.4 2.2 1.6 C5 2 5 6.4 0 10 Z"
              fill="#FEF08A"
            />
          </g>

          {/* Center golden twin-heart match badge */}
          <g transform="translate(160 66)">
            <circle cx="0" cy="0" r="24" fill="#9F1239" stroke="#FDE047" strokeWidth="2.8" />
            <path
              d="M0 11 C-13 2 -13 -9 -6.2 -10 C-2.8 -10.5 -0.8 -8.2 0 -6.4 C0.8 -8.2 2.8 -10.5 6.2 -10 C13 -9 13 2 0 11 Z"
              fill="#FDE047"
            />
          </g>
          <rect x="134" y="96" width="52" height="20" rx="10" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.8" />
          <text x="160" y="110" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#9F1239">100%</text>

          {/* Floating spark stars */}
          <polygon points="160,18 162.5,24 169,24 163.8,27.8 165.8,34 160,30.2 154.2,34 156.2,27.8 151,24 157.5,24" fill="#FEF08A" />
          <circle cx="132" cy="30" r="2.6" fill="#FBCFE8" />
          <circle cx="188" cy="30" r="2.6" fill="#FDE68A" />
        </g>
      );

    case 'snakebattle':
      return (
        <g>
          {/* Dark cyber-neon arena grid */}
          <rect x="24" y="14" width="272" height="112" rx="14" fill="#090D1F" fillOpacity="0.86" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="2" />
          {[58, 92, 126, 160, 194, 228, 262].map((gx) => (
            <line key={gx} x1={gx} y1="16" x2={gx} y2="124" stroke="#6366F1" strokeOpacity="0.18" strokeWidth="1" />
          ))}
          {[42, 70, 98].map((gy) => (
            <line key={gy} x1="26" y1={gy} x2="294" y2={gy} stroke="#6366F1" strokeOpacity="0.18" strokeWidth="1" />
          ))}

          {/* Rose-Coral Neon Snake (P1) curving toward golden star */}
          <path
            d="M44 102 C62 102 68 72 90 72 C108 72 108 50 128 50"
            fill="none"
            stroke="#FB7185"
            strokeOpacity="0.3"
            strokeWidth="19"
            strokeLinecap="round"
          />
          <path
            d="M44 102 C62 102 68 72 90 72 C108 72 108 50 128 50"
            fill="none"
            stroke="#F43F5E"
            strokeWidth="11.5"
            strokeLinecap="round"
          />
          <path
            d="M44 102 C62 102 68 72 90 72 C108 72 108 50 128 50"
            fill="none"
            stroke="#FFE4E6"
            strokeOpacity="0.55"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="2 11"
          />
          {/* P1 Snake Head */}
          <g transform="translate(131 50)">
            <line x1="8" y1="0" x2="15" y2="-2.5" stroke="#FDA4AF" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="8" y1="0" x2="15" y2="2.5" stroke="#FDA4AF" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="0" cy="0" r="8.5" fill="#FB7185" stroke="#FFF1F2" strokeWidth="1.8" />
            <circle cx="2.8" cy="-3" r="2.2" fill="#FFFFFF" />
            <circle cx="3.4" cy="-3" r="1.1" fill="#0F172A" />
            <circle cx="2.8" cy="3" r="2.2" fill="#FFFFFF" />
            <circle cx="3.4" cy="3" r="1.1" fill="#0F172A" />
          </g>

          {/* Sky-Cyan Neon Snake (P2) curving from right */}
          <path
            d="M276 38 C258 38 254 70 232 70 C214 70 214 92 194 92"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.3"
            strokeWidth="19"
            strokeLinecap="round"
          />
          <path
            d="M276 38 C258 38 254 70 232 70 C214 70 214 92 194 92"
            fill="none"
            stroke="#06B6D4"
            strokeWidth="11.5"
            strokeLinecap="round"
          />
          <path
            d="M276 38 C258 38 254 70 232 70 C214 70 214 92 194 92"
            fill="none"
            stroke="#CFFAFE"
            strokeOpacity="0.55"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="2 11"
          />
          {/* P2 Snake Head */}
          <g transform="translate(191 92)">
            <line x1="-8" y1="0" x2="-15" y2="-2.5" stroke="#7DD3FC" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="-8" y1="0" x2="-15" y2="2.5" stroke="#7DD3FC" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="0" cy="0" r="8.5" fill="#22D3EE" stroke="#ECFEFF" strokeWidth="1.8" />
            <circle cx="-2.8" cy="-3" r="2.2" fill="#FFFFFF" />
            <circle cx="-3.4" cy="-3" r="1.1" fill="#0F172A" />
            <circle cx="-2.8" cy="3" r="2.2" fill="#FFFFFF" />
            <circle cx="-3.4" cy="3" r="1.1" fill="#0F172A" />
          </g>

          {/* Glowing Golden Star pickup */}
          <g transform="translate(172 46)">
            <circle cx="0" cy="0" r="16" fill="#FDE047" fillOpacity="0.22" />
            <polygon
              points="0,-11 3.3,-3.6 11,-3.6 4.8,1.2 7.2,9 0,4.5 -7.2,9 -4.8,1.2 -11,-3.6 -3.3,-3.6"
              fill="#FACC15"
              stroke="#FEF9C3"
              strokeWidth="1.4"
            />
          </g>

          {/* Crimson Strawberry pickup */}
          <g transform="translate(148 94)">
            <circle cx="0" cy="0" r="14" fill="#FB7185" fillOpacity="0.2" />
            <path d="M0 -8 C7 -8 10 -2 7 5 C4.5 10 -4.5 10 -7 5 C-10 -2 -7 -8 0 -8 Z" fill="#E11D48" stroke="#FFE4E6" strokeWidth="1.4" />
            <path d="M-5 -7 Q0 -11 5 -7 Q0 -4 -5 -7 Z" fill="#22C55E" />
            <circle cx="-2.5" cy="-1" r="1" fill="#FEF08A" />
            <circle cx="2.5" cy="0" r="1" fill="#FEF08A" />
            <circle cx="0" cy="4" r="1" fill="#FEF08A" />
          </g>
        </g>
      );

    case 'suikaduel':
      return (
        <g>
          {/* Cozy wooden fruit crate */}
          <rect x="64" y="18" width="192" height="110" rx="14" fill="#FEF3C7" fillOpacity="0.2" stroke="#FDE68A" strokeWidth="3.5" />
          <rect x="70" y="24" width="180" height="98" rx="10" fill="#451A03" fillOpacity="0.58" />
          {/* Top danger dashed line */}
          <line x1="74" y1="36" x2="246" y2="36" stroke="#FDA4AF" strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="5 4" />

          {/* Big smiling Kawaii Watermelon (bottom-left) */}
          <g transform="translate(128 92)">
            <circle cx="0" cy="0" r="28" fill="#15803D" stroke="#BBF7D0" strokeWidth="2.2" />
            <path d="M-14 -24 Q-6 0 -14 24" fill="none" stroke="#4ADE80" strokeOpacity="0.65" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M14 -24 Q6 0 14 24" fill="none" stroke="#4ADE80" strokeOpacity="0.65" strokeWidth="3.2" strokeLinecap="round" />
            <ellipse cx="-10" cy="-12" rx="6" ry="3.5" transform="rotate(-30 -10 -12)" fill="#FFFFFF" fillOpacity="0.45" />
            <circle cx="-7" cy="1" r="2.4" fill="#0F172A" />
            <circle cx="7" cy="1" r="2.4" fill="#0F172A" />
            <circle cx="-12" cy="5" r="3" fill="#FDA4AF" fillOpacity="0.8" />
            <circle cx="12" cy="5" r="3" fill="#FDA4AF" fillOpacity="0.8" />
            <path d="M-4 5 Q0 9 4 5" fill="none" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />
          </g>

          {/* Plump Kawaii Peach (bottom-right) */}
          <g transform="translate(186 96)">
            <circle cx="0" cy="0" r="22" fill="#FB7185" stroke="#FFE4E6" strokeWidth="2" />
            <ellipse cx="-7" cy="-8" rx="5.5" ry="3" transform="rotate(-28 -7 -8)" fill="#FFF1F2" fillOpacity="0.65" />
            <path d="M2 -22 Q9 -28 12 -20 Q6 -17 2 -22 Z" fill="#4ADE80" />
            <circle cx="-5.5" cy="1" r="2" fill="#0F172A" />
            <circle cx="5.5" cy="1" r="2" fill="#0F172A" />
            <path d="M-3 5 Q0 8 3 5" fill="none" stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round" />
          </g>

          {/* Zesty Kawaii Orange (mid-right) */}
          <g transform="translate(216 64)">
            <circle cx="0" cy="0" r="17" fill="#F97316" stroke="#FFEDD5" strokeWidth="1.8" />
            <ellipse cx="-5" cy="-6" rx="4.2" ry="2.2" transform="rotate(-30 -5 -6)" fill="#FFFFFF" fillOpacity="0.6" />
            <circle cx="-4.2" cy="1" r="1.7" fill="#0F172A" />
            <circle cx="4.2" cy="1" r="1.7" fill="#0F172A" />
            <path d="M-2.5 4.2 Q0 6.8 2.5 4.2" fill="none" stroke="#0F172A" strokeWidth="1.4" strokeLinecap="round" />
          </g>

          {/* Sweet Kawaii Strawberry (center) */}
          <g transform="translate(166 60)">
            <circle cx="0" cy="0" r="13.5" fill="#E11D48" stroke="#FFE4E6" strokeWidth="1.6" />
            <path d="M-6 -12 Q0 -17 6 -12 Q0 -9 -6 -12 Z" fill="#22C55E" />
            <circle cx="-3.5" cy="1" r="1.5" fill="#FFFFFF" />
            <circle cx="3.5" cy="1" r="1.5" fill="#FFFFFF" />
            <path d="M-2 4 Q0 6 2 4" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
          </g>

          {/* Dropping Cherry with aim drop guide */}
          <line x1="106" y1="14" x2="106" y2="42" stroke="#FEF08A" strokeOpacity="0.7" strokeWidth="1.6" strokeDasharray="3 3" />
          <g transform="translate(106 50)">
            <circle cx="0" cy="0" r="10.5" fill="#BE123C" stroke="#FECDD3" strokeWidth="1.6" />
            <ellipse cx="-3.5" cy="-3.5" rx="3" ry="1.8" transform="rotate(-30 -3.5 -3.5)" fill="#FFFFFF" fillOpacity="0.7" />
            <path d="M0 -10 Q4 -16 9 -14" fill="none" stroke="#86EFAC" strokeWidth="1.8" strokeLinecap="round" />
          </g>

          {/* Merge Sparkles */}
          <polygon points="154,32 156,37 161,37 157,40 158.5,45 154,42 149.5,45 151,40 147,37 152,37" fill="#FEF08A" />
          <circle cx="242" cy="46" r="3" fill="#FEF08A" />
          <circle cx="84" cy="76" r="2.6" fill="#FDE68A" />
        </g>
      );

    case 'darts':
      return (
        <g>
          {/* Dramatic spotlight cone */}
          <polygon points="160,0 76,140 244,140" fill="#FEF08A" fillOpacity="0.09" />

          {/* Tournament Bristle Dartboard */}
          <g transform="translate(152 72)">
            <circle cx="0" cy="0" r="56" fill="#0F172A" stroke="#FDE68A" strokeWidth="3" />
            {/* Alternating Double Ring */}
            <circle cx="0" cy="0" r="46" fill="#FFFBEB" stroke="#DC2626" strokeWidth="6" />
            <circle cx="0" cy="0" r="46" fill="none" stroke="#16A34A" strokeWidth="6" strokeDasharray="14.45 14.45" />
            {/* Alternating sector dark wedges */}
            {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
              <path
                key={deg}
                d="M0 0 L-7 -43 A43 43 0 0 1 7 -43 Z"
                transform={`rotate(${deg})`}
                fill="#1E293B"
              />
            ))}
            {/* Triple Ring */}
            <circle cx="0" cy="0" r="28" fill="none" stroke="#DC2626" strokeWidth="5.5" />
            <circle cx="0" cy="0" r="28" fill="none" stroke="#16A34A" strokeWidth="5.5" strokeDasharray="8.8 8.8" />
            {/* Wire spider rings & center bulls */}
            <circle cx="0" cy="0" r="43" fill="none" stroke="#CBD5E1" strokeOpacity="0.6" strokeWidth="1" />
            <circle cx="0" cy="0" r="13" fill="#16A34A" stroke="#FDE68A" strokeWidth="1.6" />
            <circle cx="0" cy="0" r="6.5" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.6" />
            {/* Top sector number 20 */}
            <text x="0" y="-47" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FEF08A">20</text>
          </g>

          {/* Bullseye impact glow lines */}
          <g transform="translate(152 72)">
            <line x1="-18" y1="-10" x2="-11" y2="-6" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" />
            <line x1="-16" y1="12" x2="-10" y2="8" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" />
            <line x1="6" y1="18" x2="4" y2="11" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" />
          </g>

          {/* Glowing dart stuck dead-center in Bullseye */}
          <g transform="translate(152 72) rotate(-32)">
            <line x1="0" y1="0" x2="18" y2="0" stroke="#E2E8F0" strokeWidth="2.4" strokeLinecap="round" />
            <rect x="16" y="-4" width="24" height="8" rx="4" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.4" />
            <line x1="22" y1="-4" x2="22" y2="4" stroke="#92400E" strokeWidth="1.2" />
            <line x1="28" y1="-4" x2="28" y2="4" stroke="#92400E" strokeWidth="1.2" />
            <line x1="34" y1="-4" x2="34" y2="4" stroke="#92400E" strokeWidth="1.2" />
            <rect x="40" y="-2.2" width="18" height="4.4" rx="2" fill="#F8FAFC" />
            {/* Rose feathered flight */}
            <polygon points="52,-2 74,-14 68,0 74,14 52,2" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.5" />
          </g>

          {/* Crisp BULL 50 Callout Badge */}
          <rect x="218" y="88" width="68" height="24" rx="12" fill="#FEF08A" stroke="#F59E0B" strokeWidth="2" />
          <text x="252" y="104" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#7F1D1D">BULL 50</text>
        </g>
      );

    case 'rhythmtap':
      return (
        <g>
          {/* Perspective 4-lane neon rhythm highway */}
          <polygon points="108,10 212,10 276,130 44,130" fill="#0F172A" fillOpacity="0.82" stroke="#F472B6" strokeOpacity="0.7" strokeWidth="2" />
          {/* Lane dividers */}
          <line x1="134" y1="10" x2="102" y2="130" stroke="#F472B6" strokeOpacity="0.35" strokeWidth="1.4" />
          <line x1="160" y1="10" x2="160" y2="130" stroke="#FDE047" strokeOpacity="0.35" strokeWidth="1.4" />
          <line x1="186" y1="10" x2="218" y2="130" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1.4" />

          {/* Glowing horizontal judgment bar */}
          <line x1="56" y1="106" x2="264" y2="106" stroke="#FEF08A" strokeWidth="3" strokeOpacity="0.88" />

          {/* 4 Thumb tap pads */}
          {[
            { cx: 80, fill: '#FB7185', rim: '#FFE4E6' },
            { cx: 133, fill: '#FACC15', rim: '#FEF9C3' },
            { cx: 187, fill: '#38BDF8', rim: '#E0F2FE' },
            { cx: 240, fill: '#C084FC', rim: '#F3E8FF' },
          ].map((pad, idx) => (
            <g key={idx} transform={`translate(${pad.cx} 106)`}>
              <ellipse cx="0" cy="0" rx="19" ry="7.5" fill={pad.fill} fillOpacity="0.32" stroke={pad.rim} strokeWidth="2" />
              <ellipse cx="0" cy="0" rx="10" ry="3.8" fill={pad.fill} />
            </g>
          ))}

          {/* Falling pastel-neon heart-note tiles */}
          {/* Lane 1 rose note */}
          <g transform="translate(106 54)">
            <rect x="-15" y="-8" width="30" height="16" rx="7" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.6" />
            <path d="M0 4.5 C-4.8 1 -4.8 -3 -2 -3.4 C-0.8 -3.6 -0.3 -2.6 0 -2 C0.3 -2.6 0.8 -3.6 2 -3.4 C4.8 -3 4.8 1 0 4.5 Z" fill="#FFFFFF" />
          </g>
          {/* Lane 2 gold note */}
          <g transform="translate(144 32)">
            <rect x="-13" y="-7" width="26" height="14" rx="6" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="3" fill="#92400E" />
          </g>
          {/* Lane 3 cyan note hitting PERFECT burst! */}
          <g transform="translate(187 96)">
            <circle cx="0" cy="0" r="20" fill="#38BDF8" fillOpacity="0.24" stroke="#FEF08A" strokeWidth="1.6" strokeDasharray="4 4" />
            <rect x="-17" y="-8" width="34" height="16" rx="7.5" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="1.8" />
            <path d="M0 4.5 C-4.8 1 -4.8 -3 -2 -3.4 C-0.8 -3.6 -0.3 -2.6 0 -2 C0.3 -2.6 0.8 -3.6 2 -3.4 C4.8 -3 4.8 1 0 4.5 Z" fill="#FEF08A" />
          </g>
          {/* Lane 4 violet note */}
          <g transform="translate(216 62)">
            <rect x="-15" y="-8" width="30" height="16" rx="7" fill="#A855F7" stroke="#F3E8FF" strokeWidth="1.6" />
            <path d="M0 4.5 C-4.8 1 -4.8 -3 -2 -3.4 C-0.8 -3.6 -0.3 -2.6 0 -2 C0.3 -2.6 0.8 -3.6 2 -3.4 C4.8 -3 4.8 1 0 4.5 Z" fill="#FFFFFF" />
          </g>

          {/* Floating musical eighth-notes flanking the highway */}
          <g transform="translate(52 52)" fill="#F9A8D4">
            <ellipse cx="0" cy="8" rx="5.5" ry="4" transform="rotate(-20 0 8)" />
            <rect x="4" y="-12" width="2.6" height="20" rx="1" />
            <path d="M6 -12 Q16 -10 15 -2 Q11 -6 6 -6 Z" />
          </g>
          <g transform="translate(264 44)" fill="#FEF08A">
            <ellipse cx="0" cy="8" rx="5.5" ry="4" transform="rotate(-20 0 8)" />
            <rect x="4" y="-12" width="2.6" height="20" rx="1" />
            <path d="M6 -12 Q16 -10 15 -2 Q11 -6 6 -6 Z" />
          </g>
          <circle cx="44" cy="86" r="2.8" fill="#67E8F9" />
          <circle cx="278" cy="82" r="3" fill="#F9A8D4" />
        </g>
      );

    case 'whackamole':
      return (
        <g>
          {/* Sunny rolling meadow hill */}
          <path d="M0 96 Q80 68 160 88 Q240 104 320 82 L320 140 L0 140 Z" fill="#14532D" fillOpacity="0.45" />
          <path d="M0 108 Q110 88 210 106 Q270 116 320 100 L320 140 L0 140 Z" fill="#166534" fillOpacity="0.55" />

          {/* Left Burrow + Cute Brown Mole */}
          <g transform="translate(82 96)">
            <ellipse cx="0" cy="14" rx="34" ry="11" fill="#451A03" stroke="#92400E" strokeWidth="2.4" />
            <path d="M-20 12 C-20 -18 20 -18 20 12 Z" fill="#92400E" stroke="#FDE68A" strokeWidth="1.8" />
            <ellipse cx="0" cy="3" rx="11" ry="7.5" fill="#FED7AA" />
            <ellipse cx="0" cy="-1" rx="4.5" ry="3.2" fill="#FB7185" />
            <circle cx="-7.5" cy="-6" r="2.4" fill="#0F172A" />
            <circle cx="7.5" cy="-6" r="2.4" fill="#0F172A" />
            <circle cx="-13" cy="1" r="2.8" fill="#FDA4AF" fillOpacity="0.75" />
            <circle cx="13" cy="1" r="2.8" fill="#FDA4AF" fillOpacity="0.75" />
            <ellipse cx="0" cy="15" rx="34" ry="6" fill="#78350F" />
          </g>

          {/* Center Burrow + Radiant Golden Crown Mole */}
          <g transform="translate(166 86)">
            <circle cx="0" cy="-6" r="34" fill="#FEF08A" fillOpacity="0.2" />
            <ellipse cx="0" cy="20" rx="40" ry="13" fill="#451A03" stroke="#F59E0B" strokeWidth="2.6" />
            <path d="M-24 18 C-24 -22 24 -22 24 18 Z" fill="#F59E0B" stroke="#FEF9C3" strokeWidth="2" />
            {/* Tiny golden crown */}
            <polygon points="-12,-14 -14,-28 -5,-21 0,-30 5,-21 14,-28 12,-14" fill="#FDE047" stroke="#92400E" strokeWidth="1.4" />
            <ellipse cx="0" cy="5" rx="13" ry="8.5" fill="#FEF3C7" />
            <ellipse cx="0" cy="1" rx="5" ry="3.5" fill="#E11D48" />
            <circle cx="-9" cy="-5" r="2.8" fill="#0F172A" />
            <circle cx="9" cy="-5" r="2.8" fill="#0F172A" />
            <circle cx="-15" cy="3" r="3.4" fill="#FB7185" fillOpacity="0.8" />
            <circle cx="15" cy="3" r="3.4" fill="#FB7185" fillOpacity="0.8" />
            <ellipse cx="0" cy="21" rx="40" ry="7" fill="#78350F" />
          </g>

          {/* Right Burrow (empty ready burrow) */}
          <g transform="translate(248 106)">
            <ellipse cx="0" cy="8" rx="30" ry="10" fill="#451A03" stroke="#92400E" strokeWidth="2" />
            <ellipse cx="0" cy="11" rx="30" ry="5" fill="#78350F" />
          </g>

          {/* Toy Mallet + Star-Pow Burst */}
          <g transform="translate(226 42) rotate(-28)">
            <rect x="-4" y="10" width="8" height="44" rx="4" fill="#FDE68A" stroke="#92400E" strokeWidth="1.6" />
            <rect x="-24" y="-12" width="48" height="24" rx="9" fill="#E11D48" stroke="#FFE4E6" strokeWidth="2.2" />
            <rect x="-20" y="-8" width="12" height="16" rx="4" fill="#FACC15" />
            <rect x="8" y="-8" width="12" height="16" rx="4" fill="#FACC15" />
          </g>
          <polygon points="196,42 200,50 209,50 202,55 205,64 196,59 187,64 190,55 183,50 192,50" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.2" />
        </g>
      );

    case 'flappyduel':
      return (
        <g>
          {/* Soft floating clouds */}
          <g fill="#FFFFFF" fillOpacity="0.28">
            <ellipse cx="64" cy="34" rx="22" ry="9" />
            <ellipse cx="78" cy="30" rx="14" ry="8" />
            <ellipse cx="258" cy="28" rx="24" ry="9" />
            <ellipse cx="244" cy="24" rx="14" ry="7" />
          </g>

          {/* Glossy Emerald Pipes (left-center & right) */}
          <g>
            {/* Pipe Pair 1 */}
            <rect x="116" y="0" width="32" height="32" fill="#10B981" stroke="#D1FAE5" strokeWidth="2" />
            <rect x="111" y="26" width="42" height="12" rx="4" fill="#059669" stroke="#D1FAE5" strokeWidth="2" />
            <rect x="116" y="106" width="32" height="34" fill="#10B981" stroke="#D1FAE5" strokeWidth="2" />
            <rect x="111" y="96" width="42" height="12" rx="4" fill="#059669" stroke="#D1FAE5" strokeWidth="2" />

            {/* Pipe Pair 2 (Sakura Rose-Emerald Accent) */}
            <rect x="218" y="0" width="32" height="44" fill="#10B981" stroke="#D1FAE5" strokeWidth="2" />
            <rect x="213" y="38" width="42" height="12" rx="4" fill="#059669" stroke="#D1FAE5" strokeWidth="2" />
            <rect x="218" y="114" width="32" height="26" fill="#10B981" stroke="#D1FAE5" strokeWidth="2" />
            <rect x="213" y="104" width="42" height="12" rx="4" fill="#059669" stroke="#D1FAE5" strokeWidth="2" />
          </g>

          {/* Golden Star Coin inside pipe gap */}
          <g transform="translate(234 77)">
            <circle cx="0" cy="0" r="13" fill="#FACC15" stroke="#FEF9C3" strokeWidth="2.2" />
            <polygon points="0,-7 2,-2 7,-2 3,1.2 4.5,6.5 0,3.4 -4.5,6.5 -3,1.2 -7,-2 -2,-2" fill="#FFFBEB" />
          </g>

          {/* Rival Cyan Flappy Bird (racing slightly ahead) */}
          <g transform="translate(174 82) rotate(-8)">
            <ellipse cx="0" cy="0" rx="16" ry="12.5" fill="#22D3EE" fillOpacity="0.88" stroke="#ECFEFF" strokeWidth="2" />
            <ellipse cx="-5" cy="1" rx="8" ry="5" transform="rotate(-18 -5 1)" fill="#67E8F9" />
            <circle cx="6" cy="-3.5" r="4.2" fill="#FFFFFF" />
            <circle cx="7.4" cy="-3.5" r="2" fill="#0F172A" />
            <polygon points="14,-2 22,1 14,5" fill="#F59E0B" />
          </g>

          {/* Player Pastel Pink Flappy Bird */}
          <g transform="translate(88 64) rotate(-14)">
            <path d="M-26 6 Q-18 4 -12 8" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
            <ellipse cx="0" cy="0" rx="18" ry="14" fill="#FB7185" stroke="#FFF1F2" strokeWidth="2.4" />
            <ellipse cx="-5" cy="2" rx="9" ry="5.5" transform="rotate(-22 -5 2)" fill="#FFE4E6" />
            <circle cx="7" cy="-4" r="4.8" fill="#FFFFFF" />
            <circle cx="8.5" cy="-4" r="2.2" fill="#0F172A" />
            <circle cx="3" cy="3" r="3" fill="#F43F5E" fillOpacity="0.65" />
            <polygon points="16,-2 25,1.5 16,6" fill="#FACC15" stroke="#92400E" strokeWidth="1" />
          </g>
        </g>
      );

    case 'wordle':
      return (
        <g>
          {/* Crisp 5x3 Vietnamese Wordle Tile Board */}
          <rect x="64" y="14" width="192" height="112" rx="14" fill="#0F172A" fillOpacity="0.72" stroke="#6EE7B7" strokeOpacity="0.5" strokeWidth="2" />

          {/* Row 1: C H U O I (slate / amber / slate / slate / emerald) */}
          {[
            { ch: 'C', bg: '#334155', rim: '#64748B' },
            { ch: 'H', bg: '#334155', rim: '#64748B' },
            { ch: 'U', bg: '#334155', rim: '#64748B' },
            { ch: 'O', bg: '#D97706', rim: '#FDE68A' },
            { ch: 'I', bg: '#334155', rim: '#64748B' },
          ].map((tile, idx) => (
            <g key={`r1-${idx}`} transform={`translate(${76 + idx * 34} 24)`}>
              <rect x="0" y="0" width="28" height="26" rx="6" fill={tile.bg} stroke={tile.rim} strokeWidth="1.5" />
              <text x="14" y="18" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#FFFFFF">{tile.ch}</text>
            </g>
          ))}

          {/* Row 2: T H A N H (emerald / slate / emerald / emerald / slate) */}
          {[
            { ch: 'T', bg: '#10B981', rim: '#A7F3D0' },
            { ch: 'H', bg: '#334155', rim: '#64748B' },
            { ch: 'A', bg: '#10B981', rim: '#A7F3D0' },
            { ch: 'N', bg: '#10B981', rim: '#A7F3D0' },
            { ch: 'H', bg: '#D97706', rim: '#FDE68A' },
          ].map((tile, idx) => (
            <g key={`r2-${idx}`} transform={`translate(${76 + idx * 34} 57)`}>
              <rect x="0" y="0" width="28" height="26" rx="6" fill={tile.bg} stroke={tile.rim} strokeWidth="1.5" />
              <text x="14" y="18" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#FFFFFF">{tile.ch}</text>
            </g>
          ))}

          {/* Row 3: T R A N G (All 5 glowing emerald!) */}
          {['T', 'R', 'A', 'N', 'G'].map((ch, idx) => (
            <g key={`r3-${idx}`} transform={`translate(${76 + idx * 34} 90)`}>
              <rect x="0" y="0" width="28" height="26" rx="6" fill="#10B981" stroke="#FEF08A" strokeWidth="2" />
              <text x="14" y="18" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#FFFFFF">{ch}</text>
            </g>
          ))}

          {/* Sparkle star highlight */}
          <polygon points="266,94 269,101 276,101 270.5,105.5 272.5,112 266,108 259.5,112 261.5,105.5 256,101 263,101" fill="#FEF08A" />
          <circle cx="50" cy="40" r="3" fill="#6EE7B7" />
        </g>
      );

    case 'simonsays':
      return (
        <g>
          {/* Radiant neon ambient halo behind Simon disc */}
          <circle cx="160" cy="70" r="60" fill="#38BDF8" fillOpacity="0.14" />
          <circle cx="160" cy="70" r="56" fill="#0F172A" stroke="#E2E8F0" strokeOpacity="0.45" strokeWidth="2.5" />

          {/* 4 Glowing Musical Quadrant Pads */}
          {/* Top-Left: Rose Pad (pulsing lit!) */}
          <path d="M156 66 L156 19 A47 47 0 0 0 109 66 Z" fill="#FB7185" stroke="#FFF1F2" strokeWidth="2.4" />
          {/* Top-Right: Gold Pad */}
          <path d="M164 66 L211 66 A47 47 0 0 0 164 19 Z" fill="#FACC15" stroke="#FEF9C3" strokeWidth="2" />
          {/* Bottom-Left: Cyan Pad */}
          <path d="M156 74 L109 74 A47 47 0 0 0 156 121 Z" fill="#22D3EE" stroke="#ECFEFF" strokeWidth="2" />
          {/* Bottom-Right: Violet Pad */}
          <path d="M164 74 L164 121 A47 47 0 0 0 211 74 Z" fill="#A855F7" stroke="#F3E8FF" strokeWidth="2" />

          {/* Active pulse ripple ring over top-left Rose pad */}
          <path d="M104 64 A56 56 0 0 1 154 14" fill="none" stroke="#FDA4AF" strokeWidth="3" strokeLinecap="round" strokeDasharray="7 5" />

          {/* Center Dark Hub with Heart Note */}
          <circle cx="160" cy="70" r="19" fill="#1E1B4B" stroke="#FEF08A" strokeWidth="2.6" />
          <path
            d="M160 77.5 C151 71 151 63.5 155.8 63 C158 62.7 159.4 64.2 160 65.5 C160.6 64.2 162 62.7 164.2 63 C169 63.5 169 71 160 77.5 Z"
            fill="#FEF08A"
          />

          {/* Floating Musical Eighth-Notes */}
          <g transform="translate(72 48)" fill="#FDA4AF">
            <ellipse cx="0" cy="8" rx="5.5" ry="4" transform="rotate(-20 0 8)" />
            <rect x="4" y="-12" width="2.6" height="20" rx="1" />
            <path d="M6 -12 Q16 -10 15 -2 Q11 -6 6 -6 Z" />
          </g>
          <g transform="translate(244 86)" fill="#67E8F9">
            <ellipse cx="0" cy="8" rx="5.5" ry="4" transform="rotate(-20 0 8)" />
            <rect x="4" y="-12" width="2.6" height="20" rx="1" />
            <path d="M6 -12 Q16 -10 15 -2 Q11 -6 6 -6 Z" />
          </g>
          <circle cx="80" cy="96" r="3" fill="#FDE047" />
          <circle cx="242" cy="40" r="3" fill="#E879F9" />
        </g>
      );

    case 'reactionduel':
      return (
        <g>
          {/* Split-screen reflex arena: Crimson Wait vs Emerald GO */}
          <rect x="24" y="14" width="136" height="112" rx="12" fill="#9F1239" fillOpacity="0.72" stroke="#FDA4AF" strokeWidth="2" />
          <rect x="160" y="14" width="136" height="112" rx="12" fill="#059669" fillOpacity="0.78" stroke="#6EE7B7" strokeWidth="2" />

          {/* Concentric reflex radar rings on left & right halves */}
          <circle cx="84" cy="64" r="32" fill="none" stroke="#FFE4E6" strokeOpacity="0.32" strokeWidth="1.6" />
          <circle cx="84" cy="64" r="18" fill="#E11D48" stroke="#FFE4E6" strokeWidth="2" />
          <circle cx="236" cy="64" r="34" fill="none" stroke="#D1FAE5" strokeOpacity="0.45" strokeWidth="1.8" strokeDasharray="6 4" />
          <circle cx="236" cy="64" r="20" fill="#10B981" stroke="#ECFDF5" strokeWidth="2.2" />
          <text x="236" y="69" textAnchor="middle" fontSize="13" fontWeight="900" fill="#FFFFFF">GO!</text>

          {/* Giant electric golden lightning bolt splitting center */}
          <polygon
            points="170,8 140,66 162,66 148,132 184,60 162,60"
            fill="#FACC15"
            stroke="#FEF9C3"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Crisp 214 ms reaction time pill */}
          <rect x="122" y="98" width="76" height="22" rx="11" fill="#0F172A" stroke="#FDE047" strokeWidth="2" />
          <text x="160" y="113" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#FEF08A">214 ms</text>
        </g>
      );

    case 'brickbreaker':
      return (
        <g>
          {/* Neon starry Arkanoid frame */}
          <rect x="34" y="10" width="252" height="120" rx="14" fill="#090D1F" fillOpacity="0.82" stroke="#818CF8" strokeOpacity="0.7" strokeWidth="2" />

          {/* Row 1: Rose neon bricks */}
          {[46, 86, 126, 206, 246].map((bx) => (
            <rect key={`b1-${bx}`} x={bx} y="20" width="32" height="12" rx="4" fill="#FB7185" stroke="#FFE4E6" strokeWidth="1.4" />
          ))}
          {/* Row 2: Gold neon bricks (with shattered gap at x=166) */}
          {[46, 86, 126, 206, 246].map((bx) => (
            <rect key={`b2-${bx}`} x={bx} y="37" width="32" height="12" rx="4" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.4" />
          ))}
          {/* Row 3: Cyan neon bricks */}
          {[46, 86, 166, 206, 246].map((bx) => (
            <rect key={`b3-${bx}`} x={bx} y="54" width="32" height="12" rx="4" fill="#22D3EE" stroke="#ECFEFF" strokeWidth="1.4" />
          ))}

          {/* Shattering brick burst sparks */}
          <rect x="174" y="24" width="7" height="6" rx="1.5" transform="rotate(24 174 24)" fill="#FDE047" />
          <rect x="190" y="34" width="6" height="6" rx="1.5" transform="rotate(-18 190 34)" fill="#FB7185" />
          <polygon points="182,36 184.5,41 190,41 185.5,44 187,49 182,46 177,49 178.5,44 174,41 179.5,41" fill="#FEF08A" />

          {/* Falling x3 Multiball powerup orb */}
          <g transform="translate(106 84)">
            <circle cx="0" cy="0" r="12" fill="#EC4899" stroke="#FBCFE8" strokeWidth="1.8" />
            <text x="0" y="4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF">×3</text>
          </g>

          {/* Energy ball trajectory & glowing ball */}
          <path d="M164 110 Q176 82 184 52" fill="none" stroke="#67E8F9" strokeOpacity="0.65" strokeWidth="2.4" strokeDasharray="4 4" />
          <circle cx="182" cy="72" r="8.5" fill="#FFFFFF" stroke="#38BDF8" strokeWidth="2.6" />

          {/* Sleek glowing energy paddle */}
          <rect x="120" y="110" width="80" height="12" rx="6" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2" />
          <rect x="142" y="113" width="36" height="6" rx="3" fill="#FEF08A" />
        </g>
      );

    case 'mathduel':
      return (
        <g>
          {/* Electric indigo chalkboard */}
          <rect x="44" y="14" width="232" height="112" rx="16" fill="#0F172A" fillOpacity="0.82" stroke="#60A5FA" strokeWidth="2.4" />

          {/* 4 Corner Operator Pastel Badges (+, -, x, ÷) */}
          <g transform="translate(66 36)">
            <circle cx="0" cy="0" r="13" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.6" />
            <text x="0" y="5" textAnchor="middle" fontSize="15" fontWeight="900" fill="#FFFFFF">+</text>
          </g>
          <g transform="translate(254 36)">
            <circle cx="0" cy="0" r="13" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.6" />
            <text x="0" y="5" textAnchor="middle" fontSize="15" fontWeight="900" fill="#FFFFFF">−</text>
          </g>
          <g transform="translate(66 104)">
            <circle cx="0" cy="0" r="13" fill="#06B6D4" stroke="#CFFAFE" strokeWidth="1.6" />
            <text x="0" y="5" textAnchor="middle" fontSize="14" fontWeight="900" fill="#FFFFFF">×</text>
          </g>
          <g transform="translate(254 104)">
            <circle cx="0" cy="0" r="13" fill="#8B5CF6" stroke="#EDE9FE" strokeWidth="1.6" />
            <text x="0" y="5" textAnchor="middle" fontSize="15" fontWeight="900" fill="#FFFFFF">÷</text>
          </g>

          {/* Bold center equation card */}
          <rect x="86" y="42" width="148" height="44" rx="12" fill="#1E293B" stroke="#FDE047" strokeWidth="2" />
          <text x="160" y="72" textAnchor="middle" fontSize="24" fontWeight="900" fill="#FFFFFF">7 × 8 = ?</text>

          {/* Golden Combo Spark & Answer Pill */}
          <rect x="112" y="94" width="96" height="22" rx="11" fill="#10B981" stroke="#A7F3D0" strokeWidth="1.8" />
          <text x="160" y="109" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#FFFFFF">56 · COMBO ×5</text>
          <polygon points="160,18 162.5,24 169,24 163.8,27.8 165.8,34 160,30.2 154.2,34 156.2,27.8 151,24 157.5,24" fill="#FEF08A" />
        </g>
      );

    case 'rpsls':
      return (
        <g>
          {/* Glowing 5-element pentagon ring */}
          <circle cx="160" cy="72" r="46" fill="#0F172A" fillOpacity="0.52" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="5 4" />
          {/* Pentagon + Star clash lines */}
          <polygon
            points="160,26 204,58 187,109 133,109 116,58"
            fill="none"
            stroke="#F9A8D4"
            strokeOpacity="0.65"
            strokeWidth="2"
          />
          <polygon
            points="160,26 187,109 116,58 204,58 133,109"
            fill="none"
            stroke="#67E8F9"
            strokeOpacity="0.48"
            strokeWidth="1.6"
          />

          {/* 5 Element Medallion Nodes */}
          {/* Top: Rock (Amber) */}
          <g transform="translate(160 26)">
            <circle cx="0" cy="0" r="15" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="2" />
            <rect x="-7" y="-5" width="14" height="11" rx="4.5" fill="#FFFBEB" />
          </g>
          {/* Top-Right: Paper (Cyan) */}
          <g transform="translate(206 58)">
            <circle cx="0" cy="0" r="15" fill="#06B6D4" stroke="#CFFAFE" strokeWidth="2" />
            <rect x="-6" y="-8" width="12" height="16" rx="2.5" fill="#ECFEFF" />
            <line x1="-3.5" y1="-3" x2="3.5" y2="-3" stroke="#0891B2" strokeWidth="1.4" />
            <line x1="-3.5" y1="2" x2="3.5" y2="2" stroke="#0891B2" strokeWidth="1.4" />
          </g>
          {/* Bottom-Right: Scissors (Rose) */}
          <g transform="translate(188 109)">
            <circle cx="0" cy="0" r="15" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="2" />
            <line x1="-6" y1="-6" x2="6" y2="6" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="6" y1="-6" x2="-6" y2="6" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="-5" cy="5.5" r="2.8" fill="none" stroke="#FFE4E6" strokeWidth="1.6" />
            <circle cx="5" cy="5.5" r="2.8" fill="none" stroke="#FFE4E6" strokeWidth="1.6" />
          </g>
          {/* Bottom-Left: Lizard (Emerald) */}
          <g transform="translate(132 109)">
            <circle cx="0" cy="0" r="15" fill="#10B981" stroke="#D1FAE5" strokeWidth="2" />
            <path d="M-7 3 Q-2 -7 7 -2 Q2 7 -7 3 Z" fill="#ECFDF5" />
            <circle cx="2" cy="-2" r="1.4" fill="#065F46" />
          </g>
          {/* Top-Left: Spock (Violet) */}
          <g transform="translate(114 58)">
            <circle cx="0" cy="0" r="15" fill="#8B5CF6" stroke="#EDE9FE" strokeWidth="2" />
            <polygon points="0,-8 2.5,-2.5 8,-2.5 3.6,1 5.2,7 0,3.5 -5.2,7 -3.6,1 -8,-2.5 -2.5,-2.5" fill="#FEF08A" />
          </g>

          {/* Center Electric Clash Emblem */}
          <circle cx="160" cy="72" r="15" fill="#1E1B4B" stroke="#FDE047" strokeWidth="2.4" />
          <polygon points="163,62 154,73 160,73 157,82 166,71 160,71" fill="#FDE047" />
        </g>
      );

    case 'sudokuduel':
      return (
        <g>
          {/* Indigo-Gold 6x6 Mini Sudoku Board (2x3 Boxes) */}
          <rect x="94" y="13" width="132" height="114" rx="12" fill="#0F172A" fillOpacity="0.88" stroke="#FDE047" strokeWidth="2.4" />

          {/* Subtle cell grid lines */}
          {[116, 138, 182, 204].map((vx) => (
            <line key={vx} x1={vx} y1="15" x2={vx} y2="125" stroke="#818CF8" strokeOpacity="0.32" strokeWidth="1" />
          ))}
          {[32, 70, 108].map((hy) => (
            <line key={hy} x1="96" y1={hy} x2="224" y2={hy} stroke="#818CF8" strokeOpacity="0.32" strokeWidth="1" />
          ))}

          {/* Thick golden 2x3 Box Dividers */}
          <line x1="160" y1="14" x2="160" y2="126" stroke="#FDE047" strokeWidth="2.2" />
          <line x1="95" y1="51" x2="225" y2="51" stroke="#FDE047" strokeWidth="2.2" />
          <line x1="95" y1="89" x2="225" y2="89" stroke="#FDE047" strokeWidth="2.2" />

          {/* Highlighted Emerald Solved Cell at (row 2, col 3) */}
          <rect x="161" y="52" width="20" height="17" rx="3" fill="#10B981" stroke="#FEF08A" strokeWidth="1.6" />

          {/* Crisp Digits 1..6 across 6x6 grid */}
          {[
            { x: 105, y: 27, d: '1', hi: false },
            { x: 149, y: 27, d: '4', hi: false },
            { x: 193, y: 27, d: '2', hi: false },
            { x: 127, y: 46, d: '5', hi: false },
            { x: 171, y: 46, d: '3', hi: false },
            { x: 215, y: 46, d: '6', hi: false },
            { x: 105, y: 65, d: '3', hi: false },
            { x: 171, y: 65, d: '6', hi: true },
            { x: 215, y: 65, d: '1', hi: false },
            { x: 149, y: 84, d: '2', hi: false },
            { x: 193, y: 84, d: '5', hi: false },
            { x: 105, y: 103, d: '6', hi: false },
            { x: 127, y: 103, d: '2', hi: false },
            { x: 171, y: 103, d: '4', hi: false },
            { x: 149, y: 121, d: '1', hi: false },
            { x: 215, y: 121, d: '3', hi: false },
          ].map((cell, idx) => (
            <text
              key={idx}
              x={cell.x}
              y={cell.y}
              textAnchor="middle"
              fontSize="12"
              fontWeight="900"
              fill={cell.hi ? '#FEF08A' : '#E0E7FF'}
            >
              {cell.d}
            </text>
          ))}

          {/* Sleek Pencil Accent & Sparkles */}
          <g transform="translate(256 76) rotate(-32)">
            <rect x="-5" y="-22" width="10" height="34" rx="2.5" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.4" />
            <polygon points="-5,12 5,12 0,22" fill="#FED7AA" />
            <polygon points="-2,18 2,18 0,22" fill="#0F172A" />
            <rect x="-5" y="-26" width="10" height="6" rx="2" fill="#FB7185" />
          </g>
          <polygon points="244,34 246.5,40 253,40 247.8,43.8 249.8,50 244,46.2 238.2,50 240.2,43.8 235,40 241.5,40" fill="#FEF08A" />
          <circle cx="62" cy="52" r="3.2" fill="#6EE7B7" />
          <circle cx="70" cy="96" r="2.4" fill="#A5B4FC" />
        </g>
      );

    case 'archeryduel':
      return (
        <g>
          {/* Romantic Sunset Horizon Sun & Silhouetted Meadow Hills */}
          <circle cx="158" cy="84" r="36" fill="#FEF08A" fillOpacity="0.28" />
          <circle cx="158" cy="84" r="24" fill="#FDE047" fillOpacity="0.45" />
          <path d="M0 108 Q85 84 170 104 Q245 120 320 96 L320 140 L0 140 Z" fill="#4C0519" fillOpacity="0.48" />
          <path d="M0 120 Q120 104 230 122 Q280 128 320 116 L320 140 L0 140 Z" fill="#2E1065" fillOpacity="0.52" />

          {/* Glowing Rose-Gold Recurve Bow on Left */}
          <g transform="translate(66 72)">
            {/* Bowstring drawn taut */}
            <polyline points="8,-38 -10,0 8,38" fill="none" stroke="#FFF1F2" strokeWidth="1.8" strokeOpacity="0.9" />
            {/* Curved rose-gold bow limbs */}
            <path d="M8 -38 C28 -24 28 24 8 38" fill="none" stroke="#FDE047" strokeWidth="5.2" strokeLinecap="round" />
            <path d="M8 -38 C28 -24 28 24 8 38" fill="none" stroke="#FB7185" strokeWidth="2.4" strokeLinecap="round" />
            {/* Nocked golden Cupid arrow */}
            <line x1="-10" y1="0" x2="36" y2="-6" stroke="#FEF08A" strokeWidth="2.6" strokeLinecap="round" />
            <polygon points="-16,-4 -8,0 -16,4 -12,0" fill="#FB7185" />
            {/* Heart arrowhead */}
            <path d="M40 -6.5 C35 -11 31 -7 33 -4.5 C35 -2 37 -3.5 40 -6.5 Z" fill="#F43F5E" />
          </g>

          {/* Graceful Dotted Parabolic Flight Arc */}
          <path
            d="M110 64 Q172 34 228 66"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray="5 6"
          />

          {/* Olympic 10-Ring Bullseye Target on Wooden Stand (Right) */}
          <g transform="translate(242 74)">
            {/* Wooden easel legs */}
            <line x1="-10" y1="26" x2="-22" y2="54" stroke="#78350F" strokeWidth="4.2" strokeLinecap="round" />
            <line x1="10" y1="26" x2="22" y2="54" stroke="#78350F" strokeWidth="4.2" strokeLinecap="round" />
            {/* Concentric Olympic target rings */}
            <circle cx="0" cy="0" r="36" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
            <circle cx="0" cy="0" r="28" fill="#0F172A" />
            <circle cx="0" cy="0" r="21" fill="#0EA5E9" />
            <circle cx="0" cy="0" r="14" fill="#F43F5E" />
            <circle cx="0" cy="0" r="7.5" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.4" />
            {/* Arrow stuck dead-center in 10 Bullseye! */}
            <line x1="-26" y1="-10" x2="-2" y2="-1" stroke="#FEF08A" strokeWidth="2.6" strokeLinecap="round" />
            <polygon points="-32,-16 -22,-9 -30,-6 -26,-11" fill="#FB7185" stroke="#FFE4E6" strokeWidth="1" />
          </g>

          {/* 10 BULLSEYE Gold Sparkle Badge */}
          <polygon points="242,20 245,27 252,27 246.5,31.5 248.5,38 242,34 235.5,38 237.5,31.5 232,27 239,27" fill="#FEF08A" />
          <circle cx="182" cy="40" r="2.8" fill="#FFFFFF" />
        </g>
      );

    case 'heartcatcher':
      return (
        <g>
          {/* Sunny pastel picnic meadow */}
          <path d="M0 104 Q90 80 180 100 Q255 116 320 96 L320 140 L0 140 Z" fill="#15803D" fillOpacity="0.42" />
          <path d="M0 116 Q120 98 220 118 Q280 126 320 112 L320 140 L0 140 Z" fill="#166534" fillOpacity="0.52" />

          {/* Falling Crimson Strawberry (left) */}
          <g transform="translate(88 46) rotate(-14)">
            <path d="M0 -10 C9 -10 13 -2 9 7 C5.5 13 -5.5 13 -9 7 C-13 -2 -9 -10 0 -10 Z" fill="#E11D48" stroke="#FFE4E6" strokeWidth="1.8" />
            <path d="M-7 -9 Q0 -15 7 -9 Q0 -5 -7 -9 Z" fill="#22C55E" />
            <circle cx="-3" cy="-1" r="1.1" fill="#FEF08A" />
            <circle cx="3" cy="1" r="1.1" fill="#FEF08A" />
            <circle cx="0" cy="6" r="1.1" fill="#FEF08A" />
          </g>

          {/* Falling Pink-Frosted Cupcake (center) */}
          <g transform="translate(160 36)">
            <path d="M-12 4 L12 4 L9 18 L-9 18 Z" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.6" />
            <path d="M-15 4 C-16 -6 -8 -10 0 -10 C8 -10 16 -6 15 4 Z" fill="#FBCFE8" stroke="#FFFFFF" strokeWidth="1.8" />
            <circle cx="0" cy="-12" r="4.2" fill="#E11D48" stroke="#FFE4E6" strokeWidth="1.2" />
            <circle cx="-6" cy="-2" r="1.4" fill="#FACC15" />
            <circle cx="5" cy="-3" r="1.4" fill="#38BDF8" />
          </g>

          {/* Falling Glowing Golden Heart (right) */}
          <g transform="translate(230 52) rotate(12)">
            <circle cx="0" cy="0" r="19" fill="#FEF08A" fillOpacity="0.24" />
            <path
              d="M0 13 C-15 3 -15 -10 -7 -11 C-3 -11.5 -1 -8.8 0 -6.8 C1 -8.8 3 -11.5 7 -11 C15 -10 15 3 0 13 Z"
              fill="#FACC15"
              stroke="#FEF9C3"
              strokeWidth="2"
            />
          </g>

          {/* Wicker Picnic Basket catching goodies */}
          <g transform="translate(160 104)">
            <path d="M-40 -6 L40 -6 L30 22 L-30 22 Z" fill="#B45309" stroke="#FDE68A" strokeWidth="2.4" strokeLinejoin="round" />
            <line x1="-22" y1="-6" x2="-17" y2="22" stroke="#FDE68A" strokeOpacity="0.5" strokeWidth="1.6" />
            <line x1="0" y1="-6" x2="0" y2="22" stroke="#FDE68A" strokeOpacity="0.5" strokeWidth="1.6" />
            <line x1="22" y1="-6" x2="17" y2="22" stroke="#FDE68A" strokeOpacity="0.5" strokeWidth="1.6" />
            <line x1="-35" y1="8" x2="35" y2="8" stroke="#FDE68A" strokeOpacity="0.5" strokeWidth="1.6" />
            <rect x="-44" y="-12" width="88" height="10" rx="5" fill="#D97706" stroke="#FEF3C7" strokeWidth="2" />
          </g>

          <polygon points="122,74 124.5,79 130,79 125.5,82.5 127,88 122,84.8 117,88 118.5,82.5 114,79 119.5,79" fill="#FEF08A" />
          <circle cx="198" cy="76" r="2.8" fill="#FFFFFF" />
        </g>
      );

    case 'slidingpuzzle':
      return (
        <g>
          {/* 3x3 Pastel-Rainbow Sliding Puzzle Frame */}
          <rect x="98" y="10" width="124" height="120" rx="14" fill="#0F172A" fillOpacity="0.82" stroke="#FDE047" strokeWidth="2.4" />

          {/* Tiles 1..7 + Empty Recessed Slot + Sliding Tile 8 */}
          {[
            { x: 106, y: 18, n: '1', bg: '#F43F5E', rim: '#FFE4E6' },
            { x: 144, y: 18, n: '2', bg: '#F97316', rim: '#FFEDD5' },
            { x: 182, y: 18, n: '3', bg: '#FACC15', rim: '#FEF9C3', darkText: true },
            { x: 106, y: 54, n: '4', bg: '#10B981', rim: '#D1FAE5' },
            { x: 144, y: 54, n: '5', bg: '#06B6D4', rim: '#CFFAFE' },
            { x: 182, y: 54, n: '6', bg: '#3B82F6', rim: '#DBEAFE' },
            { x: 106, y: 90, n: '7', bg: '#A855F7', rim: '#F3E8FF' },
          ].map((tile) => (
            <g key={tile.n} transform={`translate(${tile.x} ${tile.y})`}>
              <rect x="0" y="0" width="32" height="30" rx="7" fill={tile.bg} stroke={tile.rim} strokeWidth="1.6" />
              <text
                x="16"
                y="21"
                textAnchor="middle"
                fontSize="15"
                fontWeight="900"
                fill={tile.darkText ? '#451A03' : '#FFFFFF'}
              >
                {tile.n}
              </text>
            </g>
          ))}

          {/* Recessed target slot at bottom-center */}
          <rect x="144" y="90" width="32" height="30" rx="7" fill="#1E293B" stroke="#FDE047" strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="4 3" />

          {/* Glowing Tile 8 sliding left into empty slot */}
          <g transform="translate(182 90)">
            <rect x="0" y="0" width="32" height="30" rx="7" fill="#10B981" stroke="#FEF08A" strokeWidth="2.2" />
            <text x="16" y="21" textAnchor="middle" fontSize="15" fontWeight="900" fill="#FEF08A">8</text>
          </g>
          {/* Golden slide direction arrow */}
          <path d="M180 105 L164 105 M170 100 L164 105 L170 110" fill="none" stroke="#FEF08A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />

          <polygon points="244,44 247,51 254,51 248.5,55.5 250.5,62 244,58 237.5,62 239.5,55.5 234,51 241,51" fill="#FEF08A" />
          <circle cx="72" cy="84" r="3" fill="#67E8F9" />
        </g>
      );

    case 'jungleshowdown':
      return (
        <g>
          {/* Lush Vietnamese Jungle Arena */}
          <rect x="34" y="12" width="252" height="116" rx="14" fill="#065F46" fillOpacity="0.82" stroke="#FDE68A" strokeWidth="2.2" />

          {/* Two sparkling blue rivers */}
          <rect x="52" y="42" width="84" height="56" rx="10" fill="#0284C7" stroke="#7DD3FC" strokeWidth="1.8" />
          <rect x="184" y="42" width="84" height="56" rx="10" fill="#0284C7" stroke="#7DD3FC" strokeWidth="1.8" />
          <path d="M64 62 Q78 56 92 62 Q106 68 120 62" fill="none" stroke="#BAE6FD" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M196 76 Q210 70 224 76 Q238 82 252 76" fill="none" stroke="#BAE6FD" strokeWidth="1.6" strokeLinecap="round" />

          {/* Golden Crowned Den at Top Center */}
          <g transform="translate(160 28)">
            <rect x="-18" y="-12" width="36" height="24" rx="6" fill="#78350F" stroke="#FDE047" strokeWidth="2" />
            <polygon points="-9,4 -11,-6 -4,-1 0,-8 4,-1 11,-6 9,4" fill="#FACC15" />
          </g>

          {/* Crimson Lion (Rank 7) leaping across left river */}
          <path d="M62 104 Q94 34 128 56" fill="none" stroke="#FEF08A" strokeWidth="2.2" strokeDasharray="4 4" />
          <g transform="translate(114 54)">
            <circle cx="0" cy="0" r="19" fill="#E11D48" stroke="#FFE4E6" strokeWidth="2.4" />
            <circle cx="0" cy="-1" r="11" fill="#F59E0B" />
            <circle cx="-4" cy="-3" r="1.8" fill="#0F172A" />
            <circle cx="4" cy="-3" r="1.8" fill="#0F172A" />
            <rect x="7" y="7" width="13" height="12" rx="6" fill="#FEF08A" />
            <text x="13.5" y="16" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#881337">7</text>
          </g>

          {/* Sky Elephant (Rank 8) on Right */}
          <g transform="translate(230 70)">
            <circle cx="0" cy="0" r="19" fill="#0284C7" stroke="#E0F2FE" strokeWidth="2.4" />
            <circle cx="0" cy="0" r="10" fill="#BAE6FD" />
            <circle cx="-11" cy="-1" r="5" fill="#7DD3FC" />
            <circle cx="11" cy="-1" r="5" fill="#7DD3FC" />
            <circle cx="-3.5" cy="-2" r="1.7" fill="#0F172A" />
            <circle cx="3.5" cy="-2" r="1.7" fill="#0F172A" />
            <rect x="7" y="7" width="13" height="12" rx="6" fill="#FEF08A" />
            <text x="13.5" y="16" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#0C4A6E">8</text>
          </g>

          {/* Sneaky Rose Mouse (Rank 1) challenging Elephant! */}
          <g transform="translate(174 96)">
            <circle cx="0" cy="0" r="15" fill="#FB7185" stroke="#FFF1F2" strokeWidth="2.2" />
            <circle cx="-6" cy="-7" r="4.5" fill="#FFE4E6" />
            <circle cx="6" cy="-7" r="4.5" fill="#FFE4E6" />
            <circle cx="0" cy="1" r="7" fill="#FFF1F2" />
            <circle cx="-2.5" cy="0" r="1.3" fill="#0F172A" />
            <circle cx="2.5" cy="0" r="1.3" fill="#0F172A" />
            <rect x="6" y="5" width="12" height="11" rx="5.5" fill="#FEF08A" />
            <text x="12" y="13.5" textAnchor="middle" fontSize="9" fontWeight="900" fill="#881337">1</text>
          </g>
        </g>
      );

    case 'lovestory':
      return (
        <g>
          {/* Radiant magical rays rising from storybook */}
          <polygon points="160,96 78,12 242,12" fill="#FEF08A" fillOpacity="0.14" />

          {/* Open Magical Romantic Storybook */}
          <g transform="translate(160 96)">
            {/* Back crimson cover */}
            <path d="M-74 22 L-4 28 L4 28 L74 22 L68 -16 L4 -10 L-4 -10 L-68 -16 Z" fill="#881337" stroke="#FDE68A" strokeWidth="2.2" />
            {/* Arched left & right cream pages */}
            <path d="M-66 16 Q-34 6 -2 18 L-2 -14 Q-34 -24 -62 -14 Z" fill="#FFFBEB" stroke="#FDE68A" strokeWidth="1.6" />
            <path d="M66 16 Q34 6 2 18 L2 -14 Q34 -24 62 -14 Z" fill="#FFF1F2" stroke="#FDA4AF" strokeWidth="1.6" />
            {/* Page text lines */}
            <line x1="-52" y1="-6" x2="-14" y2="-4" stroke="#F59E0B" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
            <line x1="-52" y1="2" x2="-18" y2="4" stroke="#F59E0B" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
            <line x1="14" y1="-4" x2="52" y2="-6" stroke="#FB7185" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
            <line x1="18" y1="4" x2="52" y2="2" stroke="#FB7185" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
            {/* Golden bookmark ribbon */}
            <polygon points="-3,18 3,18 3,34 0,29 -3,34" fill="#FACC15" />
          </g>

          {/* Left Rose Comic Speech Bubble */}
          <g transform="translate(92 42)">
            <rect x="-34" y="-16" width="68" height="28" rx="12" fill="#FFF1F2" stroke="#FB7185" strokeWidth="2" />
            <polygon points="6,12 16,20 18,12" fill="#FFF1F2" />
            <text x="0" y="3" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#BE123C">Hehe!</text>
          </g>

          {/* Right Sky Comic Speech Bubble */}
          <g transform="translate(228 42)">
            <rect x="-34" y="-16" width="68" height="28" rx="12" fill="#F0F9FF" stroke="#38BDF8" strokeWidth="2" />
            <polygon points="-6,12 -16,20 -18,12" fill="#F0F9FF" />
            <text x="0" y="3" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#0369A1">Yêu!</text>
          </g>

          {/* Floating Glowing Center Heart & Stars */}
          <g transform="translate(160 44)">
            <circle cx="0" cy="0" r="20" fill="#FEF08A" fillOpacity="0.22" />
            <path
              d="M0 13 C-16 3 -16 -10 -7.5 -11 C-3.2 -11.5 -1 -8.8 0 -6.8 C1 -8.8 3.2 -11.5 7.5 -11 C16 -10 16 3 0 13 Z"
              fill="#F43F5E"
              stroke="#FEF08A"
              strokeWidth="2.2"
            />
          </g>
          <polygon points="160,12 162,17 167,17 163,20 164.5,25 160,22 155.5,25 157,20 153,17 158,17" fill="#FEF08A" />
        </g>
      );

    case 'mancala':
      return (
        <g>
          {/* Carved Mahogany Kalah Wooden Board */}
          <rect x="20" y="22" width="280" height="96" rx="28" fill="#78350F" stroke="#FDE68A" strokeWidth="2.8" />
          <rect x="26" y="28" width="268" height="84" rx="23" fill="#5A280A" stroke="#B45309" strokeWidth="1.6" />

          {/* Left & Right Flanking Treasure Stores (Kho) */}
          <rect x="36" y="38" width="32" height="64" rx="16" fill="#2B1204" stroke="#D97706" strokeWidth="1.8" />
          <rect x="252" y="38" width="32" height="64" rx="16" fill="#2B1204" stroke="#D97706" strokeWidth="1.8" />

          {/* Gems overflowing inside Left & Right Treasure Stores */}
          {[
            { cx: 48, cy: 56, fill: '#34D399' },
            { cx: 56, cy: 65, fill: '#FB7185' },
            { cx: 47, cy: 76, fill: '#FACC15' },
            { cx: 55, cy: 86, fill: '#38BDF8' },
            { cx: 264, cy: 54, fill: '#FACC15' },
            { cx: 272, cy: 64, fill: '#34D399' },
            { cx: 263, cy: 74, fill: '#C084FC' },
            { cx: 271, cy: 84, fill: '#FB7185' },
            { cx: 266, cy: 64, fill: '#38BDF8' },
          ].map((g, idx) => (
            <g key={`st-${idx}`}>
              <circle cx={g.cx} cy={g.cy} r="5.5" fill={g.fill} stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1" />
              <circle cx={g.cx - 1.5} cy={g.cy - 1.5} r="1.4" fill="#FFFFFF" fillOpacity="0.8" />
            </g>
          ))}

          {/* 6x2 Recessed Gem Bowls */}
          {[90, 118, 146, 174, 202, 230].map((px, idx) => (
            <g key={`pit-${idx}`}>
              {/* Top row */}
              <circle cx={px} cy="52" r="12" fill="#2B1204" stroke="#B45309" strokeWidth="1.4" />
              <circle cx={px - 3} cy="50" r="3.6" fill="#38BDF8" />
              <circle cx={px + 3.5} cy="51" r="3.6" fill="#FB7185" />
              <circle cx={px} cy="55.5" r="3.6" fill="#FACC15" />
              {/* Bottom row */}
              <circle cx={px} cy="88" r="12" fill="#2B1204" stroke="#B45309" strokeWidth="1.4" />
              <circle cx={px - 3.5} cy="87" r="3.6" fill="#34D399" />
              <circle cx={px + 3} cy="86" r="3.6" fill="#FACC15" />
              <circle cx={px + 0.5} cy="91.5" r="3.6" fill="#C084FC" />
            </g>
          ))}

          {/* Sparkling golden sowing arc toward right Store */}
          <path d="M202 88 Q236 108 264 90" fill="none" stroke="#FEF08A" strokeWidth="2.2" strokeDasharray="4 4" />
          <polygon points="268,26 270.5,31 276,31 271.5,34.5 273,40 268,36.8 263,40 264.5,34.5 260,31 265.5,31" fill="#FEF08A" />
        </g>
      );

    case 'hexconnect':
      return (
        <g>
          {/* Glowing Border Rails: Rose Top/Bottom vs Cyan Left/Right */}
          <line x1="76" y1="20" x2="216" y2="20" stroke="#FB7185" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="104" y1="120" x2="244" y2="120" stroke="#FB7185" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="68" y1="28" x2="96" y2="112" stroke="#38BDF8" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="224" y1="28" x2="252" y2="112" stroke="#38BDF8" strokeWidth="4.5" strokeLinecap="round" />

          {/* Skewed Neon Honeycomb Grid (5x4 stylized showcase of Hex 7x7) */}
          {[0, 1, 2, 3].map((row) =>
            [0, 1, 2, 3, 4].map((col) => {
              const cx = 88 + col * 30 + row * 12;
              const cy = 36 + row * 22;
              const isRose =
                (row === 0 && col === 2) ||
                (row === 1 && col === 2) ||
                (row === 2 && col === 1) ||
                (row === 3 && col === 1);
              const isCyan =
                (row === 1 && col === 0) ||
                (row === 1 && col === 1) ||
                (row === 2 && col === 2) ||
                (row === 2 && col === 3) ||
                (row === 2 && col === 4);
              const fill = isRose ? '#F43F5E' : isCyan ? '#06B6D4' : '#1E293B';
              const stroke = isRose ? '#FEF08A' : isCyan ? '#CFFAFE' : '#6366F1';
              return (
                <polygon
                  key={`hex-${row}-${col}`}
                  points={`${cx},${cy - 13} ${cx + 12},${cy - 6.5} ${cx + 12},${cy + 6.5} ${cx},${cy + 13} ${cx - 12},${cy + 6.5} ${cx - 12},${cy - 6.5}`}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isRose || isCyan ? 2 : 1.3}
                />
              );
            }),
          )}

          {/* Golden glowing Rose Bridge Link */}
          <polyline
            points="148,36 160,58 142,80 154,102"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="148" cy="36" r="3.2" fill="#FEF08A" />
          <circle cx="154" cy="102" r="3.2" fill="#FEF08A" />
        </g>
      );

    case 'spaceinvaders':
      return (
        <g>
          {/* Deep space starfield dots */}
          {[
            [44, 24], [82, 38], [134, 18], [218, 22], [276, 36], [54, 96], [268, 92],
          ].map(([sx, sy], idx) => (
            <circle key={idx} cx={sx} cy={sy} r="1.8" fill="#FFFFFF" fillOpacity="0.65" />
          ))}

          {/* Golden Bonus UFO Saucer at top */}
          <g transform="translate(226 24)">
            <ellipse cx="0" cy="2" rx="22" ry="7" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.6" />
            <path d="M-11 0 C-11 -10 11 -10 11 0 Z" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.4" />
            <circle cx="-10" cy="2" r="2" fill="#F43F5E" />
            <circle cx="0" cy="3" r="2" fill="#FFFFFF" />
            <circle cx="10" cy="2" r="2" fill="#F43F5E" />
          </g>

          {/* Cute Pixel-Style Neon Alien Invaders */}
          {[
            { x: 76, y: 46, fill: '#E879F9' },
            { x: 122, y: 46, fill: '#E879F9' },
            { x: 168, y: 46, fill: '#22D3EE' },
            { x: 98, y: 74, fill: '#34D399' },
            { x: 144, y: 74, fill: '#34D399' },
            { x: 190, y: 74, fill: '#22D3EE' },
          ].map((al, idx) => (
            <g key={`al-${idx}`} transform={`translate(${al.x} ${al.y})`}>
              <rect x="-12" y="-7" width="24" height="14" rx="4" fill={al.fill} stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.2" />
              <rect x="-7" y="-3" width="4" height="4" rx="1" fill="#0F172A" />
              <rect x="3" y="-3" width="4" height="4" rx="1" fill="#0F172A" />
              <line x1="-8" y1="-7" x2="-11" y2="-12" stroke={al.fill} strokeWidth="2" strokeLinecap="round" />
              <line x1="8" y1="-7" x2="11" y2="-12" stroke={al.fill} strokeWidth="2" strokeLinecap="round" />
            </g>
          ))}

          {/* Twin Rose Neon Laser Beams firing upward */}
          <line x1="150" y1="104" x2="150" y2="56" stroke="#FB7185" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="170" y1="104" x2="170" y2="56" stroke="#FB7185" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="168,46 172,53 180,53 174,58 176,65 168,61 160,65 162,58 156,53 164,53" fill="#FEF08A" />

          {/* Sleek Rose-Gold Player Starfighter at bottom center */}
          <g transform="translate(160 114)">
            <polygon points="0,-16 22,10 8,6 0,12 -8,6 -22,10" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="0,-10 7,3 0,0 -7,3" fill="#FEF08A" />
          </g>
        </g>
      );

    case 'thisorthat':
      return (
        <g>
          {/* Left Rose-Coral Choice Card A */}
          <g transform="translate(88 70) rotate(-6)">
            <rect x="-54" y="-42" width="108" height="84" rx="14" fill="#E11D48" stroke="#FFE4E6" strokeWidth="2.4" />
            <rect x="-42" y="-32" width="24" height="16" rx="8" fill="#FFF1F2" />
            <text x="-30" y="-20" textAnchor="middle" fontSize="11" fontWeight="900" fill="#BE123C">A</text>
            {/* Heart emblem */}
            <path
              d="M0 16 C-18 4 -18 -12 -8.5 -13 C-3.6 -13.6 -1.2 -10.5 0 -8.2 C1.2 -10.5 3.6 -13.6 8.5 -13 C18 -12 18 4 0 16 Z"
              fill="#FEF08A"
            />
          </g>

          {/* Right Sky-Cyan Choice Card B */}
          <g transform="translate(232 70) rotate(6)">
            <rect x="-54" y="-42" width="108" height="84" rx="14" fill="#0284C7" stroke="#E0F2FE" strokeWidth="2.4" />
            <rect x="18" y="-32" width="24" height="16" rx="8" fill="#F0F9FF" />
            <text x="30" y="-20" textAnchor="middle" fontSize="11" fontWeight="900" fill="#0369A1">B</text>
            {/* Star emblem */}
            <polygon
              points="0,-16 4.8,-5 16,-5 7,2 10.5,14 0,7 -10.5,14 -7,2 -16,-5 -4.8,-5"
              fill="#FEF08A"
            />
          </g>

          {/* Central Glowing Golden VS Medallion */}
          <g transform="translate(160 70)">
            <circle cx="0" cy="0" r="24" fill="#0F172A" stroke="#FDE047" strokeWidth="3.2" />
            <text x="0" y="6" textAnchor="middle" fontSize="16" fontWeight="900" fill="#FEF08A">VS</text>
          </g>
          <circle cx="160" cy="24" r="3" fill="#FEF08A" />
          <circle cx="160" cy="116" r="3" fill="#F9A8D4" />
        </g>
      );

    case 'minigo':
      return (
        <g>
          {/* Warm Kaya-Wood 9x9 Goban Board */}
          <rect x="78" y="10" width="164" height="120" rx="12" fill="#D99B43" stroke="#FEF08A" strokeWidth="2.6" />
          <rect x="86" y="16" width="148" height="108" rx="6" fill="#E5AE58" />

          {/* Clean 7x5 Stylized Grid Lines + Hoshi Star Points */}
          {[98, 122, 146, 170, 194, 218].map((gx) => (
            <line key={gx} x1={gx} y1="24" x2={gx} y2="116" stroke="#451A03" strokeOpacity="0.65" strokeWidth="1.2" />
          ))}
          {[28, 50, 72, 94, 116].map((gy) => (
            <line key={gy} x1="98" y1={gy} x2="218" y2={gy} stroke="#451A03" strokeOpacity="0.65" strokeWidth="1.2" />
          ))}
          {[
            [122, 50], [194, 50], [170, 72], [122, 94], [194, 94],
          ].map(([hx, hy], idx) => (
            <circle key={idx} cx={hx} cy={hy} r="2.6" fill="#451A03" />
          ))}

          {/* Subtle golden territory highlight aura */}
          <rect x="172" y="30" width="44" height="40" rx="6" fill="#FEF08A" fillOpacity="0.28" stroke="#FEF08A" strokeWidth="1.2" strokeDasharray="3 3" />

          {/* Glossy Black Go Stones */}
          {[
            [122, 50], [146, 50], [146, 72], [122, 94], [146, 94],
          ].map(([sx, sy], idx) => (
            <g key={`b-${idx}`} transform={`translate(${sx} ${sy})`}>
              <circle cx="0" cy="0" r="9.5" fill="#0F172A" stroke="#334155" strokeWidth="1.4" />
              <ellipse cx="-3" cy="-3.2" rx="3.2" ry="1.8" transform="rotate(-30 -3 -3.2)" fill="#FFFFFF" fillOpacity="0.35" />
            </g>
          ))}

          {/* Glossy White Go Stones (with golden last-move ring on center stone) */}
          {[
            [170, 50], [194, 50], [170, 72], [194, 94], [170, 94],
          ].map(([sx, sy], idx) => (
            <g key={`w-${idx}`} transform={`translate(${sx} ${sy})`}>
              <circle cx="0" cy="0" r="9.5" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.4" />
              <ellipse cx="-3" cy="-3.2" rx="3.4" ry="1.8" transform="rotate(-30 -3 -3.2)" fill="#FFFFFF" />
              {idx === 2 && <circle cx="0" cy="0" r="5" fill="none" stroke="#F59E0B" strokeWidth="2" />}
            </g>
          ))}
        </g>
      );

    case 'stacktower':
      return (
        <g>
          {/* Starry twilight sky dots */}
          {[
            [46, 24], [82, 42], [234, 28], [274, 48], [62, 90], [262, 94],
          ].map(([sx, sy], idx) => (
            <circle key={idx} cx={sx} cy={sy} r="2" fill="#FFFFFF" fillOpacity="0.65" />
          ))}

          {/* Rising Rainbow Isometric Tower Slabs */}
          {[
            { y: 112, w: 120, fill: '#6366F1', top: '#A5B4FC' },
            { y: 96, w: 112, fill: '#0EA5E9', top: '#7DD3FC' },
            { y: 80, w: 104, fill: '#10B981', top: '#6EE7B7' },
            { y: 64, w: 96, fill: '#FACC15', top: '#FEF08A' },
            { y: 48, w: 88, fill: '#FB7185', top: '#FECDD3' },
          ].map((slab, idx) => (
            <g key={idx}>
              <rect x={160 - slab.w / 2} y={slab.y} width={slab.w} height="15" rx="4" fill={slab.fill} stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" />
              <rect x={160 - slab.w / 2 + 2} y={slab.y + 1} width={slab.w - 4} height="4.5" rx="2" fill={slab.top} fillOpacity="0.7" />
            </g>
          ))}

          {/* Golden PERFECT Shockwave Halo around top landed slab */}
          <rect x="108" y="44" width="104" height="23" rx="7" fill="none" stroke="#FEF08A" strokeWidth="2" strokeDasharray="6 4" />

          {/* Gliding Active Neon Slab hovering cleanly above */}
          <g transform="translate(184 20)">
            <rect x="-44" y="0" width="88" height="15" rx="4" fill="#E879F9" stroke="#FDF4FF" strokeWidth="1.8" />
            <rect x="-41" y="1.5" width="82" height="4.5" rx="2" fill="#F5D0FE" />
          </g>
          <path d="M132 27 L116 27 M122 23 L116 27 L122 31" fill="none" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

          {/* Falling Sliced Overhang Shard */}
          <rect x="220" y="66" width="16" height="13" rx="3" transform="rotate(24 220 66)" fill="#F97316" stroke="#FFEDD5" strokeWidth="1.2" />

          {/* PERFECT Spark Star */}
          <polygon points="94,48 97,55 104,55 98.5,59.5 100.5,66 94,62 87.5,66 89.5,59.5 84,55 91,55" fill="#FEF08A" />
        </g>
      );

    case 'minigolf':
      return (
        <g>
          {/* Lush Emerald Mini-Golf Course Perimeter */}
          <rect x="28" y="20" width="264" height="100" rx="24" fill="#047857" stroke="#FDE68A" strokeWidth="4" />
          <rect x="34" y="26" width="252" height="88" rx="19" fill="#10B981" />
          {/* Fairway grass stripes */}
          {[56, 108, 160, 212, 264].map((sx) => (
            <rect key={sx} x={sx} y="27" width="24" height="86" fill="#34D399" fillOpacity="0.24" />
          ))}

          {/* Sandy Golden Bunker */}
          <ellipse cx="164" cy="92" rx="36" ry="15" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.8" />
          {/* Wooden Bank Bumper Obstacle */}
          <rect x="136" y="42" width="48" height="12" rx="6" fill="#92400E" stroke="#FEF3C7" strokeWidth="1.8" />

          {/* Cup + Waving Red Flag on Right */}
          <g transform="translate(242 66)">
            <ellipse cx="0" cy="6" rx="11" ry="6.5" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.6" />
            <line x1="0" y1="6" x2="0" y2="-40" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M0 -40 L26 -30 L0 -20 Z" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.4" />
          </g>

          {/* Dotted Putt Trajectory Arc curving around obstacle */}
          <path
            d="M78 76 Q142 66 232 71"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray="5 6"
          />

          {/* Crisp White Golf Ball on Left Tee */}
          <g transform="translate(74 76)">
            <circle cx="0" cy="0" r="10.5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.6" />
            <circle cx="-3" cy="-2" r="1.2" fill="#CBD5E1" />
            <circle cx="2" cy="-3" r="1.2" fill="#CBD5E1" />
            <circle cx="3" cy="2" r="1.2" fill="#CBD5E1" />
            <circle cx="-2" cy="3" r="1.2" fill="#CBD5E1" />
          </g>
        </g>
      );

    case 'wordscramble':
      return (
        <g>
          {/* Floating Sparkle Rearrange Arcs */}
          <path d="M74 52 Q120 18 166 44" fill="none" stroke="#FEF08A" strokeWidth="2.2" strokeDasharray="5 4" />
          <path d="M244 88 Q200 124 156 96" fill="none" stroke="#FBCFE8" strokeWidth="2.2" strokeDasharray="5 4" />

          {/* Scattered Top Floating Letter Tiles */}
          {[
            { x: 64, y: 44, rot: -12, ch: 'Đ', bg: '#FFFBEB', ink: '#9F1239' },
            { x: 118, y: 34, rot: 8, ch: 'Ờ', bg: '#FDF2F8', ink: '#BE185D' },
            { x: 174, y: 40, rot: -7, ch: 'I', bg: '#FEF3C7', ink: '#B45309' },
            { x: 232, y: 36, rot: 11, ch: '💕', bg: '#FFE4E6', ink: '#E11D48' },
          ].map((t, idx) => (
            <g key={`ws-top-${idx}`} transform={`translate(${t.x} ${t.y}) rotate(${t.rot})`}>
              <rect x="-18" y="-18" width="36" height="36" rx="9" fill={t.bg} stroke="#FDE68A" strokeWidth="2.2" />
              <text x="0" y="6" textAnchor="middle" fontSize="16" fontWeight="900" fill={t.ink}>{t.ch}</text>
            </g>
          ))}

          {/* Solved Bottom Glowing Answer Word Slots: Y Ê U */}
          {[
            { x: 102, ch: 'Y' },
            { x: 160, ch: 'Ê' },
            { x: 218, ch: 'U' },
          ].map((t, idx) => (
            <g key={`ws-bot-${idx}`} transform={`translate(${t.x} 96)`}>
              <rect x="-22" y="-20" width="44" height="40" rx="10" fill="#10B981" stroke="#FEF08A" strokeWidth="2.4" />
              <text x="0" y="7" textAnchor="middle" fontSize="19" fontWeight="900" fill="#FFFFFF">{t.ch}</text>
            </g>
          ))}

          <polygon points="274,78 277,85 284,85 278.5,89.5 280.5,96 274,92 267.5,96 269.5,89.5 264,85 271,85" fill="#FEF08A" />
          <circle cx="48" cy="96" r="3" fill="#FEF08A" />
        </g>
      );

    case 'mastermind':
      return (
        <g>
          {/* Sleek Neon Vault Door Panel */}
          <rect x="38" y="14" width="244" height="112" rx="16" fill="#0F172A" fillOpacity="0.88" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="2.2" />

          {/* Glowing Combination Vault Dial on Left */}
          <g transform="translate(88 70)">
            <circle cx="0" cy="0" r="34" fill="#1E293B" stroke="#FACC15" strokeWidth="3" />
            <circle cx="0" cy="0" r="24" fill="none" stroke="#38BDF8" strokeWidth="2" strokeDasharray="6 4" />
            <circle cx="0" cy="0" r="10" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.6" />
            <line x1="0" y1="-24" x2="0" y2="-32" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="24" y1="0" x2="32" y2="0" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="0" y1="24" x2="0" y2="32" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="-24" y1="0" x2="-32" y2="0" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
          </g>

          {/* 4 Glowing Secret Color Gems Row */}
          <rect x="136" y="34" width="132" height="36" rx="11" fill="#1E1B4B" stroke="#818CF8" strokeWidth="1.6" />
          {[
            { cx: 155, fill: '#F43F5E', rim: '#FFE4E6' },
            { cx: 185, fill: '#FACC15', rim: '#FEF9C3' },
            { cx: 215, fill: '#10B981', rim: '#D1FAE5' },
            { cx: 245, fill: '#38BDF8', rim: '#E0F2FE' },
          ].map((g, idx) => (
            <g key={`mm-${idx}`} transform={`translate(${g.cx} 52)`}>
              <circle cx="0" cy="0" r="10.5" fill={g.fill} stroke={g.rim} strokeWidth="1.8" />
              <ellipse cx="-3" cy="-3.5" rx="3.2" ry="1.8" transform="rotate(-30 -3 -3.5)" fill="#FFFFFF" fillOpacity="0.7" />
            </g>
          ))}

          {/* Clue Feedback Pegs (3 Black Exact + 1 White Right-Color) */}
          <rect x="136" y="78" width="132" height="30" rx="10" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
          {[
            { cx: 158, fill: '#020617', stroke: '#FACC15' },
            { cx: 184, fill: '#020617', stroke: '#FACC15' },
            { cx: 210, fill: '#020617', stroke: '#FACC15' },
            { cx: 236, fill: '#F8FAFC', stroke: '#38BDF8' },
          ].map((peg, idx) => (
            <circle key={`peg-${idx}`} cx={peg.cx} cy="93" r="6.5" fill={peg.fill} stroke={peg.stroke} strokeWidth="2" />
          ))}
        </g>
      );

    case 'bowling2d':
      return (
        <g>
          {/* Perspective Polished Maple Bowling Lane + Neon Gutters */}
          <polygon points="104,10 216,10 278,132 42,132" fill="#0F172A" stroke="#FB7185" strokeWidth="2.4" />
          <polygon points="114,12 206,12 256,130 64,130" fill="#D97706" stroke="#FEF3C7" strokeWidth="2" />
          {/* Subtle wood planks & guide arrows */}
          <line x1="160" y1="12" x2="160" y2="130" stroke="#92400E" strokeOpacity="0.35" strokeWidth="1.4" />
          <line x1="136" y1="12" x2="112" y2="130" stroke="#92400E" strokeOpacity="0.3" strokeWidth="1.2" />
          <line x1="184" y1="12" x2="208" y2="130" stroke="#92400E" strokeOpacity="0.3" strokeWidth="1.2" />
          <polyline points="148,96 160,86 172,96" fill="none" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

          {/* 10-Pin Rack at Top (scattered by strike impact!) */}
          {[
            { x: 130, y: 26, rot: -22 },
            { x: 148, y: 24, rot: -10 },
            { x: 168, y: 24, rot: 12 },
            { x: 188, y: 26, rot: 26 },
            { x: 140, y: 38, rot: -16 },
            { x: 160, y: 36, rot: 0 },
            { x: 180, y: 38, rot: 18 },
          ].map((pin, idx) => (
            <g key={`pin-${idx}`} transform={`translate(${pin.x} ${pin.y}) rotate(${pin.rot})`}>
              <ellipse cx="0" cy="4" rx="5.5" ry="9" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
              <circle cx="0" cy="-6" r="3.8" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.1" />
              <line x1="-3.5" y1="-2.5" x2="3.5" y2="-2.5" stroke="#E11D48" strokeWidth="2" />
            </g>
          ))}

          {/* Impact Strike Burst Star */}
          <polygon points="160,44 164,53 174,53 166,59 169,69 160,63 151,69 154,59 146,53 156,53" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.2" />

          {/* Glowing Rose Bowling Ball curving down the lane */}
          <path d="M126 124 Q146 98 160 66" fill="none" stroke="#FFE4E6" strokeWidth="3" strokeDasharray="5 5" strokeOpacity="0.8" />
          <g transform="translate(152 94)">
            <circle cx="0" cy="0" r="19" fill="#E11D48" stroke="#FFE4E6" strokeWidth="2.4" />
            <ellipse cx="-6" cy="-7" rx="5.5" ry="3" transform="rotate(-28 -6 -7)" fill="#FFFFFF" fillOpacity="0.55" />
            <circle cx="4" cy="-5" r="2.2" fill="#4C0519" />
            <circle cx="9" cy="-1" r="2.2" fill="#4C0519" />
            <circle cx="3" cy="2" r="2.2" fill="#4C0519" />
          </g>
        </g>
      );

    case 'tanks2d':
      return (
        <g>
          {/* Sunset Horizon Sun & Rolling Cratered Artillery Hills */}
          <circle cx="160" cy="64" r="28" fill="#FDE047" fillOpacity="0.35" />
          <path
            d="M0 98 Q48 76 104 96 Q152 114 204 88 Q256 64 320 96 L320 140 L0 140 Z"
            fill="#1E293B"
            stroke="#F59E0B"
            strokeWidth="2.4"
          />

          {/* Left Rose Mini-Tank */}
          <g transform="translate(76 86)">
            <line x1="4" y1="-8" x2="26" y2="-22" stroke="#FFE4E6" strokeWidth="4.5" strokeLinecap="round" />
            <rect x="-18" y="-2" width="36" height="12" rx="6" fill="#E11D48" stroke="#FFE4E6" strokeWidth="1.8" />
            <path d="M-10 -2 C-10 -12 10 -12 10 -2 Z" fill="#FB7185" stroke="#FFE4E6" strokeWidth="1.6" />
            <circle cx="-11" cy="9" r="4" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.4" />
            <circle cx="0" cy="9" r="4" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.4" />
            <circle cx="11" cy="9" r="4" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.4" />
          </g>

          {/* Right Cyan Mini-Tank */}
          <g transform="translate(246 80)">
            <line x1="-4" y1="-8" x2="-26" y2="-22" stroke="#E0F2FE" strokeWidth="4.5" strokeLinecap="round" />
            <rect x="-18" y="-2" width="36" height="12" rx="6" fill="#0284C7" stroke="#E0F2FE" strokeWidth="1.8" />
            <path d="M-10 -2 C-10 -12 10 -12 10 -2 Z" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.6" />
            <circle cx="-11" cy="9" r="4" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.4" />
            <circle cx="0" cy="9" r="4" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.4" />
            <circle cx="11" cy="9" r="4" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.4" />
          </g>

          {/* Parabolic Dotted Wind-Curved Shell Trajectory + Glowing Cannonball */}
          <path
            d="M104 62 Q168 6 234 62"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray="5 5"
          />
          <circle cx="174" cy="30" r="6.5" fill="#FACC15" stroke="#FFFFFF" strokeWidth="2" />
          {/* Wind Speed Pill */}
          <rect x="128" y="106" width="64" height="20" rx="10" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
          <text x="160" y="119.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#7DD3FC">WIND +4</text>
        </g>
      );

    case 'colormatch':
      return (
        <g>
          {/* Radiant Stroop Rainbow Tiles Backdrop */}
          <rect x="46" y="18" width="228" height="62" rx="16" fill="#FFFFFF" stroke="#FEF08A" strokeWidth="2.6" />
          {/* Tricky Stroop Word: "XANH" printed in bright Crimson-Rose ink! */}
          <text x="160" y="58" textAnchor="middle" fontSize="30" fontWeight="900" fill="#E11D48" letterSpacing="2">
            XANH
          </text>

          {/* 6 Crisp Rainbow Ink Swatch Buttons below */}
          {[
            { cx: 66, fill: '#EF4444' },
            { cx: 104, fill: '#3B82F6' },
            { cx: 142, fill: '#10B981' },
            { cx: 180, fill: '#FACC15' },
            { cx: 218, fill: '#A855F7' },
            { cx: 256, fill: '#F97316' },
          ].map((sw, idx) => (
            <g key={`cm-${idx}`} transform={`translate(${sw.cx} 106)`}>
              <circle cx="0" cy="0" r="14" fill={sw.fill} stroke="#FFFFFF" strokeWidth={idx === 0 ? 3 : 1.8} />
              {idx === 0 && <circle cx="0" cy="0" r="19" fill="none" stroke="#FEF08A" strokeWidth="2" strokeDasharray="4 3" />}
            </g>
          ))}

          {/* Brain Sparkle Stars */}
          <polygon points="282,36 284.5,42 291,42 285.8,45.8 287.8,52 282,48.2 276.2,52 278.2,45.8 273,42 279.5,42" fill="#FEF08A" />
          <circle cx="34" cy="48" r="3" fill="#67E8F9" />
        </g>
      );

    case 'pikachuconnect':
      return (
        <g>
          {/* Cozy pastel pair-matching tray */}
          <rect x="52" y="24" width="216" height="96" rx="14" fill="#4C0519" fillOpacity="0.45" stroke="#FEF08A" strokeOpacity="0.6" strokeWidth="2" />

          {/* Glowing 3-Segment Outer-Border Lightning Connector Path linking two matched tiles */}
          <polyline
            points="82,46 82,14 238,14 238,94"
            fill="none"
            stroke="#FACC15"
            strokeOpacity="0.38"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="82,46 82,14 238,14 238,94"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* 4x2 Cute Pastel Sweet/Fruit Tiles */}
          {[
            { x: 64, y: 34, matched: true, bg: '#FFF1F2', dot: '#E11D48', kind: 'heart' },
            { x: 116, y: 34, matched: false, bg: '#FFFBEB', dot: '#F59E0B', kind: 'star' },
            { x: 168, y: 34, matched: false, bg: '#ECFEFF', dot: '#06B6D4', kind: 'diamond' },
            { x: 220, y: 34, matched: false, bg: '#F0FDF4', dot: '#10B981', kind: 'circle' },
            { x: 64, y: 78, matched: false, bg: '#F0FDF4', dot: '#10B981', kind: 'circle' },
            { x: 116, y: 78, matched: false, bg: '#ECFEFF', dot: '#06B6D4', kind: 'diamond' },
            { x: 168, y: 78, matched: false, bg: '#FFFBEB', dot: '#F59E0B', kind: 'star' },
            { x: 220, y: 78, matched: true, bg: '#FFF1F2', dot: '#E11D48', kind: 'heart' },
          ].map((tile, idx) => (
            <g key={`pk-${idx}`} transform={`translate(${tile.x} ${tile.y})`}>
              <rect
                x="0"
                y="0"
                width="36"
                height="32"
                rx="8"
                fill={tile.bg}
                stroke={tile.matched ? '#FACC15' : '#FDA4AF'}
                strokeWidth={tile.matched ? 2.6 : 1.5}
              />
              {tile.kind === 'heart' && (
                <path d="M18 24 C10 18 10 10 14.5 9.5 C16.5 9.2 17.5 10.6 18 11.8 C18.5 10.6 19.5 9.2 21.5 9.5 C26 10 26 18 18 24 Z" fill={tile.dot} />
              )}
              {tile.kind === 'star' && (
                <polygon points="18,7 20.5,13 27,13 22,17 24,24 18,20 12,24 14,17 9,13 15.5,13" fill={tile.dot} />
              )}
              {tile.kind === 'diamond' && (
                <polygon points="18,7 26,16 18,25 10,16" fill={tile.dot} />
              )}
              {tile.kind === 'circle' && (
                <circle cx="18" cy="16" r="8" fill={tile.dot} />
              )}
            </g>
          ))}
          <circle cx="160" cy="14" r="4" fill="#FEF08A" />
        </g>
      );

    case 'plinko':
      return (
        <g>
          {/* Neon Velvet Peg-Board Frame */}
          <rect x="64" y="8" width="192" height="124" rx="14" fill="#090D1F" fillOpacity="0.86" stroke="#C084FC" strokeWidth="2.2" />

          {/* Triangular Peg Pyramid (5 sleek rows) */}
          {[0, 1, 2, 3, 4].map((row) =>
            Array.from({ length: row + 3 }, (_, col) => {
              const colsInRow = row + 3;
              const spacing = 22;
              const startX = 160 - ((colsInRow - 1) * spacing) / 2;
              const px = startX + col * spacing;
              const py = 24 + row * 17;
              const lit = (row === 1 && col === 2) || (row === 3 && col === 3);
              return (
                <circle
                  key={`peg-${row}-${col}`}
                  cx={px}
                  cy={py}
                  r={lit ? 4.2 : 3}
                  fill={lit ? '#FEF08A' : '#38BDF8'}
                  stroke="#FFFFFF"
                  strokeOpacity={lit ? 0.95 : 0.45}
                  strokeWidth="1"
                />
              );
            }),
          )}

          {/* Bouncing Dotted Trail + Glowing Rose Plinko Marble */}
          <polyline
            points="160,12 171,41 160,58 171,75 160,96"
            fill="none"
            stroke="#FDA4AF"
            strokeWidth="2.2"
            strokeDasharray="3 3"
          />
          <g transform="translate(160 72)">
            <circle cx="0" cy="0" r="8.5" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="2" />
            <circle cx="-2.5" cy="-2.8" r="2.2" fill="#FFFFFF" fillOpacity="0.8" />
          </g>

          {/* 5 Bottom Multiplier Buckets with Glowing Center 10x Jackpot */}
          {[
            { x: 76, label: '2×', bg: '#3B82F6', rim: '#BFDBFE', ink: '#FFFFFF' },
            { x: 110, label: '5×', bg: '#EC4899', rim: '#FBCFE8', ink: '#FFFFFF' },
            { x: 144, label: '10×', bg: '#FACC15', rim: '#FEF9C3', ink: '#78350F' },
            { x: 178, label: '5×', bg: '#EC4899', rim: '#FBCFE8', ink: '#FFFFFF' },
            { x: 212, label: '2×', bg: '#3B82F6', rim: '#BFDBFE', ink: '#FFFFFF' },
          ].map((b, idx) => (
            <g key={`bk-${idx}`} transform={`translate(${b.x} 102)`}>
              <rect x="0" y="0" width="32" height="22" rx="6" fill={b.bg} stroke={b.rim} strokeWidth={idx === 2 ? 2.2 : 1.4} />
              <text x="16" y="15" textAnchor="middle" fontSize="10.5" fontWeight="900" fill={b.ink}>{b.label}</text>
            </g>
          ))}
        </g>
      );

    case 'miniracer':
      return (
        <g>
          {/* Neon Stadium Drift Circuit Asphalt */}
          <rect x="28" y="14" width="264" height="112" rx="54" fill="#1E293B" stroke="#FB7185" strokeWidth="4.5" />
          <rect x="34" y="20" width="252" height="100" rx="48" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="10 10" />
          {/* Inner Stadium Grass Island */}
          <rect x="86" y="46" width="148" height="48" rx="24" fill="#065F46" stroke="#38BDF8" strokeWidth="3" />

          {/* Checkered Start / Finish Line */}
          {[0, 1, 2, 3, 4].map((row) => (
            <rect
              key={`chk-${row}`}
              x="156"
              y={16 + row * 5.6}
              width="8"
              height="5.6"
              fill={row % 2 === 0 ? '#FFFFFF' : '#0F172A'}
            />
          ))}

          {/* Golden Speed Boost Chevrons */}
          <polyline points="196,104 204,110 196,116" fill="none" stroke="#FACC15" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="206,104 214,110 206,116" fill="none" stroke="#FEF08A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />

          {/* Rose Drift Kart (top straightaway with Nitro flame!) */}
          <g transform="translate(122 31)">
            <polygon points="-14,-4 -26,0 -14,4" fill="#FACC15" />
            <rect x="-14" y="-8" width="28" height="16" rx="5" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.8" />
            <rect x="-4" y="-5" width="10" height="10" rx="3" fill="#0F172A" />
            <circle cx="0" cy="0" r="3" fill="#FEF08A" />
          </g>

          {/* Cyan Drift Kart (bottom straightaway curving right!) */}
          <g transform="translate(154 110)">
            <polygon points="-14,-4 -26,0 -14,4" fill="#38BDF8" />
            <rect x="-14" y="-8" width="28" height="16" rx="5" fill="#06B6D4" stroke="#ECFEFF" strokeWidth="1.8" />
            <rect x="-4" y="-5" width="10" height="10" rx="3" fill="#0F172A" />
            <circle cx="0" cy="0" r="3" fill="#FFFFFF" />
          </g>
        </g>
      );

    case 'typinglove':
      return (
        <g>
          {/* Dreamy Cream-and-Gold Poetry Letter Card */}
          <rect x="44" y="16" width="232" height="108" rx="16" fill="#FFFBEB" stroke="#FDE047" strokeWidth="2.6" />
          <rect x="52" y="24" width="216" height="92" rx="11" fill="none" stroke="#FDA4AF" strokeWidth="1.4" strokeDasharray="5 4" />

          {/* Top Floating Vietnamese Love Poetry Word Chips */}
          {[
            { x: 64, w: 46, text: 'Anh', bg: '#10B981', ink: '#FFFFFF' },
            { x: 116, w: 44, text: 'yêu', bg: '#10B981', ink: '#FFFFFF' },
            { x: 166, w: 42, text: 'em', bg: '#F43F5E', ink: '#FFFFFF' },
            { x: 214, w: 46, text: 'mãi!', bg: '#FDE68A', ink: '#9F1239' },
          ].map((chip, idx) => (
            <g key={`tl-${idx}`} transform={`translate(${chip.x} 38)`}>
              <rect x="0" y="0" width={chip.w} height="26" rx="8" fill={chip.bg} />
              <text x={chip.w / 2} y="17" textAnchor="middle" fontSize="12" fontWeight="900" fill={chip.ink}>
                {chip.text}
              </text>
            </g>
          ))}

          {/* Bottom Typing Cursor Line + Glowing Crimson Heart Seal */}
          <rect x="74" y="78" width="126" height="24" rx="8" fill="#FFE4E6" stroke="#FB7185" strokeWidth="1.6" />
          <text x="128" y="94" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#9F1239">100 WPM · ♥</text>
          <rect x="176" y="83" width="2.4" height="14" rx="1" fill="#E11D48" />

          <g transform="translate(228 90)">
            <circle cx="0" cy="0" r="15" fill="#E11D48" stroke="#FEF08A" strokeWidth="2.2" />
            <path d="M0 7 C-7 2 -7 -5 -3 -5.5 C-1.3 -5.7 -0.4 -4.5 0 -3.5 C0.4 -4.5 1.3 -5.7 3 -5.5 C7 -5 7 2 0 7 Z" fill="#FFFFFF" />
          </g>
          <polygon points="274,24 276.5,30 283,30 277.8,33.8 279.8,40 274,36.2 268.2,40 270.2,33.8 265,30 271.5,30" fill="#FEF08A" />
        </g>
      );

    case 'domino':
      return (
        <g>
          {/* Emerald felt chain table frame */}
          <rect x="24" y="16" width="272" height="108" rx="18" fill="#064E3B" fillOpacity="0.72" stroke="#FDE68A" strokeWidth="2.4" />

          {/* Left horizontal bone domino tile [6 | 4] */}
          <g transform="translate(88 70)">
            <rect x="-46" y="-22" width="92" height="44" rx="8" fill="#FFFBEB" stroke="#E2C98A" strokeWidth="2.2" />
            <line x1="0" y1="-16" x2="0" y2="16" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="0" cy="0" r="2.6" fill="#F59E0B" />
            {/* 6 red pips left */}
            {[-34, -22, -10].map((px) => (
              <g key={`d6-${px}`}>
                <circle cx={px} cy="-10" r="3.4" fill="#E11D48" />
                <circle cx={px} cy="10" r="3.4" fill="#E11D48" />
              </g>
            ))}
            {/* 4 emerald pips right */}
            {[12, 34].map((px) => (
              <g key={`d4-${px}`}>
                <circle cx={px} cy="-10" r="3.4" fill="#059669" />
                <circle cx={px} cy="10" r="3.4" fill="#059669" />
              </g>
            ))}
          </g>

          {/* Center vertical Double-4 Spinner Tile [4 / 4] */}
          <g transform="translate(160 70)">
            <rect x="-22" y="-44" width="44" height="88" rx="8" fill="#FFFBEB" stroke="#FACC15" strokeWidth="2.6" />
            <line x1="-15" y1="0" x2="15" y2="0" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="0" cy="0" r="2.6" fill="#F59E0B" />
            {[-28, -12, 12, 28].map((py) => (
              <g key={`dv4-${py}`}>
                <circle cx="-10" cy={py} r="3.4" fill="#059669" />
                <circle cx="10" cy={py} r="3.4" fill="#059669" />
              </g>
            ))}
          </g>

          {/* Right horizontal bone domino tile [4 | 5] */}
          <g transform="translate(232 70)">
            <rect x="-46" y="-22" width="92" height="44" rx="8" fill="#FFFBEB" stroke="#E2C98A" strokeWidth="2.2" />
            <line x1="0" y1="-16" x2="0" y2="16" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="0" cy="0" r="2.6" fill="#F59E0B" />
            {/* 4 emerald pips left */}
            {[-34, -12].map((px) => (
              <g key={`dr4-${px}`}>
                <circle cx={px} cy="-10" r="3.4" fill="#059669" />
                <circle cx={px} cy="10" r="3.4" fill="#059669" />
              </g>
            ))}
            {/* 5 blue pips right */}
            {[12, 34].map((px) => (
              <g key={`dr5-${px}`}>
                <circle cx={px} cy="-10" r="3.4" fill="#2563EB" />
                <circle cx={px} cy="10" r="3.4" fill="#2563EB" />
              </g>
            ))}
            <circle cx="23" cy="0" r="3.4" fill="#2563EB" />
          </g>
        </g>
      );

    case 'farkle':
      return (
        <g>
          {/* 6 Cascading Golden & Ruby Farkle Dice */}
          {[
            { x: 64, y: 48, rot: -14, bg: '#FFFBEB', pip: '#BE123C', val: 1 },
            { x: 112, y: 38, rot: 8, bg: '#FEF08A', pip: '#92400E', val: 5 },
            { x: 162, y: 46, rot: -6, bg: '#FFFBEB', pip: '#BE123C', val: 1 },
            { x: 212, y: 38, rot: 12, bg: '#FFFBEB', pip: '#0F172A', val: 4 },
            { x: 256, y: 52, rot: -10, bg: '#FEF08A', pip: '#92400E', val: 5 },
            { x: 120, y: 94, rot: -8, bg: '#FFFBEB', pip: '#BE123C', val: 1 },
          ].map((d, idx) => (
            <g key={`fk-${idx}`} transform={`translate(${d.x} ${d.y}) rotate(${d.rot})`}>
              <rect x="-17" y="-17" width="34" height="34" rx="7" fill={d.bg} stroke="#F59E0B" strokeWidth="2" />
              {d.val === 1 && <circle cx="0" cy="0" r="4.8" fill={d.pip} />}
              {d.val === 4 && (
                <>
                  <circle cx="-7" cy="-7" r="3" fill={d.pip} />
                  <circle cx="7" cy="-7" r="3" fill={d.pip} />
                  <circle cx="-7" cy="7" r="3" fill={d.pip} />
                  <circle cx="7" cy="7" r="3" fill={d.pip} />
                </>
              )}
              {d.val === 5 && (
                <>
                  <circle cx="-7.5" cy="-7.5" r="2.8" fill={d.pip} />
                  <circle cx="7.5" cy="-7.5" r="2.8" fill={d.pip} />
                  <circle cx="0" cy="0" r="2.8" fill={d.pip} />
                  <circle cx="-7.5" cy="7.5" r="2.8" fill={d.pip} />
                  <circle cx="7.5" cy="7.5" r="2.8" fill={d.pip} />
                </>
              )}
            </g>
          ))}

          {/* Glowing 1500! Hot Dice Pill */}
          <rect x="164" y="80" width="98" height="30" rx="15" fill="#FACC15" stroke="#FEF9C3" strokeWidth="2.4" />
          <text x="213" y="100" textAnchor="middle" fontSize="15" fontWeight="900" fill="#7F1D1D">+1500!</text>
          <polygon points="272,78 275,85 282,85 276.5,89.5 278.5,96 272,92 265.5,96 267.5,89.5 262,85 269,85" fill="#FEF08A" />
        </g>
      );

    case 'fruitninja':
      return (
        <g>
          {/* Wooden Dojo Plank Lines */}
          {[32, 68, 104].map((y) => (
            <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="#29150A" strokeOpacity="0.35" strokeWidth="2" />
          ))}

          {/* Sliced Watermelon Two Flying Halves (center-left) */}
          <g transform="translate(114 66) rotate(-24)">
            {/* Top half */}
            <g transform="translate(-4 -7)">
              <path d="M-32 0 A32 32 0 0 1 32 0 Z" fill="#15803D" stroke="#BBF7D0" strokeWidth="2" />
              <path d="M-26 0 A26 26 0 0 1 26 0 Z" fill="#F43F5E" />
              <circle cx="-11" cy="-9" r="2" fill="#0F172A" />
              <circle cx="0" cy="-14" r="2" fill="#0F172A" />
              <circle cx="11" cy="-9" r="2" fill="#0F172A" />
            </g>
            {/* Bottom half */}
            <g transform="translate(4 7)">
              <path d="M-32 0 A32 32 0 0 0 32 0 Z" fill="#15803D" stroke="#BBF7D0" strokeWidth="2" />
              <path d="M-26 0 A26 26 0 0 0 26 0 Z" fill="#F43F5E" />
              <circle cx="-10" cy="9" r="2" fill="#0F172A" />
              <circle cx="2" cy="13" r="2" fill="#0F172A" />
              <circle cx="12" cy="8" r="2" fill="#0F172A" />
            </g>
          </g>

          {/* Sliced Juicy Orange Halves (right) */}
          <g transform="translate(216 74) rotate(-24)">
            <g transform="translate(-3 -5)">
              <path d="M-22 0 A22 22 0 0 1 22 0 Z" fill="#EA580C" stroke="#FFEDD5" strokeWidth="1.8" />
              <path d="M-17 0 A17 17 0 0 1 17 0 Z" fill="#FB923C" />
            </g>
            <g transform="translate(3 5)">
              <path d="M-22 0 A22 22 0 0 0 22 0 Z" fill="#EA580C" stroke="#FFEDD5" strokeWidth="1.8" />
              <path d="M-17 0 A17 17 0 0 0 17 0 Z" fill="#FB923C" />
            </g>
          </g>

          {/* Glowing Tapered Neon Katana Slash Ribbon */}
          <path
            d="M36 106 Q158 76 286 32 Q166 64 36 106 Z"
            fill="#FFFFFF"
            stroke="#FEF08A"
            strokeWidth="2.4"
          />

          {/* Vibrant Juice Droplets */}
          <circle cx="150" cy="40" r="4.5" fill="#FB7185" />
          <circle cx="166" cy="98" r="4" fill="#FACC15" />
          <circle cx="250" cy="48" r="4" fill="#FB923C" />
          <circle cx="72" cy="44" r="3.5" fill="#4ADE80" />
        </g>
      );

    case 'nonogram':
      return (
        <g>
          {/* Crisp Japanese Picross 5x5 Card + Margin Clues */}
          <rect x="74" y="10" width="172" height="120" rx="14" fill="#FFFDFB" stroke="#FDE047" strokeWidth="2.6" />

          {/* Column numeric clue headers */}
          {['2', '4', '4', '4', '2'].map((clue, c) => (
            <text
              key={`nc-${c}`}
              x={124 + c * 22}
              y="26"
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fill="#059669"
            >
              {clue}
            </text>
          ))}
          {/* Row numeric clue headers */}
          {['1 1', '5', '5', '3', '1'].map((clue, r) => (
            <text
              key={`nr-${r}`}
              x="104"
              y={46 + r * 18}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="900"
              fill="#059669"
            >
              {clue}
            </text>
          ))}

          {/* 5x5 Pixel Heart Pattern Revealed */}
          {[
            [0, 1, 0, 1, 0],
            [1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1],
            [0, 1, 1, 1, 0],
            [0, 0, 1, 0, 0],
          ].map((row, r) =>
            row.map((filled, c) => {
              const x = 114 + c * 22;
              const y = 32 + r * 18;
              return (
                <g key={`ng-${r}-${c}`}>
                  <rect
                    x={x}
                    y={y}
                    width="20"
                    height="16"
                    rx="3.5"
                    fill={filled ? '#F43F5E' : '#F1F5F9'}
                    stroke={filled ? '#FFE4E6' : '#CBD5E1'}
                    strokeWidth="1.2"
                  />
                  {!filled && (
                    <text x={x + 10} y={y + 11.5} textAnchor="middle" fontSize="9" fontWeight="900" fill="#94A3B8">×</text>
                  )}
                </g>
              );
            }),
          )}

          <polygon points="266,34 268.5,40 275,40 269.8,43.8 271.8,50 266,46.2 260.2,50 262.2,43.8 257,40 263.5,40" fill="#FEF08A" />
          <circle cx="54" cy="96" r="3" fill="#FDA4AF" />
        </g>
      );

    case 'ginrummy':
      return (
        <g>
          {/* Luxury Emerald Casino Felt Rail & Subtle Oval */}
          <ellipse cx="160" cy="76" rx="134" ry="52" fill="#064E3B" fillOpacity="0.62" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="2.2" />
          <ellipse cx="160" cy="76" rx="124" ry="44" fill="none" stroke="#34D399" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="5 4" />

          {/* Glowing Gold Meld Halo behind Fanned Heart Run */}
          <rect
            x="84"
            y="22"
            width="152"
            height="78"
            rx="14"
            fill="#FACC15"
            fillOpacity="0.14"
            stroke="#FDE047"
            strokeWidth="2.4"
          />

          {/* Face-down Stock Deck (left) */}
          <g transform="translate(52 72) rotate(-10)">
            <rect x="-15" y="-21" width="30" height="42" rx="5" fill="#881337" stroke="#FDE68A" strokeWidth="1.4" />
            <rect x="-11" y="-17" width="22" height="34" rx="3.5" fill="none" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="1" />
            <polygon points="0,-7 5,0 0,7 -5,0" fill="#FDE68A" />
          </g>

          {/* Fanned J♥ Q♥ K♥ Royal Run Meld */}
          <MiniCardSvg x={118} y={64} rot={-12} rank="J" suit="♥" red />
          <MiniCardSvg x={160} y={56} rot={0} rank="Q" suit="♥" red />
          <MiniCardSvg x={202} y={64} rot={12} rank="K" suit="♥" red />

          {/* Golden Poker Chip Accent (right) */}
          <g transform="translate(268 78)">
            <circle cx="0" cy="0" r="16" fill="#B45309" stroke="#FEF08A" strokeWidth="2.2" />
            <circle cx="0" cy="0" r="11" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.2" strokeDasharray="4 3" />
            <text x="0" y="4" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFBEB">10</text>
          </g>

          {/* Festive Golden GIN! Celebration Ribbon */}
          <g transform="translate(160 112)">
            <polygon points="-58,-12 -46,0 -58,12 -36,12 -36,-12" fill="#B45309" />
            <polygon points="58,-12 46,0 58,12 36,12 36,-12" fill="#B45309" />
            <rect x="-42" y="-13" width="84" height="26" rx="13" fill="#F59E0B" stroke="#FEF08A" strokeWidth="2.2" />
            <text x="0" y="4.5" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#FFFDF5" letterSpacing="1.2">
              GIN!
            </text>
          </g>

          {/* Golden Sparkle Stars */}
          <polygon points="74,26 76.5,31.5 82,31.5 77.5,35 79.2,40.5 74,37.2 68.8,40.5 70.5,35 66,31.5 71.5,31.5" fill="#FEF08A" />
          <polygon points="248,26 250,30.5 255,30.5 251,33.5 252.5,38 248,35.2 243.5,38 245,33.5 241,30.5 246,30.5" fill="#FEF08A" />
        </g>
      );

    case 'hearts':
      return (
        <g>
          {/* Golden Shoot-the-Moon Crescent Arc & Starlight */}
          <path
            d="M66 30 A42 42 0 1 0 110 92 A33 33 0 1 1 66 30 Z"
            fill="#FDE047"
            fillOpacity="0.92"
            stroke="#FEF9C3"
            strokeWidth="1.4"
          />

          {/* Dramatic Crimson Halo around Queen of Spades */}
          <circle cx="160" cy="68" r="48" fill="#4C0519" fillOpacity="0.58" stroke="#FB7185" strokeWidth="2" strokeDasharray="6 4" />
          <circle cx="160" cy="68" r="39" fill="#9F1239" fillOpacity="0.35" stroke="#FDA4AF" strokeWidth="1.4" />

          {/* Flanking Crimson Heart Cards */}
          <MiniCardSvg x={108} y={76} rot={-18} rank="A" suit="♥" red />
          <MiniCardSvg x={212} y={76} rot={18} rank="K" suit="♥" red />

          {/* Center Hero Queen of Spades Card */}
          <g transform="translate(160 66)">
            <rect x="-24" y="-34" width="48" height="68" rx="7" fill="#FFFDF9" stroke="#FDE047" strokeWidth="2.4" />
            <rect x="-19" y="-29" width="38" height="58" rx="4.5" fill="none" stroke="#E11D48" strokeOpacity="0.32" strokeWidth="1.2" />
            <text x="-16" y="-15" fontSize="13.5" fontWeight="900" fill="#18181B">Q</text>
            <text x="-15" y="-2" fontSize="12" fill="#18181B">♠</text>
            <text x="16" y="25" textAnchor="end" fontSize="12" fontWeight="900" fill="#18181B">Q</text>
            <text x="0" y="13" textAnchor="middle" fontSize="28" fill="#18181B">♠</text>
          </g>

          {/* Floating Glossy Crimson Hearts */}
          {[
            { x: 52, y: 102, s: 0.72 },
            { x: 256, y: 42, s: 0.85 },
            { x: 268, y: 98, s: 0.68 },
          ].map((h, i) => (
            <path
              key={`ht-${i}`}
              transform={`translate(${h.x} ${h.y}) scale(${h.s})`}
              d="M0 10 C-14 -2 -14 -14 -5 -16 C-1 -17 0 -13 0 -11 C0 -13 1 -17 5 -16 C14 -14 14 -2 0 10 Z"
              fill="#F43F5E"
              stroke="#FFE4E6"
              strokeWidth="1.6"
            />
          ))}

          {/* Caution +13 Badge */}
          <rect x="234" y="106" width="54" height="20" rx="10" fill="#18181B" stroke="#FDE047" strokeWidth="1.8" />
          <text x="261" y="119.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FDE047">
            Q♠ -13
          </text>
        </g>
      );

    case 'pinball':
      return (
        <g>
          {/* Neon Cosmic Pinball Cabinet Playfield Frame */}
          <path
            d="M84 10 L236 10 Q254 10 256 28 L266 132 L54 132 L64 28 Q66 10 84 10 Z"
            fill="#0F172A"
            fillOpacity="0.82"
            stroke="#38BDF8"
            strokeWidth="2.6"
          />
          {/* Inner Neon Guide Lanes */}
          <path d="M74 114 L92 104 L92 66" fill="none" stroke="#F472B6" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M246 114 L228 104 L228 66" fill="none" stroke="#F472B6" strokeWidth="2.4" strokeLinecap="round" />

          {/* Glowing Comet Marble Trail */}
          <path
            d="M116 98 Q138 64 160 44 Q188 30 218 52"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.55"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M126 90 Q144 62 162 46 Q188 34 218 52"
            fill="none"
            stroke="#E0F2FE"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* 3 Neon Pop Bumpers */}
          {[
            { cx: 122, cy: 48, fill: '#06B6D4', ring: '#A5F3FC', pts: '100' },
            { cx: 162, cy: 32, fill: '#F59E0B', ring: '#FEF08A', pts: '500' },
            { cx: 198, cy: 52, fill: '#EC4899', ring: '#FBCFE8', pts: '250' },
          ].map((b, i) => (
            <g key={`pb-${i}`} transform={`translate(${b.cx} ${b.cy})`}>
              <circle cx="0" cy="0" r="16" fill={b.fill} fillOpacity="0.28" stroke={b.ring} strokeWidth="2" />
              <circle cx="0" cy="0" r="11.5" fill={b.fill} stroke="#FFFFFF" strokeWidth="1.6" />
              <text x="0" y="3.5" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF">
                {b.pts}
              </text>
            </g>
          ))}

          {/* Chrome Silver Pinball Marble */}
          <g transform="translate(218 52)">
            <circle cx="0" cy="0" r="8.5" fill="#E2E8F0" stroke="#38BDF8" strokeWidth="2" />
            <circle cx="-2.8" cy="-2.8" r="2.8" fill="#FFFFFF" />
          </g>

          {/* Dual Glowing Angled Flippers */}
          <g transform="translate(106 106) rotate(22)">
            <rect x="0" y="-6" width="46" height="12" rx="6" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="1.8" />
            <circle cx="6" cy="0" r="3.5" fill="#0F172A" />
          </g>
          <g transform="translate(214 106) rotate(-22)">
            <rect x="-46" y="-6" width="46" height="12" rx="6" fill="#F472B6" stroke="#FFFFFF" strokeWidth="1.8" />
            <circle cx="-6" cy="0" r="3.5" fill="#0F172A" />
          </g>

          {/* Starfield Sparkles */}
          <circle cx="38" cy="48" r="2.5" fill="#38BDF8" />
          <circle cx="284" cy="64" r="3" fill="#F472B6" />
          <polygon points="36,92 38,96.5 43,96.5 39,99.5 40.5,104 36,101.2 31.5,104 33,99.5 29,96.5 34,96.5" fill="#FEF08A" />
        </g>
      );

    case 'xocdia':
      return (
        <g>
          {/* Festive Tết Gold Brocade Mat Ring */}
          <ellipse cx="152" cy="96" rx="108" ry="30" fill="#450A0A" fillOpacity="0.55" stroke="#FDE047" strokeWidth="2.2" />

          {/* Ornate White & Gold Porcelain Plate */}
          <ellipse cx="148" cy="94" rx="82" ry="24" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="3.2" />
          <ellipse cx="148" cy="94" rx="64" ry="17" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.4" strokeDasharray="5 3" />

          {/* 4 Glossy Tết Porcelain Tokens (2 Crimson Red, 2 Ivory White = Chẵn!) */}
          {[
            { cx: 112, cy: 92, red: true },
            { cx: 138, cy: 100, red: false },
            { cx: 164, cy: 88, red: true },
            { cx: 186, cy: 96, red: false },
          ].map((tok, i) => (
            <g key={`xd-${i}`} transform={`translate(${tok.cx} ${tok.cy})`}>
              <ellipse cx="0" cy="3.5" rx="13" ry="7.5" fill="#78350F" fillOpacity="0.38" />
              <ellipse
                cx="0"
                cy="0"
                rx="13"
                ry="8"
                fill={tok.red ? '#DC2626' : '#FFFFFF'}
                stroke={tok.red ? '#FDE047' : '#CBD5E1'}
                strokeWidth="2"
              />
              <ellipse cx="-4" cy="-2.2" rx="4.5" ry="2" fill="#FFFFFF" fillOpacity={tok.red ? '0.45' : '0.85'} />
            </g>
          ))}

          {/* Gilded Crimson Porcelain Bowl Tilted & Lifting Off to Reveal */}
          <g transform="translate(206 46) rotate(24)">
            {/* Bowl dome */}
            <path
              d="M-54 12 C-54 -28 54 -28 54 12 Z"
              fill="#B91C1C"
              stroke="#FDE047"
              strokeWidth="2.6"
            />
            {/* Gold decorative Tết bands */}
            <path d="M-44 -4 Q0 -14 44 -4" fill="none" stroke="#FDE047" strokeWidth="2" strokeDasharray="6 4" />
            <ellipse cx="0" cy="12" rx="54" ry="12" fill="#7F1D1D" stroke="#FEF08A" strokeWidth="2.2" />
            {/* Bowl foot knob */}
            <rect x="-15" y="-26" width="30" height="8" rx="4" fill="#F59E0B" stroke="#FEF9C3" strokeWidth="1.6" />
          </g>

          {/* Festive Tết Gold Sparkles & Apricot Blossom Dots */}
          <polygon points="62,36 65,43 72,43 66.5,47.2 68.5,54 62,49.8 55.5,54 57.5,47.2 52,43 59,43" fill="#FEF08A" />
          <polygon points="274,76 276.2,81.5 282,81.5 277.4,84.8 279,90 274,86.8 269,90 270.6,84.8 266,81.5 271.8,81.5" fill="#FEF08A" />
          <circle cx="88" cy="54" r="3.5" fill="#FDE047" />
          <circle cx="268" cy="36" r="3" fill="#FDE68A" />
        </g>
      );

    case 'spades':
      return (
        <g>
          {/* Midnight Navy & Emerald Casino Felt Arc */}
          <ellipse cx="160" cy="78" rx="132" ry="50" fill="#0F172A" fillOpacity="0.62" stroke="#93C5FD" strokeOpacity="0.45" strokeWidth="2.2" />
          <ellipse cx="160" cy="78" rx="118" ry="40" fill="none" stroke="#34D399" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="6 4" />

          {/* Silver Metallic Halo Behind Trump Cards */}
          <circle cx="146" cy="64" r="46" fill="#1E3A8A" fillOpacity="0.42" stroke="#CBD5E1" strokeOpacity="0.6" strokeWidth="1.8" />

          {/* Hero Fanned K♠ & A♠ Trump Cards */}
          <g transform="translate(122 68) rotate(-14)">
            <rect x="-24" y="-34" width="48" height="68" rx="7" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="2" />
            <rect x="-19" y="-29" width="38" height="58" rx="4.5" fill="none" stroke="#CBD5E1" strokeWidth="1.1" />
            <text x="-15" y="-15" fontSize="13" fontWeight="900" fill="#0F172A">K</text>
            <text x="-14" y="-3" fontSize="11" fill="#0F172A">♠</text>
            <text x="0" y="14" textAnchor="middle" fontSize="26" fill="#0F172A">♠</text>
          </g>

          <g transform="translate(162 62) rotate(8)">
            <rect x="-26" y="-36" width="52" height="72" rx="7" fill="#FFFFFF" stroke="#FDE047" strokeWidth="2.4" />
            <rect x="-21" y="-31" width="42" height="62" rx="4.5" fill="none" stroke="#93C5FD" strokeWidth="1.2" />
            <text x="-16" y="-16" fontSize="14" fontWeight="900" fill="#0F172A">A</text>
            <text x="-15" y="-3" fontSize="12" fill="#0F172A">♠</text>
            <text x="0" y="15" textAnchor="middle" fontSize="30" fill="#0F172A">♠</text>
            <text x="16" y="27" textAnchor="end" fontSize="12" fontWeight="900" fill="#0F172A">A</text>
          </g>

          {/* Golden BID 5 Bidding Chip (right) */}
          <g transform="translate(242 80)">
            <circle cx="0" cy="0" r="24" fill="#B45309" stroke="#FEF08A" strokeWidth="2.6" />
            <circle cx="0" cy="0" r="18" fill="#F59E0B" stroke="#FFFBEB" strokeWidth="1.4" strokeDasharray="5 3" />
            <text x="0" y="-2" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#451A03">BID</text>
            <text x="0" y="11" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#FFFDF5">5</text>
          </g>

          {/* Silver-Blue Trump Crown Sparkles */}
          <polygon points="74,34 76.5,40 82.5,40 77.8,43.8 79.5,50 74,46.2 68.5,50 70.2,43.8 65.5,40 71.5,40" fill="#E0F2FE" />
          <polygon points="244,32 246.2,37.2 252,37.2 247.4,40.6 249,46 244,42.8 239,46 240.6,40.6 236,37.2 241.8,37.2" fill="#FEF08A" />
        </g>
      );

    case 'backgammon':
      return (
        <g>
          {/* Carved Walnut Wooden Backgammon Case */}
          <rect x="44" y="14" width="232" height="112" rx="12" fill="#451A03" stroke="#FDE68A" strokeWidth="2.8" />
          {/* Left & Right Inlaid Cream Board Halves */}
          <rect x="52" y="22" width="100" height="96" rx="5" fill="#FEF3C7" />
          <rect x="168" y="22" width="100" height="96" rx="5" fill="#FEF3C7" />
          {/* Center Walnut Bar */}
          <rect x="152" y="20" width="16" height="100" fill="#78350F" stroke="#FDE68A" strokeWidth="1.2" />

          {/* Top & Bottom Alternating Rosewood / Amber Points (Left Half) */}
          {[0, 1, 2, 3, 4].map((i) => {
            const x = 52 + i * 20;
            const darkTop = i % 2 === 0;
            return (
              <g key={`bg-l-${i}`}>
                <polygon points={`${x},22 ${x + 20},22 ${x + 10},64`} fill={darkTop ? '#991B1B' : '#B45309'} />
                <polygon points={`${x},118 ${x + 20},118 ${x + 10},76`} fill={darkTop ? '#B45309' : '#991B1B'} />
              </g>
            );
          })}
          {/* Top & Bottom Alternating Points (Right Half) */}
          {[0, 1, 2, 3, 4].map((i) => {
            const x = 168 + i * 20;
            const darkTop = i % 2 === 1;
            return (
              <g key={`bg-r-${i}`}>
                <polygon points={`${x},22 ${x + 20},22 ${x + 10},64`} fill={darkTop ? '#991B1B' : '#B45309'} />
                <polygon points={`${x},118 ${x + 20},118 ${x + 10},76`} fill={darkTop ? '#B45309' : '#991B1B'} />
              </g>
            );
          })}

          {/* Glossy Rose & Cyan Checkers Stacked on Points */}
          {[
            { cx: 62, cy: 31, c: '#F43F5E' },
            { cx: 62, cy: 45, c: '#F43F5E' },
            { cx: 102, cy: 109, c: '#F43F5E' },
            { cx: 102, cy: 95, c: '#F43F5E' },
            { cx: 102, cy: 81, c: '#F43F5E' },
            { cx: 178, cy: 31, c: '#06B6D4' },
            { cx: 178, cy: 45, c: '#06B6D4' },
            { cx: 258, cy: 109, c: '#06B6D4' },
            { cx: 258, cy: 95, c: '#06B6D4' },
            { cx: 160, cy: 68, c: '#F43F5E' },
          ].map((ck, i) => (
            <g key={`bck-${i}`}>
              <circle cx={ck.cx} cy={ck.cy} r="7.2" fill={ck.c} stroke="#FFFFFF" strokeWidth="1.6" />
              <circle cx={ck.cx - 2} cy={ck.cy - 2} r="2.2" fill="#FFFFFF" fillOpacity="0.65" />
            </g>
          ))}

          {/* Pair of Ivory Dice (6 & 4) on Right Half */}
          <g transform="translate(212 68) rotate(-12)">
            <rect x="-12" y="-12" width="24" height="24" rx="5" fill="#FFFDF9" stroke="#D97706" strokeWidth="1.8" />
            <circle cx="-5.5" cy="-5.5" r="2" fill="#18181B" />
            <circle cx="5.5" cy="-5.5" r="2" fill="#18181B" />
            <circle cx="-5.5" cy="0" r="2" fill="#18181B" />
            <circle cx="5.5" cy="0" r="2" fill="#18181B" />
            <circle cx="-5.5" cy="5.5" r="2" fill="#18181B" />
            <circle cx="5.5" cy="5.5" r="2" fill="#18181B" />
          </g>
          <g transform="translate(238 56) rotate(14)">
            <rect x="-11" y="-11" width="22" height="22" rx="4.5" fill="#FFFDF9" stroke="#D97706" strokeWidth="1.8" />
            <circle cx="-4.8" cy="-4.8" r="2" fill="#DC2626" />
            <circle cx="4.8" cy="-4.8" r="2" fill="#DC2626" />
            <circle cx="-4.8" cy="4.8" r="2" fill="#DC2626" />
            <circle cx="4.8" cy="4.8" r="2" fill="#DC2626" />
          </g>
        </g>
      );

    case 'basketball':
      return (
        <g>
          {/* Sunset Streetball Horizon Glow */}
          <circle cx="88" cy="112" r="46" fill="#FDE047" fillOpacity="0.22" />
          <line x1="20" y1="122" x2="300" y2="122" stroke="#FDBA74" strokeOpacity="0.45" strokeWidth="2" />

          {/* Golden Money Ball Dotted Parabolic Trajectory */}
          <path
            d="M46 106 Q132 10 212 52"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="3.2"
            strokeDasharray="6 6"
            strokeLinecap="round"
          />

          {/* Glass Streetball Backboard & Mounting Pole (Right) */}
          <rect x="262" y="54" width="12" height="74" rx="3" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.4" />
          <rect x="234" y="20" width="44" height="54" rx="6" fill="#E0F2FE" fillOpacity="0.24" stroke="#FFFFFF" strokeWidth="2.6" />
          {/* Inner Shooter's Square */}
          <rect x="244" y="42" width="22" height="20" rx="2" fill="none" stroke="#FB923C" strokeWidth="2" />

          {/* Crisp White Swishing Net */}
          <path
            d="M194 64 L202 100 L226 100 L236 64"
            fill="#FFFFFF"
            fillOpacity="0.16"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <path d="M198 64 L218 100 M212 64 L228 96 M226 64 L204 100 M234 64 L214 98" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1.6" />
          <path d="M198 78 L232 78 M200 90 L228 90" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.4" />

          {/* Bright Orange Hoop Rim */}
          <rect x="190" y="60" width="48" height="6" rx="3" fill="#EA580C" stroke="#FEF08A" strokeWidth="1.5" />

          {/* Spinning Ribbed Basketball Swishing In */}
          <g transform="translate(208 44)">
            <circle cx="0" cy="0" r="19" fill="#F97316" stroke="#7C2D12" strokeWidth="2.2" />
            <path d="M-18 -2 Q0 -10 18 -2 M-18 4 Q0 12 18 4" fill="none" stroke="#431407" strokeWidth="1.6" />
            <path d="M-2 -18 Q-10 0 -2 18 M4 -18 Q12 0 4 18" fill="none" stroke="#431407" strokeWidth="1.6" />
            <circle cx="-6" cy="-7" r="4.5" fill="#FDE68A" fillOpacity="0.45" />
          </g>

          {/* Golden Money Ball Mini Badge (Left) */}
          <g transform="translate(72 52)">
            <circle cx="0" cy="0" r="13" fill="#FACC15" stroke="#FFFBEB" strokeWidth="2" />
            <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill="#78350F">×2</text>
          </g>

          {/* SWISH! Speed Burst Badge */}
          <rect x="52" y="96" width="84" height="22" rx="11" fill="#1E1B4B" stroke="#FDE047" strokeWidth="2" />
          <text x="94" y="111" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FEF08A" letterSpacing="0.8">
            SWISH +3
          </text>
        </g>
      );

    case 'liarsdice':
      return (
        <g>
          {/* Tavern Velvet Dice Mat */}
          <ellipse cx="152" cy="94" rx="112" ry="30" fill="#064E3B" fillOpacity="0.7" stroke="#FDE047" strokeOpacity="0.65" strokeWidth="2.2" />

          {/* Lifted Stitched Mahogany Leather Dice Cup (Top Right) */}
          <g transform="translate(216 44) rotate(26)">
            <path
              d="M-28 -24 L28 -24 L36 22 C36 30 -36 30 -36 22 Z"
              fill="#78350F"
              stroke="#FDE68A"
              strokeWidth="2.4"
            />
            <ellipse cx="0" cy="-24" rx="28" ry="7" fill="#92400E" stroke="#FDE68A" strokeWidth="1.8" />
            <ellipse cx="0" cy="22" rx="36" ry="9" fill="#451A03" stroke="#FEF08A" strokeWidth="2" />
            <line x1="-24" y1="-8" x2="24" y2="-8" stroke="#FDE68A" strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="4 4" />
          </g>

          {/* 3 Matching '5' Dice + 1 Glowing Golden Wild '1★' Die */}
          {[
            { x: 86, y: 88, rot: -10, wild: false },
            { x: 124, y: 80, rot: 8, wild: true },
            { x: 162, y: 92, rot: -6, wild: false },
            { x: 198, y: 86, rot: 14, wild: false },
          ].map((d, idx) => (
            <g key={`ld-${idx}`} transform={`translate(${d.x} ${d.y}) rotate(${d.rot})`}>
              <rect
                x="-14"
                y="-14"
                width="28"
                height="28"
                rx="6"
                fill={d.wild ? '#FEF08A' : '#FFFDF9'}
                stroke={d.wild ? '#F59E0B' : '#CBD5E1'}
                strokeWidth={d.wild ? '2.6' : '1.8'}
              />
              {d.wild ? (
                <polygon
                  points="0,-8.5 2.4,-2.6 8.8,-2.6 3.6,1.2 5.5,7.4 0,3.6 -5.5,7.4 -3.6,1.2 -8.8,-2.6 -2.4,-2.6"
                  fill="#DC2626"
                />
              ) : (
                <>
                  <circle cx="-6.2" cy="-6.2" r="2.2" fill="#0F172A" />
                  <circle cx="6.2" cy="-6.2" r="2.2" fill="#0F172A" />
                  <circle cx="0" cy="0" r="2.2" fill="#0F172A" />
                  <circle cx="-6.2" cy="6.2" r="2.2" fill="#0F172A" />
                  <circle cx="6.2" cy="6.2" r="2.2" fill="#0F172A" />
                </>
              )}
            </g>
          ))}

          {/* Dramatic Crimson-Gold BLUFF! Ribbon */}
          <g transform="translate(106 34)">
            <rect x="-44" y="-12" width="88" height="24" rx="12" fill="#B91C1C" stroke="#FEF08A" strokeWidth="2.2" />
            <text x="0" y="4.2" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#FEF9C3" letterSpacing="1">
              BLUFF!
            </text>
          </g>

          {/* Golden Wild Sparkles */}
          <polygon points="164,34 166.2,39.5 172,39.5 167.4,43 169,48.5 164,45.2 159,48.5 160.6,43 156,39.5 161.8,39.5" fill="#FEF08A" />
          <circle cx="52" cy="64" r="3" fill="#FDE047" />
        </g>
      );

    case 'solitaireduel':
      return (
        <g>
          {/* Crisp Emerald Klondike Felt Table Line */}
          <rect x="26" y="12" width="268" height="116" rx="16" fill="#064E3B" fillOpacity="0.62" stroke="#34D399" strokeOpacity="0.45" strokeWidth="1.8" />

          {/* Top Left Face-Down Stock Pile */}
          <g transform="translate(58 42)">
            <rect x="-17" y="-23" width="34" height="46" rx="5" fill="#881337" stroke="#FDE68A" strokeWidth="1.6" />
            <rect x="-12" y="-18" width="24" height="36" rx="3.5" fill="none" stroke="#FDE68A" strokeOpacity="0.6" strokeWidth="1" />
            <polygon points="0,-7 5,0 0,7 -5,0" fill="#FDE68A" />
          </g>

          {/* Top Right Suit Foundation Slots (♠ ♥ ♦ ♣) with Gleaming A♥ */}
          {[
            { x: 170, suit: '♠', red: false, active: false },
            { x: 208, suit: '♥', red: true, active: true },
            { x: 246, suit: '♦', red: true, active: false },
            { x: 280, suit: '♣', red: false, active: false },
          ].map((slot, i) =>
            slot.active ? (
              <g key={`sf-${i}`} transform={`translate(${slot.x} 42)`}>
                <rect x="-18" y="-24" width="36" height="48" rx="6" fill="#FFFDF9" stroke="#FACC15" strokeWidth="2.4" />
                <text x="-12" y="-10" fontSize="11" fontWeight="900" fill="#DC2626">A</text>
                <text x="0" y="10" textAnchor="middle" fontSize="20" fill="#DC2626">♥</text>
              </g>
            ) : (
              <g key={`sf-${i}`} transform={`translate(${slot.x} 42)`}>
                <rect x="-16" y="-22" width="32" height="44" rx="5.5" fill="#022C22" fillOpacity="0.45" stroke="#6EE7B7" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="4 3" />
                <text x="0" y="6" textAnchor="middle" fontSize="16" fill={slot.red ? '#FDA4AF' : '#A7F3D0'} fillOpacity="0.65">
                  {slot.suit}
                </text>
              </g>
            ),
          )}

          {/* Center-Left Cascading Alternating-Color Klondike Tableau Run (7♠ -> 6♥ -> 5♣) */}
          <g transform="translate(114 48)">
            <rect x="-19" y="-22" width="38" height="48" rx="5.5" fill="#FFFDF9" stroke="#CBD5E1" strokeWidth="1.6" />
            <text x="-13" y="-9" fontSize="11" fontWeight="900" fill="#0F172A">7♠</text>
          </g>
          <g transform="translate(114 68)">
            <rect x="-19" y="-22" width="38" height="48" rx="5.5" fill="#FFFDF9" stroke="#FDA4AF" strokeWidth="1.8" />
            <text x="-13" y="-9" fontSize="11" fontWeight="900" fill="#DC2626">6♥</text>
          </g>
          <g transform="translate(114 88)">
            <rect x="-19" y="-22" width="38" height="48" rx="5.5" fill="#FFFDF9" stroke="#FDE047" strokeWidth="2.2" />
            <text x="-13" y="-9" fontSize="11" fontWeight="900" fill="#0F172A">5♣</text>
            <text x="0" y="13" textAnchor="middle" fontSize="20" fill="#0F172A">♣</text>
          </g>

          {/* Speed Race Arc Arrow to Foundation */}
          <path d="M138 86 Q180 96 206 72" fill="none" stroke="#FEF08A" strokeWidth="2.4" strokeDasharray="5 4" strokeLinecap="round" />
          <polygon points="208,68 200,72 206,77" fill="#FEF08A" />

          {/* Golden Speed Star Sparkles */}
          <polygon points="256,96 258.5,102 265,102 259.8,105.8 261.8,112 256,108.2 250.2,112 252.2,105.8 247,102 253.5,102" fill="#FEF08A" />
          <circle cx="54" cy="104" r="3" fill="#6EE7B7" />
        </g>
      );

    case 'ninemenmorris':
      return (
        <g>
          {/* Carved Royal Walnut Square Morris Board */}
          <rect x="92" y="10" width="136" height="120" rx="14" fill="#3B1A0D" stroke="#FDE68A" strokeWidth="2.6" />

          {/* 3 Concentric Golden Morris Squares */}
          <rect x="108" y="22" width="104" height="96" fill="none" stroke="#F59E0B" strokeWidth="2.2" />
          <rect x="126" y="38" width="68" height="64" fill="none" stroke="#F59E0B" strokeWidth="2" />
          <rect x="144" y="54" width="32" height="32" fill="none" stroke="#F59E0B" strokeWidth="1.8" />

          {/* 4 Midpoint Cross Bridges */}
          <line x1="160" y1="22" x2="160" y2="54" stroke="#F59E0B" strokeWidth="2" />
          <line x1="160" y1="86" x2="160" y2="118" stroke="#F59E0B" strokeWidth="2" />
          <line x1="108" y1="70" x2="144" y2="70" stroke="#F59E0B" strokeWidth="2" />
          <line x1="176" y1="70" x2="212" y2="70" stroke="#F59E0B" strokeWidth="2" />

          {/* Glowing Golden 3-in-a-Row Mill Beam (Top Outer Ring) */}
          <line x1="108" y1="22" x2="212" y2="22" stroke="#FEF08A" strokeWidth="6" strokeOpacity="0.65" strokeLinecap="round" />
          <line x1="108" y1="22" x2="212" y2="22" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />

          {/* Empty Corner Junction Dots */}
          {[
            [108, 118], [160, 118], [212, 118], [126, 102], [194, 38], [144, 54], [176, 86],
          ].map(([nx, ny], i) => (
            <circle key={`mn-${i}`} cx={nx} cy={ny} r="3.2" fill="#FEF3C7" />
          ))}

          {/* Glossy Rose Gems (3-in-a-Row Mill on Top + Cross Gem) */}
          {[
            [108, 22], [160, 22], [212, 22], [144, 86], [194, 70],
          ].map(([gx, gy], i) => (
            <g key={`mr-${i}`}>
              <circle cx={gx} cy={gy} r="7.5" fill="#F43F5E" stroke="#FEF08A" strokeWidth="2" />
              <circle cx={gx - 2.2} cy={gy - 2.2} r="2.2" fill="#FFFFFF" fillOpacity="0.7" />
            </g>
          ))}

          {/* Opposing Glossy Cyan Gems (with Pulsing Capture Ring on Bottom-Right Mid) */}
          {[
            [126, 38], [126, 70], [176, 54], [194, 102],
          ].map(([gx, gy], i) => (
            <g key={`mc-${i}`}>
              {i === 3 && (
                <circle cx={gx} cy={gy} r="12" fill="none" stroke="#FB7185" strokeWidth="2" strokeDasharray="3 2" />
              )}
              <circle cx={gx} cy={gy} r="7.5" fill="#06B6D4" stroke="#E0F2FE" strokeWidth="2" />
              <circle cx={gx - 2.2} cy={gy - 2.2} r="2.2" fill="#FFFFFF" fillOpacity="0.7" />
            </g>
          ))}

          {/* Side Sparkles */}
          <polygon points="56,42 58.5,48 65,48 59.8,51.8 61.8,58 56,54.2 50.2,58 52.2,51.8 47,48 53.5,48" fill="#FEF08A" />
          <polygon points="264,84 266.2,89.5 272,89.5 267.4,93 269,98.5 264,95.2 259,98.5 260.6,93 256,89.5 261.8,89.5" fill="#FDA4AF" />
        </g>
      );

    case 'doodlejump':
      return (
        <g>
          {/* Pastel Clouds at Multiple Altitudes */}
          <g transform="translate(76 96)">
            <rect x="-28" y="-8" width="56" height="16" rx="8" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="2" />
            <circle cx="-12" cy="-7" r="9" fill="#FFFFFF" />
            <circle cx="8" cy="-8" r="10" fill="#FFFFFF" />
          </g>
          <g transform="translate(244 74)">
            <rect x="-26" y="-7" width="52" height="14" rx="7" fill="#7DD3FC" stroke="#E0F2FE" strokeWidth="1.8" />
          </g>

          {/* Center Golden Spring Trampoline Cloud */}
          <g transform="translate(160 112)">
            <rect x="-34" y="-8" width="68" height="16" rx="8" fill="#FFFBEB" stroke="#FACC15" strokeWidth="2.2" />
            {/* Coiled Golden Spring */}
            <path d="M-12 -8 L12 -13 L-12 -18 L12 -23" fill="none" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="-15" y="-26" width="30" height="5" rx="2.5" fill="#FDE047" stroke="#B45309" strokeWidth="1.2" />
          </g>

          {/* Motion Upward Bounce Streaks */}
          <line x1="142" y1="74" x2="142" y2="90" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.8" />
          <line x1="178" y1="74" x2="178" y2="90" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.8" />

          {/* Adorable Bouncing Bear Jumper Mid-Air */}
          <g transform="translate(160 52)">
            {/* Ears */}
            <circle cx="-14" cy="-16" r="7" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.8" />
            <circle cx="14" cy="-16" r="7" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.8" />
            <circle cx="-14" cy="-16" r="3.5" fill="#FDE68A" />
            <circle cx="14" cy="-16" r="3.5" fill="#FDE68A" />
            {/* Bear Body & Head */}
            <ellipse cx="0" cy="4" rx="18" ry="20" fill="#F59E0B" stroke="#FFFBEB" strokeWidth="2.2" />
            <ellipse cx="0" cy="10" rx="11" ry="10" fill="#FEF3C7" />
            {/* Cute Face */}
            <circle cx="-6" cy="-4" r="2.4" fill="#1E1B4B" />
            <circle cx="6" cy="-4" r="2.4" fill="#1E1B4B" />
            <circle cx="-10" cy="1" r="3" fill="#FB7185" fillOpacity="0.6" />
            <circle cx="10" cy="1" r="3" fill="#FB7185" fillOpacity="0.6" />
            <ellipse cx="0" cy="0" rx="3" ry="2" fill="#451A03" />
            {/* Little Jumping Paws */}
            <circle cx="-10" cy="23" r="4.5" fill="#B45309" />
            <circle cx="10" cy="23" r="4.5" fill="#B45309" />
          </g>

          {/* Floating Golden Heart Star Bonus (+30) */}
          <g transform="translate(228 34)">
            <polygon points="0,-13 3.6,-4.2 13,-4.2 5.4,1.6 8.2,10.8 0,5.2 -8.2,10.8 -5.4,1.6 -13,-4.2 -3.6,-4.2" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1.6" />
          </g>
          <circle cx="74" cy="36" r="3" fill="#FEF9C3" />
          <circle cx="96" cy="52" r="2.2" fill="#FFFFFF" />
        </g>
      );

    case 'vietriddles':
      return (
        <g>
          {/* Unfurled Bamboo-Parchment Vietnamese Folk Scroll */}
          <rect x="74" y="22" width="172" height="96" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.6" />
          <rect x="82" y="30" width="156" height="80" rx="4" fill="none" stroke="#B91C1C" strokeOpacity="0.4" strokeWidth="1.4" />
          {/* Left & Right Carved Wooden Scroll Rollers */}
          <rect x="62" y="14" width="14" height="112" rx="7" fill="#78350F" stroke="#FDE68A" strokeWidth="2" />
          <rect x="244" y="14" width="14" height="112" rx="7" fill="#78350F" stroke="#FDE68A" strokeWidth="2" />

          {/* Decorative Poetic Verse Lines on Left of Scroll */}
          <line x1="94" y1="50" x2="146" y2="50" stroke="#92400E" strokeOpacity="0.55" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="94" y1="64" x2="138" y2="64" stroke="#92400E" strokeOpacity="0.45" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="94" y1="78" x2="144" y2="78" stroke="#92400E" strokeOpacity="0.55" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="94" y1="92" x2="128" y2="92" stroke="#92400E" strokeOpacity="0.4" strokeWidth="3.2" strokeLinecap="round" />

          {/* Gleaming Crimson-Gold '?' Imperial Riddle Seal */}
          <g transform="translate(192 70)">
            <circle cx="0" cy="0" r="28" fill="#B91C1C" stroke="#FDE047" strokeWidth="3" />
            <circle cx="0" cy="0" r="21" fill="none" stroke="#FEF08A" strokeOpacity="0.7" strokeWidth="1.4" strokeDasharray="4 3" />
            <text x="0" y="11" textAnchor="middle" fontSize="32" fontWeight="900" fill="#FEF9C3">?</text>
          </g>

          {/* Glowing Mini Red Lantern (Top Left) */}
          <g transform="translate(40 44)">
            <line x1="0" y1="-26" x2="0" y2="-14" stroke="#FDE047" strokeWidth="2" />
            <ellipse cx="0" cy="0" rx="13" ry="15" fill="#DC2626" stroke="#FDE047" strokeWidth="2" />
            <ellipse cx="0" cy="0" rx="6" ry="15" fill="none" stroke="#FDE047" strokeOpacity="0.65" strokeWidth="1.2" />
            <rect x="-6" y="-17" width="12" height="4" rx="1.5" fill="#F59E0B" />
            <rect x="-6" y="13" width="12" height="4" rx="1.5" fill="#F59E0B" />
            <line x1="0" y1="17" x2="0" y2="27" stroke="#FDE047" strokeWidth="2" />
          </g>

          {/* Floating Soft Pink Lotus Petals (Right) */}
          <g transform="translate(282 92)">
            <ellipse cx="0" cy="-6" rx="6" ry="12" fill="#FDA4AF" stroke="#FFF1F2" strokeWidth="1.2" />
            <ellipse cx="-8" cy="0" rx="5.5" ry="10" transform="rotate(-32 -8 0)" fill="#F43F5E" stroke="#FFF1F2" strokeWidth="1.2" />
            <ellipse cx="8" cy="0" rx="5.5" ry="10" transform="rotate(32 8 0)" fill="#F43F5E" stroke="#FFF1F2" strokeWidth="1.2" />
            <circle cx="0" cy="2" r="4" fill="#FDE047" />
          </g>

          {/* Golden Folk Sparkle */}
          <polygon points="278,34 280.2,39.5 286,39.5 281.4,43 283,48.5 278,45.2 273,48.5 274.6,43 270,39.5 275.8,39.5" fill="#FEF08A" />
        </g>
      );

    case 'mahjongsol':
      return (
        <g>
          {/* Imperial Jade Felt Table Border */}
          <rect x="28" y="12" width="264" height="116" rx="16" fill="#064E3B" fillOpacity="0.62" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="2" />

          {/* Layer 0 Base Mahjong Tiles (Beveled Emerald-Backed Ivory) */}
          {[
            { x: 74, y: 74, txt: '一萬', col: '#B91C1C' },
            { x: 112, y: 74, txt: '發財', col: '#047857' },
            { x: 150, y: 74, txt: '三筒', col: '#1D4ED8' },
            { x: 188, y: 74, txt: '發財', col: '#047857' },
            { x: 226, y: 74, txt: '🌸', col: '#DB2777' },
          ].map((t, i) => (
            <g key={`mj0-${i}`} transform={`translate(${t.x} ${t.y})`}>
              {/* 3D Jade Backing Bevel */}
              <rect x="-15" y="-17" width="34" height="44" rx="6" fill="#059669" />
              {/* Ivory Face */}
              <rect x="-17" y="-21" width="34" height="42" rx="6" fill="#FFFDF5" stroke="#D1FAE5" strokeWidth="1.6" />
              <text x="0" y="5" textAnchor="middle" fontSize="13" fontWeight="900" fill={t.col}>
                {t.txt}
              </text>
            </g>
          ))}

          {/* Golden Match Starburst Beam Connecting Layer-1 Matching Pair */}
          <line x1="120" y1="48" x2="196" y2="48" stroke="#FEF08A" strokeWidth="4.5" strokeOpacity="0.8" strokeDasharray="5 4" strokeLinecap="round" />

          {/* Layer 1 Elevated Matching '紅中' Crimson Dragon Tiles */}
          {[
            { x: 120, y: 48, rot: -5 },
            { x: 196, y: 48, rot: 5 },
          ].map((t, i) => (
            <g key={`mj1-${i}`} transform={`translate(${t.x} ${t.y}) rotate(${t.rot})`}>
              {/* Deep Drop Shadow + Jade 3D Edge */}
              <rect x="-14" y="-16" width="38" height="48" rx="7" fill="#022C22" fillOpacity="0.45" />
              <rect x="-17" y="-19" width="38" height="46" rx="7" fill="#10B981" />
              {/* Glowing Gold-Rimmed Ivory Tile Face */}
              <rect x="-19" y="-23" width="38" height="44" rx="7" fill="#FFFDF9" stroke="#FACC15" strokeWidth="2.4" />
              <text x="0" y="5" textAnchor="middle" fontSize="15.5" fontWeight="900" fill="#DC2626">
                紅中
              </text>
            </g>
          ))}

          {/* Center Golden Match Burst Star */}
          <polygon points="158,28 161,36 170,36 162.8,41 165.4,49.5 158,44.4 150.6,49.5 153.2,41 146,36 155,36" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.2" />
          <circle cx="52" cy="36" r="3" fill="#6EE7B7" />
          <circle cx="268" cy="102" r="3" fill="#FEF08A" />
        </g>
      );

    case 'cribbage':
      return (
        <g>
          {/* Carved Mahogany 61-Hole Cribbage Pegging Track (Top) */}
          <rect x="34" y="14" width="252" height="44" rx="22" fill="#451A03" stroke="#FDE68A" strokeWidth="2.6" />
          <rect x="44" y="21" width="232" height="30" rx="15" fill="#78350F" stroke="#D97706" strokeWidth="1.2" />

          {/* Dual Row Drilled Ivory Peg Holes */}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => {
            const x = 60 + i * 16;
            return (
              <g key={`ch-${i}`}>
                <circle cx={x} cy="30" r="2.2" fill="#FEF3C7" fillOpacity="0.82" />
                <circle cx={x} cy="42" r="2.2" fill="#FEF3C7" fillOpacity="0.82" />
              </g>
            );
          })}

          {/* Glowing Rose & Cyan Racing Pegs */}
          <g transform="translate(204 30)">
            <circle cx="0" cy="0" r="5.5" fill="#FB7185" stroke="#FFFFFF" strokeWidth="1.8" />
            <circle cx="-1.5" cy="-1.5" r="1.8" fill="#FFFFFF" />
          </g>
          <g transform="translate(172 42)">
            <circle cx="0" cy="0" r="5.5" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="1.8" />
            <circle cx="-1.5" cy="-1.5" r="1.8" fill="#FFFFFF" />
          </g>

          {/* Finish 61 Medallion */}
          <circle cx="258" cy="36" r="11" fill="#F59E0B" stroke="#FEF9C3" strokeWidth="1.8" />
          <text x="258" y="40" textAnchor="middle" fontSize="10" fontWeight="900" fill="#451A03">61</text>

          {/* Emerald Felt Scoring Cards: 5♠ + 10♥ = 15! */}
          <MiniCardSvg x={106} y={96} rot={-10} rank="5" suit="♠" />
          <MiniCardSvg x={148} y={94} rot={8} rank="10" suit="♥" red />

          {/* Golden Fifteen-Two (+2) Callout Badge */}
          <g transform="translate(226 96)">
            <rect x="-46" y="-16" width="92" height="32" rx="16" fill="#064E3B" stroke="#FDE047" strokeWidth="2.2" />
            <text x="0" y="-1" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#FEF08A">15 = +2!</text>
            <text x="0" y="10.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#A7F3D0">CRIBBAGE</text>
          </g>
        </g>
      );

    case 'crossyroad':
      return (
        <g>
          {/* Layered Top-Down Crossy Lanes: Grass / River / Asphalt Road / Grass */}
          <rect x="0" y="0" width="320" height="28" fill="#16A34A" />
          <rect x="0" y="28" width="320" height="36" fill="#0EA5E9" />
          <rect x="0" y="64" width="320" height="48" fill="#1E293B" />
          <rect x="0" y="112" width="320" height="28" fill="#22C55E" />

          {/* Road Dashed Yellow Center Line */}
          <line x1="8" y1="88" x2="312" y2="88" stroke="#FDE047" strokeWidth="2.6" strokeDasharray="16 12" />

          {/* Sparkling River Water Ripples & Drifting Wooden Logs */}
          <line x1="22" y1="42" x2="54" y2="42" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
          <line x1="256" y1="52" x2="294" y2="52" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
          <rect x="64" y="36" width="76" height="20" rx="8" fill="#92400E" stroke="#FDE68A" strokeWidth="1.8" />
          <line x1="76" y1="44" x2="126" y2="44" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
          <rect x="184" y="36" width="66" height="20" rx="8" fill="#92400E" stroke="#FDE68A" strokeWidth="1.8" />
          <line x1="196" y1="46" x2="238" y2="46" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />

          {/* Stylized Top-Bank Trees */}
          {[36, 128, 282].map((tx, i) => (
            <g key={`crt-${i}`} transform={`translate(${tx} 14)`}>
              <circle cx="0" cy="0" r="10" fill="#15803D" stroke="#BBF7D0" strokeWidth="1.4" />
              <circle cx="-3" cy="-3" r="3" fill="#4ADE80" />
            </g>
          ))}

          {/* Pastel Yellow Taxi (Left Road Lane) */}
          <g transform="translate(76 76)">
            <rect x="-24" y="-9" width="48" height="18" rx="5" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.6" />
            <rect x="-10" y="-7" width="18" height="14" rx="3" fill="#38BDF8" />
            <circle cx="24" cy="-5" r="2.5" fill="#FEF08A" />
            <circle cx="24" cy="5" r="2.5" fill="#FEF08A" />
          </g>

          {/* Coral Pink Coupe (Right Road Lane) */}
          <g transform="translate(242 100)">
            <rect x="-22" y="-9" width="44" height="18" rx="5" fill="#FB7185" stroke="#FFE4E6" strokeWidth="1.6" />
            <rect x="-6" y="-7" width="16" height="14" rx="3" fill="#E0F2FE" />
            <circle cx="-22" cy="-5" r="2.5" fill="#FEF08A" />
            <circle cx="-22" cy="5" r="2.5" fill="#FEF08A" />
          </g>

          {/* Cute Hopping Bear Mid-Jump Across Center Lane */}
          <g transform="translate(158 84)">
            <ellipse cx="0" cy="18" rx="12" ry="4.5" fill="#0F172A" fillOpacity="0.45" />
            <circle cx="-9" cy="-12" r="5" fill="#D97706" stroke="#FFFBEB" strokeWidth="1.4" />
            <circle cx="9" cy="-12" r="5" fill="#D97706" stroke="#FFFBEB" strokeWidth="1.4" />
            <rect x="-13" y="-12" width="26" height="24" rx="11" fill="#F59E0B" stroke="#FFFBEB" strokeWidth="2" />
            <circle cx="-4.5" cy="-2" r="2" fill="#0F172A" />
            <circle cx="4.5" cy="-2" r="2" fill="#0F172A" />
            <ellipse cx="0" cy="3" rx="3.2" ry="2" fill="#FEF3C7" />
          </g>

          {/* Floating Golden Heart Star Bonus */}
          <polygon points="158,14 160.6,20 167,20 161.8,23.8 163.8,30 158,26.2 152.2,30 154.2,23.8 149,20 155.4,20" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1.2" />
        </g>
      );

    case 'lanternsky':
      return (
        <g>
          {/* Starry Hội An Midnight Sky & Golden Crescent Moon */}
          <path
            d="M44 20 A16 16 0 1 0 60 44 A12.5 12.5 0 1 1 44 20 Z"
            fill="#FEF08A"
            stroke="#FFFBEB"
            strokeWidth="1.2"
          />
          {[
            [92, 22], [134, 16], [202, 20], [268, 26], [296, 48], [26, 62], [116, 46], [238, 44],
          ].map(([sx, sy], i) => (
            <circle key={`ls-s-${i}`} cx={sx} cy={sy} r={i % 2 === 0 ? 1.8 : 1.3} fill="#FEF9C3" fillOpacity="0.88" />
          ))}

          {/* Silhouette Twilight Hills Along Horizon */}
          <path d="M0 124 Q80 96 168 118 Q248 98 320 120 L320 140 L0 140 Z" fill="#0F172A" fillOpacity="0.72" />

          {/* Glowing Floating Paper Sky Lanterns Rising Together */}
          {[
            { x: 64, y: 86, s: 0.72, body: '#F97316', rim: '#FEF08A' },
            { x: 108, y: 58, s: 0.92, body: '#F43F5E', rim: '#FDE68A' },
            { x: 214, y: 60, s: 0.88, body: '#EC4899', rim: '#FEF08A' },
            { x: 266, y: 82, s: 0.74, body: '#8B5CF6', rim: '#FDE68A' },
            { x: 132, y: 104, s: 0.64, body: '#14B8A6', rim: '#FEF9C3' },
          ].map((l, idx) => (
            <g key={`ln-${idx}`} transform={`translate(${l.x} ${l.y}) scale(${l.s})`}>
              {/* Soft Outer Candle Halo */}
              <circle cx="0" cy="0" r="24" fill="#FDE047" fillOpacity="0.2" />
              {/* Tapered Paper Sky Lantern Body */}
              <path
                d="M-12 -18 Q0 -23 12 -18 L15 6 Q0 15 -15 6 Z"
                fill={l.body}
                stroke={l.rim}
                strokeWidth="1.8"
              />
              {/* Warm Inner Flame Core */}
              <ellipse cx="0" cy="4" rx="6" ry="7" fill="#FEF08A" fillOpacity="0.92" />
              <ellipse cx="0" cy="10" rx="8" ry="2.6" fill="#78350F" stroke={l.rim} strokeWidth="1" />
              {/* Gold Dangling Tassel */}
              <line x1="0" y1="12.5" x2="0" y2="21" stroke="#FDE047" strokeWidth="1.6" />
            </g>
          ))}

          {/* Center Hero Centennial Royal Gold #100 Sky Lantern & Seal */}
          <g transform="translate(160 54)">
            <circle cx="0" cy="0" r="34" fill="#FACC15" fillOpacity="0.24" />
            <path
              d="M-18 -24 Q0 -31 18 -24 L22 10 Q0 22 -22 10 Z"
              fill="#E11D48"
              stroke="#FEF08A"
              strokeWidth="2.6"
            />
            <ellipse cx="0" cy="8" rx="9" ry="9" fill="#FEF08A" fillOpacity="0.9" />
            <ellipse cx="0" cy="15" rx="12" ry="3.5" fill="#78350F" stroke="#FDE047" strokeWidth="1.3" />
            <line x1="0" y1="18.5" x2="0" y2="28" stroke="#FEF08A" strokeWidth="2" />
            {/* Royal Gold #100 Crest Pill */}
            <rect x="-24" y="-12" width="48" height="20" rx="10" fill="#450A0A" stroke="#FDE047" strokeWidth="2" />
            <text x="0" y="2" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#FEF08A" letterSpacing="0.5">
              #100
            </text>
          </g>
        </g>
      );

    default:
      return (
        <g>
          <circle cx="160" cy="70" r="36" fill="#FFFFFF" fillOpacity="0.16" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="2" />
          <path
            d="M160 92 C136 74 136 52 150 50 C156 49 159 54 160 57 C161 54 164 49 170 50 C184 52 184 74 160 92 Z"
            fill="#FFFFFF"
            fillOpacity="0.9"
          />
        </g>
      );
  }
}

export function GameCoverArt({
  gameId,
  className = '',
  accentFrom,
  accentTo,
}: GameCoverArtProps) {
  const uid = useId().replace(/:/g, '');
  const palette = COVER_PALETTES[gameId] ?? {
    from: accentFrom ?? '#FF6B8B',
    via: accentFrom ?? '#EC4899',
    to: accentTo ?? '#F97316',
    glow: '#FEF08A',
  };

  const from = accentFrom ?? palette.from;
  const to = accentTo ?? palette.to;

  return (
    <div className={`relative w-full overflow-hidden select-none ${className}`}>
      <svg
        viewBox="0 0 320 140"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={from} />
            <stop offset="52%" stopColor={palette.via} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
          <radialGradient id={`glow-${uid}`} cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor={palette.glow} stopOpacity="0.34" />
            <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="320" height="140" fill={`url(#bg-${uid})`} />
        <rect width="320" height="140" fill={`url(#glow-${uid})`} />

        {/* Subtle decorative corner sparkles */}
        <circle cx="28" cy="24" r="2.2" fill="#FFFFFF" fillOpacity="0.55" />
        <circle cx="294" cy="26" r="2.8" fill="#FFFFFF" fillOpacity="0.45" />
        <circle cx="38" cy="118" r="2" fill="#FFFFFF" fillOpacity="0.4" />
        <circle cx="286" cy="112" r="2.4" fill="#FFFFFF" fillOpacity="0.45" />

        {renderGameArtwork(gameId)}
      </svg>
    </div>
  );
}
