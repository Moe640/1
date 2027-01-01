// Erst Netz, sonst Zwischenspeicher: online immer aktuell, offline trotzdem da.
const LAGER = 'lifeos-1';
self.addEventListener('install', (e) => e.waitUntil(caches.open(LAGER).then((c) => c.addAll(['./', './manifest.webmanifest', './icon-192.png', './icon-512.png'])).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('lifeos-') && n !== LAGER).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((a) => {
    if (a.ok) { const kopie = a.clone(); e.waitUntil(caches.open(LAGER).then((c) => c.put(e.request, kopie))); }
    return a;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ?? (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
