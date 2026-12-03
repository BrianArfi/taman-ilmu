// Generator halaman SEO statis Taman Ilmu.
// Keluaran: game/<id>/index.html, kategori/<slug>/index.html, sitemap.xml (di root ti-src).
// Sumber metadata: games/*.js (TI.register id, title, cat, icon, desc) + CATS dan NILAI di js/core.js.
// Game yang disembunyikan (script dikomentari di index.html) tidak ikut.
// Pakai: node tools/gen-seo.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://brianarfi.com/taman-ilmu/';
const APP = BASE + '?src=seo';
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 1. game yang aktif = script games/*.js yang tidak dikomentari di index.html
const html = rd('index.html');
const aktif = [...html.matchAll(/^\s*<script src="(games\/[^"]+\.js)"><\/script>/gm)].map((m) => m[1]);

// 2. kategori dan label nilai dari core.js (objek literal, dievaluasi terisolasi)
const core = rd('js/core.js');
const ambilObj = (nama) => {
  const m = core.match(new RegExp('const ' + nama + ' = (\\{[\\s\\S]*?\\n  \\});'));
  if (!m) throw new Error('tidak ketemu ' + nama);
  return vm.runInNewContext('(' + m[1] + ')');
};
const CATS = ambilObj('CATS');
const NILAI = ambilObj('NILAI');

// 3. metadata game: jalankan file game dengan TI tiruan yang hanya menangkap TI.register
function muatGame(file) {
  const dapat = [];
  const dummy = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : dummy()), apply: () => dummy(), construct: () => dummy() });
  const TI = new Proxy({ register: (d) => dapat.push({ id: d.id, title: d.title, cat: d.cat, icon: d.icon, desc: d.desc }) }, {
    get: (t, k) => (k in t ? t[k] : dummy()),
  });
  const sandbox = { TI, window: { TI }, document: dummy(), console, setTimeout, clearTimeout, requestAnimationFrame: dummy(), localStorage: dummy(), navigator: dummy(), location: dummy() };
  vm.runInNewContext(rd(file), sandbox, { filename: file, timeout: 5000 });
  return dapat;
}
const games = aktif.flatMap(muatGame);
const idSet = new Set();
for (const g of games) {
  if (!g.id || !g.title || !CATS[g.cat] || !g.desc) throw new Error('metadata kurang: ' + JSON.stringify(g));
  if (!/^[\w-]+$/.test(g.id)) throw new Error('slug aneh: ' + g.id);
  if (idSet.has(g.id)) throw new Error('id dobel: ' + g.id);
  idSet.add(g.id);
}

const KAT = {
  islam: { slug: 'agama-islam', nama: 'Agama Islam', lat: 'pengenalan dasar tema agama Islam lewat permainan', intro: 'Mini game bertema Islam untuk anak, mulai dari huruf hijaiyah, adab sehari-hari, sampai cerita dan ibadah.' },
  mat: { slug: 'matematika', nama: 'Matematika', lat: 'berhitung, mengenal bentuk, dan berpikir dengan angka', intro: 'Mini game matematika untuk anak, mulai dari berhitung, bentuk, jam, sampai pecahan dan ukuran.' },
  sains: { slug: 'sains', nama: 'Sains', lat: 'rasa ingin tahu tentang alam dan cara kerja benda di sekitar', intro: 'Mini game sains untuk anak, mulai dari gaya, listrik, cuaca, sampai tata surya.' },
  logika: { slug: 'logika', nama: 'Logika', lat: 'berpikir runtut, mengenali pola, dan memecahkan masalah', intro: 'Mini game logika untuk anak, mulai dari pola, teka-teki, memori, sampai strategi.' },
};
for (const k of Object.keys(CATS)) if (!KAT[k]) throw new Error('kategori belum dipetakan: ' + k);
const urlKat = (k) => `${BASE}kategori/${KAT[k].slug}/`;
const urlGame = (g) => `${BASE}game/${g.id}/`;
const urlMain = (g) => `${BASE}?src=seo#/main/${g.id}`;
const kecil = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const titikAkhir = (s) => (/[.!?]$/.test(s.trim()) ? s.trim() : s.trim() + '.');

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#fff8ec;color:#2b2438;line-height:1.6}
main{max-width:720px;margin:0 auto;padding:20px 18px 56px}a{color:#2f6fed}nav.crumb{font-size:.9rem;margin-bottom:14px}
h1{font-size:1.8rem;line-height:1.25;margin:.2em 0}h2{font-size:1.2rem;margin:1.6em 0 .4em}.ic{font-size:3rem;line-height:1}
.btn{display:inline-block;background:#0e9f6e;color:#fff;text-decoration:none;font-weight:700;padding:14px 26px;border-radius:14px;font-size:1.1rem;margin:12px 0}
.btn:focus-visible,a:focus-visible{outline:3px solid #2f6fed;outline-offset:2px}
ul.list{padding-left:1.1em}ul.grid{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
ul.grid a{display:block;background:#fff;border-radius:12px;padding:12px 14px;text-decoration:none;color:inherit;box-shadow:0 1px 3px rgba(0,0,0,.12)}
ul.grid b{display:block}ul.grid span{font-size:.88rem;color:#5a5170}footer{margin-top:40px;font-size:.88rem;color:#5a5170}`;

function halaman({ judul, deskripsi, kanon, bodi, ld }) {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="only light">
<title>${esc(judul)}</title>
<meta name="description" content="${esc(deskripsi)}">
<link rel="canonical" href="${kanon}">
<meta name="robots" content="index, follow">
<meta property="og:type" content="website">
<meta property="og:locale" content="id_ID">
<meta property="og:site_name" content="Taman Ilmu">
<meta property="og:title" content="${esc(judul)}">
<meta property="og:description" content="${esc(deskripsi)}">
<meta property="og:url" content="${kanon}">
<meta property="og:image" content="https://brianarfi.com/og-default.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%8C%99%3C/text%3E%3C/svg%3E">
<style>${CSS}</style>
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>
<body>
<main>
${bodi}
<footer><p>Taman Ilmu adalah kumpulan mini game edukatif untuk anak TK dan SD, dibuat oleh Brian Arfi. <a href="${APP}">Buka semua game</a>.</p></footer>
</main>
</body>
</html>
`;
}

const crumbLd = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
});

function kartuList(daftar) {
  return '<ul class="grid">\n' + daftar.map((g) => `<li><a href="${urlGame(g)}"><b>${esc(g.icon)} ${esc(g.title)}</b><span>${esc(titikAkhir(g.desc))}</span></a></li>`).join('\n') + '\n</ul>';
}

function tulisGame(g) {
  const k = KAT[g.cat];
  const sekat = games.filter((x) => x.cat === g.cat);
  const idx = sekat.findIndex((x) => x.id === g.id);
  const mirip = [1, 2, 3, 4].map((n) => sekat[(idx + n) % sekat.length]).filter((x) => x.id !== g.id);
  const nilai = NILAI[g.id];
  const judul = `${g.title}, game ${k.nama} untuk anak TK dan SD | Taman Ilmu`;
  const deskripsi = `${titikAkhir(g.desc)} Game ${kecil(k.nama)} gratis untuk anak TK dan SD, main langsung di browser.`;
  const latih = nilai
    ? `Game ini melatih ${kecil(nilai)}, bagian dari kategori ${k.nama} di Taman Ilmu.`
    : `Game ini bagian dari kategori ${k.nama} di Taman Ilmu, untuk melatih ${k.lat}.`;
  const bodi = `<nav class="crumb" aria-label="Navigasi"><a href="${APP}">Taman Ilmu</a> / <a href="${urlKat(g.cat)}">${esc(k.nama)}</a> / ${esc(g.title)}</nav>
<div class="ic" aria-hidden="true">${esc(g.icon)}</div>
<h1>${esc(g.title)}</h1>
<p>${esc(titikAkhir(g.desc))}</p>
<p><a class="btn" href="${urlMain(g)}">Main sekarang</a></p>
<h2>Apa yang dilatih</h2>
<p>${esc(latih)}</p>
<h2>Cocok untuk usia berapa</h2>
<ul class="list"><li>TK, usia 4 sampai 6 tahun.</li><li>SD, usia 7 sampai 12 tahun.</li></ul>
<p>Soal menyesuaikan jenjang yang dipilih di aplikasi, jadi anak TK dan SD bisa memakai game yang sama.</p>
<h2>Cara main</h2>
<ol class="list"><li>Buka game lewat tombol Main sekarang, tanpa daftar dan tanpa pasang aplikasi.</li><li>Pilih jenjang TK atau SD.</li><li>Ikuti petunjuk di layar dan pilih atau susun jawaban.</li><li>Kumpulkan sampai 3 bintang, lalu coba game lain.</li></ol>
<h2>Game lain di kategori ${esc(k.nama)}</h2>
${kartuList(mirip)}
<p><a href="${urlKat(g.cat)}">Lihat semua game ${esc(kecil(k.nama))}</a></p>`;
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: g.title,
      description: titikAkhir(g.desc),
      url: urlGame(g),
      inLanguage: 'id',
      genre: ['Edukasi', k.nama],
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web browser',
      playMode: 'SinglePlayer',
      isAccessibleForFree: true,
      audience: { '@type': 'PeopleAudience', suggestedMinAge: 4, suggestedMaxAge: 12 },
      isPartOf: { '@type': 'WebSite', name: 'Taman Ilmu', url: BASE },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR', url: urlMain(g) },
      author: { '@type': 'Person', name: 'Brian Arfi' },
    },
    crumbLd([['Taman Ilmu', BASE], [k.nama, urlKat(g.cat)], [g.title, urlGame(g)]]),
  ];
  const dir = path.join(root, 'game', g.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), halaman({ judul, deskripsi, kanon: urlGame(g), bodi, ld }));
}

function tulisKategori(key) {
  const k = KAT[key];
  const daftar = games.filter((g) => g.cat === key);
  const judul = `${daftar.length} game ${k.nama} untuk anak TK dan SD | Taman Ilmu`;
  const deskripsi = `${k.intro} Ada ${daftar.length} game gratis, main langsung di browser.`;
  const bodi = `<nav class="crumb" aria-label="Navigasi"><a href="${APP}">Taman Ilmu</a> / ${esc(k.nama)}</nav>
<h1>Game ${esc(k.nama)} untuk anak TK dan SD</h1>
<p>${esc(k.intro)} Ada ${daftar.length} game di kategori ini, semuanya gratis dan bisa dimainkan langsung di browser.</p>
<p><a class="btn" href="${APP}">Buka Taman Ilmu</a></p>
<h2>Daftar game ${esc(kecil(k.nama))}</h2>
${kartuList(daftar)}
<h2>Kategori lain</h2>
<ul class="list">${Object.keys(KAT).filter((x) => x !== key).map((x) => `<li><a href="${urlKat(x)}">${esc(KAT[x].nama)}</a></li>`).join('')}</ul>`;
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `Game ${k.nama} untuk anak TK dan SD`,
      description: k.intro,
      url: urlKat(key),
      inLanguage: 'id',
      isPartOf: { '@type': 'WebSite', name: 'Taman Ilmu', url: BASE },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: daftar.length,
        itemListElement: daftar.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: urlGame(g) })),
      },
    },
    crumbLd([['Taman Ilmu', BASE], [k.nama, urlKat(key)]]),
  ];
  const dir = path.join(root, 'kategori', k.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), halaman({ judul, deskripsi, kanon: urlKat(key), bodi, ld }));
}

// bersihkan keluaran lama supaya game yang disembunyikan tidak tersisa
fs.rmSync(path.join(root, 'game'), { recursive: true, force: true });
fs.rmSync(path.join(root, 'kategori'), { recursive: true, force: true });
games.forEach(tulisGame);
Object.keys(KAT).forEach(tulisKategori);

const urls = [BASE + 'guru/', ...Object.keys(KAT).map(urlKat), ...games.map(urlGame)]; // guru/ ditulis tangan, bukan hasil generator
fs.writeFileSync(path.join(root, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url>\n    <loc>${u}</loc>\n  </url>`).join('\n') + `\n</urlset>\n`);

console.log(`game: ${games.length}, kategori: ${Object.keys(KAT).length}, url sitemap: ${urls.length}`);
const per = {}; games.forEach((g) => { per[g.cat] = (per[g.cat] || 0) + 1; });
console.log('per kategori:', JSON.stringify(per));
