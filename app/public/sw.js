// v2 drops the v1 cache, which still holds the old full-size sport images.
const CACHE_NAME = "peluutin-shell-v2";
// Analytics proxies are not part of the app and must never be answered from the cache.
const UNCACHED_PREFIXES = ["/rinki/", "/_vercel/"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.add("/")));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("peluutin-") && key !== CACHE_NAME).map(key => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (UNCACHED_PREFIXES.some(prefix => url.pathname.startsWith(prefix))) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") return caches.match("/");
      throw new Error("Offline resource unavailable");
    }
  })());
});
