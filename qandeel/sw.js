const V = "qandeel-v1";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./art/a-fatil.jpg","./art/a-hibr.jpg","./art/a-moth.jpg","./art/a-tortoise.jpg","./art/apple-touch-icon.png","./art/bg-alley.jpg","./art/bg-cellar.jpg","./art/bg-chamber.jpg","./art/bg-class.jpg","./art/bg-courtyard.jpg","./art/bg-dawn.jpg","./art/bg-hall.jpg","./art/bg-market.jpg","./art/bg-well.jpg","./art/bg-workshop.jpg","./art/cover.jpg","./art/e-clay.jpg","./art/e-dummy.jpg","./art/e-hush.jpg","./art/e-shadow.jpg","./art/e-warden.jpg","./art/icon-192.png","./art/icon-512.png","./art/icon-maskable.png","./art/icon.png","./art/p-abdo.jpg","./art/p-dawood.jpg","./art/p-farrag.jpg","./art/p-hamed.jpg","./art/p-hanem-angry.jpg","./art/p-hanem-happy.jpg","./art/p-hanem-scared.jpg","./art/p-hanem-worried.jpg","./art/p-hanem.jpg","./art/p-hero-angry.jpg","./art/p-hero-happy.jpg","./art/p-hero-scared.jpg","./art/p-hero-worried.jpg","./art/p-hero.jpg","./art/p-hilal.jpg","./art/p-hosam-angry.jpg","./art/p-hosam-happy.jpg","./art/p-hosam-scared.jpg","./art/p-hosam-worried.jpg","./art/p-hosam.jpg","./art/p-lasami-angry.jpg","./art/p-lasami-happy.jpg","./art/p-lasami-scared.jpg","./art/p-lasami-worried.jpg","./art/p-lasami.jpg","./art/p-nour-angry.jpg","./art/p-nour-happy.jpg","./art/p-nour-scared.jpg","./art/p-nour-worried.jpg","./art/p-nour.jpg","./art/p-salma.jpg","./art/p-seif-angry.jpg","./art/p-seif-happy.jpg","./art/p-seif-scared.jpg","./art/p-seif-worried.jpg","./art/p-seif.jpg","./art/p-souheir.jpg","./art/p-widad.jpg"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(V).then(x => x.put("./index.html", c)); return r; }).catch(() => caches.match("./index.html")));
    return;
  }
  if (/\.(jpg|png|jpeg|webp|svg)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(req, c)); return r; })));
    return;
  }
  e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(req, c)); return r; }).catch(() => caches.match(req)));
});
