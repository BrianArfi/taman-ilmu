/* Taman Ilmu: service worker offline-first (29 Nov 2026).
   - install: baca index.html, simpan semua script/css/ikon/manifest ke cache berversi.
   - fetch: hanya GET same-origin. Cache dulu, lalu perbarui di belakang layar (stale-while-revalidate),
     jadi versi baru tiba di kunjungan berikutnya. Panggilan API (papan, statistik, waitlist) beda origin,
     tidak pernah disentuh.
   - Naikkan V setiap rilis supaya cache lama dibuang. */
const V = 'ti-sw-11';

function daftarAset(html, base) {
  const out = new Set(['./', 'index.html', 'manifest.webmanifest', 'guru/']);
  const re = /(?:src|href)=["']([^"'#?]+)["']/g;
  let m;
  while ((m = re.exec(html))) {
    const u = m[1];
    if (/^(https?:)?\/\//i.test(u) || u.startsWith('data:') || u.startsWith('mailto:')) continue;
    out.add(u);
  }
  return [...out].map((u) => new URL(u, base).href);
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(V);
    try {
      const res = await fetch(new URL('index.html', self.registration.scope), { cache: 'reload' });
      const html = await res.clone().text();
      await cache.put(new URL('index.html', self.registration.scope), res);
      const urls = daftarAset(html, self.registration.scope);
      // satu file gagal tidak boleh menggagalkan seluruh install
      await Promise.all(urls.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    } catch (err) { /* offline saat install: lanjut, runtime cache yang mengisi */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('ti-sw-') && k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(V);
    // Navigasi ke beranda (./ atau index.html) dilayani cangkang aplikasi; halaman statis
    // lain (guru/, game/..., kategori/..., privasi.html) disimpan dan dilayani apa adanya.
    const nav = req.mode === 'navigate';
    const cangkang = nav && (url.pathname === new URL('./', self.registration.scope).pathname || url.pathname === new URL('index.html', self.registration.scope).pathname);
    const kunci = cangkang ? new URL('index.html', self.registration.scope) : req;
    const hit = await cache.match(kunci, { ignoreSearch: nav });
    const jaringan = fetch(req).then((res) => {
      if (res && res.ok && res.type === 'basic') cache.put(kunci, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(jaringan); return hit; }
    const res = await jaringan;
    return res || new Response('Offline', { status: 503, statusText: 'Offline' });
  })());
});
