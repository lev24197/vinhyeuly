import { useEffect, useState } from 'react';
import { soundManager, triggerHaptic } from '../../utils/sound';

export const ACHIEVEMENT_UNLOCK_EVENT = 'gg2d-achievement-unlocked';

export interface AchievementUnlockBadge {
  id: string;
  emoji: string;
  title: string;
  description: string;
}

const DISPLAY_DURATION_MS = 3200;

export function emitAchievementUnlocks(badges: AchievementUnlockBadge[]): void {
  if (!Array.isArray(badges) || badges.length === 0) return;
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<AchievementUnlockBadge[]>(ACHIEVEMENT_UNLOCK_EVENT, { detail: badges }),
  );
}

export function AchievementUnlockToast() {
  const [queue, setQueue] = useState<AchievementUnlockBadge[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleUnlock = (event: Event) => {
      const incoming = (event as CustomEvent<AchievementUnlockBadge[]>).detail;
      if (!Array.isArray(incoming) || incoming.length === 0) return;

      setQueue((prev) => {
        const seenIds = new Set(prev.map((item) => item.id));
        const additions: AchievementUnlockBadge[] = [];
        for (const item of incoming) {
          if (!item || typeof item.id !== 'string' || seenIds.has(item.id)) continue;
          seenIds.add(item.id);
          additions.push(item);
        }
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    };

    window.addEventListener(ACHIEVEMENT_UNLOCK_EVENT, handleUnlock);
    return () => {
      window.removeEventListener(ACHIEVEMENT_UNLOCK_EVENT, handleUnlock);
    };
  }, []);

  const current = queue[0] ?? null;
  const currentId = current?.id ?? null;

  useEffect(() => {
    if (!currentId) return;

    soundManager.playWin();
    triggerHaptic('success');

    const timer = window.setTimeout(() => {
      setQueue((prev) => prev.slice(1));
    }, DISPLAY_DURATION_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [currentId]);

  if (!current) {
    return null;
  }

  const remaining = queue.length - 1;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-label={`Mở khóa huy hiệu: ${current.title}`}
      data-achievement-toast="active"
      data-achievement-id={current.id}
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[65] pointer-events-none max-w-[calc(100vw-24px)]"
    >
      <div
        key={current.id}
        className="anim-tile-pop flex items-center gap-2.5 rounded-2xl border-2 border-amber-300/85 bg-[#1D1233] text-white px-3.5 py-2 shadow-2xl"
      >
        <span
          aria-hidden="true"
          className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-500 text-xl flex items-center justify-center shadow-inner shrink-0"
        >
          {current.emoji}
        </span>

        <div className="min-w-0 max-w-[230px] sm:max-w-[300px]">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300 leading-none">
            <span>🏆 Mở Khóa Huy Hiệu!</span>
            {remaining > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 text-amber-200 text-[9px] leading-none">
                +{remaining}
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-black text-white truncate leading-tight mt-0.5">
            {current.title}
          </div>
          <div className="text-[10.5px] font-semibold text-violet-200 truncate leading-tight">
            {current.description}
          </div>
        </div>
      </div>
    </div>
  );
}
