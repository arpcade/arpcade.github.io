/* ARPCADE offline: everything the game needs is cached on first visit, so it plays with no internet.
   Bump VERSION on every release so players get the new files. */
const VERSION = 'arpcade-88';
const FILES = ['./', 'index.html', 'privacy.html', 'manifest.webmanifest', 'js/sfx.js', 'js/theory.js', 'js/arp.js', 'js/synth.js', 'js/effects.js', 'js/audio.js', 'js/gfx.js', 'js/retro.js', 'js/scenes.js', 'js/punchart.js', 'js/lab.js', 'js/samples.js', 'js/recordings.js', 'js/drums.js', 'js/kits.js', 'js/main.js',
  'img/device.jpg', 'img/stick.png', 'img/dpad.png', 'img/caps.png', 'img/shoulders.png', 'img/icon-192.png', 'img/icon-512.png', 'img/apple-touch-icon.png', 'img/favicon-32.png', 'img/icon-maskable-512.png', 'img/logo-mark.svg'];
// (Build 67 audit) asked afresh from the site, file by file, past the browser's own short-term copy: an unchanged file is confirmed with a short answer instead of being downloaded again, and a new release is never stored from ten-minute-old files
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'no-cache'})))).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
/* network first (so a new release shows up at once), the saved copy when offline — or when the network is there but too slow to
   answer within 3 seconds (weak signal, a hotel's sign-in page): the game never waits on a connection it doesn't need.
   ONE RELEASE PER PAGE LOAD (Build 67 audit: a load could run the new page with old scripts, three ways). As a page opens, the site is asked
   which release it holds (its sw.js, 3 seconds at most), and the whole load follows that one answer:
     1 = this worker's own release: network first, the saved copy for anything slow or failing — both are the same release;
     2 = a newer release: the whole load comes from the network and nothing is saved (the new worker saves its own files and takes over);
     0 = the site did not answer: the whole load comes from the saved copy.
   And every file is handed to the page marked "ask again next time": left as the site marks them (good for ten minutes), the browser reused
   the last load's scripts from its own memory on the next open without asking this worker — under a new page, once a release had come out. */
const timed = (req, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), ms); fetch(req, {cache: 'no-cache'}).then(r => { clearTimeout(t); ok(r) }, e => { clearTimeout(t); no(e) }) });
let slowUntil = 0, rel = null;   // slowUntil: until then every file comes from the saved copy · rel: the site's answer for the page load in hand (a promise of 1, 2 or 0)
const mine = r => { const h = new Headers(r.headers); h.set('Cache-Control', 'no-cache'); return new Response(r.body, {status: r.status, statusText: r.statusText, headers: h}) };
const saved = req => caches.match(req, {ignoreSearch: true}).then(r => r ? mine(r) : fetch(req));
const slow = req => { slowUntil = Date.now() + 10000; return saved(req) };
const ask = () => timed('sw.js', 3000).then(r => r.ok ? r.text() : '').then(t => !t ? 0 : t.includes("'" + VERSION + "'") ? 1 : 2, () => 0);
/* an answer that is an error (the site is down: 500, 503 …) is no answer: the saved copy plays instead, as it does with no connection at all */
const live0 = (req, p) => (p || timed(req, 3000)).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return mine(r) }
    if (r.status < 500) return r; slowUntil = Date.now() + 10000; return caches.match(req, {ignoreSearch: true}).then(c => c ? mine(c) : r) })
  .catch(() => slow(req));
/* (Build 88 audit) the big data files are asked for with the tag of this worker's own copy: "the same" (304) plays that copy, any other answer is taken and saved as before. The browser's own cache, which "has it changed?" relied on, keeps no file larger than an eighth of itself: where that is too small for the recordings they were downloaded whole on every visit */
const DATA = /\/js\/(recordings|kits|samples|sfx)\.js$/;
const same = (req, tag) => new Promise(ok => { const t = setTimeout(() => ok(null), 3000), done = r => { clearTimeout(t); ok(r) }; fetch(req.url, {cache: 'no-store', headers: {'If-None-Match': tag}}).then(done, () => done(null)) });
const live = (req, p) => p || !DATA.test(new URL(req.url).pathname) ? live0(req, p)
  : caches.open(VERSION).then(c => c.match(req, {ignoreSearch: true})).then(c => { const tag = c && c.headers.get('ETag'); return !tag ? live0(req) : same(req, tag).then(r => !r ? slow(req) : r.status === 304 ? mine(c) : live0(req, Promise.resolve(r))) });
self.addEventListener('fetch', e => {
  const req = e.request, nav = req.mode === 'navigate'; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (Date.now() < slowUntil) { if (nav) rel = Promise.resolve(0); e.respondWith(saved(req)); return }
  const p = nav ? timed(req, 3000) : null; if (nav) { rel = ask(); p.catch(() => {}) } else if (!rel) rel = ask();   // (the page itself is fetched while the site is being asked: no time is lost)
  e.respondWith(rel.then(k => k === 1 ? live(req, p) : k === 0 ? slow(req)
    : (p || fetch(req, {cache: 'no-cache'})).then(r => r.ok ? mine(r) : nav && r.status >= 500 ? slow(req) : r, x => { if (nav) return slow(req); throw x })));
});
