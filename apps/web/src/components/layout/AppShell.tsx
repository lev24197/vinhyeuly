import { type ReactNode } from 'react';
import {
  BookOpen,
  Compass,
  Headphones,
  Keyboard,
  Mic,
  PenTool,
} from 'lucide-react';
import type { StudioTabId } from '@mandarin-studio/shared/progress';
import { TopBar } from './TopBar';

export interface StudioNavItem {
  id: StudioTabId;
  shortLabel: string;
  fullLabel: string;
  subtitle: string;
  icon: typeof Compass;
}

export const STUDIO_NAV_ITEMS: readonly StudioNavItem[] = [
  {
    id: 'roadmap',
    shortLabel: 'Lộ trình',
    fullLabel: 'Tổng Quan & Lộ Trình',
    subtitle: '4 giai đoạn · Kèm Anki',
    icon: Compass,
  },
  {
    id: 'pronunciation',
    shortLabel: 'Phát âm',
    fullLabel: 'Phát Âm & Thanh Điệu %',
    subtitle: 'Pinyin · 16 cặp thanh',
    icon: Mic,
  },
  {
    id: 'writing',
    shortLabel: 'Viết %',
    fullLabel: 'Viết Chữ Hán Chấm %',
    subtitle: 'Bút thuận · 45 bộ thủ',
    icon: PenTool,
  },
  {
    id: 'grammar',
    shortLabel: 'Ngữ pháp',
    fullLabel: 'Ngữ Pháp Siêu Cơ Bản',
    subtitle: '26 bài · Việt ↔ Trung',
    icon: BookOpen,
  },
  {
    id: 'listening',
    shortLabel: 'Nghe',
    fullLabel: 'Luyện Nghe Phân Biệt',
    subtitle: 'Thanh điệu · Cặp âm',
    icon: Headphones,
  },
  {
    id: 'practice',
    shortLabel: 'Thực hành',
    fullLabel: 'Gõ Pinyin & Hội Thoại',
    subtitle: 'IME v→ü · 12 hội thoại',
    icon: Keyboard,
  },
] as const;

export interface AppShellProps {
  activeTab: StudioTabId;
  onSelectTab: (tab: StudioTabId) => void;
  toneColorsEnabled: boolean;
  onToggleToneColors: () => void;
  onQuickAnkiClick: () => void;
  onOpenSettings: () => void;
  tabBadges?: Partial<Record<StudioTabId, string>>;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  toneColorsEnabled,
  onToggleToneColors,
  onQuickAnkiClick,
  onOpenSettings,
  tabBadges = {},
  children,
}: AppShellProps) {
  const activeMeta = STUDIO_NAV_ITEMS.find((i) => i.id === activeTab) ?? STUDIO_NAV_ITEMS[0];

  return (
    <div
      className="min-h-[100dvh] flex flex-col"
      style={{
        backgroundColor: 'var(--theme-bg)',
        color: 'var(--theme-ink)',
      }}
    >
      {/* Fixed 228px Desktop Sidebar (>= 1024px wide AND > 500px tall) */}
      <aside
        aria-label="Thanh điều hướng chính"
        className="hidden [@media(min-width:1024px)_and_(min-height:501px)]:flex fixed top-0 left-0 bottom-0 w-[228px] border-r z-40 flex-col justify-between p-3"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center font-hanzi font-bold text-base shrink-0"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: '#FFFFFF',
              }}
              aria-hidden="true"
            >
              文
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold leading-tight truncate">Hán Ngữ Studio</div>
              <div className="text-[11px] truncate" style={{ color: 'var(--theme-muted-ink)' }}>
                0 → HSK 1–2 · Không từ vựng
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {STUDIO_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badge = tabBadges[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className="w-full rounded-xl px-3 py-2.5 text-left flex items-center justify-between gap-2 transition cursor-pointer"
                  style={{
                    backgroundColor: isActive ? 'var(--theme-accent-soft)' : 'transparent',
                    color: isActive ? 'var(--theme-accent)' : 'var(--theme-ink)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{item.fullLabel}</div>
                      <div
                        className="text-[10px] truncate"
                        style={{ color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)' }}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  {badge && (
                    <span
                      className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0"
                      style={{
                        backgroundColor: 'var(--theme-surface-subtle)',
                        color: 'var(--theme-muted-ink)',
                      }}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div
          className="rounded-xl p-2.5 border text-[11px] leading-snug"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-muted-ink)',
          }}
        >
          Thiết kế chuyên biệt cho người Việt đang dùng <strong>Anki</strong>: tập trung 100% phát âm %, viết %, ngữ pháp &amp; phản xạ.
        </div>
      </aside>

      {/* Compact 64px Left Icon Rail (Tablet 768–1023px OR Mobile Landscape <= 500px tall!) */}
      <aside
        aria-label="Thanh điều hướng gọn"
        className="hidden [@media(min-width:768px)_and_(max-width:1023px)]:flex [@media(max-height:500px)]:flex fixed top-0 left-0 bottom-0 w-16 border-r z-40 flex-col items-center py-2 gap-1.5 overflow-y-auto"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center font-hanzi font-bold text-sm shrink-0 mb-1"
          style={{
            backgroundColor: 'var(--theme-accent)',
            color: '#FFFFFF',
          }}
          aria-hidden="true"
        >
          文
        </div>
        {STUDIO_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-label={item.fullLabel}
              aria-current={isActive ? 'page' : undefined}
              title={item.fullLabel}
              className="w-12 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer shrink-0"
              style={{
                backgroundColor: isActive ? 'var(--theme-accent-soft)' : 'transparent',
                color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
              }}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[9px] font-bold leading-none truncate max-w-[52px]">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pl-0 [@media(min-width:768px)_and_(max-width:1023px)]:pl-16 [@media(max-height:500px)]:pl-16 [@media(min-width:1024px)_and_(min-height:501px)]:pl-[228px]">
        <TopBar
          activeTabTitle={activeMeta.fullLabel}
          toneColorsEnabled={toneColorsEnabled}
          onToggleToneColors={onToggleToneColors}
          onQuickAnkiClick={onQuickAnkiClick}
          onOpenSettings={onOpenSettings}
        />

        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 pt-4 pb-24 [@media(min-width:768px)]:pb-8 [@media(max-height:500px)]:pb-6 min-w-0">
          {children}
        </main>
      </div>

      {/* Fixed Safe-Area Bottom Tab Bar (Mobile Portrait ONLY: < 768px wide AND > 500px tall) */}
      <nav
        aria-label="Điều hướng dưới cùng"
        className="flex [@media(min-width:768px)]:hidden [@media(max-height:500px)]:hidden fixed bottom-0 left-0 right-0 z-40 border-t safe-pb"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="grid grid-cols-6 w-full min-h-[58px]">
          {STUDIO_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-0.5 transition cursor-pointer min-w-0"
                style={{
                  color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                }}
              >
                <span
                  className="p-1 rounded-lg transition"
                  style={{
                    backgroundColor: isActive ? 'var(--theme-accent-soft)' : 'transparent',
                  }}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-[10px] font-bold leading-tight truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
