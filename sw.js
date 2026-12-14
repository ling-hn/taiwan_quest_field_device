"use strict";

const prefix = "taiwan-quest-field-v1-" + self.registration.scope + "-";
const cacheName = prefix + "a281c347526ee9be";
const files = [
  "index.html", "device.js", "locator.js", "instruments.js", "instrument.css", "offline.js",
  "manifest.webmanifest", "assets/barlow-condensed.ttf", "assets/pine.png", "assets/sun.png",
  "assets/icon-180.png", "assets/icon-192.png",
  "assets/icon-512.png", "assets/maskable-512.png"
];
const paths = new Set(files.map(path => new URL(path, self.registration.scope).href));
const entry = new URL("index.html", self.registration.scope).href;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // Cache one complete revision. A failed install leaves the old worker active.
    await cache.addAll([...paths].map(url => new Request(url, { cache: "reload" })));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const previous = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName);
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
  const key = url.href === self.registration.scope ? entry : url.href;
  if (!paths.has(key)) return;
  event.respondWith((async () => {
    const cached = await (await caches.open(cacheName)).match(key);
    return cached || fetch(request);
  })());
});
