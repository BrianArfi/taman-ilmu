// Uji halaman Untuk Guru: toggle proyektor, tombol Salin, tautan dari #/orangtua, kelas proyektor di aplikasi.
// Pakai: node tools/guru.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'C:/Users/Brian/asb-app-src/node_modules/playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const guru = pathToFileURL(path.join(root, 'guru', 'index.html')).href;
const app = pathToFileURL(path.join(root, 'index.html')).href;

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, permissions: ['clipboard-read', 'clipboard-write'] });
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const hasil = [];
const check = (n, ok, extra = '') => { hasil.push(ok); console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? '  ' + extra : ''}`); };

const html = fs.readFileSync(path.join(root, 'guru', 'index.html'), 'utf8');
check('tanpa em-dash di halaman guru', !/[\u2014\u2013]/.test(html));
check('tanpa harga atau klaim ustadz', !/Rp\s?\d|checkout|diperiksa ustadz|ustadz/i.test(html.replace(/materi keislaman masih dalam proses ditinjau/gi, '').replace(/Materi keislaman[^<]*ditinjau/g, '')));

await page.goto(guru);
check('judul H1', (await page.locator('h1').innerText()) === 'Untuk Guru');
const fs0 = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
await page.click('#tombol-proyektor');
const fs1 = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
check('toggle proyektor membesarkan huruf', fs1 > fs0 && await page.evaluate(() => document.documentElement.classList.contains('proyektor')), `(${fs0} -> ${fs1})`);
check('elemen kecil tersembunyi di proyektor', !(await page.locator('footer').isVisible()));
await page.click('#tombol-proyektor');
check('toggle mati kembali', !(await page.evaluate(() => document.documentElement.classList.contains('proyektor'))));
await page.goto(guru + '?proyektor=1');
check('?proyektor=1 menyalakan mode', await page.evaluate(() => document.documentElement.classList.contains('proyektor')));
await page.goto(guru);
const tombol = await page.locator('.salin').count();
check('3 tombol Salin', tombol === 3);
for (let i = 0; i < 3; i++) {
  await page.locator('.salin').nth(i).click();
  const klip = await page.evaluate(() => navigator.clipboard.readText());
  check(`Salin ${i + 1} berisi tautan ?src=guru`, klip.includes('https://brianarfi.com/taman-ilmu/?src=guru') && /gratis/i.test(klip) && /tanpa iklan/i.test(klip));
}
check('status salin tampil', /disalin/.test(await page.locator('#status-salin').innerText()));

await page.goto(app + '?proyektor=1');
await page.waitForSelector('.grid');
check('aplikasi menerima kelas proyektor', await page.evaluate(() => document.documentElement.classList.contains('proyektor')));
await page.goto(app + '#/orangtua');
await page.waitForSelector('.ortu-list');
check('tautan guru ada di halaman orang tua', (await page.locator('a[href="guru/"]').count()) === 1);
check('tanpa error JS', errors.length === 0, errors.join('|'));
await browser.close();
console.log(`\n${hasil.filter(Boolean).length}/${hasil.length} lolos`);
process.exit(hasil.every(Boolean) ? 0 : 1);
