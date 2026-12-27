// Offline shell. Bump CACHE when the files change; the page reloads into the
// new cache on the next visit.
const CACHE = 'yield-v1';
const SHELL = [
  './',
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/model.js',
  './js/optimizer.js',
  './js/store.js',
  './js/seed.js',
  './js/dom.js',
  './js/format.js',
  './js/views/home.js',
  './js/views/plan.js',
  './js/views/course.js',
  './js/views/model.js',
  './js/views/data.js',
  './assets/fonts/InstrumentSerif-400.woff2',
  './assets/fonts/InstrumentSerif-400i.woff2',
  './assets/fonts/InterTight-400.woff2',
  './assets/fonts/IBMPlexMono-400.woff2',
  './assets/fonts/IBMPlexMono-500.woff2',
  './assets/icon.svg',
  './manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// Network first, cache as the fallback: a new deploy lands on the next visit
// and the app still opens with no connection.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html'))),
  );
});
