/* Service worker: l'app funziona anche senza connessione.
   Pagina: prima la rete (sempre la versione nuova), se manca la connessione usa la copia salvata.
   Font: copia salvata, aggiornata in background. */
const CACHE = "rpe-v1";
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", "./manifest.webmanifest", "./icon-192.png"])).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isPage = req.mode === "navigate" || (url.origin === location.origin && (url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")));
  if (isPage) {
    if (url.searchParams.has("vc")) return; /* controllo versione: sempre dalla rete */
    e.respondWith((async () => {
      try {
        const res = await fetch(url.origin + url.pathname, { cache: "no-store" });
        if (res && res.ok) { const c = await caches.open(CACHE); c.put("./", res.clone()); }
        return res;
      } catch (err) {
        return (await caches.match("./")) || Response.error();
      }
    })());
    return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com" || url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE); const hit = await c.match(req);
      const net = fetch(req).then(res => { if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone()); return res; }).catch(() => null);
      return hit || (await net) || Response.error();
    })());
  }
});
