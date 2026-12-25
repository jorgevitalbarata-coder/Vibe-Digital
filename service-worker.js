const CACHE_NAME = "vibe-digital-shell-v35";
const APP_SHELL = [
  "/",
  "/index.html",
  "/portal.html",
  "/portal.js",
  "/portal-config.js",
  "/pwa.js",
  "/manifest.webmanifest",
  "/privacidade.html",
  "/termos.html",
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


self.addEventListener("push", event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(self.registration.showNotification(data.title || "Vibe Digital", {
    body: data.body || "Tens uma nova atualização na tua área de cliente.",
    icon: "/assets/vibe-app-icon-192.png",
    badge: "/assets/vibe-app-icon-192.png",
    tag: data.tag || "vibe-digital-notification",
    renotify: false,
    data: { url: data.url || "/portal.html?view=notifications" }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const defaultTarget = new URL("/portal.html?view=notifications", self.location.origin);
  let requestedTarget;
  try {
    requestedTarget = new URL(
      event.notification.data?.url || defaultTarget.href,
      self.location.origin
    );
  } catch {
    requestedTarget = defaultTarget;
  }
  // Uma notificação só pode navegar dentro da própria Vibe Digital.
  const targetUrl = requestedTarget.origin === self.location.origin
    ? requestedTarget.href
    : defaultTarget.href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        if ("navigate" in client) await client.navigate(targetUrl);
        await client.focus();
        return;
      }
    }
    await self.clients.openWindow(targetUrl);
  })());
});
