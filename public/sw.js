// Arabic News Aggregator — Service Worker (PWA Enhancement #7)
const CACHE_NAME = 'arabic-news-v1';
const STATIC_CACHE = 'arabic-news-static-v1';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&family=Tajawal:wght@400;500;700&display=swap'
];

// Install: cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    })
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME && name !== STATIC_CACHE)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// Fetch: network-first for API, cache-first for static
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip non-GET and cross-origin API calls
  if (event.request.method !== 'GET') return;

  // For news RSS/API calls — network first, fallback to cache
  if (url.pathname.includes('/api/') || url.hostname.includes('rss') || url.pathname.includes('.rss') || url.pathname.includes('.xml')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // For static assets — cache first
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).then((response) => {
        const clone = response.clone();
        caches.open(STATIC_CACHE).then((cache) => cache.put(event.request, clone));
        return response;
      });
    })
  );
});

// Push Notifications (Enhancement #1)
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const options = {
    body: data.body || 'خبر عاجل جديد',
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    dir: 'rtl',
    lang: 'ar',
    tag: data.tag || 'arabic-news',
    data: { url: data.url || '/' },
    actions: [
      { action: 'read', title: 'اقرأ الآن' },
      { action: 'dismiss', title: 'تجاهل' }
    ]
  };
  event.waitUntil(
    self.registration.showNotification(data.title || 'أخبار عاجلة', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'read') {
    event.waitUntil(clients.openWindow(event.notification.data.url));
  }
});
