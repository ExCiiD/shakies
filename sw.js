// Service worker : toujours la dernière version en ligne, et l'app marche hors-ligne une fois ouverte une première fois.
const CACHE = "shakies-v20";
const ASSETS = ["./", "./index.html",
  "./css/tokens.css", "./css/base.css", "./css/illus.css", "./css/discover.css", "./css/recipes.css", "./css/week.css", "./css/editor.css",
  "./js/native.js", "./js/core.js", "./js/icons.js", "./js/ui.js", "./js/shakies.js", "./chefskiss.js", "./js/qty-engine.js", "./js/shop-model.js",
  "./js/views/discover.js", "./js/views/recipes.js", "./js/views/week.js", "./js/views/editor.js",
  "./chefskiss-data.js", "./chefskiss-photos.js", "./shakies-data2.js", "./chefskiss-data2.js",
  "./shakies-data3.js", "./chefskiss-data3.js", "./chefskiss-photos2.js", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord. Pour les fichiers de l'app, on revalide toujours auprès du serveur (pas de cache HTTP périmé),
// les photos peuvent venir du cache du navigateur. Hors-ligne : copie en cache.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // requêtes vers d'autres sites (import TikTok…, polices) : non interceptées
  const appFile = url.origin === self.location.origin && !url.pathname.includes("/photos/");
  const req = appFile ? new Request(e.request, {cache: "no-cache"}) : e.request;
  e.respondWith(
    fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
  );
});
