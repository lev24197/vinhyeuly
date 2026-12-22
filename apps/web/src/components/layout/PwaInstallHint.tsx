import { useEffect, useRef, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return mediaStandalone || iosStandalone;
}

function isIosSafariBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIosDevice && !isOtherIosBrowser;
}

/**
 * Registers `./sw.js` cleanly in production builds for offline static caching
 * and instant PWA home-screen support. Safe no-op in dev mode or unsupported browsers.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return;

  const isSecureContext =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isSecureContext) return;

  const doRegister = () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // ignore unsupported scope or privacy mode failures
    });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

export interface PwaInstallButtonProps {
  compact?: boolean;
}

/**
 * Subtle outline/ghost PWA install button (never outshouts primary study CTAs):
 * - Android / Chrome / Edge: captures `beforeinstallprompt` for native 1-tap install.
 * - iOS Safari: opens a 2-step "Thêm vào Màn hình chính" guide popover.
 * - Automatically hides when already running as an installed standalone PWA.
 */
export function PwaInstallButton({ compact = false }: PwaInstallButtonProps) {
  const [standalone, setStandalone] = useState<boolean>(() => isRunningStandalone());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari] = useState<boolean>(() => isIosSafariBrowser());
  const [showIosGuide, setShowIosGuide] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosGuide(false);
      setStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplayChange = () => setStandalone(isRunningStandalone());
    mq?.addEventListener?.('change', handleDisplayChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mq?.removeEventListener?.('change', handleDisplayChange);
    };
  }, []);

  useEffect(() => {
    if (!showIosGuide) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowIosGuide(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIosGuide(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showIosGuide]);

  if (standalone) return null;
  if (!deferredPrompt && !isIosSafari) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setDeferredPrompt(null);
        }
      } catch {
        // ignore cancelled prompt
      }
      return;
    }

    if (isIosSafari) {
      setShowIosGuide((prev) => !prev);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Cài ứng dụng Hán Ngữ Studio vào Màn hình chính"
        aria-expanded={isIosSafari ? showIosGuide : undefined}
        aria-haspopup={isIosSafari ? 'dialog' : undefined}
        title="Cài Hán Ngữ Studio vào Màn hình chính để học ngoại tuyến thuận tiện hơn"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
          color: 'var(--theme-ink)',
        }}
        className={`studio-press inline-flex items-center gap-1.5 rounded-xl border font-semibold cursor-pointer ${
          compact
            ? 'px-2.5 py-1.5 min-h-[36px] [@media(max-height:500px)]:min-h-[30px] text-xs'
            : 'px-3 py-2 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-accent)' }} />
        <span>Cài App</span>
      </button>

      {showIosGuide && isIosSafari && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hướng dẫn Thêm vào Màn hình chính trên iOS Safari"
          className="studio-card-raised absolute right-0 mt-2 w-64 sm:w-72 rounded-2xl p-3.5 z-50 animate-pop-in text-left space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div
              className="font-bold text-xs flex items-center gap-1.5"
              style={{ color: 'var(--theme-accent)' }}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Cài App Lên iPhone / iPad
            </div>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="p-1 rounded-lg hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--theme-muted-ink)' }}
              aria-label="Đóng hướng dẫn cài ứng dụng"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <ol
            className="text-xs space-y-2 leading-snug"
            style={{ color: 'var(--theme-muted-ink)' }}
          >
            <li className="flex items-start gap-2">
              <span
                className="w-4 h-4 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                1
              </span>
              <span>
                Chạm nút <strong style={{ color: 'var(--theme-ink)' }}>Chia sẻ</strong>{' '}
                <Share className="w-3 h-3 inline -mt-0.5" style={{ color: 'var(--tone-4)' }} /> trên
                thanh công cụ Safari.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span
                className="w-4 h-4 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                2
              </span>
              <span>
                Chọn <strong style={{ color: 'var(--theme-ink)' }}>&ldquo;Thêm vào MH chính&rdquo;</strong>{' '}
                để mở học nhanh cả màn hình dọc lẫn ngang ngay cả khi ngoại tuyến.
              </span>
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}
