// Mallou service worker: κρατά την αρχική, το Πρόγραμμα και το Διάβασμα (με όλες τις διαλέξεις) στο κινητό,
// για να ανοίγουν και χωρίς ίντερνετ. Οι σελίδες έρχονται πρώτα από το δίκτυο (για να έχεις πάντα τη νεότερη
// έκδοση) και, αν δεν υπάρχει ίντερνετ ή αργεί πάνω από 3,5 δευτερόλεπτα, από την cache.
// Το ίδιο και ο κώδικας (js, css). Τα υπόλοιπα (διαλέξεις, γραμματοσειρές, εικόνες) ανοίγουν αμέσως από την cache
// και ανανεώνονται στο παρασκήνιο.
// Το CACHE αλλάζει μόνο του σε κάθε αλλαγή αρχείων (hash των περιεχομένων).
const CACHE = 'mallou-a8962a1e45';
const ASSETS = ["./", "planner/", "study/", "back.js", "fonts/fonts.css", "fonts/ibm-plex-mono-latin-400-normal.woff2", "fonts/ibm-plex-mono-latin-500-normal.woff2", "fonts/ibm-plex-sans-greek-400-normal.woff2", "fonts/ibm-plex-sans-greek-500-normal.woff2", "fonts/ibm-plex-sans-greek-600-normal.woff2", "fonts/ibm-plex-sans-latin-400-normal.woff2", "fonts/ibm-plex-sans-latin-500-normal.woff2", "fonts/ibm-plex-sans-latin-600-normal.woff2", "hub.js", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "manifest.webmanifest", "plan.js", "planner/core.js", "planner/lib/pdf.min.js", "planner/lib/pdf.worker.min.js", "planner/lib/xlsx.full.min.js", "study/data/alg-01.json", "study/data/alg-02.json", "study/data/alg-03.json", "study/data/alg-04.json", "study/data/alg-05.json", "study/data/alg-06.json", "study/data/ari-01.json", "study/data/ari-02.json", "study/data/ari-03.json", "study/data/ari-04.json", "study/data/ari-05.json", "study/data/ari-06.json", "study/data/ari-07.json", "study/data/dik-01.json", "study/data/dik-02.json", "study/data/dik-03.json", "study/data/dik-04.json", "study/data/dik-05.json", "study/data/dik-06.json", "study/data/dik-07.json", "study/data/index.json", "study/data/les-01.json", "study/data/les-02.json", "study/data/les-03.json", "study/data/les-04.json", "study/data/les-05.json", "study/data/les-06.json", "study/data/les-07.json", "study/data/les-08.json", "study/data/les-09.json", "study/data/psi-01.json", "study/data/psi-02.json", "study/data/psi-03.json", "study/data/psi-04.json", "study/data/psi-05.json", "study/data/psi-06.json", "study/data/psi-07.json", "study/data/psi-08.json", "study/data/psi-09.json", "study/data/sim-01.json", "study/data/sim-02.json", "study/data/sim-03.json", "study/data/sim-04.json", "study/data/sim-05.json", "study/data/sim-06.json", "study/data/sim-07.json", "study/data/sim-08.json", "transfer.css", "transfer.js"];

async function clean(res) {
  if (!res || !res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async u => {
      try { const res = await fetch(u, { cache: 'reload' }); if (res.ok) await c.put(new URL(u, self.registration.scope).href, await clean(res)); } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('mallou-') && k !== CACHE).map(k => caches.delete(k)));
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
  // κλειδί χωρίς ?query και #, και το .../index.html είναι το ίδιο με το .../
  const path = url.pathname.endsWith('/index.html') ? url.pathname.slice(0, -10) : url.pathname;
  const key = url.origin + path;
  // σελίδες, js και css: πρώτα το δίκτυο, ώστε σελίδα και κώδικας να είναι πάντα της ίδιας έκδοσης
  if (req.mode === 'navigate' || path.endsWith('/') || /\.(js|css|webmanifest)$/.test(path)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const net = fetch(url.origin + path, { cache: 'no-cache', credentials: 'same-origin' }).then(async res => {
        if (!res || !res.ok) return null;
        const fresh = await clean(res);
        await c.put(key, fresh.clone());
        return fresh;
      }).catch(() => null);
      e.waitUntil(net);
      const slow = new Promise(r => setTimeout(() => r(null), 3500));
      const res = await Promise.race([net, slow]);
      if (res) return res;
      const cached = await c.match(key) || await c.match(key + '/');
      return cached || (await net) || new Response('Χωρίς σύνδεση', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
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
    return res || new Response('Χωρίς σύνδεση', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});
