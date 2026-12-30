const CACHE = "rz5-1.28.0";
const FILES = ["./", "index.html", "app.css", "config.js", "js/app.js", "js/api.js", "js/demo.js", "js/util.js", "js/oku.js", "js/kayit.js", "kayit.html", "js/yarislar.js", "yarislar.html", "gizlilik.html", "nasil.html", "vendor/supabase.js", "manifest.webmanifest", "icons/logo-192.png", "icons/logo.png", "icons/logo-koyu.png"];
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))); });
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())));

// Önce internet, yoksa son kopya. Üye verileri (Supabase) önbelleğe alınmaz.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.mode === "navigate" ? e.request.url : e.request, { cache: "no-cache" }).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request)) || (e.request.mode === "navigate" && await caches.match("index.html")) || Response.error()));
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* boş bildirim */ }
  e.waitUntil(self.registration.showNotification(d.title || "RunZone5", {
    body: d.body || "Yeni duyuru var", icon: "icons/logo-192.png", tag: "duyuru-" + (d.id || ""), data: ["yonetim", "pano", "program", "etkinlikler", "yonetim-etkinlikler", "yarislar", "yonetim-dogum"].includes(d.page) || /^kosu-\d{4}-\d\d-\d\d$/.test(d.page) ? d.page : "duyurular",
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const page = e.notification.data || "duyurular";
  e.waitUntil((async () => {
    const w = (await clients.matchAll({ type: "window", includeUncontrolled: true }))[0];
    if (w) { w.postMessage(page); return w.focus(); }
    return clients.openWindow("./#" + page);
  })());
});
