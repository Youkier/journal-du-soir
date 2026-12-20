// Service worker : la page s'ouvre et enregistre hors ligne. Les envois au relais ne passent pas par le cache.
const VERSION = 'jds-v1';
const FICHIERS = [
  './', './index.html', './manifest.webmanifest',
  './css/app.css', './css/rapport.css',
  './js/app.mjs', './js/logique.mjs', './js/rapport.mjs', './js/csv.mjs', './js/stockage.mjs', './js/envoi.mjs',
  './fonts/atkinson-hyperlegible-latin-400-normal.woff2', './fonts/atkinson-hyperlegible-latin-700-normal.woff2',
  './icons/icone.svg', './icons/icone-192.png', './icons/icone-512.png', './icons/icone-512-maskable.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Réseau d'abord (mises à jour), cache si hors ligne.
  const cle = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(fetch(req).then((r) => {
    if (r.ok) { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(cle, copie)); }
    return r;
  }).catch(() => caches.match(cle, { ignoreSearch: true })));
});
