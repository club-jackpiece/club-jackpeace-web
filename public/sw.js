/* CLUB JACKPEACE — service worker
 * - 앱 셸(HTML)은 network-first: 항상 최신 화면을 먼저 받고, 오프라인일 때 캐시로 연다.
 * - 빌드 자산(/assets/…)과 아카이브 사진(/archive/…)은 cache-first: 한 번 받은 파일은 빠르게 재사용.
 * - Supabase 등 외부 주소는 건드리지 않는다.
 * 캐시 이름의 v 숫자를 올리면 배포 후 예전 캐시가 자동으로 정리된다.
 */
const CACHE = 'club-jackpeace-v1';
const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // 화면 이동(navigation): network-first → 실패 시 캐시된 앱 셸
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          return res;
        })
        .catch(() =>
          caches.match('/index.html').then((cached) => cached || caches.match('/'))
        )
    );
    return;
  }

  // 해시가 붙은 빌드 자산과 아카이브 사진: cache-first
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/archive/') ||
    url.pathname.startsWith('/icons/')
  ) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req)
            .then((res) => {
              if (res && res.status === 200) {
                const copy = res.clone();
                caches.open(CACHE).then((cache) => cache.put(req, copy));
              }
              return res;
            })
            .catch(() => cached)
      )
    );
    return;
  }

  // 그 밖의 같은 주소 정적 파일: network-first, 실패 시 캐시
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
