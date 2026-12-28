/* 주사위 던전 — offline support for everything under /dice-dungeon/.
 * VERSION is a hash of the CORE files, written by `npm run build` (tools/build.js). When a stored file changes, the cache
 * name changes: the old cache is deleted and the new files are stored. Do not edit VERSION by hand.
 * Pages come from the network first (so updates show up), and from the cache when offline.
 * Only same-origin GET requests inside this folder are handled. Ads and every other site are never touched or cached,
 * so the game starts even when ads are blocked or offline.
 */
'use strict';
const VERSION = 'e3c2a274d2f8';
const PREFIX = 'dice-dungeon-';
const CACHE = PREFIX + VERSION;
const CORE = [
  './', './index.html', './privacy.html', './manifest.webmanifest', './3d/g3d.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];
const SCOPE = new URL('./', self.location).pathname;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([fetch(req), timeout(req.mode === 'navigate' ? 4000 : 8000)]);
      // A temporary server failure must not replace this exact page's healthy cached copy.
      // Do not mask 404s, other URLs/query variants, subresources, or cached error responses.
      if (req.mode === 'navigate' && res && res.status >= 500 && res.status <= 599) {
        try {
          const hit = await cache.match(req);
          if (hit && hit.status === 200 && hit.type === 'basic' &&
              /^text\/html(?:;|$)/i.test(hit.headers.get('Content-Type') || '')) return hit;
        } catch (_) { /* If cache storage fails, preserve the server response. */ }
      }
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const page = await cache.match('./index.html');
        if (page) return page;
      }
      throw err;
    }
  })());
});
