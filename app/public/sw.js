// 간단한 오프라인 캐시 (캠핑장에서 데이터가 약해도 열리도록)
const CACHE = 'campcanvas-v2';
const MAX_ENTRIES = 80; // 예전 버전 파일이 계속 쌓이지 않게
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest', './icon.svg'])));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        if (res.ok)
          caches.open(CACHE).then(async (c) => {
            await c.put(e.request, copy);
            const keys = await c.keys();
            // 오래 저장된 것부터 지움 (첫 화면 파일은 남김)
            for (const k of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) {
              if (!/\/(index\.html)?$/.test(new URL(k.url).pathname)) await c.delete(k);
            }
          });
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))),
  );
});
