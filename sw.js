// 화면 파일만 폰에 저장한다 (같은 사이트 파일만. 잔고 데이터와 Apps Script 요청은 건드리지 않음)
//  - 페이지(index.html): 먼저 인터넷에서 새로 받고, 3초 안에 안 오거나 오프라인이면 저장본을 쓴다 → 고친 화면이 바로 반영됨
//  - 아이콘 등 나머지: 저장본을 바로 쓰고 뒤에서 새로 받아 둔다
const CACHE = 'friend-account-v1';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 주소 뒤 ?…·#… 는 떼고, index.html 과 폴더 주소는 같은 것으로 본다
function cacheKey(url) {
  const path = url.pathname.endsWith('/index.html') ? url.pathname.slice(0, -10) : url.pathname;
  return url.origin + path;
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = cacheKey(url);
  const isPage = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');

  e.respondWith(caches.open(CACHE).then(async c => {
    const saved = await c.match(key);
    const fresh = fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok) c.put(key, r.clone());
      return r;
    });
    if (!isPage) {
      fresh.catch(() => {});
      return saved || fresh;
    }
    const timeout = new Promise(res => setTimeout(() => res(null), 3000));
    try {
      return (await Promise.race([fresh, timeout])) || saved || await fresh;
    } catch (err) {
      if (saved) return saved;
      throw err;
    }
  }));
});
