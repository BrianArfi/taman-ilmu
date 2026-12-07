/* Taman Ilmu: statistik pemakaian + dashboard #/statistik.
   Lokal dulu: semua angka tersimpan di browser (tamanIlmu.stats.v1) dan dashboard
   jalan offline penuh. Kalau STATS_ON dan online, ringkasan anonim dikirim ke
   BOARD_URL + '/stats' (best-effort, gagal diam saja; mode no-cors + body
   text/plain). Kirim dan angka global (GET /stats/summary) hanya dicoba
   kalau STATS_UP true; selama false tidak ada fetch sama sekali.
   Tidak ada data pribadi: hanya ID acak pemain,
   ID game, dan angka. file:// tidak pernah fetch. */
(function () {
  'use strict';
  const TI = window.TI;
  const CFG = window.TI_CONFIG || {};
  const STORE = 'tamanIlmu.stats.v1';

  function blank() {
    return { v: 1, firstSeen: null, visits: 0, days: {}, plays: 0, finishes: 0, starsSum: 0,
      shares: 0, challenges: 0, cards: 0, boardViews: 0,
      promoViews: {}, promoClicks: {}, perGame: {} };
  }
  let S = blank();
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (raw && raw.v === 1) { S = Object.assign(blank(), raw); }
  } catch (e) { S = blank(); }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* mode privat */ } }

  const dayKey = () => (TI.Progression ? TI.Progression.dayKey()
    : new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10));
  const online = () => location.protocol !== 'file:' && CFG.STATS_ON !== false && CFG.STATS_UP === true && !!CFG.BOARD_URL;
  // Kanal asal tautan (?src=label): ditangkap sekali saat halaman dimuat, src pertama menang.
  // Kunci sama dengan waitlist di promo.js.
  const SRC_KEY = 'tamanIlmu.src';
  const SRC_RE = /^[a-z0-9_-]{1,30}$/;
  function captureSrc() {
    try {
      const have = localStorage.getItem(SRC_KEY);
      if (have) return have;
      const q = (new URLSearchParams(location.search).get('src') || '').toLowerCase();
      if (SRC_RE.test(q)) { localStorage.setItem(SRC_KEY, q); return q; }
    } catch (e) { /* mode privat */ }
    return '';
  }
  const mySrc = captureSrc();
  const me = () => (TI.state.profile && TI.state.profile.playerId) || '';

  function gstat(gid) {
    return (S.perGame[gid] = S.perGame[gid] || { s: 0, f: 0, b: 0 });
  }

  // Kirim ringkasan anonim (debounce 5 detik, fire-and-forget).
  let upTimer = 0;
  function scheduleUpload() {
    if (!online()) return;
    if (upTimer) return;
    upTimer = setTimeout(() => {
      upTimer = 0;
      try {
        const body = {
          player_id: me(), week_key: TI.Progression ? TI.Progression.weekKey() : null,
          visits: S.visits, days_active: Object.keys(S.days).length,
          plays: S.plays, finishes: S.finishes, stars: S.starsSum,
          shares: S.shares, challenges: S.challenges, cards: S.cards,
          per_game: S.perGame, client_time: Date.now(),
        };
        if (mySrc) body.src = mySrc;
        fetch(CFG.BOARD_URL + '/stats', { method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body),
          signal: AbortSignal.timeout(6000) }).catch(() => {});
      } catch (e) { /* statistik gagal tidak boleh mengganggu main */ }
    }, 5000);
  }

  // Event per game ke server (best-effort, langsung, tanpa antre).
  function kirimEvent(gid, kind, stars) {
    if (!online() || !gid) return;
    try {
      fetch(CFG.BOARD_URL + '/stats/event', {
        method: 'POST', mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ player_id: me(), gid, kind, stars: stars || 0 }),
        signal: AbortSignal.timeout(6000),
      }).catch(() => {});
    } catch (e) { /* statistik gagal tidak boleh mengganggu main */ }
  }

  // Corong kelas: hitungan anonim tanpa kode pemain, maksimal sekali per perangkat per hari.
  function corong(event, tempat) {
    if (!online()) return;
    try {
      const k = event + ':' + (tempat || ''), dk = dayKey();
      S.corong = S.corong || {};
      if (S.corong[k] === dk) return;
      S.corong[k] = dk;
      save();
      const body = { event, tempat: tempat || '' };
      if (mySrc) body.src = mySrc;
      fetch(CFG.BOARD_URL + '/stats/corong', {
        method: 'POST', mode: 'no-cors', keepalive: true,
        headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body),
      }).catch(() => {});
    } catch (e) { /* statistik gagal tidak boleh mengganggu main */ }
  }
  // Ajakan kelas dihitung setelah benar-benar masuk layar.
  function lihatAjakan(el, tempat) {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => {
      if (es.some((x) => x.isIntersecting)) { io.disconnect(); corong('promo_view', tempat); }
    }, { threshold: 0.6 });
    io.observe(el);
  }

  function track(name, d) {
    d = d || {};
    try {
      const dk = dayKey();
      if (!S.firstSeen) S.firstSeen = dk;
      switch (name) {
        case 'home':
          S.visits++;
          S.days[dk] = (S.days[dk] || 0) + 1;
          break;
        case 'game_start': {
          S.plays++;
          const g = gstat(d.gid);
          g.s++;
          kirimEvent(d.gid, 'play', 0);
          break;
        }
        case 'game_finish': {
          S.finishes++;
          S.starsSum += d.stars || 0;
          const g = gstat(d.gid);
          g.f++;
          if ((d.stars || 0) > (g.b || 0)) g.b = d.stars;
          kirimEvent(d.gid, 'finish', d.stars || 0);
          break;
        }
        case 'share': S.shares++; break;
        case 'challenge': S.challenges++; break;
        case 'card': S.cards++; break;
        case 'board_view': S.boardViews++; break;
        case 'promo_view': S.promoViews[d.id] = (S.promoViews[d.id] || 0) + 1; break;
        case 'promo_click': S.promoClicks[d.id] = (S.promoClicks[d.id] || 0) + 1; break;
        default: return;
      }
      // Batasi memori: hari lebih dari 60 dibuang yang lama.
      const keys = Object.keys(S.days).sort();
      if (keys.length > 60) for (const k of keys.slice(0, keys.length - 60)) delete S.days[k];
      save();
      if (name === 'game_finish' || name === 'share' || name === 'home') scheduleUpload();
    } catch (e) { /* statistik gagal diam saja */ }
  }

  function summary() {
    const days = Object.keys(S.days).sort();
    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const dk = new Date(Date.now() + 7 * 3600 * 1000 - i * 86400000).toISOString().slice(0, 10);
      last7.push({ day: dk.slice(5), n: S.days[dk] || 0 });
    }
    const top = Object.entries(S.perGame)
      .map(([gid, g]) => ({ gid, s: g.s, f: g.f, b: g.b }))
      .sort((a, b) => b.s - a.s).slice(0, 5);
    const byCat = {};
    for (const [gid, g] of Object.entries(S.perGame)) {
      const game = TI.games.find((x) => x.id === gid);
      const c = game ? game.cat : '?';
      byCat[c] = byCat[c] || { s: 0, f: 0 };
      byCat[c].s += g.s; byCat[c].f += g.f;
    }
    const lvl = TI.state.level === 'sd' ? 'sd' : 'tk';
    const st = TI.state.stars || {};
    const best = (TI.games || []).map((g) => ((st[g.id] || {})[lvl] || 0)).filter((s) => s > 0);
    const lvlDone = best.length, lvlTotal = (TI.games || []).length;
    const lvlAvg = best.length ? (best.reduce((a, b) => a + b, 0) / best.length).toFixed(1) : '0';
    let full3 = 0;
    for (const g of (TI.games || [])) { const r = st[g.id] || {}; if (r.tk === 3) full3++; if (r.sd === 3) full3++; }
    let pv = 0, pc = 0;
    for (const k in S.promoViews) pv += S.promoViews[k];
    for (const k in S.promoClicks) pc += S.promoClicks[k];
    return {
      visits: S.visits, daysActive: days.length, plays: S.plays, finishes: S.finishes,
      finishRate: S.plays ? Math.round((100 * S.finishes) / S.plays) : 0,
      avgStars: S.finishes ? (S.starsSum / S.finishes).toFixed(1) : '0',
      shares: S.shares, challenges: S.challenges, cards: S.cards,
      boardViews: S.boardViews, full3,
      firstSeen: S.firstSeen, last7, top, byCat, promoViews: pv, promoClicks: pc,
      promoCTR: pv ? Math.round((100 * pc) / pv) : 0,
      lvlDone, lvlTotal, lvlAvg,
    };
  }

  // Top game server (cache per jendela; offline = cache atau null).
  const POP_STORE = 'tamanIlmu.populer.';
  async function fetchPopuler(window) {
    window = window === 'day' || window === 'all' ? window : 'week';
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(POP_STORE + window) || 'null'); } catch (e) { cached = null; }
    if (!online()) return cached;
    try {
      const r = await fetch(CFG.BOARD_URL + '/stats/populer?window=' + window, { signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const g = await r.json();
      const out = { window, key: g.key || '', games: (g.games || []).slice(0, 10), at: Date.now() };
      try { localStorage.setItem(POP_STORE + window, JSON.stringify(out)); } catch (e) { /* abaikan */ }
      return out;
    } catch (e) { return cached; }
  }

  // Ringkasan global server (null bila offline/gagal); dipakai dasbor + ortu.
  async function fetchRingkasan() {
    if (!online()) return null;
    try {
      const r = await fetch(CFG.BOARD_URL + '/stats/summary', { signal: AbortSignal.timeout(6000) });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }

  // ---------- dashboard #/statistik (milik perangkat ini + global kalau ada server) ----------
  async function fetchGlobal(host) {
    if (!CFG.STATS_UP) {
      host.replaceChildren(TI.h('p', { class: 'board-note' }, 'Server statistik belum dipasang. Minta admin menyalakannya.'));
      return;
    }
    if (!online()) {
      host.replaceChildren(TI.h('p', { class: 'board-note' }, 'Data global butuh internet dan server statistik.'));
      return;
    }
    try {
      const g = await fetchRingkasan();
      if (!g) throw new Error('HTTP kosong');
      host.replaceChildren(TI.h('div', { class: 'stat-grid' },
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(g.visitors ?? '-')), TI.h('span', null, 'Anak main (global)')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(g.plays ?? '-')), TI.h('span', null, 'Total main (global)')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(g.finishes ?? '-')), TI.h('span', null, 'Selesai (global)')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(g.shares ?? '-')), TI.h('span', null, 'Dibagikan (global)'))));
      fetchPopuler('week').then((pop) => {
        if (!pop || !pop.games || !pop.games.length) return;
        const top = pop.games.slice(0, 3).map((p, i) => {
          const gm = (TI.games || []).find((x) => x.id === p.gid);
          return (i + 1) + '. ' + (gm ? gm.title : p.gid) + ' (' + p.plays + ' main)';
        }).join(', ');
        host.append(TI.h('p', { class: 'board-note' }, 'Terpopuler pekan ini: ' + top));
      }).catch(() => {});
    } catch (e) {
      host.replaceChildren(TI.h('p', { class: 'board-note' }, 'Server statistik belum menjawab. Coba lagi nanti.'));
    }
  }

  // Satu ketuk: salin isi tamanIlmu.stats.v1 ke clipboard untuk ditempel ke Brian.
  function salinStats(ev) {
    const btn = ev.currentTarget;
    const txt = localStorage.getItem(STORE) || '{}';
    const done = (ok) => {
      btn.textContent = ok ? 'Tersalin! Tempel ke Brian ya.' : 'Gagal menyalin, coba lagi.';
      try { TI.sfx(ok ? 'benar' : 'salah'); } catch (e) { /* abaikan */ }
      setTimeout(() => { btn.textContent = 'Salin data statistik'; }, 2500);
    };
    const viaClip = () => new Promise((res) => {
      if (!navigator.clipboard || !navigator.clipboard.writeText) return res(false);
      let s = false;
      const t = setTimeout(() => { if (!s) { s = true; res(false); } }, 1500);
      navigator.clipboard.writeText(txt).then(
        () => { if (!s) { s = true; clearTimeout(t); res(true); } },
        () => { if (!s) { s = true; clearTimeout(t); res(false); } });
    });
    const viaTeks = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.append(ta); ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch (e) { return false; }
    };
    viaClip().then((ok) => done(ok || viaTeks()));
  }

  // Rekap pekanan: nilai game islam (NILAI) + judul game lain yang selesai minggu ini.
  function rekapPekan() {
    const wg = (TI.state.weekly && TI.state.weekly.games) || {};
    const labels = [];
    for (const g of (TI.games || [])) {
      if (!(wg[g.id] > 0)) continue;
      labels.push((TI.NILAI && TI.NILAI[g.id]) || g.title);
    }
    const teks = !labels.length ? 'belum ada game selesai minggu ini'
      : labels.slice(0, 3).join(', ') + (labels.length > 3 ? ' dan ' + (labels.length - 3) + ' lainnya' : '');
    return TI.h('p', { class: 'stat-pekan' }, TI.h('b', null, 'Pekan ini: '), teks);
  }
  function render() {
    const m = summary();
    const byId = (id) => TI.games.find((g) => g.id === id);
    const lvl = TI.state.level === 'sd' ? 'sd' : 'tk';
    const nama = (TI.state.profile && TI.state.profile.nama) || 'Anak';
    const stars = TI.state.stars || {};
    const selesai = (gid) => ((stars[gid] || {})[lvl] || 0) > 0;
    const barisKat = Object.keys(TI.CATS).map((c) => {
      const list = TI.games.filter((g) => g.cat === c);
      const d = list.filter((g) => selesai(g.id)).length;
      const p = list.length ? Math.round((100 * d) / list.length) : 0;
      return TI.h('div', { class: 'stat-barow' },
        TI.h('span', { class: 'stat-barlabel' }, TI.CATS[c].icon + ' ' + TI.CATS[c].label),
        TI.h('span', { class: 'stat-barnum' }, d + '/' + list.length),
        TI.h('div', { class: 'stat-track', role: 'progressbar', 'aria-label': TI.CATS[c].label + ' ' + d + ' dari ' + list.length, 'aria-valuenow': String(d), 'aria-valuemax': String(list.length) },
          TI.h('i', { class: 'stat-fill', style: 'width:' + p + '%;background:' + TI.CATS[c].color })));
    });
    const jumat = new Date(Date.now() + 7 * 3600 * 1000).getUTCDay() === 5;
    const app = TI.page('Laporan Anak', 'Kemajuan ' + nama + ' · ' + lvl.toUpperCase() + (m.firstSeen ? ', main sejak ' + m.firstSeen : ''),
      TI.h('div', { class: 'stat-hero pop-in' },
        TI.h('b', { class: 'stat-besar' }, m.lvlDone + ' / ' + m.lvlTotal),
        TI.h('span', { class: 'stat-herosub' }, 'game selesai di jenjang ' + lvl.toUpperCase()),
        TI.h('span', { class: 'stat-herosub' }, '★' + m.lvlAvg + ' rata-rata · ' + m.daysActive + ' hari aktif')),
      (TI.PWA && !TI.PWA.mandiri()) ? TI.h('div', { class: 'pwa-banner pop-in' },
        TI.h('span', { class: 'pwa-txt' }, '📲 Pasang biar progres anak kesimpan di HP ini.'),
        TI.h('button', { type: 'button', class: 'ti-btn pwa-go', 'data-pwa': 'pasang', hidden: true, onclick: () => { TI.sfx('tap'); TI.PWA.pasang(); } }, 'Pasang'),
        TI.Share ? TI.h('button', { type: 'button', class: 'ti-btn is-ghost pwa-panduan', onclick: () => { TI.sfx('tap'); TI.Share.panduanPasang(); } }, '📖 Panduan') : null) : null,
      TI.h('div', { class: 'stat-bars' }, barisKat),
      rekapPekan(),
      TI.h('p', null, TI.Share ? TI.h('button', { type: 'button', class: 'ti-btn', onclick: () => { TI.sfx('tap'); TI.Share.laporan(); } }, 'Bagikan laporan ke pasangan') : null),
      TI.h('p', { class: 'board-note' }, 'Tanpa iklan, bisa offline, tanpa akun. ', TI.h('a', { href: '#/orangtua', onclick: () => TI.sfx('tap') }, 'Kenapa aman untuk anak?')),
      TI.h('h3', { class: 'stat-h' }, 'Aktif 7 hari terakhir'),
      TI.h('div', { class: 'stat-week' }, m.last7.map((d) =>
        TI.h('span', { class: 'stat-day' + (d.n ? ' is-on' : ''), title: d.day + ': ' + d.n + ' kunjungan' }, d.day.slice(3)))),
      TI.h('p', null, TI.Share ? TI.h('button', { type: 'button', class: 'ti-btn' + (jumat ? '' : ' is-ghost'), onclick: () => { TI.sfx('tap'); TI.Share.laporanMingguan(); } }, jumat ? 'Jumat: bagikan ringkasan mingguan' : 'Bagikan ringkasan mingguan') : null),
      jumat ? TI.h('p', { class: 'stat-jumat' }, 'Hari ini Jumat, waktunya rekap seminggu main!') : null,
      TI.h('p', null, TI.Share ? TI.h('button', { type: 'button', class: 'ti-btn is-ghost', onclick: () => { TI.sfx('tap'); TI.Share.ingatkanJumat(); } }, '🔔 Kirim pengingat ke WA-ku') : null),
      jumat && TI.Share ? TI.h('p', null, TI.h('button', { type: 'button', class: 'ti-btn is-ghost', onclick: () => { TI.sfx('tap'); TI.Share.jumatCard(); } }, '🖼️ Kartu Jumat')) : null,
      TI.h('h3', { class: 'stat-h' }, 'Tantangan Kelas (untuk guru)'),
      TI.h('div', { class: 'stat-kelas' }, ['hijaiyah', 'wudhu', 'shalat'].map((gid) => {
        const g = byId(gid);
        if (!g || !TI.Share) return null;
        const best = ((TI.state.stars[gid] || {})[lvl]) || 0;
        return TI.h('button', { type: 'button', class: 'ti-btn is-ghost', onclick: () => { TI.sfx('tap'); TI.Share.tantangKelas(g, best); } }, '⚔️ ' + g.icon + ' ' + g.title);
      })),
      TI.h('p', null, TI.Share ? TI.h('button', { type: 'button', class: 'ti-btn', onclick: () => { TI.sfx('tap'); TI.Share.laporanTPA(); } }, 'Bagikan laporan TPA ke grup') : null),
      TI.h('h3', { class: 'stat-h' }, 'Game paling sering dimainkan'),
      m.top.length ? TI.h('ol', { class: 'stat-top' }, m.top.map((t) => {
        const g = byId(t.gid);
        return TI.h('li', null, (g ? g.icon + ' ' + g.title : t.gid) + ' (' + t.s + ' main, ★' + t.b + ')');
      })) : TI.h('p', { class: 'board-note' }, 'Belum ada. Main dulu yuk.'),
      TI.h('h3', { class: 'stat-h' }, 'Untuk pengembang'),
      TI.h('div', { class: 'stat-grid' },
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(m.visits)), TI.h('span', null, 'Kunjungan')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(m.daysActive)), TI.h('span', null, 'Hari aktif')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(m.plays)), TI.h('span', null, 'Game dimainkan')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(m.finishes)), TI.h('span', null, 'Game selesai')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, m.finishRate + '%'), TI.h('span', null, 'Tingkat selesai')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, '★ ' + m.avgStars), TI.h('span', null, 'Rata-rata bintang')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(m.shares)), TI.h('span', null, 'Bagikan')),
        TI.h('div', { class: 'stat-card' }, TI.h('b', null, String(m.full3)), TI.h('span', null, 'Bintang 3 penuh'))),
      TI.h('h3', { class: 'stat-h' }, 'Banner promosi'),
      TI.h('p', { class: 'board-note' }, 'Dilihat ' + m.promoViews + ' kali, diklik ' + m.promoClicks + ' kali (' + m.promoCTR + '%).'),
      TI.h('h3', { class: 'stat-h' }, 'Kirim data ke Brian'),
      TI.h('p', { class: 'board-note' }, 'Data ini dipakai untuk memilih game yang diperbaiki duluan. Salin, lalu tempel di chat.'),
      TI.h('p', null, TI.h('button', { type: 'button', class: 'ti-btn', onclick: salinStats }, 'Salin data statistik')),
      TI.h('h3', { class: 'stat-h' }, 'Seluruh pemain'),
      TI.h('div', { class: 'stat-global', id: 'stat-global' }, TI.h('p', { class: 'board-note' }, 'Mengambil data global...')));
    fetchGlobal(app.querySelector('#stat-global'));
    try { if (TI.PWA) TI.PWA.paint(); } catch (e) { /* abaikan */ }
    return app;
  }

  TI.Stats = { track, summary, fetchPopuler, fetchRingkasan, corong, lihatAjakan };
  TI.VIEWS = TI.VIEWS || {};
  TI.VIEWS.statistik = render;
})();
