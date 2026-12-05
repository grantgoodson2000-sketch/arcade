// Service worker: lets the arcade open and play with no internet.
// Strategy: "network first" — always try to fetch the newest file, save a copy,
// and only use the saved copy when offline. So your edits show up straight away.

const CACHE = "arcade-v3";

// Files saved on first visit. Add each new game's folder here
// (games you've opened once are saved automatically anyway).
const PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "pwa.js",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "games/star-catcher/",
  "games/market-rush/",
  "games/market-rush/game.js",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  // Delete caches from older versions.
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
