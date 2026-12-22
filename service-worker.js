const CACHE_NAME = "vibe-digital-shell-v3";
const APP_SHELL = [
  "/",
  "/index.html",
  "/portal.html",
  "/portal.js",
  "/portal-config.js",
  "/pwa.js",
  "/manifest.webmanifest",
  "/assets/vibe-mark.png",
  "/assets/vibe-app-icon-192.png",
  "/assets/vibe-app-icon-512.png",
  "/assets/vibe-app-icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(APP_SHELL.map(async path => {
      try {
        const request = new Request(path, { cache: "reload" });
        const response = await fetch(request);
        if (response && response.ok) await cache.put(path, response);
      } catch (error) {
        console.warn("Não foi possível guardar no modo offline:", path, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith("vibe-digital-shell-") && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cacheKey = request.mode === "navigate"
      ? new Request(url.origin + url.pathname)
      : request;

    // Primeiro tenta sempre a versão publicada. A cache serve apenas como alternativa offline.
    try {
      const freshRequest = new Request(request, { cache: "no-store" });
      const response = await fetch(freshRequest);
      if (response && response.ok && response.type === "basic") {
        await cache.put(cacheKey, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
      if (request.mode === "navigate") {
        return (await cache.match("/index.html")) || Response.error();
      }
      return Response.error();
    }
  })());
});
