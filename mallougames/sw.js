// MallouGames service worker: κρατά το μενού και όλα τα παιχνίδια στο κινητό για να παίζουν offline.
// Ανοίγει αμέσως από την cache και, αν υπάρχει ίντερνετ, κατεβάζει στο παρασκήνιο την πιο νέα έκδοση
// (φαίνεται στο επόμενο άνοιγμα). Σε κάθε αλλαγή αρχείων ανέβασε το CACHE.
const CACHE = 'onyx-v31';
const ASSETS = ['./', 'onyx.html', 'duo.html', 'ttt.html', 'c4.html', 'reversi.html', 'dots.html', 'lexi.html', 'kremala.html', 'nav.html', 'people.html', 'ozp.html', 'draw.html', 'palermo.html', 'spy.html', 'tabu.html', 'who.html', 'mime.html', 'tel.html', 'spyn.html', 'paln.html', 'qr.js', 'net.js', 'common.css', 'common.js', 'words-el.js', 'cards-el.js',
  'manifest.webmanifest', 'app-icon-180.png', 'app-icon-192.png', 'app-icon-512.png'];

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
    await Promise.all(keys.filter(k => k.startsWith('onyx-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  // κλειδί χωρίς ?query· η αρχική (και το index.html) είναι το './'
  const path = url.pathname === scope + 'index.html' ? scope : url.pathname;
  const key = url.origin + path;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    let cached = await c.match(key);
    // Διευθύνσεις χωρίς .html (π.χ. /c4): ψάξε και το αντίστοιχο αρχείο
    if (!cached && path !== scope && !/\.[a-z0-9]+$/i.test(path)) cached = await c.match(key + '.html');
    const net = fetch(req).then(async res => {
      if (res && res.ok && res.type === 'basic') await c.put(key, await clean(res.clone()));
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    const res = await net;
    return res || new Response('Offline', { status: 503 });
  })());
});
