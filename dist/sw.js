// Network first, so updates arrive; cached copy when offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open('forward').then(c => c.put(e.request, copy))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
self.addEventListener('install', e => e.waitUntil(caches.open('forward').then(c => c.addAll(['./', 'manifest.webmanifest']))));
