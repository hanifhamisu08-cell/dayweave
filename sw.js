// Network first, so updates show up straight away. The saved copy is used when offline.
const CACHE = 'dayweave-v10';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'js/splash.js', 'js/app.js', 'js/logic.js', 'js/store.js', 'js/icons.js', 'js/dialogs.js', 'js/sample.js', 'js/quotes.js', 'js/pictures.js', 'js/tour.js',
  'fonts/urbanist.woff2', 'fonts/urbanist-ext.woff2', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['stretch', 'water', 'food', 'exercise', 'class', 'study', 'reading', 'work', 'call', 'cleaning', 'free', 'general', 'done', 'weavy-wave', 'weavy-point', 'weavy-thumb', 'weavy-cheer', 'weavy-calm'].map(k => `images/${k}.webp`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('dayweave-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/dev/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await cache.match('./'))) || Response.error();
    }
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = e.notification.data?.id ?? '';
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window' });
    if (!open) return self.clients.openWindow(id ? `./?show=${encodeURIComponent(id)}` : './');
    open.postMessage({ show: id });
    return open.focus();
  })());
});
