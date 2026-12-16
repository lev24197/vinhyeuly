import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import {
  CUSTOM_EMOJI_CHOICES,
  DARE_PACKS,
  PRESET_DARE_SLICES,
  pickSpinOutcome,
  type DarePackId,
  type DareSlice,
} from '../utils/dares';
import {
  CUSTOM_DARE_CATEGORIES,
  MAX_CUSTOM_DARE_ITEMS,
  addCustomDare,
  getCustomDareCategoryEmoji,
  removeCustomDare,
  resetCustomDares,
  toCustomDareSlices,
  useCustomDares,
  type CustomDareCategory,
} from '../utils/customDareStore';
import { soundManager, triggerHaptic } from '../utils/sound';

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
  const customDares = useCustomDares();
  const [activePack, setActivePack] = useState<DarePackId>('romantic');
  const [onlyCustomMode, setOnlyCustomMode] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [resultSlice, setResultSlice] = useState<DareSlice | null>(null);
  const [newDareText, setNewDareText] = useState('');
  const [newDareCategory, setNewDareCategory] = useState<CustomDareCategory>('funny');
  const [newDareEmoji, setNewDareEmoji] = useState<string>(CUSTOM_EMOJI_CHOICES[0]);
  const [customError, setCustomError] = useState<string | null>(null);

  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const customSlices = useMemo(() => toCustomDareSlices(customDares), [customDares]);
  const canUseOnlyCustom = customDares.length >= 2;

  const clearSpinTimers = () => {
    for (const id of timersRef.current) {
      clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    if (!canUseOnlyCustom && onlyCustomMode) {
      setOnlyCustomMode(false);
    }
  }, [canUseOnlyCustom, onlyCustomMode]);

  useEffect(() => {
    if (!open) {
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

  // Active wheel slices:
  // - If "Chỉ quay kèo tự tạo" is ON (requires >=2 custom dares), or on Custom tab with >=2 dares -> pure custom!
  // - Otherwise blends curated pack dares + custom dares (up to 12 wedges) so custom dares join every spin!
  const slices = useMemo<DareSlice[]>(() => {
    if ((onlyCustomMode || activePack === 'custom') && customSlices.length >= 2) {
      return customSlices.slice(0, 12);
    }
    const basePack: Exclude<DarePackId, 'custom'> =
      activePack === 'custom' ? 'romantic' : activePack;
    const curated = PRESET_DARE_SLICES[basePack];
    if (customSlices.length === 0) {
      return [...curated];
    }
    // Keep all custom dares (up to 6) + curated dares to fill a balanced <= 12-wedge wheel
    const customPart = customSlices.slice(0, 6);
    const curatedBudget = Math.max(4, 12 - customPart.length);
    return [...curated.slice(0, curatedBudget), ...customPart];
  }, [activePack, customSlices, onlyCustomMode]);

  if (!open) return null;

  const sliceCount = slices.length;
  const sliceAngle = 360 / Math.max(1, sliceCount);
  const maxLabelChars = sliceCount <= 6 ? 12 : sliceCount <= 8 ? 10 : 8;

  const handleSelectPack = (packId: DarePackId) => {
    if (isSpinning) return;
    setActivePack(packId);
    if (packId !== 'custom') {
      setOnlyCustomMode(false);
    }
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
      triggerHaptic('success');
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reducedMotion) {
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
      }
    }, SPIN_DURATION_MS + 40);
    timersRef.current.push(doneTimer);
  };

  const handleCategoryChange = (cat: CustomDareCategory) => {
    setNewDareCategory(cat);
    setNewDareEmoji(getCustomDareCategoryEmoji(cat));
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSpinning) return;
    const res = addCustomDare(newDareText, newDareCategory, newDareEmoji);
    if (!res.ok) {
      soundManager.playAlert();
      setCustomError(res.error ?? 'Không thể thêm kèo mới.');
      return;
    }
    soundManager.playCorrect();
    triggerHaptic('light');
    setNewDareText('');
    setCustomError(null);
    setResultSlice(null);
  };

  const handleRemoveCustom = (id: string) => {
    if (isSpinning) return;
    const res = removeCustomDare(id);
    if (!res.ok) {
      setCustomError(res.error ?? 'Không thể xóa kèo này.');
      return;
    }
    soundManager.playReaction();
    setCustomError(null);
    if (resultSlice?.id === id) setResultSlice(null);
  };

  const handleResetCustom = () => {
    if (isSpinning) return;
    resetCustomDares();
    setOnlyCustomMode(false);
    setCustomError(null);
    setResultSlice(null);
    soundManager.playReaction();
  };

  const activePackMeta = DARE_PACKS.find((p) => p.id === activePack) ?? DARE_PACKS[0];
  const customIdSet = new Set(customDares.map((c) => c.id));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Vòng Quay Hẹn Hò và Hình Phạt Vui"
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
        className="rounded-3xl max-w-3xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border-2 animate-pop-in"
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
                  style={{ color: 'var(--theme-muted-ink, #5A465C)' }}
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
            <div className="w-[210px] h-[210px] sm:w-[262px] sm:h-[262px] [@media(max-height:500px)]:w-[216px] [@media(max-height:500px)]:h-[216px] [@media(max-height:400px)]:w-[194px] [@media(max-height:400px)]:h-[194px] relative rounded-full p-2 bg-gradient-to-br from-[#FF6B8B] via-[#FBBF24] to-[#C084FC] ring-2 ring-amber-300/75 shadow-[0_0_28px_rgba(255,107,139,0.38),0_10px_24px_rgba(245,158,11,0.28)]">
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
                  aria-label="Quay vòng quay ngay"
                  title="Quay ngay!"
                  className="arcade-btn-3d absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 rounded-full bg-gradient-to-br from-[#FF6B8B] to-[#FF9A76] border-[3px] border-white flex items-center justify-center text-white font-black text-[11px] sm:text-xs disabled:opacity-80 cursor-pointer"
                >
                  {isSpinning ? '✨' : 'QUAY'}
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Pack Selector Tabs, Custom Mode Toggle, Result / Editor, Spin CTA */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 min-h-0 overflow-hidden">
            {/* 4 Pack Tabs (3 Curated + "✏️ Tự thêm hình phạt") */}
            <div className="space-y-1 shrink-0">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                {DARE_PACKS.map((pack) => {
                  const isActive = activePack === pack.id;
                  const label =
                    pack.id === 'custom'
                      ? customDares.length > 0
                        ? `Tự tạo (${customDares.length})`
                        : 'Tự thêm'
                      : pack.shortLabel;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      disabled={isSpinning}
                      aria-pressed={isActive}
                      aria-label={`Chọn bộ kèo ${pack.shortLabel}`}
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
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Blended / Only-Custom Toggle Strip when custom dares exist */}
              {customDares.length > 0 && (
                <div className="flex items-center justify-between gap-1.5 px-1">
                  <span
                    style={{ color: 'var(--theme-muted-ink, #5A465C)' }}
                    className="text-[10px] font-extrabold truncate"
                  >
                    {onlyCustomMode || (activePack === 'custom' && canUseOnlyCustom)
                      ? `🎯 Đang quay ${slices.length} kèo tự tạo`
                      : `✨ Đang gộp thêm ${Math.min(6, customDares.length)} kèo tự tạo vào vòng quay`}
                  </span>
                  {canUseOnlyCustom && activePack !== 'custom' && (
                    <button
                      type="button"
                      disabled={isSpinning}
                      aria-pressed={onlyCustomMode}
                      aria-label="Bật hoặc tắt chế độ chỉ quay kèo tự tạo"
                      onClick={() => {
                        setOnlyCustomMode((v) => !v);
                        setResultSlice(null);
                      }}
                      style={
                        onlyCustomMode
                          ? undefined
                          : {
                              backgroundColor: 'var(--theme-bg, #FFF1F2)',
                              borderColor: 'var(--theme-border, #FECDD3)',
                              color: 'var(--theme-ink, #9F1239)',
                            }
                      }
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black border cursor-pointer shrink-0 transition-colors ${
                        onlyCustomMode
                          ? 'bg-rose-600 border-rose-500 text-white'
                          : 'hover:opacity-90'
                      }`}
                    >
                      {onlyCustomMode ? '✓ Chỉ quay kèo tự tạo' : 'Chỉ quay kèo tự tạo'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Dynamic Middle Panel: Result Card + Pack Preview OR Custom Dare Editor */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2">
              {/* Bold Celebratory Result Card */}
              {resultSlice && (
                <div
                  style={{
                    backgroundColor: 'var(--theme-bg, #FFFBEB)',
                    borderColor: '#F59E0B',
                  }}
                  className="shimmer-foil rounded-2xl border-2 p-2.5 sm:p-3 shadow-sm animate-pop-in"
                >
                  <div
                    style={{ color: 'var(--theme-accent-from, #D97706)' }}
                    className="flex items-center gap-1.5 text-[10px] sm:text-xs font-black uppercase tracking-wider"
                  >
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
                  {/* Category Quick Pills */}
                  <div className="flex flex-wrap gap-1">
                    {CUSTOM_DARE_CATEGORIES.map((cat) => {
                      const active = newDareCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleCategoryChange(cat.id)}
                          style={
                            active
                              ? undefined
                              : {
                                  backgroundColor: 'var(--theme-bg, #FFF8F3)',
                                  color: 'var(--theme-ink, #2D1B2E)',
                                  borderColor: 'var(--theme-border, #FECDD3)',
                                }
                          }
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black border cursor-pointer transition-colors ${
                            active
                              ? 'bg-rose-600 border-rose-500 text-white'
                              : 'hover:opacity-90'
                          }`}
                        >
                          {cat.emoji} {cat.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Add Custom Dare Form */}
                  <form onSubmit={handleAddCustom} className="flex items-center gap-1">
                    <select
                      aria-label="Chọn biểu tượng"
                      value={newDareEmoji}
                      onChange={(e) => setNewDareEmoji(e.target.value)}
                      disabled={isSpinning}
                      style={{
                        backgroundColor: 'var(--theme-bg, #FFF8F3)',
                        color: 'var(--theme-ink, #2D1B2E)',
                        borderColor: 'var(--theme-border, #FECDD3)',
                      }}
                      className="px-1.5 py-1.5 rounded-xl border text-xs font-bold focus:outline-none shrink-0"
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
                      aria-label="Nhập kèo hoặc hình phạt riêng"
                      onChange={(e) => {
                        setNewDareText(e.target.value);
                        if (customError) setCustomError(null);
                      }}
                      disabled={isSpinning}
                      placeholder="✏️ Tự thêm hình phạt / kèo riêng..."
                      maxLength={60}
                      style={{
                        backgroundColor: 'var(--theme-bg, #FFF8F3)',
                        color: 'var(--theme-ink, #2D1B2E)',
                        borderColor: 'var(--theme-border, #FECDD3)',
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border text-xs font-bold focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Thêm kèo tự tạo"
                      disabled={isSpinning || customDares.length >= MAX_CUSTOM_DARE_ITEMS}
                      className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-black inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Thêm</span>
                    </button>
                  </form>

                  {customError && (
                    <div className="text-[11px] font-extrabold text-rose-500 px-1">
                      {customError}
                    </div>
                  )}

                  <div
                    style={{ color: 'var(--theme-muted-ink, #5A465C)' }}
                    className="flex items-center justify-between text-[10px] font-extrabold px-0.5"
                  >
                    <span>
                      Kèo tự tạo: {customDares.length}/{MAX_CUSTOM_DARE_ITEMS}
                      {customDares.length < 2
                        ? ' (thêm >=2 để quay riêng)'
                        : ' (đã sẵn sàng quay riêng!)'}
                    </span>
                    {customDares.length > 0 && (
                      <button
                        type="button"
                        aria-label="Xóa toàn bộ kèo tự tạo"
                        disabled={isSpinning}
                        onClick={handleResetCustom}
                        className="inline-flex items-center gap-0.5 text-rose-500 hover:text-rose-600 cursor-pointer disabled:opacity-40"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Xóa hết
                      </button>
                    )}
                  </div>

                  {customDares.length === 0 ? (
                    <div
                      style={{
                        backgroundColor: 'var(--theme-bg, #FFFDFB)',
                        borderColor: 'var(--theme-border, #FECDD3)',
                      }}
                      className="rounded-xl border border-dashed p-3 text-center text-[11px] font-bold opacity-85"
                    >
                      ✏️ Hãy thêm kèo riêng của hai bạn (VD: &ldquo;Bao trà đào&rdquo;, &ldquo;Hát 1 bài&rdquo;) — kèo mới sẽ tự động góp mặt trên vòng quay!
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {customDares.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            backgroundColor: 'var(--theme-bg, #FFFDFB)',
                            borderColor: 'var(--theme-border, #FECDD3)',
                            color: 'var(--theme-ink, #2D1B2E)',
                          }}
                          className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl border text-xs font-bold"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="shrink-0">{item.emoji}</span>
                            <span className="truncate">{item.text}</span>
                          </div>
                          <button
                            type="button"
                            disabled={isSpinning}
                            onClick={() => handleRemoveCustom(item.id)}
                            aria-label={`Xóa ${item.text}`}
                            className="p-1 rounded-lg opacity-70 hover:opacity-100 hover:text-rose-500 disabled:opacity-30 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                /* Curated (+ Custom Blended) Slice Preview Grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {slices.map((slice) => {
                    const isHit = resultSlice?.id === slice.id;
                    const isCustom = customIdSet.has(slice.id);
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
                                borderColor: isCustom
                                  ? '#FB7185'
                                  : 'var(--theme-border, #FCE7F3)',
                                color: 'var(--theme-ink, #2D1B2E)',
                              }
                        }
                        className={`px-2 py-1 rounded-xl border text-[11px] flex items-center gap-1.5 min-w-0 transition ${
                          isHit ? 'font-black shadow-xs' : 'font-bold'
                        }`}
                      >
                        <span className="shrink-0 text-xs">{slice.emoji}</span>
                        <span className="truncate flex-1">{slice.text}</span>
                        {isCustom && (
                          <span className="text-[9px] px-1 rounded bg-rose-500/15 text-rose-500 font-black shrink-0">
                            Tự tạo
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Big Glowing Spin CTA */}
            <button
              type="button"
              aria-label="Quay vòng quay hẹn hò và hình phạt vui"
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
