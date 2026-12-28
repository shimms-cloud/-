// 늘 새 파일을 먼저 받고, 인터넷이 없을 때만 담아둔 파일을 쓴다. 기록과 사진은 여기 담지 않는다.
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || (u.pathname.startsWith('/__/') && u.pathname !== '/__/firebase/init.json')) return;
  e.respondWith((async () => {
    const box = await caches.open('app'), key = u.pathname;
    try {
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(box.put(key, r.clone()).catch(() => {}));
      return r;
    } catch (err) { const old = await box.match(key); if (old) return old; throw err; }
  })());
});
