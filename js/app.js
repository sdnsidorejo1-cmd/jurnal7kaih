// ===== BLOK: SCRIPT_CORE =====
const KUNCI_TOKEN = 'kaih_token';
const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const AGAMA = ['Islam','Kristen','Katolik','Kepercayaan'];
const IKON = ['bangun','ibadah','olahraga','makan','belajar','masyarakat','tidur'].map(k => k === 'belajar' ? 'buku' : k);
const MENU = {
  Admin: [['dashboard','Dashboard','rumah'],['guru','Data Guru','orang'],['siswa','Data Siswa','grup'],['jurnal','Jurnal 7 KAIH','buku'],['mingguan','Penilaian Mingguan','bintang'],['catatan','Catatan Guru','pena'],['bulanan','Penilaian Bulanan','kalender'],['pengaturan','Pengaturan','atur']],
  Guru: [['dashboard','Dashboard','rumah'],['siswa','Data Siswa','grup'],['jurnal','Jurnal 7 KAIH','buku'],['mingguan','Penilaian Mingguan','bintang'],['bulanan','Penilaian Bulanan','kalender']],
  Siswa: [['beranda','Beranda','rumah'],['isi','Isi Jurnal','pena'],['riwayat','Riwayat','kalender']]
};
const $ = id => document.getElementById(id);
const teks = v => String(v === null || v === undefined ? '' : v).toLowerCase();
const esc = v => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let token = '', S = {}, sudahDimuat = {}, halamanAktif = '', roleLogin = 'Siswa', grafik = {}, jedaToast, urutan = 0;

// Kirim aksi ke backend GAS (REST API). Balasan JSON: {ok, data} atau {ok:false, pesan}.
async function panggil(nama, ...args) {
  if (!GAS_URL || GAS_URL.includes('ISI_URL_EXEC_ANDA')) {
    const e = new Error('Atur GAS_URL di js/config.js terlebih dahulu.');
    tampilkanToast(e.message, 'error');
    throw e;
  }
  let res;
  try {
    res = await fetch(GAS_URL, {
      method: 'POST',
      // text/plain agar tidak memicu preflight CORS yang tidak didukung Apps Script.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: nama, args })
    });
  } catch (err) {
    tampilkanToast('Gagal menghubungi server.', 'error');
    throw err;
  }
  let hasil;
  try {
    hasil = await res.json();
  } catch (err) {
    tampilkanToast('Respons server tidak valid.', 'error');
    throw err;
  }
  if (hasil && hasil.ok) return hasil.data;
  if (hasil && hasil.sesiHabis) keluarKeLogin(hasil.pesan);
  else if (!senyapToast) tampilkanToast((hasil && hasil.pesan) || 'Terjadi kesalahan.', 'error');
  throw new Error(hasil && hasil.pesan);
}
// Respons yang datang setelah pengguna keluar diabaikan.
async function api(nama, ...args) {
  const t = token;
  const hasil = await panggil(nama, t, ...args);
  if (t !== token) throw new Error('Sesi berganti.');
  return hasil;
}

async function denganLoading(btn, teksProses, kerja) {
  const asli = btn.textContent;
  btn.disabled = true;
  btn.textContent = teksProses;
  try { return await kerja(); } catch (e) { return null; }
  finally { btn.disabled = false; btn.textContent = asli; }
}

function togglePassword(idInput, btn) {
  const inp = document.getElementById(idInput);
  if (!inp) return;
  const isPass = inp.type === 'password';
  inp.type = isPass ? 'text' : 'password';
  const iconUse = btn.querySelector('use');
  if (iconUse) iconUse.setAttribute('href', isPass ? '#icon-eye-off' : '#icon-eye');
}

function tampilkanToast(pesan, jenis) {
  const t = $('toast');
  t.textContent = pesan;
  t.className = 'toast' + (jenis === 'error' ? ' error' : '');
  clearTimeout(jedaToast);
  jedaToast = setTimeout(() => t.classList.add('disembunyikan'), 4500);
}

function bukaModal(judul, html) {
  $('modal-judul').textContent = judul;
  $('modal-isi').innerHTML = html || '<p class="redup">Memuat...</p>';
  $('latar-modal').classList.remove('disembunyikan');
}
function tutupModal() { $('latar-modal').classList.add('disembunyikan'); $('modal-isi').innerHTML = ''; }

const ikon = n => '<svg class="ikon"><use href="#i-' + n + '"></use></svg>';
const opsi = (daftar, terpilih) => daftar.map(d => { const [v, l] = Array.isArray(d) ? d : [d, d]; return '<option value="' + esc(v) + '"' + (String(v) === String(terpilih) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('');
const medan = (label, isi, kelas) => '<label class="medan ' + (kelas || '') + '">' + label + isi + '</label>';
const input = (id, nilai, extra) => '<input id="' + id + '" class="input-teks" value="' + esc(nilai) + '" ' + (extra || '') + '>';
const pilih = (id, daftar, nilai, extra) => '<select id="' + id + '" class="input-teks" ' + (extra || '') + '>' + opsi(daftar, nilai) + '</select>';
// Pilihan "Sampai minggu" untuk Penilaian Bulanan: rata-rata dihitung dari minggu ke-1 sampai minggu yang dipilih.
const pilihanMingguBulanan = [[1, 'Minggu 1 (rata-rata minggu 1)'], [2, 'Minggu 2 (rata-rata minggu 1 dan 2)'], [3, 'Minggu 3 (rata-rata minggu 1 sampai 3)'], [4, 'Minggu 4 / akhir bulan (rata-rata semua minggu)']];
const tombol = (aksi, label, id, jenis) => '<button type="button" class="tombol tombol-kecil ' + (jenis || '') + '" data-aksi="' + aksi + '" data-id="' + esc(id) + '">' + label + '</button>';
const badge = (t, jenis) => '<span class="badge ' + (jenis || '') + '">' + esc(t) + '</span>';
const persen = v => v === null || v === undefined ? '-' : String(v).replace('.', ',') + '%';
const tglIndo = s => s ? Number(s.slice(8, 10)) + ' ' + BULAN[Number(s.slice(5, 7)) - 1] + ' ' + s.slice(0, 4) : '-';
const logoHtml = src => src ? '<img class="logo" alt="Logo sekolah" src="' + esc(src) + '">' : '<svg class="logo ikon"><use href="#i-buku"></use></svg>';
const daftarBulan = () => BULAN.map((b, i) => [i + 1, b]);
const daftarTahun = () => { const t = Number(S.hariIni.slice(0, 4)); return [t - 2, t - 1, t, t + 1]; };
const daftarKelas = semua => S.user.role === 'Guru' ? [[S.kelasSaya, 'Kelas ' + S.kelasSaya]] : (semua ? [['', 'Semua kelas']] : []).concat([1,2,3,4,5,6].map(k => [k, 'Kelas ' + k]));
function jumlahMinggu(bulan, tahun) {
  const awal = new Date(Date.UTC(tahun, bulan - 1, 1)).getUTCDay();
  const akhir = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
  return Math.floor((akhir - (1 + (4 - awal + 7) % 7)) / 7) + 1;
}
const daftarMinggu = (b, t) => Array.from({ length: jumlahMinggu(Number(b), Number(t)) }, (_, i) => [i + 1, 'Minggu ' + (i + 1)]);

// baris: array baris, tiap baris array isi HTML; label diambil dari kepala tabel.
function isiTabel(idBody, baris, pesanKosong) {
  const body = $(idBody);
  const label = Array.from(body.parentNode.querySelectorAll('thead th')).map(th => th.textContent);
  body.innerHTML = baris.length ? baris.map(r => '<tr>' + r.map((c, i) => '<td data-label="' + (label[i] === 'Aksi' ? '' : esc(label[i])) + '"><div class="baris">' + c + '</div></td>').join('') + '</tr>').join('')
    : '<tr><td class="tabel-kosong" colspan="' + label.length + '">' + esc(pesanKosong || 'Belum ada data') + '</td></tr>';
}
function statusTabel(idBody, pesan) { isiTabel(idBody, [], pesan); }

// Percobaan pertama yang gagal (mis. server sibuk atau koneksi terputus) diulang sekali tanpa pesan merah.
// Pesan error ditampilkan di tabel bila tetap gagal.
let senyapToast = 0;
async function muatTabel(idBody, kerja) {
  const nomor = ++urutan;
  $(idBody).dataset.nomor = nomor;
  statusTabel(idBody, 'Memuat...');
  const masih = () => $(idBody).dataset.nomor === String(nomor);
  for (let coba = 1; coba <= 2; coba++) {
    try {
      if (coba === 1) senyapToast++;
      try { await kerja(masih); return true; }
      finally { if (coba === 1) senyapToast--; }
    } catch (e) {
      if (!token || !masih()) return false;
      if (e.sesiHabis || coba === 2) { statusTabel(idBody, 'Gagal memuat data' + (e.message ? ': ' + e.message : '') + '. Coba lagi.'); return false; }
      await new Promise(r => setTimeout(r, 1500));
      if (!masih()) return false;
    }
  }
  return false;
}
// Daftar minggu Jurnal mengikuti bulan dan tahun yang dipilih, dan mempertahankan pilihan lama bila masih ada.
function segarkanMingguJurnal() {
  const bulan = Number($('j-bulan').value) || (S.periode || {}).bulan || Number(S.hariIni.slice(5, 7));
  const tahun = Number($('j-tahun').value) || (S.periode || {}).tahun || Number(S.hariIni.slice(0, 4));
  const lama = $('j-minggu').value;
  $('j-minggu').innerHTML = opsi([['', 'Semua minggu']].concat(daftarMinggu(bulan, tahun)), lama);
}
// Bulan, tahun, dan minggu untuk satu tanggal. Minggu = Senin sampai Minggu, mengikuti bulan tempat hari Kamisnya berada (sama dengan server).
function periodeTanggal(tgl) {
  const [y, m, d] = tgl.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = (dt.getUTCDay() + 6) % 7;
  const kamis = new Date(dt.getTime() + (3 - dow) * 864e5);
  return { bulan: kamis.getUTCMonth() + 1, tahun: kamis.getUTCFullYear(), mingguKe: Math.floor((kamis.getUTCDate() - 1) / 7) + 1 };
}
// Saat tanggal diganti, bulan, tahun, dan minggu ikut menyesuaikan.
function sinkronTanggalJurnal() {
  const t = $('j-tanggal').value;
  if (!t) return;
  const p = periodeTanggal(t);
  $('j-bulan').value = String(p.bulan);
  $('j-tahun').value = String(p.tahun);
  segarkanMingguJurnal();
  $('j-minggu').value = String(p.mingguKe);
}

function unduh(berkas) {
  const biner = atob(berkas.base64);
  const url = URL.createObjectURL(new Blob([Uint8Array.from(biner, c => c.charCodeAt(0))], { type: berkas.mime }));
  const a = document.createElement('a');
  a.href = url; a.download = berkas.nama;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function muatChart() {
  if (window.Chart) return Promise.resolve();
  if (!muatChart.janji) muatChart.janji = new Promise((ok, gagal) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js';
    s.onload = ok;
    s.onerror = () => { muatChart.janji = null; s.remove(); gagal(new Error('Grafik gagal dimuat.')); };
    document.head.appendChild(s);
  });
  return muatChart.janji;
}
const WARNA = ['#d97706','#5646c4','#0e7c86','#2f855a','#2563eb','#c0366f','#33417a'];
function gambar(id, jenis, label, seri) {
  if (grafik[id]) grafik[id].destroy();
  grafik[id] = new Chart($(id), {
    type: jenis,
    data: { labels: label, datasets: seri.map(s => ({ label: s.nama, data: s.data, backgroundColor: s.warna, borderColor: s.warna, tension: .25, spanGaps: false })) },
    options: { responsive: true, maintainAspectRatio: false, animation: false, scales: { y: { min: 0, max: 100 } }, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } } }
  });
}
const seriDua = daftar => [{ nama: 'Sudah Terbiasa', data: daftar.map(x => x.sudah), warna: '#2f855a' }, { nama: 'Belum Terbiasa', data: daftar.map(x => x.belum), warna: '#e0607a' }];

// ===== AKHIR BLOK: SCRIPT_CORE =====

// ===== BLOK: AUTH_NAVIGASI =====
async function muatPublik() {
  try {
    const d = await panggil('publikBeranda');
    $('sekolah-publik').textContent = d.namaSekolah;
    $('ta-publik').textContent = d.tahunAjaran;
    $('logo-publik').innerHTML = logoHtml(d.logo);
    $('publik-siswa').textContent = d.sudahMengisi + ' / ' + d.totalSiswa;
    $('publik-persen').textContent = persen(d.persen);
    $('publik-status').textContent = d.persen === null ? 'Belum Ada Data Penilaian' : '';
    await muatChart();
    gambar('grafik-publik', 'bar', d.label.map(b => b.slice(0, 3)), seriDua(d.bulanan));
  } catch (e) { $('publik-status').textContent = e.message || 'Data belum dapat dimuat.'; }
}

async function mulaiSesi() {
  const d = await api('muatAwal');
  S = d; sudahDimuat = {};
  $('halaman-login').classList.add('disembunyikan');
  $('halaman-utama').classList.remove('disembunyikan');
  terapkanIdentitas();
  $('info-pengguna').textContent = d.user.nama + ' (' + d.user.role + (d.kelasSaya ? ' Kelas ' + d.kelasSaya : '') + ')';
  $('nama-hp').textContent = d.user.nama.split(' ')[0];
  const menu = MENU[d.user.role];
  const item = m => '<button class="menu" data-menu="' + m[0] + '">' + ikon(m[2]) + '<span>' + m[1] + '</span></button>';
  $('nav-samping').innerHTML = menu.map(item).join('');
  const banyak = menu.length > 5;
  $('tab-bar').innerHTML = menu.slice(0, banyak ? 4 : 5).map(item).join('') + (banyak ? '<button class="menu" data-aksi="lainnya">' + ikon('titik') + '<span>Lainnya</span></button>' : '');
  $('lembar-menu').innerHTML = banyak ? menu.slice(4).map(item).join('') : '';
  if (d.user.role !== 'Siswa') siapkanFilter();
  buka(menu[0][0]);
}

function terapkanIdentitas() {
  const p = S.pengaturan;
  $('sekolah-samping').textContent = p.namaSekolah;
  $('logo-samping').innerHTML = logoHtml(p.logo);
}

function siapkanFilter() {
  const p = S.periode;
  document.querySelectorAll('.hanya-admin').forEach(el => el.classList.toggle('disembunyikan', S.user.role !== 'Admin'));
  $('wadah-d-kelas').classList.toggle('disembunyikan', S.user.role === 'Guru');
  $('d-kelas').innerHTML = opsi(daftarKelas(true));
  $('d-bulan').innerHTML = opsi([[0, 'Semua bulan']].concat(daftarBulan()), 0);
  const awal = Number(S.pengaturan.tahunAjaran.slice(0, 4));
  $('d-ta').innerHTML = opsi([awal - 2, awal - 1, awal, awal + 1].map(a => a + '/' + (a + 1)), S.pengaturan.tahunAjaran);
  $('g-kelas').innerHTML = opsi(daftarKelas(true));
  ['m', 'c'].forEach(x => {
    $(x + '-bulan').innerHTML = opsi(daftarBulan(), p.bulan);
    $(x + '-tahun').innerHTML = opsi(daftarTahun(), p.tahun);
    $(x + '-minggu').innerHTML = opsi(daftarMinggu(p.bulan, p.tahun), p.mingguKe);
    $(x + '-kelas').innerHTML = opsi(daftarKelas(true));
  });
  $('b-bulan').innerHTML = opsi(daftarBulan(), p.bulan);
  $('b-minggu').innerHTML = opsi(pilihanMingguBulanan, 4);
  $('b-tahun').innerHTML = opsi(daftarTahun(), p.tahun);
  $('b-kelas').innerHTML = opsi(daftarKelas(true));
  // Filter Jurnal otomatis sesuai hari ini (tanggal, minggu, bulan, tahun), tetap bisa diganti.
  $('j-tanggal').value = S.hariIni;
  $('j-bulan').innerHTML = opsi(daftarBulan(), p.bulan);
  $('j-tahun').innerHTML = opsi(daftarTahun(), p.tahun);
  segarkanMingguJurnal();
  $('j-minggu').value = String(p.mingguKe);
  $('j-kelas').innerHTML = opsi(daftarKelas(true));
  isiPilihanSiswa();
  S.tabKelas = S.kelasSaya;
}

function isiPilihanSiswa() {
  const k = $('j-kelas').value;
  $('j-siswa').innerHTML = opsi([['', 'Semua siswa']].concat(S.siswa.filter(s => !k || String(s.kelas) === k).map(s => [s.ID, s.nama + ' (Kelas ' + s.kelas + ')'])));
}

function buka(kode) {
  halamanAktif = kode;
  document.querySelectorAll('.halaman').forEach(h => h.classList.toggle('disembunyikan', h.id !== 'hal-' + kode));
  document.querySelectorAll('[data-menu]').forEach(b => b.classList.toggle('aktif', b.dataset.menu === kode));
  $('lembar-menu').classList.add('disembunyikan');
  window.scrollTo(0, 0);
  if (!sudahDimuat[kode]) { sudahDimuat[kode] = true; PEMUAT[kode](); }
}
// Setelah data berubah, menu lain dimuat ulang saat dibuka.
function basi() { sudahDimuat = { [halamanAktif]: true }; }

function keluarKeLogin(pesan) {
  token = '';
  try { sessionStorage.removeItem(KUNCI_TOKEN); } catch (e) { /* abaikan */ }
  S = {}; sudahDimuat = {}; halamanAktif = '';
  Object.keys(grafik).forEach(k => { if (k !== 'grafik-publik') { grafik[k].destroy(); delete grafik[k]; } });
  document.querySelectorAll('#halaman-utama tbody, [data-kosongkan]').forEach(el => { el.innerHTML = ''; });
  document.querySelectorAll('#halaman-utama input:not([type=checkbox]):not([type=radio]), #halaman-utama textarea').forEach(el => { el.value = ''; });
  document.querySelectorAll('#halaman-utama select').forEach(el => { el.innerHTML = el.id === 'j-status' ? el.innerHTML : ''; el.selectedIndex = 0; });
  tutupModal();
  $('cetak').classList.add('disembunyikan');
  $('lembar-menu').classList.add('disembunyikan');
  $('halaman-utama').classList.add('disembunyikan');
  $('halaman-login').classList.remove('disembunyikan');
  $('input-password').value = '';
  if (pesan) tampilkanToast(pesan, 'error');
}

function formGantiPassword() {
  const pw = (id, label, auto) => '<div class="medan"><label for="' + id + '">' + label + '</label><div class="wadah-input-password"><input type="password" id="' + id + '" class="input-teks" required maxlength="100" autocomplete="' + auto + '"><button type="button" class="btn-intip-password" onclick="togglePassword(\'' + id + '\', this)" aria-label="Lihat password"><svg class="ikon-intip"><use href="#icon-eye"></use></svg></button></div></div>';
  bukaModal('Ganti Password', '<form data-form="ganti-pw" class="tumpuk">' + pw('pw-lama', 'Password lama', 'current-password') + pw('pw-baru', 'Password baru', 'new-password') + pw('pw-ulang', 'Ulangi password baru', 'new-password') + '<p class="redup">Minimal 8 karakter, memuat huruf dan angka.</p>' + aksiSimpan('Simpan Password') + '</form>');
}
const aksiSimpan = label => '<div class="aksi-modal"><button type="button" class="tombol" data-aksi="tutup">Batal</button><button class="tombol tombol-utama">' + label + '</button></div>';

function konfirmasi(pesan, label, kerja) {
  bukaModal('Konfirmasi', '<p>' + esc(pesan) + '</p><div class="aksi-modal"><button class="tombol" data-aksi="tutup">Batal</button><button class="tombol tombol-bahaya" id="btn-ya">' + label + '</button></div>');
  $('btn-ya').onclick = e => denganLoading(e.currentTarget, 'Memproses...', kerja);
}

// ===== AKHIR BLOK: AUTH_NAVIGASI =====

// ===== BLOK: M1_DASHBOARD =====
async function muatDashboard(pakaiAwal) {
  const nomor = ++urutan; muatDashboard.nomor = nomor;
  $('angka-dashboard').innerHTML = '<p class="redup">Memuat...</p>';
  try {
    const d = pakaiAwal && S.dashboard ? S.dashboard : await api('dataDashboard', { kelas: $('d-kelas').value, bulan: Number($('d-bulan').value), tahunAjaran: $('d-ta').value });
    S.dashboard = null;
    if (nomor !== muatDashboard.nomor) return;
    S.dash = d;
    $('sub-dashboard').textContent = S.pengaturan.namaSekolah + ' | Tahun Ajaran ' + d.tahunAjaran + ' | Jurnal hari ini: ' + tglIndo(d.hari);
    const kartu = S.user.role === 'Admin'
      ? [['Total siswa', d.totalSiswa], ['Total guru', d.totalGuru], ['Jurnal masuk', d.totalJurnal], ['Sudah mengisi hari ini', d.hariSudah], ['Belum mengisi hari ini', d.hariBelum], ['Sudah terbiasa', persen(d.persenSudah)], ['Belum terbiasa', persen(d.persenBelum)]]
      : [['Siswa di kelas', d.totalSiswa], ['Sudah mengisi jurnal hari ini', d.hariSudah], ['Belum mengisi jurnal hari ini', d.hariBelum], ['Jurnal minggu ini', d.jurnalMingguIni], ['Siswa sudah terbiasa', d.siswaSudah], ['Siswa belum terbiasa', d.siswaBelum]];
    $('angka-dashboard').innerHTML = kartu.map(k => '<div class="kartu-angka"><span class="angka">' + esc(k[1]) + '</span>' + k[0] + '</div>').join('');
    $('d-siswa').innerHTML = opsi(d.perSiswa.map(s => [s.ID, s.nama + ' (Kelas ' + s.kelas + '): ' + persen(s.persen)]));
    await muatChart();
    if (nomor !== muatDashboard.nomor || !token) return;
    const label = d.grafik.label.map(b => b.slice(0, 3));
    gambar('grafik-bulan', 'bar', label, seriDua(d.grafik.bulanan));
    gambar('grafik-habit', 'line', label, d.grafik.kebiasaan.map((k, i) => ({ nama: k.nama, data: k.sudah, warna: WARNA[i] })));
    gambar('grafik-kelas', 'bar', d.grafik.kelas.map(k => 'Kelas ' + k.kelas), seriDua(d.grafik.kelas));
    gambarSiswa();
  } catch (e) {
    if (token && nomor === muatDashboard.nomor) { $('angka-dashboard').innerHTML = '<p class="redup">' + esc(e.message || 'Gagal memuat data.') + '</p>'; sudahDimuat.dashboard = false; }
  }
}
function gambarSiswa() {
  if (!window.Chart || !S.dash) return;
  const s = S.dash.perSiswa.find(x => x.ID === $('d-siswa').value);
  gambar('grafik-siswa', 'line', S.dash.grafik.label.map(b => b.slice(0, 3)), [{ nama: s ? s.nama : 'Belum ada siswa', data: s ? s.perBulan : [], warna: WARNA[1] }]);
}

// ===== AKHIR BLOK: M1_DASHBOARD =====

// ===== BLOK: M2_M3_AKUN =====
async function muatGuru() {
  if (!await muatTabel('tabel-guru', async masih => { const d = await api('daftarGuru'); if (masih()) { S.guru = d; renderGuru(); } })) sudahDimuat.guru = false;
}
function renderGuru() {
  const q = teks($('cari-guru').value), k = $('g-kelas').value;
  const d = S.guru.filter(g => (!k || String(g.kelas) === k) && (teks(g.nama).includes(q) || teks(g.nip).includes(q)));
  isiTabel('tabel-guru', d.map((g, i) => [i + 1, esc(g.nama), esc(g.nip), g.kelas, esc(g.username || '-'), g.username ? tombol('reset-guru', 'Reset', g.ID) : '-', badge(g.status, g.status === 'Aktif' ? 'baik' : 'kurang'),
    tombol('guru-form', 'Ubah', g.ID) + (g.userId && g.username ? tombol('status-guru', g.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan', g.ID) : '') + tombol('guru-hapus', 'Hapus', g.ID, 'tombol-bahaya')]));
}
async function muatSiswa(pakaiAwal) {
  renderTab();
  if (pakaiAwal && S.siswaAwal !== false) { S.siswaAwal = false; return renderSiswa(); }
  if (!await muatTabel('tabel-siswa', async masih => { const d = await api('daftarSiswa'); if (masih()) { S.siswa = d; isiPilihanSiswa(); renderSiswa(); } })) sudahDimuat.siswa = false;
}
function renderTab() {
  const daftar = S.user.role === 'Admin' ? ['', 1, 2, 3, 4, 5, 6] : [S.kelasSaya];
  $('tab-siswa').innerHTML = daftar.map(k => '<button class="tombol tombol-kecil ' + (String(k) === String(S.tabKelas) ? 'aktif' : '') + '" data-aksi="tab-kelas" data-id="' + k + '">' + (k ? 'Kelas ' + k : 'Semua') + '</button>').join('');
}
function renderSiswa() {
  const q = teks($('cari-siswa').value);
  const d = S.siswa.filter(s => (!S.tabKelas || s.kelas === Number(S.tabKelas)) && (teks(s.nama).includes(q) || teks(s.noInduk).includes(q)));
  isiTabel('tabel-siswa', d.map((s, i) => [i + 1, esc(s.noInduk), esc(s.nama) + (s.status === 'Aktif' ? '' : ' ' + badge('Nonaktif', 'kurang')) + (S.tabKelas ? '' : ' ' + badge('Kelas ' + s.kelas)), s.jk, esc(s.agama), esc(s.username || '-'), s.username ? '<strong>' + esc(s.password || '-') + '</strong> ' + tombol('reset-siswa', 'Reset', s.ID) : '-',
    tombol('siswa-form', 'Ubah', s.ID) + (S.user.role === 'Admin' && s.username ? tombol('status-siswa', s.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan', s.ID) : '') + tombol('siswa-hapus', 'Hapus', s.ID, 'tombol-bahaya')]));
}

// Password siswa wajib diisi, 4 sampai 6 angka. Server juga memeriksa.
const medanPasswordSiswa = label => medan(label, input('f-password', '', 'required inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" autocomplete="off"') + '<span>Wajib diisi. 4 sampai 6 angka.</span>', 'penuh') + medan('Ulangi password', input('f-ulang', '', 'required inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" autocomplete="off"'), 'penuh');
const medanPassword = label => medan(label, input('f-password', '', 'maxlength="100" autocomplete="off"') + '<span>Kosongkan agar dibuat otomatis. Minimal 8 karakter, memuat huruf dan angka.</span>', 'penuh') + medan('Ulangi password', input('f-ulang', '', 'maxlength="100" autocomplete="off"'), 'penuh');
function passwordForm() {
  const a = $('f-password').value;
  if (a !== $('f-ulang').value) { tampilkanToast('Ulangi password tidak sama.', 'error'); return null; }
  return a;
}

function formGuru(id) {
  const g = S.guru.find(x => x.ID === id) || { kelas: 1 };
  bukaModal(id ? 'Ubah Guru' : 'Tambah Guru', '<form data-form="guru" data-id="' + esc(id) + '" class="grid-form">'
    + medan('Nama Guru', input('f-nama', g.nama || '', 'required maxlength="100"'), 'penuh') + medan('NIP', input('f-nip', g.nip || '', 'required maxlength="30"') + '<span>Isi - bila tidak memiliki NIP.</span>') + medan('Guru Kelas', pilih('f-kelas', [1,2,3,4,5,6], g.kelas))
    + medan('Username', input('f-username', g.username || '', 'required maxlength="30" autocapitalize="none" autocomplete="off"'), 'penuh') + (g.username ? '' : medanPassword('Password')) + '<div class="penuh">' + aksiSimpan('Simpan') + '</div></form>');
}
function formSiswa(id) {
  const kelas = Number(S.tabKelas) || 1;
  const s = S.siswa.find(x => x.ID === id) || { kelas: S.kelasSaya || kelas, jk: 'L', agama: 'Islam' };
  bukaModal(id ? 'Ubah Siswa' : 'Tambah Siswa', '<form data-form="siswa" data-id="' + esc(id) + '" class="grid-form">'
    + medan('No. Induk', input('f-induk', s.noInduk || '', 'required maxlength="20"')) + medan('Nama Siswa', input('f-nama', s.nama || '', 'required maxlength="100"'))
    + medan('Jenis Kelamin', pilih('f-jk', ['L', 'P'], s.jk)) + medan('Agama', pilih('f-agama', AGAMA, s.agama))
    + medan('Kelas', pilih('f-kelas', daftarKelas(false), s.kelas)) + medan('Nama Wali Murid', input('f-wali', s.wali || '', 'required maxlength="100"'))
    + medan('Username', input('f-username', s.username || '', 'required maxlength="30" autocapitalize="none" autocomplete="off"'), 'penuh') + (s.username ? '' : medanPasswordSiswa('Password')) + '<div class="penuh">' + aksiSimpan('Simpan') + '</div></form>');
}
// Password hanya tersedia sekali, yaitu pada respons ini.
function tampilAkun(hasil) {
  S.berkasAkun = hasil.berkas;
  const d = [].concat(hasil.akun);
  bukaModal('Password Akun', '<p class="pesan-info">Catat atau unduh sekarang. Setelah ditutup, password tidak dapat ditampilkan lagi.</p><div class="pembungkus-tabel"><table class="tabel"><thead><tr><th>Nama</th><th>Username</th><th>Password</th></tr></thead><tbody id="tabel-akun"></tbody></table></div><div class="aksi-modal"><button class="tombol tombol-utama" data-aksi="unduh-akun">Unduh Excel</button></div>');
  isiTabel('tabel-akun', d.map(a => [esc(a.nama), esc(a.username), '<strong>' + esc(a.password) + '</strong>']));
}
function formReset(jenis, id) {
  const x = (jenis === 'guru' ? S.guru : S.siswa).find(v => v.ID === id);
  bukaModal('Reset Password', '<form data-form="reset" data-jenis="' + jenis + '" data-id="' + esc(id) + '" class="grid-form"><p class="penuh">Akun: <strong>' + esc(x.nama) + '</strong> (' + esc(x.username) + ')</p>' + (jenis === 'siswa' ? medanPasswordSiswa('Password baru') : medanPassword('Password baru')) + '<div class="penuh">' + aksiSimpan('Reset Password') + '</div></form>');
}

// ===== AKHIR BLOK: M2_M3_AKUN =====

// ===== BLOK: M4_JURNAL =====
async function muatJurnal() {
  const f = {};
  ['tanggal', 'minggu', 'bulan', 'tahun', 'kelas', 'siswa', 'status'].forEach(k => { f[{ minggu: 'mingguKe', siswa: 'siswaId' }[k] || k] = $('j-' + k).value; });
  $('info-jurnal').textContent = '';
  if (!await muatTabel('tabel-jurnal', async masih => {
    const d = await api('daftarJurnal', f);
    if (!masih()) return;
    $('info-jurnal').textContent = d.total + ' data' + (d.total > d.baris.length ? ', ditampilkan ' + d.baris.length + '. Persempit filter.' : '');
    isiTabel('tabel-jurnal', d.baris.map((j, i) => [i + 1, esc(j.noInduk), esc(j.nama), j.kelas, tglIndo(j.tanggal), badge(j.kelengkapan, j.kelengkapan === 'Lengkap' ? 'baik' : 'kurang'),
      j.validasi ? badge(j.validasi, j.validasi === 'Valid' ? 'baik' : 'kurang') : '-', j.nilai === null ? '-' : String(j.nilai).replace('.', ','), j.ID ? tombol('detail', 'Detail', j.ID) : '-']));
  })) sudahDimuat.jurnal = false;
}

const LABEL_ISI = { jam: 'Jam', sendiri: 'Cara bangun', rapikan: 'Merapikan tempat tidur', siap: 'Bersiap sekolah mandiri', catatan: 'Catatan', kegiatan: 'Kegiatan', durasi: 'Durasi (menit)', keterangan: 'Keterangan', dipelajari: 'Yang dipelajari', tepat: 'Tidur tepat waktu', hp: 'Memakai HP sebelum tidur', berhasil: 'Paling berhasil', belum: 'Belum bisa dilakukan', perbaiki: 'Ingin diperbaiki besok' };
const rincian = o => Object.keys(LABEL_ISI).filter(k => o[k] !== undefined && String(o[k]) !== '').map(k => LABEL_ISI[k] + ': ' + esc([].concat(o[k]).join(', '))).join('\n') || 'Tidak ada rincian';
const svgTtd = d => /^M[0-9ML ]+$/.test(d) ? '<svg class="gambar-ttd" viewBox="0 0 600 200" role="img" aria-label="Tanda tangan wali murid"><path d="' + d + '"/></svg>' : '<p class="redup">Belum ada tanda tangan.</p>';

async function detail(id) {
  bukaModal('Detail Jurnal');
  try {
    const d = await api('detailJurnal', id), j = d.jurnal;
    const bisaTtd = S.user.role === 'Siswa' && j.validasi !== 'Valid' && (new Date(S.hariIni) - new Date(j.tanggal)) / 864e5 <= 7;
    $('modal-isi').innerHTML = '<p><strong>' + esc(d.siswa.nama) + '</strong> | Kelas ' + d.siswa.kelas + ' | No. Induk ' + esc(d.siswa.noInduk) + '</p><p>' + tglIndo(j.tanggal) + ' ' + badge(j.kelengkapan) + ' ' + badge(j.validasi, j.validasi === 'Valid' ? 'baik' : 'kurang') + '</p>'
      + S.kebiasaan.map(k => '<div class="butir"><strong>' + k.nama + '</strong> ' + badge(j[k.kode].status || 'Belum diisi', j[k.kode].status === 'Ya' ? 'baik' : 'kurang') + '\n' + rincian(j[k.kode]) + '</div>').join('')
      + '<div class="butir"><strong>Refleksi Harian</strong>\n' + rincian(j.refleksi) + '</div><div class="butir"><strong>Tanda tangan wali murid: ' + esc(d.siswa.wali) + '</strong>\n' + (bisaTtd ? kanvasHtml() + '<button type="button" class="tombol tombol-utama" data-aksi="simpan-ttd" data-id="' + esc(j.ID) + '">Simpan Tanda Tangan</button>' : svgTtd(j.ttd)) + '</div>'
      + '<div class="butir"><strong>Riwayat perubahan</strong>\n' + (d.riwayat.map(r => esc(r.waktu + ' | ' + r.oleh + ' | ' + r.keterangan)).join('\n') || 'Belum ada') + '</div>';
    if (bisaTtd) pasangKanvas();
  } catch (e) { tutupModal(); }
}

// ===== AKHIR BLOK: M4_JURNAL =====

// ===== BLOK: M5_MINGGUAN_CATATAN =====
const filterMinggu = x => ({ mingguKe: Number($(x + '-minggu').value), bulan: Number($(x + '-bulan').value), tahun: Number($(x + '-tahun').value), kelas: $(x + '-kelas').value });
async function muatPenilaian(x) {
  const kode = x === 'm' ? 'mingguan' : 'catatan', f = filterMinggu(x);
  if (!await muatTabel('tabel-' + kode, async masih => {
    const d = await api('dataPenilaianMingguan', f);
    if (!masih()) return;
    S[kode] = { data: d.siswa, periode: d.periode };
    renderPenilaian(kode);
  })) sudahDimuat[kode] = false;
}
function renderPenilaian(kode) {
  const d = S[kode].data;
  if (kode === 'catatan') return isiTabel('tabel-catatan', d.map(s => { const c = (s.penilaian || {}).catatan || {}; return [esc(s.noInduk), esc(s.nama), s.kelas, Object.values(c).some(Boolean) ? esc(c.perkembangan || c.saran || 'Sudah diisi') : badge('Belum ada', 'kurang'), tombol('catatan', 'Isi Catatan', s.ID)]; }));
  isiTabel('tabel-mingguan', d.map(s => { const p = s.penilaian; return [esc(s.noInduk), esc(s.nama), s.kelas, esc(s.rekap.keterangan), s.rekap.rekomendasi ? s.rekap.rekomendasi.join(' ') : '-', p ? p.nilai.map(n => n || '-').join(' ') : '-', p ? badge(p.status, p.status === 'Final' ? 'baik' : '') : badge('Belum dinilai', 'kurang'), tombol('nilai', 'Nilai', s.ID)]; }));
}
const FIELD_CATATAN = [['perkembangan', 'Perkembangan siswa'], ['baik', 'Kebiasaan yang sudah baik'], ['tingkatkan', 'Kebiasaan yang perlu ditingkatkan'], ['kendala', 'Kendala yang dialami'], ['saran', 'Saran tindak lanjut']];
const medanCatatan = c => FIELD_CATATAN.map(f => medan(f[1], '<textarea id="n-' + f[0] + '" class="input-teks" maxlength="500">' + esc(c[f[0]] || '') + '</textarea>', 'penuh')).join('');
const bacaCatatan = () => Object.fromEntries(FIELD_CATATAN.map(f => [f[0], $('n-' + f[0]).value]));

function formNilai(kode, id) {
  const s = S[kode].data.find(x => x.ID === id), p = s.penilaian || { nilai: [], catatan: {} }, r = s.rekap;
  let isi = '<form data-form="' + kode + '" data-id="' + esc(id) + '" class="grid-form"><p class="penuh"><strong>' + esc(s.nama) + '</strong><br>' + esc(r.keterangan) + '</p>';
  if (kode === 'mingguan') {
    isi += '<p class="penuh pesan-info">Pertimbangkan A. kedisiplinan dan konsistensi, B. kejujuran laporan dan validasi wali, C. kualitas refleksi diri, lalu tetapkan D. status ketercapaian tiap kebiasaan. Rekomendasi hanya berdasarkan frekuensi.</p>'
      + '<div class="penuh butir"><strong>Refleksi siswa</strong>\n' + (r.refleksi.map(x => tglIndo(x.tanggal) + ': ' + esc([x.berhasil, x.belum, x.perbaiki].filter(Boolean).join(' | '))).join('\n') || 'Belum ada refleksi') + '</div>'
      + S.kebiasaan.map((k, i) => medan(k.nama + '<span>Dilakukan ' + r.frekuensi[i] + ' dari ' + r.hariMinggu + ' hari. Rekomendasi: ' + (r.rekomendasi ? r.rekomendasi[i] : 'belum ada data') + '</span>',
        pilih('n-nilai-' + i, [['', 'Belum dinilai'], [1, '1 Belum Berkembang'], [2, '2 Mulai Berkembang'], [3, '3 Berkembang Sesuai Harapan'], [4, '4 Sangat Berkembang']], s.penilaian ? p.nilai[i] || '' : r.rekomendasi ? r.rekomendasi[i] : ''))).join('');
  }
  // Catatan terisi otomatis dari pengisian jurnal bila belum pernah diisi (Penilaian Mingguan dan Catatan Guru); guru tetap bisa mengedit.
  const otomatis = (kode === 'catatan' || kode === 'mingguan') && !Object.values(p.catatan || {}).some(Boolean) && r.catatanOtomatis;
  if (otomatis) isi += '<p class="penuh pesan-info">Catatan terisi otomatis dari pengisian jurnal siswa minggu ini. Silakan diedit sebelum disimpan.</p>';
  isi += medanCatatan(otomatis || p.catatan || {}) + '<div class="penuh aksi-modal"><button type="button" class="tombol" data-aksi="tutup">Batal</button>'
    + (kode === 'mingguan' ? '<button class="tombol" value="Draft">Simpan Draft</button><button class="tombol tombol-utama" value="Final">Simpan Final</button>' : '<button class="tombol tombol-utama">Simpan Catatan</button>') + '</div></form>';
  bukaModal(kode === 'mingguan' ? 'Penilaian Mingguan' : 'Catatan Guru', isi);
}

const medanTtd = () => medan('Tempat tanda tangan', input('t-tempat', S.pengaturan.tempat, 'required maxlength="60"')) + medan('Tanggal tanda tangan', input('t-tanggal', S.hariIni, 'type="date" required'));
function formExcel() {
  const f = filterMinggu('m');
  bukaModal('Cetak Jurnal Mingguan (Excel)', '<form data-form="excel" class="grid-form">' + medan('Bulan', pilih('t-bulan', daftarBulan(), f.bulan)) + medan('Tahun', pilih('t-tahun', daftarTahun(), f.tahun))
    + medan('Minggu ke', pilih('t-minggu', daftarMinggu(f.bulan, f.tahun), f.mingguKe)) + medan('Kelas', pilih('t-kelas', daftarKelas(true).map(k => k[0] === '' ? ['semua', 'Semua kelas'] : k), f.kelas || 'semua')) + medanTtd() + '<div class="penuh">' + aksiSimpan('Unduh Excel') + '</div></form>');
}

// ===== AKHIR BLOK: M5_MINGGUAN_CATATAN =====

// ===== BLOK: M6_BULANAN =====
async function muatBulanan() {
  const f = { bulan: Number($('b-bulan').value), tahun: Number($('b-tahun').value), kelas: $('b-kelas').value, mingguKe: Number($('b-minggu').value) };
  $('kepala-bulanan').innerHTML = '<tr><th>No. Induk</th><th>Nama</th><th>Kelas</th>' + S.kebiasaan.map(k => '<th>' + k.nama + '</th>').join('') + '<th>Aksi</th></tr>';
  if (!await muatTabel('tabel-bulanan', async masih => {
    const d = await api('dataBulanan', f);
    if (!masih()) return;
    S.bulanan = d;
    isiTabel('tabel-bulanan', d.map(s => [esc(s.noInduk), esc(s.nama), s.kelas].concat(s.kebiasaan.map(k => k.rata === null ? badge('Belum Ada Data') : badge(String(k.rata.toFixed(2)).replace('.', ',') + ' ' + (k.status === 'Sudah Terbiasa' ? 'Sudah' : 'Belum'), k.status === 'Sudah Terbiasa' ? 'baik' : 'kurang')), [tombol('detail-bulan', 'Detail', s.ID)])));
  })) sudahDimuat.bulanan = false;
}
function detailBulanan(id) {
  const s = S.bulanan.find(x => x.ID === id);
  const catatan = d => d.map(c => 'Minggu ' + c.mingguKe + '\n' + esc(c.teks)).join('\n\n') || 'Belum ada catatan';
  bukaModal('Hasil Bulanan', '<p><strong>' + esc(s.nama) + '</strong> | Kelas ' + s.kelas + ' | No. Induk ' + esc(s.noInduk) + '<br>' + BULAN[$('b-bulan').value - 1] + ' ' + esc($('b-tahun').value) + ', ' + s.mingguValid + ' minggu dinilai</p>'
    + s.kebiasaan.map(k => '<div class="butir">' + k.nama + ': <strong>' + (k.rata === null ? '-' : String(k.rata.toFixed(2)).replace('.', ',')) + '</strong> ' + badge(k.status) + '</div>').join('')
    + '<div class="butir"><strong>Kesimpulan</strong>\n' + esc(s.kesimpulan) + '</div><div class="butir"><strong>Catatan perkembangan</strong>\n' + catatan(s.catatan) + '</div><div class="butir"><strong>Referensi catatan bulan sebelumnya</strong>\n' + catatan(s.catatanSebelumnya) + '</div>');
}
function formPdf() {
  const k = $('b-kelas').value || 1;
  bukaModal('Cetak Penilaian Bulanan (PDF)', '<form data-form="pdf" class="grid-form">' + medan('Bulan', pilih('t-bulan', daftarBulan(), $('b-bulan').value)) + medan('Tahun', pilih('t-tahun', daftarTahun(), $('b-tahun').value))
    + medan('Kelas', pilih('t-kelas', daftarKelas(false), k)) + medan('Siswa', pilih('t-siswa', [], '')) + medan('Rata-rata sampai', pilih('t-minggu-bulan', pilihanMingguBulanan, $('b-minggu').value || 4)) + medanTtd() + '<div class="penuh">' + aksiSimpan('Tampilkan Halaman Cetak') + '</div></form>');
  siswaCetak();
}
function siswaCetak() {
  const k = Number($('t-kelas').value);
  $('t-siswa').innerHTML = opsi([['', 'Seluruh siswa di kelas']].concat(S.siswa.filter(s => s.kelas === k && s.status === 'Aktif').map(s => [s.ID, s.nama])));
}
function susunPdf(d) {
  const p = d.pengaturan, titik = '................................';
  const cek = v => v ? '✓' : '';
  $('cetak').innerHTML = '<div class="alat-cetak"><button class="tombol tombol-utama" data-aksi="print">Cetak / Simpan PDF</button><button class="tombol" data-aksi="tutup-cetak">Kembali</button></div>' + d.siswa.map(s =>
    '<div class="lembar"><i class="hiasan h1"></i><i class="hiasan h2"></i><i class="hiasan h3"></i><i class="hiasan h4"></i><div class="kertas">' + (p.logo ? '<img class="air" alt="" src="' + esc(p.logo) + '">' : '')
    + '<div class="judul-cetak">Hasil Pemantauan<br>7 Kebiasaan Anak Indonesia Hebat<br>' + esc(p.namaSekolah) + '<br>Tahun Ajaran ' + esc(p.tahunAjaran) + '</div>'
    + '<div class="identitas"><span>Nama: ' + esc(s.nama) + '</span><span>Kelas: ' + s.kelas + '</span><span>No. Induk: ' + esc(s.noInduk) + '</span></div>'
    + '<div class="baris-bulan"><span class="label-bulan">Bulan :</span><div class="bulan-cetak">' + BULAN.map((b, i) => '<span><i class="kotak">' + cek(i + 1 === d.bulan) + '</i>' + b + '</span>').join('') + '</div></div>'
    + '<div class="periode-cetak">' + (d.sampai >= 4 ? 'Rata-rata seluruh minggu dalam bulan (akhir bulan)' : 'Rata-rata minggu ke-1 sampai ke-' + d.sampai) + '</div>'
    + '<table class="tabel-cetak"><thead><tr><th rowspan="2">No.</th><th rowspan="2">Kebiasaan</th><th colspan="2">Penerapan Tujuh Kebiasaan<br><small>(Tanda ✓ pada kolom yang sesuai)</small></th></tr><tr><th>Belum Terbiasa</th><th>Sudah Terbiasa</th></tr></thead><tbody>'
    + s.kebiasaan.map((k, i) => '<tr><td>' + (i + 1) + '</td><td class="nama">' + k.nama + (k.rata === null ? ' <small>(Belum Dinilai)</small>' : '') + '</td><td>' + cek(k.status === 'Belum Terbiasa') + '</td><td>' + cek(k.status === 'Sudah Terbiasa') + '</td></tr>').join('') + '</tbody></table>'
    + '<div class="ttd-cetak"><div><br>Menyetujui,<br>Wali Murid<div class="ruang-ttd"></div><strong><u>' + esc(s.wali || titik) + '</u></strong></div><div>' + esc(d.tempat) + ', ' + d.tanggalTeks + '<br><br>Guru Kelas ' + d.kelas + '<div class="ruang-ttd"></div><strong><u>' + esc(d.guru.nama || titik) + '</u></strong><br>NIP. ' + esc(d.guru.nip || titik) + '</div></div>'
    + '<div class="kepsek">Mengetahui,<br>Kepala Sekolah<div class="ruang-ttd"></div><strong><u>' + esc(p.kepala) + '</u></strong><br>NIP. ' + esc(p.nipKepala) + '</div>'
    + '<div class="ket-cetak"><strong>Keterangan:</strong><ul><li>Belum Terbiasa, jika anak belum melakukan tujuh kebiasaan secara rutin.</li><li>Sudah Terbiasa, jika anak sudah melakukan tujuh kebiasaan secara rutin.</li><li>Silakan beri tanda ceklis (✓) sesuai pilihan.</li>' + (s.kebiasaan.some(k => k.rata === null) ? '<li>Laporan dibuat berdasarkan data yang tersedia pada tanggal pencetakan. Kebiasaan yang belum dinilai ditandai Belum Dinilai.</li>' : '') + '</ul></div></div></div>').join('');
  $('cetak').classList.remove('disembunyikan');
  const zoom = Math.min(1, (window.innerWidth - 40) / 794);
  $('cetak').querySelectorAll('.lembar').forEach(el => { el.style.zoom = zoom; });
}

// ===== AKHIR BLOK: M6_BULANAN =====

// ===== BLOK: M7_PENGATURAN =====
function muatPengaturan() {
  const p = S.pengaturan;
  $('p-nama').value = p.namaSekolah; $('p-kepala').value = p.kepala; $('p-nip').value = p.nipKepala; $('p-ta').value = p.tahunAjaran; $('p-tempat').value = p.tempat; $('p-ketua').value = p.ketua || ''; $('p-nip-ketua').value = p.nipKetua || ''; $('p-logo').value = '';
  S.logoBaru = p.logo;
  $('pratinjau-logo').innerHTML = logoHtml(p.logo);
}
// Logo diperkecil di browser agar muat dalam satu sel sheet.
function pilihLogo(berkas) {
  const img = new Image(), url = URL.createObjectURL(berkas);
  img.onload = () => {
    const c = document.createElement('canvas');
    let hasil = '';
    for (let sisi = 240; sisi >= 80 && (!hasil || hasil.length > 45000); sisi -= 20) {
      const r = Math.min(1, sisi / Math.max(img.width, img.height));
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      hasil = c.toDataURL('image/png');
    }
    URL.revokeObjectURL(url);
    if (hasil.length > 45000) return tampilkanToast('Logo terlalu rumit. Pakai gambar yang lebih sederhana.', 'error');
    S.logoBaru = hasil;
    $('pratinjau-logo').innerHTML = logoHtml(hasil);
  };
  img.onerror = () => tampilkanToast('Berkas gambar tidak dapat dibaca.', 'error');
  img.src = url;
}

// ===== AKHIR BLOK: M7_PENGATURAN =====

// ===== BLOK: M8_CETAK_JURNAL =====
// Cetak jurnal harian siswa (PDF) dan rekap jurnal mingguan siswa (Excel) dari menu Jurnal 7 KAIH.
const NILAI_SINGKAT = ['', 'Belum', 'Mulai', 'Berkembang', 'Sangat'];
const STATUS_SINGKAT = { 'Sudah Terbiasa': 'Sudah', 'Belum Terbiasa': 'Belum' };
const ambilFilterCetak = () => ({ mingguKe: Number($('t-minggu').value), bulan: Number($('t-bulan').value), tahun: Number($('t-tahun').value), kelas: $('t-kelas').value, siswaId: $('t-siswa').value, tempat: $('t-tempat').value, tanggal: $('t-tanggal').value });

function formCetakJurnal(jenis) {
  const per = S.periode || {};
  const bulan = per.bulan || Number(S.hariIni.slice(5, 7)), tahun = per.tahun || Number(S.hariIni.slice(0, 4));
  const kelas = S.user.role === 'Guru' ? S.kelasSaya : (Number($('j-kelas').value) || 1);
  const pdf = jenis === 'pdf';
  bukaModal(pdf ? 'Cetak Jurnal Harian Siswa (PDF)' : 'Rekap Jurnal Mingguan Siswa (Excel)', '<form data-form="cetak-jurnal-' + jenis + '" class="grid-form">'
    + medan('Bulan', pilih('t-bulan', daftarBulan(), bulan)) + medan('Tahun', pilih('t-tahun', daftarTahun(), tahun))
    + medan('Minggu ke', pilih('t-minggu', daftarMinggu(bulan, tahun), per.mingguKe || 1)) + medan('Kelas', pilih('t-kelas', daftarKelas(false), kelas))
    + medan('Siswa', pilih('t-siswa', [], '')) + medanTtd() + '<div class="penuh">' + aksiSimpan(pdf ? 'Tampilkan Halaman Cetak' : 'Unduh Excel') + '</div></form>');
  siswaCetak();
}
// Daftar minggu ikut berubah saat bulan atau tahun diganti.
function segarkanMingguCetak() {
  if (!$('t-minggu')) return;
  $('t-minggu').innerHTML = opsi(daftarMinggu(Number($('t-bulan').value), Number($('t-tahun').value)), 1);
}

// Satu halaman A4 untuk setiap hari jurnal yang diisi siswa. Isi mengikuti pengisian siswa, tanpa tanda tangan.
function susunJurnalPdf(d) {
  const halaman = [];
  d.siswa.forEach(s => s.hari.filter(h => h.sudahIsi).forEach(h => halaman.push(halamanJurnal(s, h, d))));
  $('cetak').innerHTML = '<div class="alat-cetak"><button class="tombol tombol-utama" data-aksi="print">Cetak / Simpan PDF</button><button class="tombol" data-aksi="tutup-cetak">Kembali</button></div>'
    + (halaman.join('') || '<p style="text-align:center;color:#fff">Belum ada jurnal yang diisi pada minggu ini.</p>');
  $('cetak').classList.remove('disembunyikan');
  const zoom = Math.min(1, (window.innerWidth - 40) / 794);
  $('cetak').querySelectorAll('.lembar').forEach(el => { el.style.zoom = zoom; });
}

function halamanJurnal(s, h, d) {
  const p = d.pengaturan, x = s.siswa;
  const isi = d.kebiasaan.map((nama, i) => {
    const o = h.isi[i] || {}, st = h.kebiasaan[i];
    const label = st === 'Ya' ? '<span class="centang">✓ Ya</span>' : st === 'Tidak' ? '<span class="silang">× Tidak</span>' : '<span class="kosong-cetak">Belum diisi</span>';
    return '<tr><td>' + (i + 1) + '</td><td class="nama">' + nama + '</td><td class="status-cetak">' + label + '</td><td class="rincian-cetak">' + (st ? rincian(o) : 'Belum diisi') + '</td></tr>';
  }).join('');
  const refleksi = rincian(h.refleksi || {});
  const ttd = /^M[0-9ML ]+$/.test(h.ttd || '') ? '<svg viewBox="0 0 600 200" role="img" aria-label="Tanda tangan orang tua" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="' + h.ttd + '"/></svg>' : '';
  return '<div class="lembar lembar-polos"><div class="kertas">'
    + '<div class="judul-cetak judul-jurnal">Jurnal Harian 7 Kebiasaan Anak Indonesia Hebat<br>' + esc(p.namaSekolah) + '<br>Tahun Ajaran ' + esc(p.tahunAjaran) + '</div>'
    + '<div class="identitas"><span>Nama: ' + esc(x.nama) + '</span><span>Kelas: ' + x.kelas + '</span><span>No. Induk: ' + esc(x.noInduk) + '</span><span>Wali Murid: ' + esc(x.wali || '-') + '</span></div>'
    + '<div class="periode-cetak">' + esc(h.namaHari) + ', ' + esc(h.tanggalTeks) + ' &nbsp;|&nbsp; Pengisian: ' + esc(h.kelengkapan || '-') + '</div>'
    + '<table class="tabel-cetak tabel-jurnal-harian"><thead><tr><th>No.</th><th>Kebiasaan</th><th>Status</th><th>Rincian pengisian siswa</th></tr></thead><tbody>' + isi + '</tbody></table>'
    + '<div class="refleksi-blok"><strong>Refleksi</strong><div class="isi-refleksi' + (refleksi === 'Tidak ada rincian' ? ' redup' : '') + '">' + (refleksi === 'Tidak ada rincian' ? 'Belum ada refleksi.' : refleksi) + '</div></div>'
    + '<p class="ket-kecil">Dicetak dari data pengisian jurnal harian siswa. ✓ Ya: dilakukan. × Tidak: tidak dilakukan.</p>'
    + '<div class="ttd-ortu"><div class="ttd-ortu-kotak">' + ttd + '</div><div class="ttd-ortu-label">Orang Tua/Wali Murid</div><div class="ttd-ortu-nama">' + esc(x.wali || '................................') + '</div></div>'
    + '</div></div>';
}

// ===== AKHIR BLOK: M8_CETAK_JURNAL =====

// ===== BLOK: M9_LAPORAN_BULANAN =====
// Laporan perkembangan pembiasaan 7 KAIH (PDF, Admin): grafik dan rekap global kelas 1 sampai 6.
// Data dari dataLaporanBulanan (server), sehingga sinkron dengan jurnal dan penilaian.
const KOP_LOGO = 'data:image/jpeg;base64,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';
const WARNA_KELAS = ['#5646c4', '#1f9d8b', '#e0a100', '#d6455d', '#3b82f6', '#6b7280'];
const angkaPersenLap = v => v === null || v === undefined ? '-' : String(Number(v).toFixed(1)).replace('.', ',') + '%';

function formLaporanBulanan() {
  bukaModal('Cetak Laporan Bulanan (PDF)', '<form data-form="laporan-bulanan" class="grid-form">'
    + medan('Bulan', pilih('t-bulan', daftarBulan(), $('b-bulan').value)) + medan('Tahun', pilih('t-tahun', daftarTahun(), $('b-tahun').value))
    + medan('Kelas', pilih('t-kelas', daftarKelas(true), $('b-kelas').value)) + medanTtd()
    + '<p class="penuh redup">Laporan berisi grafik dan rekap perkembangan pembiasaan. Pilih "Semua kelas" untuk membandingkan kelas 1 sampai 6.</p>'
    + '<div class="penuh">' + aksiSimpan('Tampilkan Laporan') + '</div></form>');
}

function kopLaporan() {
  return '<div class="kop-laporan"><img class="kop-logo" alt="Logo sekolah" src="' + KOP_LOGO + '">'
    + '<div class="kop-teks"><div>PEMERINTAH KABUPATEN TUBAN</div><div>DINAS PENDIDIKAN</div><div class="kop-nama">UPT SD NEGERI SIDOREJO 1</div><div>KECAMATAN TUBAN</div>'
    + '<div class="kop-kecil">Jalan Majapahit Gg. II Nomor 568, Kecamatan Tuban, Kabupaten Tuban Jawa Timur</div>'
    + '<div class="kop-kecil">Telepon (0356) 8833413, Website: https://sdnsidorejo1tuban.sch.id/ Kode Pos 62315</div></div><span></span></div><div class="kop-garis"></div>';
}

// Grafik batang: x = tujuh kebiasaan, satu batang per kelas (persentase siswa Sudah Terbiasa).
function grafikLaporan(d) {
  const W = 680, H = 290, L = 44, R = 10, T = 12, B = 84;
  const pw = W - L - R, ph = H - T - B;
  const grupW = pw / d.kebiasaan.length, lebar = grupW * 0.8 / d.kelas.length;
  const y = v => T + ph - (v / 100) * ph;
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="grafik-laporan" role="img" aria-label="Grafik persentase siswa sudah terbiasa per kebiasaan dan kelas">';
  [0, 25, 50, 75, 100].forEach(g => {
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g).toFixed(1) + '" y2="' + y(g).toFixed(1) + '" class="garis-bantu"/>'
      + '<text x="' + (L - 6) + '" y="' + (y(g) + 3).toFixed(1) + '" text-anchor="end" class="label-sumbu">' + g + '%</text>';
  });
  d.kebiasaan.forEach((nama, i) => {
    const x0 = L + i * grupW + grupW * 0.1;
    d.kelas.forEach((k, j) => {
      const v = k.ringkas.persen[i];
      if (v === null) return;
      const x = x0 + j * lebar, h = ph * v / 100;
      s += '<rect x="' + x.toFixed(1) + '" y="' + (T + ph - h).toFixed(1) + '" width="' + (lebar * 0.92).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + WARNA_KELAS[k.kelas - 1] + '"><title>Kelas ' + k.kelas + ' - ' + esc(nama) + ': ' + angkaPersenLap(v) + '</title></rect>';
    });
    s += '<text transform="translate(' + (L + i * grupW + grupW / 2).toFixed(1) + ',' + (T + ph + 10) + ') rotate(35)" class="label-sumbu">' + (i + 1) + '. ' + esc(nama) + '</text>';
  });
  return s + '</svg>';
}

function tabelRingkasLaporan(d) {
  const baris = (label, r, tebal) => '<tr' + (tebal ? ' class="total"' : '') + '><td>' + label + '</td><td class="tengah">' + r.siswaAktif + '</td><td class="tengah">' + r.dinilai + '</td>'
    + r.persen.map(v => '<td class="tengah">' + angkaPersenLap(v) + '</td>').join('') + '<td class="tengah"><b>' + angkaPersenLap(r.rataPersen) + '</b></td></tr>';
  return '<table class="tabel-ringkas"><thead><tr><th rowspan="2">Kelas</th><th rowspan="2">Siswa aktif</th><th rowspan="2">Sudah dinilai</th><th colspan="7">Persentase siswa sudah terbiasa (nomor sesuai daftar di bawah)</th><th rowspan="2">Rata-rata</th></tr>'
    + '<tr>' + d.kebiasaan.map((n, i) => '<th>' + (i + 1) + '</th>').join('') + '</tr></thead><tbody>'
    + d.kelas.map(k => baris('Kelas ' + k.kelas, k.ringkas, false)).join('') + baris('Seluruh kelas', d.total, true) + '</tbody></table>';
}

const ttdLaporan = d => '<div class="ttd-laporan"><div><p>Mengetahui,<br>Kepala Sekolah</p><div class="ruang-ttd"></div><p><b><u>' + esc(d.kepala || '-') + '</u></b><br>NIP. ' + esc(d.nipKepala || '-') + '</p></div>'
  + '<div><p>' + esc(d.tempat) + ', ' + esc(d.tanggalTeks) + '<br>Ketua Pelaksana 7 KAIH,</p><div class="ruang-ttd"></div><p><b><u>' + esc(d.ketua || '-') + '</u></b><br>NIP. ' + esc(d.nipKetua || '-') + '</p></div></div>';

// Satu laporan untuk seluruh kelas. Header dan footer berulang di setiap halaman lewat thead dan tfoot.
function halamanLaporan(d) {
  const legenda = d.kelas.map(k => '<span><i style="background:' + WARNA_KELAS[k.kelas - 1] + '"></i>Kelas ' + k.kelas + '</span>').join('');
  return '<section class="lap"><table class="tabel-bungkus">'
    + '<thead><tr><th><div class="hdr-laporan"><span>Laporan Perkembangan Pembiasaan 7 Kebiasaan</span><span>' + esc(d.namaBulan) + ' ' + d.tahun + ' · Tahun Ajaran ' + esc(d.tahunAjaran) + '</span></div></th></tr></thead>'
    + '<tfoot><tr><td>Dicetak pada ' + esc(d.tanggalTeks) + ' · Jurnal 7 Kebiasaan Anak Indonesia Hebat · ' + esc(d.namaSekolah) + '</td></tr></tfoot><tbody>'
    + '<tr><td>' + kopLaporan() + '<h3 class="judul-laporan">GRAFIK DAN REKAP PERKEMBANGAN PEMBIASAAN<br>JURNAL 7 KEBIASAAN ANAK INDONESIA HEBAT<br>KELAS 1 SAMPAI 6</h3></td></tr>'
    + '<tr><td><h4 class="sub-laporan">Grafik persentase siswa yang sudah terbiasa per kebiasaan</h4>' + grafikLaporan(d)
    + '<div class="legenda-laporan">' + legenda + '</div>'
    + '<p class="kecil">' + d.kebiasaan.map((n, i) => (i + 1) + '. ' + esc(n)).join(' · ') + '</p></td></tr>'
    + '<tr><td><h4 class="sub-laporan">Rekap per kelas</h4>' + tabelRingkasLaporan(d) + '</td></tr>'
    + '<tr><td><h4 class="sub-laporan">Keterangan</h4><ol class="ket-laporan">' + d.keterangan.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol></td></tr>'
    + '<tr><td>' + ttdLaporan(d) + '</td></tr>'
    + '</tbody></table></section>';
}

function susunLaporanBulanan(d) {
  pasangMarginLaporan(true);
  $('cetak').innerHTML = '<div class="alat-cetak"><button class="tombol tombol-utama" data-aksi="print">Cetak / Simpan PDF</button><button class="tombol" data-aksi="tutup-cetak">Kembali</button></div>' + halamanLaporan(d);
  $('cetak').classList.remove('disembunyikan');
  const zoom = Math.min(1, (window.innerWidth - 40) / 794);
  $('cetak').querySelectorAll('.lap').forEach(el => { el.style.zoom = zoom; });
}
// Margin A4 untuk laporan hanya dipasang selama laporan terbuka, agar cetak lain tetap tanpa margin.
function pasangMarginLaporan(aktif) {
  const lama = document.getElementById('gaya-laporan');
  if (lama) lama.remove();
  if (!aktif) return;
  const gaya = document.createElement('style');
  gaya.id = 'gaya-laporan';
  gaya.textContent = '@media print{@page{size:A4 portrait;margin:12mm}}';
  document.head.appendChild(gaya);
}
// ===== AKHIR BLOK: M9_LAPORAN_BULANAN =====

// ===== BLOK: SISWA =====
function renderBeranda() {
  const b = S.beranda, p = b.profil, h = b.hariIni;
  $('hal-beranda').innerHTML = '<div class="sapaan">' + logoHtml(S.pengaturan.logo) + '<div><h2>Halo, ' + esc(p.nama) + '!</h2>Kelas ' + p.kelas + ' | ' + esc(S.pengaturan.namaSekolah) + '<br>Tahun Ajaran ' + esc(S.pengaturan.tahunAjaran) + '</div></div>'
    + '<div class="kartu tumpuk"><div class="baris antara"><strong>Jurnal hari ini, ' + tglIndo(S.hariIni) + '</strong>' + (h ? badge(h.validasi === 'Valid' ? 'Sudah diisi dan ditandatangani' : 'Sudah diisi, belum ditandatangani', h.validasi === 'Valid' ? 'baik' : '') : badge('Belum diisi', 'kurang')) + '</div><button class="tombol tombol-besar" data-menu="isi">' + (h ? 'UBAH JURNAL HARI INI' : 'ISI JURNAL HARIAN') + '</button></div>'
    + '<div class="grid-dua"><div class="kartu tumpuk"><h3>Progres bulan ini: ' + persen(b.progresBulan) + '</h3><div class="progres"><div style="width:' + Number(b.progresBulan || 0) + '%"></div></div><p><span class="angka">' + b.jumlahHari + '</span>hari sudah mengisi jurnal tahun ajaran ini</p></div><div class="kartu" id="kartu-kalender"></div></div>'
    + '<div class="kartu"><h3>Tujuh kebiasaan anak hebat</h3><div class="ilustrasi">' + S.kebiasaan.map((k, i) => '<div class="kebiasaan"><span class="bulatan w' + i + '">' + ikon(IKON[i]) + '</span>' + k.nama + '</div>').join('') + '</div></div>';
  renderKalender(S.hariIni.slice(0, 7));
}
function renderKalender(ym) {
  const [t, b] = ym.split('-').map(Number);
  const geser = n => new Date(Date.UTC(t, b - 1 + n, 1)).toISOString().slice(0, 7);
  const isi = new Set(S.beranda.riwayat.map(j => j.tanggal));
  let sel = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(x => '<span class="hari">' + x + '</span>').join('') + '<span></span>'.repeat((new Date(Date.UTC(t, b - 1, 1)).getUTCDay() + 6) % 7);
  for (let i = 1; i <= new Date(Date.UTC(t, b, 0)).getUTCDate(); i++) { const d = ym + '-' + String(i).padStart(2, '0'); sel += '<span class="' + (isi.has(d) ? 'isi ' : '') + (d === S.hariIni ? 'kini' : '') + '">' + i + '</span>'; }
  $('kartu-kalender').innerHTML = '<div class="baris antara">' + tombol('kalender', '&lsaquo;', geser(-1)) + '<strong>' + BULAN[b - 1] + ' ' + t + '</strong>' + tombol('kalender', '&rsaquo;', geser(1)) + '</div><div class="kalender">' + sel + '</div><p class="redup">Kotak hijau berarti jurnal sudah diisi.</p>';
}
function renderRiwayat() {
  isiTabel('tabel-riwayat', S.beranda.riwayat.map(j => [tglIndo(j.tanggal), j.kebiasaan.split('1').length - 1 + ' dari 7', badge(j.kelengkapan, j.kelengkapan === 'Lengkap' ? 'baik' : 'kurang'), badge(j.validasi, j.validasi === 'Valid' ? 'baik' : 'kurang'), tombol('detail', 'Lihat', j.ID)]), 'Belum ada jurnal');
}

const KOLOM_ISI = {
  bangun: [['jam', 'time', 'Jam bangun tidur sebenarnya'], ['sendiri', ['Sendiri', 'Dibangunkan'], 'Bangun sendiri atau dibangunkan?'], ['rapikan', ['Ya', 'Tidak'], 'Merapikan tempat tidur?'], ['siap', ['Ya', 'Tidak'], 'Bersiap ke sekolah sendiri?'], ['catatan', 'teks', 'Catatan singkat']],
  ibadah: [['kegiatan', 'cek', 'Pilih ibadah yang kamu lakukan'], ['catatan', 'teks', 'Keterangan']],
  olahraga: [['kegiatan', 'cek', 'Pilih aktivitasmu'], ['durasi', 'number', 'Durasi olahraga (menit)'], ['catatan', 'teks', 'Keterangan']],
  makan: [['kegiatan', 'cek', 'Pilih yang kamu lakukan'], ['keterangan', 'teks', 'Makanan apa yang kamu makan?']],
  belajar: [['kegiatan', 'cek', 'Pilih kegiatan belajarmu'], ['durasi', 'number', 'Durasi belajar (menit)'], ['dipelajari', 'teks', 'Apa yang dipelajari hari ini?']],
  masyarakat: [['kegiatan', 'cek', 'Pilih kegiatanmu'], ['keterangan', 'teks', 'Ceritakan kegiatanmu']],
  tidur: [['jam', 'time', 'Jam tidur malam sebenarnya'], ['tepat', ['Ya', 'Tidak'], 'Tidur tepat waktu?'], ['hp', ['Ya', 'Tidak'], 'Memakai HP sebelum tidur?'], ['catatan', 'teks', 'Catatan tambahan']],
  refleksi: [['berhasil', 'teks', 'Kebiasaan baik apa yang paling berhasil saya lakukan hari ini?'], ['belum', 'teks', 'Apa yang belum bisa saya lakukan?'], ['perbaiki', 'teks', 'Apa yang ingin saya perbaiki besok?']]
};
const pilihan = (jenis, nama, nilai, label, aktif) => '<label class="opsi"><input type="' + jenis + '" name="' + nama + '" value="' + esc(nilai) + '"' + (aktif ? ' checked' : '') + '><span>' + esc(label) + '</span></label>';
// Tanggal jurnal bisa dipilih bebas sampai hari ini; jurnal yang sudah ada pada tanggal itu dimuat.
async function muatIsi(tanggal) {
  const tgl = tanggal || S.isiTanggal || S.hariIni;
  S.isiTanggal = tgl;
  $('hal-isi').innerHTML = '<p class="redup">Memuat...</p>';
  let lama = null;
  try { lama = await api('jurnalSiswaPada', tgl); }
  catch (e) { sudahDimuat.isi = false; $('hal-isi').innerHTML = '<p class="redup">Gagal memuat. Buka menu ini lagi.</p>'; return; }
  const kartu = S.kebiasaan.map(k => ({ kode: k.kode, nama: k.nama })).concat([{ kode: 'refleksi', nama: 'Refleksi Harian' }]);
  $('hal-isi').innerHTML = '<div class="baris antara"><h2>Jurnal ' + tglIndo(tgl) + '</h2><label class="medan">Tanggal jurnal<input type="date" id="isi-tanggal" class="input-teks" value="' + tgl + '" max="' + S.hariIni + '"></label></div><div class="langkah">' + kartu.concat([0]).map((k, i) => '<button type="button" data-aksi="langkah" data-id="' + i + '" aria-label="Langkah ' + (i + 1) + '">' + (i + 1) + '</button>').join('') + '</div><form data-form="jurnal" class="tumpuk">'
    + kartu.map((k, i) => {
      const v = lama ? lama[k.kode] : {};
      let h = '<div class="kartu tumpuk kartu-langkah"><div class="baris"><span class="bulatan w' + (i % 7) + '">' + ikon(IKON[i] || 'bintang') + '</span><h3>' + k.nama + '</h3></div>';
      if (k.kode !== 'refleksi') h += '<div class="opsi-grid">' + pilihan('radio', k.kode + '.status', 'Ya', 'Ya, sudah melakukan', v.status === 'Ya') + pilihan('radio', k.kode + '.status', 'Tidak', 'Tidak, belum melakukan', v.status === 'Tidak') + '</div>';
      h += KOLOM_ISI[k.kode].map(([kunci, jenis, label]) => {
        const nama = k.kode + '.' + kunci, isi = v[kunci] === undefined ? '' : v[kunci];
        if (jenis === 'cek') return '<strong>' + label + '</strong><div class="opsi-grid">' + S.aktivitas[k.kode].map(a => pilihan('checkbox', nama, a, a, (v.kegiatan || []).includes(a))).join('') + '</div>';
        if (Array.isArray(jenis)) return '<strong>' + label + '</strong><div class="opsi-grid">' + jenis.map(a => pilihan('radio', nama, a, a, isi === a)).join('') + '</div>';
        if (jenis === 'teks') return medan(label, '<textarea name="' + nama + '" class="input-teks" maxlength="' + (k.kode === 'refleksi' || kunci === 'dipelajari' ? 500 : 300) + '">' + esc(isi) + '</textarea>');
        return medan(label, '<input name="' + nama + '" type="' + jenis + '" class="input-teks" value="' + esc(isi) + '"' + (jenis === 'number' ? ' min="0" max="600" step="1"' : '') + '>');
      }).join('');
      return h + '</div>';
    }).join('')
    + '<div class="kartu tumpuk kartu-langkah"><h3>Tanda Tangan Wali Murid</h3><p>Nama wali murid: <strong>' + esc(S.beranda.profil.wali) + '</strong></p>' + (lama && lama.ttd ? '<p class="redup">Sudah ditandatangani. Jika isi jurnal diubah, wali murid perlu tanda tangan lagi.</p>' + svgTtd(lama.ttd) : '') + kanvasHtml() + '<p class="redup">Tanpa tanda tangan, jurnal tersimpan sebagai Belum Valid.</p></div>'
    + '<div class="baris antara"><button type="button" class="tombol" data-aksi="mundur">Sebelumnya</button><button type="button" class="tombol tombol-utama" data-aksi="maju">Berikutnya</button></div>'
    + '<div class="simpan-jurnal"><button class="tombol tombol-besar">Simpan Jurnal</button><p id="pesan-simpan" class="pesan-simpan" role="status" aria-live="polite"></p></div></form>';
  pasangKanvas();
  keLangkah(0);
}
function keLangkah(n) {
  const kartu = $('hal-isi').querySelectorAll('.kartu-langkah');
  S.langkah = Math.max(0, Math.min(kartu.length - 1, n));
  kartu.forEach((k, i) => k.classList.toggle('disembunyikan', i !== S.langkah));
  $('hal-isi').querySelectorAll('.langkah button').forEach((b, i) => { b.classList.toggle('aktif', i === S.langkah); b.classList.toggle('terisi', !!kartu[i].querySelector('input:checked')); });
  $('hal-isi').querySelector('[data-aksi=mundur]').disabled = S.langkah === 0;
  $('hal-isi').querySelector('[data-aksi=maju]').disabled = S.langkah === kartu.length - 1;
}
function bacaJurnal(form) {
  const d = { ttd: jalurTtd() };
  Object.keys(KOLOM_ISI).forEach(k => { d[k] = { kegiatan: [] }; });
  new FormData(form).forEach((v, nama) => { const [k, x] = nama.split('.'); if (x === 'kegiatan') d[k].kegiatan.push(v); else d[k][x] = v; });
  return d;
}

// Tanda tangan disimpan sebagai jalur garis pada bidang 600 x 200.
let goresan = [], kanvas = null;
const kanvasHtml = () => '<canvas class="kanvas-ttd" width="600" height="200" aria-label="Area tanda tangan wali murid"></canvas><div class="baris"><button type="button" class="tombol" data-aksi="ttd-hapus">Hapus Tanda Tangan</button><button type="button" class="tombol" data-aksi="ttd-ulang">Ulangi Goresan Terakhir</button></div>';
// Sederhanakan garis (Ramer-Douglas-Peucker) agar jalur tanda tangan tetap ringkas walau gambarnya detail.
function sederhanakanGaris(pts, toleransi) {
  if (pts.length < 3) return pts;
  const jarak = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    if (!l2) return Math.hypot(p[0] - a[0], p[1] - a[1]);
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  };
  const n = pts.length - 1;
  let maks = 0, idx = 0;
  for (let i = 1; i < n; i++) { const d = jarak(pts[i], pts[0], pts[n]); if (d > maks) { maks = d; idx = i; } }
  if (maks <= toleransi) return [pts[0], pts[n]];
  return sederhanakanGaris(pts.slice(0, idx + 1), toleransi).slice(0, -1).concat(sederhanakanGaris(pts.slice(idx), toleransi));
}
const jalurTtd = () => goresan.map(g => {
  const s = g.length > 1 ? sederhanakanGaris(g, 1.5) : [g[0], g[0]];
  return 'M' + s[0].join(' ') + s.slice(1).map(p => 'L' + p.join(' ')).join('');
}).join('');
function gambarTtd() {
  const c = kanvas.getContext('2d');
  c.clearRect(0, 0, 600, 200); c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round';
  goresan.forEach(g => { c.beginPath(); c.moveTo(...g[0]); g.forEach(p => c.lineTo(...p)); c.stroke(); });
}
function pasangKanvas() {
  const semua = document.querySelectorAll('.kanvas-ttd');
  kanvas = semua[semua.length - 1]; goresan = [];
  let aktif = false;
  const titik = e => { const r = kanvas.getBoundingClientRect(); return [Math.max(0, Math.min(600, Math.round((e.clientX - r.left) * 600 / r.width))), Math.max(0, Math.min(200, Math.round((e.clientY - r.top) * 200 / r.height)))]; };
  kanvas.onpointerdown = e => { aktif = true; kanvas.setPointerCapture(e.pointerId); goresan.push([titik(e)]); gambarTtd(); };
  kanvas.onpointermove = e => {
    if (!aktif) return;
    const g = goresan[goresan.length - 1], p = titik(e), q = g[g.length - 1];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 6) { g.push(p); gambarTtd(); }
  };
  kanvas.onpointerup = kanvas.onpointercancel = () => { aktif = false; };
}

// ===== AKHIR BLOK: SISWA =====

// ===== BLOK: APP_ROUTING =====
const PEMUAT = {
  dashboard: () => muatDashboard(true), guru: muatGuru, siswa: () => muatSiswa(true), jurnal: muatJurnal, mingguan: () => muatPenilaian('m'), catatan: () => muatPenilaian('c'), bulanan: muatBulanan, pengaturan: muatPengaturan,
  beranda: renderBeranda, isi: muatIsi, riwayat: renderRiwayat
};

async function segarkanSiswa() { S.siswa = await api('daftarSiswa'); isiPilihanSiswa(); renderSiswa(); basi(); }

const AKSI = {
  'tutup': () => tutupModal(),
  'keluar': async (id, b) => { await denganLoading(b, 'Keluar...', () => api('keluar')); keluarKeLogin(); muatPublik(); },
  'ganti-pw': formGantiPassword,
  'lainnya': () => $('lembar-menu').classList.toggle('disembunyikan'),
  'muat-ulang': () => muatDashboard(false),
  'guru-form': id => { if (!S.guru || !sudahDimuat.guru) return; formGuru(id); },
  'siswa-form': formSiswa,
  'tab-kelas': id => { S.tabKelas = id; renderTab(); renderSiswa(); },
  'reset-guru': id => formReset('guru', id),
  'reset-siswa': id => formReset('siswa', id),
  'reset-kelas': () => {
    const k = S.tabKelas;
    if (!k) return tampilkanToast('Pilih tab kelas terlebih dahulu.', 'error');
    konfirmasi('Semua password siswa Kelas ' + k + ' akan diganti dan siswa harus masuk ulang. Lanjutkan?', 'Reset Password', async () => tampilAkun(await api('resetPasswordSiswa', { kelas: k })));
  },
  'unduh-akun': () => unduh(S.berkasAkun),
  'status-guru': (id, b) => ubahStatus(S.guru.find(x => x.ID === id), b, muatGuru),
  'status-siswa': (id, b) => ubahStatus(S.siswa.find(x => x.ID === id), b, segarkanSiswa),
  'guru-hapus': id => konfirmasi('Hapus guru ' + S.guru.find(x => x.ID === id).nama + '?', 'Hapus', async () => { await api('hapusGuru', id); tutupModal(); tampilkanToast('Data guru dihapus.'); basi(); await muatGuru(); }),
  'siswa-hapus': id => konfirmasi('Hapus siswa ' + S.siswa.find(x => x.ID === id).nama + '?', 'Hapus', async () => { await api('hapusSiswa', id); tutupModal(); tampilkanToast('Data siswa dihapus.'); await segarkanSiswa(); }),
  'detail': detail,
  'nilai': id => formNilai('mingguan', id),
  'catatan': id => formNilai('catatan', id),
  'detail-bulan': detailBulanan,
  'cetak-excel': formExcel,
  'cetak-pdf': formPdf,
  'laporan-bulanan': formLaporanBulanan,
  'cetak-jurnal-pdf': () => formCetakJurnal('pdf'),
  'cetak-jurnal-excel': () => formCetakJurnal('excel'),
  'print': () => window.print(),
  'tutup-cetak': () => { pasangMarginLaporan(false); $('cetak').classList.add('disembunyikan'); $('cetak').innerHTML = ''; },
  'hapus-logo': () => { S.logoBaru = ''; $('p-logo').value = ''; $('pratinjau-logo').innerHTML = logoHtml(''); },
  'kalender': renderKalender,
  'langkah': id => keLangkah(Number(id)),
  'maju': () => keLangkah(S.langkah + 1),
  'mundur': () => keLangkah(S.langkah - 1),
  'ttd-hapus': () => { goresan = []; gambarTtd(); },
  'ttd-ulang': () => { goresan.pop(); gambarTtd(); },
  'simpan-ttd': (id, b) => {
    if (!goresan.length) return tampilkanToast('Tanda tangan wali murid belum diisi.', 'error');
    denganLoading(b, 'Menyimpan...', async () => { const r = await api('tandaTanganiJurnal', id, jalurTtd()); terimaJurnal(r, 'Tanda tangan tersimpan.'); });
  }
};
function ubahStatus(x, b, sesudah) {
  const baru = x.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
  konfirmasi((baru === 'Nonaktif' ? 'Nonaktifkan' : 'Aktifkan') + ' akun ' + x.nama + '?', 'Ya, ubah', async () => { await api('ubahStatusPengguna', x.userId, baru); tutupModal(); tampilkanToast('Status akun diperbarui.'); basi(); await sesudah(); });
}
function terimaJurnal(r, pesan) {
  S.beranda = r.beranda;
  S.isiTanggal = S.hariIni;
  tutupModal();
  sudahDimuat = {};
  tampilkanToast(pesan);
  buka('beranda');
}

const FORM = {
  'ganti-pw': async () => {
    if ($('pw-baru').value !== $('pw-ulang').value) return tampilkanToast('Ulangi password tidak sama.', 'error');
    await api('gantiPasswordSaya', $('pw-lama').value, $('pw-baru').value); tutupModal(); tampilkanToast('Password diganti.');
  },
  guru: async f => {
    const baru = $('f-password') ? passwordForm() : '';
    if (baru === null) return;
    const r = await api('simpanGuru', { ID: f.dataset.id, nama: $('f-nama').value, nip: $('f-nip').value, kelas: $('f-kelas').value, username: $('f-username').value, password: baru });
    S.guru = S.guru.filter(x => x.ID !== r.guru.ID).concat(r.guru).sort((a, b) => a.kelas - b.kelas);
    renderGuru(); basi(); tampilkanToast('Data guru disimpan.');
    if (r.akun) tampilAkun(r); else tutupModal();
  },
  siswa: async f => {
    const baru = $('f-password') ? passwordForm() : '';
    if (baru === null) return;
    const r = await api('simpanSiswa', { ID: f.dataset.id, noInduk: $('f-induk').value, nama: $('f-nama').value, jk: $('f-jk').value, agama: $('f-agama').value, kelas: $('f-kelas').value, wali: $('f-wali').value, username: $('f-username').value, password: baru });
    S.siswa = S.siswa.filter(x => x.ID !== r.siswa.ID).concat(r.siswa).sort((a, b) => a.kelas - b.kelas || a.nama.localeCompare(b.nama));
    renderSiswa(); isiPilihanSiswa(); basi(); tampilkanToast('Data siswa disimpan.');
    if (r.akun) tampilAkun(r); else tutupModal();
  },
  reset: async f => {
    const pw = passwordForm();
    if (pw === null) return;
    const x = (f.dataset.jenis === 'guru' ? S.guru : S.siswa).find(v => v.ID === f.dataset.id);
    tampilAkun(f.dataset.jenis === 'guru' ? await api('resetPasswordPengguna', x.userId, pw) : await api('resetPasswordSiswa', { siswaId: x.ID, password: pw }));
  },
  mingguan: async (f, tombolKirim) => {
    const p = S.mingguan.periode;
    const r = await api('simpanPenilaian', { siswaId: f.dataset.id, mingguKe: p.mingguKe, bulan: p.bulan, tahun: p.tahun, nilai: S.kebiasaan.map((k, i) => $('n-nilai-' + i).value || null), status: tombolKirim.value || 'Draft', catatan: bacaCatatan() });
    terapkanPenilaian('mingguan', r, 'Penilaian disimpan.');
  },
  catatan: async f => {
    const p = S.catatan.periode;
    const r = await api('simpanCatatan', { siswaId: f.dataset.id, mingguKe: p.mingguKe, bulan: p.bulan, tahun: p.tahun, catatan: bacaCatatan() });
    terapkanPenilaian('catatan', r, 'Catatan disimpan.');
  },
  excel: async () => {
    unduh(await api('eksporMingguan', { mingguKe: Number($('t-minggu').value), bulan: Number($('t-bulan').value), tahun: Number($('t-tahun').value), kelas: $('t-kelas').value, tempat: $('t-tempat').value, tanggal: $('t-tanggal').value }));
    tutupModal(); tampilkanToast('Berkas Excel diunduh.');
  },
  pdf: async () => {
    const d = await api('dataCetakBulanan', { bulan: Number($('t-bulan').value), tahun: Number($('t-tahun').value), kelas: $('t-kelas').value, siswaId: $('t-siswa').value, mingguKe: Number($('t-minggu-bulan').value), tempat: $('t-tempat').value, tanggal: $('t-tanggal').value });
    tutupModal(); susunPdf(d);
  },
  'cetak-jurnal-pdf': async () => {
    const d = await api('dataCetakJurnal', ambilFilterCetak());
    tutupModal(); susunJurnalPdf(d);
  },
  'cetak-jurnal-excel': async () => {
    unduh(await api('eksporRekapJurnal', ambilFilterCetak()));
    tutupModal(); tampilkanToast('Berkas Excel diunduh.');
  },
  'laporan-bulanan': async () => {
    const d = await api('dataLaporanBulanan', { bulan: Number($('t-bulan').value), tahun: Number($('t-tahun').value), kelas: $('t-kelas').value, tempat: $('t-tempat').value, tanggal: $('t-tanggal').value });
    tutupModal(); susunLaporanBulanan(d);
  },
  jurnal: async f => {
    const pesanSimpan = $('pesan-simpan');
    const tampilPesan = teks => { if (pesanSimpan) pesanSimpan.textContent = teks; };
    tampilPesan('');
    if (!f.querySelector('input[name$=".status"]:checked')) {
      const teks = 'Pilih Ya atau Tidak pada minimal satu kebiasaan.';
      tampilPesan(teks);
      return tampilkanToast(teks, 'error');
    }
    try {
      const r = await api('simpanJurnal', Object.assign(bacaJurnal(f), { tanggal: S.isiTanggal }));
      terimaJurnal(r, r.jurnal.validasi === 'Valid' ? 'Hebat! Jurnal tersimpan dan tervalidasi.' : 'Jurnal tersimpan, belum ditandatangani wali murid.');
    } catch (e) {
      tampilPesan('Jurnal belum tersimpan. ' + (e.message || 'Silakan coba lagi.'));
    }
  }
};
function terapkanPenilaian(kode, r, pesan) {
  S[kode].data.find(s => s.ID === r.siswaId).penilaian = r.penilaian;
  renderPenilaian(kode); basi(); tutupModal(); tampilkanToast(pesan);
}

document.addEventListener('click', e => {
  const role = e.target.closest('[data-role]');
  if (role) {
    roleLogin = role.dataset.role;
    document.querySelectorAll('[data-role]').forEach(b => b.classList.toggle('aktif', b === role));
    $('btn-login').textContent = 'Masuk sebagai ' + roleLogin;
    const siswa = roleLogin === 'Siswa';
    $('login-username').classList.toggle('disembunyikan', siswa);
    $('login-siswa').classList.toggle('disembunyikan', !siswa);
    $('input-password').inputMode = siswa ? 'numeric' : 'text';
    $('input-password').maxLength = siswa ? 6 : 100;
    $('input-password').value = '';
    return;
  }
  const menu = e.target.closest('[data-menu]');
  if (menu) return buka(menu.dataset.menu);
  const el = e.target.closest('[data-aksi]');
  if (el) AKSI[el.dataset.aksi](el.dataset.id || '', el);
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, btn = e.submitter || f.querySelector('button:not([type=button])');
  if (f.id === 'form-login') return masuk();
  if (f.id === 'form-filter-jurnal') return denganLoading($('btn-jurnal'), 'Memuat...', muatJurnal);
  if (f.id === 'form-pengaturan') return denganLoading($('btn-pengaturan'), 'Menyimpan...', async () => {
    S.pengaturan = await api('simpanPengaturan', { namaSekolah: $('p-nama').value, logo: S.logoBaru, kepala: $('p-kepala').value, nipKepala: $('p-nip').value, tahunAjaran: $('p-ta').value, tempat: $('p-tempat').value, ketua: $('p-ketua').value, nipKetua: $('p-nip-ketua').value });
    terapkanIdentitas(); muatPengaturan(); siapkanFilter(); basi(); tampilkanToast('Pengaturan disimpan.');
  });
  denganLoading(btn, 'Memproses...', () => FORM[f.dataset.form](f, btn));
});

document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'login-kelas') return muatNamaLogin();
  if (id === 'isi-tanggal') return muatIsi(e.target.value);
  if (['d-kelas', 'd-bulan', 'd-ta'].includes(id)) return muatDashboard(false);
  if (id === 'd-siswa') return gambarSiswa();
  if (id === 'g-kelas') return renderGuru();
  if (id === 'j-kelas') return isiPilihanSiswa();
  if (id === 'j-tanggal') return sinkronTanggalJurnal();
  if (id === 'j-bulan' || id === 'j-tahun') { $('j-tanggal').value = ''; return segarkanMingguJurnal(); }
  if (id === 'j-minggu') return $('j-tanggal').value = '';
  if (/^[mc]-(minggu|bulan|tahun|kelas)$/.test(id)) {
    const x = id[0];
    if (/bulan|tahun/.test(id)) $(x + '-minggu').innerHTML = opsi(daftarMinggu($(x + '-bulan').value, $(x + '-tahun').value), 1);
    return muatPenilaian(x);
  }
  if (id.startsWith('b-')) return muatBulanan();
  if (id === 't-kelas' && $('t-siswa')) return siswaCetak();
  if ((id === 't-bulan' || id === 't-tahun') && $('t-minggu') && $('t-siswa')) return segarkanMingguCetak();
  if ((id === 't-bulan' || id === 't-tahun') && $('t-minggu')) $('t-minggu').innerHTML = opsi(daftarMinggu($('t-bulan').value, $('t-tahun').value), 1);
  if (id === 'p-logo' && e.target.files[0]) return pilihLogo(e.target.files[0]);
  if (e.target.closest('.kartu-langkah')) keLangkah(S.langkah);
});

let jedaCari;
document.addEventListener('input', e => {
  if (e.target.id !== 'cari-guru' && e.target.id !== 'cari-siswa') return;
  clearTimeout(jedaCari);
  jedaCari = setTimeout(() => { if (!token) return; if (e.target.id === 'cari-guru') renderGuru(); else renderSiswa(); }, 250);
});

[['guru', 'btn-ekspor-guru'], ['siswa', 'btn-ekspor-siswa']].forEach(([jenis, id]) => {
  $(id).addEventListener('click', e => denganLoading(e.currentTarget, 'Menyiapkan...', async () => unduh(await api('eksporData', jenis, jenis === 'guru' ? $('g-kelas').value : S.tabKelas))));
});

// Daftar nama siswa untuk layar login: diambil setelah kelas dipilih.
let daftarLogin = [];
async function muatNamaLogin() {
  const k = $('login-kelas').value, pilih = $('login-siswa-pilih');
  daftarLogin = [];
  pilih.disabled = true;
  pilih.innerHTML = '<option value="">-- Pilih kelas dahulu --</option>';
  if (!k) return;
  pilih.innerHTML = '<option value="">Memuat...</option>';
  try {
    daftarLogin = await panggil('publikDaftarSiswa', Number(k));
    isiNamaLogin();
  } catch (e) {
    pilih.innerHTML = '<option value="">Gagal memuat nama. Coba lagi.</option>';
  }
}
function isiNamaLogin() {
  const pilih = $('login-siswa-pilih');
  const hasil = daftarLogin;
  pilih.innerHTML = hasil.length
    ? '<option value="">-- Pilih nama --</option>' + hasil.map(s => '<option value="' + esc(s.ID) + '">' + esc(s.nama) + '</option>').join('')
    : '<option value="">' + (daftarLogin.length ? 'Nama tidak ditemukan' : 'Belum ada siswa di kelas ini') + '</option>';
  pilih.disabled = false;
}

function masuk() {
  denganLoading($('btn-login'), 'Memeriksa...', async () => {
    let r;
    if (roleLogin === 'Siswa') {
      if (!$('login-siswa-pilih').value) return tampilkanToast('Pilih kelas dan nama siswa dahulu.', 'error');
      r = await panggil('publikLoginSiswa', $('login-siswa-pilih').value, $('input-password').value);
    } else {
      r = await panggil('login', $('input-username').value, $('input-password').value);
    }
    if (r.user.role !== roleLogin) {
      await panggil('keluar', r.token);
      return tampilkanToast('Akun ini bukan akun ' + roleLogin + '. Pilih jenis login yang sesuai.', 'error');
    }
    token = r.token;
    try { sessionStorage.setItem(KUNCI_TOKEN, token); } catch (e) { /* abaikan */ }
    $('input-password').value = '';
    await mulaiSesi();
  });
}

$('logo-publik').innerHTML = logoHtml('');
try { token = sessionStorage.getItem(KUNCI_TOKEN) || ''; } catch (e) { token = ''; }
if (token) mulaiSesi().catch(() => {});
muatPublik();
// ===== AKHIR BLOK: APP_ROUTING =====
