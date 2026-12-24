// Farbenfieber Service Worker – Netzwerk zuerst, Cache offline.
const CACHE = 'ff-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/ui.js',
  './js/engine.js',
  './js/bots.js',
  './js/local.js',
  './js/net.js',
  './js/storage.js',
  './js/online.js',
  './js/i18n.js',
  './js/version.js',
  './js/install.js',
  './js/vendor/peerjs.min.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(ASSETS.map((url) =>
        cache.add(new Request(url, { cache: 'reload' })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ff-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // GitHub-API und fremde Server (PeerJS-Signalisierung) nie cachen
  if (url.hostname === 'api.github.com' || url.origin !== self.location.origin) return;

  // APK-Download direkt durchlassen (sonst käme bei der Navigation index.html zurück)
  if (url.pathname.endsWith('.apk')) return;

  // Netzwerk zuerst (damit Updates sofort ankommen), Cache als Offline-Fallback
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' ? './index.html' : req;
    try {
      const res = await fetch(req.mode === 'navigate' ? new Request('./index.html', { cache: 'no-cache' }) : new Request(req, { cache: 'no-cache' }));
      if (res && res.ok && res.type === 'basic') cache.put(key, res.clone());
      return res;
    } catch (e) {
      const hit = await cache.match(key, { ignoreSearch: true }) || (req.mode === 'navigate' && await cache.match('./'));
      return hit || new Response('Offline', { status: 503 });
    }
  })());
});
