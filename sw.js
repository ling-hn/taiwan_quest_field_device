"use strict";

const scope = self.registration.scope;
const prefix = "taiwan-quest-field-v2-" + scope + "-";
const previousPrefix = "taiwan-quest-field-v1-" + scope + "-";
const cacheName = prefix + "dc5f9a2dc805920e";
const files = [
  "index.html", "device-v2-1.js", "locator.js", "instruments.js", "levels.js", "instrument-v2-2.css", "offline.js",
  "manifest.webmanifest", "assets/Marsh Stencil Regular.otf", "assets/1942.ttf",
  "assets/icon-180.png", "assets/icon-192.png", "assets/icon-512.png", "assets/maskable-512.png"
];
const paths = new Set(files.map(path => new URL(path, scope).href));
const entry = new URL("index.html", scope).href;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...paths].map(url => new Request(url, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const previous = (await caches.keys()).filter(key => key !== cacheName
      && (key.startsWith(prefix) || key.startsWith(previousPrefix)));
    await Promise.all(previous.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  url.hash = "";
  url.search = "";
  const key = url.href === scope ? entry : url.href;
  if (!paths.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    // Refresh the complete document when connected and reuse its cached copy offline.
    if (key === entry) {
      try {
        const response = await fetch(request);
        if (response.ok && response.headers.get("Content-Type")?.includes("text/html")) {
          await cache.put(entry, response.clone());
          return response;
        }
        return await cache.match(entry) || response;
      } catch (error) {
        const saved = await cache.match(entry);
        if (saved) return saved;
        throw error;
      }
    }
    return await cache.match(key) || fetch(request);
  })());
});
