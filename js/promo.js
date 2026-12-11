/* Taman Ilmu: banner promosi di atas beranda + halaman kelas #/kelas.
   Daftar banner dari TI_CONFIG.PROMOS, berputar tiap hari. Banner bisa ditutup,
   tutup berlaku sampai besok. Tayang dan klik tercatat di TI.Stats. */
(function () {
  'use strict';
  const TI = window.TI;
  const CFG = window.TI_CONFIG || {};

  function today() {
    return TI.Progression ? TI.Progression.dayKey()
      : new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  }
  function promos() {
    const list = Array.isArray(CFG.PROMOS) ? CFG.PROMOS.filter((p) => p && p.id && p.title) : [];
    return list;
  }
  function pick() {
    const list = promos();
    if (!list.length) return null;
    const dk = today();
    const off = (TI.state.promoOff = TI.state.promoOff || {});
    const open = list.filter((p) => off[p.id] !== dk);
    if (!open.length) return null;
    const n = Math.floor(new Date(dk + 'T00:00:00Z').getTime() / 86400000);
    return open[((n % open.length) + open.length) % open.length];
  }

  function banner() {
    const p = pick();
    if (!p) return null;
    const external = /^https?:/i.test(p.url || '');
    const go = TI.h('a', {
      class: 'ti-btn promo-go', href: p.url || '#/kelas',
      ...(external ? { target: '_blank', rel: 'noopener' } : {}),
      onclick: () => { TI.sfx('tap'); if (TI.Stats) TI.Stats.track('promo_click', { id: p.id }); },
    }, p.cta || 'Lihat');
    const el = TI.h('div', { class: 'promo-banner pop-in', role: 'complementary', 'aria-label': 'Promosi: ' + p.title },
      TI.h('span', { class: 'promo-icon', 'aria-hidden': 'true' }, p.icon || '📣'),
      TI.h('div', { class: 'promo-body' },
        TI.h('b', null, p.title),
        TI.h('span', { class: 'promo-txt' }, p.text || '')),
      go,
      TI.h('button', { type: 'button', class: 'promo-x', 'aria-label': 'Tutup promosi',
        onclick: () => {
          TI.sfx('tap');
          (TI.state.promoOff = TI.state.promoOff || {})[p.id] = today();
          if (TI.save) TI.save();
          el.remove();
        } }, '✕'));
    if (TI.Stats) TI.Stats.track('promo_view', { id: p.id });
    if (TI.Stats && p.url === '#/kelas') TI.Stats.lihatAjakan(el, 'banner');
    return el;
  }

  // ---------- halaman kelas: jualan kelas bikin game untuk anak ----------
  function kelasScreen() {
    // Waitlist: hanya data ORANG TUA, di balik gerbang hitung dewasa. Tidak ada harga di sini.
    const waitlistBox = TI.h('div', { class: 'kelas-wl' });
    const srcParam = (() => {
      try {
        const q = (new URLSearchParams(location.search).get('src') || '').toLowerCase();
        if (q && /^[a-z0-9_-]{1,30}$/.test(q) && !localStorage.getItem('tamanIlmu.src')) localStorage.setItem('tamanIlmu.src', q);
        return localStorage.getItem('tamanIlmu.src') || '';
      } catch (e) { return ''; }
    })();
    function tampilGerbang() {
      const a = 6 + Math.floor(Math.random() * 4), b = 7 + Math.floor(Math.random() * 3);
      const inp = TI.h('input', { type: 'number', inputmode: 'numeric', class: 'wl-input', 'aria-label': 'Jawaban' });
      const salah = TI.h('p', { class: 'wl-err', role: 'alert' }, '');
      const form = TI.h('form', { class: 'wl-form', onsubmit: (e) => {
        e.preventDefault();
        if (Number(inp.value) === a * b) { if (TI.Stats) TI.Stats.corong('gate_pass'); tampilForm(); }
        else { salah.textContent = 'Belum tepat, coba lagi ya.'; inp.value = ''; }
      } },
        TI.h('p', { class: 'wl-label' }, 'Khusus orang tua. Berapa ' + a + ' × ' + b + '?'), inp, salah,
        TI.h('button', { type: 'submit', class: 'ti-btn' }, 'Lanjut'));
      waitlistBox.replaceChildren(form); inp.focus();
    }
    function tampilForm() {
      const nama = TI.h('input', { type: 'text', class: 'wl-input', maxlength: '60', autocomplete: 'name', required: 'required', 'aria-label': 'Nama orang tua' });
      const kontak = TI.h('input', { type: 'text', class: 'wl-input', maxlength: '80', autocomplete: 'tel', required: 'required', placeholder: 'No. WA atau email', 'aria-label': 'WhatsApp atau email' });
      const usia = TI.h('select', { class: 'wl-input', 'aria-label': 'Usia anak' },
        ...[7, 8, 9, 10, 11, 12, 6, 5, 4].map((n) => TI.h('option', { value: String(n) }, n + ' tahun')));
      const setuju = TI.h('input', { type: 'checkbox', id: 'wl-setuju' });
      const pesan = TI.h('p', { class: 'wl-err', role: 'alert' }, '');
      const kirim = TI.h('button', { type: 'submit', class: 'ti-btn' }, 'Masuk Daftar Tunggu');
      const form = TI.h('form', { class: 'wl-form', onsubmit: async (e) => {
        e.preventDefault();
        pesan.textContent = '';
        if (!setuju.checked) { pesan.textContent = 'Centang persetujuan dulu ya.'; return; }
        if (location.protocol === 'file:' || !CFG.BOARD_URL) { pesan.textContent = 'Pendaftaran hanya bisa dari situs resmi.'; return; }
        kirim.disabled = true;
        try {
          // text/plain = permintaan "simple", tanpa preflight. Jawaban OPTIONS server tidak membawa header CORS,
          // jadi dengan application/json browser memblokir POST dan tidak ada pendaftaran yang sampai.
          const r = await fetch(CFG.BOARD_URL + '/waitlist', { method: 'POST', headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ nama: nama.value, kontak: kontak.value, usia: Number(usia.value), setuju: true, src: srcParam }),
            signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
          const j = await r.json();
          if (!j.ok) {
            // Server saat ini menolak semua email (titiknya ikut dibuang saat validasi): beri jalan keluar yang jelas.
            pesan.textContent = r.status === 400 && kontak.value.includes('@') ? 'Maaf, di sini belum bisa pakai email. Isi nomor WhatsApp dulu ya.' : (j.error || 'Gagal mendaftar, coba lagi.');
            kirim.disabled = false; return;
          }
          if (TI.Stats) { TI.Stats.track('promo_click', { id: 'kelas-waitlist' }); TI.Stats.corong('submit_ok'); }
          waitlistBox.replaceChildren(TI.h('p', { class: 'wl-ok', role: 'status' },
            j.sudah_terdaftar ? 'Kamu sudah terdaftar. Kami kabari begitu jadwal dan biaya siap.' : 'Terima kasih! Kamu masuk daftar tunggu. Kami kabari begitu jadwal dan biaya siap. Tidak ada tagihan sekarang.'));
        } catch (err) { pesan.textContent = 'Koneksi bermasalah, coba lagi.'; kirim.disabled = false; }
      } },
        TI.h('label', { class: 'wl-label' }, 'Nama Ayah/Bunda', nama),
        TI.h('label', { class: 'wl-label' }, 'WhatsApp atau email', kontak),
        TI.h('label', { class: 'wl-label' }, 'Usia anak', usia),
        TI.h('label', { class: 'wl-check' }, setuju, TI.h('span', null, ' Saya orang tua/wali dan setuju dihubungi tentang kelas ini lewat WhatsApp atau email. Data hanya untuk itu dan bisa dihapus kapan saja. ', TI.h('a', { href: 'privasi.html', target: '_blank', rel: 'noopener' }, 'Baca kebijakan privasi'))),
        pesan, kirim);
      waitlistBox.replaceChildren(form); nama.focus();
      if (TI.Stats) TI.Stats.corong('form_view');
    }
    const daftar = TI.h('button', { type: 'button', class: 'ti-btn kelas-cta', onclick: () => {
      TI.sfx('tap');
      if (TI.Stats) TI.Stats.track('promo_click', { id: 'kelas-daftar' });
      daftar.remove(); // supaya tidak ada dua tombol bernama sama, dan form yang sudah diisi tidak ter-reset
      tampilGerbang();
    } }, 'Masuk Daftar Tunggu');
    return TI.page('Bikin Game Sendiri!', 'Kelas online untuk anak: dari main game jadi bikin game.',
      TI.h('div', { class: 'kelas-hero pop-in' },
        TI.h('span', { class: 'kelas-icon', 'aria-hidden': 'true' }, '🎮'),
        TI.h('p', { class: 'kelas-lead' }, 'Anak suka main Taman Ilmu? Di kelas ini anak belajar bikin aplikasi gamenya sendiri, langkah demi langkah, sampai bisa dimainkan dan dipamerkan ke teman.'),
        TI.h('ul', { class: 'kelas-list' },
          TI.h('li', null, '🧩 Mulai dari nol, tanpa pengalaman coding.'),
          TI.h('li', null, '🕌 Proyek pertamanya game edukasi Islami.'),
          TI.h('li', null, '🏠 Orang tua bisa mendampingi dari rumah.'),
          TI.h('li', null, '🏅 Pulang bawa game jadi karya sendiri.')),
        daftar, waitlistBox,
        TI.h('p', { class: 'kelas-note' }, 'Untuk anak 7 sampai 12 tahun. Jadwal dan biaya menyusul. Daftar tunggu gratis, tidak ada tagihan.')));
  }

  TI.Promo = { banner };
  TI.VIEWS = TI.VIEWS || {};
  TI.VIEWS.kelas = kelasScreen;
})();
