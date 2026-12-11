// Network first, so updates show straight away; the cached copy is used offline.
const CACHE = 'training-app-preview-v1';
const SHELL = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './js/main.js', './js/session.js', './js/state.js', './js/db.js', './js/drills.js',
  './js/avatar.js', './js/demo.js', './js/media.js', './js/ui.js', './js/rewards.js', './js/card.js', './js/trophies.js', './js/calendar.js',
  './js/tactics/engine.js', './js/tactics/scenarios.js', './js/tactics/pitch.js', './js/tactics/screens.js', './js/tactics/press.js', './js/tactics/press-screen.js', './js/coach-review.js',
  '../icons/icon-192.png', '../icons/icon-512.png', '../icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('training-app-phase1') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
