# Jurnal 7 Kebiasaan Anak Indonesia Hebat (7 KAIH) — Frontend

Frontend statis (HTML, CSS, JavaScript vanilla) untuk UPT SD Negeri Sidorejo 1 Tuban.
Data dan logika ada di backend Google Apps Script (REST API) dan Google Sheets.

## Isi folder
- `index.html` — halaman utama (letakkan di root repository)
- `css/style.css` — seluruh tampilan
- `js/config.js` — alamat Web App Apps Script (`GAS_URL`). **Wajib diisi.**
- `js/app.js` — logika aplikasi dan pemanggilan ke backend

## Sebelum deploy
Buka `js/config.js`, ganti `ISI_URL_EXEC_ANDA` dengan URL Web App Apps Script yang berakhiran `/exec`.

Panduan lengkap ada di `PANDUAN-INSTALASI.md`.
