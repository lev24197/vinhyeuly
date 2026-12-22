import { type ReactNode } from 'react';
import { Palette, PenTool, Settings } from 'lucide-react';
import { PwaInstallButton } from './PwaInstallHint';

export interface TopBarProps {
  sectionLabel?: string;
  activeTabTitle: string;
  toneColorsEnabled: boolean;
  onToggleToneColors: () => void;
  onQuickAnkiClick: () => void;
  onOpenSettings: () => void;
  accountSlot?: ReactNode;
}

export function TopBar({
  sectionLabel,
  activeTabTitle,
  toneColorsEnabled,
  onToggleToneColors,
  onQuickAnkiClick,
  onOpenSettings,
  accountSlot,
}: TopBarProps) {
  return (
    <header
      className="studio-topbar sticky top-0 z-30 h-[52px] [@media(max-height:500px)]:h-10 border-b safe-px flex items-center justify-between gap-2"
      style={{
        backgroundColor: 'var(--theme-surface)',
        borderColor: 'var(--theme-border)',
      }}
    >
      {/* Left: Mobile Portrait ONLY shows [文] + Active Title; Desktop/Tablet/Landscape shows Section Eyebrow · Active Page Title (ZERO duplicate brand header!) */}
      <div className="flex items-center gap-2 min-w-0">
        <div
          className="studio-seal flex [@media(min-width:768px)]:hidden [@media(max-height:500px)]:hidden w-7 h-7 rounded-md items-center justify-center shrink-0 font-hanzi font-bold text-sm"
          aria-hidden="true"
        >
          文
        </div>

        <div className="min-w-0 flex items-center gap-1.5 leading-tight">
          {sectionLabel && (
            <span
              className="hidden [@media(min-width:768px)]:inline [@media(max-height:500px)]:inline text-xs font-semibold shrink-0"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              {sectionLabel}
            </span>
          )}
          {sectionLabel && (
            <span
              className="hidden [@media(min-width:768px)]:inline [@media(max-height:500px)]:inline text-xs"
              style={{ color: 'var(--theme-border-strong)' }}
              aria-hidden="true"
            >
              ·
            </span>
          )}
          <span className="text-sm font-bold truncate" style={{ color: 'var(--theme-ink)' }}>
            {activeTabTitle}
          </span>
        </div>
      </div>

      {/* Right Action Pills (Clean hierarchy, <= 4 mobile icons, zero competing solid crimson fill) */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onQuickAnkiClick}
          className="studio-press inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[36px] [@media(max-height:500px)]:min-h-[30px] [@media(max-height:500px)]:py-1 rounded-xl text-xs font-semibold border cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-accent)',
            color: 'var(--theme-accent)',
          }}
          title="Dán nhanh chữ Hán từ Anki để luyện viết chấm %"
          aria-label="Kèm Anki — Luyện viết chữ Hán"
        >
          <PenTool className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Kèm Anki</span>
        </button>

        <button
          type="button"
          onClick={onToggleToneColors}
          aria-pressed={toneColorsEnabled}
          className="studio-press inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[36px] [@media(max-height:500px)]:min-h-[30px] [@media(max-height:500px)]:py-1 rounded-xl text-xs font-semibold border cursor-pointer"
          style={{
            backgroundColor: toneColorsEnabled
              ? 'var(--theme-surface-subtle)'
              : 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            color: toneColorsEnabled ? 'var(--theme-ink)' : 'var(--theme-muted-ink)',
          }}
          title="Bật hoặc tắt màu mã hóa 4 thanh điệu"
          aria-label={`Màu thanh điệu: ${toneColorsEnabled ? 'Đang bật' : 'Đang tắt'}`}
        >
          <Palette
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: toneColorsEnabled ? 'var(--tone-1)' : 'var(--theme-muted-ink)' }}
          />
          <span className="hidden md:inline">
            Màu thanh: {toneColorsEnabled ? 'Bật' : 'Tắt'}
          </span>
        </button>

        {/* Demoted PWA Install button: md+ ONLY (hidden on <768px TopBar; also inside Settings) */}
        <div className="hidden md:inline-block">
          <PwaInstallButton compact />
        </div>

        {/* Account & Cloud Sync Pill slot (injected by App.tsx) */}
        {accountSlot}

        <button
          type="button"
          onClick={onOpenSettings}
          className="studio-press inline-flex items-center justify-center min-w-[38px] min-h-[38px] [@media(max-height:500px)]:min-w-[30px] [@media(max-height:500px)]:min-h-[30px] rounded-xl border cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-ink)',
          }}
          aria-label="Mở cài đặt giao diện, âm thanh và sao lưu"
          title="Giao diện, Âm thanh & Sao lưu JSON"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
