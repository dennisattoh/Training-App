// Network first, so updates show straight away; the cached copy is used offline.
// Fonts from Google are kept too, so the game looks the same without a connection.
const CACHE = 'legends-xi-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './js/data.js', './js/engine.js', './js/ui.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('legends-xi-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin && !FONTS.includes(url.origin)) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (url.origin === self.location.origin ? caches.match('./index.html') : undefined)))
  );
});
