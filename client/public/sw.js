/* Acacia Tents app worker.
   Pages always come from the network first, so people get the newest version straight after a deploy.
   If the phone is offline, the last copy of the app opens instead of an error page.
   Built JS/CSS files have hashed names and never change, so they are kept once fetched.
   API calls are never cached: bookings, stock and payments are always live. */
const SHELL = 'acacia-shell-v1';
const ASSETS = 'acacia-assets-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', '/admin'])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (![SHELL, ASSETS].includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    const shellKey = url.pathname.startsWith('/admin') ? '/admin' : '/';
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh.ok) caches.open(SHELL).then((c) => c.put(shellKey, fresh.clone())).catch(() => {});
        return fresh;
      } catch {
        return (await caches.match(shellKey)) || (await caches.match('/')) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) caches.open(ASSETS).then((c) => c.put(req, res.clone())).catch(() => {});
      return res;
    })());
  }
});
