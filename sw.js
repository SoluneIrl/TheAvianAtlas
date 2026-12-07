const CACHE = 'avian-atlas-v1';
const IMG_CACHE = 'avian-atlas-img-v1';
const IMG_LIMIT = 400;
const SHELL = ['./', 'index.html', 'manifest.webmanifest'];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== IMG_CACHE).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

async function networkFirst(request, cacheName) {
    const cache = await caches.open(cacheName);
    try {
        const res = await fetch(request);
        if (res && res.ok) cache.put(request, res.clone());
        return res;
    } catch (err) {
        const hit = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
        if (hit) return hit;
        if (request.mode === 'navigate') {
            const shell = await cache.match('index.html');
            if (shell) return shell;
        }
        throw err;
    }
}

async function trim(cacheName, limit) {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - limit; i++) await cache.delete(keys[i]);
}

async function cacheFirst(request, cacheName, limit) {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(request);
    if (hit) return hit;
    const res = await fetch(request);
    if (res && res.ok) {
        cache.put(request, res.clone());
        if (limit) trim(cacheName, limit);
    }
    return res;
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET' || request.headers.has('range')) return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (/\.(mp3|ogg|wav|m4a)$/i.test(url.pathname)) return;

    if (request.mode === 'navigate' || /\/Data\/[^/]+\.json$/.test(url.pathname)) {
        event.respondWith(networkFirst(request, CACHE));
    } else if (/\/Assets\/(Games|Thumbs|Real|Dev)\//.test(url.pathname)) {
        event.respondWith(cacheFirst(request, IMG_CACHE, IMG_LIMIT));
    } else {
        event.respondWith(cacheFirst(request, CACHE));
    }
});
