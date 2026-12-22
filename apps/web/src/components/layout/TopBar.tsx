import { Palette, PenTool, Settings } from 'lucide-react';
import { PwaInstallButton } from './PwaInstallHint';

export interface TopBarProps {
  activeTabTitle: string;
  toneColorsEnabled: boolean;
  onToggleToneColors: () => void;
  onQuickAnkiClick: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  activeTabTitle,
  toneColorsEnabled,
  onToggleToneColors,
  onQuickAnkiClick,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header
      className="sticky top-0 z-30 h-12 border-b safe-px flex items-center justify-between gap-2"
      style={{
        backgroundColor: 'var(--theme-surface)',
        borderColor: 'var(--theme-border)',
      }}
    >
      {/* Left Brand Seal & Active View Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 font-hanzi font-bold text-sm"
          style={{
            backgroundColor: 'var(--theme-accent)',
            color: '#FFFFFF',
          }}
          aria-hidden="true"
        >
          文
        </div>
        <div className="min-w-0 leading-tight">
          <div className="text-xs sm:text-sm font-extrabold truncate">Hán Ngữ Studio</div>
          <div className="text-[10px] font-semibold truncate sm:hidden" style={{ color: 'var(--theme-muted-ink)' }}>
            {activeTabTitle}
          </div>
        </div>
      </div>

      {/* Right Action Pills */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onQuickAnkiClick}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: 'var(--theme-accent-soft)',
            borderColor: 'var(--theme-accent)',
            color: 'var(--theme-accent)',
          }}
          title="Dán nhanh chữ Hán từ Anki để luyện viết chấm %"
        >
          <PenTool className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xs:inline sm:inline">Kèm Anki</span>
        </button>

        <button
          type="button"
          onClick={onToggleToneColors}
          aria-pressed={toneColorsEnabled}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: toneColorsEnabled
              ? 'var(--theme-surface-subtle)'
              : 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            color: toneColorsEnabled ? 'var(--theme-ink)' : 'var(--theme-muted-ink)',
          }}
          title="Bật hoặc tắt màu mã hóa 4 thanh điệu"
        >
          <Palette className="w-3.5 h-3.5 shrink-0" style={{ color: toneColorsEnabled ? 'var(--tone-1)' : 'var(--theme-muted-ink)' }} />
          <span className="hidden md:inline">
            Màu thanh: {toneColorsEnabled ? 'Bật' : 'Tắt'}
          </span>
        </button>

        <PwaInstallButton compact />

        <button
          type="button"
          onClick={onOpenSettings}
          className="p-2 rounded-xl border cursor-pointer hover:opacity-85"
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
