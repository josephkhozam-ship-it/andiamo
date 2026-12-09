/* offline cache: app works with no internet after the first visit */
const V = "andiamo-733b5bb21a";
const FILES = ["./", "index.html", "app.js", "config.js", "manifest.json", "icon-192.png", "icon-512.png", "course.js", "grammar1.js", "grammar2.js", "notebook.js", "u1.js", "u10.js", "u2.js", "u3.js", "u4.js", "u5.js", "u6.js", "u7.js", "u8.js", "u9.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r && r.ok && !u.search) c.put(e.request, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || (e.request.mode === "navigate" ? c.match("index.html") : Response.error());
  }));
});
