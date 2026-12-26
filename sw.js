// Network first, so published changes show up without version bumps.
// Falls back to the saved copy when offline or when the network is slow.
const CACHE = 'symptom-tracker';
const NETWORK_TIMEOUT_MS = 3000;

// Every file the app needs to open offline. Add new files here.
const APP_FILES = [
  './',
  'manifest.webmanifest',
  'css/styles.css',
  'js/active.js',
  'js/app.js',
  'js/correlations.js',
  'js/data.js',
  'js/db.js',
  'js/dom.js',
  'js/editor.js',
  'js/graph.js',
  'js/history.js',
  'js/journal.js',
  'js/log.js',
  'js/notice.js',
  'js/otter.js',
  'js/ratings.js',
  'js/settings.js',
  'js/swipe.js',
  'js/swirl.js',
  'js/tables.js',
  'js/welcome.js',
  'js/when.js',
  'vendor/great-vibes/great-vibes.woff2',
  'vendor/noto-serif/noto-serif.woff2',
  'vendor/noto-serif/noto-serif-medium.woff2',
  'vendor/noto-serif/noto-serif-bold.woff2',
  'vendor/open-sans/open-sans.woff2',
  'vendor/open-sans/open-sans-medium.woff2',
  'vendor/open-sans/open-sans-bold.woff2',
  'images/otter.webp',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(APP_FILES.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== location.origin) return;

  const fromNetwork = (async () => {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.ok) {
      const copy = response.clone();
      const cache = await caches.open(CACHE);
      await cache.put(request, copy);
    }
    return response;
  })();

  event.waitUntil(fromNetwork.catch(() => {}));
  event.respondWith(respond(request, fromNetwork));
});

async function respond(request, fromNetwork) {
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  const response = await Promise.race([fromNetwork.catch(() => undefined), timeout]);
  if (response) return response;

  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, { ignoreSearch: true });
  return saved ?? fromNetwork;
}
