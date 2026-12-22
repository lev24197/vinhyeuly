/**
 * Gathers already-loaded same-origin `/assets/` URLs from PerformanceResourceTiming
 * and document tags (zero extra network downloads) so Visit-1 assets can be persisted
 * directly into SW Cache Storage as soon as the Service Worker activates.
 */
export function collectLoadedCoreAssetUrls(): string[] {
  if (typeof window === 'undefined') return [];
  const origin = window.location.origin;
  const urls = new Set<string>();

  const addIfCoreAsset = (rawUrl: string | null | undefined) => {
    if (!rawUrl) return;
    try {
      const parsed = new URL(rawUrl, window.location.href);
      if (
        parsed.origin === origin &&
        (parsed.pathname.includes('/assets/') || parsed.pathname.includes('/hanzi-data/'))
      ) {
        urls.add(parsed.href);
      }
    } catch {
      // Ignore malformed URLs
    }
  };

  try {
    if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
      const entries = performance.getEntriesByType('resource');
      for (const entry of entries) {
        addIfCoreAsset(entry.name);
      }
    }
  } catch {
    // Ignore restricted PerformanceResourceTiming environments
  }

  try {
    if (typeof document !== 'undefined') {
      const nodes = document.querySelectorAll(
        'script[src], link[rel="stylesheet"][href], link[rel="modulepreload"][href]'
      );
      nodes.forEach((node) => {
        addIfCoreAsset(node.getAttribute('src') ?? node.getAttribute('href'));
      });
    }
  } catch {
    // Ignore DOM query issues
  }

  return Array.from(urls);
}

function sendWarmCoreAssets(worker: ServiceWorker | null | undefined): void {
  if (!worker) return;
  const urls = collectLoadedCoreAssetUrls();
  if (urls.length === 0) return;
  try {
    worker.postMessage({ type: 'WARM_CORE_ASSETS', urls });
  } catch {
    // Ignore detached worker message errors
  }
}

/**
 * Registers `./sw.js` cleanly in production builds for offline static caching,
 * and warms Visit-1 loaded `/assets/*` bundles into SW Cache Storage immediately
 * upon activation so even a single-visit user can reload completely offline.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return;

  const isSecureContext =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isSecureContext) return;

  const warmActiveWorker = (reg?: ServiceWorkerRegistration) => {
    const target = navigator.serviceWorker.controller ?? reg?.active ?? null;
    sendWarmCoreAssets(target);
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    warmActiveWorker();
  });

  const doRegister = () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        warmActiveWorker(reg);
      })
      .catch(() => {
        // ignore unsupported scope or privacy mode failures
      });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}
