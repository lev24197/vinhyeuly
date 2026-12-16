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
          style={{
            backgroundColor: activeTheme.isDark ? activeTheme.surface : '#FFFFFF',
            borderColor: activeTheme.isDark ? activeTheme.border : '#FECDD3',
            color: activeTheme.isDark ? activeTheme.ink : '#2D1B2E',
          }}
          className="absolute right-0 mt-2 w-[300px] sm:w-[352px] max-w-[calc(100vw-16px)] rounded-2xl border-2 shadow-xl p-2 z-50 animate-pop-in space-y-1.5 max-h-[72dvh] overflow-y-auto"
        >
          <div className="px-1.5 py-0.5 flex items-center justify-between gap-2">
            <span
              style={{ color: activeTheme.isDark ? '#FEF08A' : '#9F1239' }}
              className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider"
            >
              <Palette className="w-3.5 h-3.5 shrink-0" />
              Theme Studio ({COUPLE_THEMES.length})
            </span>
            <span
              style={{ color: activeTheme.isDark ? '#F8FAFC' : '#334155' }}
              className="text-[10.5px] font-extrabold truncate"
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
                  style={
                    selected
                      ? {
                          backgroundColor: activeTheme.isDark
                            ? 'rgba(192, 132, 252, 0.24)'
                            : '#FFF1F2',
                          borderColor: activeTheme.isDark ? '#F472B6' : '#FB7185',
                        }
                      : {
                          backgroundColor: activeTheme.isDark
                            ? 'rgba(255, 255, 255, 0.04)'
                            : '#FFFFFF',
                          borderColor: activeTheme.isDark
                            ? 'rgba(255, 255, 255, 0.12)'
                            : '#F1F5F9',
                        }
                  }
                  className="relative flex flex-col gap-1 px-2 py-1.5 rounded-xl border text-left transition cursor-pointer hover:brightness-98"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-sm shadow-xs border border-white/80 relative overflow-hidden"
                      style={{
                        background: `linear-gradient(135deg, ${theme.accentFrom} 0%, ${theme.accentTo} 100%)`,
                      }}
                    >
                      <span className="leading-none">{theme.emoji}</span>
                    </span>

                    <div className="flex-1 min-w-0">
                      <div
                        style={{ color: activeTheme.isDark ? '#FFFFFF' : '#1E1023' }}
                        className="text-[11px] font-black truncate leading-tight"
                      >
                        {theme.shortName}
                      </div>
                      <div
                        style={{ color: activeTheme.isDark ? '#DDD6FE' : '#475569' }}
                        className="text-[9.5px] font-bold truncate leading-tight"
                      >
                        {theme.name}
                      </div>
                    </div>

                    {selected && (
                      <span className="w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  {/* 3-Dot Live Palette Swatches + Light/Dark Micro-Tag */}
                  <div className="flex items-center justify-between gap-1.5 pl-0.5 pt-0.5">
                    <div
                      data-theme-swatches={theme.id}
                      className="inline-flex items-center gap-1"
                      aria-hidden="true"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-slate-400/70 shadow-2xs"
                        style={{ backgroundColor: theme.bg }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/80 shadow-2xs"
                        style={{ backgroundColor: theme.accentFrom }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/80 shadow-2xs"
                        style={{ backgroundColor: theme.accentTo }}
                      />
                    </div>
                    <span
                      style={{
                        backgroundColor: activeTheme.isDark
                          ? 'rgba(255, 255, 255, 0.12)'
                          : theme.isDark
                            ? '#1E1B4B'
                            : '#FEF3C7',
                        color: activeTheme.isDark
                          ? '#F8FAFC'
                          : theme.isDark
                            ? '#F8FAFC'
                            : '#78350F',
                      }}
                      className="px-1.5 py-0.2 rounded-full text-[9px] font-black whitespace-nowrap leading-tight"
                    >
                      {theme.isDark ? '🌙 Tối' : '☀️ Sáng'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
