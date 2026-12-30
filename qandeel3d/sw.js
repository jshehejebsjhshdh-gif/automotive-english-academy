/* قنديل ٣D — service worker (مولّد تلقائيًا) */
const V = 'qandeel3d-myahmjr8';
const ASSETS = [
  "css/style.css",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "index.html",
  "js/build.js",
  "js/chars.js",
  "js/detail.js",
  "js/game.js",
  "js/props.js",
  "js/spells.js",
  "js/story.js",
  "js/systems.js",
  "js/vendor/three.min.js",
  "js/world.js",
  "manifest.webmanifest"
];

self.addEventListener('install', e => {
  // بنكاش كل ملف لوحده — لو ملف واحد ناقص، التثبيت مايفشلش
  e.waitUntil(
    caches.open(V)
      .then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  // بيمسح كاشات اللعبة دي بس — أي كاش لسايت/لعبة تانية على نفس الدومين بيفضل زي ما هو
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys
      .filter(k => k.indexOf('qandeel3d-') === 0 && k !== V)
      .map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate'){
    e.respondWith(
      fetch(req).then(r => {
        const copy = r.clone();
        caches.open(V).then(c => c.put(req, copy));
        return r;
      }).catch(() => caches.match('./index.html').then(r => r || caches.match('index.html')))
    );
    return;
  }
  e.respondWith(
    // بندوّر في كاش اللعبة دي بس — مش في كل كاشات الدومين
    caches.open(V).then(c => c.match(req, { ignoreSearch: true })).then(r =>
      r || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(V).then(c => c.put(req, copy));
        return res;
      })
    )
  );
});
