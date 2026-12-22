/**
 * Registers `./sw.js` cleanly in production builds for offline static caching.
 * Safe no-op in dev mode or unsupported browsers.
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
