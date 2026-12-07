/* Taman Ilmu: halaman #/orangtua. Pojok kepercayaan untuk orang tua:
   tanpa iklan, main offline, tanpa data pribadi, suara Indonesia. */
(function () {
  'use strict';
  const TI = window.TI;

  // Satu sumber: dipakai layar + teks forward (anti basi).
  const POIN = [
    '🚫 Tanpa iklan. Tidak ada iklan pihak ketiga, anak tidak akan kepencet iklan.',
    '📴 Main offline. Semua game jalan tanpa internet, cuma papan juara yang butuh internet.',
    '🔒 Anak tanpa akun dan tanpa nama asli, nama di papan cuma panggilan. Tidak ada pelacak pihak ketiga.',
    '🔊 Suara Bahasa Indonesia. Semua soal dibacakan, cocok untuk anak yang belum lancar membaca.',
    '🕌 Ramah keluarga. Tanpa gambar wajah, tanpa musik, hanya efek suara pendek.',
  ];
  TI.OrtuPoin = POIN;

  function ortuScreen() {
    if (TI.Stats) TI.Stats.track('promo_view', { id: 'orangtua' });
    const total = TI.games ? TI.games.length : 100;
    const ajak = TI.h('button', { type: 'button', class: 'ti-btn ortu-cta', onclick: () => {
      TI.sfx('tap');
      if (TI.Stats) TI.Stats.track('promo_click', { id: 'orangtua-ajak' });
      if (TI.Share) TI.Share.invite();
    } }, '📣 Ajak Keluarga Main');
    const ajakOrtu = TI.h('button', { type: 'button', class: 'ti-btn is-ghost ortu-cta', onclick: () => {
      TI.sfx('tap');
      if (TI.Stats) TI.Stats.track('promo_click', { id: 'orangtua-wa-ortu' });
      if (TI.Share) TI.Share.inviteOrtu();
    } }, 'Bagikan ke grup WA');
    const salin = TI.h('button', { type: 'button', class: 'ti-btn is-ghost ortu-cta', onclick: () => {
      TI.sfx('tap');
      if (TI.Stats) TI.Stats.track('promo_click', { id: 'orangtua-salin' });
      if (TI.Share) TI.Share.infoOrtu();
    } }, 'Salin info buat grup WA');
    const jumat = TI.h('button', { type: 'button', class: 'ti-btn is-ghost ortu-cta', onclick: () => {
      TI.sfx('tap');
      if (TI.Stats) TI.Stats.track('promo_click', { id: 'orangtua-jumat' });
      if (TI.Share) TI.Share.ingatkanJumat();
    } }, '🔔 Pengingat Jumat ke WA-ku');
    const pasang = TI.PWA && !TI.PWA.mandiri() && !TI.PWA.ios()
      ? TI.h('span', { class: 'ortu-pasang' },
        TI.h('button', { type: 'button', class: 'ti-btn ortu-cta', 'data-pwa': 'pasang', hidden: true, onclick: () => {
          TI.sfx('tap');
          if (TI.Stats) TI.Stats.track('promo_click', { id: 'orangtua-pasang' });
          TI.PWA.pasang();
        } }, '📲 Pasang ke Layar Utama'),
        TI.h('span', { class: 'ortu-note', 'data-pwa': 'manual' }, '📲 ' + (TI.PWA.manual() || '')),
        TI.Share ? TI.h('button', { type: 'button', class: 'ti-btn is-ghost ortu-cta', onclick: () => { TI.sfx('tap'); TI.Share.panduanPasang(); } }, '📖 Panduan pasang ke WA-ku') : null) : null;
    const pasangIos = TI.PWA && !TI.PWA.mandiri() && TI.PWA.ios()
      ? TI.h('span', { class: 'ortu-pasang' },
        TI.h('p', { class: 'ortu-note' }, '📲 Pasang ke Layar Utama: ketuk Bagikan di Safari, lalu Tambah ke Layar Utama.'),
        TI.Share ? TI.h('button', { type: 'button', class: 'ti-btn is-ghost ortu-cta', onclick: () => { TI.sfx('tap'); TI.Share.panduanPasang(); } }, '📖 Panduan pasang ke WA-ku') : null) : null;
    const kelasAjak = TI.h('div', { class: 'ortu-kelas' },
      TI.h('p', null, 'Untuk anak 7 sampai 12 tahun, kami membuka daftar tunggu kelas bikin game sendiri.'),
      TI.h('a', { class: 'ti-btn is-ghost ortu-cta', href: '#/kelas', onclick: () => {
        TI.sfx('tap');
        if (TI.Stats) TI.Stats.track('promo_click', { id: 'orangtua-kelas' });
      } }, 'Lihat Kelas Bikin Game'));
    if (TI.Stats) TI.Stats.lihatAjakan(kelasAjak, 'orangtua');
    const bukti = TI.h('p', { class: 'ortu-note' });
    if (TI.Stats && TI.Stats.fetchRingkasan) {
      Promise.all([TI.Stats.fetchRingkasan(), TI.Stats.fetchPopuler ? TI.Stats.fetchPopuler('week') : null]).then(([g, pop]) => {
        const wk = g && g.week;
        if (!wk || !(wk.players > 0)) { bukti.remove(); return; }
        let teks = 'Pekan ini ' + wk.players + ' anak main ' + wk.plays + ' kali di Taman Ilmu.';
        const top = pop && pop.games && pop.games[0];
        if (top) {
          const gm = (TI.games || []).find((x) => x.id === top.gid);
          teks += ' Terpopuler: ' + (gm ? gm.title : top.gid) + '.';
        }
        bukti.textContent = teks;
      }).catch(() => bukti.remove());
    } else bukti.remove();
    const hal = TI.page('Untuk Orang Tua', 'Kenapa Taman Ilmu aman dipasang di HP anak.',
      TI.h('div', { class: 'ortu-hero pop-in' },
        TI.h('span', { class: 'ortu-icon', 'aria-hidden': 'true' }, '🛡️'),
        TI.h('p', { class: 'ortu-lead' }, 'Taman Ilmu dibuat supaya anak main sambil belajar dan orang tua tetap tenang. Tanpa jebakan klik, tanpa tagihan kaget.'),
        bukti,
        TI.h('ul', { class: 'ortu-list' }, POIN.map((p) => TI.h('li', null, p))),
        kelasAjak,
        ajak,
        ajakOrtu,
        salin,
        jumat,
        pasang,
        pasangIos,
        TI.h('p', { class: 'ortu-note' }, 'Ada ' + total + ' game untuk jenjang TK dan SD: agama Islam, matematika, sains, dan logika.'),
        TI.h('p', { class: 'ortu-note' }, 'Guru? ', TI.h('a', { href: 'guru/', onclick: () => TI.sfx('tap') }, 'Panduan untuk guru, mode proyektor, dan pesan untuk wali murid'), '.')));
    if (TI.PWA) TI.PWA.paint();
    return hal;
  }

  // ---------- Kunci Orang Tua: tahan tombol 2 detik sebelum kirim/pasang ----------
  const OrtuGate = { tahanMs: 2000 };
  OrtuGate.jalankan = function (teks) {
    return new Promise((resolve) => {
      let selesai = false;
      const isi = TI.h('i', { class: 'gate-isi' });
      const tahan = TI.h('button', { type: 'button', class: 'gate-tahan' }, isi, TI.h('span', null, 'Tahan 2 detik'));
      const overlay = TI.h('div', { class: 'gate-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Kunci Orang Tua' },
        TI.h('div', { class: 'gate-card pop-in' },
          TI.h('b', { class: 'gate-judul' }, '🔒 Kunci Orang Tua'),
          TI.h('p', { class: 'gate-teks' }, teks),
          tahan,
          TI.h('button', { type: 'button', class: 'ti-btn is-ghost' }, 'Batal')));
      const tutup = (hasil) => {
        if (selesai) return;
        selesai = true;
        clearTimeout(timer);
        document.removeEventListener('keydown', esc);
        overlay.remove();
        resolve(hasil);
      };
      const esc = (ev) => { if (ev.key === 'Escape') tutup(false); };
      let timer = 0;
      const mulai = () => {
        if (selesai) return;
        isi.style.transitionDuration = OrtuGate.tahanMs + 'ms';
        isi.classList.add('is-jalan');
        timer = setTimeout(() => tutup(true), OrtuGate.tahanMs);
      };
      const batal = () => {
        if (selesai) return;
        clearTimeout(timer);
        isi.classList.remove('is-jalan');
      };
      tahan.addEventListener('pointerdown', mulai);
      tahan.addEventListener('pointerup', batal);
      tahan.addEventListener('pointerleave', batal);
      tahan.addEventListener('pointercancel', batal);
      overlay.querySelector('.ti-btn').addEventListener('click', () => tutup(false));
      document.addEventListener('keydown', esc);
      document.body.append(overlay);
      tahan.focus({ preventScroll: true });
    });
  };

  TI.VIEWS = TI.VIEWS || {};
  TI.VIEWS.orangtua = ortuScreen;
  TI.OrtuGate = OrtuGate;
})();
