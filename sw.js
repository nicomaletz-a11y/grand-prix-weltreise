// Speichert das ganze Spiel auf dem Gerät. Bei jeder Änderung am Spiel VERSION hochzählen.
const VERSION = 'gpw-2', DATEIEN = [
 "./",
 "app.css",
 "app.js",
 "bike-model.js",
 "car-model.js",
 "cockpit-model.js",
 "cockpit.js",
 "crash.js",
 "effects.js",
 "figuren-model.js",
 "figuren.js",
 "fonts/saira-condensed-latin-500-normal.woff2",
 "fonts/saira-condensed-latin-600-normal.woff2",
 "fonts/saira-condensed-latin-700-normal.woff2",
 "fonts/saira-condensed-latin-800-normal.woff2",
 "fonts/saira-semi-condensed-latin-400-normal.woff2",
 "fonts/saira-semi-condensed-latin-500-normal.woff2",
 "fonts/saira-semi-condensed-latin-600-normal.woff2",
 "foto-objekte.js",
 "foto-textur.js",
 "game.js",
 "gfx.js",
 "icons/icon-180.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "koerper.js",
 "lack.js",
 "lib/GLTFLoader.js",
 "lib/three.min.js",
 "manifest.webmanifest",
 "tracks.js",
 "umgebung.js",
 "world.js"
];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('gpw-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
