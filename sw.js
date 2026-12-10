// Minimal service worker: makes the site installable (home screen / desktop app).
// No caching on purpose: every page always comes fresh from the network.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
