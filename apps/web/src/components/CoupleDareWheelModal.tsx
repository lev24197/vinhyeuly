import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import {
  CUSTOM_EMOJI_CHOICES,
  DARE_PACKS,
  MAX_CUSTOM_DARES,
  MIN_CUSTOM_DARES,
  addCustomDare,
  getPackSlices,
  loadCustomDares,
  pickSpinOutcome,
  removeCustomDare,
  resetCustomDares,
  type DarePackId,
  type DareSlice,
} from '../utils/dares';
import { soundManager } from '../utils/sound';

export interface CoupleDareWheelModalProps {
  open: boolean;
  onClose: () => void;
  winnerName?: string;
  loserName?: string;
}

const WHEEL_PALETTE: ReadonlyArray<{ fill: string; text: string }> = [
  { fill: '#FFE4E6', text: '#9F1239' }, // soft rose
  { fill: '#FEF3C7', text: '#92400E' }, // warm honey
  { fill: '#E0F2FE', text: '#075985' }, // sky pastel
  { fill: '#F3E8FF', text: '#6B21A8' }, // soft lavender
  { fill: '#DCFCE7', text: '#166534' }, // mint cream
  { fill: '#FFEDD5', text: '#9A3412' }, // peach
  { fill: '#FCE7F3', text: '#9D174D' }, // sakura pink
  { fill: '#CCFBF1', text: '#115E59' }, // aqua pastel
];

const SPIN_DURATION_MS = 4000;

// Decelerating tick schedule (ms from spin start) matching cubic-bezier(0.16, 1, 0.25, 1)
const TICK_SCHEDULE_MS = [
  70, 145, 225, 315, 415, 525, 650, 790, 950, 1130, 1340, 1580, 1860, 2180, 2560, 3000, 3520,
];

function polarToCartesian(cx: number, cy: number, r: number, angleDegClockwiseFromTop: number) {
  const rad = ((angleDegClockwiseFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArcFlag = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function truncateWheelLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1).trim()}…`;
}

export function CoupleDareWheelModal({
  open,
  onClose,
  winnerName,
  loserName,
}: CoupleDareWheelModalProps) {
  const [activePack, setActivePack] = useState<DarePackId>('romantic');
  const [customSlices, setCustomSlices] = useState<DareSlice[]>(() => loadCustomDares());
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [resultSlice, setResultSlice] = useState<DareSlice | null>(null);
  const [newDareText, setNewDareText] = useState('');
  const [newDareEmoji, setNewDareEmoji] = useState<string>(CUSTOM_EMOJI_CHOICES[0]);
  const [customError, setCustomError] = useState<string | null>(null);

  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearSpinTimers = () => {
    for (const id of timersRef.current) {
      clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    if (open) {
      setCustomSlices(loadCustomDares());
    } else {
      clearSpinTimers();
      setIsSpinning(false);
    }
    return () => clearSpinTimers();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSpinning) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, isSpinning, onClose]);

  const slices = useMemo(
    () => getPackSlices(activePack, customSlices),
    [activePack, customSlices]
  );

  if (!open) return null;

  const sliceCount = slices.length;
  const sliceAngle = 360 / Math.max(1, sliceCount);
  const maxLabelChars = sliceCount <= 6 ? 12 : sliceCount <= 8 ? 10 : 8;

  const handleSelectPack = (packId: DarePackId) => {
    if (isSpinning) return;
    setActivePack(packId);
    setResultSlice(null);
    setCustomError(null);
  };

  const handleSpin = () => {
    if (isSpinning || slices.length < 2) return;

    clearSpinTimers();
    setResultSlice(null);
    setIsSpinning(true);

    const { targetIndex, nextRotationDeg } = pickSpinOutcome(
      slices.length,
      rotationDeg,
      Math.random()
    );
    const winningSlice = slices[targetIndex];
    setRotationDeg(nextRotationDeg);

    // Schedule decelerating wheel peg clicks
    for (const delay of TICK_SCHEDULE_MS) {
      const tid = setTimeout(() => {
        soundManager.playStone();
      }, delay);
      timersRef.current.push(tid);
    }

    const doneTimer = setTimeout(() => {
      setIsSpinning(false);
      setResultSlice(winningSlice);
      soundManager.playWin();
      try {
        confetti({
          particleCount: 85,
          spread: 75,
          origin: { y: 0.56 },
          colors: ['#FF6B8B', '#FF9A76', '#FBBF24', '#C084FC', '#34D399'],
        });
      } catch {
        // ignore in canvas-less environments
      }
    }, SPIN_DURATION_MS + 40);
    timersRef.current.push(doneTimer);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSpinning) return;
    const res = addCustomDare(newDareText, newDareEmoji);
    if (!res.ok) {
      setCustomError(res.error ?? 'Không thể thêm ô mới.');
      return;
    }
    setCustomSlices(res.slices);
    setNewDareText('');
    setCustomError(null);
    setResultSlice(null);
  };

  const handleRemoveCustom = (id: string) => {
    if (isSpinning) return;
    const res = removeCustomDare(id);
    if (!res.ok) {
      setCustomError(res.error ?? 'Không thể xóa ô này.');
      return;
    }
    setCustomSlices(res.slices);
    setCustomError(null);
    if (resultSlice?.id === id) setResultSlice(null);
  };

  const handleResetCustom = () => {
    if (isSpinning) return;
    setCustomSlices(resetCustomDares());
    setCustomError(null);
    setResultSlice(null);
  };

  const activePackMeta = DARE_PACKS.find((p) => p.id === activePack) ?? DARE_PACKS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D1B2E]/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={() => {
        if (!isSpinning) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--theme-surface, #FFFFFF)',
          color: 'var(--theme-ink, #2D1B2E)',
          borderColor: 'var(--theme-border, #FECDD3)',
        }}
        className="glass-panel-v3 rounded-3xl max-w-3xl w-full max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl border-2 animate-pop-in"
      >
        {/* Compact Modal Header */}
        <div
          style={{
            backgroundColor: 'var(--theme-bg, #FFF8F3)',
            borderColor: 'var(--theme-border, #FECDD3)',
          }}
          className="shrink-0 px-3 sm:px-5 py-2 sm:py-3 [@media(max-height:500px)]:py-1.5 border-b flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-lg sm:text-xl leading-none shrink-0">🎡</span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                Vòng Quay Hẹn Hò &amp; Hình Phạt Vui
              </h2>
              {winnerName || loserName ? (
                <p
                  style={{ color: 'var(--theme-accent-from, #E11D48)' }}
                  className="text-[10px] sm:text-xs font-extrabold truncate"
                >
                  {winnerName ? `👑 ${winnerName} thắng` : ''}
                  {winnerName && loserName ? ' • ' : ''}
                  {loserName ? `🎯 ${loserName} nhận kèo!` : ''}
                </p>
              ) : (
                <p
                  style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                  className="hidden sm:block text-[11px] font-bold truncate"
                >
                  {activePackMeta.description}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSpinning}
            aria-label="Đóng vòng quay"
            style={{
              backgroundColor: 'var(--theme-surface, #FFFFFF)',
              borderColor: 'var(--theme-border, #FECDD3)',
              color: 'var(--theme-ink, #2D1B2E)',
            }}
            className="p-1.5 rounded-xl border hover:opacity-80 disabled:opacity-40 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Row — Landscape Mobile-First (Left Wheel + Right Controls) */}
        <div className="flex-1 min-h-0 flex flex-row items-stretch gap-2.5 sm:gap-5 p-2.5 sm:p-4 [@media(max-height:500px)]:p-2 overflow-hidden">
          {/* LEFT: Animated SVG Pastel Prize Wheel */}
          <div className="shrink-0 flex flex-col items-center justify-center relative py-0.5">
            {/* Top Golden Pointer Arrow */}
            <div className="relative z-20 -mb-3 sm:-mb-3.5 drop-shadow-[0_3px_5px_rgba(180,83,9,0.45)]">
              <svg width="28" height="24" viewBox="0 0 28 24" aria-hidden="true">
                <path
                  d="M14 23 L2 3 Q1 1 4 1 L24 1 Q27 1 26 3 Z"
                  fill="#F59E0B"
                  stroke="#FFFBEB"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <circle cx="14" cy="7" r="2.5" fill="#FFFBEB" />
              </svg>
            </div>

            {/* Luxury Glowing Wheel Bezel & Rotating SVG */}
            <div className="w-[220px] h-[220px] sm:w-[270px] sm:h-[270px] [@media(max-height:500px)]:w-[228px] [@media(max-height:500px)]:h-[228px] relative rounded-full p-2 bg-gradient-to-br from-[#FF6B8B] via-[#FBBF24] to-[#C084FC] ring-2 ring-amber-300/75 shadow-[0_0_32px_rgba(255,107,139,0.42),0_12px_28px_rgba(245,158,11,0.3)]">
              <div className="w-full h-full rounded-full overflow-hidden bg-white relative">
                <svg
                  viewBox="0 0 300 300"
                  className="w-full h-full block"
                  style={{
                    transform: `rotate(${rotationDeg}deg)`,
                    transition: isSpinning
                      ? `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.16, 1, 0.25, 1)`
                      : 'none',
                  }}
                >
                  {slices.map((slice, idx) => {
                    const startDeg = idx * sliceAngle;
                    const endDeg = (idx + 1) * sliceAngle;
                    const midDeg = startDeg + sliceAngle / 2;
                    const palette = WHEEL_PALETTE[idx % WHEEL_PALETTE.length];
                    const path = buildWedgePath(150, 150, 146, startDeg, endDeg);

                    // Radial label placement: rotate text along wedge centerline pointing outward
                    const textAngle = midDeg - 90;
                    const labelShort = truncateWheelLabel(slice.text, maxLabelChars);

                    return (
                      <g key={slice.id}>
                        <path
                          d={path}
                          fill={palette.fill}
                          stroke="#FFFFFF"
                          strokeWidth="2.5"
                        />
                        <g transform={`translate(150, 150) rotate(${textAngle})`}>
                          <text
                            x="127"
                            y="0"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={sliceCount > 9 ? '14' : '16.5'}
                          >
                            {slice.emoji}
                          </text>
                          <text
                            x="113"
                            y="0"
                            fill={palette.text}
                            textAnchor="end"
                            dominantBaseline="central"
                            fontSize={sliceCount > 9 ? '8.5' : '9.5'}
                            fontWeight="800"
                            fontFamily="Quicksand, Nunito, system-ui, sans-serif"
                          >
                            {labelShort}
                          </text>
                        </g>
                      </g>
                    );
                  })}

                  {/* Outer decorative rim pearl dots */}
                  {Array.from({ length: 16 }).map((_, i) => {
                    const pos = polarToCartesian(150, 150, 143, i * 22.5);
                    return (
                      <circle
                        key={i}
                        cx={pos.x}
                        cy={pos.y}
                        r="2.4"
                        fill={i % 2 === 0 ? '#FFFFFF' : '#FDE68A'}
                        opacity="0.9"
                      />
                    );
                  })}
                </svg>

                {/* Clickable Center Medallion */}
                <button
                  type="button"
                  onClick={handleSpin}
                  disabled={isSpinning || slices.length < 2}
                  title="Quay ngay!"
                  className="arcade-btn-3d absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 rounded-full bg-gradient-to-br from-[#FF6B8B] to-[#FF9A76] border-[3px] border-white flex items-center justify-center text-white font-black text-[11px] sm:text-xs disabled:opacity-80 cursor-pointer"
                >
                  {isSpinning ? '✨' : 'QUAY'}
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Pack Selector Tabs, Result Card / Custom Editor, Spin CTA */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 min-h-0 overflow-hidden">
            {/* 4 Preset Pack Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 shrink-0">
              {DARE_PACKS.map((pack) => {
                const isActive = activePack === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    disabled={isSpinning}
                    onClick={() => handleSelectPack(pack.id)}
                    style={
                      isActive
                        ? {
                            background:
                              'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF9A76))',
                            color: '#FFFFFF',
                            borderColor: 'transparent',
                          }
                        : {
                            backgroundColor: 'var(--theme-bg, #FFF8F3)',
                            color: 'var(--theme-ink, #2D1B2E)',
                            borderColor: 'var(--theme-border, #FECDD3)',
                          }
                    }
                    className={`px-1.5 py-1.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 border transition cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                      isActive ? 'shadow-sm' : 'hover:opacity-90'
                    }`}
                  >
                    <span>{pack.emoji}</span>
                    <span className="truncate">{pack.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Middle Panel: Result Card + Pack Preview OR Custom Editor */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2">
              {/* Bold Celebratory Result Card */}
              {resultSlice && (
                <div
                  style={{
                    backgroundColor: 'var(--theme-bg, #FFFBEB)',
                    borderColor: '#F59E0B',
                  }}
                  className="shimmer-foil rounded-2xl border-2 p-2.5 sm:p-3.5 shadow-sm animate-pop-in"
                >
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-black uppercase tracking-wider text-amber-500">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>🎉 Kết quả vòng quay:</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-2xl sm:text-3xl leading-none shrink-0">
                      {resultSlice.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-black leading-snug">
                        {resultSlice.text}
                      </div>
                      {loserName && (
                        <div
                          style={{ color: 'var(--theme-accent-from, #E11D48)' }}
                          className="text-[11px] font-bold mt-0.5"
                        >
                          👉 Dành cho {loserName} thực hiện ngay nhé!
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activePack === 'custom' ? (
                <div className="space-y-1.5">
                  <form onSubmit={handleAddCustom} className="flex items-center gap-1">
                    <select
                      aria-label="Chọn biểu tượng"
                      value={newDareEmoji}
                      onChange={(e) => setNewDareEmoji(e.target.value)}
                      disabled={isSpinning}
                      className="px-1.5 py-1.5 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400 shrink-0"
                    >
                      {CUSTOM_EMOJI_CHOICES.map((em) => (
                        <option key={em} value={em}>
                          {em}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newDareText}
                      onChange={(e) => {
                        setNewDareText(e.target.value);
                        if (customError) setCustomError(null);
                      }}
                      disabled={isSpinning}
                      placeholder="Thêm kèo / thử thách mới..."
                      maxLength={50}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400"
                    />
                    <button
                      type="submit"
                      disabled={isSpinning || customSlices.length >= MAX_CUSTOM_DARES}
                      className="px-2.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-40 text-white text-xs font-black inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Thêm</span>
                    </button>
                  </form>

                  {customError && (
                    <div className="text-[11px] font-extrabold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1">
                      {customError}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-400 px-0.5">
                    <span>
                      Đang có {customSlices.length}/{MAX_CUSTOM_DARES} ô (tối thiểu{' '}
                      {MIN_CUSTOM_DARES})
                    </span>
                    <button
                      type="button"
                      disabled={isSpinning}
                      onClick={handleResetCustom}
                      className="inline-flex items-center gap-0.5 text-rose-500 hover:text-rose-700 cursor-pointer disabled:opacity-40"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Mặc định
                    </button>
                  </div>

                  <div className="space-y-1">
                    {customSlices.map((slice) => (
                      <div
                        key={slice.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-[#FFFDFB] border border-rose-100 text-xs font-bold"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="shrink-0">{slice.emoji}</span>
                          <span className="truncate text-[#2D1B2E]">{slice.text}</span>
                        </div>
                        <button
                          type="button"
                          disabled={isSpinning || customSlices.length <= MIN_CUSTOM_DARES}
                          onClick={() => handleRemoveCustom(slice.id)}
                          aria-label={`Xóa ${slice.text}`}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                /* Preset Pack Slice Preview Grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {slices.map((slice) => {
                    const isHit = resultSlice?.id === slice.id;
                    return (
                      <div
                        key={slice.id}
                        style={
                          isHit
                            ? {
                                backgroundColor: 'var(--theme-bg, #FEF3C7)',
                                borderColor: '#F59E0B',
                                color: 'var(--theme-ink, #2D1B2E)',
                              }
                            : {
                                backgroundColor: 'var(--theme-bg, #FFFDFB)',
                                borderColor: 'var(--theme-border, #FCE7F3)',
                                color: 'var(--theme-ink, #475569)',
                              }
                        }
                        className={`px-2 py-1 rounded-xl border text-[11px] flex items-center gap-1.5 min-w-0 transition ${
                          isHit ? 'font-black shadow-xs' : 'font-bold opacity-90'
                        }`}
                      >
                        <span className="shrink-0 text-xs">{slice.emoji}</span>
                        <span className="truncate">{slice.text}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Big Glowing Spin CTA */}
            <button
              type="button"
              disabled={isSpinning || slices.length < 2}
              onClick={handleSpin}
              className="arcade-btn-3d shrink-0 w-full py-2 sm:py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] via-[#FF7B7B] to-[#FFA06B] disabled:opacity-60 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{isSpinning ? '✨ Đang quay hồi hộp...' : '🎡 Quay Ngay!'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
