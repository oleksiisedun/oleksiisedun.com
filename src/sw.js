// Classic (non-module) service worker: kept dependency-free so it runs in every
// browser without relying on module-worker support.
//
// This file is a template: `scripts/build.mjs` fills in CACHE_NAME (a hash of the shell
// files) and CORE_ASSETS (every shell file) when it writes dist/sw.js.

const CACHE_NAME = 'dev';

// Same-origin shell files needed to load the home page and terminal offline. Must all
// succeed at install time (cache.addAll is atomic).
const CORE_ASSETS = ['/'];

// Cross-origin assets (terminal icons) — best-effort, must not block install.
const OPTIONAL_ASSETS = ['https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'];

// Dynamic API host: always network, never cached. Duplicated from
// js/config.js's ANALYTICS_ENDPOINT — a classic-script service worker
// can't import that ES module, so keep this in sync by hand.
const NETWORK_ONLY_HOSTS = ['analytics.oleksiisedun.workers.dev'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(CORE_ASSETS);
      await Promise.all(OPTIONAL_ASSETS.map((url) => cache.add(url).catch(() => {})));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

/**
 * Pages and JSON data (notes.json): network first so note lists never go stale; fall back to the cached copy (or the home page) offline.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
const networkFirst = async (request) => {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request)) ?? (await cache.match('/')) ?? Response.error();
  }
};

/**
 * Assets: serve the cached copy immediately and refresh it in the background.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
const staleWhileRevalidate = async (request) => {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (NETWORK_ONLY_HOSTS.includes(new URL(request.url).hostname)) return;

  const fresh = request.mode === 'navigate' || new URL(request.url).pathname.endsWith('.json');
  event.respondWith(fresh ? networkFirst(request) : staleWhileRevalidate(request));
});
