const CACHE_NAME = 'hoc-tieng-trung-v3-10-0';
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
                if (res && res.ok) {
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

  // Network-first for HTML navigations so GitHub Pages updates appear immediately
  if (isNavigation) {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok && networkRes.type === 'basic') {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match('./index.html') || caches.match('./'))
        )
    );
    return;
  }

  // Cache-first for immutable content-hashed Vite bundles & static stroke data packs
  if (isImmutableHashedAsset(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((networkRes) => {
            if (networkRes && networkRes.ok && networkRes.type === 'basic') {
              cache.put(request, networkRes.clone()).catch(() => {});
            }
            return networkRes;
          });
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
              if (networkRes && networkRes.ok && networkRes.type === 'basic') {
                cache.put(request, networkRes.clone()).catch(() => {});
              }
              return networkRes;
            })
            .catch(() => cached);

          return cached || networkPromise;
        })
      )
    );
  }
});
