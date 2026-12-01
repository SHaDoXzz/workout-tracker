/* Offline cache for the workout tracker.
   Serves the app from cache first (instant start, works with no signal) and
   refreshes the cached copy in the background, so a new version shows up on
   the next launch. Your training data is in localStorage, not in this cache.
   It only handles requests inside its own folder and only reads, writes or
   deletes caches named "workout-tracker-…", so other sites on the same
   github.io address (a game, say) are never affected. */
const VERSION = '1.4';      // bump on every release so phones fetch the new app
const PREFIX = 'workout-tracker-';
const CACHE = PREFIX + VERSION;
const SHELL = './index.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(SHELL, { cache: 'reload' }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const key = req.mode === 'navigate' ? SHELL : req;
  const network = fetch(req).then((res) => {
    if (res && res.ok && !res.redirected) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(key, copy));
    }
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  event.respondWith(
    caches.open(CACHE)
      .then((c) => c.match(key, { ignoreSearch: true }))
      .then((hit) => hit || network)
      .catch(() => new Response('Offline and not cached yet. Open the app once with signal.', { status: 503, headers: { 'Content-Type': 'text/plain' } }))
  );
});
