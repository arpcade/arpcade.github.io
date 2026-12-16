/* ARPCADE offline: everything the game needs is cached on first visit, so it plays with no internet.
   Bump VERSION on every release so players get the new files. */
const VERSION = 'arpcade-2.45.0';
const FILES = ['./', 'index.html', 'privacy.html', 'manifest.webmanifest', 'js/sfx.js', 'js/theory.js', 'js/arp.js', 'js/synth.js', 'js/audio.js', 'js/gfx.js', 'js/retro.js', 'js/scenes.js', 'js/lab.js', 'js/main.js',
  'img/device.jpg', 'img/icon-192.png', 'img/icon-512.png', 'img/apple-touch-icon.png', 'img/favicon-32.png', 'img/icon-maskable-512.png', 'img/logo-mark.svg'];
// (fetched past the browser's own short-term copy: a new release must never be stored from ten-minute-old files)
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
/* network first (so a new release shows up at once), the saved copy when offline — or when the network is there but too slow to
   answer within 3 seconds (weak signal, a hotel's sign-in page): the game never waits on a connection it doesn't need */
const timed = (req, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), ms); fetch(req, {cache: 'no-cache'}).then(r => { clearTimeout(t); ok(r) }, e => { clearTimeout(t); no(e) }) });
let slowUntil = 0;   // once one file has had to come from the saved copy, the rest of that page load does too, so a load never mixes two releases
const saved = req => caches.match(req, {ignoreSearch: true}).then(r => r || fetch(req));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (Date.now() < slowUntil) { e.respondWith(saved(e.request)); return }
  /* an answer that is an error (the site is down: 500, 503 …) is no answer: the saved copy plays instead, as it does with no connection at all */
  e.respondWith(timed(e.request, 3000).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); return r }
      if (r.status < 500) return r; slowUntil = Date.now() + 10000; return caches.match(e.request, {ignoreSearch: true}).then(c => c || r) })
    .catch(() => { slowUntil = Date.now() + 10000; return saved(e.request) }));
});
