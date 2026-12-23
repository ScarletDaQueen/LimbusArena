// Cache hors-ligne : les fichiers du jeu restent dans le navigateur après la première visite.
const CACHE = 'limbus-assets-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return; // la musique en streaming (Range) passe par le réseau
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const path = url.pathname;
  // Toujours frais : page, version, manifeste.
  if (req.mode === 'navigate' || /\/(version|manifest)\.json$/.test(path) || /\/sw\.js$/.test(path)) return;
  // Fichiers hachés (JS/CSS du build) : immuables -> cache d'abord. Le reste : cache puis mise à jour en arrière-plan.
  const immutable = /\/assets\/[^/]+-[A-Za-z0-9_-]{8}\.(js|css)$/.test(path);
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req);
    const net = fetch(req).then((r) => { if (r && r.ok && r.status === 200) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit ? (immutable ? hit : (net.catch(() => undefined), hit)) : net;
  }));
});
