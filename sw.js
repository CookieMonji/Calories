// Keeps the whole app on the phone, so it opens without internet. tools/build.mjs fills in the version and the file list.
const VERSION = 'calories-97f135c9a3', FILES = ["./","app.css","app.js","assets/icon-180.png","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-192.png","assets/icon-maskable-512.png","assets/ridge.webp","assets/switzer-400.woff2","assets/switzer-500.woff2","assets/switzer-600.woff2","core.js","fists.js","foods.json","label.js","manifest.webmanifest","plan.js","sync.js","vendor/barcode-detector.js","vendor/zxing_reader.wasm","verify.js"];
const fill = () => caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))));
self.addEventListener('install', (e) => e.waitUntil(fill().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('calories-') && x !== VERSION).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // food lists always go to the internet
  // the label reader is big and rarely changes: fetched the first time it is used, then kept, also after an update
  if (u.pathname.includes('/vendor/ocr/')) return e.respondWith(caches.open('label-reader-1').then(async (c) => { const had = await c.match(e.request); if (had) return had; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }));
  // LOCKED lives on the same address and clears every other offline copy when it updates, so a missing copy is made again
  if (e.request.mode === 'navigate') e.waitUntil(caches.open(VERSION).then((c) => c.keys()).then((k) => k.length < FILES.length && fill()).catch(() => {}));
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request))); });
