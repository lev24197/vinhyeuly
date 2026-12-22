import { useEffect, useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Compass,
  Flame,
  Headphones,
  Keyboard,
  LayoutGrid,
  Library,
  Mic,
  PenTool,
  X,
} from 'lucide-react';
import { TopBar } from './TopBar';

export type StudyTabId =
  | 'roadmap'
  | 'plan30'
  | 'pronunciation'
  | 'writing'
  | 'grammar'
  | 'listening'
  | 'practice'
  | 'analytics'
  | 'resources';

export type StudioNavSectionId = 'orientation' | 'skills' | 'optimize';

export interface StudioNavItem {
  id: StudyTabId;
  section: StudioNavSectionId;
  sectionLabel: string;
  shortLabel: string;
  fullLabel: string;
  subtitle: string;
  icon: typeof Compass;
}

export const STUDIO_NAV_SECTIONS: readonly { id: StudioNavSectionId; label: string }[] = [
  { id: 'orientation', label: 'ĐỊNH HƯỚNG' },
  { id: 'skills', label: '5 PHÒNG LUYỆN KỸ NĂNG' },
  { id: 'optimize', label: 'TỐI ƯU & TÀI NGUYÊN' },
] as const;

export const STUDIO_NAV_ITEMS: readonly StudioNavItem[] = [
  {
    id: 'roadmap',
    section: 'orientation',
    sectionLabel: 'Định Hướng',
    shortLabel: 'Trang chủ',
    fullLabel: 'Trang Chủ',
    subtitle: 'Hôm nay & Kèm Anki',
    icon: Compass,
  },
  {
    id: 'plan30',
    section: 'orientation',
    sectionLabel: 'Định Hướng',
    shortLabel: '30 Ngày',
    fullLabel: 'Lộ Trình 30 Ngày',
    subtitle: 'Bài học theo ngày',
    icon: CalendarDays,
  },
  {
    id: 'pronunciation',
    section: 'skills',
    sectionLabel: 'Luyện Kỹ Năng',
    shortLabel: 'Phát âm',
    fullLabel: 'Phát Âm & Thanh %',
    subtitle: 'Pinyin · 16 cặp thanh',
    icon: Mic,
  },
  {
    id: 'writing',
    section: 'skills',
    sectionLabel: 'Luyện Kỹ Năng',
    shortLabel: 'Viết %',
    fullLabel: 'Viết Chữ Hán %',
    subtitle: 'Bút thuận · 45 bộ thủ',
    icon: PenTool,
  },
  {
    id: 'grammar',
    section: 'skills',
    sectionLabel: 'Luyện Kỹ Năng',
    shortLabel: 'Ngữ pháp',
    fullLabel: 'Ngữ Pháp Cơ Bản',
    subtitle: '26 bài · Việt ↔ Trung',
    icon: BookOpen,
  },
  {
    id: 'listening',
    section: 'skills',
    sectionLabel: 'Luyện Kỹ Năng',
    shortLabel: 'Nghe',
    fullLabel: 'Luyện Tai Nghe',
    subtitle: 'Thanh điệu · Cặp âm',
    icon: Headphones,
  },
  {
    id: 'practice',
    section: 'skills',
    sectionLabel: 'Luyện Kỹ Năng',
    shortLabel: 'Gõ & Thoại',
    fullLabel: 'Gõ & Hội Thoại',
    subtitle: 'IME v→ü · 12 hội thoại',
    icon: Keyboard,
  },
  {
    id: 'analytics',
    section: 'optimize',
    sectionLabel: 'Tối Ưu & Tài Nguyên',
    shortLabel: 'Phân tích',
    fullLabel: 'Phân Tích & Tối Ưu',
    subtitle: 'Radar lỗi & đề xuất',
    icon: BarChart3,
  },
  {
    id: 'resources',
    section: 'optimize',
    sectionLabel: 'Tối Ưu & Tài Nguyên',
    shortLabel: 'Tài nguyên',
    fullLabel: 'Thư Viện Tài Nguyên',
    subtitle: 'Cẩm nang · Bộ thủ · Anki',
    icon: Library,
  },
] as const;

const PRIMARY_MOBILE_IDS: readonly StudyTabId[] = [
  'roadmap',
  'pronunciation',
  'writing',
  'grammar',
] as const;

const SHEET_GROUP_PLAN_IDS: readonly StudyTabId[] = ['plan30', 'analytics', 'resources'] as const;
const SHEET_GROUP_EXTRA_SKILL_IDS: readonly StudyTabId[] = ['listening', 'practice'] as const;
const ALL_SHEET_IDS = new Set<StudyTabId>([...SHEET_GROUP_PLAN_IDS, ...SHEET_GROUP_EXTRA_SKILL_IDS]);

export interface AppShellPlan30Summary {
  currentDay: number;
  completedDays: number;
  streakDays: number;
}

export interface AppShellProps<TTab extends StudyTabId = StudyTabId> {
  activeTab: TTab;
  onSelectTab: (tab: TTab) => void;
  toneColorsEnabled: boolean;
  onToggleToneColors: () => void;
  onQuickAnkiClick: () => void;
  onOpenSettings: () => void;
  accountSlot?: ReactNode;
  tabBadges?: Partial<Record<StudyTabId, string>>;
  plan30Summary?: AppShellPlan30Summary;
  children: ReactNode;
}

export function AppShell<TTab extends StudyTabId = StudyTabId>({
  activeTab,
  onSelectTab,
  toneColorsEnabled,
  onToggleToneColors,
  onQuickAnkiClick,
  onOpenSettings,
  accountSlot,
  tabBadges = {},
  plan30Summary,
  children,
}: AppShellProps<TTab>) {
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const activeMeta = STUDIO_NAV_ITEMS.find((i) => i.id === activeTab) ?? STUDIO_NAV_ITEMS[0];
  const isSheetTabActive = ALL_SHEET_IDS.has(activeTab);

  const primaryMobileItems = PRIMARY_MOBILE_IDS.map(
    (id) => STUDIO_NAV_ITEMS.find((item) => item.id === id)!
  );
  const sheetPlanItems = SHEET_GROUP_PLAN_IDS.map(
    (id) => STUDIO_NAV_ITEMS.find((item) => item.id === id)!
  );
  const sheetExtraSkillItems = SHEET_GROUP_EXTRA_SKILL_IDS.map(
    (id) => STUDIO_NAV_ITEMS.find((item) => item.id === id)!
  );

  const currentDay = Math.max(1, Math.min(30, plan30Summary?.currentDay ?? 1));
  const completedDays = Math.max(0, Math.min(30, plan30Summary?.completedDays ?? 0));
  const streakDays = Math.max(0, plan30Summary?.streakDays ?? 0);
  const planPct = Math.round((completedDays / 30) * 100);

  useEffect(() => {
    if (!moreSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreSheetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreSheetOpen]);

  const handleNavClick = (id: StudyTabId) => {
    setMoreSheetOpen(false);
    onSelectTab(id as TTab);
  };

  return (
    <div
      className="min-h-[100dvh] flex flex-col"
      style={{
        backgroundColor: 'var(--theme-bg)',
        color: 'var(--theme-ink)',
      }}
    >
      {/* Fixed 248px Desktop Sidebar (>= 1024px wide AND >= 501px tall) */}
      <aside
        aria-label="Thanh điều hướng chính"
        className="hidden [@media(min-width:1024px)_and_(min-height:501px)]:flex fixed top-0 left-0 bottom-0 w-[248px] border-r z-40 flex-col justify-between p-3 overflow-y-auto"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="space-y-4">
          {/* Single Authoritative Brand Header (NOT repeated in TopBar on Desktop!) */}
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div
              className="studio-seal w-9 h-9 rounded-lg flex items-center justify-center font-hanzi font-bold text-base shrink-0"
              aria-hidden="true"
            >
              文
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold leading-tight tracking-tight">Hán Ngữ Studio</div>
              <div className="text-[11px] leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
                0 → HSK 1–2 · Kèm Anki
              </div>
            </div>
          </div>

          <nav className="space-y-3.5" aria-label="Danh mục phòng học">
            {STUDIO_NAV_SECTIONS.map((sec) => {
              const items = STUDIO_NAV_ITEMS.filter((item) => item.section === sec.id);
              return (
                <div key={sec.id} className="space-y-1">
                  <div
                    className="px-2.5 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--theme-muted-ink)' }}
                  >
                    {sec.label}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      const badge =
                        tabBadges[item.id] ??
                        (item.id === 'plan30' ? `N${currentDay}/30` : undefined);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavClick(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className="studio-press w-full rounded-xl px-2.5 py-2 text-left flex items-center justify-between gap-2 border border-transparent cursor-pointer"
                          style={{
                            backgroundColor: isActive ? 'var(--theme-accent-soft)' : 'transparent',
                            color: isActive ? 'var(--theme-accent)' : 'var(--theme-ink)',
                          }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[13px] font-semibold leading-tight whitespace-nowrap">
                                {item.fullLabel}
                              </div>
                              <div
                                className="text-[11px] leading-tight mt-0.5 whitespace-nowrap"
                                style={{
                                  color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                                }}
                              >
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          {badge && (
                            <span
                              className="tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0"
                              style={{
                                backgroundColor: isActive
                                  ? 'var(--theme-surface)'
                                  : 'var(--theme-surface-subtle)',
                                color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                              }}
                            >
                              {badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Dynamic Day X/30 Progress & Streak Footer */}
        <button
          type="button"
          onClick={() => handleNavClick('plan30')}
          className="studio-press mt-4 w-full rounded-xl p-3 border text-left space-y-2 cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tabular-nums text-xs font-bold" style={{ color: 'var(--theme-ink)' }}>
              Ngày {currentDay} / 30
            </span>
            <span
              className="tabular-nums inline-flex items-center gap-1 text-[11px] font-bold"
              style={{ color: 'var(--theme-warning)' }}
            >
              <Flame className="w-3.5 h-3.5" />
              {streakDays} ngày
            </span>
          </div>
          <div
            className="w-full h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--theme-border)' }}
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(4, planPct)}%`,
                backgroundColor: completedDays >= 30 ? 'var(--theme-success)' : 'var(--theme-accent)',
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
            <span className="tabular-nums whitespace-nowrap">Đã đóng {completedDays}/30 ngày</span>
            <span className="font-semibold whitespace-nowrap shrink-0" style={{ color: 'var(--theme-accent)' }}>
              Lộ trình →
            </span>
          </div>
        </button>
      </aside>

      {/* Tablet Portrait 64px Left Icon Rail (768–1023px wide AND >= 501px tall): all 9 items with 2 hairline dividers */}
      <aside
        aria-label="Thanh điều hướng máy tính bảng"
        className="hidden [@media(min-width:768px)_and_(max-width:1023px)_and_(min-height:501px)]:flex fixed top-0 left-0 bottom-0 w-16 border-r z-40 flex-col items-center py-2.5 gap-1 overflow-y-auto"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div
          className="studio-seal w-8 h-8 rounded-lg flex items-center justify-center font-hanzi font-bold text-sm shrink-0 mb-1.5"
          aria-hidden="true"
        >
          文
        </div>
        {STUDIO_NAV_SECTIONS.map((sec, secIdx) => {
          const items = STUDIO_NAV_ITEMS.filter((item) => item.section === sec.id);
          return (
            <div key={sec.id} className="w-full flex flex-col items-center gap-1">
              {secIdx > 0 && (
                <div
                  className="w-8 h-px my-1"
                  style={{ backgroundColor: 'var(--theme-border)' }}
                  aria-hidden="true"
                />
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-label={item.fullLabel}
                    aria-current={isActive ? 'page' : undefined}
                    title={item.fullLabel}
                    className="studio-press w-12 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer shrink-0"
                    style={{
                      backgroundColor: isActive ? 'var(--theme-accent-soft)' : 'transparent',
                      color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                    }}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[11px] font-semibold leading-none truncate max-w-[54px]">
                      {item.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </aside>

      {/* Mobile Landscape 64px Left Rail (<= 500px tall): compact [文] + same 5 primary slots -> ZERO vertical clipping! */}
      <aside
        aria-label="Thanh điều hướng ngang"
        className="hidden [@media(max-height:500px)]:flex fixed top-0 left-0 bottom-0 w-16 border-r z-40 flex-col items-center justify-between py-2"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div
          className="studio-seal w-7 h-7 rounded-md flex items-center justify-center font-hanzi font-bold text-xs shrink-0"
          aria-hidden="true"
        >
          文
        </div>

        <div className="flex flex-col items-center gap-1 w-full">
          {primaryMobileItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-label={item.fullLabel}
                aria-current={isActive ? 'page' : undefined}
                title={item.fullLabel}
                className="studio-press w-12 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer shrink-0"
                style={{
                  backgroundColor: isActive ? 'var(--theme-accent-soft)' : 'transparent',
                  color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                }}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[11px] font-semibold leading-none truncate max-w-[56px]">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            aria-label="Mở rộng: Lộ trình 30 ngày, Phân tích, Tài nguyên, Nghe, Hội thoại"
            aria-expanded={moreSheetOpen}
            aria-haspopup="dialog"
            className="studio-press relative w-12 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer shrink-0"
            style={{
              backgroundColor: isSheetTabActive || moreSheetOpen ? 'var(--theme-accent-soft)' : 'transparent',
              color: isSheetTabActive || moreSheetOpen ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
            }}
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="text-[11px] font-semibold leading-none">Mở rộng</span>
            {isSheetTabActive && (
              <span
                className="w-1.5 h-1.5 rounded-full absolute top-1 right-2"
                style={{ backgroundColor: 'var(--theme-accent)' }}
                aria-hidden="true"
              />
            )}
          </button>
        </div>

        <div className="h-1" aria-hidden="true" />
      </aside>

      {/* Main Content Area */}
      <div className="studio-content-shell flex-1 flex flex-col min-w-0 pl-0 [@media(min-width:768px)_and_(max-width:1023px)_and_(min-height:501px)]:pl-16 [@media(max-height:500px)]:pl-16 [@media(min-width:1024px)_and_(min-height:501px)]:pl-[248px]">
        <TopBar
          sectionLabel={activeMeta.sectionLabel}
          activeTabTitle={activeMeta.fullLabel}
          toneColorsEnabled={toneColorsEnabled}
          onToggleToneColors={onToggleToneColors}
          onQuickAnkiClick={onQuickAnkiClick}
          onOpenSettings={onOpenSettings}
          accountSlot={accountSlot}
        />

        <main className="studio-main-pad flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 pt-4 pb-24 [@media(min-width:768px)]:pb-8 [@media(max-height:500px)]:pb-4 min-w-0">
          {children}
        </main>
      </div>

      {/* Fixed Safe-Area 5-Slot Bottom Tab Bar (Mobile Portrait ONLY: < 768px wide AND > 500px tall) */}
      <nav
        aria-label="Điều hướng dưới cùng"
        className="flex [@media(min-width:768px)]:hidden [@media(max-height:500px)]:hidden fixed bottom-0 left-0 right-0 z-40 border-t safe-pb"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="grid grid-cols-5 w-full min-h-[58px]">
          {primaryMobileItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className="studio-press flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 cursor-pointer min-w-0"
                style={{
                  color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                }}
              >
                <span
                  className="p-1 rounded-lg"
                  style={{
                    backgroundColor: isActive ? 'var(--theme-accent-soft)' : 'transparent',
                  }}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <span className="text-[11px] font-semibold leading-tight truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            aria-label="Mở rộng phòng luyện và tài nguyên"
            aria-expanded={moreSheetOpen}
            aria-haspopup="dialog"
            className="studio-press relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 cursor-pointer min-w-0"
            style={{
              color: isSheetTabActive || moreSheetOpen ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
            }}
          >
            <span
              className="relative p-1 rounded-lg"
              style={{
                backgroundColor:
                  isSheetTabActive || moreSheetOpen ? 'var(--theme-accent-soft)' : 'transparent',
              }}
            >
              <LayoutGrid className="w-[18px] h-[18px]" />
              {isSheetTabActive && (
                <span
                  className="w-1.5 h-1.5 rounded-full absolute top-0.5 right-0.5"
                  style={{ backgroundColor: 'var(--theme-accent)' }}
                  aria-hidden="true"
                />
              )}
            </span>
            <span className="text-[11px] font-semibold leading-tight truncate max-w-full">
              Mở rộng
            </span>
          </button>
        </div>
      </nav>

      {/* Crisp Zero-Blur Studio Sheet (Portrait Bottom Sheet / Landscape Side Drawer) */}
      {moreSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center [@media(max-height:500px)]:items-stretch [@media(max-height:500px)]:justify-start"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreSheetOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Phòng luyện mở rộng và tài nguyên"
            className="studio-card-raised animate-pop-in w-full max-w-md rounded-t-3xl [@media(max-height:500px)]:rounded-none [@media(max-height:500px)]:rounded-r-2xl [@media(max-height:500px)]:w-80 max-h-[88dvh] [@media(max-height:500px)]:max-h-full overflow-y-auto p-4 sm:p-5 space-y-4 safe-pb"
          >
            <div
              className="flex items-center justify-between gap-2 pb-2.5 border-b"
              style={{ borderColor: 'var(--theme-border)' }}
            >
              <div>
                <h2 className="text-base font-bold leading-tight">Phòng Luyện &amp; Tài Nguyên</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                  Chọn nhanh lộ trình 30 ngày, phân tích &amp; kỹ năng bổ trợ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="studio-press p-2 rounded-xl border cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                  color: 'var(--theme-ink)',
                }}
                aria-label="Đóng menu mở rộng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <div
                  className="text-[11px] font-bold uppercase tracking-wider px-1"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  Lộ trình &amp; Phân tích
                </div>
                <div className="space-y-1.5">
                  {sheetPlanItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    const badge =
                      tabBadges[item.id] ??
                      (item.id === 'plan30' ? `Ngày ${currentDay}/30` : undefined);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        className="studio-press w-full rounded-xl p-3 border text-left flex items-center justify-between gap-3 cursor-pointer"
                        style={{
                          backgroundColor: isActive
                            ? 'var(--theme-accent-soft)'
                            : 'var(--theme-surface-subtle)',
                          borderColor: isActive ? 'var(--theme-accent)' : 'var(--theme-border)',
                          color: isActive ? 'var(--theme-accent)' : 'var(--theme-ink)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold leading-tight">{item.fullLabel}</div>
                            <div
                              className="text-xs mt-0.5"
                              style={{ color: 'var(--theme-muted-ink)' }}
                            >
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                        {badge && (
                          <span
                            className="tabular-nums text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0"
                            style={{
                              backgroundColor: 'var(--theme-surface)',
                              color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                            }}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div
                  className="text-[11px] font-bold uppercase tracking-wider px-1"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  Kỹ năng bổ trợ
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {sheetExtraSkillItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    const badge = tabBadges[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        className="studio-press w-full rounded-xl p-3 border text-left flex items-center justify-between gap-3 cursor-pointer"
                        style={{
                          backgroundColor: isActive
                            ? 'var(--theme-accent-soft)'
                            : 'var(--theme-surface-subtle)',
                          borderColor: isActive ? 'var(--theme-accent)' : 'var(--theme-border)',
                          color: isActive ? 'var(--theme-accent)' : 'var(--theme-ink)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold leading-tight">{item.fullLabel}</div>
                            <div
                              className="text-xs mt-0.5"
                              style={{ color: 'var(--theme-muted-ink)' }}
                            >
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                        {badge && (
                          <span
                            className="tabular-nums text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0"
                            style={{
                              backgroundColor: 'var(--theme-surface)',
                              color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                            }}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
