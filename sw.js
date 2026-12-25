// 앱 화면 파일을 기기에 저장해 두어 인터넷 없이도 열리게 한다.
const CACHE = 'music-v6';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'app-icon-192.png', 'app-icon-512.png'];

// 설치할 때는 브라우저에 남아 있는 예전 사본을 쓰지 않고 서버에서 새로 받아 온다.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FILES.map(f => fetch(new Request(f, { cache: 'reload' })).then(r => { if (r.ok) return c.put(f, r); throw new Error(f); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 저장해 둔 화면을 바로 보여 주고, 인터넷이 되면 뒤에서 새 버전을 받아 둔다.
// 화면 파일(index.html)이 바뀌었으면 열려 있는 앱에 알려서 바로 새로 고치게 한다.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const old = hit && req.mode === 'navigate' ? hit.clone() : null;   // 비교용 사본. 원본은 화면에 바로 내보낸다.
    const fresh = fetch(new Request(req.url, { cache: 'no-cache' })).then(async r => {
      if (!r.ok) return r;
      if (old) {
        const [a, b] = await Promise.all([old.text(), r.clone().text()]);
        await c.put(req.url.split('?')[0], r.clone());
        if (a !== b) { await new Promise(res => setTimeout(res, 2500)); (await self.clients.matchAll({ includeUncontrolled: true })).forEach(cl => cl.postMessage({ type: 'update' })); }
      } else await c.put(req.url.split('?')[0], r.clone());
      return r;
    });
    if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
    return fresh;
  }));
});
