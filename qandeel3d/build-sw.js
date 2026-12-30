// يولّد sw.js بقائمة الملفات الحالية
const fs = require('fs'), path = require('path');
const root = __dirname;
const skip = new Set(['sw.js', 'build-sw.js', 'qandeel3d.zip', 'node_modules']);
function walk(dir, base){
  let out = [];
  for (const f of fs.readdirSync(dir)){
    if (skip.has(f) || f.startsWith('.')) continue;
    const p = path.join(dir, f);
    const rel = base ? base + '/' + f : f;
    if (fs.statSync(p).isDirectory()) out = out.concat(walk(p, rel));
    else out.push(rel);
  }
  return out;
}
const files = walk(root, '');
const v = 'qandeel3d-' + Date.now().toString(36);
const sw = `/* قنديل ٣D — service worker (مولّد تلقائيًا) */
const V = '${v}';
const ASSETS = ${JSON.stringify(files, null, 2)};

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
`;
fs.writeFileSync(path.join(root, 'sw.js'), sw);
console.log('sw.js: ' + files.length + ' files, version ' + v);
