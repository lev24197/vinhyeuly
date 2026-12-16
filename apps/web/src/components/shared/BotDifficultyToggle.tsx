import { useEffect, useState } from 'react';
import { Bot, Flame, Smile } from 'lucide-react';

export type BotDifficulty = 'easy' | 'normal' | 'hard';

export const BOT_DIFFICULTY_STORAGE_KEY = 'gg2d_bot_difficulty_v1';
export const BOT_DIFFICULTY_CHANGE_EVENT = 'gg2d:bot-difficulty-change';

const DIFFICULTY_ORDER: readonly BotDifficulty[] = ['easy', 'normal', 'hard'];

export interface BotDifficultyMeta {
  id: BotDifficulty;
  label: string;
  shortLabel: string;
  description: string;
}

export const BOT_DIFFICULTY_META: Record<BotDifficulty, BotDifficultyMeta> = {
  easy: {
    id: 'easy',
    label: 'Bot Dễ',
    shortLabel: 'Bot Dễ',
    description: 'Nhẹ nhàng, thư giãn cho hai đứa',
  },
  normal: {
    id: 'normal',
    label: 'Bot Vừa',
    shortLabel: 'Bot Vừa',
    description: 'Cân bằng, tự nhiên như người thật',
  },
  hard: {
    id: 'hard',
    label: 'Bot Khó',
    shortLabel: 'Bot Khó',
    description: 'Thông minh, tính toán chiến thuật sâu',
  },
};

const PILL_CLASSES: Record<BotDifficulty, string> = {
  easy: 'bg-gradient-to-r from-emerald-600/95 to-teal-600/95 text-white border-emerald-300/60 shadow-sm shadow-emerald-500/20',
  normal:
    'bg-gradient-to-r from-amber-500/95 to-orange-500/95 text-white border-amber-300/60 shadow-sm shadow-orange-500/20',
  hard: 'bg-gradient-to-r from-rose-600/95 to-fuchsia-600/95 text-white border-fuchsia-300/60 shadow-sm shadow-rose-500/25',
};

function isValidDifficulty(value: unknown): value is BotDifficulty {
  return value === 'easy' || value === 'normal' || value === 'hard';
}

export function getBotDifficulty(): BotDifficulty {
  try {
    if (typeof localStorage === 'undefined') return 'normal';
    const raw = localStorage.getItem(BOT_DIFFICULTY_STORAGE_KEY);
    return isValidDifficulty(raw) ? raw : 'normal';
  } catch {
    return 'normal';
  }
}

export function setBotDifficulty(difficulty: BotDifficulty): void {
  const safe: BotDifficulty = isValidDifficulty(difficulty) ? difficulty : 'normal';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BOT_DIFFICULTY_STORAGE_KEY, safe);
    }
  } catch {
    // Ignore storage errors in private browsing
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<BotDifficulty>(BOT_DIFFICULTY_CHANGE_EVENT, { detail: safe })
    );
  }
}

export function getNextBotDifficulty(current: BotDifficulty): BotDifficulty {
  const idx = DIFFICULTY_ORDER.indexOf(current);
  return DIFFICULTY_ORDER[(idx + 1) % DIFFICULTY_ORDER.length];
}

export function useBotDifficulty(): readonly [BotDifficulty, (next: BotDifficulty) => void] {
  const [difficulty, setDifficultyState] = useState<BotDifficulty>(() => getBotDifficulty());

  useEffect(() => {
    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<BotDifficulty>).detail;
      if (isValidDifficulty(detail)) {
        setDifficultyState(detail);
      } else {
        setDifficultyState(getBotDifficulty());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === BOT_DIFFICULTY_STORAGE_KEY) {
        setDifficultyState(getBotDifficulty());
      }
    };

    window.addEventListener(BOT_DIFFICULTY_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(BOT_DIFFICULTY_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const update = (next: BotDifficulty) => {
    setDifficultyState(next);
    setBotDifficulty(next);
  };

  return [difficulty, update] as const;
}

export interface BotDifficultyToggleProps {
  compact?: boolean;
  value?: BotDifficulty;
  onChange?: (next: BotDifficulty) => void;
  className?: string;
}

export function BotDifficultyToggle({
  compact = false,
  value,
  onChange,
  className = '',
}: BotDifficultyToggleProps) {
  const [storedDifficulty, setStoredDifficulty] = useBotDifficulty();
  const difficulty: BotDifficulty = isValidDifficulty(value) ? value : storedDifficulty;
  const meta = BOT_DIFFICULTY_META[difficulty];
  const nextDifficulty = getNextBotDifficulty(difficulty);
  const nextMeta = BOT_DIFFICULTY_META[nextDifficulty];

  const handleCycle = () => {
    setStoredDifficulty(nextDifficulty);
    onChange?.(nextDifficulty);
  };

  const titleText = `Độ khó Bot AI: ${meta.label} (${meta.description}) — nhấn để đổi sang ${nextMeta.label}`;
  const iconClass = compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0';

  return (
    <button
      type="button"
      onClick={handleCycle}
      title={titleText}
      aria-label={titleText}
      data-bot-difficulty={difficulty}
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all active:scale-95 cursor-pointer select-none whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px] leading-tight' : 'px-2.5 py-1 text-[11px] leading-tight'
      } ${PILL_CLASSES[difficulty]} ${className}`}
    >
      {difficulty === 'easy' ? (
        <Smile className={iconClass} />
      ) : difficulty === 'normal' ? (
        <Bot className={iconClass} />
      ) : (
        <Flame className={iconClass} />
      )}
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </button>
  );
}
