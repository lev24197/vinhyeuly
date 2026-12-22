import React, { useEffect, useRef } from 'react';
import { BookOpen, PenTool, User } from 'lucide-react';

export type MainTabId = 'home' | 'practice' | 'profile';

export interface MobileShellProps {
  activeTab: MainTabId;
  onSelectTab: (tab: MainTabId) => void;
  hideBottomNav?: boolean;
  children: React.ReactNode;
}

const MAIN_TABS: readonly {
  id: MainTabId;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
}[] = [
  { id: 'home', label: 'Học ngay', icon: BookOpen },
  { id: 'practice', label: 'Luyện thêm', icon: PenTool },
  { id: 'profile', label: 'Tôi', icon: User },
];

export const MobileShell: React.FC<MobileShellProps> = ({
  activeTab,
  onSelectTab,
  hideBottomNav = false,
  children,
}) => {
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, [activeTab]);

  return (
    <div
      className="portrait-shell flex flex-col sm:border-x"
      style={{
        backgroundColor: 'var(--theme-bg)',
        borderColor: 'var(--theme-border)',
      }}
    >
      <main
        ref={mainRef}
        id="main-content"
        data-scroll-root="true"
        className={`flex-1 w-full ${
          hideBottomNav ? 'pb-6' : 'pb-[calc(78px+env(safe-area-inset-bottom))]'
        }`}
      >
        {children}
      </main>

      {!hideBottomNav && (
        <nav
          aria-label="Thanh điều hướng chính"
          className="no-print fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-[460px] border-t"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          <div className="grid grid-cols-3 px-2 py-1">
            {MAIN_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className="studio-press flex flex-col items-center justify-center gap-1 min-h-[62px] rounded-2xl px-2 py-1.5 cursor-pointer"
                  style={{
                    backgroundColor: isActive ? 'var(--theme-accent-soft)' : 'transparent',
                    color: isActive ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                  }}
                >
                  <Icon size={22} strokeWidth={isActive ? 2.4 : 2} />
                  <span
                    className={`text-[13px] leading-none whitespace-nowrap ${
                      isActive ? 'font-bold' : 'font-semibold'
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
