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
        data-theme-picker-trigger={activeTheme.id}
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
          className="absolute right-0 mt-2 w-[284px] sm:w-[324px] max-w-[calc(100vw-16px)] rounded-2xl bg-white border-2 border-rose-200/90 shadow-xl shadow-rose-200/40 p-2 z-50 animate-pop-in space-y-1.5 max-h-[72dvh] overflow-y-auto"
        >
          <div className="px-1.5 py-0.5 flex items-center justify-between gap-2">
            <span
              className={`flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider ${
                activeTheme.isDark ? 'text-amber-200' : 'text-rose-600'
              }`}
            >
              <Palette className="w-3.5 h-3.5 shrink-0" />
              Theme Studio ({COUPLE_THEMES.length})
            </span>
            <span
              className={`text-[10px] font-bold truncate ${
                activeTheme.isDark ? 'text-slate-200' : 'text-slate-600'
              }`}
            >
              {activeTheme.emoji} {activeTheme.shortName}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {COUPLE_THEMES.map((theme) => {
              const selected = theme.id === themeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-theme-option={theme.id}
                  onClick={() => {
                    onSelectTheme(theme.id);
                    setOpen(false);
                  }}
                  className={`relative flex items-center gap-2 px-2 py-1.5 rounded-xl border text-left transition cursor-pointer ${
                    selected
                      ? 'bg-rose-50/95 border-rose-300 shadow-xs'
                      : 'bg-white hover:bg-[#FFF8F3] border-transparent'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-sm shadow-xs border border-white/80 relative overflow-hidden"
                    style={{
                      background: `linear-gradient(135deg, ${theme.accentFrom} 0%, ${theme.accentTo} 100%)`,
                    }}
                  >
                    <span className="leading-none">{theme.emoji}</span>
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-black text-[#2D1B2E] truncate flex items-center gap-1">
                      <span className="truncate">{theme.shortName}</span>
                    </div>
                    <div className="text-[9.5px] font-semibold text-slate-500 truncate">
                      {theme.name}
                    </div>
                  </div>

                  {selected && (
                    <span className="w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
