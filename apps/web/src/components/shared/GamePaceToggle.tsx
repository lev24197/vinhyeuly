import { Gauge, Turtle, Zap } from 'lucide-react';
import {
  PACE_META,
  getNextGamePace,
  useGamePace,
  type GamePace,
} from '../../utils/gamePace';

export interface GamePaceToggleProps {
  compact?: boolean;
  className?: string;
  onChange?: (pace: GamePace) => void;
}

const PACE_PILL_CLASSES: Record<GamePace, string> = {
  relaxed:
    'bg-gradient-to-r from-teal-600/95 to-emerald-600/95 text-white border-emerald-300/60 shadow-sm shadow-emerald-500/20',
  normal:
    'bg-gradient-to-r from-violet-600/95 to-fuchsia-600/95 text-white border-fuchsia-300/60 shadow-sm shadow-fuchsia-500/20',
  fast:
    'bg-gradient-to-r from-amber-500/95 to-orange-500/95 text-white border-amber-300/60 shadow-sm shadow-orange-500/20',
};

export function GamePaceToggle({
  compact = false,
  className = '',
  onChange,
}: GamePaceToggleProps) {
  const [pace, setPace] = useGamePace();
  const meta = PACE_META[pace];
  const nextPace = getNextGamePace(pace);
  const nextMeta = PACE_META[nextPace];

  const handleCycle = () => {
    setPace(nextPace);
    onChange?.(nextPace);
  };

  const secondsText = (meta.botDelayMs / 1000).toFixed(meta.botDelayMs % 1000 === 0 ? 1 : 2).replace(/0$/, '');
  const titleText = `Tốc độ Bot & hiệu ứng: ${meta.label} (${secondsText}s) — nhấn để đổi sang ${nextMeta.label}`;
  const iconClass = compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0';

  return (
    <button
      type="button"
      onClick={handleCycle}
      title={titleText}
      aria-label={titleText}
      data-game-pace={pace}
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all active:scale-95 cursor-pointer select-none whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px] leading-tight' : 'px-2.5 py-1 text-[11px] leading-tight'
      } ${PACE_PILL_CLASSES[pace]} ${className}`}
    >
      {pace === 'relaxed' ? (
        <Turtle className={iconClass} />
      ) : pace === 'normal' ? (
        <Gauge className={iconClass} />
      ) : (
        <Zap className={iconClass} />
      )}
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </button>
  );
}
