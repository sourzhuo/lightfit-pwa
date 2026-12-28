const CACHE_NAME = 'lightfit-pwa-v19';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/styles/app.css',
  '/js/app.js',
  '/js/store.js',
  '/js/data.js',
  '/js/ai.js',
  '/js/config.js',
  '/js/avatars.js',
  '/js/illustrations.js',
  '/assets/icons3d/protein.png',
  '/assets/icons3d/carb.png',
  '/assets/icons3d/fat.png',
  '/assets/icons3d/dumbbell.png',
  '/assets/icons3d/flame.png',
  '/assets/icons3d/swim.png',
  '/assets/avatars/boy3d.png',
  '/assets/avatars/girl3d.png',
  '/assets/icon-192.png',
  '/assets/apple-touch-icon.png'
];

function normalizedKey(requestUrl) {
  const u = new URL(requestUrl);
  return u.origin + u.pathname;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(CORE_ASSETS.map((p) => cache.add(new Request(p, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 秒开策略：
// 1. /assets/ -> Cache-First（命中即 0ms 返回，未命中则联网并持久化）
// 2. HTML/CSS/JS -> Stale-While-Revalidate（冷启动 0ms 读本地缓存，后台静默拉取最新版供下次使用）
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const key = normalizedKey(req.url);

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(key).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(key, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // 导航与代码资源：秒开缓存 + 后台静默更新
  event.respondWith(
    caches.match(key).then((cached) => {
      const fetchPromise = fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(key, copy));
            if (url.pathname === '/') {
              const copy2 = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(url.origin + '/index.html', copy2));
            }
          }
          return res;
        })
        .catch(() => cached);

      if (cached) {
        event.waitUntil(fetchPromise);
        return cached;
      }
      return fetchPromise;
    })
  );
});
