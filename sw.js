/* TRADE MASTERY — service worker: caches the app so it installs and runs offline.
   Bump VERSION whenever you deploy a new release so players get the update. */
const VERSION = 'tm-v2';
const SHELL = [
  "./",
  "app.html",
  "css/styles.css",
  "manifest.webmanifest",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "js/config.js",
  "js/core/util.js",
  "js/core/store.js",
  "js/core/auth.js",
  "js/core/pro.js",
  "js/core/market.js",
  "js/core/chart.js",
  "js/core/trading.js",
  "js/core/progress.js",
  "js/content/glossary.js",
  "js/core/coach.js",
  "js/content/recipes.js",
  "js/views/widgets.js",
  "js/views/help.js",
  "js/views/login.js",
  "js/content/lessons.js",
  "js/content/scenarios.js",
  "js/content/tests.js",
  "js/views/academy.js",
  "js/views/terminal.js",
  "js/views/day.js",
  "js/views/swing.js",
  "js/views/journal.js",
  "js/views/portfolio.js",
  "js/views/scenarios.js",
  "js/views/challenges.js",
  "js/views/tests.js",
  "js/app.js"
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // never cache license checks or market APIs
  // network first for pages (fresh releases), cache first for static files
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('app.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, cp)); return r; })));
});
