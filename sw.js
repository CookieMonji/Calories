// Keeps the whole app on the phone, so it opens without internet. tools/build.mjs fills in the version and the file list.
const VERSION = 'calories-4993799445', FILES = ["./","app.css","app.js","assets/icon-180.png","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-192.png","assets/icon-maskable-512.png","assets/ridge.webp","assets/switzer-400.woff2","assets/switzer-500.woff2","assets/switzer-600.woff2","core.js","fists.js","foods.json","manifest.webmanifest","vendor/barcode-detector.js","vendor/zxing_reader.wasm","verify.js"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('calories-') && x !== VERSION).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // food lists always go to the internet
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request))); });
