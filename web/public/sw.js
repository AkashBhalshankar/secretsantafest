// Offline support. Caches the app shell and static assets so the app and reveal pages open without
// internet. It never touches /api/ (AI guide) or /ocr/ (22 MB of OCR files, fetched only when used).
// URL fragments (#...) are never part of a request, so reveal data is never cached or seen here.
const CACHE = 'ssf-v1';
const SHELL = ['/', '/r', '/privacy/'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function put(req, res) {
  if (res && res.ok && res.type === 'basic') (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ocr/')) return;

  if (req.mode === 'navigate') {
    // Network first so updates arrive, cache when offline.
    e.respondWith(
      fetch(req).then((r) => put(req, r)).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match('/')) || Response.error()),
    );
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    // Hashed files never change: cache first.
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => put(req, r))));
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((r) => put(req, r)).catch(() => hit);
      return hit || net;
    }),
  );
});
