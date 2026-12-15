# PANDUAN INSTALASI — Jurnal 7 KAIH (Backend GAS + Frontend GitHub Pages)

Aplikasi ini terdiri dari dua bagian:
- **Backend**: `Code.gs` di Google Apps Script, dipasang sebagai Web App (REST API JSON). Data tetap di Google Sheets yang sudah ada.
- **Frontend**: folder `index.html`, `css/`, `js/` di GitHub Pages.

---

## BAGIAN 1 — Backend (Google Apps Script)

1. Buka proyek Apps Script yang sudah ada untuk Jurnal 7 KAIH (https://script.google.com).
2. Buka file `Code.gs`, hapus seluruh isinya, lalu tempel **Code.gs versi baru** (berkas terpisah yang disertakan).
3. File `Index` (HTML) di proyek ini sudah tidak dipakai. Boleh dihapus.
4. Klik **Simpan** (ikon disket).
5. Klik **Deploy > Kelola deployment**, pilih deployment yang ada, lalu klik ✏️ **Edit**.
   - **Versi**: pilih **Versi baru**.
   - **Execute as**: **Me**.
   - **Who has access**: **Anyone**. Pengaturan ini wajib agar frontend bisa memanggil API.
6. Klik **Deploy**, lalu salin URL yang berakhiran `/exec`.

> Jangan jalankan `setupDatabase()` atau fungsi pemeliharaan lain. Data yang sudah ada tetap dipakai.

Uji cepat: buka URL `/exec` di browser. Harus muncul teks JSON `"ok":true` dengan nama aplikasi.

---

## BAGIAN 2 — Frontend (GitHub Pages)

1. Ekstrak `jurnal-7kaih-frontend.zip` ke sebuah folder, misalnya `Documents\jurnal-7kaih`.
2. Buka `js/config.js`, ganti `ISI_URL_EXEC_ANDA` dengan URL `/exec` dari Bagian 1 nomor 6, lalu simpan.
3. Ikuti **Push Pertama** di bawah.
4. Di GitHub: **Settings > Pages > Source: Deploy from a branch > Branch: main, folder / (root) > Save**. Centang **Enforce HTTPS**.
5. Tunggu 1–2 menit, lalu buka `https://USERNAME.github.io/NAMA-REPO/`.

---

## PUSH PERTAMA (lewat terminal)

Semua perintah dijalankan dari **folder hasil ekstrak ZIP** (folder yang berisi `index.html`).

### Langkah 1 — Pastikan Git terpasang
Buka PowerShell, lalu ketik:
```
git --version
```
Jika muncul versi Git, lanjut. Jika belum ada, install dari https://git-scm.com/download/win dengan pengaturan default, lalu buka ulang PowerShell.

### Langkah 2 — Masuk ke folder dan cek isinya
```
cd "C:\Users\NAMA-ANDA\Documents\jurnal-7kaih"
dir
```
Pastikan `index.html` terlihat di daftar paling atas, bersama folder `css` dan `js`. Jika yang terlihat malah folder lain, berhenti dan perbaiki lokasinya dulu.

### Langkah 3 — Buat repository di GitHub
1. Buka https://github.com/new
2. Isi nama repository (misalnya `jurnal-7kaih`).
3. Pilih **Public**.
4. Jangan centang README, .gitignore, atau license.
5. Klik **Create repository**.

### Langkah 4 — Catat identitas Git (sekali saja di komputer ini)
```
git config --global user.name "Nama Anda"
git config --global user.email "email-akun-github@contoh.com"
```

### Langkah 5 — Buat commit pertama
```
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
```
Ganti `USERNAME` dan `NAMA-REPO` dengan akun dan nama repository Anda. Jika muncul `remote origin already exists`, lewati perintah `remote add` itu.

### Langkah 6 — Kirim ke GitHub
```
git push -u origin main
```
- **Username**: ketik username GitHub.
- **Password**: **bukan** password akun, melainkan Personal Access Token (lihat di bawah).
- Saat mengetik atau menempel token, layar tidak menampilkan apa pun. Itu normal. Tekan Enter.

Hasil sukses: muncul baris `* [new branch] main -> main`.

### Membuat Personal Access Token
1. Buka https://github.com/settings/tokens lalu pilih **Generate new token (classic)**.
2. Isi **Note** (misalnya `git-push`), **Expiration** (misalnya 90 days), dan centang scope **repo**.
3. Klik **Generate token**, lalu salin token (`ghp_...`). Token hanya tampil sekali. Simpan sementara di Notepad.

### Jika `git push` gagal
- `Password authentication is not supported`: gunakan token di atas sebagai password.
- `Invalid username or token`: buat token baru dan pastikan scope **repo** tercentang.
- `src refspec main does not match any`: `git add .` dan `git commit` belum berhasil. Ulangi Langkah 5.
- Kalau situs nanti 404 dan di GitHub terlihat folder `frontend` atau `backend` di root: `git init` dijalankan di folder yang salah. Ulangi dari Langkah 2.

## Uji setelah deploy
1. Login sebagai Admin: dashboard harus tampil.
2. Buka menu Pemantauan Jurnal: data harus muncul.
3. Coba login dengan kata sandi salah: harus muncul pesan "Username atau password salah."
4. Jika data tidak muncul, tekan **Ctrl+Shift+R** lalu periksa `GAS_URL` di `js/config.js`.

## Update di kemudian hari
- **Backend berubah**: Deploy > Kelola deployment > Edit > Versi baru > Deploy. URL `/exec` tetap sama.
- **Frontend berubah**: jalankan `git add .`, `git commit -m "Deskripsi"`, lalu `git push`. GitHub Pages memperbarui dalam 1–2 menit.
