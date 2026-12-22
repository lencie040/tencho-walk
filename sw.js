// 画面の部品と場所のデータを保存して、電波が弱くても開けるようにする。
// 地図のタイルは js/tiles.js が30日の期限つきで別に保存している。
const SHELL = 'tw-shell-v1', DATA = 'tw-data-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));
async function keep(name, req, res) { if (res.ok && res.type !== 'opaque') (await caches.open(name)).put(req, res.clone()); return res; }
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const local = u.origin === location.origin && u.pathname.startsWith(new URL('./', location).pathname);
  // 場所のデータは ?v=更新日 つき。同じ版は1回だけ取得し、月1の更新で版が変わったら古いものを消す
  if (local && u.searchParams.has('v') && u.pathname.includes('/data/')) {
    e.respondWith((async () => {
      const c = await caches.open(DATA), hit = await c.match(e.request); if (hit) return hit;
      try {
        const r = await fetch(e.request);
        if (r.ok) { await c.put(e.request, r.clone()); for (const k of await c.keys()) if (new URL(k.url).searchParams.get('v') !== u.searchParams.get('v')) await c.delete(k); }
        return r;
      } catch (err) { const old = await c.match(e.request, { ignoreSearch: true }); if (old) return old; throw err; }
    })());
    return;
  }
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) || (u.hostname === 'tiles.openfreemap.org' && u.pathname.startsWith('/fonts/'));
  if (font) { e.respondWith(caches.match(e.request).then((h) => h || fetch(e.request).then((r) => keep(SHELL, e.request, r)))); return; }
  if (local && !u.pathname.includes('__tiles')) e.respondWith(fetch(e.request).then((r) => keep(SHELL, e.request, r)).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
