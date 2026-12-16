// Service worker : l'app démarre depuis le cache de sa version (rapide, hors-ligne) ; chaque publication change CACHE,
// ce qui installe la nouvelle version en arrière-plan puis recharge la page une fois prête.
const CACHE = "shakies-v20";          // fichiers de l'app : changer à chaque publication
const PHOTOS = "shakies-photos";      // photos : cache à part, gardé d'une version à l'autre
const PHOTOS_MAX = 900;               // au-delà, on retire les plus anciennes
const ASSETS = ["./", "./index.html",
  "./css/tokens.css", "./css/base.css", "./css/illus.css", "./css/discover.css", "./css/recipes.css", "./css/week.css", "./css/editor.css", "./css/data.css",
  "./js/native.js", "./js/core.js", "./js/icons.js", "./js/ui.js", "./js/shakies.js", "./chefskiss.js", "./js/qty-engine.js", "./js/shop-model.js",
  "./js/views/discover.js", "./js/views/recipes.js", "./js/views/week.js", "./js/views/editor.js", "./js/storage.js",
  "./chefskiss-data.js", "./chefskiss-photos.js", "./shakies-data2.js", "./chefskiss-data2.js",
  "./shakies-data3.js", "./chefskiss-data3.js", "./chefskiss-photos2.js", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== PHOTOS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trimPhotos(){
  const c = await caches.open(PHOTOS), keys = await c.keys();
  for(let i = 0; i < keys.length - PHOTOS_MAX; i++) await c.delete(keys[i]);
}
// Photos : cache d'abord (elles ne changent pas), réseau sinon ; seules les bonnes réponses sont gardées.
async function photo(req){
  const hit = await caches.match(req, {cacheName: PHOTOS});
  if(hit) return hit;
  const res = await fetch(req);
  if(res.ok){ const copy = res.clone(); caches.open(PHOTOS).then(c => c.put(req, copy)).then(trimPhotos).catch(() => {}); }
  return res;
}
// Fichiers de l'app : servis depuis le cache de CETTE version (démarrage instantané, même hors-ligne, et jamais
// un mélange de deux versions). Une nouvelle version arrive par la mise à jour du service worker : sw.js change
// (CACHE), il précharge tout, prend la main, et la page se recharge (js/core.js). Fichier absent du cache : réseau.
async function appFile(e){
  const req = e.request;
  const hit = await caches.match(req, {cacheName: CACHE, ignoreSearch: req.mode === "navigate"});
  if(hit) return hit;
  try{
    const res = await fetch(new Request(req, {cache: "no-cache"}));
    if(res.ok){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
    return res;
  }catch(err){
    if(req.mode === "navigate") return (await caches.match("./index.html", {cacheName: CACHE})) || Response.error();
    return Response.error();
  }
}
self.addEventListener("fetch", e => {
  if(e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if(url.origin !== self.location.origin) return; // autres sites (import TikTok…, polices, vidéos) : non interceptés
  if(/^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname)) return; // développement local : toujours les fichiers du disque
  e.respondWith(url.pathname.includes("/photos/") ? photo(e.request) : appFile(e));
});
