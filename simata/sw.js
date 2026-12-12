// Σήματα Β: κρατά την εφαρμογή στο κινητό για να ανοίγει και χωρίς ίντερνετ.
// Ανοίγει αμέσως από την cache και, αν υπάρχει ίντερνετ, φέρνει στο παρασκήνιο τη νεότερη έκδοση
// (φαίνεται στο επόμενο άνοιγμα). Σε κάθε αλλαγή αρχείων ανέβασε το CACHE.
const CACHE = 'simata-10';
const ASSETS = ["./", "manifest.webmanifest", "app-icon-180.png", "app-icon-192.png", "app-icon-512.png", "fonts/fira-sans-condensed-greek-600-normal.woff2", "fonts/fira-sans-condensed-latin-600-normal.woff2", "fonts/fira-sans-condensed-greek-800-normal.woff2", "fonts/fira-sans-condensed-latin-800-normal.woff2", "fonts/fira-sans-greek-400-normal.woff2", "fonts/fira-sans-latin-400-normal.woff2", "fonts/fira-sans-greek-500-normal.woff2", "fonts/fira-sans-latin-500-normal.woff2", "fonts/fira-sans-greek-700-normal.woff2", "fonts/fira-sans-latin-700-normal.woff2"];

// Το Safari δεν δέχεται redirected responses σε navigation, οπότε τα "καθαρίζουμε".
async function clean(res) {
  if (!res || !res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async u => {
      try { const res = await fetch(u, { cache: 'reload' }); if (res.ok) await c.put(u, await clean(res)); } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('simata-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope)) return;
  const path = url.pathname === scope + 'index.html' ? scope : url.pathname;
  const key = url.origin + path;
  // Η σελίδα της εφαρμογής: πρώτα το δίκτυο (για να έρχεται πάντα η νεότερη έκδοση),
  // και αν δεν υπάρχει ίντερνετ ή αργεί πάνω από 3,5 δευτερόλεπτα, από την cache.
  if (req.mode === 'navigate' || path === scope) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const net = fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then(async res => {
        if (!res || !res.ok) return null;
        const fresh = await clean(res);
        await c.put(scope, fresh.clone());
        return fresh;
      }).catch(() => null);
      e.waitUntil(net);
      const slow = new Promise(r => setTimeout(() => r(null), 3500));
      const res = await Promise.race([net, slow]);
      if (res) return res;
      const cached = await c.match(scope) || await c.match(url.origin + scope);
      return cached || (await net) || new Response('Offline', { status: 503 });
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const cached = await c.match(key);
    const net = fetch(req).then(async res => {
      if (res && res.ok && res.type === 'basic') await c.put(key, await clean(res.clone()));
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    const res = await net;
    return res || new Response('Offline', { status: 503 });
  })());
});
