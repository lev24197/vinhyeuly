import { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Smartphone } from 'lucide-react';

const DISMISS_STORAGE_KEY = 'gg2d_landscape_guard_dismissed_v1';

// Module-level singleton coordination so mounting LandscapeGuard at multiple levels never double-renders
let activeGuardOwner: symbol | null = null;
let sharedDismissed = false;
const dismissListeners = new Set<() => void>();

function loadInitialDismissed(): boolean {
  if (sharedDismissed) return true;
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1') {
      sharedDismissed = true;
      return true;
    }
  } catch {
    // ignore storage access issues
  }
  return false;
}

function dismissAllGuards(): void {
  sharedDismissed = true;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    }
  } catch {
    // ignore
  }
  for (const listener of dismissListeners) {
    listener();
  }
}

function isNarrowPortraitPhone(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(max-width: 767px) and (orientation: portrait)').matches;
  }
  return window.innerWidth <= 767 && window.innerHeight > window.innerWidth;
}

export interface LandscapeGuardProps {
  className?: string;
}

export function LandscapeGuard({ className = '' }: LandscapeGuardProps) {
  const [ownerToken] = useState(() => Symbol('LandscapeGuard'));
  const [isOwner, setIsOwner] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() => loadInitialDismissed());
  const [showPortraitHint, setShowPortraitHint] = useState<boolean>(() => isNarrowPortraitPhone());

  useEffect(() => {
    if (!activeGuardOwner) {
      activeGuardOwner = ownerToken;
      setIsOwner(true);
    }

    const onDismiss = () => setDismissed(true);
    dismissListeners.add(onDismiss);

    const updateOrientation = () => {
      setShowPortraitHint(isNarrowPortraitPhone());
    };

    updateOrientation();
    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(max-width: 767px) and (orientation: portrait)')
        : null;

    mq?.addEventListener?.('change', updateOrientation);
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);

    return () => {
      dismissListeners.delete(onDismiss);
      mq?.removeEventListener?.('change', updateOrientation);
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      if (activeGuardOwner === ownerToken) {
        activeGuardOwner = null;
      }
    };
  }, [ownerToken]);

  useEffect(() => {
    if (!isOwner || dismissed || !showPortraitHint) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissAllGuards();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOwner, dismissed, showPortraitHint]);

  if (!isOwner || dismissed || !showPortraitHint) {
    return null;
  }

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#2D1B2E]/82 flex items-center justify-center p-5 ${className}`}
      role="dialog"
      aria-modal="true"
      aria-label="Gợi ý xoay ngang màn hình"
    >
      <div className="bg-[#FFF8F3] border-2 border-rose-200 rounded-3xl max-w-xs w-full p-6 text-center shadow-2xl space-y-4 animate-pop-in">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#FF6B8B] to-[#FF9A76] text-white flex items-center justify-center shadow-lg shadow-rose-300/50">
          <Smartphone className="w-8 h-8 animate-rotate-phone" />
        </div>

        <div className="space-y-1.5">
          <h3 className="font-black text-lg text-[#2D1B2E]">
            Xoay ngang để chơi đã hơn nhé 💕
          </h3>
          <p className="text-xs font-semibold text-slate-600 leading-relaxed">
            Bàn cờ & sới bài được tối ưu vừa khít màn hình ngang — không cần cuộn, nhìn rõ toàn bàn cùng người thương!
          </p>
        </div>

        <button
          type="button"
          onClick={dismissAllGuards}
          aria-label="Bỏ qua gợi ý và tiếp tục chơi ở chế độ dọc"
          className="w-full py-2.5 px-4 rounded-2xl bg-white hover:bg-rose-50 border-2 border-rose-200 text-rose-600 font-extrabold text-sm transition cursor-pointer"
        >
          Vẫn chơi dọc
        </button>
      </div>
    </div>
  );
}

interface VendorFullscreenDoc extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface VendorFullscreenEl extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenButtonProps {
  className?: string;
  showLabel?: boolean;
}

export function FullscreenButton({
  className = '',
  showLabel = false,
}: FullscreenButtonProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement as VendorFullscreenEl;
    setSupported(Boolean(root.requestFullscreen || root.webkitRequestFullscreen));

    const handleChange = () => {
      const doc = document as VendorFullscreenDoc;
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };

    handleChange();
    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
    };
  }, []);

  if (!supported) return null;

  const toggleFullscreen = async () => {
    const doc = document as VendorFullscreenDoc;
    const root = document.documentElement as VendorFullscreenEl;
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else if (root.requestFullscreen) {
        await root.requestFullscreen();
      } else if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
      }
    } catch {
      // Ignore user-gesture or browser policy rejections
    }
  };

  return (
    <button
      type="button"
      onClick={() => {
        void toggleFullscreen();
      }}
      title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
      aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
      aria-pressed={isFullscreen}
      className={`inline-flex items-center justify-center gap-1 p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer ${className}`}
    >
      {isFullscreen ? (
        <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      ) : (
        <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      )}
      {showLabel && (
        <span className="text-xs font-extrabold hidden sm:inline">
          {isFullscreen ? 'Thu nhỏ' : 'Toàn màn'}
        </span>
      )}
    </button>
  );
}
