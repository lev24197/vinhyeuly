import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Palette } from 'lucide-react';
import {
  COUPLE_THEMES,
  getCoupleThemeById,
  type CoupleThemeId,
} from '../utils/themes';

export interface ThemePickerProps {
  themeId: CoupleThemeId;
  onSelectTheme: (id: CoupleThemeId) => void;
  compact?: boolean;
}

export function ThemePicker({
  themeId,
  onSelectTheme,
  compact = false,
}: ThemePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeTheme = getCoupleThemeById(themeId);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`Đổi giao diện: ${activeTheme.name}`}
        className={`inline-flex items-center gap-1.5 rounded-xl bg-white border border-rose-200/80 text-[#2D1B2E] hover:bg-rose-50 transition cursor-pointer shadow-xs ${
          compact ? 'px-2 py-1.5 text-[11px]' : 'px-2.5 py-2 text-xs'
        } font-extrabold`}
      >
        <span
          className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-white shadow-xs"
          style={{
            background: `linear-gradient(135deg, ${activeTheme.accentFrom}, ${activeTheme.accentTo})`,
          }}
        />
        <span className="leading-none text-sm">{activeTheme.emoji}</span>
        {!compact && (
          <span className="hidden sm:inline max-w-[92px] truncate">{activeTheme.shortName}</span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Chọn giao diện màu sắc"
          className="absolute right-0 mt-2 w-60 sm:w-64 rounded-2xl bg-white border-2 border-rose-200/90 shadow-xl shadow-rose-200/40 p-2 z-50 animate-pop-in space-y-1 max-h-[75dvh] overflow-y-auto"
        >
          <div className="px-2 py-1 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-rose-500">
            <Palette className="w-3.5 h-3.5" />
            Giao Diện Cặp Đôi
          </div>

          {COUPLE_THEMES.map((theme) => {
            const selected = theme.id === themeId;
            return (
              <button
                key={theme.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onSelectTheme(theme.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                  selected
                    ? 'bg-rose-50/90 border-rose-300 shadow-xs'
                    : 'bg-white hover:bg-[#FFF8F3] border-transparent'
                }`}
              >
                <span
                  className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center text-base shadow-xs border border-white/80"
                  style={{
                    background: `linear-gradient(135deg, ${theme.accentFrom}, ${theme.accentTo})`,
                  }}
                >
                  {theme.emoji}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="text-xs font-black text-[#2D1B2E] truncate flex items-center gap-1.5">
                    {theme.name}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 truncate">
                    {theme.description}
                  </div>
                </div>

                {selected && (
                  <span className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
