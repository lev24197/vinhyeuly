import { BatteryCharging, Sparkles, Zap } from 'lucide-react';
import {
  getNextGraphicsQuality,
  useGraphicsQuality,
  type GraphicsQuality,
} from '../../three/quality';

export interface GraphicsQualityToggleProps {
  compact?: boolean;
  className?: string;
}

const QUALITY_META: Record<
  GraphicsQuality,
  {
    label: string;
    shortLabel: string;
    title: string;
    pillClass: string;
  }
> = {
  auto: {
    label: 'Tự động',
    shortLabel: 'Auto',
    title: 'Đồ họa Tự động — siêu mượt 60fps trên iPhone, đầy đủ 3D trên máy tính (nhấn để chuyển 3D Cao)',
    pillClass:
      'bg-gradient-to-r from-emerald-500/95 to-teal-500/95 text-white border-emerald-300/60 shadow-sm shadow-emerald-500/20',
  },
  high: {
    label: '3D Cao',
    shortLabel: '3D',
    title: 'Đồ họa 3D WebGL toàn cảnh (nhấn để chuyển Siêu Nhẹ 2D)',
    pillClass:
      'bg-gradient-to-r from-amber-500/95 to-rose-500/95 text-white border-amber-300/60 shadow-sm shadow-rose-500/20',
  },
  off: {
    label: 'Siêu Nhẹ',
    shortLabel: '2D',
    title: 'Chế độ Siêu Nhẹ 2D không WebGL tiết kiệm pin tối đa (nhấn để về Tự động)',
    pillClass:
      'bg-slate-800/90 text-slate-100 border-white/25 hover:bg-slate-700/90',
  },
};

export function GraphicsQualityToggle({
  compact = false,
  className = '',
}: GraphicsQualityToggleProps) {
  const [quality, setQuality] = useGraphicsQuality();
  const meta = QUALITY_META[quality] ?? QUALITY_META.auto;

  const handleCycle = () => {
    setQuality(getNextGraphicsQuality(quality));
  };

  return (
    <button
      type="button"
      onClick={handleCycle}
      title={meta.title}
      aria-label={meta.title}
      data-graphics-quality={quality}
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all active:scale-95 cursor-pointer select-none whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px] leading-tight' : 'px-2.5 py-1 text-[11px] leading-tight'
      } ${meta.pillClass} ${className}`}
    >
      {quality === 'auto' ? (
        <Zap className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      ) : quality === 'high' ? (
        <Sparkles className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      ) : (
        <BatteryCharging className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      )}
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </button>
  );
}
