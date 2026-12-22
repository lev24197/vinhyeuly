const CACHE_NAME = 'hoc-tieng-trung-v3-17-0';
const PRECACHE_URLS = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

function isImmutableHashedAsset(pathname) {
  return pathname.includes('/assets/') || pathname.includes('/hanzi-data/');
}

function isStaticAsset(pathname) {
  return (
    pathname.includes('/assets/') ||
    pathname.includes('/hanzi-data/') ||
    /\.(?:js|mjs|css|json|svg|png|jpg|jpeg|webp|gif|ico|woff2?|ttf|webmanifest)$/i.test(pathname)
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            fetch(url, { cache: 'no-cache' })
              .then((res) => {
                if (res && res.status === 200) {
                  return cache.put(url, res);
                }
                return undefined;
              })
              .catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                (key.startsWith('hoc-tieng-trung-') ||
                  key.startsWith('hanzi-studio-') ||
                  key.startsWith('gg2d-cache-') ||
                  key.startsWith('goc-game-hai-dua-')) &&
                key !== CACHE_NAME
            )
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'WARM_CORE_ASSETS' || !Array.isArray(data.urls)) {
    return;
  }

  const validUrls = [];
  const seen = new Set();
  for (const rawUrl of data.urls) {
    if (typeof rawUrl !== 'string' || validUrls.length >= 40) continue;
    try {
      const parsed = new URL(rawUrl, self.location.href);
      if (
        parsed.origin === self.location.origin &&
        isImmutableHashedAsset(parsed.pathname) &&
        !seen.has(parsed.href)
      ) {
        seen.add(parsed.href);
        validUrls.push(parsed.href);
      }
    } catch {
      // Ignore invalid URL entries
    }
  }

  if (validUrls.length === 0) return;

  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        validUrls.map(async (assetUrl) => {
          const existing = await cache.match(assetUrl);
          if (existing) return;
          const res = await fetch(assetUrl, { cache: 'force-cache' }).catch(() => null);
          if (res && res.status === 200 && res.type === 'basic') {
            await cache.put(assetUrl, res);
          }
        })
      )
    )
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept cross-origin requests (e.g., jsDelivr/unpkg Hanzi CDN fallback, Google Fonts)
  if (url.origin !== self.location.origin) return;

  const acceptHeader = request.headers.get('accept') || '';
  const isNavigation = request.mode === 'navigate' || acceptHeader.includes('text/html');

  // Network-first for HTML navigations so GitHub Pages updates appear immediately,
  // with rock-solid multi-key cache fallback for offline reopening (even with query params)
  if (isNavigation) {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
            const copyForRequest = networkRes.clone();
            const copyForShell = networkRes.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => {
                const writes = [cache.put(request, copyForRequest)];
                if (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')) {
                  writes.push(cache.put('./index.html', copyForShell));
                }
                return Promise.all(writes);
              })
              .catch(() => {});
          }
          return networkRes;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const direct = await cache.match(request, { ignoreSearch: true });
          if (direct) return direct;
          const shell = await cache.match('./index.html');
          if (shell) return shell;
          const root = await cache.match('./');
          return root || Response.error();
        })
    );
    return;
  }

  // Cache-first for immutable content-hashed Vite bundles (/assets/*) & static stroke data packs
  if (isImmutableHashedAsset(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request)
            .then((networkRes) => {
              if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
                cache.put(request, networkRes.clone()).catch(() => {});
              }
              return networkRes;
            })
            .catch(() => Response.error());
        })
      )
    );
    return;
  }

  // Stale-while-revalidate for unhashed static assets (icons, manifest)
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(request).then((cached) => {
          const networkPromise = fetch(request)
            .then((networkRes) => {
              if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
                cache.put(request, networkRes.clone()).catch(() => {});
              }
              return networkRes;
            })
            .catch(() => cached || Response.error());

          return cached || networkPromise;
        })
      )
    );
  }
});
