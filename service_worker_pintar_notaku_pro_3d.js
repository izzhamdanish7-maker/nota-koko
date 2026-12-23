// Versi cache baharu untuk NotaKu Pro 3D
const CACHE_NAME = 'notaku-pro-3d-v2';

// Fail teras aplikasi yang wajib disimpan untuk mod luar talian
const CORE_ASSETS = [
    './',
    './index.html',
    './manifest.json'
];

// Pasang Service Worker dan simpan fail teras ke dalam cache
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(CORE_ASSETS);
        })
    );
    self.skipWaiting();
});

// Aktifkan Service Worker dan padam cache versi lama secara automatik
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) {
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// Strategi Fetch Pintar:
// 1. Fail luaran (Google Fonts, Three.js, Tone.js, Tailwind): Cache-First / Stale-While-Revalidate
// 2. Fail tempatan (HTML/JSON): Network-First dengan fallback ke cache jika tiada internet
self.addEventListener('fetch', (event) => {
    const { request } = event;

    // Abaikan permintaan bukan GET
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    const isExternalAsset =
        url.hostname.includes('fonts.googleapis.com') ||
        url.hostname.includes('fonts.gstatic.com') ||
        url.hostname.includes('cdnjs.cloudflare.com') ||
        url.hostname.includes('cdn.tailwindcss.com');

    if (isExternalAsset) {
        // Stale-While-Revalidate: papar dari cache dulu supaya laju, sambil kemas kini di latar belakang
        event.respondWith(
            caches.open(CACHE_NAME).then((cache) => {
                return cache.match(request).then((cachedResponse) => {
                    const networkFetch = fetch(request)
                        .then((networkResponse) => {
                            if (networkResponse && networkResponse.ok) {
                                cache.put(request, networkResponse.clone());
                            }
                            return networkResponse;
                        })
                        .catch(() => cachedResponse);

                    return cachedResponse || networkFetch;
                });
            })
        );
        return;
    }

    // Network-First untuk fail aplikasi tempatan
    event.respondWith(
        fetch(request)
            .then((networkResponse) => {
                if (networkResponse && networkResponse.ok) {
                    const responseClone = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
                }
                return networkResponse;
            })
            .catch(() => {
                return caches.match(request).then((cachedResponse) => {
                    if (cachedResponse) return cachedResponse;
                    if (request.mode === 'navigate') {
                        return caches.match('./index.html');
                    }
                });
            })
    );
});