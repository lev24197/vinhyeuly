import { Sparkles, Palette, Zap } from 'lucide-react';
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
    emoji: string;
    title: string;
    pillClass: string;
  }
> = {
  high: {
    label: '⚡ 3D Cao',
    shortLabel: '⚡ 3D',
    emoji: '⚡',
    title: 'Đồ họa 3D WebGL Cao (nhấn để đổi sang 3D Nhẹ)',
    pillClass:
      'bg-gradient-to-r from-amber-500/90 to-rose-500/90 text-white border-amber-300/60 shadow-sm shadow-rose-500/20',
  },
  lite: {
    label: '✨ 3D Nhẹ',
    shortLabel: '✨ Nhẹ',
    emoji: '✨',
    title: 'Đồ họa 3D WebGL Nhẹ tiết kiệm pin (nhấn để đổi sang 2D)',
    pillClass:
      'bg-gradient-to-r from-indigo-500/90 to-sky-500/90 text-white border-sky-300/60 shadow-sm shadow-indigo-500/20',
  },
  off: {
    label: '🎨 2D',
    shortLabel: '🎨 2D',
    emoji: '🎨',
    title: 'Chế độ 2D siêu nhẹ không WebGL (nhấn để bật lại 3D Cao)',
    pillClass:
      'bg-slate-800/85 text-slate-100 border-white/25 hover:bg-slate-700/90',
  },
};

export function GraphicsQualityToggle({
  compact = false,
  className = '',
}: GraphicsQualityToggleProps) {
  const [quality, setQuality] = useGraphicsQuality();
  const meta = QUALITY_META[quality];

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
      {quality === 'high' ? (
        <Zap className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      ) : quality === 'lite' ? (
        <Sparkles className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      ) : (
        <Palette className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      )}
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </button>
  );
}
